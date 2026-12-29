/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  MessageCircle,
  PackageCheck,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

// ─────────────────────────────────────────────────────────────────────────────
// Blueprint Validation Constants (synced verbatim with firebase-blueprint.json)
// ─────────────────────────────────────────────────────────────────────────────
export const STOCK_REPLENISHMENT_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LEN: 128,
  MIN_ORDER_NUMBER_LEN: 3,
  MAX_ORDER_NUMBER_LEN: 40,
  MAX_ESTABLISHMENT_LEN: 150,
  MAX_REQUESTER_LEN: 120,
  MIN_BLENDS: 1,
  MAX_BLENDS: 20,
  MAX_BLEND_NAME_LEN: 100,
  MIN_TINS: 1,
  MAX_TINS: 500,
  MIN_KG: 0.25,
  MAX_KG: 250,
  MAX_NOTES_LEN: 500,
} as const;

export type StockReplenishmentStatus =
  | 'solicitado'
  | 'em_separacao'
  | 'em_transito'
  | 'entregue'
  | 'cancelado';

export type StockReplenishmentPriority = 'normal' | 'urgente';
export type StockReplenishmentChannel = 'dashboard' | 'monitor_estoque' | 'whatsapp';

export interface StockReplenishmentOrder {
  id: string;
  uid: string;
  ownerId: string;
  orderNumber: string;
  establishmentName: string;
  requesterName: string;
  blendNames: string[];
  totalTins: number;
  estimatedKg: number;
  priority: StockReplenishmentPriority;
  channel: StockReplenishmentChannel;
  notes?: string;
  status: StockReplenishmentStatus;
  createdAt: Timestamp | string | Date | null;
  updatedAt?: Timestamp | string | Date | null;
  source?: 'cloud' | 'local';
}

export interface RecordReplenishmentInput {
  establishmentName?: string;
  requesterName?: string;
  blendNames?: string[];
  totalTins?: number;
  priority?: StockReplenishmentPriority;
  channel?: StockReplenishmentChannel;
  notes?: string;
}

export interface HistoricoPedidosDashboardProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
  requesterName?: string;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  loadingParent?: boolean;
  externalSearchQuery?: string;
  onMatchedCountChange?: (matchedCount: number, totalCount: number) => void;
  onClearExternalSearch?: () => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  onOpenLeadModal?: (interestType?: string, recommendedTeaName?: string) => void;
  onOpenConversionModal?: () => void;
  onOpenStockMonitor?: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants & Helpers
// ─────────────────────────────────────────────────────────────────────────────
const STORAGE_KEY_PREFIX = 'talchapidia_stock_replenishments_v1_';
const COMMERCIAL_WHATSAPP = '5511925963961';

const DEFAULT_BLENDS = [
  'Earl Grey Especial',
  'Cherry Rose',
  'Doce Amêndoa',
  'Gengibre Fresh',
  'Chá Verde Jasmin',
  'Rooibos Baunilha',
  'Hibisco & Frutas Vermelhas',
  'Mate Tostado Especiarias',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let cachedDb: ReturnType<typeof getFirestore> | null = null;
function getStandaloneDb() {
  if (cachedDb) return cachedDb;
  try {
    cachedDb = initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  return cachedDb;
}

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function resolveFirebaseContext() {
  const bridge = getBridge();
  const bridgeFb = bridge?.firebase;
  return {
    db: bridgeFb?.db || getStandaloneDb(),
    auth: bridgeFb?.auth || getAuth(app),
    docFn: bridgeFb?.doc || doc,
    setDocFn: bridgeFb?.setDoc || setDoc,
    updateDocFn: bridgeFb?.updateDoc || updateDoc,
    deleteDocFn: bridgeFb?.deleteDoc || deleteDoc,
    serverTimestampFn: bridgeFb?.serverTimestamp || serverTimestamp,
    handleFirestoreErrorFn: bridgeFb?.handleFirestoreError || null,
    OperationTypeRef: bridgeFb?.OperationType || {
      CREATE: 'create',
      UPDATE: 'update',
      DELETE: 'delete',
      LIST: 'list',
      GET: 'get',
    },
  };
}

let connectionVerified = false;
async function ensureConnectionTested(db: ReturnType<typeof getFirestore>) {
  if (connectionVerified) return;
  connectionVerified = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // Offline fallback stays resilient
  }
}

function sanitizeOrderId(raw: string, fallback = 'rep_item'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, STOCK_REPLENISHMENT_CONSTRAINTS.MAX_ID_LEN);
  return cleaned && STOCK_REPLENISHMENT_CONSTRAINTS.ID_PATTERN.test(cleaned)
    ? cleaned
    : fallback;
}

function sanitizeField(raw: unknown, maxLen: number, fallback = ''): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function clampTins(raw: unknown): number {
  const n = Math.round(Number(raw) || 0);
  return Math.max(
    STOCK_REPLENISHMENT_CONSTRAINTS.MIN_TINS,
    Math.min(STOCK_REPLENISHMENT_CONSTRAINTS.MAX_TINS, n || 4)
  );
}

function calcEstimatedKg(totalTins: number): number {
  const rawKg = Math.round(totalTins * 0.25 * 100) / 100;
  return Math.max(
    STOCK_REPLENISHMENT_CONSTRAINTS.MIN_KG,
    Math.min(STOCK_REPLENISHMENT_CONSTRAINTS.MAX_KG, rawKg)
  );
}

function normalizeBlendNames(list: unknown): string[] {
  const arr = Array.isArray(list) ? list : [];
  const cleaned = arr
    .map((item) =>
      sanitizeField(item, STOCK_REPLENISHMENT_CONSTRAINTS.MAX_BLEND_NAME_LEN)
    )
    .filter(Boolean)
    .slice(0, STOCK_REPLENISHMENT_CONSTRAINTS.MAX_BLENDS);
  return cleaned.length > 0 ? cleaned : ['Mix Curadoria Talchá'];
}

function buildOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = String(Date.now()).slice(-4);
  const rand = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `REP-${year}-${suffix}${rand}`.slice(
    0,
    STOCK_REPLENISHMENT_CONSTRAINTS.MAX_ORDER_NUMBER_LEN
  );
}

