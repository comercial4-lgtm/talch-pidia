/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef, Component } from 'react';
import {
  FileText,
  Briefcase,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  Download,
  ExternalLink,
  PencilLine,
  ShieldCheck,
  LogOut,
  Building2,
  MapPin,
  Layers,
  AlertCircle,
  ArrowUpRight,
  Check,
  X,
  Coffee,
  MessageCircle,
  Calendar,
  Eye,
  ChevronDown,
  ChevronUp,
  Copy,
  CloudUpload,
  Thermometer,
  Hourglass,
  BadgeCheck,
  ArrowRight,
  TrendingUp,
  Award,
  Share2,
  QrCode,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import CartaPdfPreviewModal from './CartaPdfPreviewModal';
import GlobalDashboardSearchBar from './components/GlobalDashboardSearchBar';
import type { ApprovedProposalSummary } from './components/ConversaoPedidoModal';
import LowStockAlertBanner from './components/LowStockAlertBanner';
import AutoRestockScheduleCard from './components/AutoRestockScheduleCard';
import QrTableMenuModal from './components/QrTableMenuModal';
import { dispatchSupplierWebhookEvent, fetchSupplierWebhooks } from './services/supplierWebhooksService';
import {
  fetchAutomationStatus,
  scheduleAutomationRulesAutoSync,
} from './services/automationSchedulerService';

function makeDashLazyComp<P = any>(
  slug: string,
  globalName: string,
  exportKey: string,
  minHeight = 200,
  deps?: Array<[string, string]>
): React.FC<P> {
  return function DashLazyHost(props: P) {
    const [Comp, setComp] = useState<React.FC<P> | null>(() => {
      const m = (globalThis as any)[globalName];
      return m && m[exportKey] ? m[exportKey] : null;
    });
    useEffect(() => {
      if (Comp) return;
      let active = true;
      const loader = (globalThis as any).__TALCHA_LOAD_CHUNK__;
      if (typeof loader !== 'function') return;
      loader(slug, globalName, deps)
        .then((m: any) => {
          if (!active) return;
          const resolved = m && m[exportKey] ? m[exportKey] : null;
          if (resolved) setComp(() => resolved);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [Comp]);
    if (Comp) return <Comp {...(props as any)} />;
    return (
      <div
        className="w-full rounded-2xl bg-[#F4EFE7]/60 dark:bg-[#1E1A16]/60 animate-pulse border border-[#E5DACB]/60 dark:border-[#332D26]/60"
        style={{ minHeight: `${minHeight}px` }}
      />
    );
  };
}

const DASH_DEP_RECHARTS: [string, string] = ['vendor-recharts', '__TALCHA_VENDOR_RECHARTS__'];
const DASH_DEP_FIREBASE: [string, string] = ['vendor-firebase', '__TALCHA_VENDOR_FIREBASE__'];

const GraficoEconomiaAnualDashboard = makeDashLazyComp<any>(
  'dashboard-analytics',
  '__TalchaDashboardAnalyticsMod',
  'GraficoEconomiaAnualDashboard',
  260,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const TendenciaVendasEstabelecimentosChart = makeDashLazyComp<any>(
  'dashboard-analytics',
  '__TalchaDashboardAnalyticsMod',
  'TendenciaVendasEstabelecimentosChart',
  260,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const ProjecaoLucroCustoOperacionalChart = makeDashLazyComp<any>(
  'dashboard-analytics',
  '__TalchaDashboardAnalyticsMod',
  'ProjecaoLucroCustoOperacionalChart',
  260,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const ProporcaoChasLucrativosChart = makeDashLazyComp<any>(
  'dashboard-analytics',
  '__TalchaDashboardAnalyticsMod',
  'ProporcaoChasLucrativosChart',
  260,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const FcmPushAlertsCard = makeDashLazyComp<any>(
  'dashboard-calendar',
  '__TalchaDashboardCalendarMod',
  'FcmPushAlertsCard',
  140,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const BlendPushConfigSection = makeDashLazyComp<any>(
  'dashboard-calendar',
  '__TalchaDashboardCalendarMod',
  'BlendPushConfigSection',
  200,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const SeasonalPushSchedulerCard = makeDashLazyComp<any>(
  'dashboard-calendar',
  '__TalchaDashboardCalendarMod',
  'SeasonalPushSchedulerCard',
  180,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const CalendarioSazonalBlendsDashboard = makeDashLazyComp<any>(
  'dashboard-calendar',
  '__TalchaDashboardCalendarMod',
  'CalendarioSazonalBlendsDashboard',
  220,
  [DASH_DEP_RECHARTS, DASH_DEP_FIREBASE]
);
const HistoricoPedidosDashboard = makeDashLazyComp<any>(
  'dashboard-orders',
  '__TalchaDashboardOrdersMod',
  'HistoricoPedidosDashboard',
  220,
  [DASH_DEP_FIREBASE]
);
const SupplierWebhooksCard = makeDashLazyComp<any>(
  'dashboard-webhooks',
  '__TalchaDashboardWebhooksMod',
  'SupplierWebhooksCard',
  200,
  [DASH_DEP_FIREBASE]
);
const SeasonalRestockWebhookPanel = makeDashLazyComp<any>(
  'dashboard-webhooks',
  '__TalchaDashboardWebhooksMod',
  'SeasonalRestockWebhookPanel',
  220,
  [DASH_DEP_FIREBASE]
);
const WebhookRestockDiagnosticsPanel = makeDashLazyComp<any>(
  'dashboard-webhooks',
  '__TalchaDashboardWebhooksMod',
  'WebhookRestockDiagnosticsPanel',
  200,
  [DASH_DEP_FIREBASE]
);
const WebhookPayloadSimulatorPanel = makeDashLazyComp<any>(
  'dashboard-webhooks',
  '__TalchaDashboardWebhooksMod',
  'WebhookPayloadSimulatorPanel',
  220,
  [DASH_DEP_FIREBASE]
);
const AutomationSchedulerPanel = makeDashLazyComp<any>(
  'dashboard-webhooks',
  '__TalchaDashboardWebhooksMod',
  'AutomationSchedulerPanel',
  220,
  [DASH_DEP_FIREBASE]
);
const ConversaoPedidoModal = makeDashLazyComp<any>(
  'dashboard-conversion',
  '__TalchaDashboardConversionMod',
  'ConversaoPedidoModal',
  0,
  [DASH_DEP_FIREBASE]
);
import { downloadCertificadoExcelenciaPdf } from './utils/certificadoExcelenciaPdf';
import { downloadRelatorioFinanceiroEstabelecimentoPdf } from './utils/relatorioFinanceiroPdf';
import {
  copyShareUrlToClipboard,
  publishSharedCarta,
} from './utils/sharedCartaService';
import CatalogoBlendsDashboardSection, {
  FALLBACK_CATALOG_BLENDS,
  filterCatalogBlends,
  type CatalogBlendItem,
} from './components/CatalogoBlendsDashboardSection';
import { ensureFcmForegroundListener } from './services/talchaFcm';
import {
  DashboardEstabelecimento as CartasChaFirestoreSection,
  buildMonthlyRevenueTrend,
  TALCHA_GROSS_MARGIN_RATE,
  type HydratedCartaChaPayload,
  type MonthlyRevenueTrendPoint,
} from './components/DashboardEstabelecimento';

export interface SavedCartaItem {
  id: string;
  uid?: string;
  ownerId?: string;
  name: string;
  establishmentName?: string;
  businessType: string;
  audienceProfile?: string;
  operatingHours?: string;
  menuHighlights?: string;
  serviceFormat?: string;
  cartaTitle?: string;
  itemCount: number;
  customBlendIds?: string[];
  blends?: string[];
  statusProposta?: 'pendente' | 'em_analise' | 'aprovada';
  removedBlendIds?: string[];
  replacedBlendMap?: Record<string, string>;
  dicasHarmonizacao?: Record<string, string>;
  savedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  source?: 'cloud' | 'local';
  _editInCurator?: boolean;
  _loadedFromFirestore?: boolean;
}

export type LeadStatus = 'novo' | 'em_atendimento' | 'concluido';
export type LeadInterestType = 'proposta' | 'experimentar' | 'carta' | 'especialista' | 'evento';

export interface CommercialProposalItem {
  id: string;
  uid?: string;
  ownerId?: string;
  name: string;
  company: string;
  role?: string;
  whatsapp?: string;
  email: string;
  city?: string;
  estimatedQuantity?: string;
  interestType: LeadInterestType;
  recommendedTeaName?: string;
  notes?: string;
  contactPreference?: 'whatsapp' | 'email';
  status: LeadStatus;
  createdAt: string;
  updatedAt?: string;
  source?: 'cloud' | 'local';
}

export interface DashboardEstabelecimentoProps {
  onOpenCarta?: (carta?: SavedCartaItem) => void;
  onOpenLeadModal?: (interestType?: LeadInterestType, recommendedTeaName?: string) => void;
  onOpenFullDashboard?: () => void;
  onOpenCatalog?: (query?: string, lineTab?: 'core' | 'rtd' | 'longevidade') => void;
  variant?: 'full' | 'compact';
}

interface BridgeShape {
  useAuth: () => any;
  useLang: () => {
    language: 'pt' | 'en' | 'es';
    localize: (pt: string, en?: string, es?: string) => string;
  };
  useTheme: () => { isDark: boolean };
  firebase: {
    config: {
      projectId: string;
      firestoreDatabaseId?: string;
    };
    db: any;
    auth: any;
    doc: (...args: any[]) => any;
    getDoc?: (ref: any) => Promise<any>;
    setDoc: (ref: any, data: any) => Promise<void>;
    updateDoc: (ref: any, data: any) => Promise<void>;
    deleteDoc: (ref: any) => Promise<void>;
    serverTimestamp: () => any;
    testConnection: () => Promise<void>;
    handleFirestoreError: (err: unknown, op: string, path: string) => never;
    OperationType: {
      CREATE: string;
      UPDATE: string;
      DELETE: string;
      LIST: string;
      GET: string;
      WRITE: string;
    };
  };
  catalog: {
    products: any[];
    getTemplateForBusiness: (businessType: string, lang: string) => any;
    localizeProduct: (product: any, lang: string) => any;
    localizeCategory: (category: string, lang: string) => string;
  };
  storage: {
    getCartas: () => SavedCartaItem[];
    deleteCarta: (id: string) => SavedCartaItem[];
    getLeads: () => any[];
    getLeadsStorageKey: () => string;
    sanitizeId: (val: string) => string;
    sanitizeText: (val: string | undefined, max: number, fallback?: string) => string;
    commercialContact: {
      cleanPhone: string;
      phone: string;
      email: string;
    };
  };
  pdf: {
    downloadCartaPdf: (payload: any) => Promise<void>;
  };
}

function getBridge(): BridgeShape | null {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Firestore REST Value Parser (preserves Firestore Security Rules via ID Token)
// ─────────────────────────────────────────────────────────────────────────────
function decodeFirestoreValue(v: any): any {
  if (!v || typeof v !== 'object') return undefined;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return String(v.stringValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const vals = v.arrayValue?.values;
    return Array.isArray(vals) ? vals.map(decodeFirestoreValue) : [];
  }
  if ('mapValue' in v) {
    const fields = v.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(fv);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDocument(docObj: any): Record<string, any> | null {
  if (!docObj || !docObj.fields) return null;
  const parsed: Record<string, any> = {};
  for (const [key, val] of Object.entries(docObj.fields)) {
    parsed[key] = decodeFirestoreValue(val);
  }
  if (!parsed.id && typeof docObj.name === 'string') {
    const segs = docObj.name.split('/');
    parsed.id = segs[segs.length - 1];
  }
  return parsed;
}

async function runFirestoreQuery(opts: {
  projectId: string;
  databaseId: string;
  idToken: string;
  parentSubpath?: string;
  structuredQuery: Record<string, any>;
}): Promise<Record<string, any>[]> {
  const dbId = opts.databaseId || '(default)';
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    opts.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
  const url = opts.parentSubpath
    ? `${base}/${opts.parentSubpath}:runQuery`
    : `${base}:runQuery`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.idToken}`,
    },
    body: JSON.stringify({ structuredQuery: opts.structuredQuery }),
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => null);
    const errMsg =
      (Array.isArray(errPayload) ? errPayload[0]?.error?.message : errPayload?.error?.message) ||
      `Firestore HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => decodeFirestoreDocument(r?.document))
    .filter((d): d is Record<string, any> => Boolean(d));
}

// ─────────────────────────────────────────────────────────────────────────────
// Error Boundary (per firebase-integration-rpc guidelines)
// ─────────────────────────────────────────────────────────────────────────────
interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class DashboardErrorBoundary extends Component<
  { children: React.ReactNode; onReset?: () => void },
  ErrorBoundaryState
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Erro inesperado no painel.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-[#8B2635]/30 bg-white dark:bg-[#1A1613] p-6 text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#8B2635]/10 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h3 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
            Não foi possível carregar o Dashboard do Estabelecimento
          </h3>
          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] max-w-md mx-auto">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset?.();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8B2635] text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tentar Novamente</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Formatting, Proposal Matching & Commercial Status Mapping Helpers
// ─────────────────────────────────────────────────────────────────────────────
function formatDateShort(iso: string | undefined, lang: 'pt' | 'en' | 'es'): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return dt.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(iso: string | undefined, lang: 'pt' | 'en' | 'es'): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return dt.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizeStr(v?: string): string {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getInterestLabel(
  interest: LeadInterestType | string,
  localize: (pt: string, en?: string, es?: string) => string
): string {
  switch (interest) {
    case 'proposta':
      return localize('Proposta Comercial B2B', 'B2B Commercial Proposal', 'Propuesta Comercial B2B');
    case 'experimentar':
      return localize('Degustação & Amostras', 'Tasting & Samples', 'Degustación y Muestras');
    case 'carta':
      return localize('Curadoria de Carta', 'Tea Menu Curation', 'Curaduría de Carta');
    case 'especialista':
      return localize('Consultoria Sommelier', 'Sommelier Consulting', 'Consultoría Sommelier');
    case 'evento':
      return localize('Evento Corporativo', 'Corporate Event', 'Evento Corporativo');
    default:
      return localize('Atendimento B2B', 'B2B Service', 'Atención B2B');
  }
}

function getStatusMeta(
  status: LeadStatus | string,
  localize: (pt: string, en?: string, es?: string) => string
) {
  switch (status) {
    case 'concluido':
      return {
        label: localize('Aprovada', 'Approved', 'Aprobada'),
        step: 3,
        desc: localize(
          'Proposta comercial aprovada com tabela atacado e implantação liberada.',
          'Commercial proposal approved with wholesale pricing and rollout ready.',
          'Propuesta comercial aprobada con condiciones mayoristas liberadas.'
        ),
        badgeClass:
          'bg-[#2E6B34]/12 text-[#235428] dark:bg-[#2E6B34]/25 dark:text-[#7FE08A] border border-[#2E6B34]/25',
      };
    case 'em_atendimento':
      return {
        label: localize('Em Análise', 'Under Review', 'En Análisis'),
        step: 2,
        desc: localize(
          'Consultor Talchá analisando mix de blends, volume mensal e condições logísticas.',
          'Talchá advisor analyzing blend mix, monthly volume and logistics terms.',
          'Consultor Talchá analizando mix de blends, volumen y logística.'
        ),
        badgeClass:
          'bg-[#C68A36]/14 text-[#8F5F14] dark:bg-[#C68A36]/20 dark:text-[#F2C374] border border-[#C68A36]/30',
      };
    case 'novo':
    default:
      return {
        label: localize('Pendente', 'Pending', 'Pendiente'),
        step: 1,
        desc: localize(
          'Solicitação recebida na fila comercial B2B aguardando avaliação.',
          'Request received in the B2B commercial queue awaiting evaluation.',
          'Solicitud recibida en la fila comercial B2B esperando evaluación.'
        ),
        badgeClass:
          'bg-[#8B2635]/10 text-[#8B2635] dark:bg-[#8B2635]/25 dark:text-[#F099A5] border border-[#8B2635]/25',
      };
  }
}

function findMatchingProposalForCarta(
  carta: SavedCartaItem,
  proposals: CommercialProposalItem[]
): CommercialProposalItem | null {
  if (!proposals.length) return null;
  const cartaNameNorm = normalizeStr(carta.name);
  const cartaTitleNorm = normalizeStr(carta.cartaTitle);
  const venueNorm = normalizeStr(carta.establishmentName);

  // 1. Direct match by recommendedTeaName or notes referencing the menu name
  const directMatch = proposals.find((p) => {
    const rec = normalizeStr(p.recommendedTeaName);
    const notes = normalizeStr(p.notes);
    if (rec && cartaNameNorm && (rec === cartaNameNorm || rec.includes(cartaNameNorm) || cartaNameNorm.includes(rec))) {
      return true;
    }
    if (rec && cartaTitleNorm && (rec === cartaTitleNorm || rec.includes(cartaTitleNorm))) {
      return true;
    }
    if (notes && cartaNameNorm.length >= 4 && notes.includes(cartaNameNorm)) {
      return true;
    }
    return false;
  });
  if (directMatch) return directMatch;

  // 2. Establishment venue match for carta / proposta inquiries
  if (venueNorm.length >= 3) {
    const venueMatch = proposals.find((p) => {
      const comp = normalizeStr(p.company);
      return (
        comp &&
        (comp === venueNorm || comp.includes(venueNorm) || venueNorm.includes(comp)) &&
        (p.interestType === 'carta' || p.interestType === 'proposta')
      );
    });
    if (venueMatch) return venueMatch;
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component: DashboardEstabelecimento
// ─────────────────────────────────────────────────────────────────────────────
function DashboardEstabelecimentoInner({
  onOpenCarta = () => {},
  onOpenLeadModal = () => {},
  onOpenFullDashboard,
  onOpenCatalog,
  variant = 'full',
}: DashboardEstabelecimentoProps) {
  const bridge = getBridge();
  if (!bridge) return null;

  const { useAuth, useLang, firebase, catalog, storage, pdf } = bridge;
  const {
    user,
    isAuthReady,
    userProfile,
    firebaseUser,
    signOutSession,
    setIsAuthModalOpen,
    authenticatedFetch,
  } = useAuth();
  const { language, localize } = useLang();

  const [activeTab, setActiveTab] = useState<
    'overview' | 'cartas' | 'cartas_cha' | 'propostas' | 'webhooks' | 'pedidos' | 'catalogo' | 'lembretes'
  >(() => {
    const init = (globalThis as any).__TALCHA_DASHBOARD_INIT_STATE__;
    if (variant === 'full' && init?.tab) return init.tab;
    return 'overview';
  });
  const [webhooksCount, setWebhooksCount] = useState<number>(0);
  const [webhooksSubTab, setWebhooksSubTab] = useState<
    'config' | 'automacao' | 'endpoints' | 'diagnostics' | 'simulator'
  >('config');
  const [pedidosSubTab, setPedidosSubTab] = useState<
    'historico' | 'agendas' | 'estoque'
  >('historico');
  const [lembretesSubTab, setLembretesSubTabState] = useState<
    'calendario' | 'agendamento' | 'blends' | 'push'
  >(() => {
    try {
      const saved = localStorage.getItem('talcha_lembretes_subtab_v1');
      if (
        saved === 'calendario' ||
        saved === 'agendamento' ||
        saved === 'blends' ||
        saved === 'push'
      ) {
        return saved;
      }
    } catch {}
    return 'calendario';
  });
  const setLembretesSubTab = useCallback(
    (next: 'calendario' | 'agendamento' | 'blends' | 'push') => {
      setLembretesSubTabState(next);
      try {
        localStorage.setItem('talcha_lembretes_subtab_v1', next);
      } catch {}
    },
    []
  );
  const [showOverviewAnalytics, setShowOverviewAnalytics] = useState<boolean>(() => {
    try {
      return localStorage.getItem('talcha_overview_analytics_open_v1') === '1';
    } catch {
      return false;
    }
  });
  const toggleOverviewAnalytics = useCallback(() => {
    setShowOverviewAnalytics((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('talcha_overview_analytics_open_v1', next ? '1' : '0');
      } catch {}
      return next;
    });
  }, []);
  const [lowStockCount, setLowStockCount] = useState<number>(0);
  const [criticalStockCount, setCriticalStockCount] = useState<number>(0);
  const handleLowStockAlertChange = useCallback((total: number, critical: number) => {
    setLowStockCount(total);
    setCriticalStockCount(critical);
  }, []);
  const [failedDeliveriesCount, setFailedDeliveriesCount] = useState<number>(0);
  const [failedAutomationRun, setFailedAutomationRun] = useState<{
    id: string;
    status: string;
    summary: string;
  } | null>(null);
  const [failureBannerDismissed, setFailureBannerDismissed] = useState<boolean>(false);

  const refreshWebhookAndAutomationHealth = useCallback(async () => {
    const activeUid = firebaseUser?.uid || user?.uid;
    if (!activeUid) {
      setWebhooksCount(0);
      setFailedDeliveriesCount(0);
      setFailedAutomationRun(null);
      return;
    }
    const [whRes, autoRes] = await Promise.all([
      fetchSupplierWebhooks().catch(() => ({ ok: false as const, webhooks: [], deliveries: [] })),
      fetchAutomationStatus().catch(() => ({ ok: false as const, runs: [] })),
    ]);
    if (whRes.ok) {
      setWebhooksCount(whRes.webhooks.length);
      const failed = whRes.deliveries.filter((d) => d.status === 'failed').length;
      setFailedDeliveriesCount(failed);
    }
    if (autoRes.ok && Array.isArray(autoRes.runs)) {
      const latestReal = autoRes.runs.find((r) => !r.dryRun);
      if (latestReal && (latestReal.status === 'failed' || latestReal.status === 'partial')) {
        setFailedAutomationRun({
          id: latestReal.id,
          status: latestReal.status,
          summary: latestReal.summary || '',
        });
      } else {
        setFailedAutomationRun(null);
      }
    }
  }, [firebaseUser?.uid, user?.uid]);

  useEffect(() => {
    void refreshWebhookAndAutomationHealth();
  }, [refreshWebhookAndAutomationHealth]);

  useEffect(() => {
    const activeUid = firebaseUser?.uid || user?.uid;
    const isVerified = Boolean(firebaseUser?.emailVerified);
    const isAdminUser = user?.role === 'admin';
    const onDispatched = () => {
      setFailureBannerDismissed(false);
      void refreshWebhookAndAutomationHealth();
    };
    const onRulesDirty = () => {
      scheduleAutomationRulesAutoSync({
        uid: activeUid,
        emailVerified: isVerified,
        isAdmin: isAdminUser,
      });
    };
    window.addEventListener('talcha_webhook_dispatched', onDispatched);
    window.addEventListener('talcha_automation_rules_dirty', onRulesDirty);
    return () => {
      window.removeEventListener('talcha_webhook_dispatched', onDispatched);
      window.removeEventListener('talcha_automation_rules_dirty', onRulesDirty);
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, user?.uid, user?.role, refreshWebhookAndAutomationHealth]);
  const [cartas, setCartas] = useState<SavedCartaItem[]>([]);
  const [starterTemplates, setStarterTemplates] = useState<SavedCartaItem[]>([]);
  const [proposals, setProposals] = useState<CommercialProposalItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // Global Dashboard Search (Orders + Catalog Blends)
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const [matchedOrdersCount, setMatchedOrdersCount] = useState<number>(0);
  const [totalOrdersCount, setTotalOrdersCount] = useState<number>(0);
  const [propostasB2BKpis, setPropostasB2BKpis] = useState<{
    total: number;
    pendingCount: number;
    approvedCount: number;
    revisionsCount: number;
    openMonthly: number;
    approvedMonthly: number;
  }>({
    total: 0,
    pendingCount: 0,
    approvedCount: 0,
    revisionsCount: 0,
    openMonthly: 0,
    approvedMonthly: 0,
  });
  const [propostasB2BList, setPropostasB2BList] = useState<ApprovedProposalSummary[]>([]);
  const [conversionModalOpen, setConversionModalOpen] = useState<boolean>(false);
  const [conversionModalTab, setConversionModalTab] = useState<'convert' | 'tracking'>('convert');
  const [conversionInitialPropId, setConversionInitialPropId] = useState<string | null>(null);
  const [propostasRefreshTick, setPropostasRefreshTick] = useState<number>(0);
  const prevProposalStatusesRef = useRef<Map<string, string> | null>(null);

  const openOrderConversionModal = useCallback(
    (tab: 'convert' | 'tracking' = 'convert', propId: string | null = null) => {
      setConversionModalTab(tab);
      setConversionInitialPropId(propId);
      setConversionModalOpen(true);
    },
    []
  );

  useEffect(() => {
    const onOpenConv = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      const tab = detail?.tab === 'tracking' ? 'tracking' : 'convert';
      const propId = typeof detail?.proposalId === 'string' ? detail.proposalId : null;
      openOrderConversionModal(tab, propId);
    };
    window.addEventListener('talcha_open_order_conversion_modal', onOpenConv);
    return () => window.removeEventListener('talcha_open_order_conversion_modal', onOpenConv);
  }, [openOrderConversionModal]);

  useEffect(() => {
    const onSummary = (ev: Event) => {
      const d = (ev as CustomEvent)?.detail;
      if (!d || typeof d !== 'object') return;
      setPropostasB2BKpis((prev) => ({
        total: Number(d.total ?? prev.total),
        pendingCount: Number(d.pendingCount ?? prev.pendingCount),
        approvedCount: Number(d.approvedCount ?? prev.approvedCount),
        revisionsCount: Number(d.revisionsCount ?? prev.revisionsCount),
        openMonthly: Number(d.openMonthly ?? prev.openMonthly),
        approvedMonthly: Number(d.approvedMonthly ?? prev.approvedMonthly),
      }));
    };
    window.addEventListener('talcha_propostas_summary', onSummary);
    return () => window.removeEventListener('talcha_propostas_summary', onSummary);
  }, []);

  useEffect(() => {
    let active = true;
    const fbUid = firebaseUser?.uid || user?.uid;
    const isVerified = Boolean(firebaseUser?.emailVerified);
    const fbCfg = bridge?.firebase?.config;
    const fbAuthUser = bridge?.firebase?.auth?.currentUser;
    if (!fbUid || !isVerified || !fbCfg?.projectId || !fbAuthUser) return;

    (async () => {
      try {
        const idToken = await fbAuthUser.getIdToken();
        const dbId = fbCfg.firestoreDatabaseId || '(default)';
        const isAdminUser =
          user?.role === 'admin' ||
          String(fbAuthUser.email || '').toLowerCase() === 'comercial4@talcha.com.br';
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          fbCfg.projectId
        )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
        const structuredQuery: Record<string, any> = {
          from: [{ collectionId: 'propostas_b2b' }],
          limit: 50,
        };
        if (!isAdminUser) {
          structuredQuery.where = {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'ownerId' },
                    op: 'EQUAL',
                    value: { stringValue: fbUid },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'uid' },
                    op: 'EQUAL',
                    value: { stringValue: fbUid },
                  },
                },
              ],
            },
          };
        }
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ structuredQuery }),
        });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (!Array.isArray(json) || !active) return;
        let total = 0;
        let pendingCount = 0;
        let approvedCount = 0;
        let revisionsCount = 0;
        let openMonthly = 0;
        let approvedMonthly = 0;
        const parsedList: ApprovedProposalSummary[] = [];
        for (const entry of json) {
          const f = entry?.document?.fields;
          if (!f) continue;
          const docName = String(entry.document.name || '');
          const id = String(f.id?.stringValue || docName.split('/').pop() || '');
          const status = String(f.status?.stringValue || 'pendente');
          const val = Number(
            f.valorMensalEstimado?.doubleValue ?? f.valorMensalEstimado?.integerValue ?? 0
          );
          const blendsRaw = f.blends?.arrayValue?.values;
          const blends = Array.isArray(blendsRaw)
            ? blendsRaw.map((b: any) => String(b?.stringValue || '')).filter(Boolean)
            : [];
          if (id) {
            parsedList.push({
              id,
              codigo: String(f.codigo?.stringValue || id),
              titulo: String(f.titulo?.stringValue || 'Proposta B2B Talchá'),
              estabelecimento: String(f.estabelecimento?.stringValue || ''),
              segmento: String(f.segmento?.stringValue || 'Restaurante'),
              formatoServico: f.formatoServico?.stringValue ? String(f.formatoServico.stringValue) : undefined,
              status,
              valorMensalEstimado: val,
              margemBrutaPct: Number(f.margemBrutaPct?.doubleValue ?? f.margemBrutaPct?.integerValue ?? 0),
              investimentoInicial:
                f.investimentoInicial?.doubleValue !== undefined || f.investimentoInicial?.integerValue !== undefined
                  ? Number(f.investimentoInicial?.doubleValue ?? f.investimentoInicial?.integerValue ?? 0)
                  : undefined,
              xicarasDia: Number(f.xicarasDia?.integerValue ?? f.xicarasDia?.doubleValue ?? 20),
              precoVendaXicara: Number(f.precoVendaXicara?.doubleValue ?? f.precoVendaXicara?.integerValue ?? 16),
              condicaoPagamento: f.condicaoPagamento?.stringValue ? String(f.condicaoPagamento.stringValue) : undefined,
              prazoEntregaDias:
                f.prazoEntregaDias?.integerValue !== undefined || f.prazoEntregaDias?.doubleValue !== undefined
                  ? Number(f.prazoEntregaDias?.integerValue ?? f.prazoEntregaDias?.doubleValue ?? 0)
                  : undefined,
              validadeAte: f.validadeAte?.stringValue ? String(f.validadeAte.stringValue) : undefined,
              itensCount: Number(f.itensCount?.integerValue ?? f.itensCount?.doubleValue ?? blends.length),
              blends,
              observacoesComerciais: f.observacoesComerciais?.stringValue
                ? String(f.observacoesComerciais.stringValue)
                : undefined,
              aprovadoPorNome: f.aprovadoPorNome?.stringValue ? String(f.aprovadoPorNome.stringValue) : undefined,
              aprovadoPorCargo: f.aprovadoPorCargo?.stringValue ? String(f.aprovadoPorCargo.stringValue) : undefined,
              numeroPedidoCompra: f.numeroPedidoCompra?.stringValue
                ? String(f.numeroPedidoCompra.stringValue)
                : undefined,
              decisaoNota: f.decisaoNota?.stringValue ? String(f.decisaoNota.stringValue) : undefined,
              decisaoEm: f.decisaoEm?.stringValue ? String(f.decisaoEm.stringValue) : undefined,
              orderId: f.orderId?.stringValue ? String(f.orderId.stringValue) : undefined,
              orderNumber: f.orderNumber?.stringValue ? String(f.orderNumber.stringValue) : undefined,
              orderCreatedAt: f.orderCreatedAt?.stringValue ? String(f.orderCreatedAt.stringValue) : undefined,
            });
          }
          total += 1;
          if (status === 'aprovada') {
            approvedCount += 1;
            approvedMonthly += val;
          } else if (status !== 'recusada') {
            pendingCount += 1;
            openMonthly += val;
            if (status === 'ajustes_solicitados') revisionsCount += 1;
          }
        }
        if (active) {
          const prevMap = prevProposalStatusesRef.current;
          const nextMap = new Map<string, string>();
          const newlyApproved: ApprovedProposalSummary[] = [];
          for (const p of parsedList) {
            nextMap.set(p.id, p.status);
            if (prevMap && prevMap.get(p.id) !== 'aprovada' && p.status === 'aprovada') {
              newlyApproved.push(p);
            }
          }
          prevProposalStatusesRef.current = nextMap;

          if (newlyApproved.length > 0) {
            for (const approvedProp of newlyApproved) {
              dispatchSupplierWebhookEvent({
                event: 'proposal_approved',
                proposal: {
                  id: approvedProp.id,
                  codigo: approvedProp.codigo,
                  titulo: approvedProp.titulo,
                  estabelecimento: approvedProp.estabelecimento,
                  segmento: approvedProp.segmento,
                  valorMensalEstimado: approvedProp.valorMensalEstimado,
                  margemBrutaPct: approvedProp.margemBrutaPct,
                  xicarasDia: approvedProp.xicarasDia,
                  blends: approvedProp.blends,
                  aprovadoPorNome: approvedProp.aprovadoPorNome,
                  aprovadoPorCargo: approvedProp.aprovadoPorCargo,
                  numeroPedidoCompra: approvedProp.numeroPedidoCompra,
                  decisaoEm: approvedProp.decisaoEm,
                  decisaoNota: approvedProp.decisaoNota,
                },
              }).catch(() => {});
            }
          }

          setPropostasB2BList(parsedList);
          setPropostasB2BKpis({
            total,
            pendingCount,
            approvedCount,
            revisionsCount,
            openMonthly,
            approvedMonthly,
          });
        }
      } catch {
        // non-blocking KPI preview
      }
    })();
    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, user?.uid, user?.role, propostasRefreshTick]);

  // Filters
  const [cartaSearch, setCartaSearch] = useState('');
  const [cartaSegmentFilter, setCartaSegmentFilter] = useState('all');
  const [proposalSearch, setProposalSearch] = useState('');
  const [proposalStatusFilter, setProposalStatusFilter] = useState<'all' | LeadStatus>(() => {
    const init = (globalThis as any).__TALCHA_DASHBOARD_INIT_STATE__;
    if (variant === 'full' && init?.statusFilter) {
      delete (globalThis as any).__TALCHA_DASHBOARD_INIT_STATE__;
      return init.statusFilter;
    }
    return 'all';
  });
  const [proposalTypeFilter, setProposalTypeFilter] = useState<'all' | LeadInterestType>('all');

  const catalogProducts = useMemo<CatalogBlendItem[]>(() => {
    if (Array.isArray(catalog?.products) && catalog.products.length > 0) {
      return catalog.products;
    }
    return FALLBACK_CATALOG_BLENDS;
  }, [catalog]);

  const matchedCatalogBlends = useMemo(
    () => filterCatalogBlends(catalogProducts, globalSearchQuery, language),
    [catalogProducts, globalSearchQuery, language]
  );

  const handleGlobalSearchChange = useCallback((nextVal: string) => {
    setGlobalSearchQuery(nextVal);
    try {
      window.dispatchEvent(
        new CustomEvent('talcha_dashboard_global_search', { detail: nextVal })
      );
    } catch {}
  }, []);

  const handleOrdersCountChange = useCallback((matched: number, total: number) => {
    setMatchedOrdersCount(matched);
    setTotalOrdersCount(total);
  }, []);

  // Detailed view & Carta Firestore editing state
  const [expandedCartaIds, setExpandedCartaIds] = useState<Record<string, boolean>>({});
  const [editingCartaId, setEditingCartaId] = useState<string | null>(null);
  const [editCartaName, setEditCartaName] = useState('');
  const [editCartaVenue, setEditCartaVenue] = useState('');
  const [editCartaService, setEditCartaService] = useState('');
  const [editCartaHighlights, setEditCartaHighlights] = useState('');
  const [editCartaDicas, setEditCartaDicas] = useState<Record<string, string>>({});
  const [savingCartaId, setSavingCartaId] = useState<string | null>(null);
  const [syncingCartaId, setSyncingCartaId] = useState<string | null>(null);
  const [loadingCuratorCartaId, setLoadingCuratorCartaId] = useState<string | null>(null);

  const sanitizeDicasMap = useCallback(
    (raw?: Record<string, any>): Record<string, string> => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (Object.keys(out).length >= 20) break;
        const cleanKey = storage.sanitizeText(String(k), 80, '');
        const cleanVal = storage.sanitizeText(String(v ?? ''), 180, '');
        if (cleanKey && cleanVal) out[cleanKey] = cleanVal;
      }
      return out;
    },
    [storage]
  );

  const resolveBlendPairingTip = useCallback(
    (dicas?: Record<string, string>, blendId?: string, blendName?: string): string => {
      if (!dicas || typeof dicas !== 'object') return '';
      if (blendId && typeof dicas[blendId] === 'string' && dicas[blendId].trim()) {
        return dicas[blendId].trim();
      }
      if (blendName && typeof dicas[blendName] === 'string' && dicas[blendName].trim()) {
        return dicas[blendName].trim();
      }
      const normKey = (v: unknown) =>
        String(v || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .split('(')[0]
          .trim()
          .toLowerCase();
      const toSlug = (v: unknown) =>
        normKey(v)
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');

      const idNorm = normKey(blendId);
      const nameNorm = normKey(blendName);
      const idSlug = toSlug(blendId);
      const nameSlug = toSlug(blendName);

      for (const [k, v] of Object.entries(dicas)) {
        if (!v || typeof v !== 'string' || !v.trim()) continue;
        const kn = normKey(k);
        const ks = toSlug(k);
        if (
          (idNorm && kn === idNorm) ||
          (nameNorm && kn === nameNorm) ||
          (idSlug && ks === idSlug) ||
          (nameSlug && ks === nameSlug)
        ) {
          return v.trim();
        }
      }
      return '';
    },
    []
  );

  // Inline Interactions
  const [confirmDeleteCartaId, setConfirmDeleteCartaId] = useState<string | null>(null);
  const [confirmDeleteProposalId, setConfirmDeleteProposalId] = useState<string | null>(null);
  const [downloadingCartaId, setDownloadingCartaId] = useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);
  const [exportingFinancialPdf, setExportingFinancialPdf] = useState(false);
  const [sharingCartaId, setSharingCartaId] = useState<string | null>(null);
  const [sharedLinksMap, setSharedLinksMap] = useState<
    Record<string, { shareUrl: string; syncedToCloud: boolean }>
  >({});
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [previewCarta, setPreviewCarta] = useState<SavedCartaItem | null>(null);
  const [qrCarta, setQrCarta] = useState<{
    id: string;
    name: string;
    establishmentName?: string;
    businessType?: string;
    serviceFormat?: string;
    audienceProfile?: string;
    operatingHours?: string;
    menuHighlights?: string;
    blends: string[];
    dicasHarmonizacao?: Record<string, string>;
  } | null>(null);
  const [editingProposalId, setEditingProposalId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingProposal, setSavingProposal] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showFeedback = useCallback((type: 'success' | 'error', message: string) => {
    setActionFeedback({ type, message });
    setTimeout(() => {
      setActionFeedback((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }, []);

  const toggleCartaDetails = useCallback((id: string) => {
    setExpandedCartaIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  // Ensure /users/{uid} exists before writing cartas subcollection (required by firestore.rules)
  const ensureUserProfileDoc = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) return false;
    const safeUid = storage.sanitizeId(firebaseUser.uid);
    const userRef = firebase.doc(firebase.db, 'users', safeUid);
    if (firebase.getDoc) {
      try {
        const snap = await firebase.getDoc(userRef);
        if (snap.exists()) return true;
      } catch {
        // Proceed to create if needed
      }
    }
    try {
      await firebase.setDoc(userRef, {
        uid: safeUid,
        displayName: storage.sanitizeText(
          user?.displayName || firebaseUser.displayName || 'Parceiro Talchá',
          120,
          'Parceiro Talchá'
        ),
        role: user?.role === 'admin' ? 'admin' : 'partner',
        tier: 'prata',
        providerId: firebaseUser.providerData?.[0]?.providerId || 'google.com',
        createdAt: firebase.serverTimestamp(),
        updatedAt: firebase.serverTimestamp(),
      });
      return true;
    } catch {
      return false;
    }
  }, [firebase, firebaseUser, storage, user]);

  const resolveCartaBlends = useCallback(
    (carta: SavedCartaItem) => {
      const tpl = catalog.getTemplateForBusiness(carta.businessType || 'Restaurante', language);
      const removed = new Set(Array.isArray(carta.removedBlendIds) ? carta.removedBlendIds : []);
      const replaced = carta.replacedBlendMap || {};
      const resolvedItems: any[] = [];

      const normMatch = (v: unknown) =>
        String(v || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .split('(')[0]
          .trim()
          .toLowerCase();
      const slugMatch = (v: unknown) =>
        normMatch(v)
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');

      const findCatalogProduct = (token: string) => {
        const tNorm = normMatch(token);
        const tSlug = slugMatch(token);
        return catalog.products.find(
          (p) =>
            p.id === token ||
            slugMatch(p.id) === tSlug ||
            normMatch(p.name) === tNorm ||
            slugMatch(p.name) === tSlug ||
            (tNorm && (normMatch(p.name).includes(tNorm) || tNorm.includes(normMatch(p.name))))
        );
      };

      const rawBlendsList = Array.isArray(carta.blends) ? carta.blends : [];
      const useExplicitBlendsList =
        rawBlendsList.length > 0 && (!Array.isArray(carta.customBlendIds) || carta.customBlendIds.length === 0);

      if (useExplicitBlendsList) {
        for (const token of rawBlendsList) {
          const product = findCatalogProduct(String(token || ''));
          if (product && !resolvedItems.some((it) => it.blend?.id === product.id)) {
            const locP = catalog.localizeProduct(product, language);
            resolvedItems.push({
              blend: product,
              roleInMenu: localize(
                `Seleção da Carta · ${catalog.localizeCategory(locP.category, language)}`,
                `Menu Selection · ${catalog.localizeCategory(locP.category, language)}`,
                `Selección de Carta · ${catalog.localizeCategory(locP.category, language)}`
              ),
              serviceTip: `${locP.brewGuide?.tempC || '90°C'} · ${
                locP.brewGuide?.infusionTime || '3 min'
              }`,
            });
          }
        }
      }

      if (resolvedItems.length === 0 && Array.isArray(tpl?.items)) {
        for (const baseItem of tpl.items) {
          if (removed.has(baseItem.blend.id)) continue;
          const replId = replaced[baseItem.blend.id];
          if (replId) {
            const replProduct = catalog.products.find((p) => p.id === replId);
            if (replProduct) {
              const locP = catalog.localizeProduct(replProduct, language);
              resolvedItems.push({
                blend: replProduct,
                roleInMenu: baseItem.roleInMenu,
                serviceTip: `${locP.brewGuide?.tempC || '90°C'} · ${
                  locP.brewGuide?.infusionTime || '3 min'
                }`,
              });
              continue;
            }
          }
          resolvedItems.push(baseItem);
        }
      }

      if (Array.isArray(carta.customBlendIds)) {
        for (const customId of carta.customBlendIds) {
          if (resolvedItems.some((it) => it.blend.id === customId)) continue;
          const product = findCatalogProduct(String(customId || ''));
          if (product) {
            const locP = catalog.localizeProduct(product, language);
            resolvedItems.push({
              blend: product,
              roleInMenu: localize(
                `Seleção Personalizada · ${catalog.localizeCategory(locP.category, language)}`,
                `Custom Selection · ${catalog.localizeCategory(locP.category, language)}`,
                `Selección Personalizada · ${catalog.localizeCategory(locP.category, language)}`
              ),
              serviceTip: `${locP.brewGuide?.tempC || '90°C'} · ${
                locP.brewGuide?.infusionTime || '3 min'
              }`,
            });
          }
        }
      }

      const withDicas = resolvedItems.map((it) => {
        const tip =
          resolveBlendPairingTip(carta.dicasHarmonizacao, it.blend?.id, it.blend?.name) ||
          (typeof it.pairingTip === 'string' ? it.pairingTip : '');
        return tip ? { ...it, pairingTip: tip } : it;
      });

      return { tpl, items: withDicas };
    },
    [catalog, language, localize, resolveBlendPairingTip]
  );

  // ───────────────────────────────────────────────────────────────────────────
  // Load Cartas & Commercial Proposals from Firestore when Auth detects logged user
  // ───────────────────────────────────────────────────────────────────────────
  const loadDashboardData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setSyncError(null);

    const localCartasRaw = storage.getCartas();
    const localTemplates = localCartasRaw
      .filter((c) => c.id.startsWith('preset_'))
      .map((c) => ({ ...c, source: 'local' as const }));
    const localUserCartas = localCartasRaw
      .filter((c) => !c.id.startsWith('preset_'))
      .map((c) => ({ ...c, source: 'local' as const }));

    const localLeads = (storage.getLeads() || []).map((l: any) => ({
      ...l,
      status: (['novo', 'em_atendimento', 'concluido'].includes(l.status)
        ? l.status
        : 'novo') as LeadStatus,
      interestType: ([
        'proposta',
        'experimentar',
        'carta',
        'especialista',
        'evento',
      ].includes(l.interestType)
        ? l.interestType
        : 'proposta') as LeadInterestType,
      source: 'local' as const,
    }));

    setStarterTemplates(localTemplates);

    let cloudCartas: SavedCartaItem[] = [];
    let cloudLeads: CommercialProposalItem[] = [];
    let firestoreIssue: string | null = null;

    if (firebaseUser) {
      const safeUid = storage.sanitizeId(firebaseUser.uid);
      try {
        await firebase.testConnection().catch(() => {});
        const idToken = await firebaseUser.getIdToken();

        // 1. Query /users/{safeUid}/cartas
        try {
          const docs = await runFirestoreQuery({
            projectId: firebase.config.projectId,
            databaseId: firebase.config.firestoreDatabaseId || '(default)',
            idToken,
            parentSubpath: `users/${encodeURIComponent(safeUid)}`,
            structuredQuery: {
              from: [{ collectionId: 'cartas' }],
              where: {
                compositeFilter: {
                  op: 'AND',
                  filters: [
                    {
                      fieldFilter: {
                        field: { fieldPath: 'ownerId' },
                        op: 'EQUAL',
                        value: { stringValue: safeUid },
                      },
                    },
                    {
                      fieldFilter: {
                        field: { fieldPath: 'uid' },
                        op: 'EQUAL',
                        value: { stringValue: safeUid },
                      },
                    },
                  ],
                },
              },
            },
          });
          cloudCartas = docs.map((d) => ({
            id: String(d.id),
            uid: d.uid,
            ownerId: d.ownerId,
            name: String(d.name || 'Carta B2B'),
            establishmentName: d.establishmentName || '',
            businessType: String(d.businessType || 'Restaurante'),
            audienceProfile: d.audienceProfile || '',
            operatingHours: d.operatingHours || '',
            menuHighlights: d.menuHighlights || '',
            serviceFormat: d.serviceFormat || '',
            cartaTitle: d.cartaTitle || '',
            itemCount: Number(d.itemCount) || 4,
            customBlendIds: Array.isArray(d.customBlendIds) ? d.customBlendIds : [],
            dicasHarmonizacao: sanitizeDicasMap(d.dicasHarmonizacao),
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
            savedAt: d.updatedAt || d.createdAt,
            source: 'cloud' as const,
          }));
        } catch (err: any) {
          try {
            firebase.handleFirestoreError(err, firebase.OperationType.LIST, `users/${safeUid}/cartas`);
          } catch {}
          firestoreIssue = err?.message || 'Erro ao sincronizar cartas na nuvem.';
        }

        // 1B. Query top-level /cartas_cha history scoped to logged-in user
        try {
          const chaDocs = await runFirestoreQuery({
            projectId: firebase.config.projectId,
            databaseId: firebase.config.firestoreDatabaseId || '(default)',
            idToken,
            structuredQuery: {
              from: [{ collectionId: 'cartas_cha' }],
              where: {
                compositeFilter: {
                  op: 'AND',
                  filters: [
                    {
                      fieldFilter: {
                        field: { fieldPath: 'ownerId' },
                        op: 'EQUAL',
                        value: { stringValue: safeUid },
                      },
                    },
                    {
                      fieldFilter: {
                        field: { fieldPath: 'uid' },
                        op: 'EQUAL',
                        value: { stringValue: safeUid },
                      },
                    },
                  ],
                },
              },
            },
          });
          for (const d of chaDocs) {
            const docId = String(d.id);
            const rawStatus = String(d.statusProposta || 'pendente');
            const statusProposta =
              rawStatus === 'aprovada' || rawStatus === 'em_analise' || rawStatus === 'pendente'
                ? (rawStatus as 'pendente' | 'em_analise' | 'aprovada')
                : 'pendente';
            const existing = cloudCartas.find((c) => c.id === docId);
            const blendsArr = Array.isArray(d.blends) ? d.blends.map(String) : [];
            const chaDicas = sanitizeDicasMap(d.dicasHarmonizacao);
            if (existing) {
              existing.statusProposta = statusProposta;
              if (blendsArr.length > 0) existing.blends = blendsArr;
              if (Object.keys(chaDicas).length > 0) {
                existing.dicasHarmonizacao = {
                  ...(existing.dicasHarmonizacao || {}),
                  ...chaDicas,
                };
              }
              if (d.itensCount) existing.itemCount = Math.max(1, Number(d.itensCount) || existing.itemCount);
              if (d.createdAt && !existing.createdAt) existing.createdAt = String(d.createdAt);
              if (d.updatedAt) existing.updatedAt = String(d.updatedAt);
            } else {
              cloudCartas.push({
                id: docId,
                uid: d.uid || safeUid,
                ownerId: d.ownerId || safeUid,
                name: String(d.nome || 'Carta de Chás'),
                establishmentName: d.estabelecimento ? String(d.estabelecimento) : '',
                businessType: String(d.segmento || 'Restaurante'),
                serviceFormat: d.formatoServico ? String(d.formatoServico) : '',
                menuHighlights: d.observacoes ? String(d.observacoes) : '',
                itemCount: Math.max(1, Number(d.itensCount) || blendsArr.length || 4),
                blends: blendsArr,
                dicasHarmonizacao: chaDicas,
                statusProposta,
                createdAt: d.createdAt ? String(d.createdAt) : undefined,
                updatedAt: d.updatedAt ? String(d.updatedAt) : undefined,
                savedAt: d.updatedAt ? String(d.updatedAt) : d.createdAt ? String(d.createdAt) : undefined,
                source: 'cloud' as const,
              });
            }
          }
        } catch (err: any) {
          try {
            firebase.handleFirestoreError(err, firebase.OperationType.LIST, 'cartas_cha');
          } catch {}
        }

        // 2. Query /b2b_leads
        if (firebaseUser.emailVerified) {
          try {
            const leadDocs = await runFirestoreQuery({
              projectId: firebase.config.projectId,
              databaseId: firebase.config.firestoreDatabaseId || '(default)',
              idToken,
              structuredQuery: {
                from: [{ collectionId: 'b2b_leads' }],
                where: {
                  fieldFilter: {
                    field: { fieldPath: 'ownerId' },
                    op: 'EQUAL',
                    value: { stringValue: safeUid },
                  },
                },
              },
            });
            cloudLeads = leadDocs.map((d) => ({
              id: String(d.id),
              uid: d.uid,
              ownerId: d.ownerId,
              name: String(d.name || ''),
              company: String(d.company || ''),
              role: d.role || '',
              whatsapp: d.whatsapp || '',
              email: String(d.email || ''),
              city: d.city || '',
              estimatedQuantity: d.estimatedQuantity || '',
              interestType: ([
                'proposta',
                'experimentar',
                'carta',
                'especialista',
                'evento',
              ].includes(d.interestType)
                ? d.interestType
                : 'proposta') as LeadInterestType,
              recommendedTeaName: d.recommendedTeaName || '',
              notes: d.notes || '',
              contactPreference: d.contactPreference === 'email' ? 'email' : d.whatsapp ? 'whatsapp' : undefined,
              status: (['novo', 'em_atendimento', 'concluido'].includes(d.status)
                ? d.status
                : 'novo') as LeadStatus,
              createdAt: d.createdAt || new Date().toISOString(),
              updatedAt: d.updatedAt || d.createdAt,
              source: 'cloud' as const,
            }));
          } catch (err: any) {
            try {
              firebase.handleFirestoreError(err, firebase.OperationType.LIST, 'b2b_leads');
            } catch {}
            if (!firestoreIssue) {
              firestoreIssue = err?.message || 'Erro ao sincronizar propostas na nuvem.';
            }
          }
        }
      } catch (err: any) {
        firestoreIssue = err?.message || 'Falha de autenticação com o Firestore.';
      }
    }

    const cartaMap = new Map<string, SavedCartaItem>();
    for (const c of localUserCartas) {
      cartaMap.set(c.id, c);
    }
    for (const c of cloudCartas) {
      const existingLocal = cartaMap.get(c.id);
      cartaMap.set(c.id, {
        ...(existingLocal || {}),
        ...c,
        removedBlendIds: existingLocal?.removedBlendIds,
        replacedBlendMap: existingLocal?.replacedBlendMap,
        source: 'cloud',
      });
    }
    const mergedCartas = Array.from(cartaMap.values()).sort((a, b) => {
      const ta = new Date(a.updatedAt || a.savedAt || a.createdAt || 0).getTime();
      const tb = new Date(b.updatedAt || b.savedAt || b.createdAt || 0).getTime();
      return tb - ta;
    });

    const leadMap = new Map<string, CommercialProposalItem>();
    for (const l of localLeads) {
      leadMap.set(l.id, l);
    }
    for (const l of cloudLeads) {
      leadMap.set(l.id, { ...l, source: 'cloud' });
    }
    const mergedLeads = Array.from(leadMap.values()).sort((a, b) => {
      const ta = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const tb = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return tb - ta;
    });

    setCartas(mergedCartas);
    setProposals(mergedLeads);
    setSyncError(firestoreIssue);
    setLastSyncAt(new Date().toISOString());
    setLoading(false);
  }, [firebase, firebaseUser, storage, user]);

  useEffect(() => {
    if (isAuthReady && user) {
      loadDashboardData();
    } else if (isAuthReady && !user) {
      setCartas([]);
      setProposals([]);
      setLoading(false);
    }
  }, [isAuthReady, user, loadDashboardData]);

  useEffect(() => {
    const onFocus = () => {
      if (user) loadDashboardData();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('talcha_dashboard_refresh', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('talcha_dashboard_refresh', onFocus);
    };
  }, [user, loadDashboardData]);

  useEffect(() => {
    if (isAuthReady && user) {
      ensureFcmForegroundListener().catch(() => {});
    }
  }, [isAuthReady, user]);

  // ───────────────────────────────────────────────────────────────────────────
  // Carta Firestore Actions (Sync, Edit, Duplicate, Delete, PDF Export)
  // ───────────────────────────────────────────────────────────────────────────
  const writeCartaToFirestore = useCallback(
    async (carta: SavedCartaItem) => {
      if (!firebaseUser || !firebaseUser.emailVerified) {
        throw new Error(
          localize(
            'Verifique seu e-mail para salvar cartas no Firestore.',
            'Verify your email to save menus to Firestore.',
            'Verifica tu correo para guardar cartas en Firestore.'
          )
        );
      }

      const safeUid = storage.sanitizeId(firebaseUser.uid);
      const safeCartaId = storage.sanitizeId(carta.id);
      await ensureUserProfileDoc();

      const customIds = Array.isArray(carta.customBlendIds)
        ? carta.customBlendIds.slice(0, 20).map((id) => storage.sanitizeText(String(id), 80, ''))
        : [];
      const cleanedDicas = sanitizeDicasMap(carta.dicasHarmonizacao);

      const path = `users/${safeUid}/cartas/${safeCartaId}`;
      try {
        await firebase.setDoc(firebase.doc(firebase.db, 'users', safeUid, 'cartas', safeCartaId), {
          id: safeCartaId,
          uid: safeUid,
          ownerId: safeUid,
          name: storage.sanitizeText(carta.name, 140, 'Carta Personalizada'),
          establishmentName: storage.sanitizeText(carta.establishmentName, 150, ''),
          businessType: storage.sanitizeText(carta.businessType, 80, 'Restaurante'),
          audienceProfile: storage.sanitizeText(carta.audienceProfile, 200, ''),
          operatingHours: storage.sanitizeText(carta.operatingHours, 120, ''),
          menuHighlights: storage.sanitizeText(carta.menuHighlights, 500, ''),
          serviceFormat: storage.sanitizeText(carta.serviceFormat, 160, 'Serviço de Salão'),
          cartaTitle: storage.sanitizeText(carta.cartaTitle, 160, 'Carta de Chás B2B'),
          itemCount: Math.max(1, Math.min(20, Number(carta.itemCount) || 4)),
          customBlendIds: customIds.filter(Boolean),
          dicasHarmonizacao: cleanedDicas,
          createdAt: firebase.serverTimestamp(),
          updatedAt: firebase.serverTimestamp(),
        });
        await firebase
          .setDoc(firebase.doc(firebase.db, 'cartas_cha', safeCartaId), {
            id: safeCartaId,
            uid: safeUid,
            ownerId: safeUid,
            nome: storage.sanitizeText(carta.name, 140, 'Carta Personalizada'),
            estabelecimento: storage.sanitizeText(carta.establishmentName, 150, ''),
            segmento: storage.sanitizeText(carta.businessType, 80, 'Restaurante'),
            formatoServico: storage.sanitizeText(carta.serviceFormat, 160, 'Serviço de Salão'),
            itensCount: Math.max(1, Math.min(20, Number(carta.itemCount) || 4)),
            blends: customIds.filter(Boolean),
            dicasHarmonizacao: cleanedDicas,
            statusProposta: 'pendente',
            observacoes: storage.sanitizeText(carta.menuHighlights, 500, ''),
            createdAt: firebase.serverTimestamp(),
            updatedAt: firebase.serverTimestamp(),
          })
          .catch(() => {});
      } catch (err) {
        firebase.handleFirestoreError(err, firebase.OperationType.CREATE, path);
      }
    },
    [ensureUserProfileDoc, firebase, firebaseUser, localize, sanitizeDicasMap, storage]
  );

  const handleSyncCartaToCloud = async (carta: SavedCartaItem) => {
    if (syncingCartaId) return;
    setSyncingCartaId(carta.id);
    try {
      await writeCartaToFirestore(carta);
      const nowIso = new Date().toISOString();
      setCartas((prev) =>
        prev.map((c) => (c.id === carta.id ? { ...c, source: 'cloud', updatedAt: nowIso } : c))
      );
      showFeedback(
        'success',
        localize(
          `"${carta.name}" sincronizada no Firestore com sucesso.`,
          `"${carta.name}" synced to Firestore successfully.`,
          `"${carta.name}" sincronizada en Firestore.`
        )
      );
    } catch (err: any) {
      showFeedback(
        'error',
        err?.message || localize('Não foi possível sincronizar a carta.', 'Could not sync menu.', 'Error al sincronizar.')
      );
    } finally {
      setSyncingCartaId(null);
    }
  };

  const startEditCarta = (carta: SavedCartaItem) => {
    setEditingCartaId(carta.id);
    setEditCartaName(carta.name || '');
    setEditCartaVenue(carta.establishmentName || '');
    setEditCartaService(carta.serviceFormat || '');
    setEditCartaHighlights(carta.menuHighlights || '');
    setEditCartaDicas(sanitizeDicasMap(carta.dicasHarmonizacao));
    setExpandedCartaIds((prev) => ({ ...prev, [carta.id]: true }));
  };

  const handleSaveCartaEdit = async (carta: SavedCartaItem) => {
    if (savingCartaId) return;
    const nextName = storage.sanitizeText(editCartaName, 140, carta.name || 'Carta Personalizada');
    if (!nextName) return;

    setSavingCartaId(carta.id);
    const nextVenue = storage.sanitizeText(editCartaVenue, 150, '');
    const nextService = storage.sanitizeText(editCartaService, 160, '');
    const nextHighlights = storage.sanitizeText(editCartaHighlights, 500, '');
    const cleanedDicas = sanitizeDicasMap(editCartaDicas);
    const nowIso = new Date().toISOString();

    try {
      if (firebaseUser && firebaseUser.emailVerified && carta.source === 'cloud') {
        const safeUid = storage.sanitizeId(firebaseUser.uid);
        const safeCartaId = storage.sanitizeId(carta.id);
        const path = `users/${safeUid}/cartas/${safeCartaId}`;
        try {
          await firebase.updateDoc(firebase.doc(firebase.db, 'users', safeUid, 'cartas', safeCartaId), {
            name: nextName,
            establishmentName: nextVenue,
            businessType: storage.sanitizeText(carta.businessType, 80, 'Restaurante'),
            audienceProfile: storage.sanitizeText(carta.audienceProfile, 200, ''),
            operatingHours: storage.sanitizeText(carta.operatingHours, 120, ''),
            menuHighlights: nextHighlights,
            serviceFormat: nextService,
            cartaTitle: storage.sanitizeText(carta.cartaTitle, 160, nextName),
            itemCount: Math.max(1, Math.min(20, Number(carta.itemCount) || 4)),
            customBlendIds: Array.isArray(carta.customBlendIds)
              ? carta.customBlendIds.slice(0, 20).map((id) => storage.sanitizeText(String(id), 80, '')).filter(Boolean)
              : [],
            dicasHarmonizacao: cleanedDicas,
            updatedAt: firebase.serverTimestamp(),
          });
        } catch (err) {
          firebase.handleFirestoreError(err, firebase.OperationType.UPDATE, path);
        }

        const isAdminUser = (firebaseUser.email || '').toLowerCase() === 'comercial4@talcha.com.br';
        if (carta.statusProposta !== 'aprovada' || isAdminUser) {
          await firebase
            .updateDoc(firebase.doc(firebase.db, 'cartas_cha', safeCartaId), {
              nome: nextName,
              estabelecimento: nextVenue,
              formatoServico: nextService,
              observacoes: nextHighlights,
              dicasHarmonizacao: cleanedDicas,
              updatedAt: firebase.serverTimestamp(),
            })
            .catch(() => {});
        }
      }

      try {
        const storageKey = firebaseUser?.uid
          ? `talchapidia_saved_cartas_v1_${storage.sanitizeId(firebaseUser.uid)}`
          : 'talchapidia_saved_cartas_v1';
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const updatedLocal = parsed.map((item: any) =>
              item.id === carta.id
                ? {
                    ...item,
                    name: nextName,
                    establishmentName: nextVenue,
                    serviceFormat: nextService,
                    menuHighlights: nextHighlights,
                    dicasHarmonizacao: cleanedDicas,
                    updatedAt: nowIso,
                  }
                : item
            );
            localStorage.setItem(storageKey, JSON.stringify(updatedLocal));
          }
        }
      } catch {}

      setCartas((prev) =>
        prev.map((c) =>
          c.id === carta.id
            ? {
                ...c,
                name: nextName,
                establishmentName: nextVenue,
                serviceFormat: nextService,
                menuHighlights: nextHighlights,
                dicasHarmonizacao: cleanedDicas,
                updatedAt: nowIso,
              }
            : c
        )
      );
      setEditingCartaId(null);
      showFeedback(
        'success',
        localize('Carta atualizada no histórico.', 'Tea menu updated in history.', 'Carta actualizada.')
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Erro ao atualizar a carta no Firestore.');
    } finally {
      setSavingCartaId(null);
    }
  };

  // Publish / update unique shareable URL (?carta=<shareId>) for team viewing
  const handleShareCarta = async (
    carta: SavedCartaItem,
    resolvedItems?: Array<{ blend?: any; pairingTip?: string }>
  ) => {
    if (sharingCartaId) return;
    setSharingCartaId(carta.id);
    try {
      const isEditingCurrent = editingCartaId === carta.id;
      const liveNome = isEditingCurrent
        ? storage.sanitizeText(editCartaName, 140, carta.name || 'Carta Personalizada')
        : carta.name || 'Carta Personalizada';
      const liveVenue = isEditingCurrent
        ? storage.sanitizeText(editCartaVenue, 150, '')
        : carta.establishmentName || '';
      const liveService = isEditingCurrent
        ? storage.sanitizeText(editCartaService, 160, '')
        : carta.serviceFormat || 'Serviço de Salão';
      const liveHighlights = isEditingCurrent
        ? storage.sanitizeText(editCartaHighlights, 500, '')
        : carta.menuHighlights || '';
      const liveDicas = isEditingCurrent
        ? sanitizeDicasMap(editCartaDicas)
        : sanitizeDicasMap(carta.dicasHarmonizacao);

      const resolvedBlendNames = (resolvedItems || [])
        .map((it) => it?.blend?.id || it?.blend?.name)
        .filter(Boolean) as string[];
      const fallbackBlendNames = Array.isArray(carta.customBlendIds)
        ? carta.customBlendIds.filter(Boolean)
        : [];
      const blends =
        resolvedBlendNames.length > 0
          ? resolvedBlendNames
          : fallbackBlendNames.length > 0
          ? fallbackBlendNames
          : ['Earl Grey Especial'];

      const res = await publishSharedCarta({
        sourceCartaId: carta.id,
        nome: liveNome,
        estabelecimento: liveVenue,
        segmento: carta.businessType || 'Restaurante',
        formatoServico: liveService,
        audienceProfile: carta.audienceProfile || '',
        operatingHours: carta.operatingHours || '',
        menuHighlights: liveHighlights,
        blends,
        dicasHarmonizacao: liveDicas,
      });

      setSharedLinksMap((prev) => ({
        ...prev,
        [carta.id]: { shareUrl: res.shareUrl, syncedToCloud: res.syncedToCloud },
      }));

      if (res.copied) {
        setCopiedShareId(carta.id);
        setTimeout(() => {
          setCopiedShareId((curr) => (curr === carta.id ? null : curr));
        }, 3000);
      }

      showFeedback(
        'success',
        res.copied
          ? localize(
              'Link exclusivo gerado e copiado! Envie para sua equipe visualizar.',
              'Unique share link generated and copied!',
              '¡Enlace exclusivo generado y copiado!'
            )
          : localize(
              'Link exclusivo gerado! Copie e envie para sua equipe.',
              'Unique share link generated!',
              '¡Enlace exclusivo generado!'
            )
      );
    } catch (err: any) {
      showFeedback(
        'error',
        err?.message ||
          localize(
            'Não foi possível gerar o link compartilhável.',
            'Could not generate shareable link.',
            'No fue posible generar el enlace.'
          )
      );
    } finally {
      setSharingCartaId(null);
    }
  };

  // Load saved Firestore state back into Curator for full edition
  const handleOpenCartaInCurator = useCallback(
    async (carta?: SavedCartaItem) => {
      if (!onOpenCarta) return;
      if (!carta) {
        onOpenCarta();
        return;
      }
      if (carta.id.startsWith('preset_')) {
        onOpenCarta(carta);
        return;
      }

      setLoadingCuratorCartaId(carta.id);
      let hydrated: SavedCartaItem = {
        ...carta,
        _editInCurator: true,
        _loadedFromFirestore: carta.source === 'cloud',
      };

      try {
        if (firebaseUser && firebase.getDoc) {
          const safeUid = storage.sanitizeId(firebaseUser.uid);
          const safeCartaId = storage.sanitizeId(carta.id);

          try {
            const userCartaSnap = await firebase.getDoc(
              firebase.doc(firebase.db, 'users', safeUid, 'cartas', safeCartaId)
            );
            if (userCartaSnap.exists()) {
              const d = userCartaSnap.data() as Record<string, any>;
              hydrated = {
                ...hydrated,
                id: String(d.id || safeCartaId),
                uid: d.uid || safeUid,
                ownerId: d.ownerId || safeUid,
                name: String(d.name || hydrated.name || 'Carta B2B'),
                establishmentName: d.establishmentName ?? hydrated.establishmentName ?? '',
                businessType: String(d.businessType || hydrated.businessType || 'Restaurante'),
                audienceProfile: d.audienceProfile ?? hydrated.audienceProfile ?? '',
                operatingHours: d.operatingHours ?? hydrated.operatingHours ?? '',
                menuHighlights: d.menuHighlights ?? hydrated.menuHighlights ?? '',
                serviceFormat: d.serviceFormat ?? hydrated.serviceFormat ?? '',
                cartaTitle: d.cartaTitle ?? hydrated.cartaTitle ?? '',
                itemCount: Math.max(1, Number(d.itemCount) || hydrated.itemCount || 4),
                customBlendIds: Array.isArray(d.customBlendIds)
                  ? d.customBlendIds.map(String)
                  : hydrated.customBlendIds,
                dicasHarmonizacao: {
                  ...(hydrated.dicasHarmonizacao || {}),
                  ...sanitizeDicasMap(d.dicasHarmonizacao),
                },
                source: 'cloud',
                _loadedFromFirestore: true,
              };
            }
          } catch (err) {
            if (carta.source === 'cloud') {
              try {
                firebase.handleFirestoreError(
                  err,
                  firebase.OperationType.GET,
                  `users/${safeUid}/cartas/${safeCartaId}`
                );
              } catch {
                // Keep snapshot data as graceful fallback
              }
            }
          }

          try {
            const chaSnap = await firebase.getDoc(
              firebase.doc(firebase.db, 'cartas_cha', safeCartaId)
            );
            if (chaSnap.exists()) {
              const c = chaSnap.data() as Record<string, any>;
              const rawStatus = String(c.statusProposta || hydrated.statusProposta || 'pendente');
              hydrated = {
                ...hydrated,
                name: c.nome ? String(c.nome) : hydrated.name,
                establishmentName:
                  c.estabelecimento !== undefined
                    ? String(c.estabelecimento)
                    : hydrated.establishmentName,
                businessType: c.segmento ? String(c.segmento) : hydrated.businessType,
                serviceFormat:
                  c.formatoServico !== undefined
                    ? String(c.formatoServico)
                    : hydrated.serviceFormat,
                menuHighlights:
                  c.observacoes !== undefined ? String(c.observacoes) : hydrated.menuHighlights,
                itemCount: Number(c.itensCount) || hydrated.itemCount,
                blends: Array.isArray(c.blends) ? c.blends.map(String) : hydrated.blends,
                dicasHarmonizacao: {
                  ...(hydrated.dicasHarmonizacao || {}),
                  ...sanitizeDicasMap(c.dicasHarmonizacao),
                },
                statusProposta:
                  rawStatus === 'aprovada' || rawStatus === 'em_analise' || rawStatus === 'pendente'
                    ? rawStatus
                    : 'pendente',
                source: 'cloud',
                _loadedFromFirestore: true,
              };
            }
          } catch {
            // cartas_cha counterpart is optional for legacy /users/{uid}/cartas docs
          }
        }
        onOpenCarta(hydrated);
      } finally {
        setLoadingCuratorCartaId(null);
      }
    },
    [firebase, firebaseUser, onOpenCarta, sanitizeDicasMap, storage]
  );

  const handleOpenCartaChaDocInCurator = useCallback(
    (cartaCha?: HydratedCartaChaPayload) => {
      if (!onOpenCarta) return;
      if (!cartaCha) {
        onOpenCarta();
        return;
      }

      const payload: SavedCartaItem = {
        id: cartaCha.id,
        uid: cartaCha.uid,
        ownerId: cartaCha.ownerId,
        name: cartaCha.name || cartaCha.nome || 'Carta de Chás',
        establishmentName: cartaCha.establishmentName ?? cartaCha.estabelecimento ?? '',
        businessType: cartaCha.businessType || cartaCha.segmento || 'Restaurante',
        audienceProfile: cartaCha.audienceProfile || '',
        operatingHours: cartaCha.operatingHours || '',
        menuHighlights: cartaCha.menuHighlights ?? cartaCha.observacoes ?? '',
        serviceFormat: cartaCha.serviceFormat ?? cartaCha.formatoServico ?? '',
        cartaTitle: cartaCha.cartaTitle || cartaCha.nome,
        itemCount: Math.max(1, Number(cartaCha.itemCount || cartaCha.itensCount) || 4),
        customBlendIds: Array.isArray(cartaCha.customBlendIds) ? cartaCha.customBlendIds : undefined,
        blends: Array.isArray(cartaCha.blends) ? cartaCha.blends : undefined,
        dicasHarmonizacao: sanitizeDicasMap(cartaCha.dicasHarmonizacao),
        statusProposta: cartaCha.statusProposta,
        source: 'cloud',
        _editInCurator: true,
        _loadedFromFirestore: true,
      };
      onOpenCarta(payload);
    },
    [onOpenCarta, sanitizeDicasMap]
  );

  const handleDuplicateCarta = async (carta: SavedCartaItem) => {
    if (syncingCartaId) return;
    setSyncingCartaId(carta.id);
    try {
      const newId = storage.sanitizeId(`carta_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      const safeUid = firebaseUser ? storage.sanitizeId(firebaseUser.uid) : undefined;
      const nowIso = new Date().toISOString();
      const copyItem: SavedCartaItem = {
        ...carta,
        id: newId,
        uid: safeUid,
        ownerId: safeUid,
        name: storage.sanitizeText(`${carta.name} (${localize('Cópia', 'Copy', 'Copia')})`, 140, carta.name),
        createdAt: nowIso,
        updatedAt: nowIso,
        savedAt: nowIso,
        source: firebaseUser?.emailVerified ? 'cloud' : 'local',
      };

      if (firebaseUser && firebaseUser.emailVerified) {
        await writeCartaToFirestore(copyItem);
      }

      try {
        const storageKey = safeUid
          ? `talchapidia_saved_cartas_v1_${safeUid}`
          : 'talchapidia_saved_cartas_v1';
        const existing = storage.getCartas();
        localStorage.setItem(storageKey, JSON.stringify([copyItem, ...existing]));
      } catch {}

      setCartas((prev) => [copyItem, ...prev]);
      showFeedback(
        'success',
        localize(
          `Nova versão "${copyItem.name}" criada e salva.`,
          `Duplicated "${copyItem.name}" successfully.`,
          `Nueva versión "${copyItem.name}" guardada.`
        )
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Não foi possível duplicar a carta.');
    } finally {
      setSyncingCartaId(null);
    }
  };

  const handleDeleteCarta = async (carta: SavedCartaItem) => {
    try {
      if (firebaseUser && firebaseUser.emailVerified && carta.source === 'cloud') {
        const safeUid = storage.sanitizeId(firebaseUser.uid);
        const safeCartaId = storage.sanitizeId(carta.id);
        const path = `users/${safeUid}/cartas/${safeCartaId}`;
        try {
          await firebase.deleteDoc(firebase.doc(firebase.db, 'users', safeUid, 'cartas', safeCartaId));
          await firebase.deleteDoc(firebase.doc(firebase.db, 'cartas_cha', safeCartaId)).catch(() => {});
        } catch (err) {
          firebase.handleFirestoreError(err, firebase.OperationType.DELETE, path);
        }
      }

      storage.deleteCarta(carta.id);
      setCartas((prev) => prev.filter((c) => c.id !== carta.id));
      setConfirmDeleteCartaId(null);
      showFeedback(
        'success',
        localize('Carta removida do histórico.', 'Menu removed from history.', 'Carta eliminada del historial.')
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Não foi possível excluir a carta.');
    }
  };

  const handleDownloadCartaPdf = async (carta: SavedCartaItem) => {
    if (downloadingCartaId) return;
    setDownloadingCartaId(carta.id);
    try {
      const { tpl, items } = resolveCartaBlends(carta);
      let clientLogoDataUrl: string | null = null;
      try {
        clientLogoDataUrl = localStorage.getItem('talcha_carta_client_logo') || null;
      } catch {}

      await pdf.downloadCartaPdf({
        establishmentName: carta.establishmentName || userProfile?.company || carta.name,
        businessType: carta.businessType || 'Restaurante',
        audienceProfile: carta.audienceProfile || '',
        operatingHours: carta.operatingHours || '',
        menuHighlights: carta.menuHighlights || '',
        serviceFormat: carta.serviceFormat || '',
        cartaTitle: carta.cartaTitle || tpl?.title || carta.name,
        cartaSubtitle: tpl?.subtitle || '',
        strategicRationale: tpl?.strategicRationale || '',
        items,
        dicasHarmonizacao: carta.dicasHarmonizacao || {},
        language,
        theme: 'editorial',
        mode: 'executive',
        clientLogoDataUrl,
      });
      showFeedback(
        'success',
        localize(
          `PDF oficial de "${carta.name}" gerado.`,
          `Official PDF for "${carta.name}" downloaded.`,
          `PDF oficial de "${carta.name}" generado.`
        )
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Erro ao gerar PDF da carta.');
    } finally {
      setDownloadingCartaId(null);
    }
  };

  const isCartaApproved = useCallback(
    (carta: SavedCartaItem): boolean => {
      if (carta.statusProposta === 'aprovada') return true;
      const matched = findMatchingProposalForCarta(carta, proposals);
      return matched?.status === 'concluido';
    },
    [proposals]
  );

  const firstApprovedCarta = useMemo(
    () => cartas.find((c) => isCartaApproved(c)) || null,
    [cartas, isCartaApproved]
  );

  const firstApprovedProposal = useMemo(
    () => proposals.find((p) => p.status === 'concluido') || null,
    [proposals]
  );

  const handleDownloadCertificadoCarta = async (
    carta?: SavedCartaItem | null,
    fallbackProposal?: CommercialProposalItem | null
  ) => {
    const targetId = carta?.id || fallbackProposal?.id || 'global-cert';
    if (downloadingCertId) return;
    setDownloadingCertId(targetId);
    try {
      const resolvedBlends = carta ? resolveCartaBlends(carta).items : [];
      const blendNames =
        resolvedBlends.length > 0
          ? resolvedBlends.map((it) => it.blend?.name).filter((n): n is string => Boolean(n))
          : Array.isArray(carta?.blends)
            ? carta.blends
            : [];
      let clientLogoDataUrl: string | null = null;
      try {
        clientLogoDataUrl = localStorage.getItem('talcha_carta_client_logo') || null;
      } catch {}

      const venue =
        carta?.establishmentName ||
        fallbackProposal?.company ||
        userProfile?.company ||
        establishmentTitle;
      const cartaLabel =
        carta?.cartaTitle ||
        carta?.name ||
        fallbackProposal?.recommendedTeaName ||
        'Carta Oficial de Chás Especiais Talchá';

      const { verificationCode } = await downloadCertificadoExcelenciaPdf({
        establishmentName: venue,
        partnerName: userProfile?.displayName || user?.name || user?.displayName || undefined,
        cartaName: cartaLabel,
        segment: carta?.businessType || 'Alta Gastronomia & Hospitalidade',
        blends: blendNames,
        blendsCount: carta?.itemCount || blendNames.length || 4,
        approvedAt:
          carta?.updatedAt ||
          fallbackProposal?.updatedAt ||
          carta?.createdAt ||
          new Date().toISOString(),
        certificateId: targetId,
        clientLogoDataUrl,
        language,
      });

      showFeedback(
        'success',
        localize(
          `Certificado "Parceiro Talchá de Excelência" gerado (${verificationCode}).`,
          `Certificate "Talchá Partner of Excellence" downloaded (${verificationCode}).`,
          `Certificado "Socio Talchá de Excelencia" generado (${verificationCode}).`
        )
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Erro ao gerar o Certificado de Excelência.');
    } finally {
      setDownloadingCertId(null);
    }
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Commercial Proposal Firestore Actions
  // ───────────────────────────────────────────────────────────────────────────
  const startEditProposal = (lead: CommercialProposalItem) => {
    setEditingProposalId(lead.id);
    setEditQty(lead.estimatedQuantity || '');
    setEditNotes(lead.notes || '');
  };

  const handleSaveProposalEdit = async (lead: CommercialProposalItem) => {
    if (savingProposal) return;
    setSavingProposal(true);

    const nextQty = storage.sanitizeText(editQty, 120, '');
    const nextNotes = storage.sanitizeText(editNotes, 1000, '');
    const nowIso = new Date().toISOString();

    try {
      if (firebaseUser && firebaseUser.emailVerified && lead.source === 'cloud') {
        const path = `b2b_leads/${lead.id}`;
        try {
          await firebase.updateDoc(firebase.doc(firebase.db, 'b2b_leads', lead.id), {
            name: storage.sanitizeText(lead.name, 120, 'Parceiro B2B'),
            company: storage.sanitizeText(lead.company, 150, 'Estabelecimento'),
            role: storage.sanitizeText(lead.role, 100, 'Responsável'),
            whatsapp: storage.sanitizeText(lead.whatsapp, 40, '000000'),
            email: storage.sanitizeText(
              lead.email || firebaseUser.email || 'contato@empresa.com',
              160,
              'contato@empresa.com'
            ),
            city: storage.sanitizeText(lead.city, 100, ''),
            estimatedQuantity: nextQty,
            interestType: lead.interestType,
            recommendedTeaName: storage.sanitizeText(lead.recommendedTeaName, 160, ''),
            notes: nextNotes,
            updatedAt: firebase.serverTimestamp(),
          });
        } catch (err) {
          firebase.handleFirestoreError(err, firebase.OperationType.UPDATE, path);
        }
      }

      try {
        const key = storage.getLeadsStorageKey();
        const existing = storage.getLeads();
        const updated = existing.map((item: any) =>
          item.id === lead.id
            ? { ...item, estimatedQuantity: nextQty, notes: nextNotes, updatedAt: nowIso }
            : item
        );
        localStorage.setItem(key, JSON.stringify(updated));
      } catch {}

      setProposals((prev) =>
        prev.map((p) =>
          p.id === lead.id
            ? { ...p, estimatedQuantity: nextQty, notes: nextNotes, updatedAt: nowIso }
            : p
        )
      );
      setEditingProposalId(null);
      showFeedback(
        'success',
        localize(
          'Observações da proposta atualizadas no Firestore.',
          'Proposal notes updated in Firestore.',
          'Notas de la propuesta actualizadas.'
        )
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Sem permissão para atualizar esta proposta.');
    } finally {
      setSavingProposal(false);
    }
  };

  const handleAdminStatusChange = async (lead: CommercialProposalItem, nextStatus: LeadStatus) => {
    if (user?.role !== 'admin' || updatingStatusId) return;
    setUpdatingStatusId(lead.id);
    const nowIso = new Date().toISOString();

    try {
      if (firebaseUser && firebaseUser.emailVerified && lead.source === 'cloud') {
        const path = `b2b_leads/${lead.id}`;
        try {
          await firebase.updateDoc(firebase.doc(firebase.db, 'b2b_leads', lead.id), {
            status: nextStatus,
            updatedAt: firebase.serverTimestamp(),
          });
        } catch (err) {
          firebase.handleFirestoreError(err, firebase.OperationType.UPDATE, path);
        }
      }

      try {
        const key = storage.getLeadsStorageKey();
        const existing = storage.getLeads();
        const updated = existing.map((item: any) =>
          item.id === lead.id ? { ...item, status: nextStatus, updatedAt: nowIso } : item
        );
        localStorage.setItem(key, JSON.stringify(updated));
      } catch {}

      setProposals((prev) =>
        prev.map((p) => (p.id === lead.id ? { ...p, status: nextStatus, updatedAt: nowIso } : p))
      );
      showFeedback(
        'success',
        localize(
          `Status da proposta "${lead.company}" atualizado.`,
          `Proposal status for "${lead.company}" updated.`,
          `Estado de propuesta actualizado.`
        )
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Não foi possível atualizar o status no Firestore.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDeleteProposal = async (lead: CommercialProposalItem) => {
    try {
      if (firebaseUser && firebaseUser.emailVerified && lead.source === 'cloud') {
        const path = `b2b_leads/${lead.id}`;
        try {
          await firebase.deleteDoc(firebase.doc(firebase.db, 'b2b_leads', lead.id));
        } catch (err) {
          firebase.handleFirestoreError(err, firebase.OperationType.DELETE, path);
        }
      }

      try {
        const key = storage.getLeadsStorageKey();
        const filtered = storage.getLeads().filter((item: any) => item.id !== lead.id);
        localStorage.setItem(key, JSON.stringify(filtered));
      } catch {}

      if (typeof authenticatedFetch === 'function') {
        authenticatedFetch(`/api/leads/${encodeURIComponent(lead.id)}`, {
          method: 'DELETE',
        }).catch(() => {});
      }

      setProposals((prev) => prev.filter((p) => p.id !== lead.id));
      setConfirmDeleteProposalId(null);
      showFeedback(
        'success',
        localize(
          'Solicitação comercial removida.',
          'Commercial request removed.',
          'Solicitud comercial eliminada.'
        )
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Não foi possível remover a proposta.');
    }
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Derived KPIs, Proposal-to-Carta Correlation & Filtered Lists
  // ───────────────────────────────────────────────────────────────────────────
  const establishmentTitle = useMemo(() => {
    if (userProfile?.company?.trim()) return userProfile.company.trim();
    const firstWithName = cartas.find((c) => c.establishmentName?.trim());
    if (firstWithName?.establishmentName) return firstWithName.establishmentName;
    const firstProposal = proposals.find((p) => p.company?.trim());
    if (firstProposal?.company) return firstProposal.company;
    return user?.displayName || localize('Seu Estabelecimento B2B', 'Your B2B Venue', 'Su Establecimiento B2B');
  }, [userProfile, cartas, proposals, user, localize]);

  const segments = useMemo(() => {
    const s = new Set<string>();
    cartas.forEach((c) => {
      if (c.businessType) s.add(c.businessType);
    });
    return Array.from(s);
  }, [cartas]);

  const kpis = useMemo(() => {
    const pendingCount = proposals.filter((p) => p.status === 'novo').length;
    const inReviewCount = proposals.filter((p) => p.status === 'em_atendimento').length;
    const approvedCount = proposals.filter((p) => p.status === 'concluido').length;
    const totalBlends = cartas.reduce((acc, c) => acc + (Number(c.itemCount) || 0), 0);
    const cloudCartasCount = cartas.filter((c) => c.source === 'cloud').length;
    return {
      cartasCount: cartas.length,
      cloudCartasCount,
      proposalsCount: proposals.length,
      pendingCount,
      inReviewCount,
      approvedCount,
      totalBlends,
    };
  }, [cartas, proposals]);

  const revenueTrend = useMemo(() => {
    const loc = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR';
    return buildMonthlyRevenueTrend(cartas, loc);
  }, [cartas, language]);

  const currentMonthlyPotential =
    revenueTrend.length > 0
      ? revenueTrend[revenueTrend.length - 1].receitaPotencialMensal
      : 0;
  const currentMonthlyGrossProfit = Math.round(
    currentMonthlyPotential * TALCHA_GROSS_MARGIN_RATE
  );

  const formatBrlCurrency = useCallback((value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    }).format(value);
  }, []);

  const formatBrlAxis = useCallback((value: number) => {
    if (value >= 1000) {
      const k = value / 1000;
      return `R$ ${Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')}k`;
    }
    return `R$ ${Math.round(value)}`;
  }, []);

  const latestProposal = useMemo(() => proposals[0] || null, [proposals]);

  const getCartaEffectiveStatusSearchText = useCallback(
    (c: SavedCartaItem): string => {
      const matched = findMatchingProposalForCarta(c, proposals);
      const statusTokens: string[] = [];
      if (c.statusProposta) {
        statusTokens.push(
          c.statusProposta,
          c.statusProposta.replace(/_/g, ' '),
          c.statusProposta === 'aprovada'
            ? 'aprovada approved aprobada'
            : c.statusProposta === 'em_analise'
            ? 'em analise under review en analisis'
            : 'pendente pending pendiente'
        );
      }
      if (matched) {
        const meta = getStatusMeta(matched.status, localize);
        const ptMeta = getStatusMeta(matched.status, (pt) => pt);
        statusTokens.push(meta.label, ptMeta.label, matched.status);
      } else if (!c.statusProposta) {
        statusTokens.push(
          localize('Sem proposta', 'No proposal', 'Sin propuesta'),
          'sem proposta'
        );
      }
      return normalizeStr(statusTokens.join(' '));
    },
    [proposals, localize]
  );

  const filteredCartas = useMemo(() => {
    const q = normalizeStr(cartaSearch);
    return cartas.filter((c) => {
      if (cartaSegmentFilter !== 'all' && c.businessType !== cartaSegmentFilter) return false;
      if (!q) return true;
      return (
        normalizeStr(c.name).includes(q) ||
        normalizeStr(c.establishmentName).includes(q) ||
        normalizeStr(c.businessType).includes(q) ||
        normalizeStr(c.menuHighlights).includes(q) ||
        getCartaEffectiveStatusSearchText(c).includes(q)
      );
    });
  }, [cartas, cartaSearch, cartaSegmentFilter, getCartaEffectiveStatusSearchText]);

  const filteredProposals = useMemo(() => {
    const q = proposalSearch.trim().toLowerCase();
    return proposals.filter((p) => {
      if (proposalStatusFilter !== 'all' && p.status !== proposalStatusFilter) {
        return false;
      }
      if (proposalTypeFilter !== 'all' && p.interestType !== proposalTypeFilter) return false;
      if (!q) return true;
      return (
        p.company.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.recommendedTeaName || '').toLowerCase().includes(q) ||
        (p.city || '').toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q)
      );
    });
  }, [proposals, proposalSearch, proposalStatusFilter, proposalTypeFilter]);

  const handleExportHistoryCsv = useCallback(() => {
    const rowsToExport = filteredCartas.length > 0 ? filteredCartas : cartas;
    if (rowsToExport.length === 0) {
      showFeedback(
        'error',
        localize(
          'Nenhuma carta de chá disponível para exportar.',
          'No tea menus available to export.',
          'Ninguna carta de té disponible para exportar.'
        )
      );
      return;
    }

    const escapeCell = (value: unknown) => {
      let str = String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
      if (/^[=+\-@\t]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'ID do Documento',
      'Nome da Carta',
      'Estabelecimento',
      'Segmento',
      'Formato de Serviço',
      'Qtd. Blends',
      'Blends Selecionados',
      'Status da Proposta',
      'Origem',
      'Data de Criação',
      'Última Atualização',
      'Observações',
    ];

    const lines = [
      headers.map(escapeCell).join(','),
      ...rowsToExport.map((carta) => {
        const matchedProposal = findMatchingProposalForCarta(carta, proposals);
        let statusLabel = localize('Sem Proposta', 'No Proposal', 'Sin Propuesta');
        if (carta.statusProposta === 'aprovada' || matchedProposal?.status === 'concluido') {
          statusLabel = localize('Aprovada', 'Approved', 'Aprobada');
        } else if (
          carta.statusProposta === 'em_analise' ||
          matchedProposal?.status === 'em_atendimento'
        ) {
          statusLabel = localize('Em Análise', 'Under Review', 'En Análisis');
        } else if (carta.statusProposta === 'pendente' || matchedProposal?.status === 'novo') {
          statusLabel = localize('Pendente', 'Pending', 'Pendiente');
        }

        const resolved = resolveCartaBlends(carta);
        const blendsText =
          Array.isArray(carta.blends) && carta.blends.length > 0
            ? carta.blends.join('; ')
            : resolved.items.map((item) => item.name).join('; ');

        return [
          carta.id,
          carta.name,
          carta.establishmentName || establishmentTitle || '',
          carta.businessType || '',
          carta.serviceFormat || '',
          carta.itemCount || resolved.items.length || 0,
          blendsText,
          statusLabel,
          carta.source === 'cloud' ? 'Firestore' : 'Local',
          formatDateTime(carta.createdAt || carta.savedAt || carta.updatedAt, language),
          formatDateTime(carta.updatedAt || carta.savedAt || carta.createdAt, language),
          carta.menuHighlights || '',
        ]
          .map(escapeCell)
          .join(',');
      }),
    ];

    try {
      const csvContent = '\uFEFF' + lines.join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `talcha_historico_cartas_${dateStamp}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showFeedback(
        'success',
        localize(
          `Histórico exportado em CSV (${rowsToExport.length} ${rowsToExport.length === 1 ? 'carta' : 'cartas'}).`,
          `History exported to CSV (${rowsToExport.length} menus).`,
          `Historial exportado en CSV (${rowsToExport.length} cartas).`
        )
      );
    } catch {
      showFeedback(
        'error',
        localize(
          'Não foi possível gerar o arquivo CSV.',
          'Failed to generate CSV file.',
          'No se pudo generar el archivo CSV.'
        )
      );
    }
  }, [
    cartas,
    establishmentTitle,
    filteredCartas,
    language,
    localize,
    proposals,
    resolveCartaBlends,
    showFeedback,
  ]);

  const handleExportFinancialReportPdf = useCallback(async () => {
    if (exportingFinancialPdf) return;
    setExportingFinancialPdf(true);
    try {
      let clientLogoDataUrl: string | null = null;
      try {
        clientLogoDataUrl = localStorage.getItem('talcha_carta_client_logo') || null;
      } catch {}

      const suggestedCupsPerDay = Math.max(
        20,
        Math.min(90, kpis.cartasCount * 12 + kpis.totalBlends * 2)
      );

      // Build live blend profiles from the establishment's saved cartas & catalog
      const blendNamesSet = new Set<string>();
      const blendProfilesFromCartas: Array<{
        name: string;
        category?: string;
        costPerCupBrl: number;
        suggestedPriceBrl: number;
        netProfitPerCupBrl: number;
        marginPct: number;
        monthlyCups: number;
        monthlyRevenueBrl: number;
        monthlyProfitBrl: number;
        profitSharePct?: number;
      }> = [];

      cartas.forEach((carta) => {
        const resolved = resolveCartaBlends(carta);
        resolved.items.forEach((item: any) => {
          const bName = String(item?.blend?.name || item?.name || '').trim();
          if (!bName || blendNamesSet.has(bName.toLowerCase())) return;
          blendNamesSet.add(bName.toLowerCase());
          const cat = String(item?.blend?.category || 'Blend Especial');
          const catLow = cat.toLowerCase();
          const isPremium =
            catLow.includes('preto') ||
            catLow.includes('branco') ||
            bName.toLowerCase().includes('cherry') ||
            bName.toLowerCase().includes('earl');
          const cost = isPremium ? 1.55 : 1.4;
          const price = isPremium ? 19 : 16;
          const prep = 0.75;
          const net = Math.max(1, price - cost - prep);
          const cups = isPremium ? 175 : 135;
          blendProfilesFromCartas.push({
            name: bName,
            category: cat,
            costPerCupBrl: cost,
            suggestedPriceBrl: price,
            netProfitPerCupBrl: net,
            marginPct: (net / price) * 100,
            monthlyCups: cups,
            monthlyRevenueBrl: Math.round(cups * price),
            monthlyProfitBrl: Math.round(cups * net),
          });
        });
      });

      blendProfilesFromCartas.sort((a, b) => b.monthlyProfitBrl - a.monthlyProfitBrl);
      const totProf = blendProfilesFromCartas.reduce((s, b) => s + b.monthlyProfitBrl, 0) || 1;
      const normalizedBlendProfiles = blendProfilesFromCartas.map((b) => ({
        ...b,
        profitSharePct: (b.monthlyProfitBrl / totProf) * 100,
      }));

      const { fileName, reportCode } = await downloadRelatorioFinanceiroEstabelecimentoPdf({
        establishmentName: establishmentTitle,
        partnerName: userProfile?.displayName || user?.name || user?.displayName || undefined,
        segment: segments[0] || 'Hospitalidade & Alta Gastronomia',
        city: userProfile?.city || undefined,
        language,
        clientLogoDataUrl,
        cartasCount: kpis.cartasCount,
        totalBlends: kpis.totalBlends,
        approvedProposalsCount: kpis.approvedCount,
        pendingProposalsCount: kpis.pendingCount,
        inReviewProposalsCount: kpis.inReviewCount,
        monthlyPotentialRevenue: currentMonthlyPotential,
        monthlyGrossProfit: currentMonthlyGrossProfit,
        cupsPerDay: suggestedCupsPerDay,
        operatingDaysPerMonth: 30,
        ticketPriceBrl: 16,
        fixedMonthlyOverheadBrl: 650,
        horizonMonths: 12,
        revenueTrend,
        blendProfiles:
          normalizedBlendProfiles.length >= 3 ? normalizedBlendProfiles : undefined,
        cartas: cartas.slice(0, 6).map((c) => {
          const matched = findMatchingProposalForCarta(c, proposals);
          const statusLabel =
            c.statusProposta === 'aprovada' || matched?.status === 'concluido'
              ? localize('Aprovada', 'Approved', 'Aprobada')
              : c.statusProposta === 'em_analise' || matched?.status === 'em_atendimento'
                ? localize('Em Análise', 'Under Review', 'En Análisis')
                : localize('Pendente', 'Pending', 'Pendiente');
          return {
            name: c.name,
            businessType: c.businessType,
            itemCount: c.itemCount,
            statusLabel,
          };
        }),
        proposals: proposals.slice(0, 5).map((p) => ({
          company: p.company,
          statusLabel: getStatusMeta(p.status, localize).label,
          interestLabel: p.interestType,
          estimatedQuantity: p.estimatedQuantity,
        })),
        sourceContextLabel: localize(
          'Portal B2B · Dashboard do Estabelecimento',
          'B2B Portal · Establishment Dashboard',
          'Portal B2B · Panel del Establecimiento'
        ),
      });

      showFeedback(
        'success',
        localize(
          `Relatório completo de rentabilidade exportado em PDF (${reportCode}).`,
          `Full profitability & margin PDF report downloaded (${fileName}).`,
          `Informe completo de rentabilidad exportado en PDF (${reportCode}).`
        )
      );
    } catch (err: any) {
      showFeedback(
        'error',
        err?.message ||
          localize(
            'Não foi possível gerar o relatório em PDF.',
            'Failed to generate PDF report.',
            'No se pudo generar el informe en PDF.'
          )
      );
    } finally {
      setExportingFinancialPdf(false);
    }
  }, [
    cartas,
    currentMonthlyGrossProfit,
    currentMonthlyPotential,
    establishmentTitle,
    exportingFinancialPdf,
    kpis,
    language,
    localize,
    proposals,
    resolveCartaBlends,
    revenueTrend,
    segments,
    showFeedback,
    user,
    userProfile,
  ]);

  // If Auth isn't ready yet on compact view or no logged-in user on compact view, do not clutter Landing
  if (!isAuthReady) {
    if (variant === 'compact') return null;
    return (
      <div
        id="talcha-dashboard-estabelecimento-scope"
        role="status"
        aria-label={localize('Carregando painel do estabelecimento...', 'Loading establishment dashboard...', 'Cargando panel...')}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse"
      >
        <div className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-[#EDE3D5] dark:bg-[#2E251D] shrink-0" />
              <div className="space-y-2">
                <div className="h-3 w-44 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
                <div className="h-6 w-60 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 rounded-xl bg-[#EDE3D5] dark:bg-[#2E251D]" />
              <div className="h-9 w-32 rounded-xl bg-[#E5DACB] dark:bg-[#352C23]" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/80 dark:bg-[#221C17] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="h-3.5 w-24 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
                  <div className="h-6 w-8 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
                </div>
                <div className="h-3 w-36 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    if (variant === 'compact') return null;
    return (
      <div id="talcha-dashboard-estabelecimento-scope" className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#8B2635]/10 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
            {localize('Dashboard do Estabelecimento', 'Establishment Dashboard', 'Panel del Establecimiento')}
          </h3>
          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] max-w-md mx-auto">
            {localize(
              'Faça login com sua conta autenticada para carregar suas cartas de chá salvas no Firestore e o status das propostas comerciais.',
              'Sign in with your authenticated account to load your saved Firestore tea menus and commercial proposal status.',
              'Inicia sesión para cargar tus cartas de té en Firestore y el estado de tus propuestas.'
            )}
          </p>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer"
          >
            {localize('Entrar no Portal B2B', 'Sign In to B2B Portal', 'Ingresar al Portal B2B')}
          </button>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Reusable Quick Commercial Proposal Status Strip (Pendente / Em Análise / Aprovada)
  // ───────────────────────────────────────────────────────────────────────────
  const renderQuickProposalStatusOverview = (isCompactView = false) => {
    const stages = [
      {
        id: 'novo' as LeadStatus,
        label: localize('Pendente', 'Pending', 'Pendiente'),
        count: kpis.pendingCount,
        sublabel: localize('Aguardando análise', 'Awaiting review', 'Esperando análisis'),
        icon: Hourglass,
        accentText: 'text-[#8B2635] dark:text-[#F099A5]',
        activeRing: 'border-[#8B2635] bg-[#8B2635]/8 dark:bg-[#8B2635]/18',
      },
      {
        id: 'em_atendimento' as LeadStatus,
        label: localize('Em Análise', 'Under Review', 'En Análisis'),
        count: kpis.inReviewCount,
        sublabel: localize('Consultor avaliando mix', 'Advisor reviewing mix', 'Consultor evaluando'),
        icon: Clock,
        accentText: 'text-[#8F5F14] dark:text-[#F2C374]',
        activeRing: 'border-[#C68A36] bg-[#C68A36]/10 dark:bg-[#C68A36]/18',
      },
      {
        id: 'concluido' as LeadStatus,
        label: localize('Aprovada', 'Approved', 'Aprobada'),
        count: kpis.approvedCount,
        sublabel: localize('Condições liberadas', 'Terms approved', 'Condiciones aprobadas'),
        icon: BadgeCheck,
        accentText: 'text-[#235428] dark:text-[#7FE08A]',
        activeRing: 'border-[#2E6B34] bg-[#2E6B34]/10 dark:bg-[#2E6B34]/18',
      },
    ];

    const totalProposals = kpis.proposalsCount;
    const pendingPct = totalProposals > 0 ? Math.round((kpis.pendingCount / totalProposals) * 100) : 0;
    const inReviewPct = totalProposals > 0 ? Math.round((kpis.inReviewCount / totalProposals) * 100) : 0;
    const approvedPct = totalProposals > 0 ? Math.max(0, 100 - pendingPct - inReviewPct) : 0;

    return (
      <section
        aria-labelledby="quick-proposal-status-heading"
        className={
          isCompactView
            ? 'pb-5 border-b border-[#EDE3D5] dark:border-[#2E251D]'
            : 'rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6'
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#EDE3D5] dark:border-[#2E251D]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#C68A36]">
              {localize('Visualização Rápida Comercial', 'Quick Commercial Status', 'Vista Rápida Comercial')}
            </div>
            <h3
              id="quick-proposal-status-heading"
              className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
            >
              {localize(
                'Status da Proposta Comercial',
                'Commercial Proposal Status',
                'Estado de la Propuesta Comercial'
              )}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {latestProposal && (
              <span className="text-xs text-[#5C564D] dark:text-[#C7BFB2]">
                {localize('Última solicitação:', 'Latest request:', 'Última solicitud:')}{' '}
                <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                  {getStatusMeta(latestProposal.status, localize).label}
                </strong>
                {' · '}
                <span className="tabular-nums">{formatDateShort(latestProposal.createdAt, language)}</span>
              </span>
            )}
            {(firstApprovedCarta || firstApprovedProposal) && (
              <button
                type="button"
                onClick={() => handleDownloadCertificadoCarta(firstApprovedCarta, firstApprovedProposal)}
                disabled={Boolean(downloadingCertId)}
                className="px-3.5 py-1.5 rounded-xl border border-[#C68A36] bg-[#C68A36]/12 hover:bg-[#C68A36]/22 text-[#8F5F14] dark:text-[#F3D78E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Award className="w-3.5 h-3.5 text-[#C68A36]" />
                <span>
                  {downloadingCertId
                    ? localize('Gerando Certificado...', 'Generating Certificate...', 'Generando...')
                    : localize('Certificado de Excelência', 'Certificate of Excellence', 'Certificado de Excelencia')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenLeadModal('proposta')}
              className="px-3.5 py-1.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{localize('Solicitar Proposta', 'Request Proposal', 'Solicitar Propuesta')}</span>
            </button>
          </div>
        </div>

        {/* Visual Pipeline Progress Bar across Pendente / Em Análise / Aprovada */}
        {loading ? (
          <div className="pt-3.5 space-y-2 animate-pulse">
            <div className="h-2 w-full rounded-full bg-[#EDE3D5] dark:bg-[#2E251D]" />
            <div className="flex items-center justify-between">
              <div className="h-3 w-48 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
              <div className="h-3 w-24 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
            </div>
          </div>
        ) : (
          totalProposals > 0 && (
            <div className="pt-3.5 space-y-1.5">
              <div className="h-2 w-full rounded-full overflow-hidden bg-[#EDE3D5] dark:bg-[#2E251D] flex">
                {kpis.pendingCount > 0 && (
                  <div
                    style={{ width: `${pendingPct}%` }}
                    className="h-full bg-[#8B2635] transition-all duration-300"
                    title={`${localize('Pendente', 'Pending', 'Pendiente')}: ${kpis.pendingCount}`}
                  />
                )}
                {kpis.inReviewCount > 0 && (
                  <div
                    style={{ width: `${inReviewPct}%` }}
                    className="h-full bg-[#C68A36] transition-all duration-300"
                    title={`${localize('Em Análise', 'Under Review', 'En Análisis')}: ${kpis.inReviewCount}`}
                  />
                )}
                {kpis.approvedCount > 0 && (
                  <div
                    style={{ width: `${approvedPct}%` }}
                    className="h-full bg-[#2E6B34] transition-all duration-300"
                    title={`${localize('Aprovada', 'Approved', 'Aprobada')}: ${kpis.approvedCount}`}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                <span>
                  {localize(
                    `${totalProposals} proposta(s) comercial(is) vinculada(s) à conta`,
                    `${totalProposals} commercial proposal(s) linked to account`,
                    `${totalProposals} propuesta(s) comercial(es) vinculada(s)`
                  )}
                </span>
                <span>
                  {kpis.approvedCount > 0
                    ? `${approvedPct}% ${localize('aprovada(s)', 'approved', 'aprobada(s)')}`
                    : kpis.inReviewCount > 0
                    ? `${kpis.inReviewCount} ${localize('em análise comercial', 'under review', 'en análisis')}`
                    : `${kpis.pendingCount} ${localize('pendente(s)', 'pending', 'pendiente(s)')}`}
                </span>
              </div>
            </div>
          )
        )}

        {/* 3-Stage Status Pipeline Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
          {stages.map((st) => {
            const IconComp = st.icon;
            const isSelected = !isCompactView && proposalStatusFilter === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  if (isCompactView && onOpenFullDashboard) {
                    (globalThis as any).__TALCHA_DASHBOARD_INIT_STATE__ = {
                      tab: 'propostas',
                      statusFilter: st.id,
                    };
                    onOpenFullDashboard();
                    return;
                  }
                  setActiveTab('propostas');
                  setProposalStatusFilter((curr) => (curr === st.id ? 'all' : st.id));
                }}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  isSelected
                    ? st.activeRing
                    : isCompactView
                    ? 'border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/80 dark:bg-[#221C17] hover:border-[#C68A36]/70'
                    : 'border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/60 dark:bg-[#221C17] hover:border-[#C68A36]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${st.accentText}`}>
                    <IconComp className="w-4 h-4 shrink-0" />
                    <span>{st.label}</span>
                  </span>
                  {loading ? (
                    <span className="h-7 w-9 rounded-md bg-[#E5DACB] dark:bg-[#352C23] animate-pulse inline-block" />
                  ) : (
                    <span className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                      {st.count}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-[#6E6659] dark:text-[#A89E90]">
                  {st.sublabel}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Compact View (Rendered automatically on Home when logged-in Auth user detected)
  // ───────────────────────────────────────────────────────────────────────────
  if (variant === 'compact') {
    return (
      <section
        id="talcha-dashboard-estabelecimento-scope"
        aria-label={localize('Dashboard do Estabelecimento', 'Establishment Dashboard')}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 space-y-5"
      >
        {/* Authenticated Establishment Header Bar */}
        <div className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#8B2635]/10 dark:bg-[#8B2635]/20 border border-[#8B2635]/20 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                  <span>{localize('Dashboard do Estabelecimento', 'Establishment Dashboard', 'Panel del Establecimiento')}</span>
                  <span aria-hidden="true" className="text-[#C68A36]">·</span>
                  <span className="text-[#235428] dark:text-[#7FE08A]">
                    {localize('Conectado via Auth & Firestore', 'Connected via Auth & Firestore', 'Conectado a Firestore')}
                  </span>
                </div>
                <h2 className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate mt-0.5">
                  {establishmentTitle}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportFinancialReportPdf}
                disabled={loading || exportingFinancialPdf}
                aria-label={localize(
                  'Exportar relatório executivo de rentabilidade e margens em PDF',
                  'Export executive profitability and margin report as PDF',
                  'Exportar informe de rentabilidad y márgenes en PDF'
                )}
                className="px-3.5 py-2 rounded-xl border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5 text-[#C68A36]" />
                <span>
                  {exportingFinancialPdf
                    ? localize('Gerando PDF...', 'Generating PDF...', 'Generando...')
                    : localize('Relatório PDF', 'PDF Report', 'Informe PDF')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => loadDashboardData()}
                disabled={loading}
                className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
              </button>

              {onOpenFullDashboard && (
                <button
                  type="button"
                  onClick={onOpenFullDashboard}
                  className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{localize('Abrir Dashboard Completo', 'Open Full Dashboard', 'Abrir Panel Completo')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Global Search Bar (Compact Home Dashboard) */}
          <GlobalDashboardSearchBar
            query={globalSearchQuery}
            onQueryChange={handleGlobalSearchChange}
            matchedOrdersCount={matchedOrdersCount}
            totalOrdersCount={totalOrdersCount}
            matchedBlendsCount={matchedCatalogBlends.length}
            totalBlendsCount={catalogProducts.length}
            language={language}
            compact={true}
            onJumpToOrders={() =>
              document.getElementById('dashboard-historico-pedidos-anchor')?.scrollIntoView({ behavior: 'smooth' })
            }
            onJumpToCatalog={() =>
              document.getElementById('dashboard-catalogo-blends-anchor')?.scrollIntoView({ behavior: 'smooth' })
            }
          />

          {/* Quick Commercial Proposal Status Strip (Pendente / Em Análise / Aprovada) */}
          {renderQuickProposalStatusOverview(true)}

          {/* Compact Table of Created Tea Menus (Data | Nome da Carta | Status da Proposta) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <h3 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                  {localize('Cartas de Chá Criadas (Firestore)', 'Created Tea Menus (Firestore)', 'Cartas de Té Creadas')}
                </h3>
                {!loading && cartas.length > 0 && cartaSearch.trim() !== '' && (
                  <span className="text-[11px] font-medium text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                    ({filteredCartas.length}/{cartas.length})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {cartas.length > 0 && (
                  <div className="relative min-w-[215px]">
                    <Search className="w-3.5 h-3.5 text-[#8A8072] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={cartaSearch}
                      onChange={(e) => setCartaSearch(e.target.value)}
                      aria-label={localize(
                        'Buscar cartas de chá por nome ou status da proposta',
                        'Search tea menus by name or proposal status',
                        'Buscar cartas de té por nombre o estado'
                      )}
                      placeholder={localize(
                        'Buscar por nome ou status...',
                        'Search by name or status...',
                        'Buscar por nombre o estado...'
                      )}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8072] focus:outline-none focus:border-[#8B2635]"
                    />
                  </div>
                )}
                {cartas.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportHistoryCsv}
                    className="text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] hover:text-[#8B2635] dark:hover:text-[#E88E9B] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{localize('Exportar Histórico', 'Export History', 'Exportar Historial')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenCarta()}
                  className="text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{localize('Nova Carta de Chá', 'New Tea Menu', 'Nueva Carta')}</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div
                role="status"
                aria-label={localize('Carregando cartas de chá do Firestore...', 'Loading tea menus from Firestore...', 'Cargando cartas de té...')}
                className="overflow-x-auto rounded-xl border border-[#E5DACB] dark:border-[#352C23]"
              >
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] dark:bg-[#221C17] border-b border-[#E5DACB] dark:border-[#352C23] text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90]">
                      <th className="py-2.5 px-4 whitespace-nowrap">{localize('Data', 'Date', 'Fecha')}</th>
                      <th className="py-2.5 px-4">{localize('Nome da Carta', 'Menu Name', 'Nombre de Carta')}</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">{localize('Status da Proposta', 'Proposal Status', 'Estado')}</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">{localize('Ação', 'Action', 'Acción')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D] bg-white dark:bg-[#1A1613] animate-pulse">
                    {[
                      { dateW: 'w-20', titleW: 'w-44', subW: 'w-28', statusW: 'w-24', actionW: 'w-28' },
                      { dateW: 'w-24', titleW: 'w-52', subW: 'w-32', statusW: 'w-28', actionW: 'w-28' },
                      { dateW: 'w-20', titleW: 'w-36', subW: 'w-24', statusW: 'w-24', actionW: 'w-28' },
                    ].map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`h-3.5 ${row.dateW} rounded bg-gray-200 dark:bg-neutral-800`} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-1.5">
                            <div className={`h-4 ${row.titleW} max-w-full rounded bg-gray-300 dark:bg-neutral-700`} />
                            <div className={`h-3 ${row.subW} max-w-full rounded bg-gray-200 dark:bg-neutral-800`} />
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`h-6 ${row.statusW} rounded-md bg-gray-200 dark:bg-neutral-800`} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className={`h-7 ${row.actionW} rounded-lg bg-gray-200 dark:bg-neutral-800 ml-auto`} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : cartas.length === 0 ? (
              <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                  {localize(
                    'Nenhuma carta de chás salva no seu histórico ainda. Crie a primeira carta personalizada para acompanhar suas propostas.',
                    'No saved tea menus yet. Create your first custom tea menu to track proposals.',
                    'Aún no hay cartas guardadas. Crea la primera carta para seguir tus propuestas.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenCarta()}
                  className="px-4 py-2 rounded-xl bg-[#8B2635] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {localize('Criar Primeira Carta', 'Create First Menu', 'Crear Primera Carta')}
                </button>
              </div>
            ) : filteredCartas.length === 0 ? (
              <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-dashed border-[#DFD2BF] dark:border-[#3A3027] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                  {localize(
                    'Nenhuma carta encontrada para o termo buscado. Tente outro nome ou status (Pendente, Em Análise, Aprovada).',
                    'No tea menus match your search. Try another menu name or proposal status.',
                    'Ninguna carta coincide con la búsqueda.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCartaSearch('');
                    setCartaSegmentFilter('all');
                  }}
                  className="px-3.5 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {localize('Limpar busca', 'Clear search', 'Limpiar búsqueda')}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E5DACB] dark:border-[#352C23]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] dark:bg-[#221C17] border-b border-[#E5DACB] dark:border-[#352C23] text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90]">
                      <th className="py-2.5 px-4 whitespace-nowrap">{localize('Data', 'Date', 'Fecha')}</th>
                      <th className="py-2.5 px-4">{localize('Nome da Carta', 'Menu Name', 'Nombre de Carta')}</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">{localize('Status da Proposta', 'Proposal Status', 'Estado')}</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">{localize('Ação', 'Action', 'Acción')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D] bg-white dark:bg-[#1A1613]">
                    {(cartaSearch.trim() ? filteredCartas : filteredCartas.slice(0, 5)).map((carta) => {
                      const matched = findMatchingProposalForCarta(carta, proposals);
                      const statusMeta = matched ? getStatusMeta(matched.status, localize) : null;
                      return (
                        <tr key={carta.id} className="hover:bg-[#FAF7F2]/70 dark:hover:bg-[#221C17]/70 transition-colors">
                          <td className="py-3 px-4 tabular-nums text-[#5C564D] dark:text-[#C7BFB2] whitespace-nowrap">
                            {formatDateShort(carta.updatedAt || carta.savedAt || carta.createdAt, language)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">{carta.name}</div>
                            <div className="text-[11px] text-[#70675A] dark:text-[#9E9487]">
                              {carta.businessType} · {carta.itemCount} blends
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {statusMeta && matched ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenFullDashboard) {
                                    (globalThis as any).__TALCHA_DASHBOARD_INIT_STATE__ = {
                                      tab: 'propostas',
                                      statusFilter: matched.status,
                                    };
                                    onOpenFullDashboard();
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${statusMeta.badgeClass}`}
                              >
                                {statusMeta.step === 3 ? (
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                ) : statusMeta.step === 2 ? (
                                  <Clock className="w-3.5 h-3.5" />
                                ) : (
                                  <Hourglass className="w-3.5 h-3.5" />
                                )}
                                <span>{statusMeta.label}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenLeadModal('proposta', carta.name)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>{localize('Sem proposta · Solicitar', 'No proposal · Request', 'Sin propuesta')}</span>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {isCartaApproved(carta) && (
                                <button
                                  type="button"
                                  disabled={downloadingCertId === carta.id}
                                  onClick={() => handleDownloadCertificadoCarta(carta, matched)}
                                  title={localize(
                                    'Baixar Certificado Parceiro Talchá de Excelência (PDF)',
                                    'Download Talchá Partner of Excellence Certificate (PDF)',
                                    'Descargar Certificado de Excelencia (PDF)'
                                  )}
                                  className="px-2.5 py-1 rounded-lg border border-[#C68A36] bg-[#C68A36]/12 hover:bg-[#C68A36]/22 text-[11px] font-semibold text-[#8F5F14] dark:text-[#F3D78E] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <Award className="w-3 h-3 text-[#C68A36]" />
                                  <span>
                                    {downloadingCertId === carta.id
                                      ? localize('Gerando...', 'Generating...', 'Generando...')
                                      : localize('Certificado', 'Certificate', 'Certificado')}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={loadingCuratorCartaId === carta.id}
                                onClick={() => handleOpenCartaInCurator(carta)}
                                className="px-3 py-1 rounded-lg bg-[#FAF7F2] dark:bg-[#221C17] border border-[#DFD2BF] dark:border-[#3A3027] hover:border-[#8B2635] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <PencilLine className="w-3 h-3 text-[#8B2635] dark:text-[#E88E9B]" />
                                <span>
                                  {loadingCuratorCartaId === carta.id
                                    ? localize('Carregando...', 'Loading...', 'Cargando...')
                                    : localize('Editar no Curador', 'Edit in Curator', 'Editar')}
                                </span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <HistoricoPedidosDashboard
          uid={firebaseUser?.uid || user?.uid}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          isAdmin={user?.role === 'admin'}
          establishmentName={establishmentTitle}
          requesterName={userProfile?.displayName || user?.name || user?.email || 'Parceiro B2B'}
          language={language}
          compact={true}
          loadingParent={loading}
          externalSearchQuery={globalSearchQuery}
          onMatchedCountChange={handleOrdersCountChange}
          onClearExternalSearch={() => handleGlobalSearchChange('')}
          onStatusFeedback={showFeedback}
          onOpenLeadModal={(interestType: string, recommendedTeaName?: string) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'proposta', recommendedTeaName)
          }
        />

        <CatalogoBlendsDashboardSection
          searchQuery={globalSearchQuery}
          onClearSearch={() => handleGlobalSearchChange('')}
          language={language}
          establishmentName={establishmentTitle}
          requesterName={userProfile?.displayName || user?.name || user?.email || 'Parceiro B2B'}
          compact={true}
          products={catalogProducts}
          onStatusFeedback={showFeedback}
          onOpenLeadModal={(interestType, recommendedTeaName) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'experimentar', recommendedTeaName)
          }
          onOpenFullCatalog={onOpenCatalog}
        />
      </section>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Full Dashboard View
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <div id="talcha-dashboard-estabelecimento-scope" className="mb-8 space-y-6">
      {/* ── Establishment Header & Session Bar ─────────────────────────────── */}
      <div className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#8B2635]/10 dark:bg-[#8B2635]/20 border border-[#8B2635]/20 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                <span>{localize('Dashboard do Estabelecimento', 'Establishment Dashboard', 'Panel del Establecimiento')}</span>
                <span aria-hidden="true" className="text-[#C68A36]">·</span>
                <span className="text-[#2E6B34] dark:text-[#7FE08A] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {user.role === 'admin'
                    ? localize('Admin Comercial', 'Commercial Admin', 'Admin Comercial')
                    : localize('Parceiro Verificado', 'Verified Partner', 'Socio Verificado')}
                </span>
                {firebaseUser && (
                  <>
                    <span aria-hidden="true" className="text-[#C68A36]">·</span>
                    <span className="text-[#5C564D] dark:text-[#C2B8AA] font-semibold">
                      {syncError
                        ? localize('Firestore (Fallback Local)', 'Firestore (Local Fallback)', 'Firestore (Caché Local)')
                        : localize('Conectado ao Firestore', 'Connected to Firestore', 'Conectado a Firestore')}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-1 truncate">
                {establishmentTitle}
              </h2>
              <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>{user.email}</span>
                {userProfile?.city && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C68A36]" />
                      {userProfile.city}
                    </span>
                  </>
                )}
                {lastSyncAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-[#8A8072] dark:text-[#8E8477]">
                      {localize('Sincronizado às', 'Synced at', 'Sincronizado')}{' '}
                      {new Date(lastSyncAt).toLocaleTimeString(
                        language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR',
                        { hour: '2-digit', minute: '2-digit' }
                      )}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadDashboardData()}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2B241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{localize('Sincronizar Firestore', 'Sync Firestore', 'Sincronizar')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportFinancialReportPdf}
              disabled={loading || exportingFinancialPdf}
              title={localize(
                'Exportar relatório completo de rentabilidade, margens e gráficos em PDF',
                'Export full profitability, margins & charts report in PDF',
                'Exportar informe completo de rentabilidad y márgenes en PDF'
              )}
              className="px-3.5 py-2 rounded-xl border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5 text-[#C68A36]" />
              <span>
                {exportingFinancialPdf
                  ? localize('Gerando PDF...', 'Generating PDF...', 'Generando PDF...')
                  : localize('Relatório Rentabilidade (PDF)', 'Profitability Report (PDF)', 'Informe Rentabilidad (PDF)')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportHistoryCsv}
              disabled={loading || cartas.length === 0}
              title={localize(
                'Exportar histórico de cartas de chá e status em CSV',
                'Export tea menu history and status to CSV',
                'Exportar historial de cartas y estado en CSV'
              )}
              className="px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2B241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
              <span>{localize('Exportar Histórico', 'Export History', 'Exportar Historial')}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCarta()}
              className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{localize('Nova Carta de Chá', 'New Tea Menu', 'Nueva Carta de Té')}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLeadModal('proposta')}
              className="px-4 py-2 rounded-xl border border-[#C68A36] bg-[#FAF7F2] dark:bg-[#241E18] hover:bg-[#F5EDE0] dark:hover:bg-[#2E261E] text-[#8B2635] dark:text-[#F2C374] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>{localize('Solicitar Proposta', 'Request Proposal', 'Solicitar Propuesta')}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1E1915] hover:bg-[#FAF7F2] dark:hover:bg-[#26201A] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={localize('Segurança & LGPD', 'Security & Privacy', 'Seguridad y Privacidad')}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A]" />
              <span className="hidden sm:inline">{localize('LGPD', 'Privacy', 'LGPD')}</span>
            </button>

            <button
              type="button"
              onClick={() => signOutSession('dashboard_logout')}
              className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1E1915] hover:bg-[#FDF2F2] dark:hover:bg-[#2E1A1C] text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{localize('Sair', 'Sign Out', 'Salir')}</span>
            </button>
          </div>
        </div>

        {/* Feedback / Sync Error Banners */}
        {actionFeedback && (
          <div
            className={`mt-4 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 ${
              actionFeedback.type === 'success'
                ? 'bg-[#2E6B34]/12 border border-[#2E6B34]/25 text-[#235428] dark:text-[#7FE08A]'
                : 'bg-[#8B2635]/10 border border-[#8B2635]/25 text-[#8B2635] dark:text-[#F099A5]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {actionFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              {actionFeedback.message}
            </span>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {syncError && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-[#C68A36]/12 border border-[#C68A36]/30 text-xs text-[#7D5211] dark:text-[#F2C374] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {localize(
                  `Sincronização parcial com o Firestore (${syncError}). Exibindo registros locais em cache.`,
                  `Partial Firestore sync (${syncError}). Showing cached local records.`,
                  `Sincronización parcial (${syncError}). Mostrando registros locales.`
                )}
              </span>
            </span>
            <button
              type="button"
              onClick={() => loadDashboardData()}
              className="font-semibold underline shrink-0 cursor-pointer"
            >
              {localize('Tentar novamente', 'Retry', 'Reintentar')}
            </button>
          </div>
        )}

        {firebaseUser && !firebaseUser.emailVerified && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-[#8B2635]/10 border border-[#8B2635]/25 text-xs text-[#8B2635] dark:text-[#F099A5] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {localize(
                'Confirme seu e-mail para habilitar a sincronização completa das cartas e propostas comerciais no Firestore.',
                'Verify your email to enable full Firestore sync for menus and commercial proposals.',
                'Verifica tu correo para habilitar la sincronización completa en Firestore.'
              )}
            </span>
          </div>
        )}
      </div>

      {/* ── Top Global Search Bar (Instant Filter: Order History + Catalog Blends) ── */}
      <GlobalDashboardSearchBar
        query={globalSearchQuery}
        onQueryChange={handleGlobalSearchChange}
        matchedOrdersCount={matchedOrdersCount}
        totalOrdersCount={totalOrdersCount}
        matchedBlendsCount={matchedCatalogBlends.length}
        totalBlendsCount={catalogProducts.length}
        language={language}
        onJumpToOrders={() => {
          setActiveTab('pedidos');
          setTimeout(() => {
            document.getElementById('dashboard-historico-pedidos-anchor')?.scrollIntoView({ behavior: 'smooth' });
          }, 40);
        }}
        onJumpToCatalog={() => {
          setActiveTab('catalogo');
          setTimeout(() => {
            document.getElementById('dashboard-catalogo-blends-anchor')?.scrollIntoView({ behavior: 'smooth' });
          }, 40);
        }}
      />

      {/* ── Visualização Rápida do Status da Proposta Comercial (Pendente / Em Análise / Aprovada) ── */}
      {!globalSearchQuery.trim() && renderQuickProposalStatusOverview(false)}

      {/* ── Segmented Section View Switcher ───────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={localize('Seções do estabelecimento', 'Establishment sections', 'Secciones')}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Visão Geral', 'Overview', 'Vista General')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cartas'}
            onClick={() => setActiveTab('cartas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
              activeTab === 'cartas'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Cartas de Chá', 'Tea Menus', 'Cartas de Té')} ({cartas.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cartas_cha'}
            onClick={() => setActiveTab('cartas_cha')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'cartas_cha'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Coleção cartas_cha (Tempo Real)', 'cartas_cha (Live)', 'cartas_cha (En Vivo)')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'propostas'}
            onClick={() => setActiveTab('propostas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
              activeTab === 'propostas'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Propostas Comerciais', 'Proposals', 'Propuestas')} ({proposals.length})
          </button>
          <button
            id="tab-dashboard-webhooks"
            type="button"
            role="tab"
            aria-selected={activeTab === 'webhooks'}
            onClick={() => setActiveTab('webhooks')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
              activeTab === 'webhooks'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Webhooks', 'Webhooks', 'Webhooks')}
            {webhooksCount > 0 ? ` (${webhooksCount})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pedidos'}
            onClick={() => setActiveTab('pedidos')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
              activeTab === 'pedidos'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Histórico de Pedidos', 'Order History', 'Historial de Pedidos')} ({globalSearchQuery.trim() ? matchedOrdersCount : totalOrdersCount})
            {lowStockCount > 0 && (
              <span
                className={`ml-1.5 font-bold ${
                  activeTab === 'pedidos'
                    ? 'text-[#FCE7B2]'
                    : criticalStockCount > 0
                    ? 'text-[#8B2635] dark:text-[#F3A1AD]'
                    : 'text-[#8F5F14] dark:text-[#F3D78E]'
                }`}
              >
                · {lowStockCount}{' '}
                {lowStockCount === 1
                  ? localize('alerta', 'alert', 'alerta')
                  : localize('alertas', 'alerts', 'alertas')}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'catalogo'}
            onClick={() => setActiveTab('catalogo')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
              activeTab === 'catalogo'
                ? 'bg-[#2E6B34] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Catálogo de Blends', 'Blend Catalog', 'Catálogo de Blends')} ({globalSearchQuery.trim() ? matchedCatalogBlends.length : catalogProducts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lembretes'}
            onClick={() => setActiveTab('lembretes')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'lembretes'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
            }`}
          >
            {localize('Lembretes Sazonais', 'Seasonal Alerts', 'Recordatorios')}
          </button>
        </div>

        <div className="text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
          {localize(
            `${kpis.cartasCount} cartas (${kpis.totalBlends} blends) · ${kpis.cloudCartasCount} no Firestore`,
            `${kpis.cartasCount} menus (${kpis.totalBlends} blends) · ${kpis.cloudCartasCount} in Firestore`,
            `${kpis.cartasCount} cartas (${kpis.totalBlends} blends) · ${kpis.cloudCartasCount} en Firestore`
          )}
        </div>
      </div>

      {/* ── Discreet failure alert banner for webhook deliveries or auto-runs ── */}
      {!failureBannerDismissed &&
        (failedDeliveriesCount > 0 || failedAutomationRun !== null) && (
          <div
            id="automation-failure-banner"
            role="status"
            className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">
                {failedDeliveriesCount > 0 && failedAutomationRun
                  ? localize(
                      `${failedDeliveriesCount} entrega(s) de webhook com falha e última execução automática (${failedAutomationRun.status === 'failed' ? 'falha' : 'parcial'}).`,
                      `${failedDeliveriesCount} failed webhook delivery(ies) and latest auto-run (${failedAutomationRun.status}).`,
                      `${failedDeliveriesCount} entrega(s) fallida(s) y última ejecución (${failedAutomationRun.status}).`
                    )
                  : failedDeliveriesCount > 0
                    ? localize(
                        `${failedDeliveriesCount} entrega(s) de webhook falharam recentemente.`,
                        `${failedDeliveriesCount} webhook delivery(ies) failed recently.`,
                        `${failedDeliveriesCount} entrega(s) de webhook fallaron recientemente.`
                      )
                    : localize(
                        `Última execução automática terminou com status "${failedAutomationRun?.status === 'failed' ? 'falha' : 'parcial'}".`,
                        `Latest auto-run finished with status "${failedAutomationRun?.status}".`,
                        `La última ejecución automática terminó con estado "${failedAutomationRun?.status}".`
                      )}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setWebhooksSubTab(failedDeliveriesCount > 0 ? 'diagnostics' : 'automacao');
                  setActiveTab('webhooks');
                  setTimeout(() => {
                    const el = document.getElementById(
                      failedDeliveriesCount > 0
                        ? 'webhook-restock-diagnostics-panel'
                        : 'automation-scheduler-panel'
                    );
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 80);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-800 hover:bg-amber-900 dark:bg-amber-700 dark:hover:bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white transition cursor-pointer"
              >
                <span>
                  {localize('Ver falhas & reenviar', 'Review & retry', 'Ver fallos y reenviar')}
                </span>
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={localize('Fechar aviso', 'Dismiss alert', 'Cerrar aviso')}
                onClick={() => setFailureBannerDismissed(true)}
                className="p-1 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-200/60 dark:hover:bg-amber-900/40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* ── Instant Global Search Results Dock (Shown immediately under top search bar when searching on Overview/other tabs) ── */}
      {globalSearchQuery.trim() !== '' &&
        activeTab !== 'pedidos' &&
        activeTab !== 'catalogo' && (
          <div className="space-y-6">
            <HistoricoPedidosDashboard
              uid={firebaseUser?.uid || user?.uid}
              emailVerified={Boolean(firebaseUser?.emailVerified)}
              isAdmin={user?.role === 'admin'}
              establishmentName={establishmentTitle}
              requesterName={userProfile?.displayName || user?.name || user?.email || 'Parceiro B2B'}
              language={language}
              compact={false}
              loadingParent={loading}
              externalSearchQuery={globalSearchQuery}
              onMatchedCountChange={handleOrdersCountChange}
              onClearExternalSearch={() => handleGlobalSearchChange('')}
              onStatusFeedback={showFeedback}
              onOpenLeadModal={(interestType: string, recommendedTeaName?: string) =>
                onOpenLeadModal((interestType as LeadInterestType) || 'proposta', recommendedTeaName)
              }
            />

            <CatalogoBlendsDashboardSection
              searchQuery={globalSearchQuery}
              onClearSearch={() => handleGlobalSearchChange('')}
              language={language}
              establishmentName={establishmentTitle}
              requesterName={userProfile?.displayName || user?.name || user?.email || 'Parceiro B2B'}
              compact={false}
              products={catalogProducts}
              onStatusFeedback={showFeedback}
              onOpenLeadModal={(interestType, recommendedTeaName) =>
                onOpenLeadModal((interestType as LeadInterestType) || 'experimentar', recommendedTeaName)
              }
              onOpenFullCatalog={onOpenCatalog}
            />
          </div>
        )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* ALERTA PREVENTIVO: ESTOQUE DE BLENDS ABAIXO DE 14 DIAS                */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && (
        <LowStockAlertBanner
          uid={firebaseUser?.uid || user?.uid}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          variant="banner"
          cartas={cartas}
          proposals={propostasB2BList}
          resolveBlendNames={(c) =>
            resolveCartaBlends(c)
              .items.map((b: any) => String(b?.name || b?.title || b?.label || '').trim())
              .filter(Boolean)
          }
          establishmentName={establishmentTitle}
          language={language}
          onOpenOrders={() => setActiveTab('pedidos')}
          onAlertCountChange={handleLowStockAlertChange}
          onStatusFeedback={showFeedback}
        />
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* CENTRAL DE AÇÕES PRIORITÁRIAS (VISÃO GERAL ENXUTA)                    */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && (() => {
        const pendingPoCount = propostasB2BList.filter(
          (p) => p.status === 'aprovada' && !p.orderId
        ).length;
        return (
          <section
            id="overview-priority-actions"
            aria-labelledby="heading-priority-actions"
            className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 space-y-4 shadow-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EDE3D5] dark:border-[#2E251D]">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#8B2635] dark:text-[#E88E9B]">
                  {localize('Central Operacional', 'Operations Hub', 'Central Operativa')}
                </div>
                <h3
                  id="heading-priority-actions"
                  className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
                >
                  {localize('Ações Prioritárias do Dia', 'Priority Actions Today', 'Acciones Prioritarias')}
                </h3>
              </div>
              <span className="text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                {localize(
                  'Atalhos diretos para cada módulo operacional',
                  'Direct shortcuts to each operational module',
                  'Accesos directos a cada módulo'
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {/* 1. Stock & Monthly Restock */}
              <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#9A3D17] dark:text-[#F3AA88]">
                    {localize('Reposição & Estoque', 'Stock & Restock', 'Reposición')}
                  </div>
                  <div className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                    {lowStockCount > 0 ? lowStockCount : totalOrdersCount}
                  </div>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {lowStockCount > 0
                      ? localize(
                          `${lowStockCount} alerta(s) abaixo do mínimo`,
                          `${lowStockCount} blend(s) below threshold`,
                          `${lowStockCount} alerta(s) de stock`
                        )
                      : localize(
                          `${totalOrdersCount} pedido(s) no histórico`,
                          `${totalOrdersCount} order(s) in history`,
                          `${totalOrdersCount} pedido(s)`
                        )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('pedidos')}
                  className="w-full py-2 px-3 rounded-lg bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>{localize('Abrir Reposição', 'Open Restock', 'Abrir Reposición')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 2. Per-Blend Push Rules & Seasonal Alerts */}
              <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8F5F14] dark:text-[#F2C374]">
                    {localize('Push & Sazonalidade', 'Push & Seasonal', 'Push Estacional')}
                  </div>
                  <div className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                    {kpis.totalBlends}
                  </div>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {localize(
                      'Regras FCM & Firestore por blend',
                      'FCM & Firestore rules per blend',
                      'Reglas FCM por blend'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('lembretes');
                    setTimeout(() => {
                      document
                        .getElementById('blend-push-config-section')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="w-full py-2 px-3 rounded-lg border border-[#C68A36]/50 bg-[#C68A36]/12 hover:bg-[#C68A36]/22 text-[#7A5110] dark:text-[#F2C374] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>{localize('Configurar Alertas', 'Configure Alerts', 'Configurar Alertas')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 3. Proposals Ready to Convert */}
              <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A]">
                    {localize('Propostas B2B', 'B2B Proposals', 'Propuestas B2B')}
                  </div>
                  <div className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                    {pendingPoCount > 0 ? pendingPoCount : propostasB2BList.length}
                  </div>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {pendingPoCount > 0
                      ? localize(
                          'aprovada(s) pronta(s) p/ pedido',
                          'approved ready for PO',
                          'lista(s) para pedido'
                        )
                      : localize(
                          'no pipeline comercial',
                          'in sales pipeline',
                          'en el pipeline'
                        )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    pendingPoCount > 0
                      ? openOrderConversionModal('convert')
                      : setActiveTab('propostas')
                  }
                  className="w-full py-2 px-3 rounded-lg bg-[#2E6B34] hover:bg-[#235428] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>
                    {pendingPoCount > 0
                      ? localize('Converter em Pedido', 'Convert to Order', 'Convertir')
                      : localize('Ver Propostas', 'View Proposals', 'Ver Propuestas')}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 4. Alertas & Reposição via Webhook */}
              <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F09AA6]">
                    {localize('Alertas & Reposição', 'Alerts & Restock', 'Alertas y Reposición')}
                  </div>
                  <div className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                    {webhooksCount}
                  </div>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {localize(
                      'webhook sazonal & suprimentos',
                      'seasonal & supply webhooks',
                      'webhook estacional y suministros'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWebhooksSubTab('config');
                    setActiveTab('webhooks');
                    setTimeout(() => {
                      const target = document.getElementById('seasonal-restock-webhook-panel');
                      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="w-full py-2 px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>{localize('Configurar Alertas', 'Configure Alerts', 'Configurar Alertas')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        );
      })()}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* KPI PIPELINE: PROPOSTAS & APROVAÇÕES B2B (/propostas_b2b)             */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && (() => {
        const approvedOnly = propostasB2BList.filter((p) => p.status === 'aprovada');
        const pendingConversionCount = approvedOnly.filter((p) => !p.orderId).length;
        const convertedOrdersCount = approvedOnly.filter((p) => Boolean(p.orderId)).length;
        return (
          <section
            aria-labelledby="heading-pipeline-propostas-b2b"
            className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#EDE3D5] dark:border-[#2E251D]">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                  <span className="font-bold uppercase tracking-widest text-[#8B2635] dark:text-[#F3D78E]">
                    {localize('Conversão Comercial B2B', 'B2B Sales Pipeline', 'Conversión Comercial B2B')}
                  </span>
                  {approvedOnly.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {pendingConversionCount}{' '}
                        {pendingConversionCount === 1
                          ? localize('pronta para pedido', 'ready for PO', 'lista para pedido')
                          : localize('prontas para pedido', 'ready for PO', 'listas para pedido')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {convertedOrdersCount}{' '}
                        {convertedOrdersCount === 1
                          ? localize('pedido emitido', 'PO issued', 'pedido emitido')
                          : localize('pedidos emitidos', 'POs issued', 'pedidos emitidos')}
                      </span>
                    </>
                  )}
                </div>
                <h3
                  id="heading-pipeline-propostas-b2b"
                  className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
                >
                  {localize('Pipeline de Propostas & Aprovações', 'Proposals & Approvals Pipeline', 'Pipeline de Propuestas')}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  id="btn-dashboard-convert-approved-order"
                  type="button"
                  onClick={() =>
                    openOrderConversionModal(
                      pendingConversionCount > 0 ? 'convert' : convertedOrdersCount > 0 ? 'tracking' : 'convert'
                    )
                  }
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                >
                  <span>
                    {pendingConversionCount > 0
                      ? localize(
                          `Converter em Pedido (${pendingConversionCount})`,
                          `Convert to Order (${pendingConversionCount})`,
                          `Convertir a Pedido (${pendingConversionCount})`
                        )
                      : convertedOrdersCount > 0
                      ? localize(
                          `Rastrear Pedidos Convertidos (${convertedOrdersCount})`,
                          `Track Converted Orders (${convertedOrdersCount})`,
                          `Seguir Pedidos (${convertedOrdersCount})`
                        )
                      : localize('Converter Proposta em Pedido', 'Convert Proposal to Order', 'Convertir Propuesta')}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  id="btn-dashboard-open-propostas-b2b"
                  type="button"
                  onClick={() => {
                    try {
                      window.dispatchEvent(new CustomEvent('talcha_open_tab', { detail: 'propostas_b2b' }));
                    } catch {}
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{localize('Gerenciar Propostas', 'Manage Proposals', 'Gestionar Propuestas')}</span>
                </button>
                <button
                  id="btn-dashboard-jump-webhooks"
                  type="button"
                  onClick={() => {
                    setActiveTab('webhooks');
                    setTimeout(() => {
                      document
                        .getElementById('dashboard-supplier-webhooks-anchor')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 40);
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{localize('Webhooks', 'Webhooks', 'Webhooks')}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] block">
                  {localize('Em Aberto', 'Open Pipeline', 'En Curso')}
                </span>
                <strong className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                  {propostasB2BKpis.pendingCount}
                </strong>
                <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                  {formatBrlCurrency(propostasB2BKpis.openMonthly)}/{localize('mês', 'mo', 'mes')}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  openOrderConversionModal(
                    pendingConversionCount > 0 ? 'convert' : 'tracking'
                  )
                }
                className="text-left p-3.5 rounded-xl bg-[#F4FAF5] dark:bg-[#162518] border border-[#BCD4BF] dark:border-[#2C492E] hover:border-[#2E6B34] transition-colors cursor-pointer"
              >
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A] block">
                  {localize('Aprovadas · Converter PO', 'Approved · Convert PO', 'Aprobadas · Convertir')}
                </span>
                <strong className="font-serif-editorial text-2xl font-bold text-[#235428] dark:text-[#7FE08A] mt-0.5 block">
                  {propostasB2BKpis.approvedCount}
                </strong>
                <span className="text-[11px] text-[#2E6B34]/80 dark:text-[#7FE08A]/80">
                  {formatBrlCurrency(propostasB2BKpis.approvedMonthly)}/{localize('mês', 'mo', 'mes')}
                </span>
              </button>
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#9A3D17] dark:text-[#F3AA88] block">
                  {localize('Ajustes Pendentes', 'Revisions Needed', 'En Ajuste')}
                </span>
                <strong className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                  {propostasB2BKpis.revisionsCount}
                </strong>
                <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                  {localize('Aguardando revisão', 'Awaiting update', 'Esperando revisión')}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] block">
                  {localize('Total de Propostas', 'Total Proposals', 'Total')}
                </span>
                <strong className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                  {propostasB2BKpis.total}
                </strong>
                <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                  {localize('Links compartilháveis', 'Shareable links', 'Enlaces compartibles')}
                </span>
              </div>
            </div>
          </section>
        );
      })()}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* TOGGLE: ANÁLISES FINANCEIRAS & PROJEÇÕES (RECOLHIDO POR PADRÃO)       */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && (
        <button
          id="btn-toggle-overview-analytics"
          type="button"
          aria-expanded={showOverviewAnalytics}
          onClick={toggleOverviewAnalytics}
          className="w-full rounded-2xl border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#1A1613] hover:border-[#C68A36] px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2E6B34]/10 text-[#2E6B34] dark:text-[#7FE08A] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Análises Financeiras & Projeções (5 gráficos)',
                  'Financial Analytics & Projections (5 charts)',
                  'Análisis Financiero y Proyecciones (5 gráficos)'
                )}
              </div>
              <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] truncate">
                {showOverviewAnalytics
                  ? localize('Clique para recolher os gráficos da Visão Geral', 'Click to collapse overview charts', 'Clic para contraer')
                  : localize('Receita potencial, economia anual, vendas, lucro operacional e mix', 'Revenue trend, savings, sales, operating profit and mix', 'Ingresos, ahorro, ventas y margen')}
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-[#8B2635] dark:text-[#E88E9B] whitespace-nowrap shrink-0">
            {showOverviewAnalytics
              ? localize('Ocultar', 'Hide', 'Ocultar')
              : localize('Expandir', 'Expand', 'Expandir')}
          </span>
        </button>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* RECHARTS: TENDÊNCIA DE RECEITA POTENCIAL MENSAL (HISTÓRICO cartas_cha) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && showOverviewAnalytics && (
        <section
          aria-labelledby="heading-tendencia-receita"
          className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-[#EDE3D5] dark:border-[#2E251D]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#2E6B34] dark:text-[#7FE08A]">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>
                  {localize(
                    'Projeção Financeira · Histórico cartas_cha',
                    'Financial Projection · cartas_cha History',
                    'Proyección Financiera · Historial cartas_cha'
                  )}
                </span>
              </div>
              <h3
                id="heading-tendencia-receita"
                className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
              >
                {localize(
                  'Tendência de Receita Potencial Mensal',
                  'Monthly Potential Revenue Trend',
                  'Tendencia de Ingresos Potenciales Mensuales'
                )}
              </h3>
              <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                {localize(
                  `Evolução acumulada com base nas ${kpis.cartasCount} carta(s) e ${kpis.totalBlends} blends salvos (ticket médio B2B R$ 16/xícara).`,
                  `Cumulative monthly projection from ${kpis.cartasCount} saved menu(s) and ${kpis.totalBlends} blends (B2B avg R$ 16/cup).`,
                  `Proyección mensual acumulada de ${kpis.cartasCount} carta(s) y ${kpis.totalBlends} blends guardados.`
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
              <div className="grid grid-cols-2 gap-3 shrink-0">
                <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] px-3.5 py-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                    {localize('Potencial Mensal', 'Monthly Potential', 'Potencial Mensual')}
                  </span>
                  {loading ? (
                    <div className="h-6 w-24 mt-1 rounded bg-gray-300 dark:bg-neutral-700 animate-pulse" />
                  ) : (
                    <span className="font-serif-editorial text-lg sm:text-xl font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                      {formatBrlCurrency(currentMonthlyPotential)}
                    </span>
                  )}
                </div>
                <div className="rounded-xl border border-[#2E6B34]/25 bg-[#2E6B34]/8 dark:bg-[#2E6B34]/18 px-3.5 py-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A] block">
                    {localize('Margem Bruta (~89%)', 'Gross Margin (~89%)', 'Margen Bruto (~89%)')}
                  </span>
                  {loading ? (
                    <div className="h-6 w-24 mt-1 rounded bg-gray-300 dark:bg-neutral-700 animate-pulse" />
                  ) : (
                    <span className="font-serif-editorial text-lg sm:text-xl font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums">
                      {formatBrlCurrency(currentMonthlyGrossProfit)}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportFinancialReportPdf}
                disabled={loading || exportingFinancialPdf}
                aria-label={localize(
                  'Exportar relatório completo de rentabilidade com gráficos em PDF',
                  'Export full profitability report with charts as PDF',
                  'Exportar informe completo de rentabilidad con gráficos en PDF'
                )}
                className="px-3.5 py-2.5 rounded-xl border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5 text-[#C68A36]" />
                <span>
                  {exportingFinancialPdf
                    ? localize('Gerando PDF...', 'Generating PDF...', 'Generando...')
                    : localize('Exportar Relatório PDF', 'Export PDF Report', 'Exportar Informe PDF')}
                </span>
              </button>
            </div>
          </div>

          {loading ? (
            <div
              role="status"
              aria-label={localize('Carregando curva de receita potencial...', 'Loading potential revenue trend...', 'Cargando tendencia de ingresos...')}
              className="h-60 w-full rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/70 dark:bg-[#221C17]/70 p-4 flex flex-col justify-between animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-3 w-40 rounded bg-gray-200 dark:bg-neutral-800" />
                <div className="h-3 w-24 rounded bg-gray-200 dark:bg-neutral-800" />
              </div>
              <div className="flex-1 flex items-end gap-3 py-4">
                <div className="h-10 flex-1 rounded bg-gray-200 dark:bg-neutral-800" />
                <div className="h-16 flex-1 rounded bg-gray-200 dark:bg-neutral-800" />
                <div className="h-24 flex-1 rounded bg-gray-300 dark:bg-neutral-700" />
                <div className="h-28 flex-1 rounded bg-gray-200 dark:bg-neutral-800" />
                <div className="h-36 flex-1 rounded bg-gray-300 dark:bg-neutral-700" />
                <div className="h-40 flex-1 rounded bg-gray-300 dark:bg-neutral-700" />
              </div>
              <div className="flex justify-between">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-3 w-10 rounded bg-gray-200 dark:bg-neutral-800" />
                ))}
              </div>
            </div>
          ) : revenueTrend.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-[#DFD2BF] dark:border-[#3A3027] space-y-2">
              <TrendingUp className="w-6 h-6 text-[#C68A36] mx-auto" />
              <p className="text-xs text-[#6E6659] dark:text-[#A89E90] max-w-md mx-auto">
                {localize(
                  'Crie e salve sua primeira carta de chá para visualizar a tendência mensal de receita potencial.',
                  'Create and save your first tea menu to visualize your monthly potential revenue trend.',
                  'Crea y guarda tu primera carta de té para ver la tendencia mensual de ingresos potenciales.'
                )}
              </p>
            </div>
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height={250}>
                <LineChart
                  data={revenueTrend}
                  margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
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
                    tickFormatter={(val) => formatBrlAxis(Number(val) || 0)}
                    tick={{ fontSize: 11, fill: '#70675A' }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as MonthlyRevenueTrendPoint | undefined;
                      if (!pt) return null;
                      return (
                        <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3.5 py-2.5 shadow-md text-xs space-y-1">
                          <div className="font-bold uppercase tracking-wider text-[10px] text-[#C68A36]">
                            {pt.monthLabel}
                          </div>
                          <div className="font-serif-editorial text-base font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                            {formatBrlCurrency(pt.receitaPotencialMensal)} / {localize('mês', 'mo', 'mes')}
                          </div>
                          <div className="text-[11px] text-[#235428] dark:text-[#7FE08A] font-semibold tabular-nums">
                            {localize('Lucro Bruto', 'Gross Profit', 'Beneficio Bruto')}: {formatBrlCurrency(pt.lucroBrutoEstimado)}
                          </div>
                          <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] pt-0.5 border-t border-[#EDE3D5] dark:border-[#2E251D] tabular-nums">
                            {pt.cartasAcumuladas} {pt.cartasAcumuladas === 1 ? localize('carta ativa', 'active menu', 'carta activa') : localize('cartas ativas', 'active menus', 'cartas activas')} · {pt.blendsAcumulados} blends
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="receitaPotencialMensal"
                    name={localize('Receita Potencial Mensal', 'Monthly Potential Revenue', 'Ingresos Potenciales Mensuales')}
                    stroke="#8B2635"
                    strokeWidth={2.75}
                    dot={{ r: 4, fill: '#8B2635', stroke: '#FAF7F2', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#C68A36', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* RECHARTS: ECONOMIA ANUAL ESTIMADA AO CONVERTER O CARDÁPIO PARA TALCHÁ */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && showOverviewAnalytics && (
        <GraficoEconomiaAnualDashboard
          cartasCount={kpis.cartasCount}
          totalBlends={kpis.totalBlends}
          establishmentName={establishmentTitle}
          loading={loading}
          language={language}
          onStatusFeedback={showFeedback}
          onOpenCarta={() => onOpenCarta()}
          onOpenLeadModal={(interestType: string, note?: string) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'proposta', note)
          }
        />
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* RECHARTS: TENDÊNCIA MENSAL DE VENDAS COMPARANDO ESTABELECIMENTOS      */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && showOverviewAnalytics && (
        <TendenciaVendasEstabelecimentosChart
          uid={firebaseUser?.uid || user?.uid}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          isAdmin={user?.role === 'admin'}
          cartas={cartas}
          establishmentName={establishmentTitle}
          loadingParent={loading}
          language={language}
          onStatusFeedback={showFeedback}
          onOpenCarta={() => onOpenCarta()}
        />
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* RECHARTS: PROJEÇÃO DE LUCRO MENSAL VS. CUSTO OPERACIONAL B2B          */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && showOverviewAnalytics && (
        <ProjecaoLucroCustoOperacionalChart
          cartasCount={kpis.cartasCount}
          totalBlends={kpis.totalBlends}
          establishmentName={establishmentTitle}
          loading={loading}
          language={language}
          onStatusFeedback={showFeedback}
          onOpenLeadModal={(interestType: string, note?: string) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'proposta', note)
          }
        />
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* RECHARTS: PROPORÇÃO CHÁS MAIS LUCRATIVOS VS. VOLUME MENSAL (ROSCA)    */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && !globalSearchQuery.trim() && showOverviewAnalytics && (
        <ProporcaoChasLucrativosChart
          uid={firebaseUser?.uid || user?.uid}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          isAdmin={user?.role === 'admin'}
          cartas={cartas}
          establishmentName={establishmentTitle}
          loadingParent={loading}
          language={language}
          onStatusFeedback={showFeedback}
          onOpenCarta={() => onOpenCarta()}
          onOpenLeadModal={(interestType: string, note?: string) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'proposta', note)
          }
        />
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* CENTRAL DE LEMBRETES & ALERTAS SAZONAIS (SUB-ABAS LIMPAS)             */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'lembretes' && (
        <section
          id="lembretes-hub"
          className="rounded-3xl border border-[#EDE3D5] dark:border-[#322921] bg-white dark:bg-[#1A1612] shadow-sm overflow-hidden"
        >
          {/* Unified Header */}
          <div className="bg-gradient-to-r from-[#2f1c1d] via-[#3d2527] to-[#2f1c1d] px-5 py-4 sm:px-6 sm:py-5 text-[#faf6f0]">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white">
                  {localize(
                    'Lembretes & Alertas Sazonais',
                    'Reminders & Seasonal Alerts',
                    'Recordatorios y Alertas Estacionales'
                  )}
                </h3>
                <p className="text-xs text-[#ebd5a7]">
                  {localize(
                    'Organize calendário sazonal, agendamentos mensais, regras por blend e notificações push em um só lugar.',
                    'Manage seasonal calendar, monthly schedules, blend rules and push alerts in one place.',
                    'Organiza calendario estacional, agendas mensuales, reglas por blend y alertas push en un solo lugar.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLembretesSubTab('agendamento')}
                  className="talcha-tactile inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d4b67c] px-3.5 py-2 text-xs font-semibold text-[#231415] shadow-sm cursor-pointer"
                >
                  <span>{localize('Agendar Lembrete', 'Schedule Reminder', 'Agendar Recordatorio')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Sub-tab Bar + Subtle Cross-Links */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE3D5] dark:border-[#2E261F] bg-[#FAF7F2] dark:bg-[#1E1914] px-4 py-2.5 sm:px-6">
            <div
              role="tablist"
              aria-label={localize('Sub-abas de Lembretes', 'Reminders sub-tabs', 'Sub-pestañas de Recordatorios')}
              className="flex flex-wrap items-center gap-1.5"
              onKeyDown={(e) => {
                const order: Array<'calendario' | 'agendamento' | 'blends' | 'push'> = [
                  'calendario',
                  'agendamento',
                  'blends',
                  'push',
                ];
                const idx = order.indexOf(lembretesSubTab);
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setLembretesSubTab(order[(idx + 1) % order.length]);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setLembretesSubTab(order[(idx - 1 + order.length) % order.length]);
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  setLembretesSubTab(order[0]);
                } else if (e.key === 'End') {
                  e.preventDefault();
                  setLembretesSubTab(order[order.length - 1]);
                }
              }}
            >
              {(
                [
                  {
                    id: 'calendario' as const,
                    label: localize('Calendário Sazonal', 'Seasonal Calendar', 'Calendario Estacional'),
                  },
                  {
                    id: 'agendamento' as const,
                    label: localize('Agendamento Mensal', 'Monthly Schedule', 'Agenda Mensual'),
                  },
                  {
                    id: 'blends' as const,
                    label: localize('Regras por Blend', 'Blend Rules', 'Reglas por Blend'),
                  },
                  {
                    id: 'push' as const,
                    label: localize('Alertas Push', 'Push Alerts', 'Alertas Push'),
                  },
                ] as Array<{ id: 'calendario' | 'agendamento' | 'blends' | 'push'; label: string }>
              ).map((tab) => {
                const active = lembretesSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`lembretes-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`lembretes-panel-${tab.id}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setLembretesSubTab(tab.id)}
                    className={`talcha-tab-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#2f1c1d] text-[#faf6f0] shadow-sm'
                        : 'bg-white dark:bg-[#171310] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E3D6C5] dark:border-[#352C23] hover:border-[#8B2635]'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setWebhooksSubTab('config');
                  setActiveTab('webhooks');
                }}
                className="talcha-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer"
              >
                <span>{localize('Webhooks', 'Webhooks', 'Webhooks')}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWebhooksSubTab('automacao');
                  setActiveTab('webhooks');
                }}
                className="talcha-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer"
              >
                <span>{localize('Automação', 'Scheduler', 'Automatización')}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pedidos')}
                className="talcha-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer"
              >
                <span>{localize('Pedidos', 'Orders', 'Pedidos')}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Active Sub-View Content */}
          <div
            key={`lembretes-panel-${lembretesSubTab}`}
            id={`lembretes-panel-${lembretesSubTab}`}
            role="tabpanel"
            aria-labelledby={`lembretes-tab-${lembretesSubTab}`}
            className="talcha-panel-enter p-4 sm:p-6"
          >
            {lembretesSubTab === 'calendario' && (
              <CalendarioSazonalBlendsDashboard
                uid={firebaseUser?.uid || user?.uid}
                emailVerified={Boolean(firebaseUser?.emailVerified)}
                isAdmin={user?.role === 'admin'}
                cartas={cartas}
                catalogProducts={catalogProducts}
                resolveCartaBlends={resolveCartaBlends}
                establishmentName={establishmentTitle}
                loading={loading}
                language={language}
                onStatusFeedback={showFeedback}
                onOpenCarta={() => onOpenCarta()}
                onJumpToReminderScheduler={(blendId: string, blendName: string) => {
                  setLembretesSubTab('agendamento');
                  setTimeout(() => {
                    window.dispatchEvent(
                      new CustomEvent('talcha_prefill_seasonal_reminder', {
                        detail: { blendId, blendName },
                      })
                    );
                    const targetEl = document.getElementById('seasonal-push-scheduler-section');
                    if (targetEl) {
                      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }, 120);
                }}
              />
            )}

            {lembretesSubTab === 'agendamento' && (
              <SeasonalPushSchedulerCard
                uid={firebaseUser?.uid || user?.uid}
                emailVerified={Boolean(firebaseUser?.emailVerified)}
                isAdmin={user?.role === 'admin'}
                establishmentName={establishmentTitle}
                catalogProducts={catalogProducts}
                language={language}
                compact={false}
                onStatusFeedback={showFeedback}
              />
            )}

            {lembretesSubTab === 'blends' && (
              <BlendPushConfigSection
                uid={firebaseUser?.uid || user?.uid}
                emailVerified={Boolean(firebaseUser?.emailVerified)}
                isAdmin={user?.role === 'admin'}
                cartas={cartas}
                catalogProducts={catalogProducts}
                resolveCartaBlends={resolveCartaBlends}
                establishmentName={establishmentTitle}
                language={language}
                compact={false}
                onOpenDedicatedTab={() => {
                  setLembretesSubTab('blends');
                  setActiveTab('lembretes');
                }}
                onStatusFeedback={showFeedback}
              />
            )}

            {lembretesSubTab === 'push' && (
              <FcmPushAlertsCard
                uid={firebaseUser?.uid || user?.uid}
                language={language}
                onStatusFeedback={showFeedback}
              />
            )}
          </div>
        </section>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* CENTRAL DE WEBHOOKS: SUB-NAVEGAÇÃO ENXUTA                             */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'webhooks' && (
        <div
          id="webhooks-subtab-bar"
          className="rounded-2xl border border-[#EDE3D5] dark:border-[#322921] bg-white dark:bg-[#1A1612] p-2 flex flex-wrap items-center gap-1.5 shadow-sm"
        >
          {(
            [
              {
                id: 'config' as const,
                label: localize('Alertas & Reposição', 'Alerts & Restock', 'Alertas y Reposición'),
              },
              {
                id: 'automacao' as const,
                label: localize('Execução Automática', 'Auto Scheduler', 'Ejecución Automática'),
              },
              {
                id: 'endpoints' as const,
                label: localize('Endpoints', 'Endpoints', 'Endpoints'),
                count: webhooksCount,
              },
              {
                id: 'diagnostics' as const,
                label: localize('Status & Testes', 'Status & Tests', 'Estado y Pruebas'),
              },
              {
                id: 'simulator' as const,
                label: localize('Simulador JSON', 'JSON Simulator', 'Simulador JSON'),
              },
            ] as Array<{
              id: 'config' | 'automacao' | 'endpoints' | 'diagnostics' | 'simulator';
              label: string;
              count?: number;
            }>
          ).map((item) => {
            const isActive = webhooksSubTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setWebhooksSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#2f1c1d] text-[#faf6f0] shadow-sm'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:bg-[#FAF7F2] dark:hover:bg-[#241E19]'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-[#F1E8DB] text-[#5C4041]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* PAINEL INTERATIVO: ALERTAS SAZONAIS & REPOSIÇÃO VIA WEBHOOK           */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'webhooks' && webhooksSubTab === 'config' && (
        <div key="webhooks-panel-config" className="talcha-panel-enter">
          <SeasonalRestockWebhookPanel
            uid={firebaseUser?.uid || user?.uid}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            isAdmin={user?.role === 'admin'}
            cartas={cartas}
            catalogProducts={catalogProducts}
            resolveCartaBlends={resolveCartaBlends}
            establishmentName={establishmentTitle}
            language={language}
            compact={false}
            onOpenWebhooksTab={() => {
              setWebhooksSubTab('config');
              setActiveTab('webhooks');
              setTimeout(() => {
                const target = document.getElementById('seasonal-restock-webhook-panel');
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            onStatusFeedback={showFeedback}
          />
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* ROTINA AUTOMÁTICA NO SERVIDOR & LOG NO FIRESTORE (/automation_runs)   */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'webhooks' && webhooksSubTab === 'automacao' && (
        <div key="webhooks-panel-automacao" className="talcha-panel-enter">
          <AutomationSchedulerPanel
            uid={firebaseUser?.uid || user?.uid}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            isAdmin={user?.role === 'admin'}
            establishmentName={establishmentTitle}
            language={language}
            onStatusFeedback={showFeedback}
          />
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* MONITOR DE STATUS & TESTES: WEBHOOKS & REABASTECIMENTO (FIRESTORE)    */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'webhooks' && webhooksSubTab === 'diagnostics' && (
        <div key="webhooks-panel-diagnostics" className="talcha-panel-enter">
          <WebhookRestockDiagnosticsPanel
            uid={firebaseUser?.uid || user?.uid}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            isAdmin={user?.role === 'admin'}
            establishmentName={establishmentTitle}
            language={language}
            compact={false}
            onOpenWebhooksTab={() => {
              setWebhooksSubTab('config');
              setActiveTab('webhooks');
            }}
            onStatusFeedback={showFeedback}
          />
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* SIMULADOR DE PAYLOAD JSON: REABASTECIMENTO AUTOMÁTICO & FIRESTORE     */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'webhooks' && webhooksSubTab === 'simulator' && (
        <div key="webhooks-panel-simulator" className="talcha-panel-enter">
          <WebhookPayloadSimulatorPanel
            uid={firebaseUser?.uid || user?.uid}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            isAdmin={user?.role === 'admin'}
            establishmentName={establishmentTitle}
            language={language}
            compact={false}
            onOpenWebhooksTab={() => {
              setWebhooksSubTab('config');
              setActiveTab('webhooks');
            }}
            onStatusFeedback={showFeedback}
          />
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* WEBHOOKS EM TEMPO REAL PARA FORNECEDORES (/supplier_webhooks)         */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'webhooks' && webhooksSubTab === 'endpoints' && (
        <div key="webhooks-panel-endpoints" className="talcha-panel-enter">
          <SupplierWebhooksCard
            uid={firebaseUser?.uid || user?.uid}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            establishmentName={establishmentTitle}
            language={language}
            compact={false}
            dedicated={true}
            onOpenDedicatedTab={() => {
              setWebhooksSubTab('endpoints');
              setActiveTab('webhooks');
            }}
            onWebhooksCountChange={setWebhooksCount}
            onStatusFeedback={showFeedback}
          />
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* CENTRAL UNIFICADA DE REABASTECIMENTO B2B (ABA PEDIDOS)                */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'pedidos' && (() => {
        const hasApprovedToConvert = propostasB2BList.some(
          (p) => p.status === 'aprovada' && !p.orderId
        );
        return (
          <section
            id="pedidos-replenishment-hub"
            className="rounded-3xl border border-[#EDE3D5] dark:border-[#322921] bg-white dark:bg-[#1A1612] shadow-sm overflow-hidden"
          >
            {/* Unified Header */}
            <div className="bg-gradient-to-r from-[#2f1c1d] via-[#3d2527] to-[#2f1c1d] px-5 py-4 sm:px-6 sm:py-5 text-[#faf6f0]">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white">
                    {localize(
                      'Gestão de Reabastecimento B2B',
                      'B2B Replenishment Hub',
                      'Gestión de Reabastecimiento B2B'
                    )}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#ebd5a7]">
                    <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 tabular-nums">
                      {totalOrdersCount} {localize('pedido(s)', 'order(s)', 'pedido(s)')}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 tabular-nums ${
                        criticalStockCount > 0
                          ? 'bg-rose-500/20 border-rose-300/40 text-rose-100'
                          : lowStockCount > 0
                            ? 'bg-amber-500/20 border-amber-300/40 text-amber-100'
                            : 'bg-emerald-500/15 border-emerald-300/30 text-emerald-100'
                      }`}
                    >
                      {lowStockCount > 0
                        ? localize(
                            `${lowStockCount} alerta(s) estoque`,
                            `${lowStockCount} stock alert(s)`,
                            `${lowStockCount} alerta(s) stock`
                          )
                        : localize('Estoque saudável', 'Stock healthy', 'Stock saludable')}
                    </span>
                    <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 tabular-nums">
                      {webhooksCount} {localize('webhook(s)', 'webhook(s)', 'webhook(s)')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openOrderConversionModal(hasApprovedToConvert ? 'convert' : 'tracking')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d4b67c] px-3.5 py-2 text-xs font-semibold text-[#231415] transition shadow-sm cursor-pointer"
                  >
                    <span>
                      {hasApprovedToConvert
                        ? localize('Converter Proposta', 'Convert Proposal', 'Convertir Propuesta')
                        : localize('Registrar / Rastrear', 'Log / Track Order', 'Registrar / Rastrear')}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Clean Sub-tab Bar + Subtle Cross-Links */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE3D5] dark:border-[#2E261F] bg-[#FAF7F2] dark:bg-[#1E1914] px-4 py-2.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'historico' as const,
                      label: localize('Pedidos & Histórico', 'Orders & History', 'Pedidos e Historial'),
                      count: totalOrdersCount,
                    },
                    {
                      id: 'agendas' as const,
                      label: localize('Agendas Mensais', 'Monthly Schedules', 'Agendas Mensuales'),
                    },
                    {
                      id: 'estoque' as const,
                      label: localize('Monitor de Estoque', 'Stock Monitor', 'Monitor de Stock'),
                      count: lowStockCount > 0 ? lowStockCount : undefined,
                    },
                  ] as Array<{ id: 'historico' | 'agendas' | 'estoque'; label: string; count?: number }>
                ).map((tab) => {
                  const active = pedidosSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPedidosSubTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-[#2f1c1d] text-[#faf6f0] shadow-sm'
                          : 'bg-white dark:bg-[#171310] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E3D6C5] dark:border-[#352C23] hover:border-[#8B2635]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {typeof tab.count === 'number' && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                            active
                              ? 'bg-white/20 text-white'
                              : tab.id === 'estoque'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#F1E8DB] text-[#5C4041]'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setWebhooksSubTab('config');
                    setActiveTab('webhooks');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer transition"
                >
                  <span>{localize('Webhooks', 'Webhooks', 'Webhooks')}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWebhooksSubTab('automacao');
                    setActiveTab('webhooks');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer transition"
                >
                  <span>{localize('Automação', 'Scheduler', 'Automatización')}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('lembretes')}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer transition"
                >
                  <span>{localize('Lembretes', 'Alerts', 'Recordatorios')}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Active Sub-View Content */}
            <div key={`pedidos-panel-${pedidosSubTab}`} className="talcha-panel-enter p-4 sm:p-6 space-y-4">
              {pedidosSubTab === 'historico' && (
                <>
                  <LowStockAlertBanner
                    uid={firebaseUser?.uid || user?.uid}
                    emailVerified={Boolean(firebaseUser?.emailVerified)}
                    variant="banner"
                    cartas={cartas}
                    proposals={propostasB2BList}
                    resolveBlendNames={(c) =>
                      resolveCartaBlends(c)
                        .items.map((b: any) =>
                          String(b?.name || b?.title || b?.label || '').trim()
                        )
                        .filter(Boolean)
                    }
                    establishmentName={establishmentTitle}
                    language={language}
                    onAlertCountChange={handleLowStockAlertChange}
                    onStatusFeedback={showFeedback}
                  />
                  <HistoricoPedidosDashboard
                    uid={firebaseUser?.uid || user?.uid}
                    emailVerified={Boolean(firebaseUser?.emailVerified)}
                    isAdmin={user?.role === 'admin'}
                    establishmentName={establishmentTitle}
                    requesterName={
                      userProfile?.displayName || user?.name || user?.email || 'Parceiro B2B'
                    }
                    language={language}
                    compact={false}
                    loadingParent={loading}
                    externalSearchQuery={globalSearchQuery}
                    onMatchedCountChange={handleOrdersCountChange}
                    onClearExternalSearch={() => handleGlobalSearchChange('')}
                    onStatusFeedback={showFeedback}
                    onOpenConversionModal={() =>
                      openOrderConversionModal(hasApprovedToConvert ? 'convert' : 'tracking')
                    }
                    onOpenStockMonitor={() => setPedidosSubTab('estoque')}
                    onOpenLeadModal={(interestType: string, recommendedTeaName?: string) =>
                      onOpenLeadModal(
                        (interestType as LeadInterestType) || 'proposta',
                        recommendedTeaName
                      )
                    }
                  />
                </>
              )}

              {pedidosSubTab === 'agendas' && (
                <AutoRestockScheduleCard
                  uid={firebaseUser?.uid || user?.uid}
                  emailVerified={Boolean(firebaseUser?.emailVerified)}
                  cartas={cartas}
                  proposals={propostasB2BList}
                  resolveBlendNames={(c) =>
                    resolveCartaBlends(c)
                      .items.map((b: any) =>
                        String(b?.name || b?.title || b?.label || '').trim()
                      )
                      .filter(Boolean)
                  }
                  establishmentName={establishmentTitle}
                  language={language}
                  onStatusFeedback={showFeedback}
                />
              )}

              {pedidosSubTab === 'estoque' && (
                <LowStockAlertBanner
                  uid={firebaseUser?.uid || user?.uid}
                  emailVerified={Boolean(firebaseUser?.emailVerified)}
                  variant="panel"
                  cartas={cartas}
                  proposals={propostasB2BList}
                  resolveBlendNames={(c) =>
                    resolveCartaBlends(c)
                      .items.map((b: any) =>
                        String(b?.name || b?.title || b?.label || '').trim()
                      )
                      .filter(Boolean)
                  }
                  establishmentName={establishmentTitle}
                  language={language}
                  onAlertCountChange={handleLowStockAlertChange}
                  onStatusFeedback={showFeedback}
                />
              )}
            </div>
          </section>
        );
      })()}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* CATÁLOGO DE BLENDS DISPONÍVEIS NO DASHBOARD                           */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'catalogo' && (
        <CatalogoBlendsDashboardSection
          uid={firebaseUser?.uid || user?.uid}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          isAdmin={user?.role === 'admin'}
          searchQuery={globalSearchQuery}
          onClearSearch={() => handleGlobalSearchChange('')}
          language={language}
          establishmentName={establishmentTitle}
          requesterName={userProfile?.displayName || user?.name || user?.email || 'Parceiro B2B'}
          compact={false}
          products={catalogProducts}
          onStatusFeedback={showFeedback}
          onOpenLeadModal={(interestType, recommendedTeaName) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'experimentar', recommendedTeaName)
          }
          onOpenFullCatalog={onOpenCatalog}
        />
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* SECTION 1: HISTÓRICO DE CARTAS DE CHÁ CRIADAS (DATA · NOME · STATUS) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'cartas' && (
        <section
          aria-labelledby="heading-historico-cartas"
          className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#8B2635] dark:text-[#E88E9B]">
                <Coffee className="w-3.5 h-3.5" />
                <span>{localize('Curadoria B2B Salva no Firestore', 'Saved B2B Curation', 'Curaduría B2B Guardada')}</span>
              </div>
              <h3
                id="heading-historico-cartas"
                className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
              >
                {localize(
                  'Cartas de Chá Criadas Anteriormente',
                  'Previously Created Tea Menus',
                  'Cartas de Té Creadas Anteriormente'
                )}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:flex-initial min-w-[230px]">
                <Search className="w-3.5 h-3.5 text-[#8A8072] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={cartaSearch}
                  onChange={(e) => setCartaSearch(e.target.value)}
                  aria-label={localize(
                    'Buscar cartas de chá por nome ou status da proposta',
                    'Search tea menus by name or proposal status',
                    'Buscar cartas de té por nombre o estado'
                  )}
                  placeholder={localize(
                    'Buscar por nome da carta ou status...',
                    'Search by menu name or status...',
                    'Buscar por nombre o estado...'
                  )}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8072] focus:outline-none focus:border-[#8B2635]"
                />
              </div>

              {segments.length > 0 && (
                <select
                  value={cartaSegmentFilter}
                  onChange={(e) => setCartaSegmentFilter(e.target.value)}
                  aria-label={localize('Filtrar por segmento', 'Filter by segment', 'Filtrar por segmento')}
                  className="px-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635] cursor-pointer"
                >
                  <option value="all">{localize('Todos os segmentos', 'All segments', 'Todos los segmentos')}</option>
                  {segments.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleExportHistoryCsv}
                disabled={loading || cartas.length === 0}
                className="px-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                <span>{localize('Exportar Histórico', 'Export History', 'Exportar Historial')}</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div
              role="status"
              aria-label={localize('Carregando cartas de chá do Firestore...', 'Loading tea menus from Firestore...', 'Cargando cartas de té...')}
              className="pt-5 space-y-3"
            >
              <div className="hidden md:grid md:grid-cols-12 gap-4 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] border-b border-[#EDE3D5] dark:border-[#2E251D]">
                <div className="col-span-2">{localize('Data', 'Date', 'Fecha')}</div>
                <div className="col-span-4">{localize('Nome da Carta', 'Menu Name', 'Nombre de Carta')}</div>
                <div className="col-span-3">{localize('Status da Proposta', 'Proposal Status', 'Estado de Propuesta')}</div>
                <div className="col-span-3 text-right">{localize('Detalhes & Ações', 'Details & Actions', 'Detalles')}</div>
              </div>

              <div className="space-y-3 animate-pulse">
                {[
                  { dateW: 'w-20', titleW: 'w-48', subW: 'w-36', statusW: 'w-24' },
                  { dateW: 'w-24', titleW: 'w-56', subW: 'w-44', statusW: 'w-28' },
                  { dateW: 'w-20', titleW: 'w-40', subW: 'w-32', statusW: 'w-24' },
                  { dateW: 'w-24', titleW: 'w-52', subW: 'w-40', statusW: 'w-28' },
                ].map((row, idx) => (
                  <article
                    key={idx}
                    className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/60 dark:bg-[#211C17] p-4 sm:p-5"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start md:items-center">
                      <div className="md:col-span-2 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <div className="w-3.5 h-3.5 rounded bg-gray-300 dark:bg-neutral-700 shrink-0" />
                          <div className={`h-3.5 ${row.dateW} rounded bg-gray-200 dark:bg-neutral-800`} />
                        </div>
                        <div className="h-3 w-16 rounded bg-gray-200 dark:bg-neutral-800" />
                      </div>

                      <div className="md:col-span-4 space-y-2">
                        <div className={`h-5 ${row.titleW} max-w-full rounded bg-gray-300 dark:bg-neutral-700`} />
                        <div className={`h-3.5 ${row.subW} max-w-full rounded bg-gray-200 dark:bg-neutral-800`} />
                      </div>

                      <div className="md:col-span-3">
                        <div className={`h-6 ${row.statusW} rounded-md bg-gray-200 dark:bg-neutral-800`} />
                      </div>

                      <div className="md:col-span-3 flex flex-wrap items-center justify-start md:justify-end gap-1.5">
                        <div className="h-7 w-24 rounded-lg bg-gray-300 dark:bg-neutral-700" />
                        <div className="h-7 w-20 rounded-lg bg-gray-200 dark:bg-neutral-800" />
                        <div className="h-7 w-7 rounded-lg bg-gray-200 dark:bg-neutral-800" />
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : filteredCartas.length === 0 ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#FAF7F2] dark:bg-[#231D18] border border-[#E5DACB] dark:border-[#352C23] flex items-center justify-center mx-auto text-[#8B2635] dark:text-[#E88E9B]">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                  {cartas.length === 0
                    ? localize(
                        'Nenhuma carta de chás salva ainda',
                        'No tea menus saved yet',
                        'Aún no hay cartas de té guardadas'
                      )
                    : localize(
                        'Nenhuma carta corresponde ao filtro',
                        'No menus match your filter',
                        'Ninguna carta coincide con el filtro'
                      )}
                </h4>
                <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                  {cartas.length === 0
                    ? localize(
                        'Monte a curadoria de blends do seu restaurante, hotel ou cafeteria e salve-a no histórico oficial do estabelecimento.',
                        'Design a curated blend menu for your venue and save it to your establishment history.',
                        'Diseña una carta de blends para tu establecimiento y guárdala en el historial.'
                      )
                    : localize(
                        'Limpe a busca ou troque o segmento selecionado.',
                        'Clear the search query or switch the selected segment.',
                        'Limpia la búsqueda o cambia el segmento.'
                      )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {cartas.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenCarta()}
                    className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{localize('Criar Minha Primeira Carta', 'Build My First Menu', 'Crear Mi Primera Carta')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCartaSearch('');
                      setCartaSegmentFilter('all');
                    }}
                    className="px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                  >
                    {localize('Limpar filtros', 'Clear filters', 'Limpiar filtros')}
                  </button>
                )}
              </div>

              {cartas.length === 0 && starterTemplates.length > 0 && (
                <div className="pt-4 border-t border-[#EDE3D5] dark:border-[#2E251D] max-w-2xl mx-auto">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-3">
                    {localize('Ou comece a partir de um modelo editorial:', 'Or start from an editorial template:', 'O comienza desde una plantilla:')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                    {starterTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onOpenCarta(tpl)}
                        className="p-3.5 rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#8B2635]/50 transition-colors text-left cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] group-hover:text-[#8B2635] dark:group-hover:text-[#E88E9B]">
                            {tpl.name}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                        </div>
                        <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-1">
                          {tpl.businessType} · {tpl.itemCount} blends
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="pt-5 space-y-3">
              {/* Desktop Column Labels: Data | Nome da Carta | Status da Proposta | Detalhes & Ações */}
              <div className="hidden md:grid md:grid-cols-12 gap-4 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] border-b border-[#EDE3D5] dark:border-[#2E251D]">
                <div className="col-span-2">{localize('Data', 'Date', 'Fecha')}</div>
                <div className="col-span-4">{localize('Nome da Carta', 'Menu Name', 'Nombre de Carta')}</div>
                <div className="col-span-3">{localize('Status da Proposta', 'Proposal Status', 'Estado de Propuesta')}</div>
                <div className="col-span-3 text-right">{localize('Detalhes & Ações', 'Details & Actions', 'Detalles')}</div>
              </div>

              {filteredCartas.map((carta) => {
                const { items: resolvedItems } = resolveCartaBlends(carta);
                const blendCount = Math.max(resolvedItems.length, Number(carta.itemCount) || 0);
                const matchedProposal = findMatchingProposalForCarta(carta, proposals);
                const matchedStatusMeta = matchedProposal
                  ? getStatusMeta(matchedProposal.status, localize)
                  : null;
                const isConfirming = confirmDeleteCartaId === carta.id;
                const isExpanded = Boolean(expandedCartaIds[carta.id]);
                const isEditingCarta = editingCartaId === carta.id;

                return (
                  <article
                    key={carta.id}
                    className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/60 dark:bg-[#211C17] p-4 sm:p-5 space-y-4"
                  >
                    {/* Structured Row: Data | Nome da Carta | Status da Proposta | Detalhes */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start md:items-center">
                      {/* Column 1: Data */}
                      <div className="md:col-span-2 space-y-0.5">
                        <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Data', 'Date', 'Fecha')}
                        </span>
                        <div className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#C68A36] shrink-0" />
                          <span>{formatDateShort(carta.createdAt || carta.savedAt || carta.updatedAt, language)}</span>
                        </div>
                        <div className="text-[11px] text-[#70675A] dark:text-[#9E9487]">
                          {carta.source === 'cloud'
                            ? localize('Firestore', 'Firestore', 'Firestore')
                            : localize('Cache Local', 'Local Cache', 'Caché Local')}
                        </div>
                      </div>

                      {/* Column 2: Nome da Carta */}
                      <div className="md:col-span-4 min-w-0 space-y-0.5">
                        <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Nome da Carta', 'Menu Name', 'Nombre de Carta')}
                        </span>
                        <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-snug truncate">
                          {carta.name}
                        </h4>
                        <p className="text-xs text-[#6E6659] dark:text-[#A89E90] truncate">
                          {carta.establishmentName ? `${carta.establishmentName} · ` : ''}
                          {carta.businessType} · <span className="tabular-nums">{blendCount} blends</span>
                        </p>
                      </div>

                      {/* Column 3: Status da Proposta */}
                      <div className="md:col-span-3 space-y-1">
                        <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                          {localize('Status da Proposta', 'Proposal Status', 'Estado de Propuesta')}
                        </span>
                        {matchedStatusMeta && matchedProposal ? (
                          <div className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('propostas');
                                setProposalStatusFilter(matchedProposal.status);
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer ${matchedStatusMeta.badgeClass}`}
                            >
                              {matchedStatusMeta.step === 3 ? (
                                <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                              ) : matchedStatusMeta.step === 2 ? (
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Hourglass className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{matchedStatusMeta.label}</span>
                            </button>
                            <div className="text-[11px] text-[#70675A] dark:text-[#9E9487] truncate">
                              {matchedProposal.company}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-[#70675A] dark:text-[#9E9487]">
                              {localize('Sem Proposta', 'No Proposal', 'Sin Propuesta')}
                            </span>
                            <span aria-hidden="true" className="text-[#C68A36]">·</span>
                            <button
                              type="button"
                              onClick={() => onOpenLeadModal('proposta', carta.name)}
                              className="text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              {localize('Solicitar Agora', 'Request Now', 'Solicitar')}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Column 4: Expand / Open Quick Action */}
                      <div className="md:col-span-3 flex flex-wrap md:justify-end items-center gap-2">
                        <button
                          type="button"
                          disabled={loadingCuratorCartaId === carta.id}
                          onClick={() => handleOpenCartaInCurator(carta)}
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <PencilLine className="w-3.5 h-3.5" />
                          <span>
                            {loadingCuratorCartaId === carta.id
                              ? localize('Carregando...', 'Loading...', 'Cargando...')
                              : localize('Editar no Curador', 'Edit in Curator', 'Editar en Curador')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleCartaDetails(carta.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>
                            {isExpanded
                              ? localize('Ocultar', 'Hide', 'Ocultar')
                              : localize('Detalhes', 'Details', 'Detalles')}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* ── Expanded Details & Blends Breakdown ── */}
                    {isExpanded && (
                      <div className="pt-4 border-t border-[#E8DEC8] dark:border-[#322921] space-y-4">
                        {isEditingCarta ? (
                          <div className="p-3.5 rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <label className="block space-y-1">
                                <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                                  {localize('Nome da Carta', 'Menu Name', 'Nombre de Carta')}
                                </span>
                                <input
                                  type="text"
                                  maxLength={140}
                                  value={editCartaName}
                                  onChange={(e) => setEditCartaName(e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                                  {localize('Estabelecimento', 'Venue Name', 'Establecimiento')}
                                </span>
                                <input
                                  type="text"
                                  maxLength={150}
                                  value={editCartaVenue}
                                  onChange={(e) => setEditCartaVenue(e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                                />
                              </label>
                            </div>
                            <label className="block space-y-1">
                              <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                                {localize('Formato de Serviço à Mesa', 'Tableside Service Format', 'Formato de Servicio')}
                              </span>
                              <input
                                type="text"
                                maxLength={160}
                                value={editCartaService}
                                onChange={(e) => setEditCartaService(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                                {localize('Destaques Gastronômicos / Notas', 'Menu Highlights / Notes', 'Notas')}
                              </span>
                              <textarea
                                rows={2}
                                maxLength={500}
                                value={editCartaHighlights}
                                onChange={(e) => setEditCartaHighlights(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                              />
                            </label>
                            {resolvedItems.length > 0 && (
                              <div className="p-3 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] space-y-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block">
                                  {localize(
                                    'Dicas de Harmonização por Blend (notas curtas ao lado no PDF)',
                                    'Pairing Tips per Blend (short notes printed beside each blend in PDF)',
                                    'Notas de Maridaje por Blend (junto a cada blend en el PDF)'
                                  )}
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {resolvedItems.map((it, idx) => {
                                    const bId = it.blend?.id || String(idx);
                                    const locP = it.blend
                                      ? catalog.localizeProduct(it.blend, language)
                                      : it.blend;
                                    const bName = locP?.name || it.blend?.name || `Blend ${idx + 1}`;
                                    const val = resolveBlendPairingTip(
                                      editCartaDicas,
                                      bId,
                                      it.blend?.name || bName
                                    );
                                    return (
                                      <label key={bId} className="block space-y-1">
                                        <span className="text-[10.5px] font-semibold text-[#4F4639] dark:text-[#C7BFB2] truncate block">
                                          {bName}
                                        </span>
                                        <input
                                          type="text"
                                          maxLength={180}
                                          value={val}
                                          onChange={(e) => {
                                            const nextVal = e.target.value;
                                            setEditCartaDicas((prev) => {
                                              const next = { ...prev };
                                              if (it.blend?.name && it.blend.name !== bId) {
                                                delete next[it.blend.name];
                                              }
                                              if (bName !== bId) {
                                                delete next[bName];
                                              }
                                              if (nextVal) {
                                                next[bId] = nextVal;
                                              } else {
                                                delete next[bId];
                                              }
                                              return next;
                                            });
                                          }}
                                          placeholder={
                                            locP?.foodPairings?.[0]
                                              ? localize(
                                                  `Ex: Ideal com ${locP.foodPairings[0]}`,
                                                  `Ex: Ideal with ${locP.foodPairings[0]}`,
                                                  `Ej: Ideal con ${locP.foodPairings[0]}`
                                                )
                                              : localize(
                                                  'Ex: Combina com tortinha de limão ou brie',
                                                  'Ex: Pairs well with lemon tart or brie',
                                                  'Ej: Combina con tarta de limón'
                                                )
                                          }
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#191512] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                                        />
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveCartaEdit(carta)}
                                disabled={savingCartaId === carta.id}
                                className="px-3 py-1.5 rounded-lg bg-[#8B2635] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {savingCartaId === carta.id
                                  ? localize('Salvando...', 'Saving...', 'Guardando...')
                                  : localize('Salvar no Firestore', 'Save to Firestore', 'Guardar')}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewCarta({
                                    ...carta,
                                    name: storage.sanitizeText(editCartaName, 140, carta.name || 'Carta Personalizada'),
                                    establishmentName: storage.sanitizeText(editCartaVenue, 150, carta.establishmentName || ''),
                                    serviceFormat: storage.sanitizeText(editCartaService, 160, carta.serviceFormat || ''),
                                    menuHighlights: storage.sanitizeText(editCartaHighlights, 500, carta.menuHighlights || ''),
                                    dicasHarmonizacao: sanitizeDicasMap(editCartaDicas),
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg border border-[#C68A36]/70 bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#C68A36]" />
                                <span>
                                  {localize('Prévia / PDF com Dicas', 'Preview / PDF with Tips', 'Vista / PDF con Notas')}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShareCarta(carta, resolvedItems)}
                                disabled={sharingCartaId === carta.id}
                                className="px-3 py-1.5 rounded-lg border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                              >
                                <Share2 className="w-3.5 h-3.5 text-[#C68A36]" />
                                <span>
                                  {sharingCartaId === carta.id
                                    ? localize('Gerando Link...', 'Generating Link...', 'Generando...')
                                    : localize('Compartilhar Link', 'Share Link', 'Compartir Enlace')}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCartaId(null)}
                                className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
                              >
                                {localize('Cancelar', 'Cancel', 'Cancelar')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                                {localize('Público & Perfil', 'Audience Profile', 'Público')}
                              </span>
                              <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                                {carta.audienceProfile || localize('Padrão do segmento', 'Segment standard', 'Estándar')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                                {localize('Turno / Operação', 'Operating Hours', 'Horario')}
                              </span>
                              <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                                {carta.operatingHours || localize('Serviço contínuo', 'All-day service', 'Servicio continuo')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                                {localize('Atualizada em', 'Updated at', 'Actualizada el')}
                              </span>
                              <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium tabular-nums">
                                {formatDateTime(carta.updatedAt || carta.savedAt || carta.createdAt, language)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                                {localize('Documento Firestore', 'Firestore ID', 'ID Firestore')}
                              </span>
                              <span className="font-mono text-[11px] text-[#5C564D] dark:text-[#C7BFB2] truncate block">
                                {carta.id}
                              </span>
                            </div>
                            {carta.serviceFormat && (
                              <div className="sm:col-span-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                                  {localize('Ritual de Serviço à Mesa', 'Tableside Service Format', 'Servicio en Mesa')}
                                </span>
                                <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                                  {carta.serviceFormat}
                                </span>
                              </div>
                            )}
                            {carta.menuHighlights && (
                              <div className="sm:col-span-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                                  {localize('Destaques do Cardápio', 'Menu Highlights', 'Notas del Menú')}
                                </span>
                                <span className="text-[#4F4840] dark:text-[#C7BFB2]">{carta.menuHighlights}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {resolvedItems.length > 0 && (
                          <div className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#1A1613] overflow-hidden">
                            <div className="px-3.5 py-2 bg-[#FAF7F2] dark:bg-[#241E19] border-b border-[#E5DACB] dark:border-[#352C23] flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                              <span>
                                {localize('Blends Homologados na Carta', 'Curated Menu Blends', 'Blends Homologados')}
                              </span>
                              <span className="tabular-nums text-[#6E6659] dark:text-[#A89E90]">
                                {resolvedItems.length} {localize('itens', 'items', 'ítems')}
                              </span>
                            </div>
                            <div className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D]">
                              {resolvedItems.map((it, idx) => {
                                const locP = it.blend
                                  ? catalog.localizeProduct(it.blend, language)
                                  : it.blend;
                                return (
                                  <div
                                    key={it.blend?.id || idx}
                                    className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                        <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                                          {String(idx + 1).padStart(2, '0')}. {locP?.name || it.blend?.name || 'Blend'}
                                        </span>
                                        {locP?.category && (
                                          <span className="text-[11px] text-[#70675A] dark:text-[#A89E90]">
                                            · {catalog.localizeCategory(locP.category, language)}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-0.5">
                                        {it.roleInMenu}
                                        {locP?.foodPairings?.[0] ? ` · ${locP.foodPairings[0]}` : ''}
                                      </p>
                                      {it.pairingTip && (
                                        <p className="text-[11px] font-medium text-[#8B2635] dark:text-[#F3D78E] mt-1">
                                          {localize('Dica de Harmonização:', 'Pairing Tip:', 'Maridaje:')}{' '}
                                          {it.pairingTip}
                                        </p>
                                      )}
                                    </div>

                                    <div className="shrink-0 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
                                      <Thermometer className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {locP?.brewGuide?.tempC || '90°C'} · {locP?.brewGuide?.infusionTime || '3 min'}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Expanded Secondary Action Bar */}
                        <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewCarta(carta)}
                              className="px-3 py-1.5 rounded-lg border border-[#C68A36]/60 bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{localize('Prévia PDF', 'Preview PDF', 'Vista Previa')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadCartaPdf(carta)}
                              disabled={downloadingCartaId === carta.id}
                              className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                            >
                              <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                              <span>
                                {downloadingCartaId === carta.id
                                  ? localize('Gerando...', 'Exporting...', 'Generando...')
                                  : localize('PDF Oficial', 'Official PDF', 'PDF Oficial')}
                              </span>
                            </button>

                            {isCartaApproved(carta) ? (
                              <button
                                type="button"
                                onClick={() => handleDownloadCertificadoCarta(carta, matchedProposal)}
                                disabled={downloadingCertId === carta.id}
                                className="px-3 py-1.5 rounded-lg border border-[#C68A36] bg-[#C68A36]/14 hover:bg-[#C68A36]/24 text-xs font-semibold text-[#8F5F14] dark:text-[#F3D78E] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                              >
                                <Award className="w-3.5 h-3.5 text-[#C68A36]" />
                                <span>
                                  {downloadingCertId === carta.id
                                    ? localize('Gerando...', 'Generating...', 'Generando...')
                                    : localize('Certificado de Excelência', 'Certificate of Excellence', 'Certificado de Excelencia')}
                                </span>
                              </button>
                            ) : (
                              <span
                                title={localize(
                                  'Liberado automaticamente após aprovação comercial da carta',
                                  'Unlocked automatically once this tea menu proposal is approved',
                                  'Disponible tras la aprobación comercial de la carta'
                                )}
                                className="px-3 py-1.5 rounded-lg border border-dashed border-[#DFD2BF] dark:border-[#3A3027] text-xs font-medium text-[#8A8072] dark:text-[#9E9487] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                              >
                                <Award className="w-3.5 h-3.5 opacity-60" />
                                <span>
                                  {localize('Certificado após aprovação', 'Certificate on approval', 'Certificado tras aprobación')}
                                </span>
                              </span>
                            )}

                            {carta.source === 'local' && firebaseUser?.emailVerified && (
                              <button
                                type="button"
                                onClick={() => handleSyncCartaToCloud(carta)}
                                disabled={syncingCartaId === carta.id}
                                className="px-3 py-1.5 rounded-lg border border-[#2E6B34]/40 bg-[#2E6B34]/10 hover:bg-[#2E6B34]/20 text-xs font-semibold text-[#235428] dark:text-[#7FE08A] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                              >
                                <CloudUpload className="w-3.5 h-3.5" />
                                <span>
                                  {syncingCartaId === carta.id
                                    ? localize('Enviando...', 'Syncing...', 'Subiendo...')
                                    : localize('Salvar no Firestore', 'Save to Cloud', 'Guardar en Nube')}
                                </span>
                              </button>
                            )}

                            {!isEditingCarta && (
                              <button
                                type="button"
                                onClick={() => startEditCarta(carta)}
                                className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <PencilLine className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                                <span>{localize('Edição Rápida', 'Quick Edit', 'Edición Rápida')}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDuplicateCarta(carta)}
                              disabled={syncingCartaId === carta.id}
                              className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>{localize('Duplicar', 'Duplicate', 'Duplicar')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleShareCarta(carta, resolvedItems)}
                              disabled={sharingCartaId === carta.id}
                              className="px-3 py-1.5 rounded-lg border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                            >
                              <Share2 className="w-3.5 h-3.5 text-[#C68A36]" />
                              <span>
                                {sharingCartaId === carta.id
                                  ? localize('Gerando Link...', 'Generating Link...', 'Generando...')
                                  : localize('Compartilhar Link', 'Share Link', 'Compartir Enlace')}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const blendNames = resolvedItems
                                  .map((it: any) =>
                                    String(it?.blend?.name || it?.name || it?.title || '').trim()
                                  )
                                  .filter(Boolean);
                                setQrCarta({
                                  id: carta.id,
                                  name: carta.name || 'Carta de Chás Talchá',
                                  establishmentName: carta.establishmentName || userProfile?.company || '',
                                  businessType: carta.businessType || 'Restaurante',
                                  serviceFormat: carta.serviceFormat || '',
                                  audienceProfile: carta.audienceProfile || '',
                                  operatingHours: carta.operatingHours || '',
                                  menuHighlights: carta.menuHighlights || '',
                                  blends: blendNames.length > 0 ? blendNames : carta.blends || [],
                                  dicasHarmonizacao: carta.dicasHarmonizacao || {},
                                });
                              }}
                              className="px-3 py-1.5 rounded-lg border border-[#8B2635]/40 bg-white dark:bg-[#1A1613] hover:bg-[#8B2635] hover:text-white hover:border-[#8B2635] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>{localize('QR de Mesa', 'Table QR', 'QR de Mesa')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenLeadModal('proposta', carta.name)}
                              className="px-3 py-1.5 rounded-lg border border-[#C68A36]/50 bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#29221C] text-xs font-semibold text-[#8F5F14] dark:text-[#F2C374] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{localize('Pedir Proposta', 'Quote', 'Cotizar')}</span>
                            </button>
                          </div>

                          {!isConfirming ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCartaId(carta.id)}
                              className="p-1.5 rounded-lg text-[#8A8072] hover:text-[#8B2635] dark:hover:text-[#E88E9B] hover:bg-[#8B2635]/10 transition-colors cursor-pointer"
                              title={localize('Excluir carta', 'Delete menu', 'Eliminar carta')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                              <button
                                type="button"
                                onClick={() => handleDeleteCarta(carta)}
                                className="px-2 py-1 rounded-md bg-[#8B2635] text-white cursor-pointer"
                              >
                                {localize('Confirmar', 'Confirm', 'Confirmar')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCartaId(null)}
                                className="px-2 py-1 rounded-md border border-[#DFD2BF] dark:border-[#3A3027] text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
                              >
                                {localize('Cancelar', 'Cancel', 'Cancelar')}
                              </button>
                            </div>
                          )}
                        </div>

                        {sharedLinksMap[carta.id] && (
                          <div className="p-3.5 rounded-xl bg-white dark:bg-[#1A1613] border border-[#C68A36]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#7FE08A] block">
                                {sharedLinksMap[carta.id].syncedToCloud
                                  ? localize(
                                      'Link Exclusivo Ativo na Nuvem (Somente Leitura)',
                                      'Active Cloud Share Link (Read-Only)',
                                      'Enlace Activo en la Nube (Solo Lectura)'
                                    )
                                  : localize(
                                      'Link Exclusivo Gerado (Visualização Local)',
                                      'Generated Share Link (Local View)',
                                      'Enlace Generado (Vista Local)'
                                    )}
                              </span>
                              <p className="font-mono text-[11px] text-[#5C564D] dark:text-[#C7BFB2] truncate">
                                {sharedLinksMap[carta.id].shareUrl}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await copyShareUrlToClipboard(sharedLinksMap[carta.id].shareUrl);
                                  if (ok) {
                                    setCopiedShareId(carta.id);
                                    setTimeout(() => {
                                      setCopiedShareId((curr) => (curr === carta.id ? null : curr));
                                    }, 3000);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#241E19] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                {copiedShareId === carta.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                                    <span>{localize('Copiado!', 'Copied!', '¡Copiado!')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-[#8B2635]" />
                                    <span>{localize('Copiar Link', 'Copy Link', 'Copiar Enlace')}</span>
                                  </>
                                )}
                              </button>
                              <a
                                href={sharedLinksMap[carta.id].shareUrl}
                                className="px-2.5 py-1.5 rounded-lg bg-[#8B2635] text-white font-semibold inline-flex items-center gap-1 hover:bg-[#721F2B] whitespace-nowrap"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>{localize('Visualizar Carta', 'Open Menu', 'Ver Carta')}</span>
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* SECTION 2: DETALHES DAS PROPOSTAS COMERCIAIS (PENDENTE / EM ANÁLISE / APROVADA) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'propostas' && (
        <section
          id="propostas-hub"
          aria-labelledby="heading-status-propostas"
          className="rounded-3xl bg-white dark:bg-[#1A1612] border border-[#EDE3D5] dark:border-[#322921] shadow-sm overflow-hidden"
        >
          {/* Unified Header */}
          <div className="bg-gradient-to-r from-[#2f1c1d] via-[#3d2527] to-[#2f1c1d] px-5 py-4 sm:px-6 sm:py-5 text-[#faf6f0]">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="space-y-1">
                <h3
                  id="heading-status-propostas"
                  className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white"
                >
                  {localize(
                    'Propostas Comerciais B2B',
                    'Commercial Proposals B2B',
                    'Propuestas Comerciales B2B'
                  )}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#ebd5a7]">
                  <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 tabular-nums">
                    {loading ? '…' : proposals.length} {localize('proposta(s)', 'proposal(s)', 'propuesta(s)')}
                  </span>
                  <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 tabular-nums">
                    {loading ? '…' : kpis.approvedCount} {localize('aprovada(s)', 'approved', 'aprobada(s)')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenLeadModal('proposta')}
                className="talcha-tactile inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d4b67c] px-3.5 py-2 text-xs font-semibold text-[#231415] shadow-sm cursor-pointer shrink-0 self-start lg:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{localize('Nova Proposta B2B', 'New B2B Proposal', 'Nueva Propuesta')}</span>
              </button>
            </div>
          </div>

          {/* Sub-tabs (Status Pipeline) + Subtle Cross-Links */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE3D5] dark:border-[#2E261F] bg-[#FAF7F2] dark:bg-[#1E1914] px-4 py-2.5 sm:px-6">
            <div
              role="tablist"
              aria-label={localize('Sub-abas de propostas por status', 'Proposal status sub-tabs', 'Sub-pestañas de propuestas')}
              className="flex flex-wrap items-center gap-1.5"
              onKeyDown={(e) => {
                const order: Array<'all' | LeadStatus> = ['all', 'novo', 'em_atendimento', 'concluido'];
                const idx = order.indexOf(proposalStatusFilter);
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setProposalStatusFilter(order[(idx + 1) % order.length]);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setProposalStatusFilter(order[(idx - 1 + order.length) % order.length]);
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  setProposalStatusFilter(order[0]);
                } else if (e.key === 'End') {
                  e.preventDefault();
                  setProposalStatusFilter(order[order.length - 1]);
                }
              }}
            >
              {(
                [
                  { id: 'all', label: localize('Todas', 'All', 'Todas'), count: proposals.length },
                  { id: 'novo', label: localize('Pendentes', 'Pending', 'Pendientes'), count: kpis.pendingCount },
                  { id: 'em_atendimento', label: localize('Em Análise', 'Under Review', 'En Análisis'), count: kpis.inReviewCount },
                  { id: 'concluido', label: localize('Aprovadas', 'Approved', 'Aprobadas'), count: kpis.approvedCount },
                ] as const
              ).map((tab) => {
                const active = proposalStatusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`propostas-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`propostas-panel-${tab.id}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setProposalStatusFilter(tab.id)}
                    className={`talcha-tab-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2f1c1d] text-[#faf6f0] shadow-sm'
                        : 'bg-white dark:bg-[#171310] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E3D6C5] dark:border-[#352C23] hover:border-[#8B2635]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      key={`${tab.id}-cnt-${loading ? 'l' : tab.count}-${active ? 'a' : 'i'}`}
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active ? 'talcha-count-pop bg-white/20 text-white' : 'bg-[#F1E8DB] text-[#5C4041]'
                      }`}
                    >
                      {loading ? '…' : tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('pedidos')}
                className="talcha-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer"
              >
                <span>{localize('Pedidos', 'Orders', 'Pedidos')}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWebhooksSubTab('endpoints');
                  setActiveTab('webhooks');
                }}
                className="talcha-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#8B2635] hover:bg-white/70 dark:hover:bg-[#241E19] cursor-pointer"
              >
                <span>
                  {localize('Webhooks', 'Webhooks', 'Webhooks')}
                  {webhooksCount > 0 ? ` (${webhooksCount})` : ''}
                </span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div
            key={`propostas-panel-${proposalStatusFilter}`}
            id={`propostas-panel-${proposalStatusFilter}`}
            role="tabpanel"
            aria-labelledby={`propostas-tab-${proposalStatusFilter}`}
            className="talcha-panel-enter p-4 sm:p-6 space-y-4"
          >
            {/* Compact Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 sm:flex-initial min-w-[210px]">
                  <Search className="w-3.5 h-3.5 text-[#8A8072] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={proposalSearch}
                    onChange={(e) => setProposalSearch(e.target.value)}
                    placeholder={localize('Buscar empresa, carta ou nota...', 'Search company, menu or note...', 'Buscar propuesta...')}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8072] focus:outline-none focus:border-[#8B2635]"
                  />
                </div>

                <select
                  value={proposalTypeFilter}
                  onChange={(e) => setProposalTypeFilter(e.target.value as any)}
                  aria-label={localize('Filtrar por tipo', 'Filter by type', 'Filtrar por tipo')}
                  className="px-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635] cursor-pointer"
                >
                  <option value="all">{localize('Todos os interesses', 'All request types', 'Todos los tipos')}</option>
                  <option value="proposta">{localize('Proposta B2B', 'Commercial Proposal', 'Propuesta B2B')}</option>
                  <option value="experimentar">{localize('Amostras & Degustação', 'Tasting & Samples', 'Muestras')}</option>
                  <option value="carta">{localize('Curadoria de Carta', 'Menu Curation', 'Carta de Té')}</option>
                  <option value="especialista">{localize('Especialista Sommelier', 'Sommelier Consulting', 'Especialista')}</option>
                  <option value="evento">{localize('Eventos', 'Events', 'Eventos')}</option>
                </select>

                {(proposalStatusFilter !== 'all' || proposalTypeFilter !== 'all' || proposalSearch.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      setProposalSearch('');
                      setProposalStatusFilter('all');
                      setProposalTypeFilter('all');
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[#8B2635]/30 bg-[#8B2635]/8 text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer whitespace-nowrap"
                  >
                    {localize('Limpar filtros', 'Clear filters', 'Limpiar filtros')}
                  </button>
                )}
              </div>

              <span className="text-[11px] font-medium text-[#6E6659] dark:text-[#A89E90] tabular-nums hidden sm:inline">
                {loading
                  ? localize('Sincronizando Firestore...', 'Syncing Firestore...', 'Sincronizando Firestore...')
                  : localize(
                      `Exibindo ${filteredProposals.length} de ${proposals.length}`,
                      `Showing ${filteredProposals.length} of ${proposals.length}`,
                      `Mostrando ${filteredProposals.length} de ${proposals.length}`
                    )}
              </span>
            </div>

          {loading ? (
            <div
              role="status"
              aria-label={localize('Carregando propostas comerciais do Firestore...', 'Loading commercial proposals from Firestore...', 'Cargando propuestas comerciales...')}
              className="space-y-4 pt-5 animate-pulse"
            >
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/70 dark:bg-[#231D18] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="h-3 w-24 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
                        <div className="h-3 w-20 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
                        <div className="h-3 w-28 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
                      </div>
                      <div className="h-5 w-56 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
                      <div className="h-3.5 w-72 max-w-full rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
                    </div>
                    <div className="h-6 w-24 rounded-md bg-[#E5DACB] dark:bg-[#352C23] shrink-0" />
                  </div>
                  <div className="h-10 w-full rounded-lg bg-[#EDE3D5]/70 dark:bg-[#2E251D]/80" />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-28 rounded-lg bg-[#EDE3D5] dark:bg-[#2E251D]" />
                      <div className="h-7 w-24 rounded-lg bg-[#EDE3D5] dark:bg-[#2E251D]" />
                    </div>
                    <div className="h-7 w-20 rounded-lg bg-[#E5DACB] dark:bg-[#352C23]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProposals.length === 0 ? (
            <div className="talcha-empty-state py-11 px-5 text-center rounded-2xl border border-dashed border-[#D9C8B0] dark:border-[#3A3027] bg-[#FAF7F2]/75 dark:bg-[#1D1813] space-y-4">
              <div className="talcha-empty-icon w-12 h-12 rounded-2xl bg-white dark:bg-[#26201A] border border-[#E5DACB] dark:border-[#3B3229] shadow-sm flex items-center justify-center mx-auto text-[#C68A36]">
                <Briefcase className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                  {proposals.length === 0
                    ? localize(
                        'Nenhuma proposta comercial enviada',
                        'No commercial proposals submitted yet',
                        'Aún no hay propuestas comerciales enviadas'
                      )
                    : localize(
                        'Nenhuma proposta corresponde aos filtros',
                        'No proposals match your filters',
                        'Ninguna propuesta coincide con los filtros'
                      )}
                </h4>
                <p className="text-xs text-[#6E6659] dark:text-[#A89E90] leading-relaxed">
                  {proposals.length === 0
                    ? localize(
                        'Solicite uma cotação atacado, kit de degustação ou implantação de carta para acompanhar o status (Pendente, Em Análise e Aprovada).',
                        'Request a wholesale quote, tasting kit or menu rollout to track proposal status.',
                        'Solicita una cotización mayorista o kit de degustación para seguir tu propuesta.'
                      )
                    : localize(
                        'Ajuste os filtros de busca ou status para visualizar outras solicitações.',
                        'Adjust the search or status filters to view other requests.',
                        'Ajusta los filtros para ver otras solicitudes.'
                      )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {proposals.length === 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenLeadModal('proposta')}
                      className="talcha-tactile px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{localize('Solicitar Primeira Proposta', 'Request First Proposal', 'Solicitar Primera Propuesta')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('cartas')}
                      className="talcha-tactile px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{localize('Abrir Cartas Salvas', 'Open Saved Menus', 'Abrir Cartas')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setProposalSearch('');
                      setProposalStatusFilter('all');
                      setProposalTypeFilter('all');
                    }}
                    className="talcha-tactile px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                  >
                    {localize('Limpar filtros', 'Clear filters', 'Limpiar filtros')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-5">
              {filteredProposals.map((lead) => {
                const statusInfo = getStatusMeta(lead.status, localize);
                const isEditing = editingProposalId === lead.id;
                const isConfirmingDelete = confirmDeleteProposalId === lead.id;
                const canEdit = lead.status !== 'concluido';

                const waMessage = encodeURIComponent(
                  localize(
                    `Olá equipe Talchá! Gostaria de acompanhar minha proposta comercial "${lead.company}" (Ref: ${lead.id} · Status atual: ${statusInfo.label}).`,
                    `Hello Talchá team! I would like an update on my commercial proposal for "${lead.company}" (Ref: ${lead.id} · Status: ${statusInfo.label}).`,
                    `¡Hola equipo Talchá! Quisiera consultar el estado de mi propuesta para "${lead.company}" (Ref: ${lead.id}).`
                  )
                );

                return (
                  <article
                    key={lead.id}
                    className="talcha-card-lift rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/60 dark:bg-[#211C17] hover:border-[#C68A36]/70 p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                          <span className="font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                            {getInterestLabel(lead.interestType, localize)}
                          </span>
                          <span aria-hidden="true" className="text-[#C68A36]">·</span>
                          <span className="tabular-nums">
                            {formatDateShort(lead.createdAt, language)}
                          </span>
                          {lead.city && (
                            <>
                              <span aria-hidden="true" className="text-[#C68A36]">·</span>
                              <span>{lead.city}</span>
                            </>
                          )}
                          <span aria-hidden="true" className="text-[#C68A36]">·</span>
                          <span className="font-mono text-[10px]">{lead.id}</span>
                        </div>

                        <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                          {lead.company}
                        </h4>

                        <p className="text-xs text-[#4F4840] dark:text-[#C7BFB2]">
                          <span className="font-semibold">{lead.name}</span>
                          {lead.role ? ` (${lead.role})` : ''} · {lead.email}
                          {lead.whatsapp ? ` · ${lead.whatsapp}` : ''}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.step === 3 ? (
                            <BadgeCheck className="w-3.5 h-3.5" />
                          ) : statusInfo.step === 2 ? (
                            <Clock className="w-3.5 h-3.5" />
                          ) : (
                            <Hourglass className="w-3.5 h-3.5" />
                          )}
                          <span>{statusInfo.label}</span>
                        </span>

                        {user.role === 'admin' && (
                          <select
                            value={lead.status}
                            disabled={updatingStatusId === lead.id}
                            onChange={(e) => handleAdminStatusChange(lead, e.target.value as LeadStatus)}
                            aria-label={localize('Alterar status da proposta', 'Change proposal status', 'Cambiar estado')}
                            className="px-2 py-1 rounded-md border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <option value="novo">{localize('Pendente', 'Pending', 'Pendiente')}</option>
                            <option value="em_atendimento">{localize('Em Análise', 'Under Review', 'En Análisis')}</option>
                            <option value="concluido">{localize('Aprovada', 'Approved', 'Aprobada')}</option>
                          </select>
                        )}
                      </div>
                    </div>

                    {/* 3-Step Pipeline Tracker (Pendente -> Em Análise -> Aprovada) */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {[
                        {
                          step: 1,
                          title: localize('1. Pendente', '1. Pending', '1. Pendiente'),
                        },
                        {
                          step: 2,
                          title: localize('2. Em Análise', '2. Under Review', '2. En Análisis'),
                        },
                        {
                          step: 3,
                          title: localize('3. Aprovada', '3. Approved', '3. Aprobada'),
                        },
                      ].map((stage) => {
                        const reached = statusInfo.step >= stage.step;
                        return (
                          <div key={stage.step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                reached
                                  ? stage.step === 3 && statusInfo.step === 3
                                    ? 'bg-[#2E6B34] dark:bg-[#6FD47B]'
                                    : 'bg-[#8B2635] dark:bg-[#E88E9B]'
                                  : 'bg-[#E5DACB] dark:bg-[#352C23]'
                              }`}
                            />
                            <div
                              className={`text-[11px] font-semibold flex items-center gap-1 ${
                                reached
                                  ? 'text-[#1E1B18] dark:text-[#FAF8F5]'
                                  : 'text-[#8A8072] dark:text-[#786F63]'
                              }`}
                            >
                              {reached && <Check className="w-3 h-3 shrink-0" />}
                              <span className="truncate">{stage.title}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {!isEditing ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E8DEC8] dark:border-[#322921] text-xs">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                            {localize('Carta / Blend de Interesse', 'Tea / Menu Interest', 'Carta / Blend')}
                          </span>
                          <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                            {lead.recommendedTeaName || localize('Portfólio B2B Completo', 'Full B2B Portfolio', 'Portafolio B2B')}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                            {localize('Volume Estimado', 'Estimated Volume', 'Volumen Estimado')}
                          </span>
                          <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
                            {lead.estimatedQuantity || localize('Sob demanda', 'On demand', 'Bajo demanda')}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                            {localize('Última Atualização', 'Last Updated', 'Última Actualización')}
                          </span>
                          <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-medium tabular-nums">
                            {formatDateTime(lead.updatedAt || lead.createdAt, language)}
                          </span>
                        </div>
                        {lead.contactPreference && (
                          <div className="sm:col-span-3">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                              {localize('Preferência de Contato', 'Preferred Contact Channel', 'Preferencia de Contacto')}
                            </span>
                            <span className="text-[#1E1B18] dark:text-[#FAF8F5] font-semibold">
                              {lead.contactPreference === 'email'
                                ? localize('E-mail Corporativo', 'Corporate Email', 'Correo Corporativo')
                                : 'WhatsApp'}
                            </span>
                          </div>
                        )}
                        {lead.notes && (
                          <div className="sm:col-span-3">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
                              {localize('Observações Enviadas', 'Submitted Notes', 'Observaciones')}
                            </span>
                            <p className="text-[#4F4840] dark:text-[#C7BFB2] mt-0.5 leading-relaxed">
                              {lead.notes}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-[#E8DEC8] dark:border-[#322921] space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                              {localize('Volume Estimado Mensal', 'Estimated Monthly Volume', 'Volumen Mensual')}
                            </span>
                            <input
                              type="text"
                              maxLength={120}
                              value={editQty}
                              onChange={(e) => setEditQty(e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                            />
                          </label>
                        </div>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                            {localize('Observações da Proposta', 'Proposal Notes', 'Observaciones')}
                          </span>
                          <textarea
                            rows={2}
                            maxLength={1000}
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                          />
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveProposalEdit(lead)}
                            disabled={savingProposal}
                            className="px-3 py-1.5 rounded-lg bg-[#8B2635] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {savingProposal
                              ? localize('Salvando...', 'Saving...', 'Guardando...')
                              : localize('Salvar Alterações', 'Save Changes', 'Guardar')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProposalId(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
                          >
                            {localize('Cancelar', 'Cancel', 'Cancelar')}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E8DEC8] dark:border-[#322921] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                        {statusInfo.desc}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`https://wa.me/${storage.commercialContact.cleanPhone}?text=${waMessage}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#2E6B34]/12 hover:bg-[#2E6B34]/20 text-[#235428] dark:text-[#7FE08A] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{localize('Acompanhar no WhatsApp', 'Follow up on WhatsApp', 'Seguir por WhatsApp')}</span>
                        </a>

                        {canEdit && !isEditing && (
                          <button
                            type="button"
                            onClick={() => startEditProposal(lead)}
                            className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#F5EFE4] dark:hover:bg-[#29221C] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <PencilLine className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                            <span>{localize('Editar', 'Edit', 'Editar')}</span>
                          </button>
                        )}

                        {!isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProposalId(lead.id)}
                            className="p-1.5 rounded-lg text-[#8A8072] hover:text-[#8B2635] dark:hover:text-[#E88E9B] hover:bg-[#8B2635]/10 transition-colors cursor-pointer"
                            title={localize('Excluir solicitação', 'Delete request', 'Eliminar solicitud')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => handleDeleteProposal(lead)}
                              className="px-2 py-1 rounded-md bg-[#8B2635] text-white cursor-pointer"
                            >
                              {localize('Confirmar', 'Confirm', 'Confirmar')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProposalId(null)}
                              className="px-2 py-1 rounded-md border border-[#DFD2BF] dark:border-[#3A3027] text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer"
                            >
                              {localize('Cancelar', 'Cancel', 'Cancelar')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          </div>
        </section>
      )}

      {activeTab === 'cartas_cha' && (
        <CartasChaFirestoreSection
          variant="embedded"
          hideHeader={true}
          onOpenCarta={handleOpenCartaChaDocInCurator}
          onOpenLeadModal={(interestType, recommendedTeaName) =>
            onOpenLeadModal((interestType as LeadInterestType) || 'proposta', recommendedTeaName)
          }
        />
      )}

      {previewCarta && (() => {
        const { tpl, items } = resolveCartaBlends(previewCarta);
        let clientLogoDataUrl: string | null = null;
        try {
          clientLogoDataUrl = localStorage.getItem('talcha_carta_client_logo') || null;
        } catch {}
        return (
          <CartaPdfPreviewModal
            isOpen={true}
            onClose={() => setPreviewCarta(null)}
            establishmentName={previewCarta.establishmentName || userProfile?.company || previewCarta.name}
            businessType={previewCarta.businessType || 'Restaurante'}
            audienceProfile={previewCarta.audienceProfile || ''}
            operatingHours={previewCarta.operatingHours || ''}
            menuHighlights={previewCarta.menuHighlights || ''}
            serviceFormat={previewCarta.serviceFormat || ''}
            cartaTitle={previewCarta.cartaTitle || tpl?.title || previewCarta.name}
            cartaSubtitle={tpl?.subtitle || ''}
            strategicRationale={tpl?.strategicRationale || ''}
            language={language}
            items={items}
            dicasHarmonizacao={previewCarta.dicasHarmonizacao || {}}
            isDownloading={downloadingCartaId === previewCarta.id}
            onDownloadPdf={async (opts) => {
              if (downloadingCartaId) return;
              setDownloadingCartaId(previewCarta.id);
              try {
                await pdf.downloadCartaPdf({
                  establishmentName:
                    previewCarta.establishmentName || userProfile?.company || previewCarta.name,
                  businessType: previewCarta.businessType || 'Restaurante',
                  audienceProfile: previewCarta.audienceProfile || '',
                  operatingHours: previewCarta.operatingHours || '',
                  menuHighlights: previewCarta.menuHighlights || '',
                  serviceFormat: previewCarta.serviceFormat || '',
                  cartaTitle: previewCarta.cartaTitle || tpl?.title || previewCarta.name,
                  cartaSubtitle: tpl?.subtitle || '',
                  strategicRationale: tpl?.strategicRationale || '',
                  items,
                  dicasHarmonizacao: previewCarta.dicasHarmonizacao || {},
                  language: opts.language,
                  theme: opts.theme,
                  mode: opts.mode,
                  clientLogoDataUrl,
                });
              } finally {
                setDownloadingCartaId(null);
              }
            }}
          />
        );
      })()}

      {conversionModalOpen && (
        <ConversaoPedidoModal
          isOpen={conversionModalOpen}
          onClose={() => setConversionModalOpen(false)}
          proposals={propostasB2BList}
          initialProposalId={conversionInitialPropId}
          initialTab={conversionModalTab}
          uid={firebaseUser?.uid || user?.uid}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          isAdmin={
            user?.role === 'admin' ||
            String(firebaseUser?.email || '').toLowerCase() === 'comercial4@talcha.com.br'
          }
          establishmentFallback={establishmentTitle}
          requesterFallback={userProfile?.displayName || user?.name || user?.email || 'Compras B2B'}
          language={language}
          onOrderConverted={({ proposalId, orderId, orderNumber, orderCreatedAt }: any) => {
            setPropostasB2BList((prev) =>
              prev.map((p) =>
                p.id === proposalId ? { ...p, orderId, orderNumber, orderCreatedAt } : p
              )
            );
            setPropostasRefreshTick((t) => t + 1);
          }}
          onJumpToOrders={() => {
            setActiveTab('pedidos');
            setTimeout(() => {
              document
                .getElementById('dashboard-historico-pedidos-anchor')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 120);
          }}
          onOpenPropostasHub={() => {
            try {
              window.dispatchEvent(new CustomEvent('talcha_open_tab', { detail: 'propostas_b2b' }));
            } catch {}
          }}
          onRefreshProposals={() => setPropostasRefreshTick((t) => t + 1)}
          onStatusFeedback={showFeedback}
        />
      )}

      <QrTableMenuModal
        isOpen={Boolean(qrCarta)}
        carta={qrCarta}
        existingShareUrl={qrCarta ? sharedLinksMap[qrCarta.id]?.shareUrl : undefined}
        language={language}
        onClose={() => setQrCarta(null)}
        onShareUrlReady={(cartaId, shareUrl, syncedToCloud) => {
          setSharedLinksMap((prev) => ({
            ...prev,
            [cartaId]: { shareUrl, syncedToCloud },
          }));
        }}
        onStatusFeedback={showFeedback}
      />
    </div>
  );
}

export function DashboardEstabelecimento(props: DashboardEstabelecimentoProps) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <DashboardErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <DashboardEstabelecimentoInner key={resetKey} {...props} />
    </DashboardErrorBoundary>
  );
}

export default DashboardEstabelecimento;
