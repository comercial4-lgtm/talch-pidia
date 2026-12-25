/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Link2,
  LogIn,
  MessageCircle,
  PackageCheck,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  ShieldOff,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { dispatchSupplierWebhookEvent } from '../services/supplierWebhooksService';
import {
  buildPropostaShareUrl,
  copyPropostaShareUrl,
  decodeSharedPropostaDoc,
  generatePropostaShareId,
  type SharedPropostaSnapshot,
} from '../utils/sharedPropostaService';

export type PropostaB2BStatus =
  | 'pendente'
  | 'em_analise'
  | 'ajustes_solicitados'
  | 'aprovada'
  | 'recusada';

export interface PropostaB2BDoc {
  id: string;
  uid: string;
  ownerId: string;
  codigo: string;
  sourceCartaId?: string;
  titulo: string;
  estabelecimento: string;
  segmento: string;
  formatoServico?: string;
  status: PropostaB2BStatus;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PropostasB2BHubProps {
  onOpenCarta?: () => void;
  onOpenSimulator?: () => void;
  onOpenCotacao?: () => void;
  onOpenOrders?: () => void;
}

const CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LEN: 128,
  MAX_CODIGO_LEN: 40,
  MAX_TITULO_LEN: 140,
  MAX_ESTAB_LEN: 150,
  MAX_SEG_LEN: 80,
  MAX_FORMATO_LEN: 160,
  MAX_CONDICAO_LEN: 80,
  MAX_OBS_LEN: 800,
  MAX_BLENDS: 20,
  MAX_BLEND_LEN: 80,
  MAX_APROV_NOME_LEN: 120,
  MAX_APROV_CARGO_LEN: 80,
  MAX_PO_LEN: 60,
  MAX_DECISAO_NOTA_LEN: 500,
} as const;

const ADMIN_EMAIL = 'comercial4@talcha.com.br';
const COST_PER_CUP_BASE = 1.45;
const DAYS_PER_MONTH = 26;

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || {};
}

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

function decodeFirestoreDoc(docObj: any): Record<string, any> | null {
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

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, CONSTRAINTS.MAX_ID_LEN);
  return cleaned || `prop_${Date.now()}`;
}

function sanitizeStr(raw: unknown, max: number, fallback = ''): string {
  const trimmed = String(raw ?? '').trim().slice(0, max);
  return trimmed || fallback;
}

