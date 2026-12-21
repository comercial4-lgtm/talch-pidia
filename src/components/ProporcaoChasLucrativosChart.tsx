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
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  ArrowUpRight,
  Download,
  FileText,
  PieChart as PieChartIcon,
  RefreshCw,
} from 'lucide-react';
import { downloadRelatorioFinanceiroEstabelecimentoPdf } from '../utils/relatorioFinanceiroPdf';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  FALLBACK_CATALOG_BLENDS,
  normalizeBlendSearch,
  type CatalogBlendItem,
} from './CatalogoBlendsDashboardSection';

// ─────────────────────────────────────────────────────────────────────────────
// Types & Constants
// ─────────────────────────────────────────────────────────────────────────────
export interface ProporcaoCartaSeed {
  id: string;
  name?: string;
  nome?: string;
  establishmentName?: string;
  estabelecimento?: string;
  businessType?: string;
  segmento?: string;
  itemCount?: number;
  itensCount?: number;
  blends?: string[];
  customBlendIds?: string[];
  statusProposta?: string;
  createdAt?: Timestamp | string | Date | null;
  updatedAt?: Timestamp | string | Date | null;
  savedAt?: Timestamp | string | Date | null;
}

export interface ProporcaoChasLucrativosChartProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  cartas?: ProporcaoCartaSeed[];
  establishmentName?: string;
  loadingParent?: boolean;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  onOpenCarta?: () => void;
  onOpenLeadModal?: (interestType?: string, note?: string) => void;
  className?: string;
}

interface ReplenishmentSliceRecord {
  id: string;
  establishmentName: string;
  blendNames: string[];
  totalTins: number;
  status: string;
  createdAt: Date | null;
}

interface BlendEconomicsProfile {
  key: string;
  name: string;
  category: string;
  costPerCupBrl: number;
  suggestedPriceBrl: number;
  prepCostBrl: number;
  netProfitPerCupBrl: number;
  marginPct: number;
  monthlyCups: number;
  monthlyRevenueBrl: number;
  monthlyProfitBrl: number;
  monthlyTins: number;
  volumeSharePct: number;
  profitSharePct: number;
  sourceTag: 'pedidos' | 'carta' | 'catalogo';
}

interface DonutSliceItem {
  id: string;
  name: string;
  shortLabel: string;
  category: string;
  color: string;
  isTopProfit: boolean;
  value: number;
  monthlyCups: number;
  monthlyRevenueBrl: number;
  monthlyProfitBrl: number;
  netProfitPerCupBrl: number;
  marginPct: number;
  volumeSharePct: number;
  profitSharePct: number;
  monthlyTins: number;
}

type GroupingMode = 'top_vs_rest' | 'by_blend';
type MetricMode = 'profit' | 'volume';
type VolumePaceMode = 'conservador' | 'padrao' | 'alto_giro';

const CUPS_PER_TIN = 125; // Lata 250g = 125 doses de 2g
const PREP_COST_PER_CUP_BRL = 0.75; // Água filtrada, gás/energia e serviço de salão
const TOP_PROFITABLE_SLICE_COUNT = 3;

const DONUT_PALETTE = [
  '#8B2635', // Deep Burgundy (Rank #1 Lucro)
  '#C68A36', // Brushed Gold (Rank #2 Lucro)
  '#2E6B34', // Botanical Green (Rank #3 Lucro)
  '#1D5B79', // Slate Teal (Demais / Rank #4)
  '#6D4C3D', // Espresso Umber (Rank #5)
  '#9A8F84', // Warm Stone (Demais blends agregados)
];

const REST_VOLUME_COLOR = '#B9AEA2';

const VOLUME_PACE_MULTIPLIER: Record<VolumePaceMode, number> = {
  conservador: 0.75,
  padrao: 1,
  alto_giro: 1.35,
};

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

let connectionTested = false;
async function ensureConnectionTested(db: ReturnType<typeof getFirestore>) {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // Non-blocking connectivity check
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

function csvSafeCell(raw: string | number): string {
  let str = String(raw ?? '').replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str}"`;
}

function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function formatBrlDecimal(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatPct(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

function readLocalCachedOrders(uid?: string | null): ReplenishmentSliceRecord[] {
  const keys = uid
    ? [`talchapidia_stock_replenishments_v1_${uid}`]
    : ['talchapidia_stock_replenishments_v1'];
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;
      return parsed.map((o: any) => ({
        id: String(o?.id || ''),
        establishmentName: String(o?.establishmentName || 'Estabelecimento Parceiro').trim(),
        blendNames: Array.isArray(o?.blendNames)
          ? o.blendNames.map((b: unknown) => String(b || '').trim()).filter(Boolean)
          : [],
        totalTins: Math.max(1, Number(o?.totalTins) || 4),
        status: String(o?.status || 'solicitado'),
        createdAt: toJsDate(o?.createdAt || o?.updatedAt),
      }));
    } catch {
      // Ignore storage error
    }
  }
  return [];
}

function readLocalCachedCartas(uid?: string | null): ProporcaoCartaSeed[] {
  const keys = uid
    ? [`talchapidia_saved_cartas_v1_${uid}`, 'talchapidia_saved_cartas_v1']
    : ['talchapidia_saved_cartas_v1'];
  const out: ProporcaoCartaSeed[] = [];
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
        out.push(c);
      }
    } catch {
      // Ignore storage error
    }
  }
  return out;
}

function resolveCatalogProducts(): CatalogBlendItem[] {
  const bridge = getBridge();
  const bridgeProducts = bridge?.catalog?.products;
  if (Array.isArray(bridgeProducts) && bridgeProducts.length > 0) {
    return bridgeProducts;
  }
  return FALLBACK_CATALOG_BLENDS;
}