function toJsDate(val: Timestamp | string | Date | null | undefined): Date | null {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'object' && typeof (val as Timestamp).toDate === 'function') {
    const d = (val as Timestamp).toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'object' && 'seconds' in (val as any)) {
    const d = new Date(Number((val as any).seconds) * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function formatDatePt(
  val: Timestamp | string | Date | null | undefined,
  lang: 'pt' | 'en' | 'es' = 'pt'
): string {
  const d = toJsDate(val);
  if (!d) return '—';
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimePt(
  val: Timestamp | string | Date | null | undefined,
  lang: 'pt' | 'en' | 'es' = 'pt'
): string {
  const d = toJsDate(val);
  if (!d) return '—';
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizeSearch(raw: unknown): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function readLocalOrders(uid?: string | null): StockReplenishmentOrder[] {
  const safeUid = sanitizeOrderId(uid || 'guest', 'guest');
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${safeUid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      id: sanitizeOrderId(item?.id || 'rep_local'),
      uid: sanitizeField(item?.uid || safeUid, 128, safeUid),
      ownerId: sanitizeField(item?.ownerId || safeUid, 128, safeUid),
      orderNumber: sanitizeField(item?.orderNumber || 'REP-LOCAL', 40, 'REP-LOCAL'),
      establishmentName: sanitizeField(item?.establishmentName || 'Estabelecimento Parceiro', 150),
      requesterName: sanitizeField(item?.requesterName || 'Parceiro B2B', 120),
      blendNames: normalizeBlendNames(item?.blendNames),
      totalTins: clampTins(item?.totalTins),
      estimatedKg: Number(item?.estimatedKg) || calcEstimatedKg(clampTins(item?.totalTins)),
      priority: item?.priority === 'urgente' ? 'urgente' : 'normal',
      channel:
        item?.channel === 'monitor_estoque' || item?.channel === 'whatsapp'
          ? item.channel
          : 'dashboard',
      notes: item?.notes ? sanitizeField(item.notes, 500) : '',
      status: isValidStatus(item?.status) ? item.status : 'solicitado',
      createdAt: item?.createdAt || new Date().toISOString(),
      updatedAt: item?.updatedAt || item?.createdAt || new Date().toISOString(),
      source: item?.source === 'cloud' ? 'cloud' : 'local',
    }));
  } catch {
    return [];
  }
}

function writeLocalOrders(uid: string | null | undefined, orders: StockReplenishmentOrder[]) {
  const safeUid = sanitizeOrderId(uid || 'guest', 'guest');
  try {
    const serializable = orders.slice(0, 60).map((o) => ({
      ...o,
      createdAt: toJsDate(o.createdAt)?.toISOString() || new Date().toISOString(),
      updatedAt: toJsDate(o.updatedAt || o.createdAt)?.toISOString() || new Date().toISOString(),
    }));
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${safeUid}`, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota issues
  }
}

function isValidStatus(val: unknown): val is StockReplenishmentStatus {
  return (
    val === 'solicitado' ||
    val === 'em_separacao' ||
    val === 'em_transito' ||
    val === 'entregue' ||
    val === 'cancelado'
  );
}

function getOrderStatusMeta(
  status: StockReplenishmentStatus | string,
  localize: (pt: string, en?: string, es?: string) => string
) {
  switch (status) {
    case 'entregue':
      return {
        label: localize('Entregue', 'Delivered', 'Entregado'),
        desc: localize(
          'Reposição entregue no salão com recebimento concluído.',
          'Replenishment delivered cleanly to the venue.',
          'Reposición entregada en el establecimiento.'
        ),
        step: 4,
        badgeClass:
          'bg-[#2E6B34]/12 text-[#235428] dark:bg-[#2E6B34]/25 dark:text-[#7FE08A] border border-[#2E6B34]/25',
        icon: PackageCheck,
      };
    case 'em_transito':
      return {
        label: localize('Em Trânsito', 'In Transit', 'En Tránsito'),
        desc: localize(
          'Lote expedido em rota de entrega rodoviária ou expressa.',
          'Batch dispatched and currently in transit.',
          'Lote despachado en ruta de entrega.'
        ),
        step: 3,
        badgeClass:
          'bg-[#1D5B79]/12 text-[#164863] dark:bg-[#1D5B79]/30 dark:text-[#8CD1F0] border border-[#1D5B79]/25',
        icon: Truck,
      };
    case 'em_separacao':
      return {
        label: localize('Em Separação', 'Preparing', 'En Preparación'),
        desc: localize(
          'Lote em pesagem, envase nas latas UV e faturamento no CD.',
          'Batch undergoing weighing, UV canister sealing and invoicing.',
          'Lote en preparación, envasado y facturación.'
        ),
        step: 2,
        badgeClass:
          'bg-[#C68A36]/14 text-[#8F5F14] dark:bg-[#C68A36]/20 dark:text-[#F2C374] border border-[#C68A36]/30',
        icon: Box,
      };
    case 'cancelado':
      return {
        label: localize('Cancelado', 'Cancelled', 'Cancelado'),
        desc: localize(
          'Solicitação encerrada antes da expedição.',
          'Request cancelled prior to dispatch.',
          'Solicitud cancelada antes del despacho.'
        ),
        step: 0,
        badgeClass:
          'bg-neutral-200/70 text-[#5C564D] dark:bg-neutral-800 dark:text-[#A89E90] border border-[#DFD2BF] dark:border-[#3A3027]',
        icon: Ban,
      };
    case 'solicitado':
    default:
      return {
        label: localize('Solicitado', 'Requested', 'Solicitado'),
        desc: localize(
          'Pedido registrado na fila do Centro de Distribuição Talchá.',
          'Request logged cleanly in the Talchá distribution queue.',
          'Solicitud registrada en la fila de distribución.'
        ),
        step: 1,
        badgeClass:
          'bg-[#8B2635]/10 text-[#8B2635] dark:bg-[#8B2635]/25 dark:text-[#F099A5] border border-[#8B2635]/25',
        icon: Clock,
      };
  }
}

function getChannelLabel(
  channel: StockReplenishmentChannel | string,
  localize: (pt: string, en?: string, es?: string) => string
): string {
  switch (channel) {
    case 'monitor_estoque':
      return localize('Monitor de Estoque', 'Stock Monitor', 'Monitor de Stock');
    case 'whatsapp':
      return 'WhatsApp B2B';
    case 'dashboard':
    default:
      return localize('Painel do Parceiro', 'Partner Dashboard', 'Panel del Socio');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Standalone Persist Helper (Callable from Analytics / Stock Monitor too)
// ─────────────────────────────────────────────────────────────────────────────
export async function recordStockReplenishmentOrder(
  input: RecordReplenishmentInput
): Promise<StockReplenishmentOrder> {
  const {
    db,
    auth,
    docFn,
    setDocFn,
    serverTimestampFn,
    handleFirestoreErrorFn,
    OperationTypeRef,
  } = resolveFirebaseContext();

  const currentUser = auth?.currentUser || null;
  const uid = sanitizeOrderId(currentUser?.uid || 'guest', 'guest');
  const orderId = sanitizeOrderId(
    `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const totalTins = clampTins(input.totalTins);
  const estimatedKg = calcEstimatedKg(totalTins);
  const blendNames = normalizeBlendNames(input.blendNames);
  const orderNumber = buildOrderNumber();
  const establishmentName = sanitizeField(
    input.establishmentName || 'Estabelecimento Parceiro',
    STOCK_REPLENISHMENT_CONSTRAINTS.MAX_ESTABLISHMENT_LEN,
    'Estabelecimento Parceiro'
  );
  const requesterName = sanitizeField(
    input.requesterName || currentUser?.displayName || currentUser?.email || 'Parceiro B2B',
    STOCK_REPLENISHMENT_CONSTRAINTS.MAX_REQUESTER_LEN,
    'Parceiro B2B'
  );
  const priority: StockReplenishmentPriority =
    input.priority === 'urgente' ? 'urgente' : 'normal';
  const channel: StockReplenishmentChannel =
    input.channel === 'monitor_estoque' || input.channel === 'whatsapp'
      ? input.channel
      : 'dashboard';
  const notes = sanitizeField(
    input.notes,
    STOCK_REPLENISHMENT_CONSTRAINTS.MAX_NOTES_LEN,
    ''
  );
  const nowIso = new Date().toISOString();

  const localOrder: StockReplenishmentOrder = {
    id: orderId,
    uid,
    ownerId: uid,
    orderNumber,
    establishmentName,
    requesterName,
    blendNames,
    totalTins,
    estimatedKg,
    priority,
    channel,
    ...(notes ? { notes } : {}),
    status: 'solicitado',
    createdAt: nowIso,
    updatedAt: nowIso,
    source: 'local',
  };

  const existingLocal = readLocalOrders(uid);
  writeLocalOrders(uid, [localOrder, ...existingLocal]);

  if (currentUser && currentUser.emailVerified) {
    const path = `stock_replenishments/${orderId}`;
    try {
      await ensureConnectionTested(db);
      const payload: Record<string, unknown> = {
        id: orderId,
        uid,
        ownerId: uid,
        orderNumber,
        establishmentName,
        requesterName,
        blendNames,
        totalTins,
        estimatedKg,
        priority,
        channel,
        status: 'solicitado',
        createdAt: serverTimestampFn(),
        updatedAt: serverTimestampFn(),
      };
      if (notes) payload.notes = notes;

      await setDocFn(docFn(db, 'stock_replenishments', orderId), payload);
      localOrder.source = 'cloud';
      writeLocalOrders(uid, [localOrder, ...existingLocal]);
    } catch (error) {
      if (typeof handleFirestoreErrorFn === 'function') {
        try {
          handleFirestoreErrorFn(error, OperationTypeRef.CREATE, path);
        } catch {
          // Structured error logged cleanly without crashing caller UX
        }
      } else {
        console.error('Firestore StockReplenishment Error:', error);
      }
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('talcha_replenishment_created', { detail: localOrder })
    );
  }
  return localOrder;
}

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_RECORD_REPLENISHMENT__ = recordStockReplenishmentOrder;
}

// ─────────────────────────────────────────────────────────────────────────────
// Fluid SVG Checkmark for Completed Replenishment Orders
// ─────────────────────────────────────────────────────────────────────────────
function AnimatedCompletionCheck({
  fresh = false,
  sizeClass = 'w-4 h-4',
}: {
  fresh?: boolean;
  sizeClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`talcha-check-animate ${fresh ? 'talcha-check-animate--fresh' : ''} ${sizeClass}`}
    >
      <span className="talcha-check-ring" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-full h-full"
        focusable="false"
      >
        <circle
          cx="12"
          cy="12"
          r="9.5"
          stroke="currentColor"
          strokeWidth="1.9"
          className="talcha-check-circle"
        />
        <path
          d="M7.6 12.4l3 3.1 6-6.3"
          stroke="currentColor"
          strokeWidth="2.2"
          className="talcha-check-path"
        />
      </svg>
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component: HistoricoPedidosDashboard
// ─────────────────────────────────────────────────────────────────────────────
export default function HistoricoPedidosDashboard({
  uid,
  emailVerified,
  isAdmin = false,
  establishmentName,
  requesterName,
  language = 'pt',
  compact = false,
  loadingParent = false,
  externalSearchQuery = '',
  onMatchedCountChange,
  onClearExternalSearch,
  onStatusFeedback,
  onOpenConversionModal,
  onOpenStockMonitor,
}: HistoricoPedidosDashboardProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const catalogBlends = useMemo(() => {
    const bridge = getBridge();
    const products = bridge?.catalog?.products;
    if (Array.isArray(products) && products.length > 0) {
      return products
        .slice(0, 12)
        .map((p: any) => String(p?.name || '').trim())
        .filter(Boolean);
    }
    return DEFAULT_BLENDS;
  }, []);

  const [orders, setOrders] = useState<StockReplenishmentOrder[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters & search
  const [statusFilter, setStatusFilter] = useState<'all' | StockReplenishmentStatus>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [recentlyCompletedIds, setRecentlyCompletedIds] = useState<Record<string, number>>({});
  const completionTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const prevOrderStatusesRef = useRef<Record<string, StockReplenishmentStatus>>({});
  const hasSeededStatusesRef = useRef<boolean>(false);

  const triggerCompletionCheck = useCallback((orderId: string) => {
    const token = Date.now();
    setRecentlyCompletedIds((prev) => ({ ...prev, [orderId]: token }));
    const existing = completionTimersRef.current[orderId];
    if (existing) clearTimeout(existing);
    completionTimersRef.current[orderId] = setTimeout(() => {
      setRecentlyCompletedIds((prev) => {
        if (!(orderId in prev)) return prev;
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      delete completionTimersRef.current[orderId];
    }, 1800);
  }, []);

  useEffect(() => {
    const timers = completionTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => clearTimeout(timerId));
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const prevMap = prevOrderStatusesRef.current;
    const nextMap: Record<string, StockReplenishmentStatus> = {};
    orders.forEach((order) => {
      nextMap[order.id] = order.status;
      if (
        hasSeededStatusesRef.current &&
        prevMap[order.id] &&
        prevMap[order.id] !== 'entregue' &&
        order.status === 'entregue'
      ) {
        triggerCompletionCheck(order.id);
      }
    });
    prevOrderStatusesRef.current = nextMap;
    hasSeededStatusesRef.current = true;
  }, [loading, orders, triggerCompletionCheck]);

  // Inline create form state
  const [showNewForm, setShowNewForm] = useState<boolean>(false);
  const [selectedBlends, setSelectedBlends] = useState<string[]>([
    'Earl Grey Especial',
    'Cherry Rose',
  ]);
  const [customBlendInput, setCustomBlendInput] = useState<string>('');
  const [tinsCount, setTinsCount] = useState<number>(8);
  const [priority, setPriority] = useState<StockReplenishmentPriority>('normal');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Row actions state
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const effectiveContext = useMemo(() => resolveFirebaseContext(), []);
  const activeUid = useMemo(() => {
    const authUid = effectiveContext.auth?.currentUser?.uid;
    return sanitizeOrderId(uid || authUid || 'guest', 'guest');
  }, [effectiveContext.auth, uid]);

  const isEmailVerified = useMemo(() => {
    if (typeof emailVerified === 'boolean') return emailVerified;
    return Boolean(effectiveContext.auth?.currentUser?.emailVerified);
  }, [effectiveContext.auth, emailVerified]);

  const isAdminUser = useMemo(() => {
    if (isAdmin) return true;
    const cu = effectiveContext.auth?.currentUser;
    return Boolean(cu?.emailVerified && cu?.email === 'comercial4@talcha.com.br');
  }, [effectiveContext.auth, isAdmin]);

  const notify = useCallback(
    (type: 'success' | 'error', msg: string) => {
      onStatusFeedback?.(type, msg);
    },
    [onStatusFeedback]
  );

  const mapCloudOrder = useCallback(
    (docId: string, d: Record<string, any>, fallbackUid: string): StockReplenishmentOrder => {
      const tins = clampTins(d.totalTins);
      return {
        id: sanitizeOrderId(String(d.id || docId)),
        uid: String(d.uid || fallbackUid),
        ownerId: String(d.ownerId || fallbackUid),
        orderNumber: sanitizeField(d.orderNumber || 'REP-B2B', 40, 'REP-B2B'),
        establishmentName: sanitizeField(d.establishmentName || 'Estabelecimento Parceiro', 150),
        requesterName: sanitizeField(d.requesterName || 'Parceiro B2B', 120),
        blendNames: normalizeBlendNames(d.blendNames),
        totalTins: tins,
        estimatedKg: Number(d.estimatedKg) || calcEstimatedKg(tins),
        priority: d.priority === 'urgente' ? 'urgente' : 'normal',
        channel:
          d.channel === 'monitor_estoque' || d.channel === 'whatsapp'
            ? d.channel
            : 'dashboard',
        notes: d.notes ? sanitizeField(d.notes, 500) : '',
        status: isValidStatus(d.status) ? d.status : 'solicitado',
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || d.createdAt || null,
        source: 'cloud',
      };
    },
    []
  );

  const sortAndCommitOrders = useCallback(
    (mergedMap: Map<string, StockReplenishmentOrder>) => {
      const sorted = Array.from(mergedMap.values()).sort((a, b) => {
        const ta = toJsDate(a.updatedAt || a.createdAt)?.getTime() || 0;
        const tb = toJsDate(b.updatedAt || b.createdAt)?.getTime() || 0;
        return tb - ta;
      });
      setOrders(sorted);
      writeLocalOrders(activeUid, sorted);
    },
    [activeUid]
  );

  // Manual refresh / fallback fetch
  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const localList = readLocalOrders(activeUid);
    const { db, auth } = resolveFirebaseContext();
    const firebaseUser = auth?.currentUser || null;
    const mergedMap = new Map<string, StockReplenishmentOrder>();
    for (const item of localList) {
      mergedMap.set(item.id, item);
    }

    if (firebaseUser && firebaseUser.uid && activeUid !== 'guest') {
      try {
        await ensureConnectionTested(db);
        const colRef = collection(db, 'stock_replenishments');
        const q = query(
          colRef,
          where('ownerId', '==', firebaseUser.uid),
          where('uid', '==', firebaseUser.uid),
          limit(60)
        );
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          const item = mapCloudOrder(
            docSnap.id,
            docSnap.data() as Record<string, any>,
            firebaseUser.uid
          );
          mergedMap.set(item.id, item);
        }
      } catch (error: any) {
        setErrorMsg(
          localize(
            'Não foi possível sincronizar todos os pedidos da nuvem; exibindo cache local.',
            'Could not sync all cloud orders; showing local cache.',
            'No se pudieron sincronizar los pedidos de la nube; mostrando caché local.'
          )
        );
        if (effectiveContext.handleFirestoreErrorFn) {
          try {
            effectiveContext.handleFirestoreErrorFn(
              error,
              effectiveContext.OperationTypeRef.LIST,
              'stock_replenishments'
            );
          } catch {
            // Structured error logged cleanly
          }
        }
      }
    }

    sortAndCommitOrders(mergedMap);
    setLoading(false);
  }, [activeUid, effectiveContext, localize, mapCloudOrder, sortAndCommitOrders]);

  // Real-time bounded Firestore listener (auto-syncs status changes across tabs/devices)
  useEffect(() => {
    const localList = readLocalOrders(activeUid);
    if (localList.length > 0) {
      setOrders(localList);
    }

    const { db, auth } = resolveFirebaseContext();
    const firebaseUser = auth?.currentUser || null;
    if (!firebaseUser || !firebaseUser.uid || activeUid === 'guest') {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    let cancelled = false;
    const colRef = collection(db, 'stock_replenishments');
    const q = query(
      colRef,
      where('ownerId', '==', firebaseUser.uid),
      where('uid', '==', firebaseUser.uid),
      limit(60)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const mergedMap = new Map<string, StockReplenishmentOrder>();
        for (const item of readLocalOrders(activeUid)) {
          if (item.source !== 'cloud') mergedMap.set(item.id, item);
        }
        for (const docSnap of snap.docs) {
          const item = mapCloudOrder(
            docSnap.id,
            docSnap.data() as Record<string, any>,
            firebaseUser.uid
          );
          mergedMap.set(item.id, item);
        }
        sortAndCommitOrders(mergedMap);
        setErrorMsg(null);
        setLoading(false);
      },
      (error: any) => {
        if (cancelled) return;
        setErrorMsg(
          localize(
            'Sincronização em tempo real indisponível; exibindo cache local.',
            'Real-time sync unavailable; showing local cache.',
            'Sincronización en tiempo real no disponible; mostrando caché local.'
          )
        );
        if (effectiveContext.handleFirestoreErrorFn) {
          try {
            effectiveContext.handleFirestoreErrorFn(
              error,
              effectiveContext.OperationTypeRef.LIST,
              'stock_replenishments'
            );
          } catch {
            // Structured error logged cleanly
          }
        }
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeUid, effectiveContext, localize, mapCloudOrder, sortAndCommitOrders]);

  useEffect(() => {
    const onOrderCreated = (ev: Event) => {
      const created = (ev as CustomEvent<StockReplenishmentOrder>)?.detail;
      if (created && created.id) {
        setOrders((prev) => {
          const next = [created, ...prev.filter((o) => o.id !== created.id)];
          writeLocalOrders(activeUid, next);
          return next;
        });
      } else {
        loadOrders();
      }
    };
    window.addEventListener('talcha_replenishment_created', onOrderCreated);
    return () => window.removeEventListener('talcha_replenishment_created', onOrderCreated);
  }, [activeUid, loadOrders]);

  const toggleBlendSelection = (blendName: string) => {
    setSelectedBlends((prev) => {
      if (prev.includes(blendName)) {
        return prev.length > 1 ? prev.filter((b) => b !== blendName) : prev;
      }
      if (prev.length >= STOCK_REPLENISHMENT_CONSTRAINTS.MAX_BLENDS) return prev;
      return [...prev, blendName];
    });
  };

  const handleSubmitNewOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const customItems = customBlendInput
      .split(/[,;\n]+/)
      .map((s) => sanitizeField(s, STOCK_REPLENISHMENT_CONSTRAINTS.MAX_BLEND_NAME_LEN))
      .filter(Boolean);

    const combinedBlends = Array.from(new Set([...selectedBlends, ...customItems])).slice(
      0,
      STOCK_REPLENISHMENT_CONSTRAINTS.MAX_BLENDS
    );

    if (combinedBlends.length === 0) {
      notify(
        'error',
        localize(
          'Selecione pelo menos 1 blend para solicitar reposição.',
          'Select at least 1 blend for replenishment.',
          'Selecciona al menos 1 blend.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await recordStockReplenishmentOrder({
        establishmentName: establishmentName || 'Estabelecimento Parceiro',
        requesterName: requesterName || 'Parceiro B2B',
        blendNames: combinedBlends,
        totalTins: clampTins(tinsCount),
        priority,
        channel: 'dashboard',
        notes: orderNotes,
      });

      setExpandedOrderId(created.id);
      setOrderNotes('');
      setCustomBlendInput('');
      setShowNewForm(false);

      notify(
        'success',
        localize(
          `Pedido de reposição ${created.orderNumber} registrado com status "Solicitado".`,
          `Replenishment order ${created.orderNumber} submitted.`,
          `Pedido ${created.orderNumber} registrado correctamente.`
        )
      );
    } catch (err: any) {
      notify(
        'error',
        err?.message ||
          localize(
            'Não foi possível registrar a solicitação de reposição.',
            'Could not submit replenishment order.',
            'No se pudo registrar la solicitud.'
          )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReorder = async (order: StockReplenishmentOrder) => {
    if (busyOrderId) return;
    setBusyOrderId(order.id);
    try {
      const created = await recordStockReplenishmentOrder({
        establishmentName: order.establishmentName || establishmentName,
        requesterName: order.requesterName || requesterName,
        blendNames: order.blendNames,
        totalTins: order.totalTins,
        priority: order.priority,
        channel: 'dashboard',
        notes: localize(
          `Recompra baseada no pedido ${order.orderNumber}`,
          `Reorder based on ${order.orderNumber}`,
          `Reposición basada en ${order.orderNumber}`
        ),
      });
      setExpandedOrderId(created.id);
      notify(
        'success',
        localize(
          `Recompra ${created.orderNumber} criada (${created.totalTins} latas).`,
          `Reorder ${created.orderNumber} created (${created.totalTins} tins).`,
          `Nueva solicitud ${created.orderNumber} creada.`
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCancelOrder = async (order: StockReplenishmentOrder) => {
    if (busyOrderId || order.status !== 'solicitado') return;
    setBusyOrderId(order.id);
    const {
      db,
      docFn,
      updateDocFn,
      serverTimestampFn,
      handleFirestoreErrorFn,
      OperationTypeRef,
    } = resolveFirebaseContext();
    const cancelNote = order.notes
      ? `${order.notes} · Cancelado pelo parceiro`
      : 'Cancelado pelo parceiro no Dashboard';
    const trimmedNote = sanitizeField(cancelNote, STOCK_REPLENISHMENT_CONSTRAINTS.MAX_NOTES_LEN);
    const nowIso = new Date().toISOString();

    try {
      if (order.source === 'cloud' && isEmailVerified) {
        const path = `stock_replenishments/${order.id}`;
        try {
          await updateDocFn(docFn(db, 'stock_replenishments', order.id), {
            status: 'cancelado',
            notes: trimmedNote,
            updatedAt: serverTimestampFn(),
          });
        } catch (error) {
          if (typeof handleFirestoreErrorFn === 'function') {
            try {
              handleFirestoreErrorFn(error, OperationTypeRef.UPDATE, path);
            } catch {
              // Logged
            }
          }
        }
      }

      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === order.id
            ? { ...o, status: 'cancelado' as StockReplenishmentStatus, notes: trimmedNote, updatedAt: nowIso }
            : o
        );
        writeLocalOrders(activeUid, next);
        return next;
      });
      setConfirmCancelId(null);
      notify(
        'success',
        localize(
          `Solicitação ${order.orderNumber} cancelada.`,
          `Order ${order.orderNumber} cancelled.`,
          `Solicitud ${order.orderNumber} cancelada.`
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleAdminStatusChange = async (
    order: StockReplenishmentOrder,
    nextStatus: StockReplenishmentStatus
  ) => {
    if (!isAdminUser || busyOrderId) return;
    setBusyOrderId(order.id);
    const {
      db,
      docFn,
      updateDocFn,
      serverTimestampFn,
      handleFirestoreErrorFn,
      OperationTypeRef,
    } = resolveFirebaseContext();
    const nowIso = new Date().toISOString();

    try {
      if (order.source === 'cloud' && isEmailVerified) {
        const path = `stock_replenishments/${order.id}`;
        try {
          await updateDocFn(docFn(db, 'stock_replenishments', order.id), {
            status: nextStatus,
            updatedAt: serverTimestampFn(),
          });
        } catch (error) {
          if (typeof handleFirestoreErrorFn === 'function') {
            try {
              handleFirestoreErrorFn(error, OperationTypeRef.UPDATE, path);
            } catch {
              // Logged
            }
          }
        }
      }

      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === order.id ? { ...o, status: nextStatus, updatedAt: nowIso } : o
        );
        writeLocalOrders(activeUid, next);
        return next;
      });
      if (nextStatus === 'entregue' && order.status !== 'entregue') {
        triggerCompletionCheck(order.id);
      }
      notify(
        'success',
        localize(
          `Status de ${order.orderNumber} atualizado para ${getOrderStatusMeta(nextStatus, localize).label}.`,
          `${order.orderNumber} updated to ${getOrderStatusMeta(nextStatus, localize).label}.`,
          `Estado de ${order.orderNumber} actualizado.`
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeleteOrder = async (order: StockReplenishmentOrder) => {
    if (busyOrderId) return;
    setBusyOrderId(order.id);
    const {
      db,
      docFn,
      deleteDocFn,
      handleFirestoreErrorFn,
      OperationTypeRef,
    } = resolveFirebaseContext();

    try {
      if (order.source === 'cloud' && isEmailVerified) {
        const path = `stock_replenishments/${order.id}`;
        try {
          await deleteDocFn(docFn(db, 'stock_replenishments', order.id));
        } catch (error) {
          if (typeof handleFirestoreErrorFn === 'function') {
            try {
              handleFirestoreErrorFn(error, OperationTypeRef.DELETE, path);
            } catch {
              // Logged
            }
          }
        }
      }

      setOrders((prev) => {
        const next = prev.filter((o) => o.id !== order.id);
        writeLocalOrders(activeUid, next);
        return next;
      });
      setConfirmDeleteId(null);
      notify(
        'success',
        localize(
          `Registro ${order.orderNumber} removido.`,
          `Record ${order.orderNumber} removed.`,
          `Registro ${order.orderNumber} eliminado.`
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const counts = useMemo(() => {
    const solicitado = orders.filter((o) => o.status === 'solicitado').length;
    const emSeparacao = orders.filter((o) => o.status === 'em_separacao').length;
    const emTransito = orders.filter((o) => o.status === 'em_transito').length;
    const entregue = orders.filter((o) => o.status === 'entregue').length;
    const cancelado = orders.filter((o) => o.status === 'cancelado').length;
    return {
      total: orders.length,
      solicitado,
      emSeparacao,
      emTransito,
      entregue,
      cancelado,
      inProgress: solicitado + emSeparacao,
    };
  }, [orders]);

  const allMatchedOrders = useMemo(() => {
    const combinedQuery = `${externalSearchQuery || ''} ${searchTerm || ''}`.trim();
    const tokens = normalizeSearch(combinedQuery).split(/\s+/).filter(Boolean);
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (tokens.length === 0) return true;
      const statusLabel = getOrderStatusMeta(order.status, localize).label;
      const haystack = normalizeSearch(
        [
          order.orderNumber,
          order.establishmentName,
          order.requesterName,
          order.notes,
          order.priority,
          order.channel,
          statusLabel,
          order.status,
          ...order.blendNames,
        ].join(' ')
      );
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [orders, statusFilter, searchTerm, externalSearchQuery, localize]);

  useEffect(() => {
    onMatchedCountChange?.(allMatchedOrders.length, orders.length);
  }, [allMatchedOrders.length, orders.length, onMatchedCountChange]);

  const filteredOrders = useMemo(() => {
    if (compact && !externalSearchQuery?.trim() && !searchTerm.trim() && statusFilter === 'all') {
      return allMatchedOrders.slice(0, 6);
    }
    return allMatchedOrders;
  }, [allMatchedOrders, compact, externalSearchQuery, searchTerm, statusFilter]);

  const isBusyLoading = loading || loadingParent;

  return (
    <section
      id="dashboard-historico-pedidos-anchor"
      aria-labelledby="heading-historico-pedidos"
      className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5"
    >
      {/* ── Section Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#8B2635] dark:text-[#E88E9B]">
            <ClipboardList className="w-3.5 h-3.5" />
            <span>
              {localize(
                'Logística & Reposição B2B',
                'B2B Stock Replenishment Log',
                'Logística y Reposición B2B'
              )}
            </span>
          </div>
          <h3
            id="heading-historico-pedidos"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
          >
            {localize('Histórico de Pedidos', 'Order History', 'Historial de Pedidos')}
          </h3>
          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-0.5">
            {localize(
              'Acompanhe em tempo real o andamento das últimas solicitações de reposição de estoque do seu estabelecimento.',
              'Track the live fulfillment status of your latest tea stock replenishment requests.',
              'Consulta en tiempo real el estado de tus últimas solicitudes de reposición de stock.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenConversionModal && (
            <button
              type="button"
              id="btn-converter-proposta-historico"
              onClick={onOpenConversionModal}
              className="px-3.5 py-2 rounded-xl border border-[#8B2635]/35 bg-[#8B2635]/6 hover:bg-[#8B2635]/12 text-xs font-semibold text-[#8B2635] dark:text-[#F099A5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>
                {localize(
                  'Converter Proposta',
                  'Convert Proposal',
                  'Convertir Propuesta'
                )}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadOrders()}
            disabled={isBusyLoading}
            className="px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2B241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBusyLoading ? 'animate-spin' : ''}`} />
            <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
          </button>

          <button
            type="button"
            id="btn-nova-reposicao-estoque"
            onClick={() => setShowNewForm((curr) => !curr)}
            className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showNewForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>
              {showNewForm
                ? localize('Fechar Formulário', 'Close Form', 'Cerrar')
                : localize('Solicitar Reposição', 'New Replenishment', 'Solicitar Reposición')}
            </span>
          </button>
        </div>
      </div>

      {/* ── Summary KPI Strip ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/80 dark:bg-[#221C17] p-3.5">
          <span className="text-[11px] font-semibold text-[#6E6659] dark:text-[#A89E90] block">
            {localize('Total Registrado', 'Total Requests', 'Total Registrado')}
          </span>
          <span className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums mt-0.5 block">
            {isBusyLoading ? '…' : counts.total}
          </span>
        </div>

        <div className="rounded-xl border border-[#C68A36]/30 bg-[#C68A36]/8 dark:bg-[#C68A36]/14 p-3.5">
          <span className="text-[11px] font-semibold text-[#8F5F14] dark:text-[#F2C374] block">
            {localize('Solicitados / Separação', 'Pending / Prep', 'En Preparación')}
          </span>
          <span className="font-serif-editorial text-2xl font-bold text-[#8F5F14] dark:text-[#F2C374] tabular-nums mt-0.5 block">
            {isBusyLoading ? '…' : counts.inProgress}
          </span>
        </div>

        <div className="rounded-xl border border-[#1D5B79]/25 bg-[#1D5B79]/8 dark:bg-[#1D5B79]/18 p-3.5">
          <span className="text-[11px] font-semibold text-[#164863] dark:text-[#8CD1F0] block">
            {localize('Em Trânsito', 'In Transit', 'En Tránsito')}
          </span>
          <span className="font-serif-editorial text-2xl font-bold text-[#164863] dark:text-[#8CD1F0] tabular-nums mt-0.5 block">
            {isBusyLoading ? '…' : counts.emTransito}
          </span>
        </div>

        <div className="rounded-xl border border-[#2E6B34]/25 bg-[#2E6B34]/8 dark:bg-[#2E6B34]/18 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#235428] dark:text-[#7FE08A]">
              {localize('Entregues', 'Delivered', 'Entregados')}
            </span>
            {!isBusyLoading && counts.entregue > 0 && (
              <span className="text-[#235428] dark:text-[#7FE08A]">
                <AnimatedCompletionCheck
                  key={`kpi-delivered-${counts.entregue}`}
                  fresh={Object.keys(recentlyCompletedIds).length > 0}
                  sizeClass="w-4 h-4"
                />
              </span>
            )}
          </div>
          <span className="font-serif-editorial text-2xl font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums mt-0.5 block">
            {isBusyLoading ? '…' : counts.entregue}
          </span>
        </div>
      </div>

      {/* ── Inline New Replenishment Form ──────────────────────────────────── */}
      {showNewForm && (
        <form
          onSubmit={handleSubmitNewOrder}
          className="rounded-2xl border border-[#C68A36]/50 bg-[#FAF7F2]/80 dark:bg-[#211C17] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DACB] dark:border-[#352C23]">
            <div>
              <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Nova Solicitação de Reposição de Estoque',
                  'New Stock Replenishment Request',
                  'Nueva Solicitud de Reposición'
                )}
              </h4>
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                {localize(
                  'Unidade padrão B2B: Lata UV de 250g (~20 porções). Pedido salvo no histórico e sincronizado com o Firestore.',
                  'B2B unit: 250g UV canister (~20 servings). Saved cleanly to history and Firestore.',
                  'Unidad B2B: Lata UV de 250g (~20 dosis). Guardado en Firestore.'
                )}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
              {tinsCount} {tinsCount === 1 ? localize('lata', 'tin', 'lata') : localize('latas', 'tins', 'latas')} ·{' '}
              {calcEstimatedKg(tinsCount).toFixed(2).replace('.', ',')} kg (~{tinsCount * 20}{' '}
              {localize('doses', 'cups', 'tazas')})
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90] block">
              {localize('Selecione os Blends para Reposição', 'Select Tea Blends', 'Selecciona los Blends')}
            </span>
            <div className="flex flex-wrap gap-2">
              {catalogBlends.map((blend) => {
                const active = selectedBlends.includes(blend);
                return (
                  <button
                    key={blend}
                    type="button"
                    onClick={() => toggleBlendSelection(blend)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#8B2635] border-[#8B2635] text-white'
                        : 'bg-white dark:bg-[#1A1613] border-[#DFD2BF] dark:border-[#3A3027] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#C68A36]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 shrink-0" />}
                    <span>{blend}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                {localize('Outros Blends (opcional)', 'Additional Blends (optional)', 'Otros Blends')}
              </span>
              <input
                type="text"
                value={customBlendInput}
                onChange={(e) => setCustomBlendInput(e.target.value)}
                placeholder="Ex.: Matcha Ceremonial, Chá Branco"
                className="w-full px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                {localize('Quantidade Total (Latas 250g)', 'Quantity (250g Tins)', 'Cantidad (Latas 250g)')}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={STOCK_REPLENISHMENT_CONSTRAINTS.MIN_TINS}
                  max={STOCK_REPLENISHMENT_CONSTRAINTS.MAX_TINS}
                  value={tinsCount}
                  onChange={(e) => setTinsCount(clampTins(e.target.value))}
                  className="w-24 px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs font-semibold tabular-nums text-[#1E1B18] dark:text-[#FAF8F5]"
                />
                {[4, 8, 12, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTinsCount(preset)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer tabular-nums ${
                      tinsCount === preset
                        ? 'border-[#8B2635] bg-[#8B2635]/10 text-[#8B2635] dark:text-[#E88E9B]'
                        : 'border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-[#5C564D] dark:text-[#C7BFB2]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                {localize('Prioridade Logística', 'Dispatch Priority', 'Prioridad')}
              </span>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value === 'urgente' ? 'urgente' : 'normal')
                }
                className="w-full px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
              >
                <option value="normal">
                  {localize('Normal · Envio Padrão 48h–72h', 'Standard · 48h–72h Dispatch', 'Normal · 48h–72h')}
                </option>
                <option value="urgente">
                  {localize('Urgente · Risco de Ruptura no Salão', 'Urgent · Priority Restock', 'Urgente · Prioridad')}
                </option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
              {localize('Observações de Entrega ou Faturamento', 'Logistics or Billing Notes', 'Observaciones')}
            </span>
            <textarea
              rows={2}
              maxLength={STOCK_REPLENISHMENT_CONSTRAINTS.MAX_NOTES_LEN}
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder={localize(
                'Ex.: Entregar até quinta 14h na recepção de compras / faturamento 28 dias...',
                'E.g.: Deliver before Thursday 2 PM at receiving dock...',
                'Ej.: Entregar antes del jueves...'
              )}
              className="w-full px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
            >
              {localize('Cancelar', 'Cancel', 'Cancelar')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? localize('Registrando Pedido...', 'Submitting...', 'Registrando...')
                : localize('Confirmar Solicitação', 'Submit Order', 'Confirmar Solicitud')}
            </button>
          </div>
        </form>
      )}

      {/* ── Error Banner (Non-Blocking Fallback) ───────────────────────────── */}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-[#C68A36]/12 border border-[#C68A36]/30 text-xs text-[#7D5211] dark:text-[#F2C374] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => loadOrders()}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            {localize('Tentar novamente', 'Retry', 'Reintentar')}
          </button>
        </div>
      )}

      {/* ── Status Filters & Search Bar ────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="group"
          aria-label={localize('Filtrar pedidos por status', 'Filter orders by status', 'Filtrar pedidos')}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
        >
          {(
            [
              { id: 'all' as const, label: localize('Todos', 'All', 'Todos'), count: counts.total },
              {
                id: 'solicitado' as const,
                label: localize('Solicitado', 'Requested', 'Solicitado'),
                count: counts.solicitado,
              },
              {
                id: 'em_separacao' as const,
                label: localize('Em Separação', 'Preparing', 'Preparando'),
                count: counts.emSeparacao,
              },
              {
                id: 'em_transito' as const,
                label: localize('Em Trânsito', 'In Transit', 'En Tránsito'),
                count: counts.emTransito,
              },
              {
                id: 'entregue' as const,
                label: localize('Entregue', 'Delivered', 'Entregado'),
                count: counts.entregue,
              },
              {
                id: 'cancelado' as const,
                label: localize('Cancelado', 'Cancelled', 'Cancelado'),
                count: counts.cancelado,
              },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
              >
                {tab.label} ({isBusyLoading ? '…' : tab.count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {externalSearchQuery?.trim() && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#8B2635]/30 bg-[#8B2635]/8 text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] whitespace-nowrap">
              <span>
                {localize('Busca global:', 'Global search:', 'Búsqueda global:')} “{externalSearchQuery.trim()}”
              </span>
              {onClearExternalSearch && (
                <button
                  type="button"
                  onClick={onClearExternalSearch}
                  aria-label={localize('Limpar busca global', 'Clear global search', 'Limpiar búsqueda')}
                  className="p-0.5 rounded hover:bg-[#8B2635]/15 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div className="relative min-w-[230px]">
            <Search className="w-3.5 h-3.5 text-[#8A8072] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label={localize(
                'Buscar pedido por código, blend ou status',
                'Search order by code, blend or status',
                'Buscar pedido por código o blend'
              )}
              placeholder={localize(
                'Filtrar por código REP ou blend...',
                'Filter by REP code or blend...',
                'Filtrar por código REP o blend...'
              )}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8072] focus:outline-none focus:border-[#8B2635]"
            />
          </div>
        </div>
      </div>

      {/* ── Content Area: Skeleton / Empty / List ──────────────────────────── */}
      {isBusyLoading ? (
        <div
          role="status"
          aria-label={localize('Carregando histórico de pedidos...', 'Loading order history...', 'Cargando historial...')}
          className="space-y-3 animate-pulse"
        >
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/70 dark:bg-[#221C17]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-2 flex-1">
                <div className="h-3.5 w-36 rounded bg-gray-200 dark:bg-neutral-800" />
                <div className="h-4 w-64 max-w-full rounded bg-gray-300 dark:bg-neutral-700" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-7 w-28 rounded-lg bg-gray-200 dark:bg-neutral-800" />
                <div className="h-7 w-24 rounded-lg bg-gray-300 dark:bg-neutral-700" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="talcha-panel-enter py-11 px-5 text-center rounded-2xl border border-dashed border-[#D9C8B0] dark:border-[#3A3027] bg-[#FAF7F2]/70 dark:bg-[#1D1813] space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#26201A] border border-[#E5DACB] dark:border-[#3B3229] shadow-sm flex items-center justify-center mx-auto text-[#8B2635] dark:text-[#E88E9B]">
            <PackageCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {orders.length === 0
                ? localize(
                    'Nenhuma solicitação de reposição registrada ainda',
                    'No stock replenishment requests yet',
                    'Aún no hay solicitudes de reposición'
                  )
                : localize(
                    'Nenhum pedido corresponde ao filtro aplicado',
                    'No orders match the current filter',
                    'Ningún pedido coincide con el filtro'
                  )}
            </h4>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90] leading-relaxed">
              {orders.length === 0
                ? localize(
                    'Crie uma solicitação agora ou confira o Monitor de Estoque para acompanhar cada etapa da entrega em tempo real.',
                    'Create a replenishment request now or check the Stock Monitor to track every fulfillment stage in real time.',
                    'Crea una solicitud ahora o consulta el Monitor de Stock para dar seguimiento en vivo.'
                  )
                : localize(
                    'Ajuste a busca ou o filtro de status para visualizar os demais pedidos.',
                    'Clear the search or switch the status filter to see more orders.',
                    'Ajusta la búsqueda o el filtro para ver más pedidos.'
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {orders.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowNewForm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {localize(
                      'Criar Primeira Solicitação',
                      'Create First Request',
                      'Crear Primera Solicitud'
                    )}
                  </span>
                </button>
                {onOpenStockMonitor && (
                  <button
                    type="button"
                    onClick={onOpenStockMonitor}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer transition"
                  >
                    <span>{localize('Ver Monitor de Estoque', 'Open Stock Monitor', 'Ver Monitor de Stock')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchTerm('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer transition"
              >
                <span>{localize('Limpar filtros', 'Clear filters', 'Limpiar filtros')}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const meta = getOrderStatusMeta(order.status, localize);
            const StatusIcon = meta.icon;
            const isExpanded = expandedOrderId === order.id;
            const isConfirmingCancel = confirmCancelId === order.id;
            const isConfirmingDelete = confirmDeleteId === order.id;
            const freshCompletionKey = recentlyCompletedIds[order.id];
            const isFreshCompleted = Boolean(freshCompletionKey && order.status === 'entregue');
            const isDelivered = order.status === 'entregue';
            const blendsPreview =
              order.blendNames.length <= 3
                ? order.blendNames.join(', ')
                : `${order.blendNames.slice(0, 3).join(', ')} +${order.blendNames.length - 3}`;
            const waText = encodeURIComponent(
              `Olá! Gostaria de acompanhar o status do pedido de reposição *${order.orderNumber}* (${order.establishmentName}) — Blends: ${order.blendNames.join(', ')} (${order.totalTins} latas / ${order.estimatedKg}kg).`
            );

            return (
              <article
                key={order.id}
                className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/65 dark:bg-[#211C17] p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-bold text-[#8B2635] dark:text-[#E88E9B]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true" className="text-[#C68A36]">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                        <Calendar className="w-3 h-3 text-[#C68A36]" />
                        {formatDatePt(order.createdAt, language)}
                      </span>
                      <span aria-hidden="true" className="text-[#C68A36]">
                        ·
                      </span>
                      <span className="font-medium text-[#5C564D] dark:text-[#C7BFB2]">
                        {order.source === 'cloud'
                          ? 'Firestore'
                          : localize('Cache Local', 'Local Cache', 'Caché Local')}
                      </span>
                      {order.priority === 'urgente' && (
                        <>
                          <span aria-hidden="true" className="text-[#C68A36]">
                            ·
                          </span>
                          <span className="font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F099A5]">
                            {localize('Prioridade Urgente', 'Urgent', 'Urgente')}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-snug">
                      {blendsPreview}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                      <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                        {order.totalTins}{' '}
                        {order.totalTins === 1
                          ? localize('lata 250g', '250g tin', 'lata 250g')
                          : localize('latas 250g', '250g tins', 'latas 250g')}
                      </span>
                      <span>
                        ({Number(order.estimatedKg).toFixed(2).replace('.', ',')} kg)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.establishmentName}</span>
                    </div>
                  </div>

                  {/* Status Badge & Row Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${meta.badgeClass} ${
                        isFreshCompleted ? 'talcha-check-badge--fresh' : ''
                      }`}
                    >
                      {isDelivered ? (
                        <AnimatedCompletionCheck
                          key={`badge-check-${order.id}-${freshCompletionKey || 'static'}`}
                          fresh={isFreshCompleted}
                          sizeClass="w-4 h-4"
                        />
                      ) : (
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{meta.label}</span>
                    </span>

                    {isAdminUser && (() => {
                      const nextStepMap: Partial<
                        Record<
                          StockReplenishmentStatus,
                          { next: StockReplenishmentStatus; label: string; isComplete?: boolean }
                        >
                      > = {
                        solicitado: {
                          next: 'em_separacao',
                          label: localize('Iniciar Separação', 'Start Prep', 'Iniciar Prep.'),
                        },
                        em_separacao: {
                          next: 'em_transito',
                          label: localize('Despachar', 'Dispatch', 'Despachar'),
                        },
                        em_transito: {
                          next: 'entregue',
                          label: localize('Marcar Entregue', 'Mark Delivered', 'Marcar Entregado'),
                          isComplete: true,
                        },
                      };
                      const quickNext = nextStepMap[order.status];
                      return (
                        <>
                          {quickNext && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleAdminStatusChange(order, quickNext.next)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition ${
                                quickNext.isComplete
                                  ? 'bg-[#2E6B34] hover:bg-[#235428] text-white'
                                  : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                              }`}
                            >
                              {quickNext.isComplete ? (
                                <Check className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{quickNext.label}</span>
                            </button>
                          )}
                          <select
                            value={order.status}
                            disabled={busyOrderId === order.id}
                            onChange={(e) =>
                              handleAdminStatusChange(
                                order,
                                e.target.value as StockReplenishmentStatus
                              )
                            }
                            aria-label={localize('Atualizar status do pedido', 'Update order status', 'Actualizar estado')}
                            className="px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <option value="solicitado">Solicitado</option>
                            <option value="em_separacao">Em Separação</option>
                            <option value="em_transito">Em Trânsito</option>
                            <option value="entregue">Entregue</option>
                            <option value="cancelado">Cancelado</option>
                          </select>
                        </>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedOrderId((curr) => (curr === order.id ? null : order.id))
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>
                        {isExpanded
                          ? localize('Ocultar', 'Hide', 'Ocultar')
                          : localize('Acompanhar', 'Track', 'Seguir')}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* ── Expanded Tracking Pipeline & Details ─────────────────── */}
                {isExpanded && (
                  <div className="pt-3.5 border-t border-[#E8DEC8] dark:border-[#322921] space-y-4">
                    {/* 4-Stage Fulfillment Pipeline */}
                    {order.status !== 'cancelado' ? (
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90]">
                          {localize('Linha do Tempo do Pedido', 'Fulfillment Progress', 'Progreso del Pedido')}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {(
                            [
                              {
                                step: 1,
                                label: localize('1. Solicitado', '1. Requested', '1. Solicitado'),
                                Icon: Clock,
                              },
                              {
                                step: 2,
                                label: localize('2. Em Separação', '2. Preparing', '2. Preparación'),
                                Icon: Box,
                              },
                              {
                                step: 3,
                                label: localize('3. Em Trânsito', '3. In Transit', '3. En Tránsito'),
                                Icon: Truck,
                              },
                              {
                                step: 4,
                                label: localize('4. Entregue', '4. Delivered', '4. Entregado'),
                                Icon: CheckCircle2,
                              },
                            ] as const
                          ).map((stage) => {
                            const reached = meta.step >= stage.step;
                            const current = meta.step === stage.step;
                            const StageIcon = stage.Icon;
                            const isFinalCompletedStage = stage.step === 4 && isDelivered;
                            return (
                              <div
                                key={stage.step}
                                className={`talcha-check-stage-complete rounded-xl p-2.5 border text-xs flex items-center gap-2 ${
                                  isFinalCompletedStage
                                    ? `border-[#2E6B34]/45 bg-[#2E6B34]/12 dark:bg-[#2E6B34]/22 text-[#235428] dark:text-[#7FE08A] font-bold ${
                                        isFreshCompleted ? 'talcha-check-badge--fresh' : ''
                                      }`
                                    : current
                                    ? 'border-[#8B2635] bg-[#8B2635]/8 dark:bg-[#8B2635]/18 text-[#8B2635] dark:text-[#F099A5] font-bold'
                                    : reached
                                    ? 'border-[#2E6B34]/35 bg-[#2E6B34]/8 dark:bg-[#2E6B34]/15 text-[#235428] dark:text-[#7FE08A] font-semibold'
                                    : 'border-[#E5DACB] dark:border-[#352C23] bg-white/60 dark:bg-[#1A1613]/60 text-[#7A7165] dark:text-[#8E8477]'
                                }`}
                              >
                                {isFinalCompletedStage ? (
                                  <AnimatedCompletionCheck
                                    key={`stage-check-${order.id}-${freshCompletionKey || 'static'}`}
                                    fresh={isFreshCompleted}
                                    sizeClass="w-4 h-4"
                                  />
                                ) : (
                                  <StageIcon className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span className="truncate">{stage.label}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                            {meta.desc}
                          </p>
                          {isAdminUser && order.status === 'em_transito' && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleAdminStatusChange(order, 'entregue')}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#2E6B34] hover:bg-[#235428] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60 transition"
                            >
                              <Check className="w-3 h-3 shrink-0" />
                              <span>{localize('Concluir Entrega', 'Complete Delivery', 'Completar Entrega')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="px-3.5 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white/70 dark:bg-[#1A1613]/70 text-xs text-[#6E6659] dark:text-[#A89E90]">
                        {meta.desc}
                      </div>
                    )}

                    {/* All Blends & Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Solicitante', 'Requester', 'Solicitante')}
                        </span>
                        <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                          {order.requesterName}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Canal de Origem', 'Channel', 'Canal')}
                        </span>
                        <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                          {getChannelLabel(order.channel, localize)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Última Atualização', 'Last Updated', 'Actualizado')}
                        </span>
                        <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium tabular-nums">
                          {formatDateTimePt(order.updatedAt || order.createdAt, language)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block mb-1.5">
                        {localize('Blends da Remessa', 'Requested Blends', 'Blends del Pedido')}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {order.blendNames.map((blend, idx) => (
                          <span
                            key={`${order.id}-blend-${idx}`}
                            className="px-2.5 py-1 rounded-md bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] text-[11px] font-medium text-[#1E1B18] dark:text-[#FAF8F5]"
                          >
                            {blend}
                          </span>
                        ))}
                      </div>
                    </div>

                    {order.notes && (
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Observações Logísticas', 'Logistics Notes', 'Observaciones')}
                        </span>
                        <p className="text-xs text-[#4F4840] dark:text-[#C7BFB2] mt-0.5">
                          {order.notes}
                        </p>
                      </div>
                    )}

                    {/* Action Footer */}
                    <div className="pt-2 border-t border-[#E8DEC8] dark:border-[#322921] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => handleReorder(order)}
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{localize('Repetir Pedido', 'Reorder Batch', 'Repetir Pedido')}</span>
                        </button>

                        <a
                          href={`https://wa.me/${COMMERCIAL_WHATSAPP}?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#2E6B34]/12 hover:bg-[#2E6B34]/20 text-[#235428] dark:text-[#7FE08A] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>
                            {localize(
                              'Falar com Logística',
                              'WhatsApp Support',
                              'WhatsApp Logística'
                            )}
                          </span>
                        </a>

                        {order.status === 'solicitado' && !isConfirmingCancel && (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(order.id)}
                            className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:border-[#8B2635] text-[#5C564D] dark:text-[#C7BFB2] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {localize('Cancelar Pedido', 'Cancel Order', 'Cancelar Pedido')}
                          </button>
                        )}

                        {order.status === 'solicitado' && isConfirmingCancel && (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleCancelOrder(order)}
                              className="px-2.5 py-1 rounded-md bg-[#8B2635] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              {localize('Confirmar Cancelamento', 'Confirm Cancel', 'Confirmar')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="px-2.5 py-1 rounded-md border border-[#DFD2BF] dark:border-[#3A3027] text-[11px] font-semibold cursor-pointer"
                            >
                              {localize('Voltar', 'Back', 'Volver')}
                            </button>
                          </span>
                        )}
                      </div>

                      {(order.status === 'solicitado' || order.status === 'cancelado' || isAdminUser) && (
                        <div>
                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(order.id)}
                              title={localize('Excluir registro', 'Delete order', 'Eliminar')}
                              className="p-1.5 rounded-lg text-[#8A8072] hover:text-[#8B2635] hover:bg-[#8B2635]/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() => handleDeleteOrder(order)}
                                className="px-2 py-1 rounded-md bg-[#8B2635] text-white cursor-pointer"
                              >
                                {localize('Excluir', 'Delete', 'Eliminar')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-md border border-[#DFD2BF] dark:border-[#3A3027] text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
                              >
                                {localize('Não', 'No', 'No')}
                              </button>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
