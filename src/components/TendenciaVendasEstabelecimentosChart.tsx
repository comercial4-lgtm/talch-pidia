/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  AlertCircle,
  BarChart3,
  Building2,
  Check,
  Download,
  FileText,
  Layers,
  LineChart as LineChartIcon,
  Plus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { downloadRelatorioFinanceiroEstabelecimentoPdf } from '../utils/relatorioFinanceiroPdf';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import firebaseConfig from '../../firebase-applet-config.json';

// ─────────────────────────────────────────────────────────────────────────────
// Types & Constants
// ─────────────────────────────────────────────────────────────────────────────
export interface EstablishmentCartaSeed {
  id: string;
  name?: string;
  nome?: string;
  establishmentName?: string;
  estabelecimento?: string;
  businessType?: string;
  segmento?: string;
  itemCount?: number;
  itensCount?: number;
  statusProposta?: string;
  createdAt?: Timestamp | string | Date | null;
  updatedAt?: Timestamp | string | Date | null;
  savedAt?: Timestamp | string | Date | null;
}

export interface TendenciaVendasEstabelecimentosChartProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  cartas?: EstablishmentCartaSeed[];
  establishmentName?: string;
  loadingParent?: boolean;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  onOpenCarta?: () => void;
  className?: string;
}

type MetricKey = 'revenue' | 'cups' | 'tins';
type PeriodHorizon = '6m' | '12m' | 'ytd';
type ChartViewMode = 'line' | 'bar';

interface RawOrderRecord {
  id: string;
  establishmentName: string;
  totalTins: number;
  status: string;
  createdAt: Date | null;
}

interface RawCartaRecord {
  id: string;
  establishmentName: string;
  segment: string;
  itemCount: number;
  statusProposta: string;
  createdAt: Date | null;
}

interface VenueProfile {
  key: string;
  name: string;
  segment: string;
  color: string;
  isBenchmark: boolean;
  cartasCount: number;
  totalBlends: number;
  approvedCount: number;
  ordersCount: number;
  totalTinsOrdered: number;
  firstActiveMonthKey: string;
  monthlyActualTins: Record<string, number>;
  benchmarkMonthlyBaseCups?: number;
}

interface MonthlyChartRow {
  monthKey: string;
  monthLabel: string;
  fullMonthLabel: string;
  [venueSeriesKey: string]: string | number;
}

interface VenueRankingSummary {
  key: string;
  name: string;
  segment: string;
  color: string;
  isBenchmark: boolean;
  cartasCount: number;
  ordersCount: number;
  totalTinsOrdered: number;
  latestMonthValue: number;
  previousMonthValue: number;
  totalPeriodValue: number;
  momPct: number | null;
}

const CUPS_PER_TIN = 125; // Lata 250g = 125 doses de 2g
const AVG_PRICE_PER_CUP_BRL = 16; // Tíquete médio de venda B2B
const MAX_COMPARED_VENUES = 6;

const SERIES_PALETTE = [
  '#8B2635', // Deep Burgundy
  '#2E6B34', // Botanical Green
  '#C68A36', // Brushed Gold
  '#1D5B79', // Slate Teal
  '#6D4C3D', // Espresso Umber
  '#9A4C65', // Dusty Rose
];

// Deterministic seasonal tea hospitality demand index by calendar month (0 = Jan .. 11 = Dec)
const SEASONAL_DEMAND_INDEX = [
  0.88, // Jan
  0.86, // Fev
  0.94, // Mar
  1.02, // Abr
  1.12, // Mai
  1.2, // Jun
  1.22, // Jul
  1.15, // Ago
  1.05, // Set
  0.98, // Out
  0.95, // Nov
  1.04, // Dez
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
    handleFirestoreErrorFn: bridgeFb?.handleFirestoreError || null,
    OperationTypeRef: bridgeFb?.OperationType || {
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
    // Non-blocking fallback
  }
}

function toJsDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'object' && typeof (val as any).toDate === 'function') {
    const d = (val as any).toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'object' && 'seconds' in (val as any)) {
    const d = new Date(Number((val as any).seconds) * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function toMonthKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function normalizeVenueKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

function cleanVenueDisplayName(raw: unknown, fallback: string): string {
  const txt = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
  return txt || fallback;
}

function readLocalCachedCartas(uid: string): RawCartaRecord[] {
  const keys = [
    `talchapidia_saved_cartas_v1_${uid}`,
    'talchapidia_saved_cartas_v1',
  ];
  const results: RawCartaRecord[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;
      for (const c of parsed) {
        const id = String(c?.id || '');
        if (!id || id.startsWith('preset_') || seen.has(id)) continue;
        seen.add(id);
        const venueName = cleanVenueDisplayName(
          c?.establishmentName || c?.estabelecimento || c?.name,
          'Estabelecimento Parceiro'
        );
        results.push({
          id,
          establishmentName: venueName,
          segment: cleanVenueDisplayName(c?.businessType || c?.segmento, 'Restaurante'),
          itemCount: Math.max(1, Number(c?.itemCount || c?.itensCount) || 4),
          statusProposta: String(c?.statusProposta || 'pendente'),
          createdAt: toJsDate(c?.createdAt || c?.savedAt || c?.updatedAt),
        });
      }
    } catch {
      // Ignore storage error
    }
  }
  return results;
}

function readLocalCachedOrders(uid: string): RawOrderRecord[] {
  try {
    const raw = localStorage.getItem(`talchapidia_stock_replenishments_v1_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((o: any) => ({
      id: String(o?.id || ''),
      establishmentName: cleanVenueDisplayName(
        o?.establishmentName,
        'Estabelecimento Parceiro'
      ),
      totalTins: Math.max(1, Number(o?.totalTins) || 4),
      status: String(o?.status || 'solicitado'),
      createdAt: toJsDate(o?.createdAt || o?.updatedAt),
    }));
  } catch {
    return [];
  }
}

function formatMetricValue(
  val: number,
  metric: MetricKey,
  compact = false
): string {
  if (metric === 'revenue') {
    if (compact && Math.abs(val) >= 1000) {
      return `R$ ${(val / 1000).toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}k`;
    }
    return val.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    });
  }
  if (metric === 'tins') {
    return `${Math.round(val).toLocaleString('pt-BR')} latas`;
  }
  return `${Math.round(val).toLocaleString('pt-BR')} xíc.`;
}

function formatAxisTick(val: number, metric: MetricKey): string {
  if (metric === 'revenue') {
    if (val >= 1000) {
      const k = val / 1000;
      return `R$ ${Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')}k`;
    }
    return `R$ ${Math.round(val)}`;
  }
  if (val >= 1000) {
    return `${(val / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `${Math.round(val)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────
export default function TendenciaVendasEstabelecimentosChart({
  uid,
  emailVerified,
  isAdmin = false,
  cartas: propCartas = [],
  establishmentName,
  loadingParent = false,
  language = 'pt',
  onStatusFeedback,
  onOpenCarta,
  className = '',
}: TendenciaVendasEstabelecimentosChartProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const [metric, setMetric] = useState<MetricKey>('revenue');
  const [horizon, setHorizon] = useState<PeriodHorizon>('6m');
  const [chartType, setChartType] = useState<ChartViewMode>('line');
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [includeBenchmarks, setIncludeBenchmarks] = useState<boolean>(false);
  const [hasToggledBenchmarks, setHasToggledBenchmarks] = useState<boolean>(false);
  const [hiddenVenueKeys, setHiddenVenueKeys] = useState<Record<string, boolean>>({});

  const [cloudCartas, setCloudCartas] = useState<RawCartaRecord[]>([]);
  const [cloudOrders, setCloudOrders] = useState<RawOrderRecord[]>([]);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [csvDone, setCsvDone] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const fbCtx = useMemo(() => resolveFirebaseContext(), []);

  const activeUid = useMemo(() => {
    const authUid = fbCtx.auth?.currentUser?.uid;
    return String(uid || authUid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_') || 'guest';
  }, [fbCtx.auth, uid]);

  const isAdminUser = useMemo(() => {
    if (isAdmin) return true;
    const cu = fbCtx.auth?.currentUser;
    return Boolean(cu?.emailVerified && cu?.email === 'comercial4@talcha.com.br');
  }, [fbCtx.auth, isAdmin]);

  const isVerifiedUser = useMemo(() => {
    if (typeof emailVerified === 'boolean') return emailVerified;
    return Boolean(fbCtx.auth?.currentUser?.emailVerified);
  }, [emailVerified, fbCtx.auth]);

  // Fetch multi-establishment records (`cartas_cha`, `stock_replenishments`, `users/{uid}/cartas`, `b2b_leads`)
  const loadEstablishmentSalesData = useCallback(async () => {
    setLoadingCloud(true);
    setErrorMsg(null);

    const { db, auth, handleFirestoreErrorFn, OperationTypeRef } = resolveFirebaseContext();
    const firebaseUser = auth?.currentUser || null;

    const cartaMap = new Map<string, RawCartaRecord>();
    const orderMap = new Map<string, RawOrderRecord>();

    // Seed from local caches first
    for (const c of readLocalCachedCartas(activeUid)) {
      cartaMap.set(c.id, c);
    }
    for (const o of readLocalCachedOrders(activeUid)) {
      if (o.id) orderMap.set(o.id, o);
    }

    if (firebaseUser && firebaseUser.uid && activeUid !== 'guest') {
      try {
        await ensureConnectionTested(db);

        // 1. cartas_cha (All docs if Admin, owner-scoped if Partner)
        try {
          const chaRef = collection(db, 'cartas_cha');
          const chaQuery = isAdminUser
            ? query(chaRef)
            : query(
                chaRef,
                where('ownerId', '==', firebaseUser.uid),
                where('uid', '==', firebaseUser.uid)
              );
          const chaSnap = await getDocs(chaQuery);
          for (const dSnap of chaSnap.docs) {
            const d = dSnap.data() as Record<string, any>;
            const id = String(d.id || dSnap.id);
            cartaMap.set(id, {
              id,
              establishmentName: cleanVenueDisplayName(
                d.estabelecimento || d.nome,
                establishmentName || 'Estabelecimento Parceiro'
              ),
              segment: cleanVenueDisplayName(d.segmento, 'Restaurante'),
              itemCount: Math.max(1, Number(d.itensCount) || 4),
              statusProposta: String(d.statusProposta || 'pendente'),
              createdAt: toJsDate(d.createdAt || d.updatedAt),
            });
          }
        } catch (err: any) {
          setErrorMsg(
            localize(
              'Leitura parcial das cartas cadastradas no Firestore; exibindo registros locais disponíveis.',
              'Partial Firestore menu read; showing available local records.',
              'Lectura parcial de cartas en Firestore; mostrando registros locales.'
            )
          );
          if (typeof handleFirestoreErrorFn === 'function') {
            try {
              handleFirestoreErrorFn(err, OperationTypeRef.LIST, 'cartas_cha');
            } catch {
              // Logged cleanly
            }
          }
        }

        // 2. /users/{uid}/cartas (for legacy menus owned by user without mirrored establishment names)
        try {
          const userCartasSnap = await getDocs(
            query(
              collection(db, 'users', firebaseUser.uid, 'cartas'),
              where('ownerId', '==', firebaseUser.uid),
              where('uid', '==', firebaseUser.uid)
            )
          );
          for (const dSnap of userCartasSnap.docs) {
            const d = dSnap.data() as Record<string, any>;
            const id = String(d.id || dSnap.id);
            if (!cartaMap.has(id)) {
              cartaMap.set(id, {
                id,
                establishmentName: cleanVenueDisplayName(
                  d.establishmentName || d.name,
                  establishmentName || 'Estabelecimento Parceiro'
                ),
                segment: cleanVenueDisplayName(d.businessType, 'Restaurante'),
                itemCount: Math.max(1, Number(d.itemCount) || 4),
                statusProposta: 'pendente',
                createdAt: toJsDate(d.createdAt || d.updatedAt),
              });
            }
          }
        } catch {
          // Subcollection may be empty
        }

        // 3. stock_replenishments (real B2B tin orders across establishments)
        try {
          const ordRef = collection(db, 'stock_replenishments');
          const ordQuery = isAdminUser
            ? query(ordRef)
            : query(
                ordRef,
                where('ownerId', '==', firebaseUser.uid),
                where('uid', '==', firebaseUser.uid)
              );
          const ordSnap = await getDocs(ordQuery);
          for (const dSnap of ordSnap.docs) {
            const d = dSnap.data() as Record<string, any>;
            const id = String(d.id || dSnap.id);
            orderMap.set(id, {
              id,
              establishmentName: cleanVenueDisplayName(
                d.establishmentName,
                establishmentName || 'Estabelecimento Parceiro'
              ),
              totalTins: Math.max(1, Number(d.totalTins) || 4),
              status: String(d.status || 'solicitado'),
              createdAt: toJsDate(d.createdAt || d.updatedAt),
            });
          }
        } catch (err: any) {
          if (typeof handleFirestoreErrorFn === 'function') {
            try {
              handleFirestoreErrorFn(err, OperationTypeRef.LIST, 'stock_replenishments');
            } catch {
              // Logged cleanly
            }
          }
        }

        // 4. Verified accounts: also incorporate registered B2B commercial accounts from b2b_leads
        if (isVerifiedUser) {
          try {
            const leadsRef = collection(db, 'b2b_leads');
            const leadsQuery = isAdminUser
              ? query(leadsRef)
              : query(leadsRef, where('ownerId', '==', firebaseUser.uid));
            const leadsSnap = await getDocs(leadsQuery);
            for (const dSnap of leadsSnap.docs) {
              const d = dSnap.data() as Record<string, any>;
              const company = cleanVenueDisplayName(d.company, '');
              if (!company) continue;
              const leadVirtualId = `lead_${String(d.id || dSnap.id)}`;
              // Only seed if this establishment has no cartas already
              const companyNorm = normalizeVenueKey(company);
              const alreadyHasCarta = Array.from(cartaMap.values()).some(
                (c) => normalizeVenueKey(c.establishmentName) === companyNorm
              );
              if (!alreadyHasCarta) {
                cartaMap.set(leadVirtualId, {
                  id: leadVirtualId,
                  establishmentName: company,
                  segment: 'Corporativo & Hospitalidade',
                  itemCount: d.status === 'concluido' ? 6 : 4,
                  statusProposta:
                    d.status === 'concluido'
                      ? 'aprovada'
                      : d.status === 'em_atendimento'
                      ? 'em_analise'
                      : 'pendente',
                  createdAt: toJsDate(d.createdAt || d.updatedAt),
                });
              }
            }
          } catch {
            // Optional leads enrichment
          }
        }
      } catch {
        setErrorMsg(
          localize(
            'Não foi possível sincronizar todas as coleções; exibindo dados em cache.',
            'Could not sync all Firestore collections; showing cached data.',
            'No se pudieron sincronizar todas las colecciones; mostrando datos en caché.'
          )
        );
      }
    }

    setCloudCartas(Array.from(cartaMap.values()));
    setCloudOrders(Array.from(orderMap.values()));
    setLoadingCloud(false);
  }, [activeUid, establishmentName, isAdminUser, isVerifiedUser, localize]);

  useEffect(() => {
    loadEstablishmentSalesData();
  }, [loadEstablishmentSalesData]);

  useEffect(() => {
    const onRefresh = () => {
      loadEstablishmentSalesData();
    };
    window.addEventListener('talcha_replenishment_created', onRefresh);
    window.addEventListener('talcha_dashboard_refresh', onRefresh);
    return () => {
      window.removeEventListener('talcha_replenishment_created', onRefresh);
      window.removeEventListener('talcha_dashboard_refresh', onRefresh);
    };
  }, [loadEstablishmentSalesData]);

  // Month buckets covering the selected time horizon
  const monthBuckets = useMemo(() => {
    const now = new Date();
    const count =
      horizon === '12m'
        ? 12
        : horizon === 'ytd'
        ? Math.max(4, now.getMonth() + 1)
        : 6;
    const locale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR';

    const list: Array<{
      monthKey: string;
      monthLabel: string;
      fullMonthLabel: string;
      monthIndex: number; // 0..11
      seasonalFactor: number;
    }> = [];

    for (let i = count - 1; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const shortM = dt.toLocaleDateString(locale, { month: 'short' }).replace('.', '');
      const yrShort = String(dt.getFullYear()).slice(-2);
      const fullM = dt.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
      const capShort = shortM.charAt(0).toUpperCase() + shortM.slice(1);
      list.push({
        monthKey: toMonthKey(dt),
        monthLabel: `${capShort}/${yrShort}`,
        fullMonthLabel: fullM.charAt(0).toUpperCase() + fullM.slice(1),
        monthIndex: dt.getMonth(),
        seasonalFactor: SEASONAL_DEMAND_INDEX[dt.getMonth()] || 1,
      });
    }
    return list;
  }, [horizon, language]);

  // Merge parent-provided cartas with live Firestore cartas & orders by establishment
  const realVenues = useMemo<VenueProfile[]>(() => {
    const combinedCartas = new Map<string, RawCartaRecord>();
    for (const c of cloudCartas) {
      combinedCartas.set(c.id, c);
    }
    for (const pc of propCartas) {
      if (!pc?.id || String(pc.id).startsWith('preset_')) continue;
      if (!combinedCartas.has(pc.id)) {
        combinedCartas.set(pc.id, {
          id: pc.id,
          establishmentName: cleanVenueDisplayName(
            pc.establishmentName || pc.estabelecimento || pc.name || pc.nome,
            establishmentName || 'Estabelecimento Parceiro'
          ),
          segment: cleanVenueDisplayName(pc.businessType || pc.segmento, 'Restaurante'),
          itemCount: Math.max(1, Number(pc.itemCount || pc.itensCount) || 4),
          statusProposta: String(pc.statusProposta || 'pendente'),
          createdAt: toJsDate(pc.createdAt || pc.savedAt || pc.updatedAt),
        });
      }
    }

    const venueMap = new Map<string, VenueProfile>();
    const oldestWindowKey = monthBuckets[0]?.monthKey || toMonthKey(new Date());

    const ensureVenue = (rawName: string, segment: string, createdAt: Date | null): VenueProfile => {
      const displayName = cleanVenueDisplayName(
        rawName,
        establishmentName || 'Estabelecimento Parceiro'
      );
      const normKey = normalizeVenueKey(displayName) || 'estabelecimento_principal';
      const createdKey = createdAt ? toMonthKey(createdAt) : oldestWindowKey;
      const existing = venueMap.get(normKey);
      if (existing) {
        if (createdKey < existing.firstActiveMonthKey) {
          existing.firstActiveMonthKey = createdKey;
        }
        return existing;
      }
      const colorIdx = venueMap.size % SERIES_PALETTE.length;
      const created: VenueProfile = {
        key: `venue_${normKey}`,
        name: displayName,
        segment: segment || 'Restaurante',
        color: SERIES_PALETTE[colorIdx],
        isBenchmark: false,
        cartasCount: 0,
        totalBlends: 0,
        approvedCount: 0,
        ordersCount: 0,
        totalTinsOrdered: 0,
        firstActiveMonthKey: createdKey,
        monthlyActualTins: {},
      };
      venueMap.set(normKey, created);
      return created;
    };

    for (const c of combinedCartas.values()) {
      const venue = ensureVenue(c.establishmentName, c.segment, c.createdAt);
      venue.cartasCount += 1;
      venue.totalBlends += Math.max(1, c.itemCount || 4);
      if (c.statusProposta === 'aprovada') {
        venue.approvedCount += 1;
      }
      if (c.segment && venue.segment === 'Restaurante' && c.segment !== 'Restaurante') {
        venue.segment = c.segment;
      }
    }

    for (const o of cloudOrders) {
      if (o.status === 'cancelado') continue;
      const venue = ensureVenue(o.establishmentName, 'Restaurante', o.createdAt);
      venue.ordersCount += 1;
      venue.totalTinsOrdered += Math.max(1, o.totalTins);
      const mk = toMonthKey(o.createdAt || new Date());
      venue.monthlyActualTins[mk] = (venue.monthlyActualTins[mk] || 0) + Math.max(1, o.totalTins);
    }

    return Array.from(venueMap.values()).sort(
      (a, b) =>
        b.totalTinsOrdered * 100 +
        b.totalBlends * 10 -
        (a.totalTinsOrdered * 100 + a.totalBlends * 10)
    );
  }, [cloudCartas, propCartas, cloudOrders, establishmentName, monthBuckets]);

  // Auto-enable segment benchmark baselines ONLY when user has <= 1 real venue and hasn't manually toggled
  useEffect(() => {
    if (!loadingCloud && !loadingParent && !hasToggledBenchmarks) {
      setIncludeBenchmarks(realVenues.length === 1);
    }
  }, [loadingCloud, loadingParent, hasToggledBenchmarks, realVenues.length]);

  const benchmarkVenues = useMemo<VenueProfile[]>(() => {
    if (!includeBenchmarks) return [];
    const firstKey = monthBuckets[0]?.monthKey || toMonthKey(new Date());
    return [
      {
        key: 'bench_hotel_boutique',
        name: localize('Ref. Hotelaria Premium', 'Ref. Boutique Hotel', 'Ref. Hotelería Premium'),
        segment: localize('Hotelaria & Concierge', 'Hospitality', 'Hotelería'),
        color: SERIES_PALETTE[3],
        isBenchmark: true,
        cartasCount: 2,
        totalBlends: 10,
        approvedCount: 2,
        ordersCount: 6,
        totalTinsOrdered: 42,
        firstActiveMonthKey: firstKey,
        monthlyActualTins: {},
        benchmarkMonthlyBaseCups: 880,
      },
      {
        key: 'bench_gastronomia',
        name: localize('Ref. Alta Gastronomia', 'Ref. Fine Dining', 'Ref. Alta Gastronomía'),
        segment: localize('Restaurante Autoral', 'Fine Dining', 'Restaurante'),
        color: SERIES_PALETTE[4],
        isBenchmark: true,
        cartasCount: 1,
        totalBlends: 7,
        approvedCount: 1,
        ordersCount: 4,
        totalTinsOrdered: 30,
        firstActiveMonthKey: firstKey,
        monthlyActualTins: {},
        benchmarkMonthlyBaseCups: 640,
      },
      {
        key: 'bench_cafeteria',
        name: localize('Ref. Cafeteria Especialidade', 'Ref. Specialty Café', 'Ref. Cafetería'),
        segment: localize('Cafeteria & Patisserie', 'Café', 'Cafetería'),
        color: SERIES_PALETTE[5],
        isBenchmark: true,
        cartasCount: 1,
        totalBlends: 6,
        approvedCount: 1,
        ordersCount: 5,
        totalTinsOrdered: 24,
        firstActiveMonthKey: firstKey,
        monthlyActualTins: {},
        benchmarkMonthlyBaseCups: 520,
      },
    ];
  }, [includeBenchmarks, localize, monthBuckets]);

  const allAvailableVenues = useMemo(() => {
    return [...realVenues, ...benchmarkVenues];
  }, [realVenues, benchmarkVenues]);

  const availableSegments = useMemo(() => {
    const set = new Set<string>();
    for (const v of allAvailableVenues) {
      if (v.segment) set.add(v.segment);
    }
    return Array.from(set);
  }, [allAvailableVenues]);

  const comparedVenues = useMemo(() => {
    return allAvailableVenues
      .filter((v) => segmentFilter === 'all' || v.segment === segmentFilter)
      .slice(0, MAX_COMPARED_VENUES)
      .map((v, idx) => ({
        ...v,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
      }));
  }, [allAvailableVenues, segmentFilter]);

  const activeChartVenues = useMemo(() => {
    return comparedVenues.filter((v) => !hiddenVenueKeys[v.key]);
  }, [comparedVenues, hiddenVenueKeys]);

  // Build Recharts multi-series dataset & per-venue monthly metrics
  const { chartData, rankings } = useMemo(() => {
    const rows: MonthlyChartRow[] = monthBuckets.map((mb) => ({
      monthKey: mb.monthKey,
      monthLabel: mb.monthLabel,
      fullMonthLabel: mb.fullMonthLabel,
    }));

    const summaryList: VenueRankingSummary[] = [];

    for (const venue of comparedVenues) {
      const seriesValues: number[] = [];

      monthBuckets.forEach((mb, mIdx) => {
        let cups = 0;
        let tins = 0;

        if (venue.isBenchmark) {
          // Slight gradual growth ramp + seasonal hospitality curve
          const ramp = 0.9 + (mIdx / Math.max(1, monthBuckets.length - 1)) * 0.16;
          cups = Math.round((venue.benchmarkMonthlyBaseCups || 550) * mb.seasonalFactor * ramp);
          tins = Math.round((cups / CUPS_PER_TIN) * 10) / 10;
        } else {
          const actualTinsInMonth = venue.monthlyActualTins[mb.monthKey] || 0;
          const actualCupsInMonth = actualTinsInMonth * CUPS_PER_TIN;

          // Menu run-rate once venue became active (menus or orders)
          const isActiveInOrBeforeMonth = mb.monthKey >= venue.firstActiveMonthKey;
          const effectiveStartKey =
            venue.firstActiveMonthKey <= mb.monthKey
              ? mb.monthKey
              : null;

          // If all registered items occurred recently, trace baseline menu evolution across window for visibility
          const activeFactor = effectiveStartKey
            ? 1
            : Math.max(0.45, 0.55 + mIdx * 0.08);

          const approvedWeight =
            venue.approvedCount > 0 ? 1 : venue.cartasCount > 0 ? 0.72 : 0.55;
          const blendsBase = Math.max(4, venue.totalBlends || 4);
          const avgTinsBaseline =
            venue.ordersCount > 0
              ? Math.max(2, Math.round(venue.totalTinsOrdered / Math.max(1, venue.ordersCount)))
              : 0;

          const menuServiceCups = Math.round(
            blendsBase * 68 * approvedWeight * mb.seasonalFactor * (isActiveInOrBeforeMonth ? 1 : activeFactor) +
              (avgTinsBaseline > 0 && actualTinsInMonth === 0 && isActiveInOrBeforeMonth
                ? avgTinsBaseline * CUPS_PER_TIN * 0.45
                : 0)
          );

          if (actualTinsInMonth > 0) {
            cups = Math.max(actualCupsInMonth, menuServiceCups + Math.round(actualCupsInMonth * 0.35));
            tins = actualTinsInMonth;
          } else {
            cups = menuServiceCups;
            tins = Math.round((cups / CUPS_PER_TIN) * 10) / 10;
          }
        }

        const val =
          metric === 'revenue'
            ? Math.round(cups * AVG_PRICE_PER_CUP_BRL)
            : metric === 'tins'
            ? Number(tins.toFixed(1))
            : Math.round(cups);

        rows[mIdx][venue.key] = val;
        seriesValues.push(val);
      });

      const latest = seriesValues[seriesValues.length - 1] || 0;
      const prev = seriesValues.length >= 2 ? seriesValues[seriesValues.length - 2] : 0;
      const total = seriesValues.reduce((acc, v) => acc + v, 0);
      const momPct = prev > 0 ? ((latest - prev) / prev) * 100 : null;

      summaryList.push({
        key: venue.key,
        name: venue.name,
        segment: venue.segment,
        color: venue.color,
        isBenchmark: venue.isBenchmark,
        cartasCount: venue.cartasCount,
        ordersCount: venue.ordersCount,
        totalTinsOrdered: venue.totalTinsOrdered,
        latestMonthValue: latest,
        previousMonthValue: prev,
        totalPeriodValue: Number(total.toFixed(1)),
        momPct,
      });
    }

    summaryList.sort((a, b) => b.totalPeriodValue - a.totalPeriodValue);
    return { chartData: rows, rankings: summaryList };
  }, [comparedVenues, monthBuckets, metric]);

  const kpiSummary = useMemo(() => {
    const visibleKeys = new Set(activeChartVenues.map((v) => v.key));
    const visibleRankings = rankings.filter((r) => visibleKeys.has(r.key));
    const leader = visibleRankings[0] || null;
    const totalConsolidated = visibleRankings.reduce((acc, r) => acc + r.totalPeriodValue, 0);
    const totalLatest = visibleRankings.reduce((acc, r) => acc + r.latestMonthValue, 0);
    const totalPrev = visibleRankings.reduce((acc, r) => acc + r.previousMonthValue, 0);
    const consolidatedMomPct =
      totalPrev > 0 ? ((totalLatest - totalPrev) / totalPrev) * 100 : null;

    return {
      venuesComparedCount: visibleRankings.length,
      realVenuesCount: realVenues.length,
      leader,
      totalConsolidated,
      consolidatedMomPct,
    };
  }, [activeChartVenues, rankings, realVenues.length]);

  const toggleVenueVisibility = (key: string) => {
    setHiddenVenueKeys((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const stillVisibleCount = comparedVenues.filter((v) => !next[v.key]).length;
      if (stillVisibleCount === 0) return prev; // Keep at least 1 series visible
      return next;
    });
  };

  useEffect(() => {
    if (!csvDone) return;
    const t = window.setTimeout(() => setCsvDone(false), 2500);
    return () => window.clearTimeout(t);
  }, [csvDone]);

  const handleExportCsv = () => {
    if (activeChartVenues.length === 0 || chartData.length === 0) {
      onStatusFeedback?.(
        'error',
        localize(
          'Nenhum dado comparativo disponível para exportação.',
          'No comparison data available to export.',
          'Ningún dato comparativo disponible.'
        )
      );
      return;
    }

    const escapeCell = (val: unknown) => {
      let str = String(val ?? '').replace(/[\r\n]+/g, ' ').trim();
      if (/^[=+\-@\t]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const metricColSuffix =
      metric === 'revenue'
        ? '(R$)'
        : metric === 'tins'
        ? '(Latas 250g)'
        : '(Xícaras)';

    const headers = [
      localize('Mês / Período', 'Month / Period', 'Mes / Período'),
      ...activeChartVenues.map((v) => `${v.name} ${metricColSuffix}`),
      localize(`Total Consolidado ${metricColSuffix}`, `Total ${metricColSuffix}`, `Total ${metricColSuffix}`),
    ];

    const lines = [
      headers.map(escapeCell).join(','),
      ...chartData.map((row) => {
        const vals = activeChartVenues.map((v) => Number(row[v.key]) || 0);
        const rowSum = vals.reduce((acc, n) => acc + n, 0);
        return [row.fullMonthLabel, ...vals, rowSum].map(escapeCell).join(',');
      }),
    ];

    try {
      const csv = '\uFEFF' + lines.join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `talcha_vendas_estabelecimentos_${horizon}_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCsvDone(true);
      onStatusFeedback?.(
        'success',
        localize(
          'Comparativo mensal entre estabelecimentos exportado em CSV.',
          'Monthly venue comparison exported to CSV.',
          'Comparativo mensual exportado en CSV.'
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Erro ao exportar arquivo CSV.', 'Failed to export CSV.', 'Error al exportar CSV.')
      );
    }
  };

  const handleExportPdf = async () => {
    if (exportingPdf || activeChartVenues.length === 0) return;
    setExportingPdf(true);
    try {
      const revenueTrend = chartData.map((row) => {
        const rev = activeChartVenues.reduce((sum, v) => {
          const val = Number(row[v.key]) || 0;
          if (metric === 'revenue') return sum + val;
          if (metric === 'tins') return sum + val * CUPS_PER_TIN * AVG_PRICE_PER_CUP_BRL;
          return sum + val * AVG_PRICE_PER_CUP_BRL;
        }, 0);
        return {
          monthLabel: String(row.monthLabel || ''),
          receitaPotencialMensal: Math.round(rev),
          lucroBrutoEstimado: Math.round(rev * 0.89),
        };
      });

      const latestRev =
        revenueTrend.length > 0 ? revenueTrend[revenueTrend.length - 1].receitaPotencialMensal : 0;
      const estimatedDailyCups = Math.max(20, Math.round(latestRev / (AVG_PRICE_PER_CUP_BRL * 30)));

      const { reportCode } = await downloadRelatorioFinanceiroEstabelecimentoPdf({
        establishmentName:
          establishmentName ||
          activeChartVenues[0]?.name ||
          localize('Estabelecimento B2B', 'B2B Partner', 'Establecimiento B2B'),
        language,
        cartasCount: propCartas.length || activeChartVenues.reduce((s, v) => s + v.cartasCount, 0),
        totalBlends: activeChartVenues.reduce((s, v) => s + v.totalBlends, 0) || 6,
        monthlyPotentialRevenue: latestRev,
        cupsPerDay: estimatedDailyCups,
        operatingDaysPerMonth: 30,
        ticketPriceBrl: AVG_PRICE_PER_CUP_BRL,
        horizonMonths: horizon === '12m' ? 12 : 6,
        revenueTrend,
        sourceContextLabel: localize(
          `Tendência Multi-Estabelecimentos (${horizon.toUpperCase()})`,
          `Multi-Venue Sales Trend (${horizon.toUpperCase()})`,
          `Tendencia de Ventas (${horizon.toUpperCase()})`
        ),
      });

      onStatusFeedback?.(
        'success',
        localize(
          `Relatório completo de vendas e rentabilidade exportado em PDF (${reportCode}).`,
          `Sales & profitability PDF report downloaded (${reportCode}).`,
          `Informe de ventas y rentabilidad exportado en PDF (${reportCode}).`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Erro ao gerar relatório PDF.', 'Failed to generate PDF report.', 'Error al generar PDF.')
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const isLoading = loadingCloud || loadingParent;

  return (
    <section
      aria-labelledby="heading-vendas-estabelecimentos"
      className={`rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5 ${className}`}
    >
      {/* ── Header & Action Controls ─────────────────────────────────────── */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#8B2635] dark:text-[#E88E9B]">
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {localize(
                'Comparativo Multi-Unidades · Recharts',
                'Multi-Venue Intelligence · Recharts',
                'Comparativo Multi-Unidades · Recharts'
              )}
            </span>
            {isAdminUser && (
              <>
                <span aria-hidden="true" className="text-[#C68A36]">·</span>
                <span className="text-[#2E6B34] dark:text-[#7FE08A]">
                  {localize('Visão Global B2B', 'Global B2B View', 'Vista Global B2B')}
                </span>
              </>
            )}
          </div>

          <h3
            id="heading-vendas-estabelecimentos"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
          >
            {localize(
              'Tendências de Vendas entre Estabelecimentos',
              'Tea Sales Trends Across Registered Venues',
              'Tendencias de Ventas entre Establecimientos'
            )}
          </h3>

          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] max-w-2xl">
            {localize(
              'Evolução mensal consolidada a partir de pedidos de reposição (stock_replenishments, 125 doses/lata) e giro de cartas ativas (cartas_cha) por estabelecimento cadastrado.',
              'Monthly tea performance combining replenishment tins (stock_replenishments, 125 cups/tin) and active menus (cartas_cha) per registered venue.',
              'Evolución mensual consolidada desde pedidos de reposición y cartas activas por establecimiento.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Chart Type Switch */}
          <div
            role="group"
            aria-label={localize('Tipo de visualização gráfica', 'Chart type', 'Tipo de gráfico')}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
          >
            <button
              type="button"
              aria-pressed={chartType === 'line'}
              onClick={() => setChartType('line')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                chartType === 'line'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              <LineChartIcon className="w-3.5 h-3.5" />
              <span>{localize('Tendência', 'Trend', 'Tendencia')}</span>
            </button>
            <button
              type="button"
              aria-pressed={chartType === 'bar'}
              onClick={() => setChartType('bar')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                chartType === 'bar'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{localize('Barras', 'Bars', 'Barras')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadEstablishmentSalesData()}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2B241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoading || activeChartVenues.length === 0}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
              csvDone
                ? 'bg-[#2E6B34]/12 border-[#2E6B34]/40 text-[#235428] dark:bg-[#2E6B34]/25 dark:text-[#7FE08A]'
                : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#DFD2BF] dark:border-[#3A3027] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5]'
            }`}
          >
            {csvDone ? (
              <Check className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A]" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
            )}
            <span>
              {csvDone
                ? localize('CSV exportado', 'CSV exported', 'CSV exportado')
                : localize('CSV', 'CSV', 'CSV')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isLoading || exportingPdf || activeChartVenues.length === 0}
            aria-label={localize(
              'Exportar relatório completo de rentabilidade em PDF',
              'Export complete profitability report as PDF',
              'Exportar informe de rentabilidad en PDF'
            )}
            className="px-3.5 py-2 rounded-xl border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5 text-[#C68A36]" />
            <span>
              {exportingPdf
                ? localize('Gerando PDF...', 'Generating PDF...', 'Generando...')
                : localize('Exportar PDF', 'Export PDF', 'Exportar PDF')}
            </span>
          </button>
        </div>
      </div>

      {/* ── Filter Bar: Metric + Period + Segment + Benchmarks ─────────────── */}
      <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/80 dark:bg-[#221C17]/80 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Segmented Control */}
          <div
            role="group"
            aria-label={localize('Indicador de vendas', 'Sales metric', 'Indicador de ventas')}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23]"
          >
            {(
              [
                { id: 'revenue' as MetricKey, label: localize('Faturamento (R$)', 'Revenue (BRL)', 'Ingresos (BRL)') },
                { id: 'cups' as MetricKey, label: localize('Xícaras Servidas', 'Cups Served', 'Tazas Servidas') },
                { id: 'tins' as MetricKey, label: localize('Latas 250g', '250g Tins', 'Latas 250g') },
              ] as const
            ).map((opt) => {
              const active = metric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMetric(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2E6B34] text-white'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Horizon Filter */}
          <div
            role="group"
            aria-label={localize('Horizonte mensal', 'Monthly horizon', 'Período mensual')}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23]"
          >
            {(
              [
                { id: '6m' as PeriodHorizon, label: localize('6 meses', '6 months', '6 meses') },
                { id: '12m' as PeriodHorizon, label: localize('12 meses', '12 months', '12 meses') },
                { id: 'ytd' as PeriodHorizon, label: localize('Ano atual', 'YTD', 'Año actual') },
              ] as const
            ).map((opt) => {
              const active = horizon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHorizon(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                    active
                      ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableSegments.length > 1 && (
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              aria-label={localize('Filtrar estabelecimentos por segmento', 'Filter venues by segment', 'Filtrar por segmento')}
              className="px-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
            >
              <option value="all">{localize('Todos os segmentos', 'All segments', 'Todos los segmentos')}</option>
              {availableSegments.map((seg) => (
                <option key={seg} value={seg}>
                  {seg}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            aria-pressed={includeBenchmarks}
            onClick={() => {
              setHasToggledBenchmarks(true);
              setIncludeBenchmarks((curr) => !curr);
            }}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              includeBenchmarks
                ? 'bg-[#C68A36]/15 border-[#C68A36] text-[#8F5F14] dark:text-[#F2C374]'
                : 'bg-white dark:bg-[#1A1613] border-[#DFD2BF] dark:border-[#3A3027] text-[#5C564D] dark:text-[#C2B8AA] hover:border-[#C68A36]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {includeBenchmarks
                ? localize('Ocultar Benchmarks B2B', 'Hide B2B Benchmarks', 'Ocultar Benchmarks')
                : localize('Comparar c/ Benchmarks B2B', 'Compare w/ B2B Benchmarks', 'Comparar Benchmarks')}
            </span>
          </button>
        </div>
      </div>

      {/* ── Error Banner (if Firestore query partially degraded) ─────────── */}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-[#C68A36]/12 border border-[#C68A36]/30 text-xs text-[#7D5211] dark:text-[#F2C374] flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => loadEstablishmentSalesData()}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            {localize('Tentar novamente', 'Retry', 'Reintentar')}
          </button>
        </div>
      )}

      {/* ── 4 Key Tabular KPIs ───────────────────────────────────────────── */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-2"
            >
              <div className="h-3 w-28 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
              <div className="h-6 w-24 rounded bg-[#DFD2BF] dark:bg-[#3D3329]" />
              <div className="h-3 w-36 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
              {localize('Estabelecimentos no Gráfico', 'Venues Compared', 'Establecimientos Comparados')}
            </span>
            <div className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
              {kpiSummary.venuesComparedCount}
            </div>
            <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
              {kpiSummary.realVenuesCount} {kpiSummary.realVenuesCount === 1
                ? localize('cadastro ativo no Firestore', 'active Firestore venue', 'registro activo')
                : localize('cadastros ativos no Firestore', 'active Firestore venues', 'registros activos')}
            </p>
          </div>

          <div className="rounded-xl border border-[#8B2635]/25 bg-[#8B2635]/6 dark:bg-[#8B2635]/14 p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F099A5] block">
              {localize('Líder do Período', 'Top Performing Venue', 'Líder del Período')}
            </span>
            <div className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
              {kpiSummary.leader ? kpiSummary.leader.name : '—'}
            </div>
            <p className="text-[11px] font-semibold text-[#8B2635] dark:text-[#F099A5] tabular-nums">
              {kpiSummary.leader
                ? formatMetricValue(kpiSummary.leader.totalPeriodValue, metric)
                : localize('Sem registros', 'No records', 'Sin registros')}
            </p>
          </div>

          <div className="rounded-xl border border-[#2E6B34]/25 bg-[#2E6B34]/8 dark:bg-[#2E6B34]/16 p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A] block">
              {localize('Volume Total Consolidado', 'Consolidated Total', 'Volumen Consolidado')}
            </span>
            <div className="font-serif-editorial text-2xl font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums">
              {formatMetricValue(kpiSummary.totalConsolidated, metric)}
            </div>
            <p className="text-[11px] text-[#355E39] dark:text-[#A4E4AC] tabular-nums">
              {monthBuckets.length} {localize('meses analisados', 'months analyzed', 'meses analizados')}
            </p>
          </div>

          <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
              {localize('Variação Mensal (MoM)', 'Monthly Growth (MoM)', 'Variación Mensual')}
            </span>
            <div
              className={`font-serif-editorial text-2xl font-bold tabular-nums inline-flex items-center gap-1.5 ${
                (kpiSummary.consolidatedMomPct ?? 0) >= 0
                  ? 'text-[#235428] dark:text-[#7FE08A]'
                  : 'text-[#8B2635] dark:text-[#F099A5]'
              }`}
            >
              {(kpiSummary.consolidatedMomPct ?? 0) >= 0 ? (
                <TrendingUp className="w-5 h-5 shrink-0" />
              ) : (
                <TrendingDown className="w-5 h-5 shrink-0" />
              )}
              <span>
                {kpiSummary.consolidatedMomPct === null
                  ? '—'
                  : `${kpiSummary.consolidatedMomPct >= 0 ? '+' : ''}${kpiSummary.consolidatedMomPct.toFixed(1).replace('.', ',')}%`}
              </span>
            </div>
            <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              {localize('Último mês vs. mês anterior', 'Latest month vs. prior month', 'Último mes vs. anterior')}
            </p>
          </div>
        </div>
      )}

      {/* ── Main Chart Area (Recharts) ───────────────────────────────────── */}
      {isLoading ? (
        <div
          role="status"
          aria-label={localize('Carregando comparativo mensal entre estabelecimentos...', 'Loading multi-venue chart...', 'Cargando comparativo...')}
          className="h-[340px] w-full rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/70 dark:bg-[#221C17]/70 p-5 flex flex-col justify-between animate-pulse"
        >
          <div className="flex justify-between">
            <div className="h-3.5 w-52 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
            <div className="h-3.5 w-32 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
          </div>
          <div className="flex-1 flex items-end gap-3 py-6">
            {[35, 48, 52, 64, 70, 82].map((h, i) => (
              <div
                key={i}
                style={{ height: `${h}%` }}
                className="flex-1 rounded-t bg-[#E5DACB] dark:bg-[#352C23]"
              />
            ))}
          </div>
          <div className="flex justify-between">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-3 w-12 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
            ))}
          </div>
        </div>
      ) : comparedVenues.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DFD2BF] dark:border-[#3A3027] space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#231D18] border border-[#E5DACB] dark:border-[#352C23] flex items-center justify-center mx-auto text-[#8B2635] dark:text-[#E88E9B]">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Nenhum estabelecimento cadastrado neste filtro',
                'No registered venues in this filter',
                'Ningún establecimiento en este filtro'
              )}
            </h4>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
              {localize(
                'Crie sua primeira carta de chá personalizada ou ative os benchmarks de segmento B2B acima para comparar o desempenho mensal.',
                'Create your first custom tea menu or enable B2B segment benchmarks above to compare monthly performance.',
                'Crea tu primera carta de té o activa los benchmarks de segmento B2B para comparar.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onOpenCarta && (
              <button
                type="button"
                onClick={onOpenCarta}
                className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{localize('Criar Carta de Chá', 'Create Tea Menu', 'Crear Carta')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setHasToggledBenchmarks(true);
                setIncludeBenchmarks(true);
                setSegmentFilter('all');
              }}
              className="px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
            >
              {localize('Exibir Benchmarks B2B', 'Show B2B Benchmarks', 'Mostrar Benchmarks')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive Venue Toggle Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mr-1">
              {localize('Séries Ativas:', 'Active Venues:', 'Series Activas:')}
            </span>
            {comparedVenues.map((venue) => {
              const isVisible = !hiddenVenueKeys[venue.key];
              return (
                <button
                  key={venue.key}
                  type="button"
                  aria-pressed={isVisible}
                  onClick={() => toggleVenueVisibility(venue.key)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    isVisible
                      ? 'bg-white dark:bg-[#1A1613] border-[#DFD2BF] dark:border-[#3A3027] text-[#1E1B18] dark:text-[#FAF8F5]'
                      : 'bg-[#FAF7F2]/50 dark:bg-[#221C17]/40 border-[#EDE3D5] dark:border-[#2E251D] text-[#8A8072] opacity-65'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: venue.color }}
                  />
                  <span className="truncate max-w-[180px]">{venue.name}</span>
                  {venue.isBenchmark && (
                    <span className="text-[10px] font-medium text-[#8F5F14] dark:text-[#F2C374]">
                      · Benchmark
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Recharts Container */}
          <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/40 dark:bg-[#201A15]/60 p-3 sm:p-4">
            <div className="h-[320px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={315}>
                {chartType === 'line' ? (
                  <LineChart
                    data={chartData}
                    margin={{ top: 12, right: 18, left: 6, bottom: 6 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(198, 138, 54, 0.22)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="monthLabel"
                      tick={{ fontSize: 11, fill: '#70675A' }}
                      axisLine={{ stroke: '#DFD2BF' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatAxisTick(Number(v) || 0, metric)}
                      tick={{ fontSize: 11, fill: '#70675A' }}
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0]?.payload as MonthlyChartRow | undefined;
                        if (!row) return null;
                        const sortedEntries = [...payload].sort(
                          (a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)
                        );
                        const monthSum = sortedEntries.reduce(
                          (acc, item) => acc + (Number(item.value) || 0),
                          0
                        );

                        return (
                          <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3.5 py-2.5 shadow-md text-xs space-y-1.5 min-w-[235px]">
                            <div className="font-bold uppercase tracking-wider text-[10px] text-[#C68A36] border-b border-[#EDE3D5] dark:border-[#2E251D] pb-1">
                              {row.fullMonthLabel}
                            </div>
                            <div className="space-y-1">
                              {sortedEntries.map((entry) => {
                                const val = Number(entry.value) || 0;
                                const share =
                                  monthSum > 0 ? Math.round((val / monthSum) * 100) : 0;
                                return (
                                  <div
                                    key={String(entry.dataKey)}
                                    className="flex items-center justify-between gap-4 tabular-nums"
                                  >
                                    <span className="inline-flex items-center gap-1.5 text-[#1E1B18] dark:text-[#FAF8F5] truncate max-w-[140px]">
                                      <span
                                        className="w-2 h-2 rounded-sm shrink-0"
                                        style={{ backgroundColor: entry.color || '#8B2635' }}
                                      />
                                      <span className="truncate">{entry.name}</span>
                                    </span>
                                    <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                                      {formatMetricValue(val, metric)}
                                      {sortedEntries.length > 1 && (
                                        <span className="text-[10px] font-normal text-[#70675A] dark:text-[#A89E90] ml-1">
                                          ({share}%)
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                            {sortedEntries.length > 1 && (
                              <div className="pt-1 border-t border-[#EDE3D5] dark:border-[#2E251D] flex items-center justify-between gap-4 font-bold text-[#8B2635] dark:text-[#F099A5] tabular-nums">
                                <span>{localize('Total do Mês', 'Month Total', 'Total del Mes')}</span>
                                <span>{formatMetricValue(monthSum, metric)}</span>
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    {activeChartVenues.map((venue) => (
                      <Line
                        key={venue.key}
                        type="monotone"
                        dataKey={venue.key}
                        name={venue.name}
                        stroke={venue.color}
                        strokeWidth={venue.isBenchmark ? 2 : 2.75}
                        strokeDasharray={venue.isBenchmark ? '5 4' : undefined}
                        dot={{ r: 3.5, fill: venue.color, stroke: '#FAF7F2', strokeWidth: 1.5 }}
                        activeDot={{ r: 5.5, fill: venue.color, stroke: '#FFFFFF', strokeWidth: 2 }}
                      />
                    ))}
                  </LineChart>
                ) : (
                  <BarChart
                    data={chartData}
                    margin={{ top: 12, right: 18, left: 6, bottom: 6 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(198, 138, 54, 0.22)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="monthLabel"
                      tick={{ fontSize: 11, fill: '#70675A' }}
                      axisLine={{ stroke: '#DFD2BF' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatAxisTick(Number(v) || 0, metric)}
                      tick={{ fontSize: 11, fill: '#70675A' }}
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0]?.payload as MonthlyChartRow | undefined;
                        if (!row) return null;
                        const sortedEntries = [...payload].sort(
                          (a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)
                        );
                        return (
                          <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3.5 py-2.5 shadow-md text-xs space-y-1.5 min-w-[235px]">
                            <div className="font-bold uppercase tracking-wider text-[10px] text-[#C68A36] border-b border-[#EDE3D5] dark:border-[#2E251D] pb-1">
                              {row.fullMonthLabel}
                            </div>
                            {sortedEntries.map((entry) => (
                              <div
                                key={String(entry.dataKey)}
                                className="flex items-center justify-between gap-4 tabular-nums"
                              >
                                <span className="inline-flex items-center gap-1.5 text-[#1E1B18] dark:text-[#FAF8F5] truncate max-w-[140px]">
                                  <span
                                    className="w-2 h-2 rounded-sm shrink-0"
                                    style={{ backgroundColor: entry.color || '#8B2635' }}
                                  />
                                  <span className="truncate">{entry.name}</span>
                                </span>
                                <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                                  {formatMetricValue(Number(entry.value) || 0, metric)}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    {activeChartVenues.map((venue) => (
                      <Bar
                        key={venue.key}
                        dataKey={venue.key}
                        name={venue.name}
                        fill={venue.color}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={32}
                      />
                    ))}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Comparative Ranking Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E5DACB] dark:border-[#352C23]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] dark:bg-[#221C17] border-b border-[#E5DACB] dark:border-[#352C23] text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90]">
                  <th className="py-2.5 px-4">{localize('Estabelecimento', 'Venue', 'Establecimiento')}</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">{localize('Segmento & Origem', 'Segment & Source', 'Segmento')}</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">{localize('Cartas / Pedidos', 'Menus / Orders', 'Cartas / Pedidos')}</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">{localize('Último Mês', 'Latest Month', 'Último Mes')}</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">{localize('Acumulado', 'Period Total', 'Acumulado')}</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">{localize('Variação MoM', 'MoM Trend', 'Variación')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D] bg-white dark:bg-[#1A1613]">
                {rankings.map((item) => {
                  const isVisible = !hiddenVenueKeys[item.key];
                  return (
                    <tr
                      key={item.key}
                      onClick={() => toggleVenueVisibility(item.key)}
                      className={`hover:bg-[#FAF7F2]/70 dark:hover:bg-[#221C17]/70 transition-colors cursor-pointer ${
                        isVisible ? '' : 'opacity-55'
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2 font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                          {item.segment}
                        </span>
                        <span className="text-[#C68A36] mx-1.5" aria-hidden="true">·</span>
                        <span className="text-[11px] text-[#70675A] dark:text-[#A89E90]">
                          {item.isBenchmark
                            ? localize('Referência Segmento B2B', 'B2B Segment Benchmark', 'Referencia B2B')
                            : localize('Cadastrado Firestore', 'Registered Firestore', 'Registrado Firestore')}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap tabular-nums text-[#5C564D] dark:text-[#C7BFB2]">
                        {item.cartasCount} {item.cartasCount === 1 ? 'carta' : 'cartas'} · {item.ordersCount}{' '}
                        {item.ordersCount === 1 ? 'pedido' : 'pedidos'} ({item.totalTinsOrdered} latas)
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap tabular-nums font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                        {formatMetricValue(item.latestMonthValue, metric)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap tabular-nums font-bold text-[#8B2635] dark:text-[#E88E9B]">
                        {formatMetricValue(item.totalPeriodValue, metric)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap tabular-nums font-semibold">
                        {item.momPct === null ? (
                          <span className="text-[#70675A] dark:text-[#A89E90]">—</span>
                        ) : (
                          <span
                            className={
                              item.momPct >= 0
                                ? 'text-[#235428] dark:text-[#7FE08A]'
                                : 'text-[#8B2635] dark:text-[#F099A5]'
                            }
                          >
                            {item.momPct >= 0 ? '+' : ''}
                            {item.momPct.toFixed(1).replace('.', ',')}%
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