function resolveUnitEconomicsForBlend(
  rawName: string,
  catalogMap: Map<string, CatalogBlendItem>,
  ticketBaseBrl: number
): {
  displayName: string;
  category: string;
  costPerCupBrl: number;
  suggestedPriceBrl: number;
  demandWeight: number;
} {
  const norm = normalizeBlendSearch(rawName);
  const matched =
    catalogMap.get(norm) ||
    Array.from(catalogMap.values()).find((item) => {
      const nId = normalizeBlendSearch(item.id);
      const nName = normalizeBlendSearch(item.name);
      return nId === norm || nName.includes(norm) || norm.includes(nName);
    });

  const displayName = matched?.name || rawName.trim() || 'Blend Talchá';
  const category = matched?.category || 'Blend Especial';
  const catNorm = normalizeBlendSearch(category);
  const nameNorm = normalizeBlendSearch(displayName);

  // Differentiate real hospitality pricing & cost profiles by tea category/tier
  let costPerCupBrl = 1.45;
  let priceOffset = 0;
  let demandWeight = 1;

  if (
    nameNorm.includes('cherry') ||
    nameNorm.includes('amendoa') ||
    nameNorm.includes('earl grey') ||
    catNorm.includes('preto') ||
    catNorm.includes('branco')
  ) {
    // High-margin signature dessert & black tea blends
    costPerCupBrl = 1.55;
    priceOffset = 4;
    demandWeight = 1.28;
  } else if (
    nameNorm.includes('hibisco') ||
    nameNorm.includes('vermelho') ||
    catNorm.includes('frutas') ||
    catNorm.includes('infus')
  ) {
    // Vibrant iced/hot botanicals with fast turnover & premium pricing
    costPerCupBrl = 1.38;
    priceOffset = 2;
    demandWeight = 1.22;
  } else if (
    nameNorm.includes('jasmin') ||
    nameNorm.includes('verde') ||
    catNorm.includes('verde')
  ) {
    // Wellness & lunch pairing green teas
    costPerCupBrl = 1.42;
    priceOffset = 1;
    demandWeight = 1.05;
  } else if (nameNorm.includes('rooibos') || nameNorm.includes('gengibre')) {
    costPerCupBrl = 1.48;
    priceOffset = 2;
    demandWeight = 0.92;
  } else {
    // Classic mate / herbal digestifs
    costPerCupBrl = 1.25;
    priceOffset = -1;
    demandWeight = 0.85;
  }

  const suggestedPriceBrl = Math.max(12, ticketBaseBrl + priceOffset);
  return {
    displayName,
    category,
    costPerCupBrl,
    suggestedPriceBrl,
    demandWeight,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────
export default function ProporcaoChasLucrativosChart({
  uid,
  emailVerified = false,
  isAdmin = false,
  cartas = [],
  establishmentName,
  loadingParent = false,
  language = 'pt',
  onStatusFeedback,
  onOpenCarta,
  onOpenLeadModal,
  className = '',
}: ProporcaoChasLucrativosChartProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) =>
      language === 'en' ? en || pt : language === 'es' ? es || pt : pt,
    [language]
  );

  const [groupingMode, setGroupingMode] = useState<GroupingMode>('top_vs_rest');
  const [metricMode, setMetricMode] = useState<MetricMode>('profit');
  const [paceMode, setPaceMode] = useState<VolumePaceMode>('padrao');
  const [ticketBaseBrl, setTicketBaseBrl] = useState<number>(16);
  const [selectedVenueFilter, setSelectedVenueFilter] = useState<string>('todos');
  const [activeSliceIndex, setActiveSliceIndex] = useState<number | null>(null);

  const [orders, setOrders] = useState<ReplenishmentSliceRecord[]>([]);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [hasLoadedCloud, setHasLoadedCloud] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const fetchReplenishments = useCallback(async () => {
    if (!uid) {
      setOrders(readLocalCachedOrders(null));
      setHasLoadedCloud(true);
      return;
    }

    setLoadingCloud(true);
    const localOrders = readLocalCachedOrders(uid);
    const { db, auth, handleFirestoreErrorFn, OperationTypeRef } = resolveFirebaseContext();
    const activeUid = auth?.currentUser?.uid || uid;

    try {
      await ensureConnectionTested(db);

      const q =
        isAdmin && emailVerified
          ? query(collection(db, 'stock_replenishments'))
          : query(collection(db, 'stock_replenishments'), where('ownerId', '==', activeUid));

      const snap = await getDocs(q);
      const cloudOrders: ReplenishmentSliceRecord[] = snap.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, any>;
        return {
          id: docSnap.id,
          establishmentName: String(
            data.establishmentName || establishmentName || 'Estabelecimento Parceiro'
          ).trim(),
          blendNames: Array.isArray(data.blendNames)
            ? data.blendNames.map((b: unknown) => String(b || '').trim()).filter(Boolean)
            : [],
          totalTins: Math.max(1, Number(data.totalTins) || 4),
          status: String(data.status || 'solicitado'),
          createdAt: toJsDate(data.createdAt || data.updatedAt),
        };
      });

      const merged = new Map<string, ReplenishmentSliceRecord>();
      for (const o of localOrders) {
        if (o.id) merged.set(o.id, o);
      }
      for (const o of cloudOrders) {
        if (o.id) merged.set(o.id, o);
      }
      setOrders(Array.from(merged.values()));
    } catch (err) {
      if (localOrders.length > 0) {
        setOrders(localOrders);
      }
      if (handleFirestoreErrorFn && err instanceof Error && err.message.includes('permission')) {
        try {
          handleFirestoreErrorFn(err, OperationTypeRef.LIST, 'stock_replenishments');
        } catch {
          // Swallow so dashboard chart falls back cleanly
        }
      }
    } finally {
      setLoadingCloud(false);
      setHasLoadedCloud(true);
    }
  }, [uid, isAdmin, emailVerified, establishmentName]);

  useEffect(() => {
    void fetchReplenishments();
  }, [fetchReplenishments]);

  const effectiveCartas = useMemo(() => {
    if (cartas && cartas.length > 0) return cartas;
    return readLocalCachedCartas(uid);
  }, [cartas, uid]);

  const availableVenues = useMemo(() => {
    const names = new Set<string>();
    for (const c of effectiveCartas) {
      const v = String(c.establishmentName || c.estabelecimento || '').trim();
      if (v) names.add(v);
    }
    for (const o of orders) {
      if (o.status === 'cancelado') continue;
      const v = String(o.establishmentName || '').trim();
      if (v) names.add(v);
    }
    return Array.from(names);
  }, [effectiveCartas, orders]);

  const { blendProfiles, dataOrigin } = useMemo(() => {
    const catalog = resolveCatalogProducts();
    const catalogMap = new Map<string, CatalogBlendItem>();
    for (const item of catalog) {
      catalogMap.set(normalizeBlendSearch(item.id), item);
      catalogMap.set(normalizeBlendSearch(item.name), item);
    }

    const activeOrders = orders.filter((o) => {
      if (o.status === 'cancelado') return false;
      if (selectedVenueFilter !== 'todos') {
        return (
          normalizeBlendSearch(o.establishmentName) ===
          normalizeBlendSearch(selectedVenueFilter)
        );
      }
      return true;
    });

    const filteredCartas = effectiveCartas.filter((c) => {
      if (selectedVenueFilter !== 'todos') {
        const name = String(c.establishmentName || c.estabelecimento || '');
        return normalizeBlendSearch(name) === normalizeBlendSearch(selectedVenueFilter);
      }
      return true;
    });

    // Aggregate raw tin & carta presence per normalized tea key
    const teaWeights = new Map<
      string,
      {
        rawName: string;
        tinsFromOrders: number;
        cartaAppearances: number;
        approvedAppearances: number;
        sourceTag: 'pedidos' | 'carta' | 'catalogo';
      }
    >();

    const registerTea = (
      rawName: string,
      tinsDelta: number,
      fromCarta: boolean,
      isApproved: boolean
    ) => {
      const clean = String(rawName || '').trim();
      if (!clean) return;
      const norm = normalizeBlendSearch(clean);
      const prev = teaWeights.get(norm) || {
        rawName: clean,
        tinsFromOrders: 0,
        cartaAppearances: 0,
        approvedAppearances: 0,
        sourceTag: tinsDelta > 0 ? 'pedidos' : fromCarta ? 'carta' : 'catalogo',
      };
      if (tinsDelta > 0) prev.sourceTag = 'pedidos';
      prev.tinsFromOrders += tinsDelta;
      if (fromCarta) {
        prev.cartaAppearances += 1;
        if (isApproved) prev.approvedAppearances += 1;
      }
      teaWeights.set(norm, prev);
    };

    for (const o of activeOrders) {
      const names =
        o.blendNames.length > 0
          ? o.blendNames
          : ['Earl Grey Especial', 'Cherry Rose', 'Hibisco & Frutas Vermelhas', 'Chá Verde Jasmin'];
      const tinsEach = o.totalTins / names.length;
      for (const n of names) {
        registerTea(n, tinsEach, false, false);
      }
    }

    for (const c of filteredCartas) {
      const isApproved = c.statusProposta === 'aprovada';
      const ids = Array.isArray(c.blends) && c.blends.length > 0
        ? c.blends
        : Array.isArray(c.customBlendIds) && c.customBlendIds.length > 0
          ? c.customBlendIds
          : [];
      for (const idOrName of ids) {
        registerTea(idOrName, 0, true, isApproved);
      }
    }

    // If partner has cartas without explicit blend arrays or zero orders, seed from top core catalog blends
    let resolvedOrigin: 'pedidos_e_carta' | 'carta_curada' | 'estimativa_b2b' =
      activeOrders.length > 0
        ? 'pedidos_e_carta'
        : filteredCartas.length > 0
          ? 'carta_curada'
          : 'estimativa_b2b';

    if (teaWeights.size < 4) {
      const coreDefaults = [
        'Cherry Rose',
        'Earl Grey Especial',
        'Hibisco & Frutas Vermelhas',
        'Doce Amêndoa',
        'Chá Verde Jasmin',
        'Gengibre Fresh',
        'Rooibos Baunilha',
        'Mate Tostado Especiarias',
      ];
      const desiredSize = Math.max(
        6,
        Math.min(8, Number(filteredCartas[0]?.itemCount || filteredCartas[0]?.itensCount || 6))
      );
      for (let i = 0; i < coreDefaults.length && teaWeights.size < desiredSize; i += 1) {
        const key = normalizeBlendSearch(coreDefaults[i]);
        if (!teaWeights.has(key)) {
          teaWeights.set(key, {
            rawName: coreDefaults[i],
            tinsFromOrders: 0,
            cartaAppearances: filteredCartas.length > 0 ? 1 : 0,
            approvedAppearances: 0,
            sourceTag: filteredCartas.length > 0 ? 'carta' : 'catalogo',
          });
        }
      }
    }

    const paceMultiplier = VOLUME_PACE_MULTIPLIER[paceMode];
    // Estimate active months span from orders so totalTins turns into monthly run-rate
    let activeOrderMonths = 1;
    if (activeOrders.length > 1) {
      const dates = activeOrders
        .map((o) => o.createdAt?.getTime() || 0)
        .filter((t) => t > 0);
      if (dates.length >= 2) {
        const spanDays = (Math.max(...dates) - Math.min(...dates)) / (1000 * 60 * 60 * 24);
        activeOrderMonths = Math.max(1, Math.min(6, Math.round(spanDays / 30) || 1));
      }
    }

    const rawProfiles: BlendEconomicsProfile[] = [];
    for (const [key, item] of teaWeights.entries()) {
      const econ = resolveUnitEconomicsForBlend(item.rawName, catalogMap, ticketBaseBrl);
      const netProfitPerCupBrl = Math.max(
        1,
        econ.suggestedPriceBrl - econ.costPerCupBrl - PREP_COST_PER_CUP_BRL
      );
      const marginPct = (netProfitPerCupBrl / econ.suggestedPriceBrl) * 100;

      // Monthly cups run-rate combining actual order tins + curated carta hospitality demand
      const cupsFromOrdersPerMonth =
        item.tinsFromOrders > 0
          ? (item.tinsFromOrders * CUPS_PER_TIN) / activeOrderMonths
          : 0;
      const baseCartaDemandCups =
        (95 + item.cartaAppearances * 35 + item.approvedAppearances * 25) * econ.demandWeight;

      const monthlyCups = Math.max(
        40,
        Math.round(
          (cupsFromOrdersPerMonth > 0
            ? cupsFromOrdersPerMonth * 0.65 + baseCartaDemandCups * 0.35
            : baseCartaDemandCups) * paceMultiplier
        )
      );

      const monthlyRevenueBrl = Math.round(monthlyCups * econ.suggestedPriceBrl);
      const monthlyProfitBrl = Math.round(monthlyCups * netProfitPerCupBrl);
      const monthlyTins = Number((monthlyCups / CUPS_PER_TIN).toFixed(1));

      rawProfiles.push({
        key,
        name: econ.displayName,
        category: econ.category,
        costPerCupBrl: econ.costPerCupBrl,
        suggestedPriceBrl: econ.suggestedPriceBrl,
        prepCostBrl: PREP_COST_PER_CUP_BRL,
        netProfitPerCupBrl,
        marginPct,
        monthlyCups,
        monthlyRevenueBrl,
        monthlyProfitBrl,
        monthlyTins,
        volumeSharePct: 0,
        profitSharePct: 0,
        sourceTag: item.sourceTag,
      });
    }

    // Sort by monthly profit descending so the most profitable teas lead the donut
    rawProfiles.sort((a, b) => b.monthlyProfitBrl - a.monthlyProfitBrl);

    const totalCups = rawProfiles.reduce((s, r) => s + r.monthlyCups, 0) || 1;
    const totalProfit = rawProfiles.reduce((s, r) => s + r.monthlyProfitBrl, 0) || 1;

    for (const r of rawProfiles) {
      r.volumeSharePct = (r.monthlyCups / totalCups) * 100;
      r.profitSharePct = (r.monthlyProfitBrl / totalProfit) * 100;
    }

    return {
      blendProfiles: rawProfiles,
      dataOrigin: resolvedOrigin,
    };
  }, [orders, effectiveCartas, selectedVenueFilter, ticketBaseBrl, paceMode]);

  const totals = useMemo(() => {
    const totalMonthlyCups = blendProfiles.reduce((s, b) => s + b.monthlyCups, 0);
    const totalMonthlyRevenueBrl = blendProfiles.reduce((s, b) => s + b.monthlyRevenueBrl, 0);
    const totalMonthlyProfitBrl = blendProfiles.reduce((s, b) => s + b.monthlyProfitBrl, 0);
    const totalMonthlyTins = Number((totalMonthlyCups / CUPS_PER_TIN).toFixed(1));
    const avgMarginPct =
      totalMonthlyRevenueBrl > 0 ? (totalMonthlyProfitBrl / totalMonthlyRevenueBrl) * 100 : 0;

    const topProfiles = blendProfiles.slice(0, TOP_PROFITABLE_SLICE_COUNT);
    const topCups = topProfiles.reduce((s, b) => s + b.monthlyCups, 0);
    const topProfitBrl = topProfiles.reduce((s, b) => s + b.monthlyProfitBrl, 0);
    const topVolumeSharePct = totalMonthlyCups > 0 ? (topCups / totalMonthlyCups) * 100 : 0;
    const topProfitSharePct =
      totalMonthlyProfitBrl > 0 ? (topProfitBrl / totalMonthlyProfitBrl) * 100 : 0;

    return {
      totalMonthlyCups,
      totalMonthlyRevenueBrl,
      totalMonthlyProfitBrl,
      totalMonthlyTins,
      avgMarginPct,
      topCups,
      topProfitBrl,
      topVolumeSharePct,
      topProfitSharePct,
    };
  }, [blendProfiles]);

  const donutSlices = useMemo<DonutSliceItem[]>(() => {
    if (blendProfiles.length === 0) return [];

    if (groupingMode === 'top_vs_rest') {
      const top = blendProfiles.slice(0, TOP_PROFITABLE_SLICE_COUNT);
      const rest = blendProfiles.slice(TOP_PROFITABLE_SLICE_COUNT);

      const slices: DonutSliceItem[] = top.map((b, idx) => ({
        id: b.key,
        name: b.name,
        shortLabel: b.name.length > 20 ? `${b.name.slice(0, 18)}…` : b.name,
        category: b.category,
        color: DONUT_PALETTE[idx % 3],
        isTopProfit: true,
        value: metricMode === 'profit' ? b.monthlyProfitBrl : b.monthlyCups,
        monthlyCups: b.monthlyCups,
        monthlyRevenueBrl: b.monthlyRevenueBrl,
        monthlyProfitBrl: b.monthlyProfitBrl,
        netProfitPerCupBrl: b.netProfitPerCupBrl,
        marginPct: b.marginPct,
        volumeSharePct: b.volumeSharePct,
        profitSharePct: b.profitSharePct,
        monthlyTins: b.monthlyTins,
      }));

      if (rest.length > 0) {
        const restCups = rest.reduce((s, r) => s + r.monthlyCups, 0);
        const restRev = rest.reduce((s, r) => s + r.monthlyRevenueBrl, 0);
        const restProfit = rest.reduce((s, r) => s + r.monthlyProfitBrl, 0);
        const restVolShare = rest.reduce((s, r) => s + r.volumeSharePct, 0);
        const restProfitShare = rest.reduce((s, r) => s + r.profitSharePct, 0);
        const avgNetPerCup = restCups > 0 ? restProfit / restCups : 0;
        const avgMargin = restRev > 0 ? (restProfit / restRev) * 100 : 0;

        slices.push({
          id: '__rest_volume__',
          name: localize(
            `Demais Chás do Volume (${rest.length})`,
            `Other Menu Teas (${rest.length})`,
            `Otros Tés del Volumen (${rest.length})`
          ),
          shortLabel: localize(`Demais (${rest.length})`, `Others (${rest.length})`),
          category: localize('Giro Complementar', 'Supporting Volume', 'Giro Complementario'),
          color: REST_VOLUME_COLOR,
          isTopProfit: false,
          value: metricMode === 'profit' ? restProfit : restCups,
          monthlyCups: restCups,
          monthlyRevenueBrl: restRev,
          monthlyProfitBrl: restProfit,
          netProfitPerCupBrl: avgNetPerCup,
          marginPct: avgMargin,
          volumeSharePct: restVolShare,
          profitSharePct: restProfitShare,
          monthlyTins: Number((restCups / CUPS_PER_TIN).toFixed(1)),
        });
      }

      return slices;
    }

    // By individual blend (Top 5 + Others)
    const head = blendProfiles.slice(0, 5);
    const tail = blendProfiles.slice(5);

    const slices: DonutSliceItem[] = head.map((b, idx) => ({
      id: b.key,
      name: b.name,
      shortLabel: b.name.length > 20 ? `${b.name.slice(0, 18)}…` : b.name,
      category: b.category,
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
      isTopProfit: idx < TOP_PROFITABLE_SLICE_COUNT,
      value: metricMode === 'profit' ? b.monthlyProfitBrl : b.monthlyCups,
      monthlyCups: b.monthlyCups,
      monthlyRevenueBrl: b.monthlyRevenueBrl,
      monthlyProfitBrl: b.monthlyProfitBrl,
      netProfitPerCupBrl: b.netProfitPerCupBrl,
      marginPct: b.marginPct,
      volumeSharePct: b.volumeSharePct,
      profitSharePct: b.profitSharePct,
      monthlyTins: b.monthlyTins,
    }));

    if (tail.length > 0) {
      const tailCups = tail.reduce((s, r) => s + r.monthlyCups, 0);
      const tailRev = tail.reduce((s, r) => s + r.monthlyRevenueBrl, 0);
      const tailProfit = tail.reduce((s, r) => s + r.monthlyProfitBrl, 0);
      const tailVolShare = tail.reduce((s, r) => s + r.volumeSharePct, 0);
      const tailProfitShare = tail.reduce((s, r) => s + r.profitSharePct, 0);

      slices.push({
        id: '__tail_blends__',
        name: localize(`Outros Blends (${tail.length})`, `Other Blends (${tail.length})`),
        shortLabel: localize(`Outros (${tail.length})`, `Others (${tail.length})`),
        category: localize('Portfólio Complementar', 'Complementary Line'),
        color: REST_VOLUME_COLOR,
        isTopProfit: false,
        value: metricMode === 'profit' ? tailProfit : tailCups,
        monthlyCups: tailCups,
        monthlyRevenueBrl: tailRev,
        monthlyProfitBrl: tailProfit,
        netProfitPerCupBrl: tailCups > 0 ? tailProfit / tailCups : 0,
        marginPct: tailRev > 0 ? (tailProfit / tailRev) * 100 : 0,
        volumeSharePct: tailVolShare,
        profitSharePct: tailProfitShare,
        monthlyTins: Number((tailCups / CUPS_PER_TIN).toFixed(1)),
      });
    }

    return slices;
  }, [blendProfiles, groupingMode, metricMode, localize]);

  const highlightedSlice =
    activeSliceIndex !== null && donutSlices[activeSliceIndex]
      ? donutSlices[activeSliceIndex]
      : null;

  const handleExportCsv = useCallback(() => {
    try {
      const headers = [
        'Ranking Lucratividade',
        'Blend / Chá',
        'Categoria',
        'Destaque Top 3 Lucro',
        'Volume Mensal (Xícaras)',
        'Latas / Mês (250g)',
        'Participação Volume Total (%)',
        'Ticket Sugerido (R$)',
        'Lucro Unitário Líquido (R$)',
        'Lucro Mensal Estimado (R$)',
        'Participação Lucro Total (%)',
      ];
      const rows = blendProfiles.map((b, idx) => [
        csvSafeCell(idx + 1),
        csvSafeCell(b.name),
        csvSafeCell(b.category),
        csvSafeCell(idx < TOP_PROFITABLE_SLICE_COUNT ? 'Sim' : 'Não'),
        csvSafeCell(b.monthlyCups),
        csvSafeCell(b.monthlyTins.toFixed(1).replace('.', ',')),
        csvSafeCell(b.volumeSharePct.toFixed(1).replace('.', ',')),
        csvSafeCell(b.suggestedPriceBrl.toFixed(2).replace('.', ',')),
        csvSafeCell(b.netProfitPerCupBrl.toFixed(2).replace('.', ',')),
        csvSafeCell(b.monthlyProfitBrl),
        csvSafeCell(b.profitSharePct.toFixed(1).replace('.', ',')),
      ]);

      const csvContent = '\uFEFF' + [headers.map(csvSafeCell), ...rows].map((r) => r.join(';')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `talcha-proporcao-chas-lucrativos-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onStatusFeedback?.(
        'success',
        localize(
          'Planilha de proporção entre lucro e volume mensal exportada em CSV.',
          'Profit vs monthly sales volume proportion exported as CSV.'
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Não foi possível exportar o CSV.', 'Could not export CSV.')
      );
    }
  }, [blendProfiles, localize, onStatusFeedback]);

  const venueLabel =
    selectedVenueFilter !== 'todos'
      ? selectedVenueFilter
      : establishmentName || localize('Seu Estabelecimento', 'Your Venue', 'Tu Establecimiento');

  const handleExportPdf = useCallback(async () => {
    if (exportingPdf || blendProfiles.length === 0) return;
    setExportingPdf(true);
    try {
      const { reportCode } = await downloadRelatorioFinanceiroEstabelecimentoPdf({
        establishmentName: venueLabel,
        language,
        cartasCount: effectiveCartas.length,
        totalBlends: blendProfiles.length,
        ticketPriceBrl: ticketBaseBrl,
        cupsPerDay: Math.max(15, Math.round(totals.totalMonthlyCups / 30)),
        operatingDaysPerMonth: 30,
        monthlyPotentialRevenue: totals.totalMonthlyRevenueBrl,
        blendProfiles,
        sourceContextLabel: localize(
          'Mix de Rentabilidade & Margem por Blend',
          'Blend Margin & Profitability Mix',
          'Mix de Rentabilidad y Margen por Blend'
        ),
      });

      onStatusFeedback?.(
        'success',
        localize(
          `Relatório completo de margens por blend exportado em PDF (${reportCode}).`,
          `Blend profitability & margin PDF report downloaded (${reportCode}).`,
          `Informe de rentabilidad por blend exportado en PDF (${reportCode}).`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Não foi possível exportar o relatório em PDF.', 'Could not export PDF report.')
      );
    } finally {
      setExportingPdf(false);
    }
  }, [
    blendProfiles,
    effectiveCartas.length,
    exportingPdf,
    language,
    localize,
    onStatusFeedback,
    ticketBaseBrl,
    totals,
    venueLabel,
  ]);

  const isLoading = loadingParent || (loadingCloud && !hasLoadedCloud && blendProfiles.length === 0);

  if (isLoading) {
    return (
      <section
        aria-busy="true"
        className={`rounded-2xl border border-[#EBE4D8] dark:border-[#2C3E32] bg-white dark:bg-[#1E2B22] p-6 sm:p-7 mb-8 ${className}`}
      >
        <div className="animate-pulse space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="h-3 w-44 rounded bg-[#EBE4D8] dark:bg-[#2C3E32]" />
              <div className="h-6 w-80 rounded bg-[#EBE4D8] dark:bg-[#2C3E32]" />
            </div>
            <div className="h-9 w-56 rounded-lg bg-[#EBE4D8] dark:bg-[#2C3E32]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="h-20 rounded-xl bg-[#FAF7F2] dark:bg-[#17221B]" />
            <div className="h-20 rounded-xl bg-[#FAF7F2] dark:bg-[#17221B]" />
            <div className="h-20 rounded-xl bg-[#FAF7F2] dark:bg-[#17221B]" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 h-[290px] rounded-xl bg-[#FAF7F2] dark:bg-[#17221B]" />
            <div className="lg:col-span-7 h-[290px] rounded-xl bg-[#FAF7F2] dark:bg-[#17221B]" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="talcha-donut-lucro-volume-heading"
      className={`rounded-2xl border border-[#EBE4D8] dark:border-[#2C3E32] bg-white dark:bg-[#1E2B22] p-5 sm:p-7 mb-8 transition-colors ${className}`}
    >
      {/* ── Header & Controls ── */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 pb-5 border-b border-[#F2ECE2] dark:border-[#28382D]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8B2635] dark:text-[#E5989B]">
            <PieChartIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {localize(
                'Mix de Rentabilidade vs. Volume Mensal',
                'Profitability Mix vs. Monthly Volume',
                'Mix de Rentabilidad vs. Volumen Mensal'
              )}
            </span>
            <span className="text-[#B8AEA1] dark:text-[#4F6356]">•</span>
            <span className="text-[#6B6158] dark:text-[#A9B5AC] font-medium normal-case tracking-normal">
              {dataOrigin === 'pedidos_e_carta'
                ? localize('Base: pedidos de reposição + carta ativa', 'Source: replenishment orders + active menu')
                : dataOrigin === 'carta_curada'
                  ? localize('Base: blends da carta salva', 'Source: saved tea menu blends')
                  : localize('Referência média de operação B2B', 'B2B hospitality baseline')}
            </span>
          </div>

          <h3
            id="talcha-donut-lucro-volume-heading"
            className="text-xl sm:text-2xl font-serif font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight"
          >
            {localize(
              'Chás Mais Lucrativos vs. Volume Total de Vendas',
              'Most Profitable Teas vs. Total Monthly Sales Volume',
              'Tés Más Rentables vs. Volumen Total de Ventas'
            )}
          </h3>

          <p className="text-xs sm:text-sm text-[#6B6158] dark:text-[#B8B0A4]">
            {localize(
              `Veja quanto os 3 blends de maior margem geram do lucro frente ao giro mensal completo em ${venueLabel}.`,
              `Track how your top 3 margin teas contribute to monthly profit versus overall cup volume at ${venueLabel}.`
            )}
          </p>
        </div>

        {/* Action & Interactive Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {availableVenues.length > 1 && (
            <select
              aria-label={localize('Filtrar por estabelecimento', 'Filter by venue')}
              value={selectedVenueFilter}
              onChange={(e) => {
                setSelectedVenueFilter(e.target.value);
                setActiveSliceIndex(null);
              }}
              className="h-9 px-3 rounded-lg border border-[#E5DDD0] dark:border-[#2F4235] bg-[#FAF7F2] dark:bg-[#17221B] text-xs font-medium text-[#1E1B18] dark:text-[#FAF7F2] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/40"
            >
              <option value="todos">
                {localize('Todos os estabelecimentos', 'All venues')}
              </option>
              {availableVenues.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}

          {/* Metric Toggle */}
          <div
            role="group"
            aria-label={localize('Métrica do gráfico de rosca', 'Donut chart metric')}
            className="inline-flex rounded-lg border border-[#E5DDD0] dark:border-[#2F4235] bg-[#FAF7F2] dark:bg-[#17221B] p-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setMetricMode('profit');
                setActiveSliceIndex(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                metricMode === 'profit'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C534A] dark:text-[#B8B0A4] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
              }`}
            >
              {localize('Lucro (R$)', 'Profit (R$)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMetricMode('volume');
                setActiveSliceIndex(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                metricMode === 'volume'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C534A] dark:text-[#B8B0A4] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
              }`}
            >
              {localize('Volume (Xícaras)', 'Volume (Cups)')}
            </button>
          </div>

          {/* Grouping Mode Toggle */}
          <div
            role="group"
            aria-label={localize('Agrupamento de fatias', 'Slice grouping')}
            className="inline-flex rounded-lg border border-[#E5DDD0] dark:border-[#2F4235] bg-[#FAF7F2] dark:bg-[#17221B] p-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setGroupingMode('top_vs_rest');
                setActiveSliceIndex(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                groupingMode === 'top_vs_rest'
                  ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#17221B]'
                  : 'text-[#5C534A] dark:text-[#B8B0A4] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
              }`}
            >
              {localize('Top 3 vs. Demais', 'Top 3 vs. Rest')}
            </button>
            <button
              type="button"
              onClick={() => {
                setGroupingMode('by_blend');
                setActiveSliceIndex(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                groupingMode === 'by_blend'
                  ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#17221B]'
                  : 'text-[#5C534A] dark:text-[#B8B0A4] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
              }`}
            >
              {localize('Por Blend', 'By Blend')}
            </button>
          </div>

          {uid && (
            <button
              type="button"
              onClick={() => void fetchReplenishments()}
              disabled={loadingCloud}
              title={localize('Sincronizar pedidos do estabelecimento', 'Sync venue orders')}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E5DDD0] dark:border-[#2F4235] bg-[#FAF7F2] dark:bg-[#17221B] text-[#5C534A] dark:text-[#B8B0A4] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E5DDD0] dark:border-[#2F4235] bg-[#FAF7F2] dark:bg-[#17221B] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] hover:border-[#8B2635]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E5989B]" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf || blendProfiles.length === 0}
            aria-label={localize(
              'Exportar relatório completo de rentabilidade por blend em PDF',
              'Export full blend profitability & margin report in PDF'
            )}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-[#C68A36]" />
            <span>{exportingPdf ? localize('PDF...', 'PDF...') : localize('PDF', 'PDF')}</span>
          </button>
        </div>
      </div>

      {/* ── Primary KPI Strip ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-5">
        <div className="rounded-xl border border-[#EBE4D8] dark:border-[#2C3E32] bg-[#FAF7F2] dark:bg-[#17221B] px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B6158] dark:text-[#A9B5AC]">
            {localize('Volume Total Mensal', 'Total Monthly Volume')}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
              {totals.totalMonthlyCups.toLocaleString('pt-BR')} {localize('xíc.', 'cups')}
            </span>
            <span className="text-xs font-medium text-[#6B6158] dark:text-[#A9B5AC] tabular-nums">
              ~{totals.totalMonthlyTins.toFixed(1).replace('.', ',')} {localize('latas/mês', 'tins/mo')}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#EBE4D8] dark:border-[#2C3E32] bg-[#FAF7F2] dark:bg-[#17221B] px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B6158] dark:text-[#A9B5AC]">
            {localize('Peso dos 3 Chás Mais Lucrativos', 'Top 3 Profitable Share')}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl sm:text-2xl font-bold text-[#8B2635] dark:text-[#E5989B] tabular-nums">
              {formatPct(totals.topProfitSharePct)}
            </span>
            <span className="text-xs font-medium text-[#6B6158] dark:text-[#A9B5AC] tabular-nums">
              {formatPct(totals.topVolumeSharePct)} {localize('do volume', 'of volume')}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#EBE4D8] dark:border-[#2C3E32] bg-[#FAF7F2] dark:bg-[#17221B] px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B6158] dark:text-[#A9B5AC]">
            {localize('Lucro Líquido Mensal Estimado', 'Estimated Monthly Net Profit')}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl sm:text-2xl font-bold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
              {formatBrl(totals.totalMonthlyProfitBrl)}
            </span>
            <span className="text-xs font-medium text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
              {formatPct(totals.avgMarginPct)} {localize('margem', 'margin')}
            </span>
          </div>
        </div>
      </div>

      {/* ── Main Content: Donut Chart + Breakdown Table ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Recharts Donut Chart + Center KPI Overlay */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-full h-[300px] min-h-[300px]">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={donutSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={78}
                  outerRadius={116}
                  paddingAngle={2.5}
                  strokeWidth={2}
                  stroke="rgba(255,255,255,0.85)"
                  onMouseEnter={(_, idx) => setActiveSliceIndex(idx)}
                  onMouseLeave={() => setActiveSliceIndex(null)}
                  onClick={(_, idx) =>
                    setActiveSliceIndex((prev) => (prev === idx ? null : idx))
                  }
                  isAnimationActive={false}
                >
                  {donutSlices.map((entry, idx) => {
                    const isDimmed =
                      activeSliceIndex !== null && activeSliceIndex !== idx;
                    return (
                      <Cell
                        key={entry.id}
                        fill={entry.color}
                        fillOpacity={isDimmed ? 0.35 : 1}
                        className="cursor-pointer transition-opacity duration-150 outline-none"
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload[0]) return null;
                    const item = payload[0].payload as DonutSliceItem;
                    return (
                      <div className="rounded-xl border border-[#EBE4D8] dark:border-[#2C3E32] bg-white dark:bg-[#17221B] px-3.5 py-2.5 shadow-md text-xs text-[#1E1B18] dark:text-[#FAF7F2] max-w-[230px]">
                        <div className="flex items-center gap-2 font-semibold mb-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate">{item.name}</span>
                        </div>
                        <div className="space-y-1 text-[11px] tabular-nums">
                          <div className="flex justify-between gap-4">
                            <span className="text-[#6B6158] dark:text-[#A9B5AC]">
                              {localize('Lucro mensal:', 'Monthly profit:')}
                            </span>
                            <span className="font-semibold text-[#2E6B34] dark:text-[#7FE08A]">
                              {formatBrl(item.monthlyProfitBrl)} ({formatPct(item.profitSharePct)})
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#6B6158] dark:text-[#A9B5AC]">
                              {localize('Volume mensal:', 'Monthly volume:')}
                            </span>
                            <span className="font-semibold">
                              {item.monthlyCups.toLocaleString('pt-BR')} {localize('xíc.', 'cups')} ({formatPct(item.volumeSharePct)})
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#6B6158] dark:text-[#A9B5AC]">
                              {localize('Margem / xícara:', 'Net / cup:')}
                            </span>
                            <span className="font-medium">
                              {formatBrlDecimal(item.netProfitPerCupBrl)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Donut Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              {highlightedSlice ? (
                <>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B6158] dark:text-[#A9B5AC] max-w-[125px] truncate">
                    {highlightedSlice.shortLabel}
                  </span>
                  <span className="text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums mt-0.5">
                    {formatPct(
                      metricMode === 'profit'
                        ? highlightedSlice.profitSharePct
                        : highlightedSlice.volumeSharePct
                    )}
                  </span>
                  <span className="text-[11px] font-medium text-[#8B2635] dark:text-[#E5989B] tabular-nums">
                    {metricMode === 'profit'
                      ? `${formatBrl(highlightedSlice.monthlyProfitBrl)}/mês`
                      : `${highlightedSlice.monthlyCups.toLocaleString('pt-BR')} ${localize('xíc./mês', 'cups/mo')}`}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B6158] dark:text-[#A9B5AC]">
                    {metricMode === 'profit'
                      ? localize('Top 3 no Lucro', 'Top 3 Profit')
                      : localize('Top 3 no Volume', 'Top 3 Volume')}
                  </span>
                  <span className="text-2xl font-bold text-[#8B2635] dark:text-[#E5989B] tabular-nums mt-0.5">
                    {formatPct(
                      metricMode === 'profit'
                        ? totals.topProfitSharePct
                        : totals.topVolumeSharePct
                    )}
                  </span>
                  <span className="text-[11px] font-medium text-[#6B6158] dark:text-[#A9B5AC] tabular-nums">
                    {metricMode === 'profit'
                      ? `${formatBrl(totals.topProfitBrl)} / ${formatBrl(totals.totalMonthlyProfitBrl)}`
                      : `${totals.topCups.toLocaleString('pt-BR')} / ${totals.totalMonthlyCups.toLocaleString('pt-BR')} ${localize('xíc.', 'cups')}`}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Interactive Pace & Ticket Tuning Row */}
          <div className="w-full mt-2 pt-3 border-t border-[#F2ECE2] dark:border-[#28382D] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[#6B6158] dark:text-[#A9B5AC]">
                {localize('Giro:', 'Pace:')}
              </span>
              {(['conservador', 'padrao', 'alto_giro'] as const).map((pace) => (
                <button
                  key={pace}
                  type="button"
                  onClick={() => setPaceMode(pace)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    paceMode === pace
                      ? 'bg-[#EBE4D8] dark:bg-[#2C3E32] text-[#1E1B18] dark:text-[#FAF7F2]'
                      : 'text-[#6B6158] dark:text-[#A9B5AC] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
                  }`}
                >
                  {pace === 'conservador'
                    ? localize('Baixo', 'Low')
                    : pace === 'padrao'
                      ? localize('Padrão', 'Base')
                      : localize('Alto', 'High')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#6B6158] dark:text-[#A9B5AC]">
                {localize('Ticket base:', 'Base price:')}
              </span>
              {[14, 16, 18, 22].map((price) => (
                <button
                  key={price}
                  type="button"
                  onClick={() => setTicketBaseBrl(price)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums transition-colors ${
                    ticketBaseBrl === price
                      ? 'bg-[#8B2635] text-white'
                      : 'text-[#6B6158] dark:text-[#A9B5AC] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
                  }`}
                >
                  R$ {price}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Interactive Ranking & Share Table */}
        <div className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EBE4D8] dark:border-[#2C3E32] text-[11px] font-semibold uppercase tracking-wider text-[#6B6158] dark:text-[#A9B5AC]">
                <th className="py-2.5 pr-3">
                  {localize('Fatia / Blend', 'Slice / Blend')}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {localize('Volume/mês', 'Vol/mo')}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {localize('% Vol.', '% Vol.')}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {localize('Lucro/mês', 'Profit/mo')}
                </th>
                <th className="py-2.5 pl-2.5 text-right">
                  {localize('% Lucro', '% Profit')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE2] dark:divide-[#26362B] text-xs sm:text-sm">
              {donutSlices.map((slice, idx) => {
                const isActive = activeSliceIndex === idx;
                return (
                  <tr
                    key={slice.id}
                    onMouseEnter={() => setActiveSliceIndex(idx)}
                    onMouseLeave={() => setActiveSliceIndex(null)}
                    onClick={() =>
                      setActiveSliceIndex((prev) => (prev === idx ? null : idx))
                    }
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#FAF7F2] dark:bg-[#17221B]'
                        : 'hover:bg-[#FAF7F2]/70 dark:hover:bg-[#17221B]/60'
                    }`}
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-[3px] shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#1E1B18] dark:text-[#FAF7F2] truncate max-w-[210px] sm:max-w-[260px]">
                            {slice.name}
                          </div>
                          <div className="text-[11px] text-[#6B6158] dark:text-[#A9B5AC] flex items-center gap-2 tabular-nums">
                            <span>{slice.category}</span>
                            <span>•</span>
                            <span>
                              {formatBrlDecimal(slice.netProfitPerCupBrl)}/{localize('xíc.', 'cup')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2.5 text-right font-medium text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums whitespace-nowrap">
                      {slice.monthlyCups.toLocaleString('pt-BR')} {localize('xíc.', 'cups')}
                    </td>
                    <td className="py-3 px-2.5 text-right text-[#6B6158] dark:text-[#A9B5AC] tabular-nums whitespace-nowrap">
                      {formatPct(slice.volumeSharePct)}
                    </td>
                    <td className="py-3 px-2.5 text-right font-semibold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums whitespace-nowrap">
                      {formatBrl(slice.monthlyProfitBrl)}
                    </td>
                    <td className="py-3 pl-2.5 text-right font-bold text-[#8B2635] dark:text-[#E5989B] tabular-nums whitespace-nowrap">
                      {formatPct(slice.profitSharePct)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#EBE4D8] dark:border-[#2C3E32] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] bg-[#FAF7F2]/60 dark:bg-[#17221B]/50">
                <td className="py-2.5 pr-3">
                  {localize('Total Mensal do Estabelecimento', 'Venue Monthly Total')}
                </td>
                <td className="py-2.5 px-2.5 text-right tabular-nums">
                  {totals.totalMonthlyCups.toLocaleString('pt-BR')} {localize('xíc.', 'cups')}
                </td>
                <td className="py-2.5 px-2.5 text-right tabular-nums">100,0%</td>
                <td className="py-2.5 px-2.5 text-right text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
                  {formatBrl(totals.totalMonthlyProfitBrl)}
                </td>
                <td className="py-2.5 pl-2.5 text-right text-[#8B2635] dark:text-[#E5989B] tabular-nums">
                  100,0%
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Footer CTA Insight */}
          <div className="mt-4 pt-3 border-t border-[#F2ECE2] dark:border-[#28382D] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#6B6158] dark:text-[#B8B0A4]">
              {localize(
                `Os 3 blends líderes concentram ${formatPct(totals.topProfitSharePct)} do lucro líquido com ${formatPct(totals.topVolumeSharePct)} das xícaras servidas.`,
                `Your top 3 teas deliver ${formatPct(totals.topProfitSharePct)} of net profit from ${formatPct(totals.topVolumeSharePct)} of cups served.`
              )}
            </span>
            <div className="flex items-center gap-3">
              {onOpenCarta && (
                <button
                  type="button"
                  onClick={onOpenCarta}
                  className="inline-flex items-center gap-1 font-semibold text-[#8B2635] dark:text-[#E5989B] hover:underline"
                >
                  <span>{localize('Otimizar Carta de Chás', 'Optimize Tea Menu')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {onOpenLeadModal && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenLeadModal(
                      'proposta',
                      `Mix Lucrativo (${blendProfiles
                        .slice(0, 3)
                        .map((b) => b.name)
                        .join(', ')})`
                    )
                  }
                  className="inline-flex items-center gap-1 font-semibold text-[#2E6B34] dark:text-[#7FE08A] hover:underline"
                >
                  <span>{localize('Solicitar Reposição Mix Líder', 'Order Top Mix')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