function formatBrl(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateBr(iso?: string | null): string {
  if (!iso) return '—';
  const str = String(iso);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(str);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function buildDefaultValidityDate(days = 15): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateProposalCode(): string {
  const year = new Date().getFullYear();
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `PROP-${year}-${rand}`;
}

function generateReplenishmentOrderNumber(seed?: string): string {
  const year = new Date().getFullYear();
  if (seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
    }
    return `REP-${year}-${String(1000 + Math.abs(hash)).slice(0, 4)}`;
  }
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `REP-${year}-${rand}`;
}

function estimateStarterOrderTins(prop: Pick<PropostaB2BDoc, 'investimentoInicial' | 'xicarasDia' | 'blends'>): {
  totalTins: number;
  estimatedKg: number;
} {
  const blendFloor = Math.max(1, Array.isArray(prop.blends) ? prop.blends.length : 1);
  let calc = blendFloor;
  if (typeof prop.investimentoInicial === 'number' && prop.investimentoInicial > 0) {
    calc = Math.round(prop.investimentoInicial / 181.25);
  } else if (prop.xicarasDia > 0) {
    calc = Math.round((prop.xicarasDia * DAYS_PER_MONTH) / 125);
  }
  const totalTins = Math.max(1, Math.min(500, Math.max(blendFloor, calc)));
  const estimatedKg = Math.max(0.25, Math.min(250, Number((totalTins * 0.25).toFixed(2))));
  return { totalTins, estimatedKg };
}

type ValidityAlert =
  | { kind: 'expired'; daysDiff: number }
  | { kind: 'expiring_soon'; daysDiff: number }
  | null;

function getValidityAlert(prop: PropostaB2BDoc): ValidityAlert {
  if (prop.status === 'aprovada' || prop.status === 'recusada') return null;
  if (!prop.validadeAte || !/^\d{4}-\d{2}-\d{2}$/.test(prop.validadeAte)) return null;
  const [y, m, d] = prop.validadeAte.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysDiff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (daysDiff < 0) return { kind: 'expired', daysDiff };
  if (daysDiff <= 3) return { kind: 'expiring_soon', daysDiff };
  return null;
}

function formatShortDateBr(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function hasBuyerViews(shared?: SharedPropostaSnapshot): boolean {
  if (!shared) return false;
  return Boolean(shared.visualizadaEm || (typeof shared.visualizacoesCount === 'number' && shared.visualizacoesCount > 0));
}

function emitSummaryEvent(list: PropostaB2BDoc[]) {
  try {
    const pendingCount = list.filter(
      (p) => p.status === 'pendente' || p.status === 'em_analise' || p.status === 'ajustes_solicitados'
    ).length;
    const approvedCount = list.filter((p) => p.status === 'aprovada').length;
    const revisionsCount = list.filter((p) => p.status === 'ajustes_solicitados').length;
    const approvedMonthly = list
      .filter((p) => p.status === 'aprovada')
      .reduce((acc, p) => acc + (Number(p.valorMensalEstimado) || 0), 0);
    const openMonthly = list
      .filter((p) => p.status !== 'aprovada' && p.status !== 'recusada')
      .reduce((acc, p) => acc + (Number(p.valorMensalEstimado) || 0), 0);
    window.dispatchEvent(
      new CustomEvent('talcha_propostas_summary', {
        detail: {
          total: list.length,
          pendingCount,
          approvedCount,
          revisionsCount,
          approvedMonthly,
          openMonthly,
        },
      })
    );
  } catch {
    // ignore event errors
  }
}

export default function PropostasB2BHub({
  onOpenCarta,
  onOpenSimulator,
  onOpenCotacao,
  onOpenOrders,
}: PropostasB2BHubProps) {
  const bridge = getBridge();
  const langCtx = bridge.useLang
    ? bridge.useLang()
    : { language: 'pt', localize: (pt: string) => pt };
  const authCtx = bridge.useAuth
    ? bridge.useAuth()
    : { user: null, setIsAuthModalOpen: () => {} };
  const haptics = bridge.haptics;
  const audio = bridge.audio;
  const fb = bridge.firebase;
  const commercialContact = bridge.storage?.commercialContact || {
    cleanPhone: '5511925963961',
    phone: '(11) 92596-3961',
    email: 'comercial4@talcha.com.br',
  };

  const { language, localize } = langCtx;
  const { user, setIsAuthModalOpen } = authCtx;
  const currentUser = fb?.auth?.currentUser || user;
  const uid: string | null = currentUser?.uid || null;
  const emailVerified = Boolean(currentUser?.emailVerified);
  const isAdmin =
    Boolean(currentUser?.email) &&
    String(currentUser.email).toLowerCase() === ADMIN_EMAIL &&
    emailVerified;

  const [propostas, setPropostas] = useState<PropostaB2BDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState<'todos' | 'followup' | PropostaB2BStatus>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [generatingOrderId, setGeneratingOrderId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [sharedMap, setSharedMap] = useState<Record<string, SharedPropostaSnapshot>>({});

  // Create form drawer state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  const [formTitulo, setFormTitulo] = useState('Proposta Carta de Chás Signature');
  const [formEstab, setFormEstab] = useState('');
  const [formSegmento, setFormSegmento] = useState('Restaurante');
  const [formFormato, setFormFormato] = useState('Serviço de Salão · Infusor Vapt Vupt');
  const [formXicarasDia, setFormXicarasDia] = useState(25);
  const [formPrecoXicara, setFormPrecoXicara] = useState(18);
  const [formInvestInicial, setFormInvestInicial] = useState(1250);
  const [formCondicao, setFormCondicao] = useState('28 dias (faturado B2B)');
  const [formPrazoDias, setFormPrazoDias] = useState(5);
  const [formValidade, setFormValidade] = useState(() => buildDefaultValidityDate(15));
  const [formBlendsText, setFormBlendsText] = useState(
    'Earl Grey Especial, Cherry Rose, Doce Amêndoa, Gengibre Fresh'
  );
  const [formObs, setFormObs] = useState('');

  // Decision inputs keyed by proposal ID
  const [decisionForms, setDecisionForms] = useState<
    Record<string, { nome: string; cargo: string; po: string; nota: string }>
  >({});

  const getDecisionForm = (prop: PropostaB2BDoc) => {
    const existing = decisionForms[prop.id];
    if (existing) return existing;
    return {
      nome: prop.aprovadoPorNome || currentUser?.displayName || '',
      cargo: prop.aprovadoPorCargo || 'Gerente de Compras',
      po: prop.numeroPedidoCompra || '',
      nota: prop.decisaoNota || '',
    };
  };

  const updateDecisionField = (
    prop: PropostaB2BDoc,
    field: 'nome' | 'cargo' | 'po' | 'nota',
    value: string
  ) => {
    setDecisionForms((prev) => ({
      ...prev,
      [prop.id]: {
        ...getDecisionForm(prop),
        [field]: value,
      },
    }));
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((cur) => (cur && cur.text === text ? null : cur));
    }, 4500);
  };

  const playClick = () => {
    try {
      audio?.playClickTone?.();
      haptics?.light?.();
    } catch {
      // ignore
    }
  };

  // Pre-fill create form from any saved local menu/carta when opened
  const openCreateFromContext = useCallback(() => {
    playClick();
    setEditingDraftId(null);
    const savedCartas = bridge.storage?.getCartas ? bridge.storage.getCartas() : [];
    const latestCarta = Array.isArray(savedCartas) && savedCartas.length > 0 ? savedCartas[0] : null;
    const draftOverride = (globalThis as any).__TALCHA_PROPOSTA_DRAFT__ || null;

    if (draftOverride) {
      setFormTitulo(sanitizeStr(draftOverride.titulo, CONSTRAINTS.MAX_TITULO_LEN, 'Proposta Carta de Chás Signature'));
      setFormEstab(sanitizeStr(draftOverride.estabelecimento, CONSTRAINTS.MAX_ESTAB_LEN, ''));
      setFormSegmento(sanitizeStr(draftOverride.segmento, CONSTRAINTS.MAX_SEG_LEN, 'Restaurante'));
      if (draftOverride.formatoServico) {
        setFormFormato(sanitizeStr(draftOverride.formatoServico, CONSTRAINTS.MAX_FORMATO_LEN, 'Serviço de Salão · Infusor Vapt Vupt'));
      }
      if (draftOverride.blends?.length) {
        setFormBlendsText(draftOverride.blends.slice(0, CONSTRAINTS.MAX_BLENDS).join(', '));
      }
      if (Number(draftOverride.xicarasDia) > 0) setFormXicarasDia(Number(draftOverride.xicarasDia));
      if (Number(draftOverride.precoVendaXicara) > 0) setFormPrecoXicara(Number(draftOverride.precoVendaXicara));
      if (Number(draftOverride.investimentoInicial) >= 0 && draftOverride.investimentoInicial !== undefined && draftOverride.investimentoInicial !== null) {
        setFormInvestInicial(Math.round(Number(draftOverride.investimentoInicial)));
      }
      if (typeof draftOverride.observacoes === 'string' && draftOverride.observacoes.trim()) {
        setFormObs(sanitizeStr(draftOverride.observacoes, CONSTRAINTS.MAX_OBS_LEN));
      }
      (globalThis as any).__TALCHA_PROPOSTA_DRAFT__ = null;
    } else if (latestCarta) {
      setFormTitulo(
        sanitizeStr(`Proposta · ${latestCarta.name || 'Carta de Chás B2B'}`, CONSTRAINTS.MAX_TITULO_LEN)
      );
      setFormEstab(sanitizeStr(latestCarta.establishmentName || '', CONSTRAINTS.MAX_ESTAB_LEN));
      setFormSegmento(sanitizeStr(latestCarta.businessType || 'Restaurante', CONSTRAINTS.MAX_SEG_LEN));
      if (Array.isArray(latestCarta.blends) && latestCarta.blends.length > 0) {
        setFormBlendsText(latestCarta.blends.slice(0, CONSTRAINTS.MAX_BLENDS).join(', '));
      }
    }
    setFormValidade(buildDefaultValidityDate(15));
    setShowCreateForm(true);
  }, [bridge.storage]);

  // Listen for external "create proposal" requests (e.g. from Carta/Simulator/Cotacao/Header CTA)
  useEffect(() => {
    // Handle cold-load handoff when draft was set before lazy chunk finished mounting
    if ((globalThis as any).__TALCHA_PROPOSTA_DRAFT__) {
      openCreateFromContext();
    }
    const onRequestNew = () => openCreateFromContext();
    window.addEventListener('talcha_open_new_proposta', onRequestNew);
    return () => window.removeEventListener('talcha_open_new_proposta', onRequestNew);
  }, [openCreateFromContext]);

  const fetchPropostas = useCallback(async () => {
    if (!uid || !fb?.config?.projectId || !fb?.auth?.currentUser) {
      setPropostas([]);
      emitSummaryEvent([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const idToken = await fb.auth.currentUser.getIdToken();
      const dbId = fb.config.firestoreDatabaseId || '(default)';
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        fb.config.projectId
      )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;

      const structuredQuery: Record<string, any> = {
        from: [{ collectionId: 'propostas_b2b' }],
        limit: 50,
      };
      if (!isAdmin) {
        structuredQuery.where = {
          compositeFilter: {
            op: 'AND',
            filters: [
              {
                fieldFilter: {
                  field: { fieldPath: 'ownerId' },
                  op: 'EQUAL',
                  value: { stringValue: uid },
                },
              },
              {
                fieldFilter: {
                  field: { fieldPath: 'uid' },
                  op: 'EQUAL',
                  value: { stringValue: uid },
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

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        if (res.status === 403) {
          throw new Error(
            localize(
              'Verifique seu e-mail para acessar suas propostas comerciais.',
              'Please verify your email to access your commercial proposals.',
              'Verifica tu correo para acceder a tus propuestas comerciales.'
            )
          );
        }
        throw new Error(errBody || `HTTP ${res.status}`);
      }

      const json = await res.json();
      const rows: PropostaB2BDoc[] = [];
      if (Array.isArray(json)) {
        for (const entry of json) {
          if (entry && entry.document) {
            const parsed = decodeFirestoreDoc(entry.document);
            if (parsed && parsed.id && parsed.titulo) {
              rows.push({
                id: String(parsed.id),
                uid: String(parsed.uid || ''),
                ownerId: String(parsed.ownerId || ''),
                codigo: String(parsed.codigo || 'PROP-B2B'),
                sourceCartaId: parsed.sourceCartaId ? String(parsed.sourceCartaId) : undefined,
                titulo: String(parsed.titulo || ''),
                estabelecimento: String(parsed.estabelecimento || ''),
                segmento: String(parsed.segmento || 'Restaurante'),
                formatoServico: parsed.formatoServico ? String(parsed.formatoServico) : undefined,
                status: (['pendente', 'em_analise', 'ajustes_solicitados', 'aprovada', 'recusada'].includes(
                  parsed.status
                )
                  ? parsed.status
                  : 'pendente') as PropostaB2BStatus,
                valorMensalEstimado: Number(parsed.valorMensalEstimado || 0),
                margemBrutaPct: Number(parsed.margemBrutaPct || 0),
                investimentoInicial:
                  typeof parsed.investimentoInicial === 'number' ? parsed.investimentoInicial : undefined,
                xicarasDia: Number(parsed.xicarasDia || 1),
                precoVendaXicara: Number(parsed.precoVendaXicara || 16),
                condicaoPagamento: parsed.condicaoPagamento ? String(parsed.condicaoPagamento) : undefined,
                prazoEntregaDias:
                  typeof parsed.prazoEntregaDias === 'number' ? parsed.prazoEntregaDias : undefined,
                validadeAte: parsed.validadeAte ? String(parsed.validadeAte) : undefined,
                itensCount: Number(parsed.itensCount || 1),
                blends: Array.isArray(parsed.blends) ? parsed.blends.map(String) : [],
                observacoesComerciais: parsed.observacoesComerciais
                  ? String(parsed.observacoesComerciais)
                  : undefined,
                aprovadoPorNome: parsed.aprovadoPorNome ? String(parsed.aprovadoPorNome) : undefined,
                aprovadoPorCargo: parsed.aprovadoPorCargo ? String(parsed.aprovadoPorCargo) : undefined,
                numeroPedidoCompra: parsed.numeroPedidoCompra ? String(parsed.numeroPedidoCompra) : undefined,
                decisaoNota: parsed.decisaoNota ? String(parsed.decisaoNota) : undefined,
                decisaoEm: parsed.decisaoEm ? String(parsed.decisaoEm) : undefined,
                orderId: parsed.orderId ? String(parsed.orderId) : undefined,
                orderNumber: parsed.orderNumber ? String(parsed.orderNumber) : undefined,
                orderCreatedAt: parsed.orderCreatedAt ? String(parsed.orderCreatedAt) : undefined,
                createdAt: parsed.createdAt ? String(parsed.createdAt) : null,
                updatedAt: parsed.updatedAt ? String(parsed.updatedAt) : null,
              });
            }
          }
        }
      }

      rows.sort((a, b) => {
        const ta = a.updatedAt || a.createdAt || '';
        const tb = b.updatedAt || b.createdAt || '';
        return tb.localeCompare(ta);
      });

      // Also fetch linked /shared_propostas owned by seller/admin in parallel (bounded limit 50)
      const sharedQuery: Record<string, any> = {
        from: [{ collectionId: 'shared_propostas' }],
        limit: 50,
      };
      if (!isAdmin) {
        sharedQuery.where = structuredQuery.where;
      }
      const nextSharedMap: Record<string, SharedPropostaSnapshot> = {};
      try {
        const sRes = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ structuredQuery: sharedQuery }),
        });
        if (sRes.ok) {
          const sJson = await sRes.json();
          if (Array.isArray(sJson)) {
            for (const entry of sJson) {
              if (entry && entry.document) {
                const sp = decodeSharedPropostaDoc(entry.document);
                if (sp && sp.sourcePropostaId) {
                  const prev = nextSharedMap[sp.sourcePropostaId];
                  const prevTs = prev?.updatedAt || prev?.createdAt || '';
                  const curTs = sp.updatedAt || sp.createdAt || '';
                  if (!prev || curTs >= prevTs) {
                    nextSharedMap[sp.sourcePropostaId] = sp;
                  }
                }
              }
            }
          }
        }
      } catch {
        // non-blocking secondary fetch
      }

      setSharedMap(nextSharedMap);
      setPropostas(rows);
      emitSummaryEvent(rows);
      if (rows.length > 0 && !expandedId) {
        setExpandedId(rows[0].id);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          localize(
            'Não foi possível carregar as propostas comerciais.',
            'Could not load commercial proposals.',
            'No se pudieron cargar las propuestas comerciales.'
          )
      );
    } finally {
      setLoading(false);
    }
  }, [uid, fb, isAdmin, localize, expandedId]);

  useEffect(() => {
    if (uid && emailVerified) {
      fetchPropostas();
    } else {
      setPropostas([]);
      emitSummaryEvent([]);
    }
  }, [uid, emailVerified]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live financial preview in create/edit form
  const formMetrics = useMemo(() => {
    const xicDia = Math.max(1, Math.min(5000, Math.round(Number(formXicarasDia) || 1)));
    const preco = Math.max(1, Math.min(500, Number(formPrecoXicara) || 16));
    const revMes = Math.round(xicDia * DAYS_PER_MONTH * preco * 100) / 100;
    const margin = preco > 0 ? Math.max(0, Math.min(100, Math.round(((preco - COST_PER_CUP_BASE) / preco) * 1000) / 10)) : 0;
    const blends = formBlendsText
      .split(/[,\n]+/)
      .map((b) => sanitizeStr(b, CONSTRAINTS.MAX_BLEND_LEN))
      .filter(Boolean)
      .slice(0, CONSTRAINTS.MAX_BLENDS);
    return { xicDia, preco, revMes, margin, blends };
  }, [formXicarasDia, formPrecoXicara, formBlendsText]);

  const handleSaveProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !fb?.db || !fb?.setDoc || !fb?.doc) {
      setIsAuthModalOpen?.(true);
      return;
    }
    if (!emailVerified) {
      showToast(
        'error',
        localize(
          'Confirme seu e-mail Google para salvar propostas.',
          'Please verify your Google email to save proposals.',
          'Verifica tu correo de Google para guardar propuestas.'
        )
      );
      return;
    }

    const titulo = sanitizeStr(formTitulo, CONSTRAINTS.MAX_TITULO_LEN);
    const estab = sanitizeStr(formEstab, CONSTRAINTS.MAX_ESTAB_LEN);
    if (!titulo || !estab) {
      showToast(
        'error',
        localize(
          'Informe o título da proposta e o nome do estabelecimento.',
          'Enter the proposal title and establishment name.',
          'Indica el título de la propuesta y el establecimiento.'
        )
      );
      return;
    }

    const blendsList =
      formMetrics.blends.length > 0 ? formMetrics.blends : ['Earl Grey Especial'];

    setCreating(true);
    try {
      const validValidade = /^\d{4}-\d{2}-\d{2}$/.test(formValidade)
        ? formValidade
        : buildDefaultValidityDate(15);

      if (editingDraftId) {
        const target = propostas.find((p) => p.id === editingDraftId);
        if (!target) throw new Error('Proposta não encontrada.');
        const nextStatus: PropostaB2BStatus =
          target.status === 'ajustes_solicitados' ? 'pendente' : target.status;
        const updatePayload: Record<string, any> = {
          status: nextStatus,
          titulo,
          estabelecimento: estab,
          segmento: sanitizeStr(formSegmento, CONSTRAINTS.MAX_SEG_LEN, 'Restaurante'),
          formatoServico: sanitizeStr(formFormato, CONSTRAINTS.MAX_FORMATO_LEN, 'Serviço de Salão'),
          valorMensalEstimado: Math.min(500000, formMetrics.revMes),
          margemBrutaPct: formMetrics.margin,
          investimentoInicial: Math.max(0, Math.min(500000, Number(formInvestInicial) || 0)),
          xicarasDia: formMetrics.xicDia,
          precoVendaXicara: formMetrics.preco,
          condicaoPagamento: sanitizeStr(formCondicao, CONSTRAINTS.MAX_CONDICAO_LEN, '28 dias'),
          prazoEntregaDias: Math.max(1, Math.min(120, Math.round(Number(formPrazoDias) || 5))),
          validadeAte: validValidade,
          itensCount: blendsList.length,
          blends: blendsList,
          observacoesComerciais: sanitizeStr(formObs, CONSTRAINTS.MAX_OBS_LEN),
          updatedAt: fb.serverTimestamp(),
        };
        const ref = fb.doc(fb.db, 'propostas_b2b', editingDraftId);
        await fb.updateDoc(ref, updatePayload);
        showToast(
          'success',
          target.status === 'ajustes_solicitados'
            ? localize(
                'Proposta atualizada e reenviada para aprovação!',
                'Proposal updated and resubmitted for approval!',
                '¡Propuesta actualizada y reenviada!'
              )
            : localize(
                'Proposta atualizada com sucesso!',
                'Proposal updated successfully!',
                '¡Propuesta actualizada!'
              )
        );
      } else {
        const newId = sanitizeId(`prop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        const codigo = generateProposalCode();
        const createPayload: Record<string, any> = {
          id: newId,
          uid,
          ownerId: uid,
          codigo,
          titulo,
          estabelecimento: estab,
          segmento: sanitizeStr(formSegmento, CONSTRAINTS.MAX_SEG_LEN, 'Restaurante'),
          formatoServico: sanitizeStr(formFormato, CONSTRAINTS.MAX_FORMATO_LEN, 'Serviço de Salão'),
          status: 'pendente',
          valorMensalEstimado: Math.min(500000, formMetrics.revMes),
          margemBrutaPct: formMetrics.margin,
          investimentoInicial: Math.max(0, Math.min(500000, Number(formInvestInicial) || 0)),
          xicarasDia: formMetrics.xicDia,
          precoVendaXicara: formMetrics.preco,
          condicaoPagamento: sanitizeStr(formCondicao, CONSTRAINTS.MAX_CONDICAO_LEN, '28 dias'),
          prazoEntregaDias: Math.max(1, Math.min(120, Math.round(Number(formPrazoDias) || 5))),
          validadeAte: validValidade,
          itensCount: blendsList.length,
          blends: blendsList,
          createdAt: fb.serverTimestamp(),
          updatedAt: fb.serverTimestamp(),
        };
        const obsClean = sanitizeStr(formObs, CONSTRAINTS.MAX_OBS_LEN);
        if (obsClean) createPayload.observacoesComerciais = obsClean;

        const ref = fb.doc(fb.db, 'propostas_b2b', newId);
        await fb.setDoc(ref, createPayload);
        setExpandedId(newId);
        showToast(
          'success',
          localize(
            `Proposta ${codigo} criada e pronta para aprovação.`,
            `Proposal ${codigo} created and ready for approval.`,
            `Propuesta ${codigo} creada y lista para aprobación.`
          )
        );
      }

      haptics?.success?.();
      setShowCreateForm(false);
      setEditingDraftId(null);
      await fetchPropostas();
    } catch (err: any) {
      if (fb?.handleFirestoreError) {
        try {
          fb.handleFirestoreError(err, editingDraftId ? 'update' : 'create', 'propostas_b2b');
        } catch {
          // structured error already logged
        }
      }
      showToast(
        'error',
        localize(
          'Não foi possível salvar a proposta. Verifique os dados e sua sessão.',
          'Could not save proposal. Check the fields and your session.',
          'No se pudo guardar la propuesta.'
        )
      );
    } finally {
      setCreating(false);
    }
  };

  const createOrderFromApprovedProposal = async (
    prop: PropostaB2BDoc,
    meta?: { approverName?: string; poNumber?: string }
  ): Promise<{ orderId: string; orderNumber: string; orderCreatedAt: string } | null> => {
    if (!uid || !fb?.db || !fb?.setDoc || !fb?.doc || !emailVerified) return null;
    if (prop.orderId && prop.orderNumber) {
      return {
        orderId: prop.orderId,
        orderNumber: prop.orderNumber,
        orderCreatedAt: prop.orderCreatedAt || new Date().toISOString().slice(0, 30),
      };
    }

    const orderId = sanitizeId(`rep_prop_${prop.id}`);
    const orderNumber = generateReplenishmentOrderNumber(prop.codigo || prop.id);
    const orderCreatedAt = new Date().toISOString().slice(0, 30);
    const { totalTins, estimatedKg } = estimateStarterOrderTins(prop);

    const blendNames = (prop.blends.length > 0 ? prop.blends : ['Earl Grey Especial'])
      .map((b) => sanitizeStr(b, 100))
      .filter(Boolean)
      .slice(0, 20);
    const establishmentName = sanitizeStr(prop.estabelecimento, 150, 'Estabelecimento Parceiro');
    const requesterName = sanitizeStr(
      meta?.approverName || prop.aprovadoPorNome || currentUser?.displayName || 'Compras B2B',
      120,
      'Compras B2B'
    );
    const poTag = sanitizeStr(meta?.poNumber || prop.numeroPedidoCompra || '', 60);
    const noteParts = [
      `Pedido inicial automático · Proposta ${prop.codigo}`,
      poTag ? `PO: ${poTag}` : '',
      prop.condicaoPagamento ? `Condição: ${prop.condicaoPagamento}` : '',
    ].filter(Boolean);
    const notes = sanitizeStr(noteParts.join(' · '), 500);

    try {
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
        const orderPayload: Record<string, any> = {
          id: orderId,
          uid,
          ownerId: uid,
          orderNumber,
          establishmentName,
          requesterName,
          blendNames,
          totalTins,
          estimatedKg,
          priority: 'normal',
          channel: 'dashboard',
          status: 'solicitado',
          createdAt: fb.serverTimestamp(),
          updatedAt: fb.serverTimestamp(),
        };
        if (notes) orderPayload.notes = notes;
        await fb.setDoc(orderRef, orderPayload);
      }

      const localOrder = {
        id: orderId,
        uid,
        ownerId: uid,
        orderNumber,
        establishmentName,
        requesterName,
        blendNames,
        totalTins,
        estimatedKg,
        priority: 'normal',
        channel: 'dashboard',
        notes,
        status: 'solicitado',
        createdAt: orderCreatedAt,
        updatedAt: orderCreatedAt,
        source: 'cloud',
      };
      try {
        const storageKey = `talchapidia_stock_replenishments_v1_${uid}`;
        const raw = localStorage.getItem(storageKey);
        const existingLocal = raw ? JSON.parse(raw) : [];
        const list = Array.isArray(existingLocal) ? existingLocal : [];
        if (!list.some((item: any) => item && item.id === orderId)) {
          localStorage.setItem(storageKey, JSON.stringify([localOrder, ...list]));
        }
      } catch {
        // ignore localStorage errors
      }
      try {
        window.dispatchEvent(new CustomEvent('talcha_replenishment_created', { detail: localOrder }));
      } catch {
        // ignore event errors
      }

      return { orderId, orderNumber, orderCreatedAt };
    } catch (err) {
      if (fb?.handleFirestoreError) {
        try {
          fb.handleFirestoreError(err, 'create', `stock_replenishments/${orderId}`);
        } catch {
          // logged
        }
      }
      return null;
    }
  };

  const handleGenerateOrderNow = async (prop: PropostaB2BDoc) => {
    if (!uid || !fb?.db || !fb?.updateDoc || !fb?.doc) return;
    setGeneratingOrderId(prop.id);
    try {
      const orderMeta = await createOrderFromApprovedProposal(prop, {
        approverName: prop.aprovadoPorNome,
        poNumber: prop.numeroPedidoCompra,
      });
      if (!orderMeta) {
        showToast(
          'error',
          localize(
            'Não foi possível gerar o pedido inicial agora. Tente novamente.',
            'Could not generate the starter order right now. Please try again.',
            'No se pudo generar el pedido inicial.'
          )
        );
        return;
      }
      await fb.updateDoc(fb.doc(fb.db, 'propostas_b2b', prop.id), {
        orderId: orderMeta.orderId,
        orderNumber: orderMeta.orderNumber,
        orderCreatedAt: orderMeta.orderCreatedAt,
        updatedAt: fb.serverTimestamp(),
      });
      haptics?.success?.();
      showToast(
        'success',
        localize(
          `Pedido inicial ${orderMeta.orderNumber} criado e vinculado à proposta ${prop.codigo}!`,
          `Starter order ${orderMeta.orderNumber} created and linked to ${prop.codigo}!`,
          `¡Pedido inicial ${orderMeta.orderNumber} creado y vinculado a ${prop.codigo}!`
        )
      );
      await fetchPropostas();
    } catch {
      showToast(
        'error',
        localize(
          'O pedido foi iniciado, mas houve erro ao vinculá-lo à proposta.',
          'Order was started, but linking it to the proposal failed.',
          'Error al vincular el pedido a la propuesta.'
        )
      );
    } finally {
      setGeneratingOrderId(null);
    }
  };

  const handleOpenOrdersDashboard = () => {
    playClick();
    if (onOpenOrders) {
      onOpenOrders();
      return;
    }
    try {
      window.dispatchEvent(new CustomEvent('talcha_open_dashboard_orders'));
    } catch {
      // ignore
    }
  };

  const handleDecision = async (prop: PropostaB2BDoc, nextStatus: PropostaB2BStatus) => {
    if (!uid || !fb?.db || !fb?.updateDoc || !fb?.doc) return;
    const form = getDecisionForm(prop);
    const nome = sanitizeStr(form.nome, CONSTRAINTS.MAX_APROV_NOME_LEN);
    const cargo = sanitizeStr(form.cargo, CONSTRAINTS.MAX_APROV_CARGO_LEN, 'Gestor');
    const po = sanitizeStr(form.po, CONSTRAINTS.MAX_PO_LEN);
    const nota = sanitizeStr(form.nota, CONSTRAINTS.MAX_DECISAO_NOTA_LEN);

    if (nextStatus === 'aprovada' && !nome) {
      showToast(
        'error',
        localize(
          'Informe o nome do responsável pela aprovação.',
          'Enter the approver name to confirm.',
          'Indica el nombre del responsable para aprobar.'
        )
      );
      return;
    }
    if ((nextStatus === 'ajustes_solicitados' || nextStatus === 'recusada') && !nota) {
      showToast(
        'error',
        localize(
          'Descreva brevemente o motivo ou ajuste desejado.',
          'Please add a brief note explaining your request.',
          'Agrega una breve nota explicando el motivo.'
        )
      );
      return;
    }

    setBusyId(prop.id);
    try {
      const ref = fb.doc(fb.db, 'propostas_b2b', prop.id);
      const payload: Record<string, any> = {
        status: nextStatus,
        decisaoEm: new Date().toISOString().slice(0, 30),
        updatedAt: fb.serverTimestamp(),
      };
      if (nome) payload.aprovadoPorNome = nome;
      if (cargo) payload.aprovadoPorCargo = cargo;
      if (po) payload.numeroPedidoCompra = po;
      if (nota) payload.decisaoNota = nota;

      const isApproving = nextStatus === 'aprovada';
      let createdOrderMeta: { orderId: string; orderNumber: string; orderCreatedAt: string } | null = null;
      if (isApproving && !prop.orderId) {
        createdOrderMeta = await createOrderFromApprovedProposal(prop, {
          approverName: nome,
          poNumber: po,
        });
        if (createdOrderMeta) {
          payload.orderId = createdOrderMeta.orderId;
          payload.orderNumber = createdOrderMeta.orderNumber;
          payload.orderCreatedAt = createdOrderMeta.orderCreatedAt;
        }
      }

      await fb.updateDoc(ref, payload);
      haptics?.success?.();
      if (nextStatus === 'aprovada' || nextStatus === 'ajustes_solicitados') {
        dispatchSupplierWebhookEvent({
          event: nextStatus === 'aprovada' ? 'proposal_approved' : 'revision_requested',
          proposal: {
            id: prop.id,
            codigo: prop.codigo,
            titulo: prop.titulo,
            estabelecimento: prop.estabelecimento,
            segmento: prop.segmento,
            valorMensalEstimado: prop.valorMensalEstimado,
            margemBrutaPct: prop.margemBrutaPct,
            xicarasDia: prop.xicarasDia,
            blends: prop.blends,
            aprovadoPorNome: nome || undefined,
            aprovadoPorCargo: cargo || undefined,
            numeroPedidoCompra: po || undefined,
            orderNumber: createdOrderMeta?.orderNumber,
            decisaoEm: payload.decisaoEm,
            decisaoNota: nota || undefined,
          },
        }).catch(() => {});
      }
      const labels: Record<PropostaB2BStatus, string> = {
        aprovada: createdOrderMeta
          ? localize(
              `Proposta ${prop.codigo} aprovada! Pedido inicial ${createdOrderMeta.orderNumber} criado automaticamente.`,
              `Proposal ${prop.codigo} approved! Starter order ${createdOrderMeta.orderNumber} created automatically.`,
              `¡Propuesta ${prop.codigo} aprobada! Pedido inicial ${createdOrderMeta.orderNumber} creado automáticamente.`
            )
          : localize(
              `Proposta ${prop.codigo} aprovada oficialmente!`,
              `Proposal ${prop.codigo} approved!`,
              `¡Propuesta ${prop.codigo} aprobada!`
            ),
        ajustes_solicitados: localize(
          `Solicitação de ajustes registrada em ${prop.codigo}.`,
          `Revision request logged on ${prop.codigo}.`,
          `Solicitud de ajustes registrada en ${prop.codigo}.`
        ),
        recusada: localize(
          `Proposta ${prop.codigo} marcada como recusada.`,
          `Proposal ${prop.codigo} declined.`,
          `Propuesta ${prop.codigo} rechazada.`
        ),
        em_analise: localize(
          `Proposta ${prop.codigo} movida para Em Análise.`,
          `Proposal ${prop.codigo} moved to Under Review.`,
          `Propuesta ${prop.codigo} movida a En Revisión.`
        ),
        pendente: localize(
          `Proposta ${prop.codigo} reaberta como Pendente.`,
          `Proposal ${prop.codigo} reopened as Pending.`,
          `Propuesta ${prop.codigo} reabierta.`
        ),
      };
      showToast('success', labels[nextStatus]);
      await fetchPropostas();
    } catch (err: any) {
      if (fb?.handleFirestoreError) {
        try {
          fb.handleFirestoreError(err, 'update', `propostas_b2b/${prop.id}`);
        } catch {
          // logged
        }
      }
      showToast(
        'error',
        localize(
          'Não foi possível registrar sua decisão. Tente novamente.',
          'Could not record your decision. Please try again.',
          'No se pudo registrar la decisión.'
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (prop: PropostaB2BDoc) => {
    if (!uid || !fb?.db || !fb?.deleteDoc || !fb?.doc) return;
    setBusyId(prop.id);
    try {
      await fb.deleteDoc(fb.doc(fb.db, 'propostas_b2b', prop.id));
      showToast(
        'success',
        localize(
          `Proposta ${prop.codigo} removida.`,
          `Proposal ${prop.codigo} deleted.`,
          `Propuesta ${prop.codigo} eliminada.`
        )
      );
      await fetchPropostas();
    } catch {
      showToast(
        'error',
        localize(
          'Apenas propostas pendentes, em ajuste ou recusadas podem ser excluídas.',
          'Only pending, revision, or declined proposals can be deleted.',
          'Solo se pueden eliminar propuestas pendientes o rechazadas.'
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const startEdit = (prop: PropostaB2BDoc) => {
    playClick();
    setEditingDraftId(prop.id);
    setFormTitulo(prop.titulo);
    setFormEstab(prop.estabelecimento);
    setFormSegmento(prop.segmento);
    setFormFormato(prop.formatoServico || 'Serviço de Salão');
    setFormXicarasDia(prop.xicarasDia);
    setFormPrecoXicara(prop.precoVendaXicara);
    setFormInvestInicial(prop.investimentoInicial || 0);
    setFormCondicao(prop.condicaoPagamento || '28 dias (faturado B2B)');
    setFormPrazoDias(prop.prazoEntregaDias || 5);
    setFormValidade(prop.validadeAte || buildDefaultValidityDate(15));
    setFormBlendsText(prop.blends.join(', '));
    setFormObs(prop.observacoesComerciais || '');
    setShowCreateForm(true);
  };

  const handleCopySummary = async (prop: PropostaB2BDoc) => {
    const lines = [
      `TALCHÁ B2B · PROPOSTA ${prop.codigo}`,
      `${prop.titulo} — ${prop.estabelecimento}`,
      `Status: ${getStatusMeta(prop.status).label}`,
      `Receita Mensal Estimada: ${formatBrl(prop.valorMensalEstimado)} | Margem Bruta: ${prop.margemBrutaPct.toFixed(1)}%`,
      `Volume: ${prop.xicarasDia} xícaras/dia | Preço sugerido: ${formatBrl(prop.precoVendaXicara)}`,
      prop.condicaoPagamento ? `Condição: ${prop.condicaoPagamento}` : '',
      prop.numeroPedidoCompra ? `Pedido de Compra (PO): ${prop.numeroPedidoCompra}` : '',
      prop.aprovadoPorNome ? `Aprovado por: ${prop.aprovadoPorNome} (${prop.aprovadoPorCargo || 'Gestor'})` : '',
      `Blends (${prop.blends.length}): ${prop.blends.join(', ')}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(prop.id);
      window.setTimeout(() => setCopiedId(null), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePublishShareLink = async (prop: PropostaB2BDoc) => {
    if (!uid || !fb?.db || !fb?.setDoc || !fb?.updateDoc || !fb?.doc) {
      setIsAuthModalOpen?.(true);
      return;
    }
    if (!emailVerified) {
      showToast(
        'error',
        localize(
          'Confirme seu e-mail Google para gerar links de aprovação.',
          'Verify your email to generate approval links.',
          'Verifica tu correo para generar enlaces de aprobación.'
        )
      );
      return;
    }

    setSharingId(prop.id);
    try {
      const existing = sharedMap[prop.id];
      const shareId = existing?.id || generatePropostaShareId();
      const ref = fb.doc(fb.db, 'shared_propostas', shareId);

      const commonPayload: Record<string, any> = {
        titulo: sanitizeStr(prop.titulo, CONSTRAINTS.MAX_TITULO_LEN),
        estabelecimento: sanitizeStr(prop.estabelecimento, CONSTRAINTS.MAX_ESTAB_LEN),
        segmento: sanitizeStr(prop.segmento, CONSTRAINTS.MAX_SEG_LEN, 'Restaurante'),
        status: prop.status,
        ativo: true,
        valorMensalEstimado: Math.max(0, Math.min(500000, Number(prop.valorMensalEstimado) || 0)),
        margemBrutaPct: Math.max(0, Math.min(100, Number(prop.margemBrutaPct) || 0)),
        xicarasDia: Math.max(1, Math.min(5000, Number(prop.xicarasDia) || 1)),
        precoVendaXicara: Math.max(1, Math.min(500, Number(prop.precoVendaXicara) || 16)),
        itensCount: Math.max(1, Math.min(20, prop.blends.length || 1)),
        blends: prop.blends.slice(0, CONSTRAINTS.MAX_BLENDS),
        updatedAt: fb.serverTimestamp(),
      };
      if (prop.formatoServico) commonPayload.formatoServico = sanitizeStr(prop.formatoServico, CONSTRAINTS.MAX_FORMATO_LEN);
      if (typeof prop.investimentoInicial === 'number') {
        commonPayload.investimentoInicial = Math.max(0, Math.min(500000, prop.investimentoInicial));
      }
      if (prop.condicaoPagamento) commonPayload.condicaoPagamento = sanitizeStr(prop.condicaoPagamento, CONSTRAINTS.MAX_CONDICAO_LEN);
      if (typeof prop.prazoEntregaDias === 'number') {
        commonPayload.prazoEntregaDias = Math.max(1, Math.min(120, Math.round(prop.prazoEntregaDias)));
      }
      if (prop.validadeAte && /^\d{4}-\d{2}-\d{2}$/.test(prop.validadeAte)) {
        commonPayload.validadeAte = prop.validadeAte;
      }
      if (prop.observacoesComerciais) {
        commonPayload.observacoesComerciais = sanitizeStr(prop.observacoesComerciais, CONSTRAINTS.MAX_OBS_LEN);
      }
      if (prop.aprovadoPorNome) commonPayload.aprovadoPorNome = sanitizeStr(prop.aprovadoPorNome, CONSTRAINTS.MAX_APROV_NOME_LEN);
      if (prop.aprovadoPorCargo) commonPayload.aprovadoPorCargo = sanitizeStr(prop.aprovadoPorCargo, CONSTRAINTS.MAX_APROV_CARGO_LEN);
      if (prop.numeroPedidoCompra) commonPayload.numeroPedidoCompra = sanitizeStr(prop.numeroPedidoCompra, CONSTRAINTS.MAX_PO_LEN);
      if (prop.decisaoNota) commonPayload.decisaoNota = sanitizeStr(prop.decisaoNota, CONSTRAINTS.MAX_DECISAO_NOTA_LEN);
      if (prop.decisaoEm) commonPayload.decisaoEm = sanitizeStr(prop.decisaoEm, 40);

      if (existing) {
        await fb.updateDoc(ref, commonPayload);
      } else {
        await fb.setDoc(ref, {
          id: shareId,
          uid,
          ownerId: uid,
          sourcePropostaId: prop.id,
          codigo: prop.codigo,
          ...commonPayload,
          createdAt: fb.serverTimestamp(),
        });
      }

      const url = buildPropostaShareUrl(shareId);
      await copyPropostaShareUrl(url);
      setCopiedLinkId(prop.id);
      window.setTimeout(() => setCopiedLinkId(null), 3000);
      setSharedMap((prev) => ({
        ...prev,
        [prop.id]: {
          ...(existing || {}),
          id: shareId,
          uid,
          ownerId: uid,
          sourcePropostaId: prop.id,
          codigo: prop.codigo,
          ...commonPayload,
          ativo: true,
          updatedAt: new Date().toISOString(),
        } as SharedPropostaSnapshot,
      }));
      haptics?.success?.();
      showToast(
        'success',
        localize(
          'Link de aprovação copiado! Envie ao comprador para aprovação direta.',
          'Approval link copied! Send it to the buyer for direct approval.',
          '¡Enlace de aprobación copiado! Envíalo al comprador.'
        )
      );
    } catch {
      showToast(
        'error',
        localize(
          'Não foi possível gerar o link de aprovação.',
          'Could not generate the approval link.',
          'No se pudo generar el enlace.'
        )
      );
    } finally {
      setSharingId(null);
    }
  };

  const handleCopyExistingShareLink = async (prop: PropostaB2BDoc, shareId: string) => {
    const url = buildPropostaShareUrl(shareId);
    const ok = await copyPropostaShareUrl(url);
    if (ok) {
      setCopiedLinkId(prop.id);
      window.setTimeout(() => setCopiedLinkId(null), 2500);
      showToast(
        'success',
        localize('Link do cliente copiado!', 'Client link copied!', '¡Enlace del cliente copiado!')
      );
    }
  };

  const handleRevokeShareLink = async (prop: PropostaB2BDoc, shared: SharedPropostaSnapshot) => {
    if (!uid || !fb?.db || !fb?.updateDoc || !fb?.doc) return;
    setSharingId(prop.id);
    try {
      const ref = fb.doc(fb.db, 'shared_propostas', shared.id);
      await fb.updateDoc(ref, {
        ativo: false,
        updatedAt: fb.serverTimestamp(),
      });
      setSharedMap((prev) => ({
        ...prev,
        [prop.id]: { ...shared, ativo: false, updatedAt: new Date().toISOString() },
      }));
      showToast(
        'success',
        localize('Link de aprovação revogado.', 'Approval link revoked.', 'Enlace revocado.')
      );
    } catch {
      showToast(
        'error',
        localize('Não foi possível revogar o link.', 'Could not revoke link.', 'No se pudo revocar el enlace.')
      );
    } finally {
      setSharingId(null);
    }
  };

  const hasNewBuyerDecision = (prop: PropostaB2BDoc, shared?: SharedPropostaSnapshot): boolean => {
    if (!shared || !shared.decisaoEm) return false;
    if (!['aprovada', 'ajustes_solicitados', 'recusada'].includes(shared.status)) return false;
    if (!prop.decisaoEm) return true;
    return shared.decisaoEm > prop.decisaoEm || shared.status !== prop.status;
  };

  const handleSyncBuyerDecision = async (prop: PropostaB2BDoc, shared: SharedPropostaSnapshot) => {
    if (!uid || !fb?.db || !fb?.updateDoc || !fb?.doc) return;
    setSyncingId(prop.id);
    try {
      const ref = fb.doc(fb.db, 'propostas_b2b', prop.id);
      const payload: Record<string, any> = {
        status: shared.status,
        decisaoEm: shared.decisaoEm || new Date().toISOString().slice(0, 30),
        updatedAt: fb.serverTimestamp(),
      };
      if (shared.aprovadoPorNome) payload.aprovadoPorNome = shared.aprovadoPorNome;
      if (shared.aprovadoPorCargo) payload.aprovadoPorCargo = shared.aprovadoPorCargo;
      if (shared.numeroPedidoCompra) payload.numeroPedidoCompra = shared.numeroPedidoCompra;
      if (shared.decisaoNota) payload.decisaoNota = shared.decisaoNota;

      let createdOrderMeta: { orderId: string; orderNumber: string; orderCreatedAt: string } | null = null;
      if (shared.status === 'aprovada' && !prop.orderId) {
        createdOrderMeta = await createOrderFromApprovedProposal(prop, {
          approverName: shared.aprovadoPorNome,
          poNumber: shared.numeroPedidoCompra,
        });
        if (createdOrderMeta) {
          payload.orderId = createdOrderMeta.orderId;
          payload.orderNumber = createdOrderMeta.orderNumber;
          payload.orderCreatedAt = createdOrderMeta.orderCreatedAt;
        }
      }

      await fb.updateDoc(ref, payload);
      haptics?.success?.();
      if (shared.status === 'aprovada' || shared.status === 'ajustes_solicitados') {
        dispatchSupplierWebhookEvent({
          event: shared.status === 'aprovada' ? 'proposal_approved' : 'revision_requested',
          proposal: {
            id: prop.id,
            codigo: prop.codigo,
            titulo: prop.titulo,
            estabelecimento: prop.estabelecimento,
            segmento: prop.segmento,
            valorMensalEstimado: prop.valorMensalEstimado,
            margemBrutaPct: prop.margemBrutaPct,
            xicarasDia: prop.xicarasDia,
            blends: prop.blends,
            aprovadoPorNome: shared.aprovadoPorNome || undefined,
            aprovadoPorCargo: shared.aprovadoPorCargo || undefined,
            numeroPedidoCompra: shared.numeroPedidoCompra || undefined,
            orderNumber: createdOrderMeta?.orderNumber,
            decisaoEm: payload.decisaoEm,
            decisaoNota: shared.decisaoNota || undefined,
          },
        }).catch(() => {});
      }
      showToast(
        'success',
        createdOrderMeta
          ? localize(
              `Decisão sincronizada e pedido inicial ${createdOrderMeta.orderNumber} criado automaticamente!`,
              `Decision synced and starter order ${createdOrderMeta.orderNumber} created automatically!`,
              `¡Decisión sincronizada y pedido ${createdOrderMeta.orderNumber} creado automáticamente!`
            )
          : localize(
              `Decisão do cliente sincronizada em ${prop.codigo}!`,
              `Buyer decision synced to ${prop.codigo}!`,
              `¡Decisión sincronizada en ${prop.codigo}!`
            )
      );
      await fetchPropostas();
    } catch {
      showToast(
        'error',
        localize(
          'Não foi possível sincronizar a decisão do cliente.',
          'Could not sync buyer decision.',
          'No se pudo sincronizar la decisión.'
        )
      );
    } finally {
      setSyncingId(null);
    }
  };

  const handleExportPdf = async (prop: PropostaB2BDoc) => {
    setExportingPdfId(prop.id);
    try {
      const loader = (globalThis as any).__TALCHA_LOAD_FINANCIAL_PDF__;
      const jsPdfLoader = (globalThis as any).__TALCHA_LOAD_JSPDF__;
      const logoLoader = (globalThis as any).__TALCHA_LOAD_LOGO_DATA_URLS__;
      const [mod, loadedJsPdf, loadedLogos] = await Promise.all([
        (globalThis as any).__TALCHA_FINANCIAL_CARTA_PDF__ ||
          (typeof loader === 'function' ? loader() : null),
        (globalThis as any).__TALCHA_JSPDF__ ||
          (typeof jsPdfLoader === 'function' ? jsPdfLoader() : null),
        typeof logoLoader === 'function' ? logoLoader().catch(() => null) : null,
      ]);
      if (mod && typeof mod.exportFinancialSummaryAndCartaPdf === 'function') {
        const jsPdfCtor = loadedJsPdf || (globalThis as any).__TALCHA_JSPDF__;
        const monthlyCups = prop.xicarasDia * DAYS_PER_MONTH;
        const monthlyRevenue = monthlyCups * prop.precoVendaXicara;
        const monthlyCost = monthlyCups * COST_PER_CUP_BASE;
        const monthlyProfit = Math.max(0, monthlyRevenue - monthlyCost);
        const catalog: any[] = bridge.catalog?.products || [];
        const matchedTeas = prop.blends.map((bName) => {
          const hit = catalog.find(
            (p) =>
              String(p?.name || '').toLowerCase() === bName.toLowerCase() ||
              String(p?.id || '').toLowerCase() === bName.toLowerCase()
          );
          if (hit) return { blend: hit, customPrice: prop.precoVendaXicara };
          return {
            name: bName,
            category: 'Chá Especial Talchá',
            caffeine: 'Natural',
            customPrice: prop.precoVendaXicara,
            ritual: '90-95°C · 3-4 min · Vapt Vupt',
          };
        });
        await mod.exportFinancialSummaryAndCartaPdf({
          establishmentName: prop.estabelecimento,
          businessType: prop.segmento,
          serviceFormat: prop.formatoServico || 'Serviço de Salão',
          menuTitle: prop.titulo,
          menuSubtitle: `Proposta Comercial ${prop.codigo} · ${getStatusMeta(prop.status).label}`,
          sommelierIntro:
            prop.observacoesComerciais ||
            `Condição comercial: ${prop.condicaoPagamento || '28 dias faturado'}. Validade até ${formatDateBr(prop.validadeAte)}.`,
          showPrices: true,
          salePrice: prop.precoVendaXicara,
          costPerCup: COST_PER_CUP_BASE,
          cupsPerDay: prop.xicarasDia,
          daysPerMonth: DAYS_PER_MONTH,
          monthlyCups,
          monthlyRevenue,
          monthlyCost,
          monthlyProfit,
          annualProfit: monthlyProfit * 12,
          teas: matchedTeas,
          language: language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt',
          talchaLogoBlackDataUrl: loadedLogos?.logoBlack || bridge.branding?.logoBlack || null,
          talchaLogoWhiteDataUrl: loadedLogos?.logoWhite || bridge.branding?.logoWhite || null,
          commercialPhone: commercialContact.phone,
          commercialEmail: commercialContact.email,
          jsPDFCtor: jsPdfCtor,
          localizeBlend: bridge.catalog?.localizeProduct,
          localizeCategory: bridge.catalog?.localizeCategory,
        });
        showToast(
          'success',
          localize('PDF executivo exportado!', 'Executive PDF exported!', '¡PDF ejecutivo exportado!')
        );
      }
    } catch {
      showToast(
        'error',
        localize('Erro ao gerar o PDF da proposta.', 'Error generating proposal PDF.', 'Error al generar el PDF.')
      );
    } finally {
      setExportingPdfId(null);
    }
  };

  const getStatusMeta = (status: PropostaB2BStatus) => {
    switch (status) {
      case 'aprovada':
        return {
          label: localize('Aprovada', 'Approved', 'Aprobada'),
          cls: 'bg-[#EAF3EA] text-[#235428] border-[#BCD4BF] dark:bg-[#1A2D1C] dark:text-[#7FE08A] dark:border-[#2C492E]',
          dot: 'bg-[#2E6B34]',
        };
      case 'em_analise':
        return {
          label: localize('Em Análise', 'Under Review', 'En Revisión'),
          cls: 'bg-[#FAF5E6] text-[#8A5A19] border-[#E6D19C] dark:bg-[#2B2314] dark:text-[#F0C975] dark:border-[#52401E]',
          dot: 'bg-[#C68A36]',
        };
      case 'ajustes_solicitados':
        return {
          label: localize('Ajustes Solicitados', 'Revision Requested', 'Ajustes Solicitados'),
          cls: 'bg-[#FDF1EB] text-[#9A3D17] border-[#EFC7B5] dark:bg-[#2F1D14] dark:text-[#F3AA88] dark:border-[#5C311D]',
          dot: 'bg-[#C65D2E]',
        };
      case 'recusada':
        return {
          label: localize('Recusada', 'Declined', 'Rechazada'),
          cls: 'bg-[#F8EAEB] text-[#7D2230] border-[#E4BCC2] dark:bg-[#2F1A1D] dark:text-[#EE94A0] dark:border-[#572B32]',
          dot: 'bg-[#8B2635]',
        };
      default:
        return {
          label: localize('Aguardando Aprovação', 'Pending Approval', 'Pendiente'),
          cls: 'bg-[#F4F0E8] text-[#554E44] border-[#DDD5C7] dark:bg-[#25211C] dark:text-[#D1C8BB] dark:border-[#3A342B]',
          dot: 'bg-[#8A8275]',
        };
    }
  };

  const pipelineStats = useMemo(() => {
    const counts: Record<'todos' | 'followup' | PropostaB2BStatus, number> = {
      todos: propostas.length,
      followup: 0,
      pendente: 0,
      em_analise: 0,
      ajustes_solicitados: 0,
      aprovada: 0,
      recusada: 0,
    };
    let approvedMonthly = 0;
    let openMonthly = 0;
    let viewedCount = 0;
    let expiringCount = 0;
    for (const p of propostas) {
      counts[p.status] = (counts[p.status] || 0) + 1;
      if (p.status === 'aprovada') approvedMonthly += p.valorMensalEstimado;
      else if (p.status !== 'recusada') openMonthly += p.valorMensalEstimado;

      const sp = sharedMap[p.id];
      const vAlert = getValidityAlert(p);
      const isViewed = hasBuyerViews(sp);
      const isResponded = hasNewBuyerDecision(p, sp);
      if (isViewed && p.status !== 'aprovada' && p.status !== 'recusada') viewedCount += 1;
      if (vAlert) expiringCount += 1;
      if (isResponded || (isViewed && p.status !== 'aprovada' && p.status !== 'recusada') || vAlert) {
        counts.followup += 1;
      }
    }
    return { counts, approvedMonthly, openMonthly, viewedCount, expiringCount };
  }, [propostas, sharedMap]);

  const filteredPropostas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return propostas.filter((p) => {
      if (statusFilter === 'followup') {
        const sp = sharedMap[p.id];
        const vAlert = getValidityAlert(p);
        const isViewedOpen = hasBuyerViews(sp) && p.status !== 'aprovada' && p.status !== 'recusada';
        const isResponded = hasNewBuyerDecision(p, sp);
        if (!isResponded && !isViewedOpen && !vAlert) return false;
      } else if (statusFilter !== 'todos' && p.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.codigo.toLowerCase().includes(q) ||
        p.titulo.toLowerCase().includes(q) ||
        p.estabelecimento.toLowerCase().includes(q) ||
        (p.numeroPedidoCompra || '').toLowerCase().includes(q) ||
        (p.orderNumber || '').toLowerCase().includes(q) ||
        p.blends.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [propostas, sharedMap, statusFilter, searchTerm]);

  const renderTimeline = (status: PropostaB2BStatus) => {
    const steps = [
      { key: 'criada', label: localize('Enviada', 'Submitted', 'Enviada'), done: true, active: status === 'pendente' },
      {
        key: 'analise',
        label: localize('Análise B2B', 'B2B Review', 'Revisión B2B'),
        done: status === 'em_analise' || status === 'ajustes_solicitados' || status === 'aprovada' || status === 'recusada',
        active: status === 'em_analise',
      },
      {
        key: 'ajustes',
        label: localize('Decisão', 'Decision', 'Decisión'),
        done: status === 'aprovada' || status === 'recusada',
        active: status === 'ajustes_solicitados',
      },
      {
        key: 'final',
        label:
          status === 'recusada'
            ? localize('Recusada', 'Declined', 'Rechazada')
            : localize('Aprovada', 'Approved', 'Aprobada'),
        done: status === 'aprovada' || status === 'recusada',
        active: status === 'aprovada' || status === 'recusada',
        isDeclined: status === 'recusada',
      },
    ];
    return (
      <div className="grid grid-cols-4 gap-2 pt-1">
        {steps.map((s, idx) => (
          <div key={s.key} className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  s.isDeclined
                    ? 'bg-[#8B2635] text-white'
                    : s.done && !s.active
                      ? 'bg-[#2E6B34] text-white'
                      : s.active
                        ? 'bg-[#C68A36] text-white ring-2 ring-[#C68A36]/25'
                        : 'bg-[#E8E1D5] dark:bg-[#2F2A24] text-[#7A7267]'
                }`}
              >
                {s.isDeclined ? '!' : s.done ? <Check className="w-3 h-3" /> : idx + 1}
              </span>
              {idx < steps.length - 1 && (
                <div
                  className={`h-[2px] flex-1 rounded-full ${
                    s.done && !s.active ? 'bg-[#2E6B34]' : 'bg-[#E5DACB] dark:bg-[#332D26]'
                  }`}
                />
              )}
            </div>
            <span
              className={`block text-[10.5px] font-semibold leading-tight ${
                s.active || s.done
                  ? 'text-[#1E1B18] dark:text-[#FAF8F5]'
                  : 'text-[#8A8275] dark:text-[#8E8578]'
              }`}
            >
              {s.label}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div id="talcha-propostas-b2b-scope" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E5DACB] dark:border-[#2E2822]">
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B]">
            {localize('Gestão Comercial & Compras B2B', 'B2B Commercial & Purchasing', 'Gestión Comercial B2B')}
          </span>
          <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tracking-tight">
            {localize('Propostas & Aprovações', 'Proposals & Approvals', 'Propuestas y Aprobaciones')}
          </h1>
          <p className="text-sm text-[#5C564D] dark:text-[#B8AFA2] max-w-2xl">
            {localize(
              'Acompanhe o status de cada proposta comercial, registre o número do pedido de compra (PO), solicite ajustes ou aprove em um clique.',
              'Track every commercial proposal, record purchase order (PO) numbers, request revisions, or approve in one click.',
              'Sigue el estado de cada propuesta, registra la orden de compra (PO) y aprueba o solicita ajustes en un clic.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {uid && (
            <button
              type="button"
              onClick={() => fetchPropostas()}
              disabled={loading}
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1F1C18] text-xs font-semibold text-[#554E44] dark:text-[#D1C8BB] hover:border-[#8B2635] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
            </button>
          )}
          <button
            id="btn-nova-proposta-b2b"
            type="button"
            onClick={() => (uid ? openCreateFromContext() : setIsAuthModalOpen?.(true))}
            className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{localize('Nova Proposta', 'New Proposal', 'Nueva Propuesta')}</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast Banner */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-[#EAF3EA] border-[#BCD4BF] text-[#235428] dark:bg-[#1A2D1C] dark:border-[#2C492E] dark:text-[#7FE08A]'
              : 'bg-[#F8EAEB] border-[#E4BCC2] text-[#7D2230] dark:bg-[#2F1A1D] dark:border-[#572B32] dark:text-[#EE94A0]'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Signed-Out Gate */}
      {!uid ? (
        <div className="rounded-3xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26] p-8 sm:p-10 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF3EB] dark:bg-[#2A211B] border border-[#E6D4BA] dark:border-[#453526] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6 text-[#8B2635] dark:text-[#F3D78E]" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h2 className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Acesse seu painel de aprovações B2B',
                'Sign in to manage B2B approvals',
                'Inicia sesión para gestionar aprobaciones B2B'
              )}
            </h2>
            <p className="text-sm text-[#5C564D] dark:text-[#B8AFA2] leading-relaxed">
              {localize(
                'Entre com sua conta Google corporativa para criar propostas a partir da sua carta ou simulação, aprovar pedidos com número de PO e acompanhar cada etapa com segurança.',
                'Sign in with Google to turn menus or simulations into formal proposals, approve with PO numbers, and track every stage securely.',
                'Ingresa con Google para crear propuestas, aprobar con orden de compra y seguir cada etapa con seguridad.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen?.(true)}
              className="px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{localize('Entrar com Google', 'Sign in with Google', 'Entrar con Google')}</span>
            </button>
            {onOpenSimulator && (
              <button
                type="button"
                onClick={onOpenSimulator}
                className="px-4 py-2.5 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#221E19] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <TrendingUp className="w-4 h-4 text-[#2E6B34]" />
                <span>{localize('Simular Margem Primeiro', 'Simulate Margin First', 'Simular Margen')}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* KPI Pipeline Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095]">
                {localize('Em Aberto', 'Open Pipeline', 'En Curso')}
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <strong className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                  {pipelineStats.counts.pendente + pipelineStats.counts.em_analise + pipelineStats.counts.ajustes_solicitados}
                </strong>
                <span className="text-xs text-[#8A8275] tabular-nums">
                  {formatBrl(pipelineStats.openMonthly)}/{localize('mês', 'mo', 'mes')}
                </span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[#F4FAF5] dark:bg-[#162518] border border-[#BCD4BF] dark:border-[#2C492E]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A]">
                {localize('Aprovadas', 'Approved', 'Aprobadas')}
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <strong className="font-serif-editorial text-2xl font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums">
                  {pipelineStats.counts.aprovada}
                </strong>
                <span className="text-xs text-[#2E6B34]/80 dark:text-[#7FE08A]/80 tabular-nums">
                  {formatBrl(pipelineStats.approvedMonthly)}/{localize('mês', 'mo', 'mes')}
                </span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9A3D17] dark:text-[#F3AA88]">
                {localize('Ajustes Solicitados', 'Revisions Needed', 'En Ajuste')}
              </span>
              <strong className="block mt-1 font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                {pipelineStats.counts.ajustes_solicitados}
              </strong>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095]">
                {localize('Total de Propostas', 'Total Proposals', 'Total')}
              </span>
              <strong className="block mt-1 font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                {pipelineStats.counts.todos}
              </strong>
            </div>
          </div>

          {/* Search & Status Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 snap-x"
              role="tablist"
            >
              {(
                [
                  { id: 'todos', label: localize('Todas', 'All', 'Todas') },
                  { id: 'followup', label: localize('Follow-up', 'Follow-up', 'Seguimiento') },
                  { id: 'pendente', label: localize('Pendentes', 'Pending', 'Pendientes') },
                  { id: 'em_analise', label: localize('Em Análise', 'In Review', 'En Revisión') },
                  { id: 'ajustes_solicitados', label: localize('Ajustes', 'Revisions', 'Ajustes') },
                  { id: 'aprovada', label: localize('Aprovadas', 'Approved', 'Aprobadas') },
                  { id: 'recusada', label: localize('Recusadas', 'Declined', 'Rechazadas') },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                const isFollowupHot = tab.id === 'followup' && pipelineStats.counts.followup > 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      playClick();
                      setStatusFilter(tab.id);
                    }}
                    className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 snap-start ${
                      active
                        ? 'bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18]'
                        : isFollowupHot
                          ? 'bg-[#FAF5EB] dark:bg-[#261E14] border border-[#C68A36] text-[#8A5A19] dark:text-[#F3D78E] hover:bg-[#F4EAD2]'
                          : 'bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26] text-[#5C564D] dark:text-[#B8AFA2] hover:border-[#8B2635]'
                    }`}
                  >
                    {tab.label} ({pipelineStats.counts[tab.id]})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-3.5 h-3.5 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={localize('Buscar código, casa ou PO...', 'Search code, venue or PO...', 'Buscar código o PO...')}
                className="w-full min-h-[44px] sm:min-h-[38px] pl-8 pr-3 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#191612] text-xs text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
              />
            </div>
          </div>

          {/* Create / Edit Proposal Drawer (Bottom sheet on mobile, inline panel on desktop) */}
          {showCreateForm && (
            <div className="fixed inset-0 z-50 sm:static sm:inset-auto sm:z-auto flex items-end sm:block bg-black/50 sm:bg-transparent backdrop-blur-xs sm:backdrop-blur-none">
              <form
                onSubmit={handleSaveProposal}
                className="w-full max-h-[92vh] sm:max-h-none overflow-y-auto sm:overflow-visible rounded-t-3xl sm:rounded-2xl bg-[#FAF7F2] dark:bg-[#1B1814] border-t sm:border border-[#D8C5A3] dark:border-[#4A3B28] p-5 sm:p-6 pb-24 sm:pb-6 space-y-5 shadow-2xl sm:shadow-xs"
              >
                <div className="sm:hidden w-10 h-1 rounded-full bg-[#CFC5B6] dark:bg-[#4A4136] mx-auto -mt-1 mb-1" />
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5DACB] dark:border-[#332D26]">
                  <div>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                      {editingDraftId
                        ? localize('Editar Proposta Comercial', 'Edit Commercial Proposal', 'Editar Propuesta')
                        : localize('Nova Proposta B2B', 'New B2B Proposal', 'Nueva Propuesta B2B')}
                    </span>
                    <h2 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                      {localize(
                        'Configure escopo, volume e condições comerciais',
                        'Configure scope, volume & commercial terms',
                        'Configura alcance, volumen y condiciones'
                      )}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label={localize('Fechar formulário', 'Close form', 'Cerrar formulario')}
                    onClick={() => {
                      setShowCreateForm(false);
                      setEditingDraftId(null);
                    }}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Título da Proposta *', 'Proposal Title *', 'Título *')}
                  </span>
                  <input
                    required
                    maxLength={CONSTRAINTS.MAX_TITULO_LEN}
                    value={formTitulo}
                    onChange={(e) => setFormTitulo(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Restaurante / Hotel / Grupo *', 'Establishment *', 'Establecimiento *')}
                  </span>
                  <input
                    required
                    maxLength={CONSTRAINTS.MAX_ESTAB_LEN}
                    value={formEstab}
                    onChange={(e) => setFormEstab(e.target.value)}
                    placeholder="Ex.: Bistrô Jardins"
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Segmento', 'Segment', 'Segmento')}
                  </span>
                  <select
                    value={formSegmento}
                    onChange={(e) => setFormSegmento(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  >
                    <option value="Restaurante">Restaurante</option>
                    <option value="Hotel & Spa">Hotel & Spa</option>
                    <option value="Cafeteria / Confeitaria">Cafeteria / Confeitaria</option>
                    <option value="Grupo / Rede">Grupo / Rede</option>
                    <option value="Eventos & Banquetes">Eventos & Banquetes</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Xícaras estimadas / dia', 'Est. cups / day', 'Tazas / día')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={formXicarasDia}
                    onChange={(e) => setFormXicarasDia(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Preço sugerido / xícara (R$)', 'Target cup price (R$)', 'Precio taza (R$)')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step={0.5}
                    value={formPrecoXicara}
                    onChange={(e) => setFormPrecoXicara(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Pedido inicial estimado (R$)', 'Est. starter order (R$)', 'Pedido inicial (R$)')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    step={50}
                    value={formInvestInicial}
                    onChange={(e) => setFormInvestInicial(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Condição de Pagamento', 'Payment Terms', 'Condición de Pago')}
                  </span>
                  <input
                    maxLength={CONSTRAINTS.MAX_CONDICAO_LEN}
                    value={formCondicao}
                    onChange={(e) => setFormCondicao(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Prazo de Entrega (dias úteis)', 'Lead Time (business days)', 'Plazo (días hábiles)')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={formPrazoDias}
                    onChange={(e) => setFormPrazoDias(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Validade da Proposta', 'Valid Until', 'Válida hasta')}
                  </span>
                  <input
                    type="date"
                    value={formValidade}
                    onChange={(e) => setFormValidade(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  />
                </label>

                <label className="space-y-1 md:col-span-2 lg:col-span-3">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize(
                      'Blends selecionados (separados por vírgula, máx. 20)',
                      'Selected blends (comma-separated, max 20)',
                      'Blends seleccionados (separados por coma, máx. 20)'
                    )}
                  </span>
                  <input
                    maxLength={800}
                    value={formBlendsText}
                    onChange={(e) => setFormBlendsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  />
                </label>

                <label className="space-y-1 md:col-span-2 lg:col-span-3">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    {localize('Observações comerciais / escopo', 'Commercial notes / scope', 'Observaciones')}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={CONSTRAINTS.MAX_OBS_LEN}
                    value={formObs}
                    onChange={(e) => setFormObs(e.target.value)}
                    placeholder="Ex.: Inclui treinamento da brigada, 6 infusores Vapt Vupt e envio de amostras."
                    className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E]"
                  />
                </label>
              </div>

                {/* Live preview strip (sticky footer bar on mobile) */}
                <div className="fixed sm:static bottom-0 left-0 right-0 z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3.5 sm:rounded-xl bg-white/95 sm:bg-white dark:bg-[#12100E]/95 sm:dark:bg-[#12100E] backdrop-blur-md sm:backdrop-blur-none border-t sm:border border-[#E5DACB] dark:border-[#332D26] text-xs shadow-lg sm:shadow-none">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                    <span>
                      <span className="text-[#706B63] dark:text-[#A8A095]">
                        {localize('Receita Mensal:', 'Monthly Rev.:', 'Ingresos:')}{' '}
                      </span>
                      <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                        {formatBrl(formMetrics.revMes)}
                      </strong>
                    </span>
                    <span>
                      <span className="text-[#706B63] dark:text-[#A8A095]">
                        {localize('Margem Bruta:', 'Gross Margin:', 'Margen:')}{' '}
                      </span>
                      <strong className="text-[#2E6B34] dark:text-[#7FE08A]">
                        {formMetrics.margin.toFixed(1)}%
                      </strong>
                    </span>
                    <span>
                      <span className="text-[#706B63] dark:text-[#A8A095]">Blends: </span>
                      <strong>{Math.max(1, formMetrics.blends.length)}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateForm(false);
                        setEditingDraftId(null);
                      }}
                      className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl sm:rounded-lg border border-[#DDD5C7] dark:border-[#383229] text-xs font-semibold cursor-pointer"
                    >
                      {localize('Cancelar', 'Cancel', 'Cancelar')}
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl sm:rounded-lg bg-[#8B2635] hover:bg-[#701D2A] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {creating
                          ? localize('Salvando...', 'Saving...', 'Guardando...')
                          : editingDraftId
                            ? localize('Salvar & Reenviar', 'Save & Resubmit', 'Guardar y Reenviar')
                            : localize('Criar Proposta', 'Create Proposal', 'Crear Propuesta')}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Error state */}
          {errorMsg && (
            <div className="p-4 rounded-xl border border-[#E4BCC2] bg-[#F8EAEB] text-[#7D2230] text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Proposal List */}
          {loading && propostas.length === 0 ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-white/70 dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26] animate-pulse"
                />
              ))}
            </div>
          ) : filteredPropostas.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#191612] border border-dashed border-[#D8C5A3] dark:border-[#3E352A] p-10 text-center space-y-3">
              <FileCheck2 className="w-8 h-8 text-[#C68A36] mx-auto" />
              <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {propostas.length === 0
                  ? localize('Nenhuma proposta registrada ainda', 'No proposals yet', 'Sin propuestas todavía')
                  : localize('Nenhum resultado para este filtro', 'No matches for this filter', 'Sin resultados')}
              </h3>
              <p className="text-xs text-[#666056] dark:text-[#A8A095] max-w-md mx-auto">
                {localize(
                  'Crie sua primeira proposta comercial para acompanhar aprovações, registrar pedidos de compra (PO) e exportar o dossiê executivo em PDF.',
                  'Create your first commercial proposal to track approvals, log PO numbers, and export executive PDFs.',
                  'Crea tu primera propuesta comercial para seguir aprobaciones y exportar el PDF ejecutivo.'
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={openCreateFromContext}
                  className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{localize('Criar Proposta Agora', 'Create Proposal Now', 'Crear Propuesta')}</span>
                </button>
                {onOpenCotacao && (
                  <button
                    type="button"
                    onClick={onOpenCotacao}
                    className="px-4 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#221E19] text-xs font-semibold cursor-pointer"
                  >
                    {localize('Abrir Cotação B2B', 'Open B2B Quote', 'Abrir Cotización')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPropostas.map((prop) => {
                const meta = getStatusMeta(prop.status);
                const isExp = expandedId === prop.id;
                const dForm = getDecisionForm(prop);
                const canDecide =
                  prop.status === 'pendente' ||
                  prop.status === 'em_analise' ||
                  prop.status === 'ajustes_solicitados';
                const canDelete =
                  isAdmin ||
                  prop.status === 'pendente' ||
                  prop.status === 'ajustes_solicitados' ||
                  prop.status === 'recusada';
                const linkedShare = sharedMap[prop.id];
                const buyerPendingSync = hasNewBuyerDecision(prop, linkedShare);
                const buyerViewed = hasBuyerViews(linkedShare);
                const validityAlert = getValidityAlert(prop);
                const shareUrl = linkedShare ? buildPropostaShareUrl(linkedShare.id) : '';
                const waText = encodeURIComponent(
                  `Olá Talchá! Sobre a proposta *${prop.codigo}* (${prop.estabelecimento}) — Status: *${meta.label}*${
                    prop.numeroPedidoCompra ? ` · PO: ${prop.numeroPedidoCompra}` : ''
                  }${prop.orderNumber ? ` · Pedido: ${prop.orderNumber}` : ''}${
                    prop.aprovadoPorNome ? ` · Responsável: ${prop.aprovadoPorNome}` : ''
                  }. Receita estimada: ${formatBrl(prop.valorMensalEstimado)}/mês.${
                    shareUrl && linkedShare?.ativo ? `\n\nLink para aprovação online:\n${shareUrl}` : ''
                  }`
                );

                return (
                  <article
                    key={prop.id}
                    id={`proposta-card-${prop.id}`}
                    className={`rounded-2xl bg-white dark:bg-[#191612] border overflow-hidden shadow-2xs transition-colors ${
                      buyerPendingSync
                        ? 'border-[#C68A36] ring-1 ring-[#C68A36]/30'
                        : validityAlert?.kind === 'expired'
                          ? 'border-[#C97B86] dark:border-[#6A313A]'
                          : 'border-[#E5DACB] dark:border-[#332D26]'
                    }`}
                  >
                    {/* Header Row */}
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setExpandedId(isExp ? null : prop.id);
                      }}
                      className="w-full p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FAF7F2]/60 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="font-mono text-[11px] font-bold text-[#8B2635] dark:text-[#F3D78E]">
                            {prop.codigo}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border inline-flex items-center gap-1.5 ${meta.cls}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </span>
                          {buyerPendingSync && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C68A36] text-white">
                              {localize('Nova resposta do cliente!', 'Buyer responded!', '¡Respuesta recibida!')}
                            </span>
                          )}
                          {linkedShare?.ativo && !buyerPendingSync && (
                            <span className="text-[10.5px] font-semibold text-[#8A5A19] dark:text-[#F3D78E] inline-flex items-center gap-1">
                              <Link2 className="w-3 h-3" />
                              {localize('Link ativo', 'Link active', 'Enlace activo')}
                            </span>
                          )}
                          {buyerViewed && linkedShare && (
                            <span className="text-[10.5px] font-semibold text-[#235428] dark:text-[#7FE08A] inline-flex items-center gap-1 tabular-nums">
                              <Eye className="w-3 h-3" />
                              {localize('Vista', 'Viewed', 'Vista')}
                              {typeof linkedShare.visualizacoesCount === 'number' && linkedShare.visualizacoesCount > 0
                                ? ` ${linkedShare.visualizacoesCount}×`
                                : ''}
                              {linkedShare.visualizadaEm ? ` · ${formatShortDateBr(linkedShare.visualizadaEm)}` : ''}
                            </span>
                          )}
                          {validityAlert && (
                            <span
                              className={`text-[10.5px] font-semibold inline-flex items-center gap-1 tabular-nums ${
                                validityAlert.kind === 'expired'
                                  ? 'text-[#8B2635] dark:text-[#EE94A0]'
                                  : 'text-[#9A5A17] dark:text-[#F0C975]'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {validityAlert.kind === 'expired'
                                ? localize('Expirada', 'Expired', 'Vencida')
                                : validityAlert.daysDiff === 0
                                  ? localize('Expira hoje', 'Expires today', 'Vence hoy')
                                  : localize(
                                      `Expira em ${validityAlert.daysDiff}d`,
                                      `Expires in ${validityAlert.daysDiff}d`,
                                      `Vence en ${validityAlert.daysDiff}d`
                                    )}
                            </span>
                          )}
                          {prop.orderNumber && (
                            <span className="text-[10.5px] font-mono font-semibold text-[#235428] dark:text-[#7FE08A] inline-flex items-center gap-1">
                              <PackageCheck className="w-3 h-3" />
                              {prop.orderNumber}
                            </span>
                          )}
                          {prop.numeroPedidoCompra && (
                            <span className="text-[10.5px] font-mono font-semibold text-[#554E44] dark:text-[#C2B8AA]">
                              PO: {prop.numeroPedidoCompra}
                            </span>
                          )}
                        </div>
                        <h3 className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-snug line-clamp-2 sm:truncate">
                          {prop.titulo}
                        </h3>
                        <p className="text-xs text-[#666056] dark:text-[#A8A095] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5" />
                            {prop.estabelecimento} · {prop.segmento}
                          </span>
                          <span>·</span>
                          <span>{prop.itensCount} blends</span>
                          {prop.validadeAte && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {localize('Val.', 'Valid', 'Vál.')} {formatDateBr(prop.validadeAte)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="sm:text-right tabular-nums">
                          <span className="text-[10.5px] uppercase tracking-wider text-[#8A8275] block">
                            {localize('Receita / mês', 'Rev. / month', 'Ingresos / mes')}
                          </span>
                          <strong className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                            {formatBrl(prop.valorMensalEstimado)}
                          </strong>
                          <span className="block text-[11px] font-semibold text-[#2E6B34] dark:text-[#7FE08A]">
                            {prop.margemBrutaPct.toFixed(1)}% {localize('margem', 'margin', 'margen')}
                          </span>
                        </div>
                        {isExp ? (
                          <ChevronUp className="w-5 h-5 text-[#8A8275]" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-[#8A8275]" />
                        )}
                      </div>
                    </button>

                    {/* Expanded Detail & Interactive Approval */}
                    {isExp && (
                      <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-[#EFE8DC] dark:border-[#2C2620] space-y-5 bg-[#FAF8F5]/50 dark:bg-[#14120E]">
                        {/* 4-Step Visual Pipeline */}
                        {renderTimeline(prop.status)}

                        {/* Commercial Snapshot Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs tabular-nums">
                          <div className="p-3 rounded-xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
                            <span className="text-[#706B63] dark:text-[#A8A095] block">
                              {localize('Volume & Preço', 'Volume & Price', 'Volumen y Precio')}
                            </span>
                            <strong className="text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                              {prop.xicarasDia}/dia · {formatBrl(prop.precoVendaXicara)}
                            </strong>
                          </div>
                          <div className="p-3 rounded-xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
                            <span className="text-[#706B63] dark:text-[#A8A095] block">
                              {localize('Pedido Inicial', 'Starter Order', 'Pedido Inicial')}
                            </span>
                            <strong className="text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                              {prop.investimentoInicial ? formatBrl(prop.investimentoInicial) : 'Sob consulta'}
                            </strong>
                          </div>
                          <div className="p-3 rounded-xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
                            <span className="text-[#706B63] dark:text-[#A8A095] block">
                              {localize('Pagamento', 'Payment Terms', 'Pago')}
                            </span>
                            <strong className="text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block truncate">
                              {prop.condicaoPagamento || '28 dias B2B'}
                            </strong>
                          </div>
                          <div className="p-3 rounded-xl bg-white dark:bg-[#191612] border border-[#E5DACB] dark:border-[#332D26]">
                            <span className="text-[#706B63] dark:text-[#A8A095] block">
                              {localize('Prazo de Entrega', 'Lead Time', 'Entrega')}
                            </span>
                            <strong className="text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                              {prop.prazoEntregaDias || 5} {localize('dias úteis', 'business days', 'días hábiles')}
                            </strong>
                          </div>
                        </div>

                        {/* Curated Blends & Notes */}
                        <div className="space-y-1.5 text-xs">
                          <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5] block">
                            {localize('Blends incluídos', 'Included blends', 'Blends incluidos')} ({prop.blends.length})
                          </span>
                          <p className="text-[#4E463B] dark:text-[#C2B8AA] leading-relaxed">
                            {prop.blends.join(' · ')}
                          </p>
                          {prop.observacoesComerciais && (
                            <p className="text-[#666056] dark:text-[#A8A095] italic pt-1">
                              “{prop.observacoesComerciais}”
                            </p>
                          )}
                        </div>

                        {/* Shareable Client Approval Link Panel */}
                        <div className="p-3.5 sm:p-4 rounded-xl bg-[#FAF5EB] dark:bg-[#231D15] border border-[#DFC484] dark:border-[#4B3B24] space-y-2.5 text-xs">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <span className="font-bold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5">
                                <Share2 className="w-3.5 h-3.5" />
                                {localize(
                                  'Link de Aprovação do Cliente (URL Exclusiva)',
                                  'Shareable Buyer Approval Link',
                                  'Enlace de Aprobación del Cliente'
                                )}
                              </span>
                              <p className="text-[11px] text-[#5C564D] dark:text-[#B8AFA2]">
                                {linkedShare?.ativo
                                  ? localize(
                                      'Ativo — o proprietário ou gerente de compras pode aprovar e informar o PO sem fazer login.',
                                      'Active — the owner or purchasing manager can approve and submit a PO without signing in.',
                                      'Activo — el comprador puede aprobar e informar el PO sin iniciar sesión.'
                                    )
                                  : linkedShare && !linkedShare.ativo
                                    ? localize(
                                        'Link anterior revogado. Reative para permitir nova aprovação externa.',
                                        'Previous link revoked. Reactivate to allow external approval.',
                                        'Enlace anterior revocado. Reactívalo para permitir aprobación externa.'
                                      )
                                    : localize(
                                        'Gere uma URL somente leitura com formulário de aprovação e PO para enviar por WhatsApp ou e-mail.',
                                        'Generate a read-only URL with PO approval form to send via WhatsApp or email.',
                                        'Genera una URL de solo lectura con formulario de aprobación y PO.'
                                      )}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                id={`btn-share-proposta-${prop.id}`}
                                type="button"
                                disabled={sharingId === prop.id}
                                onClick={() => handlePublishShareLink(prop)}
                                className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#701D2A] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                <span>
                                  {sharingId === prop.id
                                    ? localize('Publicando...', 'Publishing...', 'Publicando...')
                                    : linkedShare?.ativo
                                      ? localize('Atualizar Link', 'Sync Link', 'Actualizar Enlace')
                                      : localize('Gerar Link', 'Generate Link', 'Generar Enlace')}
                                </span>
                              </button>
                              {linkedShare?.ativo && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyExistingShareLink(prop, linkedShare.id)}
                                    className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-[#C68A36] bg-white dark:bg-[#191612] text-[#8B2635] dark:text-[#F3D78E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    {copiedLinkId === prop.id ? (
                                      <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    <span>{copiedLinkId === prop.id ? localize('Copiado!', 'Copied!', '¡Copiado!') : localize('Copiar', 'Copy', 'Copiar')}</span>
                                  </button>
                                  <a
                                    href={shareUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#191612] text-[#554E44] dark:text-[#C2B8AA] text-xs font-semibold inline-flex items-center gap-1"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>{localize('Abrir', 'Open', 'Abrir')}</span>
                                  </a>
                                  <button
                                    type="button"
                                    disabled={sharingId === prop.id}
                                    onClick={() => handleRevokeShareLink(prop, linkedShare)}
                                    className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#E4BCC2] bg-white dark:bg-[#191612] text-[#7D2230] dark:text-[#EE94A0] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ShieldOff className="w-3.5 h-3.5" />
                                    <span>{localize('Revogar', 'Revoke', 'Revocar')}</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {linkedShare?.ativo && (
                            <div className="px-3 py-1.5 rounded-lg bg-white/80 dark:bg-[#12100E] border border-[#E5DACB] dark:border-[#332D26] font-mono text-[11px] text-[#554E44] dark:text-[#C2B8AA] truncate">
                              {shareUrl}
                            </div>
                          )}

                          {linkedShare && (buyerViewed || validityAlert) && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums pt-0.5">
                              {buyerViewed && (
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#235428] dark:text-[#7FE08A]">
                                  <Eye className="w-3.5 h-3.5" />
                                  {localize(
                                    `Visualizada pelo cliente ${linkedShare.visualizacoesCount || 1}×${linkedShare.visualizadaEm ? ` · último acesso em ${formatDateBr(linkedShare.visualizadaEm)}` : ''}`,
                                    `Opened by buyer ${linkedShare.visualizacoesCount || 1}×${linkedShare.visualizadaEm ? ` · last viewed ${formatDateBr(linkedShare.visualizadaEm)}` : ''}`,
                                    `Vista por el cliente ${linkedShare.visualizacoesCount || 1}×${linkedShare.visualizadaEm ? ` · último acceso ${formatDateBr(linkedShare.visualizadaEm)}` : ''}`
                                  )}
                                </span>
                              )}
                              {validityAlert && (
                                <span
                                  className={`inline-flex items-center gap-1.5 font-semibold ${
                                    validityAlert.kind === 'expired'
                                      ? 'text-[#8B2635] dark:text-[#EE94A0]'
                                      : 'text-[#9A5A17] dark:text-[#F0C975]'
                                  }`}
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  {validityAlert.kind === 'expired'
                                    ? localize(
                                        `Validade expirada em ${formatDateBr(prop.validadeAte)} — atualize antes de reenviar.`,
                                        `Expired on ${formatDateBr(prop.validadeAte)} — update before resending.`,
                                        `Vencida el ${formatDateBr(prop.validadeAte)} — actualiza antes de reenviar.`
                                      )
                                    : validityAlert.daysDiff === 0
                                      ? localize(
                                          'Atenção: proposta expira hoje.',
                                          'Heads up: proposal expires today.',
                                          'Atención: la propuesta vence hoy.'
                                        )
                                      : localize(
                                          `Atenção: expira em ${validityAlert.daysDiff} dia(s) (${formatDateBr(prop.validadeAte)}).`,
                                          `Heads up: expires in ${validityAlert.daysDiff} day(s) (${formatDateBr(prop.validadeAte)}).`,
                                          `Atención: vence en ${validityAlert.daysDiff} día(s) (${formatDateBr(prop.validadeAte)}).`
                                        )}
                                </span>
                              )}
                            </div>
                          )}

                          {buyerPendingSync && linkedShare && (
                            <div className="p-3 rounded-lg bg-[#EAF3EA] dark:bg-[#1A2D1C] border border-[#BCD4BF] dark:border-[#2C492E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[#235428] dark:text-[#7FE08A]">
                              <div className="space-y-0.5">
                                <div className="font-bold">
                                  {localize('Nova decisão enviada pelo cliente via link!', 'New buyer decision submitted via link!', '¡Nueva decisión enviada vía enlace!')}
                                </div>
                                <div className="text-[11px]">
                                  Status: <strong>{getStatusMeta(linkedShare.status).label}</strong>
                                  {linkedShare.aprovadoPorNome ? ` · ${linkedShare.aprovadoPorNome}` : ''}
                                  {linkedShare.numeroPedidoCompra ? ` · PO: ${linkedShare.numeroPedidoCompra}` : ''}
                                </div>
                              </div>
                              <button
                                id={`btn-sync-decisao-${prop.id}`}
                                type="button"
                                disabled={syncingId === prop.id}
                                onClick={() => handleSyncBuyerDecision(prop, linkedShare)}
                                className="min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#2E6B34] hover:bg-[#245629] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 ${syncingId === prop.id ? 'animate-spin' : ''}`} />
                                <span>
                                  {syncingId === prop.id
                                    ? localize('Sincronizando...', 'Syncing...', 'Sincronizando...')
                                    : localize('Sincronizar Decisão', 'Sync Decision', 'Sincronizar')}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Recorded Decision Banner */}
                        {(prop.aprovadoPorNome || prop.decisaoNota) && (
                          <div
                            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                              prop.status === 'aprovada'
                                ? 'bg-[#EAF3EA] border-[#BCD4BF] text-[#235428] dark:bg-[#1A2D1C] dark:border-[#2C492E] dark:text-[#7FE08A]'
                                : prop.status === 'recusada'
                                  ? 'bg-[#F8EAEB] border-[#E4BCC2] text-[#7D2230] dark:bg-[#2F1A1D] dark:border-[#572B32] dark:text-[#EE94A0]'
                                  : 'bg-[#FAF5E6] border-[#E6D19C] text-[#7A5114] dark:bg-[#2B2314] dark:border-[#52401E] dark:text-[#F0C975]'
                            }`}
                          >
                            <div className="font-bold flex flex-wrap items-center gap-2">
                              <FileCheck2 className="w-4 h-4 shrink-0" />
                              <span>
                                {prop.status === 'aprovada'
                                  ? localize('Decisão: Proposta Aprovada', 'Decision: Approved', 'Decisión: Aprobada')
                                  : prop.status === 'recusada'
                                    ? localize('Decisão: Proposta Recusada', 'Decision: Declined', 'Decisión: Rechazada')
                                    : localize('Última Observação / Ajuste', 'Latest Revision Note', 'Último Ajuste')}
                              </span>
                              {prop.decisaoEm && (
                                <span className="font-normal opacity-80">· {formatDateBr(prop.decisaoEm)}</span>
                              )}
                            </div>
                            {prop.aprovadoPorNome && (
                              <p>
                                {localize('Responsável:', 'Approved by:', 'Responsable:')}{' '}
                                <strong>{prop.aprovadoPorNome}</strong>
                                {prop.aprovadoPorCargo ? ` (${prop.aprovadoPorCargo})` : ''}
                                {prop.numeroPedidoCompra ? ` · PO: ${prop.numeroPedidoCompra}` : ''}
                              </p>
                            )}
                            {prop.decisaoNota && <p className="italic">{prop.decisaoNota}</p>}
                          </div>
                        )}

                        {/* Post-Approval Onboarding & Order Handoff Panel */}
                        {prop.status === 'aprovada' && (() => {
                          const est = estimateStarterOrderTins(prop);
                          return (
                            <div className="p-4 rounded-xl bg-[#F4FAF5] dark:bg-[#142316] border border-[#9EC3A2] dark:border-[#2E5532] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                              <div className="space-y-1">
                                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A] inline-flex items-center gap-1.5">
                                  <PackageCheck className="w-3.5 h-3.5" />
                                  {prop.orderNumber
                                    ? localize('Pedido Inicial Gerado & Handoff Ativo', 'Starter Order Created & Active', 'Pedido Inicial Generado')
                                    : localize('Onboarding Pós-Aprovação', 'Post-Approval Onboarding', 'Onboarding Post-Aprobación')}
                                </span>
                                {prop.orderNumber ? (
                                  <p className="text-[#1E4722] dark:text-[#C5F0C9] leading-relaxed tabular-nums">
                                    {localize('Pedido', 'Order', 'Pedido')}{' '}
                                    <strong className="font-mono">{prop.orderNumber}</strong> · {est.totalTins}{' '}
                                    {localize('latas estimadas', 'est. tins', 'latas est.')} ({est.estimatedKg.toFixed(2)} kg)
                                    {prop.orderCreatedAt ? ` · ${formatDateBr(prop.orderCreatedAt)}` : ''}
                                  </p>
                                ) : (
                                  <p className="text-[#235428]/90 dark:text-[#A9DFB0] leading-relaxed tabular-nums">
                                    {localize(
                                      `Pronto para gerar o pedido inicial (~${est.totalTins} latas / ${est.estimatedKg.toFixed(2)} kg) diretamente em Pedidos de Reposição.`,
                                      `Ready to create the starter order (~${est.totalTins} tins / ${est.estimatedKg.toFixed(2)} kg) in Replenishment Orders.`,
                                      `Listo para generar el pedido inicial (~${est.totalTins} latas / ${est.estimatedKg.toFixed(2)} kg).`
                                    )}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {prop.orderNumber ? (
                                  <button
                                    id={`btn-ver-pedido-${prop.id}`}
                                    type="button"
                                    onClick={handleOpenOrdersDashboard}
                                    className="min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#2E6B34] hover:bg-[#245629] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <span>{localize('Ver em Pedidos de Reposição', 'View in Replenishment Orders', 'Ver en Pedidos')}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    id={`btn-gerar-pedido-${prop.id}`}
                                    type="button"
                                    disabled={generatingOrderId === prop.id}
                                    onClick={() => handleGenerateOrderNow(prop)}
                                    className="min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#2E6B34] hover:bg-[#245629] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <PackageCheck className="w-3.5 h-3.5" />
                                    <span>
                                      {generatingOrderId === prop.id
                                        ? localize('Gerando Pedido...', 'Creating Order...', 'Generando...')
                                        : localize('Gerar Pedido Inicial', 'Generate Starter Order', 'Generar Pedido')}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Interactive Decision Controls */}
                        {canDecide && (
                          <div className="p-4 rounded-xl bg-white dark:bg-[#191612] border border-[#DFD2BF] dark:border-[#3A3228] space-y-3">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block">
                              {localize(
                                'Registrar Aprovação ou Solicitar Ajustes',
                                'Approve Proposal or Request Revisions',
                                'Aprobar Propuesta o Solicitar Ajustes'
                              )}
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                              <input
                                type="text"
                                maxLength={CONSTRAINTS.MAX_APROV_NOME_LEN}
                                value={dForm.nome}
                                onChange={(e) => updateDecisionField(prop, 'nome', e.target.value)}
                                placeholder={localize('Nome do responsável *', 'Approver name *', 'Nombre *')}
                                className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E]"
                              />
                              <select
                                value={dForm.cargo}
                                onChange={(e) => updateDecisionField(prop, 'cargo', e.target.value)}
                                className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E]"
                              >
                                <option value="Proprietário(a)">Proprietário(a)</option>
                                <option value="Gerente de Compras">Gerente de Compras</option>
                                <option value="Diretor(a) de Operações">Diretor(a) de Operações</option>
                                <option value="Chef / Sommelier">Chef / Sommelier</option>
                              </select>
                              <input
                                type="text"
                                maxLength={CONSTRAINTS.MAX_PO_LEN}
                                value={dForm.po}
                                onChange={(e) => updateDecisionField(prop, 'po', e.target.value)}
                                placeholder={localize('Nº Pedido de Compra (PO)', 'Purchase Order (PO #)', 'Orden de Compra (PO)')}
                                className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E]"
                              />
                            </div>
                            <textarea
                              rows={2}
                              maxLength={CONSTRAINTS.MAX_DECISAO_NOTA_LEN}
                              value={dForm.nota}
                              onChange={(e) => updateDecisionField(prop, 'nota', e.target.value)}
                              placeholder={localize(
                                'Nota opcional para aprovação (ou obrigatória ao solicitar ajuste/recusar)...',
                                'Optional note for approval (required for revision or decline)...',
                                'Nota opcional para aprobación (requerida para ajustes o rechazo)...'
                              )}
                              className="w-full px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E] text-xs"
                            />
                            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 pt-0.5">
                              <button
                                id={`btn-aprovar-proposta-${prop.id}`}
                                type="button"
                                disabled={busyId === prop.id}
                                onClick={() => handleDecision(prop, 'aprovada')}
                                className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#2E6B34] hover:bg-[#245629] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{localize('Aprovar Proposta', 'Approve Proposal', 'Aprobar Propuesta')}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === prop.id}
                                onClick={() => handleDecision(prop, 'ajustes_solicitados')}
                                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-[#FAF5E6] hover:bg-[#F3E8C8] border border-[#DFC484] text-[#7A5114] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>{localize('Solicitar Ajustes', 'Request Revision', 'Solicitar Ajustes')}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === prop.id}
                                onClick={() => handleDecision(prop, 'recusada')}
                                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#12100E] hover:bg-[#F8EAEB] border border-[#E4BCC2] text-[#7D2230] dark:text-[#EE94A0] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{localize('Recusar', 'Decline', 'Rechazar')}</span>
                              </button>
                              {isAdmin && prop.status !== 'em_analise' && (
                                <button
                                  type="button"
                                  disabled={busyId === prop.id}
                                  onClick={() => handleDecision(prop, 'em_analise')}
                                  className="min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border border-[#C68A36] text-[#8A5A19] dark:text-[#F0C975] text-xs font-semibold cursor-pointer"
                                >
                                  {localize('Marcar Em Análise', 'Mark In Review', 'En Revisión')}
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Action Bar */}
                        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 pt-2 border-t border-[#E5DACB] dark:border-[#332D26]">
                          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2">
                            <a
                              href={`https://wa.me/${commercialContact.cleanPhone}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-[#EAF3EA] dark:bg-[#1A2D1C] border border-[#BCD4BF] dark:border-[#2C492E] text-[#235428] dark:text-[#7FE08A] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp B2B</span>
                            </a>
                            <button
                              type="button"
                              disabled={exportingPdfId === prop.id}
                              onClick={() => handleExportPdf(prop)}
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#191612] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#8B2635] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                              <span>
                                {exportingPdfId === prop.id
                                  ? localize('Gerando PDF...', 'Generating PDF...', 'Generando PDF...')
                                  : localize('Dossiê + Carta (PDF)', 'Dossier + Menu (PDF)', 'Dossier + Carta (PDF)')}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopySummary(prop)}
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#191612] text-xs font-semibold text-[#554E44] dark:text-[#C2B8AA] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {copiedId === prop.id ? (
                                <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {copiedId === prop.id
                                  ? localize('Copiado!', 'Copied!', '¡Copiado!')
                                  : localize('Copiar Resumo', 'Copy Summary', 'Copiar')}
                              </span>
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            {canDecide && (
                              <button
                                type="button"
                                onClick={() => startEdit(prop)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#554E44] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PencilLine className="w-3.5 h-3.5" />
                                <span>{localize('Editar', 'Edit', 'Editar')}</span>
                              </button>
                            )}
                            {isAdmin && prop.status === 'aprovada' && (
                              <button
                                type="button"
                                disabled={busyId === prop.id}
                                onClick={() => handleDecision(prop, 'pendente')}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#8A5A19] dark:text-[#F0C975] cursor-pointer"
                              >
                                {localize('Reabrir', 'Reopen', 'Reabrir')}
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                disabled={busyId === prop.id}
                                onClick={() => handleDelete(prop)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#8B2635] dark:text-[#EE94A0] hover:bg-[#F8EAEB] dark:hover:bg-[#2F1A1D] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{localize('Excluir', 'Delete', 'Eliminar')}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Quick Bridge Links */}
          <div className="pt-4 border-t border-[#E5DACB] dark:border-[#2E2822] flex flex-wrap items-center justify-between gap-3 text-xs text-[#666056] dark:text-[#A8A095]">
            <span>
              {localize(
                'Precisa revisar os blends ou margens antes de aprovar?',
                'Need to review blends or margins before approving?',
                '¿Necesitas revisar blends o márgenes antes de aprobar?'
              )}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {onOpenCarta && (
                <button
                  type="button"
                  onClick={onOpenCarta}
                  className="font-semibold text-[#8B2635] dark:text-[#F3D78E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{localize('Carta B2B', 'Tea Menu', 'Carta B2B')}</span>
                </button>
              )}
              {onOpenSimulator && (
                <button
                  type="button"
                  onClick={onOpenSimulator}
                  className="font-semibold text-[#2E6B34] dark:text-[#7FE08A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{localize('Simulador de Margem', 'Margin Simulator', 'Simulador')}</span>
                </button>
              )}
              {onOpenCotacao && (
                <button
                  type="button"
                  onClick={onOpenCotacao}
                  className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>{localize('Cotação B2B', 'B2B Quote', 'Cotización')}</span>
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
