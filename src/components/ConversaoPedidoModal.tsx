/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { dispatchSupplierWebhookEvent } from '../services/supplierWebhooksService';

// ─────────────────────────────────────────────────────────────────────────────
// Types & Blueprint Constraints (synced verbatim with firebase-blueprint.json)
// ─────────────────────────────────────────────────────────────────────────────
export type OrderFulfillmentStatus =
  | 'solicitado'
  | 'em_separacao'
  | 'em_transito'
  | 'entregue'
  | 'cancelado';

export interface ApprovedProposalSummary {
  id: string;
  codigo: string;
  titulo: string;
  estabelecimento: string;
  segmento: string;
  formatoServico?: string;
  status: string;
  valorMensalEstimado: number;
  margemBrutaPct: number;
  investimentoInicial?: number;
  xicarasDia: number;
  precoVendaXicara: number;
  condicaoPagamento?: string;
  prazoEntregaDias?: number;
  validadeAte?: string;
  itensCount: number;
  blends: string[];
  observacoesComerciais?: string;
  aprovadoPorNome?: string;
  aprovadoPorCargo?: string;
  numeroPedidoCompra?: string;
  decisaoNota?: string;
  decisaoEm?: string;
  orderId?: string;
  orderNumber?: string;
  orderCreatedAt?: string;
}

export interface LinkedOrderStatusRecord {
  id: string;
  orderNumber: string;
  status: OrderFulfillmentStatus;
  totalTins: number;
  estimatedKg: number;
  priority: 'normal' | 'urgente';
  blendNames: string[];
  establishmentName: string;
  requesterName: string;
  notes?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  source: 'cloud' | 'local';
}

export interface ConversaoPedidoModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposals: ApprovedProposalSummary[];
  initialProposalId?: string | null;
  initialTab?: 'convert' | 'tracking';
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentFallback?: string;
  requesterFallback?: string;
  language?: 'pt' | 'en' | 'es';
  onOrderConverted?: (info: {
    proposalId: string;
    orderId: string;
    orderNumber: string;
    orderCreatedAt: string;
  }) => void;
  onJumpToOrders?: (orderNumber?: string) => void;
  onOpenPropostasHub?: () => void;
  onRefreshProposals?: () => Promise<void> | void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

interface BlendLineItem {
  id: string;
  name: string;
  tins: number;
}

const ORDER_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LEN: 128,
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

const STORAGE_KEY_PREFIX = 'talchapidia_stock_replenishments_v1_';
const COMMERCIAL_WHATSAPP = '5511925963961';

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function sanitizeId(raw: string, fallback = 'rep_prop'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, ORDER_CONSTRAINTS.MAX_ID_LEN);
  return cleaned && ORDER_CONSTRAINTS.ID_PATTERN.test(cleaned) ? cleaned : fallback;
}

function sanitizeStr(raw: unknown, maxLen: number, fallback = ''): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function clampTins(n: number): number {
  const rounded = Math.round(Number(n) || 0);
  return Math.max(ORDER_CONSTRAINTS.MIN_TINS, Math.min(ORDER_CONSTRAINTS.MAX_TINS, rounded || 1));
}

function calcKg(totalTins: number): number {
  const raw = Math.round(totalTins * 0.25 * 100) / 100;
  return Math.max(ORDER_CONSTRAINTS.MIN_KG, Math.min(ORDER_CONSTRAINTS.MAX_KG, raw));
}

function isFulfillmentStatus(v: unknown): v is OrderFulfillmentStatus {
  return (
    v === 'solicitado' ||
    v === 'em_separacao' ||
    v === 'em_transito' ||
    v === 'entregue' ||
    v === 'cancelado'
  );
}

function generateOrderNumberFromProposal(codigoOrId: string): string {
  const year = new Date().getFullYear();
  const rawDigits = String(codigoOrId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(-6);
  const suffix = rawDigits.length >= 3 ? rawDigits : String(Date.now()).slice(-5);
  return `REP-${year}-${suffix}`.slice(0, ORDER_CONSTRAINTS.MAX_ORDER_NUMBER_LEN);
}

function estimateInitialBlendLines(prop: ApprovedProposalSummary): BlendLineItem[] {
  const sourceBlends =
    Array.isArray(prop.blends) && prop.blends.length > 0
      ? prop.blends.map((b) => sanitizeStr(b, ORDER_CONSTRAINTS.MAX_BLEND_NAME_LEN)).filter(Boolean)
      : ['Earl Grey Especial', 'Cherry Rose'];
  const uniqueBlends = Array.from(new Set(sourceBlends)).slice(0, ORDER_CONSTRAINTS.MAX_BLENDS);

  const byInvestment =
    typeof prop.investimentoInicial === 'number' && prop.investimentoInicial > 0
      ? Math.round(prop.investimentoInicial / 120)
      : 0;
  const byCups = Math.ceil((Math.max(10, Number(prop.xicarasDia) || 20) * 15) / 20);
  const targetTotal = Math.max(
    uniqueBlends.length,
    Math.min(120, byInvestment > 0 ? byInvestment : byCups)
  );
  const perBlend = Math.max(1, Math.floor(targetTotal / uniqueBlends.length));
  let remainder = Math.max(0, targetTotal - perBlend * uniqueBlends.length);

  return uniqueBlends.map((name, idx) => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    return {
      id: `line_${idx}_${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || idx}`,
      name,
      tins: perBlend + extra,
    };
  });
}

function formatBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDateShort(iso?: string | null, lang: 'pt' | 'en' | 'es' = 'pt'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

function getStatusInfo(
  status: OrderFulfillmentStatus,
  localize: (pt: string, en?: string, es?: string) => string
) {
  switch (status) {
    case 'entregue':
      return {
        label: localize('Entregue', 'Delivered', 'Entregado'),
        detail: localize(
          'Pedido recebido no estabelecimento.',
          'Order delivered to establishment.',
          'Pedido entregado.'
        ),
        step: 4,
        textClass: 'text-[#235428] dark:text-[#7FE08A]',
        barClass: 'bg-[#2E6B34]',
        Icon: PackageCheck,
      };
    case 'em_transito':
      return {
        label: localize('Em Trânsito', 'In Transit', 'En Tránsito'),
        detail: localize(
          'Remessa expedida e em rota de entrega.',
          'Batch dispatched and in transit.',
          'Lote en ruta de entrega.'
        ),
        step: 3,
        textClass: 'text-[#164863] dark:text-[#8CD1F0]',
        barClass: 'bg-[#1D5B79]',
        Icon: Truck,
      };
    case 'em_separacao':
      return {
        label: localize('Em Separação', 'Preparing', 'En Preparación'),
        detail: localize(
          'Pesagem, selagem das latas UV e faturamento.',
          'Weighing, UV canister sealing and invoicing.',
          'Pesaje, envasado y facturación.'
        ),
        step: 2,
        textClass: 'text-[#8F5F14] dark:text-[#F2C374]',
        barClass: 'bg-[#C68A36]',
        Icon: Box,
      };
    case 'cancelado':
      return {
        label: localize('Cancelado', 'Cancelled', 'Cancelado'),
        detail: localize(
          'Pedido encerrado antes da expedição.',
          'Order cancelled before dispatch.',
          'Pedido cancelado antes del despacho.'
        ),
        step: 0,
        textClass: 'text-[#6E6659] dark:text-[#A89E90]',
        barClass: 'bg-[#9E9589]',
        Icon: Ban,
      };
    case 'solicitado':
    default:
      return {
        label: localize('Solicitado', 'Requested', 'Solicitado'),
        detail: localize(
          'Registrado na fila do Centro de Distribuição Talchá.',
          'Logged in the Talchá distribution queue.',
          'Registrado en la cola de distribución.'
        ),
        step: 1,
        textClass: 'text-[#8B2635] dark:text-[#F099A5]',
        barClass: 'bg-[#8B2635]',
        Icon: Clock,
      };
  }
}

function readLocalOrderMap(uid?: string | null): Map<string, LinkedOrderStatusRecord> {
  const map = new Map<string, LinkedOrderStatusRecord>();
  const safeUid = sanitizeId(uid || 'guest', 'guest');
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${safeUid}`);
    if (!raw) return map;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return map;
    for (const item of list) {
      if (!item || !item.id) continue;
      const totalTins = clampTins(Number(item.totalTins) || 1);
      map.set(String(item.id), {
        id: String(item.id),
        orderNumber: sanitizeStr(item.orderNumber, 40, 'REP-LOCAL'),
        status: isFulfillmentStatus(item.status) ? item.status : 'solicitado',
        totalTins,
        estimatedKg: Number(item.estimatedKg) || calcKg(totalTins),
        priority: item.priority === 'urgente' ? 'urgente' : 'normal',
        blendNames: Array.isArray(item.blendNames)
          ? item.blendNames.map((b: unknown) => sanitizeStr(b, 100)).filter(Boolean)
          : [],
        establishmentName: sanitizeStr(item.establishmentName, 150, 'Estabelecimento Parceiro'),
        requesterName: sanitizeStr(item.requesterName, 120, 'Compras B2B'),
        notes: item.notes ? sanitizeStr(item.notes, 500) : '',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : null,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : null,
        source: item.source === 'cloud' ? 'cloud' : 'local',
      });
    }
  } catch {
    // ignore storage read errors
  }
  return map;
}

function upsertLocalOrder(uid: string | null | undefined, record: LinkedOrderStatusRecord) {
  const safeUid = sanitizeId(uid || 'guest', 'guest');
  try {
    const key = `${STORAGE_KEY_PREFIX}${safeUid}`;
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed : [];
    const payload = {
      ...record,
      uid: safeUid,
      ownerId: safeUid,
      channel: 'dashboard',
    };
    const next = [payload, ...list.filter((item: any) => item && item.id !== record.id)].slice(0, 60);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function decodeFirestoreTimestamp(field: any): string | null {
  if (!field) return null;
  if (typeof field.timestampValue === 'string') return field.timestampValue;
  if (typeof field.stringValue === 'string') return field.stringValue;
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Modal Component
// ─────────────────────────────────────────────────────────────────────────────
export default function ConversaoPedidoModal({
  isOpen,
  onClose,
  proposals,
  initialProposalId,
  initialTab,
  uid,
  emailVerified = false,
  isAdmin = false,
  establishmentFallback = 'Estabelecimento Parceiro',
  requesterFallback = 'Compras B2B',
  language = 'pt',
  onOrderConverted,
  onJumpToOrders,
  onOpenPropostasHub,
  onRefreshProposals,
  onStatusFeedback,
}: ConversaoPedidoModalProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const modalRef = useRef<HTMLDivElement>(null);

  const approvedProposals = useMemo(
    () => proposals.filter((p) => p.status === 'aprovada'),
    [proposals]
  );

  const [localLinkedOverrides, setLocalLinkedOverrides] = useState<
    Record<string, { orderId: string; orderNumber: string; orderCreatedAt: string }>
  >({});

  const pendingProposals = useMemo(
    () => approvedProposals.filter((p) => !p.orderId && !localLinkedOverrides[p.id]),
    [approvedProposals, localLinkedOverrides]
  );

  const convertedProposals = useMemo(
    () =>
      approvedProposals
        .filter((p) => Boolean(p.orderId || localLinkedOverrides[p.id]))
        .map((p) => {
          const ov = localLinkedOverrides[p.id];
          return ov
            ? {
                ...p,
                orderId: ov.orderId,
                orderNumber: ov.orderNumber,
                orderCreatedAt: ov.orderCreatedAt,
              }
            : p;
        }),
    [approvedProposals, localLinkedOverrides]
  );

  const [modalTab, setModalTab] = useState<'convert' | 'tracking'>('convert');
  const [selectedPropId, setSelectedPropId] = useState<string | null>(null);
  const [lines, setLines] = useState<BlendLineItem[]>([]);
  const [customBlendName, setCustomBlendName] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [priority, setPriority] = useState<'normal' | 'urgente'>('normal');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [convertedConfirmation, setConvertedConfirmation] = useState<{
    proposal: ApprovedProposalSummary;
    order: LinkedOrderStatusRecord;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live order status tracking state
  const [orderMap, setOrderMap] = useState<Record<string, LinkedOrderStatusRecord>>({});
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const activeProposal = useMemo(() => {
    if (!selectedPropId) return pendingProposals[0] || null;
    return pendingProposals.find((p) => p.id === selectedPropId) || pendingProposals[0] || null;
  }, [pendingProposals, selectedPropId]);

  const hydrateFormFromProposal = useCallback((prop: ApprovedProposalSummary | null) => {
    if (!prop) {
      setLines([]);
      setPoNumber('');
      setPriority('normal');
      setNotes('');
      setCustomBlendName('');
      return;
    }
    setLines(estimateInitialBlendLines(prop));
    setPoNumber(prop.numeroPedidoCompra || '');
    setPriority('normal');
    setCustomBlendName('');
    const parts = [
      `Pedido oficial · Proposta ${prop.codigo}`,
      prop.condicaoPagamento ? `Condição: ${prop.condicaoPagamento}` : '',
      prop.prazoEntregaDias ? `Prazo: ${prop.prazoEntregaDias} dias úteis` : '',
    ].filter(Boolean);
    setNotes(sanitizeStr(parts.join(' · '), ORDER_CONSTRAINTS.MAX_NOTES_LEN));
  }, []);

  // Load live order statuses from Firestore REST + local cache when modal opens
  const fetchLinkedOrderStatuses = useCallback(async () => {
    setLoadingOrders(true);
    const localMap = readLocalOrderMap(uid);
    const merged: Record<string, LinkedOrderStatusRecord> = {};
    localMap.forEach((v, k) => {
      merged[k] = v;
    });

    const bridge = getBridge();
    const fbCfg = bridge?.firebase?.config;
    const fbAuthUser = bridge?.firebase?.auth?.currentUser;
    const effectiveUid = uid || fbAuthUser?.uid;

    if (effectiveUid && emailVerified && fbCfg?.projectId && fbAuthUser) {
      try {
        const idToken = await fbAuthUser.getIdToken();
        const dbId = fbCfg.firestoreDatabaseId || '(default)';
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          fbCfg.projectId
        )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;

        const filters: any[] = [
          {
            fieldFilter: {
              field: { fieldPath: 'ownerId' },
              op: 'EQUAL',
              value: { stringValue: effectiveUid },
            },
          },
          {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'EQUAL',
              value: { stringValue: effectiveUid },
            },
          },
        ];

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'stock_replenishments' }],
              where: {
                compositeFilter: { op: 'AND', filters },
              },
              limit: 60,
            },
          }),
        });

        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json)) {
            for (const entry of json) {
              const f = entry?.document?.fields;
              if (!f) continue;
              const docName = String(entry.document.name || '');
              const docId = String(f.id?.stringValue || docName.split('/').pop() || '');
              if (!docId) continue;
              const blendsRaw = f.blendNames?.arrayValue?.values;
              const blendNames = Array.isArray(blendsRaw)
                ? blendsRaw.map((v: any) => sanitizeStr(v?.stringValue, 100)).filter(Boolean)
                : [];
              const totalTins = clampTins(
                Number(f.totalTins?.integerValue ?? f.totalTins?.doubleValue ?? 1)
              );
              const rec: LinkedOrderStatusRecord = {
                id: docId,
                orderNumber: sanitizeStr(f.orderNumber?.stringValue, 40, 'REP-B2B'),
                status: isFulfillmentStatus(f.status?.stringValue)
                  ? f.status.stringValue
                  : 'solicitado',
                totalTins,
                estimatedKg:
                  Number(f.estimatedKg?.doubleValue ?? f.estimatedKg?.integerValue ?? 0) ||
                  calcKg(totalTins),
                priority: f.priority?.stringValue === 'urgente' ? 'urgente' : 'normal',
                blendNames,
                establishmentName: sanitizeStr(
                  f.establishmentName?.stringValue,
                  150,
                  establishmentFallback
                ),
                requesterName: sanitizeStr(
                  f.requesterName?.stringValue,
                  120,
                  requesterFallback
                ),
                notes: sanitizeStr(f.notes?.stringValue, 500),
                createdAt: decodeFirestoreTimestamp(f.createdAt),
                updatedAt: decodeFirestoreTimestamp(f.updatedAt),
                source: 'cloud',
              };
              merged[docId] = rec;
              upsertLocalOrder(effectiveUid, rec);
            }
          }
        }
      } catch {
        // Resiliently keep local cached statuses
      }
    }

    setOrderMap(merged);
    setLoadingOrders(false);
  }, [emailVerified, establishmentFallback, requesterFallback, uid]);

  // Reset modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setModalError(null);
    setConvertedConfirmation(null);
    setConfirmCancelId(null);

    const requestedProp = initialProposalId
      ? approvedProposals.find((p) => p.id === initialProposalId)
      : null;

    if (initialTab) {
      setModalTab(initialTab);
    } else if (requestedProp && (requestedProp.orderId || localLinkedOverrides[requestedProp.id])) {
      setModalTab('tracking');
    } else if (pendingProposals.length > 0) {
      setModalTab('convert');
    } else {
      setModalTab('tracking');
    }

    const nextSelected =
      (requestedProp && !requestedProp.orderId ? requestedProp : pendingProposals[0]) || null;
    setSelectedPropId(nextSelected ? nextSelected.id : null);
    hydrateFormFromProposal(nextSelected);
    fetchLinkedOrderStatuses();
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-hydrate form when user selects another proposal
  useEffect(() => {
    if (!isOpen) return;
    hydrateFormFromProposal(activeProposal);
    setModalError(null);
  }, [activeProposal?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape key & scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    modalRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose, submitting]);

  const totalTins = useMemo(
    () =>
      Math.min(
        ORDER_CONSTRAINTS.MAX_TINS,
        lines.reduce((acc, item) => acc + clampTins(item.tins), 0)
      ),
    [lines]
  );

  const estimatedKg = useMemo(() => (totalTins > 0 ? calcKg(totalTins) : 0), [totalTins]);
  const estimatedCups = useMemo(() => totalTins * 20, [totalTins]);

  const handleUpdateLineTins = (lineId: string, deltaOrValue: number, absolute = false) => {
    setLines((prev) =>
      prev.map((item) => {
        if (item.id !== lineId) return item;
        const nextVal = absolute ? deltaOrValue : item.tins + deltaOrValue;
        return { ...item, tins: Math.max(1, Math.min(200, Math.round(nextVal) || 1)) };
      })
    );
  };

  const handleRemoveLine = (lineId: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== lineId) : prev));
  };

  const handleAddBlendLine = () => {
    const cleaned = sanitizeStr(customBlendName, ORDER_CONSTRAINTS.MAX_BLEND_NAME_LEN);
    if (!cleaned || lines.length >= ORDER_CONSTRAINTS.MAX_BLENDS) return;
    if (lines.some((l) => l.name.toLowerCase() === cleaned.toLowerCase())) {
      setCustomBlendName('');
      return;
    }
    setLines((prev) => [
      ...prev,
      { id: `custom_${Date.now()}`, name: cleaned, tins: 2 },
    ]);
    setCustomBlendName('');
  };

  const handleConvertOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProposal || submitting) return;

    if (lines.length < ORDER_CONSTRAINTS.MIN_BLENDS) {
      setModalError(
        localize(
          'Inclua ao menos 1 blend no pedido oficial.',
          'Include at least 1 blend in the purchase order.',
          'Incluye al menos 1 blend.'
        )
      );
      return;
    }

    const totalClamped = Math.max(
      ORDER_CONSTRAINTS.MIN_TINS,
      Math.min(
        ORDER_CONSTRAINTS.MAX_TINS,
        lines.reduce((acc, l) => acc + clampTins(l.tins), 0)
      )
    );
    const kgVal = calcKg(totalClamped);
    const blendNames = lines
      .map((l) => sanitizeStr(l.name, ORDER_CONSTRAINTS.MAX_BLEND_NAME_LEN))
      .filter(Boolean)
      .slice(0, ORDER_CONSTRAINTS.MAX_BLENDS);

    const bridge = getBridge();
    const fb = bridge?.firebase;
    const effectiveUid = sanitizeId(uid || fb?.auth?.currentUser?.uid || 'guest', 'guest');
    const orderId = sanitizeId(`rep_prop_${activeProposal.id}`);
    const orderNumber = generateOrderNumberFromProposal(
      activeProposal.codigo || activeProposal.id
    );
    const orderCreatedAt = new Date().toISOString().slice(0, 30);
    const establishmentName = sanitizeStr(
      activeProposal.estabelecimento || establishmentFallback,
      ORDER_CONSTRAINTS.MAX_ESTABLISHMENT_LEN,
      'Estabelecimento Parceiro'
    );
    const requesterName = sanitizeStr(
      activeProposal.aprovadoPorNome || requesterFallback,
      ORDER_CONSTRAINTS.MAX_REQUESTER_LEN,
      'Compras B2B'
    );
    const cleanPo = sanitizeStr(poNumber, 60);
    const lineSummary = lines
      .slice(0, 6)
      .map((l) => `${l.name}:${l.tins}L`)
      .join(', ');
    const noteParts = [
      cleanPo ? `PO: ${cleanPo}` : '',
      notes.trim(),
      lineSummary ? `Itens: ${lineSummary}` : '',
    ].filter(Boolean);
    const finalNotes = sanitizeStr(noteParts.join(' · '), ORDER_CONSTRAINTS.MAX_NOTES_LEN);

    setSubmitting(true);
    setModalError(null);

    let savedSource: 'cloud' | 'local' = 'local';

    try {
      if (effectiveUid !== 'guest' && emailVerified && fb?.db && fb?.doc && fb?.setDoc) {
        const orderRef = fb.doc(fb.db, 'stock_replenishments', orderId);
        let existsAlready = false;
        if (typeof fb.getDoc === 'function') {
          try {
            const snap = await fb.getDoc(orderRef);
            existsAlready = Boolean(snap && typeof snap.exists === 'function' && snap.exists());
          } catch {
            existsAlready = false;
          }
        }

        if (!existsAlready) {
          const payload: Record<string, any> = {
            id: orderId,
            uid: effectiveUid,
            ownerId: effectiveUid,
            orderNumber,
            establishmentName,
            requesterName,
            blendNames,
            totalTins: totalClamped,
            estimatedKg: kgVal,
            priority,
            channel: 'dashboard',
            status: 'solicitado',
            createdAt: fb.serverTimestamp(),
            updatedAt: fb.serverTimestamp(),
          };
          if (finalNotes) payload.notes = finalNotes;
          await fb.setDoc(orderRef, payload);
        }

        // Link proposal back to official purchase order (respecting anti-overwrite rule)
        if (!activeProposal.orderId && typeof fb.updateDoc === 'function') {
          try {
            await fb.updateDoc(fb.doc(fb.db, 'propostas_b2b', activeProposal.id), {
              orderId,
              orderNumber,
              orderCreatedAt,
              updatedAt: fb.serverTimestamp(),
            });
          } catch {
            // Non-fatal if already linked in parallel tab
          }
        }
        savedSource = 'cloud';
      }

      const record: LinkedOrderStatusRecord = {
        id: orderId,
        orderNumber,
        status: 'solicitado',
        totalTins: totalClamped,
        estimatedKg: kgVal,
        priority,
        blendNames,
        establishmentName,
        requesterName,
        notes: finalNotes,
        createdAt: orderCreatedAt,
        updatedAt: orderCreatedAt,
        source: savedSource,
      };

      upsertLocalOrder(effectiveUid, record);
      setOrderMap((prev) => ({ ...prev, [orderId]: record }));
      setLocalLinkedOverrides((prev) => ({
        ...prev,
        [activeProposal.id]: { orderId, orderNumber, orderCreatedAt },
      }));

      try {
        window.dispatchEvent(
          new CustomEvent('talcha_replenishment_created', {
            detail: {
              ...record,
              uid: effectiveUid,
              ownerId: effectiveUid,
              channel: 'dashboard',
            },
          })
        );
      } catch {
        // ignore event dispatch errors
      }

      setConvertedConfirmation({
        proposal: {
          ...activeProposal,
          orderId,
          orderNumber,
          orderCreatedAt,
        },
        order: record,
      });

      onOrderConverted?.({
        proposalId: activeProposal.id,
        orderId,
        orderNumber,
        orderCreatedAt,
      });

      dispatchSupplierWebhookEvent({
        event: 'order_converted',
        proposal: {
          id: activeProposal.id,
          codigo: activeProposal.codigo,
          titulo: activeProposal.titulo,
          estabelecimento: activeProposal.estabelecimento,
          segmento: activeProposal.segmento,
          valorMensalEstimado: activeProposal.valorMensalEstimado,
          margemBrutaPct: activeProposal.margemBrutaPct,
          xicarasDia: activeProposal.xicarasDia,
          blends: activeProposal.blends,
          aprovadoPorNome: activeProposal.aprovadoPorNome,
          aprovadoPorCargo: activeProposal.aprovadoPorCargo,
          numeroPedidoCompra: activeProposal.numeroPedidoCompra,
          orderNumber,
          decisaoEm: activeProposal.decisaoEm,
          decisaoNota: activeProposal.decisaoNota,
        },
      }).catch(() => {});
      onRefreshProposals?.();
      onStatusFeedback?.(
        'success',
        localize(
          `Pedido oficial ${orderNumber} emitido a partir da proposta ${activeProposal.codigo}.`,
          `Purchase order ${orderNumber} created from proposal ${activeProposal.codigo}.`,
          `Pedido oficial ${orderNumber} emitido desde ${activeProposal.codigo}.`
        )
      );
    } catch (err: any) {
      if (fb?.handleFirestoreError) {
        try {
          fb.handleFirestoreError(err, 'create', `stock_replenishments/${orderId}`);
        } catch {
          // logged cleanly
        }
      }
      setModalError(
        localize(
          'Não foi possível emitir o pedido oficial agora. Verifique sua conexão e tente novamente.',
          'Could not issue the purchase order right now. Check your connection and try again.',
          'No se pudo emitir el pedido oficial ahora.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminStatusChange = async (
    order: LinkedOrderStatusRecord,
    nextStatus: OrderFulfillmentStatus
  ) => {
    if (!isAdmin || busyOrderId) return;
    setBusyOrderId(order.id);
    const bridge = getBridge();
    const fb = bridge?.firebase;
    const nowIso = new Date().toISOString();

    try {
      if (order.source === 'cloud' && emailVerified && fb?.db && fb?.doc && fb?.updateDoc) {
        await fb.updateDoc(fb.doc(fb.db, 'stock_replenishments', order.id), {
          status: nextStatus,
          updatedAt: fb.serverTimestamp(),
        });
      }
      const updated = { ...order, status: nextStatus, updatedAt: nowIso };
      setOrderMap((prev) => ({ ...prev, [order.id]: updated }));
      upsertLocalOrder(uid, updated);
      try {
        window.dispatchEvent(
          new CustomEvent('talcha_replenishment_created', { detail: updated })
        );
      } catch {}
      onStatusFeedback?.(
        'success',
        localize(
          `Status de ${order.orderNumber} atualizado para ${getStatusInfo(nextStatus, localize).label}.`,
          `${order.orderNumber} updated to ${getStatusInfo(nextStatus, localize).label}.`,
          `Estado de ${order.orderNumber} actualizado.`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize(
          'Erro ao atualizar o status do pedido.',
          'Failed to update order status.',
          'Error al actualizar el estado.'
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePartnerCancelOrder = async (order: LinkedOrderStatusRecord) => {
    if (busyOrderId || order.status !== 'solicitado') return;
    setBusyOrderId(order.id);
    const bridge = getBridge();
    const fb = bridge?.firebase;
    const nowIso = new Date().toISOString();
    const updatedNote = sanitizeStr(
      order.notes
        ? `${order.notes} · Cancelado no Dashboard`
        : 'Cancelado pelo parceiro no Dashboard',
      ORDER_CONSTRAINTS.MAX_NOTES_LEN
    );

    try {
      if (order.source === 'cloud' && emailVerified && fb?.db && fb?.doc && fb?.updateDoc) {
        await fb.updateDoc(fb.doc(fb.db, 'stock_replenishments', order.id), {
          status: 'cancelado',
          notes: updatedNote,
          updatedAt: fb.serverTimestamp(),
        });
      }
      const updated: LinkedOrderStatusRecord = {
        ...order,
        status: 'cancelado',
        notes: updatedNote,
        updatedAt: nowIso,
      };
      setOrderMap((prev) => ({ ...prev, [order.id]: updated }));
      upsertLocalOrder(uid, updated);
      setConfirmCancelId(null);
      try {
        window.dispatchEvent(
          new CustomEvent('talcha_replenishment_created', { detail: updated })
        );
      } catch {}
      onStatusFeedback?.(
        'success',
        localize(
          `Pedido ${order.orderNumber} cancelado.`,
          `Order ${order.orderNumber} cancelled.`,
          `Pedido ${order.orderNumber} cancelado.`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize(
          'Não foi possível cancelar o pedido agora.',
          'Could not cancel the order right now.',
          'No se pudo cancelar el pedido.'
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCopyOrderSummary = async (
    prop: ApprovedProposalSummary,
    order: LinkedOrderStatusRecord
  ) => {
    const text = [
      `Pedido Oficial Talchá: ${order.orderNumber}`,
      `Proposta Vinculada: ${prop.codigo} · ${prop.titulo}`,
      `Estabelecimento: ${order.establishmentName}`,
      `Status: ${getStatusInfo(order.status, localize).label}`,
      `Volume: ${order.totalTins} latas 250g (${order.estimatedKg.toFixed(2).replace('.', ',')} kg)`,
      `Blends: ${order.blendNames.join(', ')}`,
      order.notes ? `Observações: ${order.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // clipboard fallback omitted cleanly
    }
  };

  if (!isOpen) return null;

  const stages = [
    { step: 1, label: localize('Solicitado', 'Requested', 'Solicitado'), Icon: Clock },
    { step: 2, label: localize('Em Separação', 'Preparing', 'Preparación'), Icon: Box },
    { step: 3, label: localize('Em Trânsito', 'In Transit', 'En Tránsito'), Icon: Truck },
    { step: 4, label: localize('Entregue', 'Delivered', 'Entregado'), Icon: CheckCircle2 },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="heading-conversao-pedido-modal"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget && !submitting) onClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[#FAF7F2] dark:bg-[#171310] border border-[#DFD2BF] dark:border-[#3A3027] shadow-2xl overflow-hidden focus:outline-none"
      >
        {/* ── Modal Header ──────────────────────────────────────────────────── */}
        <header className="px-5 sm:px-6 py-4 bg-white dark:bg-[#1C1713] border-b border-[#EDE3D5] dark:border-[#2E251D] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6659] dark:text-[#A89E90]">
              <span className="font-semibold text-[#8B2635] dark:text-[#F099A5]">
                {localize('Conversão B2B', 'B2B Order Conversion', 'Conversión B2B')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {pendingProposals.length}{' '}
                {pendingProposals.length === 1
                  ? localize('aprovada aguardando pedido', 'approved awaiting order', 'aprobada pendiente')
                  : localize('aprovadas aguardando pedido', 'approved awaiting order', 'aprobadas pendientes')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {convertedProposals.length}{' '}
                {convertedProposals.length === 1
                  ? localize('pedido emitido', 'issued order', 'pedido emitido')
                  : localize('pedidos emitidos', 'issued orders', 'pedidos emitidos')}
              </span>
            </div>
            <h2
              id="heading-conversao-pedido-modal"
              className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-tight"
            >
              {localize(
                'Converter Propostas Aprovadas em Pedidos Oficiais',
                'Convert Approved Proposals to Purchase Orders',
                'Convertir Propuestas Aprobadas en Pedidos'
              )}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={localize('Fechar modal', 'Close modal', 'Cerrar')}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#231D18] hover:bg-[#F2EAE0] dark:hover:bg-[#2D251E] text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* ── Segmented View Tabs ───────────────────────────────────────────── */}
        <div className="px-5 sm:px-6 py-3 bg-white/70 dark:bg-[#1A1613] border-b border-[#EDE3D5] dark:border-[#2E251D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div
            role="tablist"
            aria-label={localize('Seções da conversão de pedidos', 'Order conversion views', 'Vistas de conversión')}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === 'convert'}
              onClick={() => {
                setConvertedConfirmation(null);
                setModalTab('convert');
              }}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                modalTab === 'convert'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Prontas para Conversão', 'Ready to Convert', 'Listas para Convertir')} (
              {pendingProposals.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === 'tracking'}
              onClick={() => {
                setConvertedConfirmation(null);
                setModalTab('tracking');
                fetchLinkedOrderStatuses();
              }}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                modalTab === 'tracking'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Pedidos Convertidos & Status', 'Converted & Tracking', 'Convertidos y Estado')} (
              {convertedProposals.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onRefreshProposals?.();
              fetchLinkedOrderStatuses();
            }}
            disabled={loadingOrders}
            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
            <span>{localize('Sincronizar', 'Sync', 'Sincronizar')}</span>
          </button>
        </div>

        {/* ── Scrollable Body ───────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {modalError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl border border-[#8B2635]/30 bg-[#8B2635]/8 text-xs font-medium text-[#8B2635] dark:text-[#F099A5] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          {/* ── Post-Conversion Confirmation State ─────────────────────────── */}
          {convertedConfirmation ? (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#E5DACB] dark:border-[#352C23] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#235428] dark:text-[#7FE08A]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {localize(
                      'Pedido oficial registrado com sucesso',
                      'Purchase order issued successfully',
                      'Pedido oficial emitido correctamente'
                    )}
                  </span>
                </div>
                <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                  {convertedConfirmation.order.orderNumber}
                </h3>
                <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                  {convertedConfirmation.proposal.codigo} ·{' '}
                  {convertedConfirmation.proposal.titulo} ·{' '}
                  {convertedConfirmation.order.establishmentName}
                </p>
              </div>

              {/* 4-Stage Fulfillment Status Tracker */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {localize('Status de Atendimento', 'Fulfillment Status', 'Estado del Pedido')}
                  </span>
                  <span className="text-[#8B2635] dark:text-[#F099A5] font-semibold">
                    {getStatusInfo(convertedConfirmation.order.status, localize).label}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {stages.map((st) => {
                    const currentStep = getStatusInfo(
                      convertedConfirmation.order.status,
                      localize
                    ).step;
                    const active = currentStep === st.step;
                    const done = currentStep > st.step;
                    const StageIcon = st.Icon;
                    return (
                      <div
                        key={st.step}
                        className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                          active
                            ? 'border-[#8B2635] bg-[#8B2635]/8 dark:bg-[#8B2635]/20 text-[#8B2635] dark:text-[#F099A5] font-semibold'
                            : done
                            ? 'border-[#2E6B34]/35 bg-[#2E6B34]/8 text-[#235428] dark:text-[#7FE08A]'
                            : 'border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#1C1713] text-[#7A7165] dark:text-[#8E8477]'
                        }`}
                      >
                        <StageIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {st.step}. {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Order Summary Details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E5DACB] dark:border-[#352C23] text-xs tabular-nums">
                <div>
                  <span className="text-[#6E6659] dark:text-[#A89E90] block">
                    {localize('Volume Total', 'Total Volume', 'Volumen')}
                  </span>
                  <strong className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {convertedConfirmation.order.totalTins} {localize('latas 250g', '250g tins', 'latas')}
                  </strong>
                </div>
                <div>
                  <span className="text-[#6E6659] dark:text-[#A89E90] block">
                    {localize('Peso Estimado', 'Est. Weight', 'Peso Est.')}
                  </span>
                  <strong className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {convertedConfirmation.order.estimatedKg.toFixed(2).replace('.', ',')} kg
                  </strong>
                </div>
                <div>
                  <span className="text-[#6E6659] dark:text-[#A89E90] block">
                    {localize('Prioridade', 'Priority', 'Prioridad')}
                  </span>
                  <strong className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {convertedConfirmation.order.priority === 'urgente'
                      ? localize('Urgente', 'Urgent', 'Urgente')
                      : localize('Normal', 'Standard', 'Normal')}
                  </strong>
                </div>
                <div>
                  <span className="text-[#6E6659] dark:text-[#A89E90] block">
                    {localize('Sincronização', 'Sync', 'Sincronización')}
                  </span>
                  <strong className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {convertedConfirmation.order.source === 'cloud'
                      ? 'Firestore'
                      : localize('Cache Local', 'Local Cache', 'Caché Local')}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onJumpToOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      const num = convertedConfirmation.order.orderNumber;
                      onClose();
                      onJumpToOrders(num);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>
                      {localize(
                        'Acompanhar em Histórico de Pedidos',
                        'Track in Order History',
                        'Seguir en Pedidos'
                      )}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    handleCopyOrderSummary(
                      convertedConfirmation.proposal,
                      convertedConfirmation.order
                    )
                  }
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1C1713] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === convertedConfirmation.order.id ? (
                    <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedId === convertedConfirmation.order.id
                      ? localize('Resumo copiado', 'Summary copied', 'Copiado')
                      : localize('Copiar resumo do pedido', 'Copy order summary', 'Copiar resumen')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConvertedConfirmation(null);
                    setModalTab(pendingProposals.length > 0 ? 'convert' : 'tracking');
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-transparent hover:bg-[#F2EAE0] dark:hover:bg-[#241E19] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
                >
                  {pendingProposals.length > 0
                    ? localize('Converter próxima proposta', 'Convert next proposal', 'Convertir siguiente')
                    : localize('Ver todos os pedidos convertidos', 'View converted orders', 'Ver pedidos convertidos')}
                </button>
              </div>
            </div>
          ) : modalTab === 'convert' ? (
            pendingProposals.length === 0 ? (
              <div className="py-12 text-center space-y-3 rounded-2xl border border-dashed border-[#DFD2BF] dark:border-[#3A3027] bg-white/60 dark:bg-[#1C1713]/60 px-6">
                <FileCheck2 className="w-8 h-8 text-[#2E6B34] dark:text-[#7FE08A] mx-auto" />
                <div className="space-y-1 max-w-md mx-auto">
                  <h3 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {approvedProposals.length > 0
                      ? localize(
                          'Todas as propostas aprovadas já viraram pedidos oficiais',
                          'All approved proposals have already been converted',
                          'Todas las propuestas aprobadas ya tienen pedido'
                        )
                      : localize(
                          'Nenhuma proposta aprovada disponível para conversão',
                          'No approved proposals available for conversion yet',
                          'Aún no hay propuestas aprobadas para convertir'
                        )}
                  </h3>
                  <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                    {approvedProposals.length > 0
                      ? localize(
                          'Acesse a aba de pedidos convertidos para acompanhar o status logístico em tempo real.',
                          'Open the tracking tab to follow live fulfillment status.',
                          'Abre la pestaña de seguimiento para ver el estado en vivo.'
                        )
                      : localize(
                          'Aprove uma proposta comercial de curadoria em Propostas B2B para liberá-la automaticamente nesta fila.',
                          'Approve a B2B tea curation proposal to queue it automatically here.',
                          'Aprueba una propuesta comercial en Propuestas B2B para convertirla aquí.'
                        )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {convertedProposals.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setModalTab('tracking')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {localize('Ver Pedidos Convertidos', 'View Converted Orders', 'Ver Pedidos Convertidos')}
                    </button>
                  )}
                  {onOpenPropostasHub && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPropostasHub();
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1C1713] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      {localize('Ir para Propostas B2B', 'Open B2B Proposals', 'Ir a Propuestas B2B')}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleConvertOrder} className="space-y-5">
                {/* Step 1: Proposal Picker (when more than 1 approved proposal is pending) */}
                {pendingProposals.length > 1 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] block">
                      {localize(
                        'Selecione a proposta aprovada',
                        'Select approved proposal',
                        'Selecciona la propuesta aprobada'
                      )}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {pendingProposals.map((prop) => {
                        const selected = activeProposal?.id === prop.id;
                        return (
                          <button
                            key={prop.id}
                            type="button"
                            onClick={() => setSelectedPropId(prop.id)}
                            className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                              selected
                                ? 'border-[#8B2635] bg-white dark:bg-[#231D18]'
                                : 'border-[#E5DACB] dark:border-[#352C23] bg-white/60 dark:bg-[#1C1713]/60 hover:border-[#C68A36]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                              <span className="font-mono font-bold text-[#8B2635] dark:text-[#F099A5]">
                                {prop.codigo}
                              </span>
                              <span className="text-[#235428] dark:text-[#7FE08A] font-semibold">
                                {formatBrl(prop.valorMensalEstimado)}/mês
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                              {prop.titulo}
                            </div>
                            <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] truncate">
                              {prop.estabelecimento} · {prop.blends.length} blends
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeProposal && (
                  <>
                    {/* Selected Proposal Metadata Line (Zero-pill clean editorial layout) */}
                    <div className="pb-4 border-b border-[#E5DACB] dark:border-[#352C23] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                          <span className="font-mono font-bold text-[#8B2635] dark:text-[#F099A5]">
                            {activeProposal.codigo}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{activeProposal.segmento}</span>
                          {activeProposal.decisaoEm && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {localize('Aprovada em', 'Approved', 'Aprobada')}{' '}
                                {formatDateShort(activeProposal.decisaoEm, language)}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                          {activeProposal.titulo}
                        </h3>
                        <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                          {activeProposal.estabelecimento}
                          {activeProposal.aprovadoPorNome
                            ? ` · ${localize('Aprovador:', 'Approver:', 'Aprobador:')} ${activeProposal.aprovadoPorNome}`
                            : ''}
                          {activeProposal.condicaoPagamento
                            ? ` · ${activeProposal.condicaoPagamento}`
                            : ''}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0 tabular-nums">
                        <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90] block">
                          {localize('Potencial Mensal Estimado', 'Est. Monthly Revenue', 'Ingreso Mensual Est.')}
                        </span>
                        <span className="font-serif-editorial text-xl font-bold text-[#235428] dark:text-[#7FE08A]">
                          {formatBrl(activeProposal.valorMensalEstimado)}
                        </span>
                      </div>
                    </div>

                    {/* Editable Blend Line Items Table */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize(
                            'Itens do Pedido Inicial (Latas UV 250g)',
                            'Starter Order Line Items (250g UV Tins)',
                            'Ítems del Pedido Inicial (Latas UV 250g)'
                          )}
                        </span>
                        <span className="text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                          {lines.length}/{ORDER_CONSTRAINTS.MAX_BLENDS} blends ·{' '}
                          {totalTins} {localize('latas', 'tins', 'latas')} ·{' '}
                          {estimatedKg.toFixed(2).replace('.', ',')} kg
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#1C1713] overflow-hidden">
                        <div className="grid grid-cols-[1fr_auto_auto] gap-3 px-4 py-2.5 border-b border-[#EDE3D5] dark:border-[#2E251D] text-[11px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                          <span>{localize('Blend da Curadoria', 'Curated Blend', 'Blend')}</span>
                          <span className="text-center w-28">
                            {localize('Latas (250g)', 'Tins (250g)', 'Latas (250g)')}
                          </span>
                          <span className="text-right w-20">
                            {localize('Peso', 'Weight', 'Peso')}
                          </span>
                        </div>
                        <div className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D]">
                          {lines.map((line) => (
                            <div
                              key={line.id}
                              className="grid grid-cols-[1fr_auto_auto] gap-3 items-center px-4 py-2.5 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-medium text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                                  {line.name}
                                </span>
                                {lines.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveLine(line.id)}
                                    aria-label={localize(`Remover ${line.name}`, `Remove ${line.name}`, `Quitar ${line.name}`)}
                                    className="p-1 rounded text-[#8A8072] hover:text-[#8B2635] cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              <div className="inline-flex items-center justify-center gap-1 w-28">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateLineTins(line.id, -1)}
                                  aria-label={localize('Diminuir quantidade', 'Decrease quantity', 'Disminuir')}
                                  className="w-7 h-7 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#241E19] hover:bg-[#F2EAE0] dark:hover:bg-[#2E2620] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={200}
                                  value={line.tins}
                                  onChange={(e) =>
                                    handleUpdateLineTins(line.id, Number(e.target.value), true)
                                  }
                                  aria-label={`${line.name} ${localize('latas', 'tins', 'latas')}`}
                                  className="w-12 h-7 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#241E19] text-center font-semibold tabular-nums text-[#1E1B18] dark:text-[#FAF8F5]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleUpdateLineTins(line.id, 1)}
                                  aria-label={localize('Aumentar quantidade', 'Increase quantity', 'Aumentar')}
                                  className="w-7 h-7 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#241E19] hover:bg-[#F2EAE0] dark:hover:bg-[#2E2620] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <span className="text-right font-mono text-[#5C564D] dark:text-[#C7BFB2] tabular-nums w-20">
                                {calcKg(line.tins).toFixed(2).replace('.', ',')} kg
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {lines.length < ORDER_CONSTRAINTS.MAX_BLENDS && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={ORDER_CONSTRAINTS.MAX_BLEND_NAME_LEN}
                            value={customBlendName}
                            onChange={(e) => setCustomBlendName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddBlendLine();
                              }
                            }}
                            placeholder={localize(
                              'Adicionar blend extra ao pedido inicial...',
                              'Add extra blend to starter order...',
                              'Añadir blend extra al pedido...'
                            )}
                            className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1C1713] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                          />
                          <button
                            type="button"
                            onClick={handleAddBlendLine}
                            disabled={!customBlendName.trim()}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1C1713] hover:bg-[#F2EAE0] dark:hover:bg-[#27211B] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                          >
                            {localize('Adicionar', 'Add', 'Añadir')}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Purchase Order Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                          {localize(
                            'Número da Ordem de Compra / PO (opcional)',
                            'Purchase Order / PO Number (optional)',
                            'Número de Orden de Compra / PO'
                          )}
                        </span>
                        <input
                          type="text"
                          maxLength={60}
                          value={poNumber}
                          onChange={(e) => setPoNumber(e.target.value)}
                          placeholder="Ex.: OC-2026-0419"
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1C1713] text-xs font-mono text-[#1E1B18] dark:text-[#FAF8F5]"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] block">
                          {localize('Prioridade de Expedição', 'Dispatch Priority', 'Prioridad de Envío')}
                        </span>
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white dark:bg-[#1C1713] border border-[#DFD2BF] dark:border-[#3A3027]">
                          <button
                            type="button"
                            onClick={() => setPriority('normal')}
                            className={`min-h-[32px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              priority === 'normal'
                                ? 'bg-[#8B2635] text-white'
                                : 'text-[#5C564D] dark:text-[#C2B8AA]'
                            }`}
                          >
                            {localize('Normal · 48–72h', 'Standard · 48–72h', 'Normal · 48–72h')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPriority('urgente')}
                            className={`min-h-[32px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              priority === 'urgente'
                                ? 'bg-[#8B2635] text-white'
                                : 'text-[#5C564D] dark:text-[#C2B8AA]'
                            }`}
                          >
                            {localize('Urgente', 'Urgent', 'Urgente')}
                          </button>
                        </div>
                      </div>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                        {localize(
                          'Observações de Faturamento e Entrega',
                          'Billing & Delivery Notes',
                          'Notas de Facturación y Entrega'
                        )}
                      </span>
                      <textarea
                        rows={2}
                        maxLength={ORDER_CONSTRAINTS.MAX_NOTES_LEN}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1C1713] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                      />
                    </label>
                  </>
                )}
              </form>
            )
          ) : (
            /* ── Tracking Tab: Converted Proposals & Live Order Status ─────── */
            convertedProposals.length === 0 ? (
              <div className="py-12 text-center space-y-3 rounded-2xl border border-dashed border-[#DFD2BF] dark:border-[#3A3027] bg-white/60 dark:bg-[#1C1713]/60 px-6">
                <ShoppingBag className="w-8 h-8 text-[#8B2635] dark:text-[#F099A5] mx-auto" />
                <div className="space-y-1 max-w-md mx-auto">
                  <h3 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {localize(
                      'Nenhum pedido oficial gerado a partir de propostas ainda',
                      'No purchase orders converted from proposals yet',
                      'Aún no hay pedidos convertidos desde propuestas'
                    )}
                  </h3>
                  <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                    {localize(
                      'Converta uma proposta aprovada na primeira aba para iniciar o acompanhamento logístico completo.',
                      'Convert an approved proposal in the first tab to start live fulfillment tracking.',
                      'Convierte una propuesta aprobada para iniciar el seguimiento.'
                    )}
                  </p>
                </div>
                {pendingProposals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setModalTab('convert')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    {localize('Converter Proposta Aprovada', 'Convert Approved Proposal', 'Convertir Propuesta')}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {convertedProposals.map((prop) => {
                  const oid = prop.orderId || sanitizeId(`rep_prop_${prop.id}`);
                  const liveOrder = orderMap[oid] || {
                    id: oid,
                    orderNumber: prop.orderNumber || generateOrderNumberFromProposal(prop.codigo),
                    status: 'solicitado' as OrderFulfillmentStatus,
                    totalTins: estimateInitialBlendLines(prop).reduce((s, l) => s + l.tins, 0),
                    estimatedKg: calcKg(
                      estimateInitialBlendLines(prop).reduce((s, l) => s + l.tins, 0)
                    ),
                    priority: 'normal' as const,
                    blendNames: prop.blends,
                    establishmentName: prop.estabelecimento,
                    requesterName: prop.aprovadoPorNome || requesterFallback,
                    createdAt: prop.orderCreatedAt || prop.decisaoEm || null,
                    source: 'local' as const,
                  };
                  const statusInfo = getStatusInfo(liveOrder.status, localize);
                  const StatusIcon = statusInfo.Icon;
                  const waText = encodeURIComponent(
                    `Olá! Acompanhamento do pedido oficial *${liveOrder.orderNumber}* (Proposta ${prop.codigo} · ${prop.estabelecimento}) — ${liveOrder.totalTins} latas (${liveOrder.estimatedKg.toFixed(2)} kg).`
                  );

                  return (
                    <article
                      key={prop.id}
                      className="rounded-2xl border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#1C1713] p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                            <span className="font-mono font-bold text-[#8B2635] dark:text-[#F099A5]">
                              {liveOrder.orderNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{prop.codigo}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDateShort(liveOrder.createdAt, language)}</span>
                          </div>
                          <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                            {prop.titulo}
                          </h4>
                          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                            {liveOrder.establishmentName} · {liveOrder.totalTins}{' '}
                            {localize('latas 250g', '250g tins', 'latas')} (
                            {liveOrder.estimatedKg.toFixed(2).replace('.', ',')} kg) ·{' '}
                            {liveOrder.blendNames.length} blends
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusInfo.textClass}`}
                          >
                            <StatusIcon className="w-4 h-4 shrink-0" />
                            <span>{statusInfo.label}</span>
                          </span>

                          {isAdmin && (
                            <select
                              value={liveOrder.status}
                              disabled={busyOrderId === liveOrder.id}
                              onChange={(e) =>
                                handleAdminStatusChange(
                                  liveOrder,
                                  e.target.value as OrderFulfillmentStatus
                                )
                              }
                              aria-label={localize(
                                'Atualizar status do pedido oficial',
                                'Update purchase order status',
                                'Actualizar estado del pedido'
                              )}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#231D18] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                            >
                              <option value="solicitado">Solicitado</option>
                              <option value="em_separacao">Em Separação</option>
                              <option value="em_transito">Em Trânsito</option>
                              <option value="entregue">Entregue</option>
                              <option value="cancelado">Cancelado</option>
                            </select>
                          )}
                        </div>
                      </div>

                      {/* Fulfillment Progress Line */}
                      {liveOrder.status !== 'cancelado' ? (
                        <div className="space-y-2">
                          <div className="h-1.5 w-full rounded-full bg-[#EDE3D5] dark:bg-[#2E251D] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${statusInfo.barClass}`}
                              style={{ width: `${(statusInfo.step / 4) * 100}%` }}
                            />
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                            {stages.map((st) => {
                              const reached = statusInfo.step >= st.step;
                              const current = statusInfo.step === st.step;
                              return (
                                <span
                                  key={st.step}
                                  className={
                                    current
                                      ? 'font-bold text-[#1E1B18] dark:text-[#FAF8F5]'
                                      : reached
                                      ? 'text-[#235428] dark:text-[#7FE08A] font-medium'
                                      : 'text-[#8A8072] dark:text-[#776E63]'
                                  }
                                >
                                  {st.step}. {st.label}
                                </span>
                              );
                            })}
                          </div>
                          <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                            {statusInfo.detail}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                          {statusInfo.detail}
                        </p>
                      )}

                      <div className="pt-3 border-t border-[#EDE3D5] dark:border-[#2E251D] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyOrderSummary(prop, liveOrder)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#231D18] hover:bg-[#F2EAE0] dark:hover:bg-[#2D251E] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedId === liveOrder.id ? (
                              <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {copiedId === liveOrder.id
                                ? localize('Copiado', 'Copied', 'Copiado')
                                : localize('Copiar PO', 'Copy PO', 'Copiar')}
                            </span>
                          </button>

                          <a
                            href={`https://wa.me/${COMMERCIAL_WHATSAPP}?text=${waText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#2E6B34]/30 bg-[#2E6B34]/10 hover:bg-[#2E6B34]/18 text-[#235428] dark:text-[#7FE08A] font-semibold inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{localize('Logística WhatsApp', 'WhatsApp Logistics', 'Logística')}</span>
                          </a>

                          {onJumpToOrders && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onJumpToOrders(liveOrder.orderNumber);
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg text-[#8B2635] dark:text-[#F099A5] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>{localize('Abrir no Histórico', 'Open in History', 'Ver en Historial')}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {liveOrder.status === 'solicitado' && (
                          <div>
                            {confirmCancelId !== liveOrder.id ? (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(liveOrder.id)}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg text-[#6E6659] dark:text-[#A89E90] hover:text-[#8B2635] dark:hover:text-[#F099A5] font-semibold cursor-pointer"
                              >
                                {localize('Cancelar Pedido', 'Cancel Order', 'Cancelar')}
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyOrderId === liveOrder.id}
                                  onClick={() => handlePartnerCancelOrder(liveOrder)}
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#8B2635] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  {localize('Confirmar', 'Confirm', 'Confirmar')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-[11px] cursor-pointer"
                                >
                                  {localize('Voltar', 'Back', 'Volver')}
                                </button>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          )}
        </div>

        {/* ── Sticky Action Footer (only on Conversion Form) ───────────────── */}
        {!convertedConfirmation && modalTab === 'convert' && activeProposal && (
          <footer className="px-5 sm:px-6 py-4 bg-white dark:bg-[#1C1713] border-t border-[#EDE3D5] dark:border-[#2E251D] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
              <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                {totalTins} {localize('latas UV 250g', '250g UV tins', 'latas UV 250g')}
              </strong>{' '}
              · {estimatedKg.toFixed(2).replace('.', ',')} kg · ~{estimatedCups.toLocaleString('pt-BR')}{' '}
              {localize('doses estimadas', 'estimated servings', 'tazas estimadas')}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-transparent hover:bg-[#F2EAE0] dark:hover:bg-[#27211B] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
              >
                {localize('Cancelar', 'Cancel', 'Cancelar')}
              </button>
              <button
                type="button"
                disabled={submitting || lines.length === 0}
                onClick={handleConvertOrder}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
              >
                <PackageCheck className="w-4 h-4 shrink-0" />
                <span>
                  {submitting
                    ? localize('Emitindo Pedido Oficial...', 'Issuing Purchase Order...', 'Emitiendo Pedido...')
                    : localize('Emitir Pedido Oficial', 'Issue Purchase Order', 'Emitir Pedido Oficial')}
                </span>
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
