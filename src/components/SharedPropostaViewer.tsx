/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildPropostaShareUrl,
  copyPropostaShareUrl,
  fetchSharedPropostaById,
  recordSharedPropostaView,
  submitBuyerDecisionToSharedProposta,
  type SharedPropostaSnapshot,
  type SharedPropostaStatus,
} from '../utils/sharedPropostaService';
import { dispatchSharedProposalWebhook } from '../services/supplierWebhooksService';

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_SHARED_PROPOSTA__ = {
    fetchSharedPropostaById,
    buildPropostaShareUrl,
    copyPropostaShareUrl,
    recordSharedPropostaView,
    submitBuyerDecisionToSharedProposta,
  };
}

export interface SharedPropostaViewerProps {
  shareId: string;
  onClose: () => void;
}

const DAYS_PER_MONTH = 26;
const COST_PER_CUP_BASE = 1.45;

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

function getStatusMeta(status: SharedPropostaStatus) {
  switch (status) {
    case 'aprovada':
      return {
        label: 'Aprovada',
        cls: 'bg-[#EAF3EA] text-[#235428] border-[#BCD4BF] dark:bg-[#1A2D1C] dark:text-[#7FE08A] dark:border-[#2C492E]',
        dot: 'bg-[#2E6B34]',
      };
    case 'em_analise':
      return {
        label: 'Em Análise',
        cls: 'bg-[#FAF5E6] text-[#8A5A19] border-[#E6D19C] dark:bg-[#2B2314] dark:text-[#F0C975] dark:border-[#52401E]',
        dot: 'bg-[#C68A36]',
      };
    case 'ajustes_solicitados':
      return {
        label: 'Ajustes Solicitados',
        cls: 'bg-[#FDF1EB] text-[#9A3D17] border-[#EFC7B5] dark:bg-[#2F1D14] dark:text-[#F3AA88] dark:border-[#5C311D]',
        dot: 'bg-[#C65D2E]',
      };
    case 'recusada':
      return {
        label: 'Recusada',
        cls: 'bg-[#F8EAEB] text-[#7D2230] border-[#E4BCC2] dark:bg-[#2F1A1D] dark:text-[#EE94A0] dark:border-[#572B32]',
        dot: 'bg-[#8B2635]',
      };
    default:
      return {
        label: 'Aguardando Decisão',
        cls: 'bg-[#F4F0E8] text-[#554E44] border-[#DDD5C7] dark:bg-[#25211C] dark:text-[#D1C8BB] dark:border-[#3A342B]',
        dot: 'bg-[#8A8275]',
      };
  }
}

const CELEBRATION_STYLE_ID = 'talcha-po-celebration-css';
const CELEBRATION_CSS = `
@keyframes talchaPoSealPop {
  0% { opacity: 0; transform: scale(0.45); }
  55% { opacity: 1; transform: scale(1.09); }
  78% { transform: scale(0.96); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes talchaPoRingRipple {
  0% { opacity: 0.62; transform: scale(0.85); }
  100% { opacity: 0; transform: scale(2.15); }
}
@keyframes talchaPoCheckDraw {
  0% { stroke-dashoffset: 32; opacity: 0; }
  18% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes talchaPoCardEnter {
  0% { opacity: 0; transform: translateY(14px) scale(0.985); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes talchaPoShimmer {
  0% { transform: translateX(-125%) skewX(-18deg); opacity: 0; }
  18% { opacity: 0.8; }
  85% { opacity: 0.45; }
  100% { transform: translateX(230%) skewX(-18deg); opacity: 0; }
}
@keyframes talchaPoStamp {
  0% { opacity: 0; transform: scale(1.22) rotate(-3deg); }
  65% { opacity: 1; transform: scale(0.97) rotate(0.6deg); }
  100% { opacity: 1; transform: scale(1) rotate(0deg); }
}
@keyframes talchaPoParticle {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.2) rotate(0deg); }
  14% { opacity: 1; }
  72% { opacity: 0.92; }
  100% { opacity: 0; transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) scale(0.35) rotate(var(--rot)); }
}
@keyframes talchaPoTimelineLine {
  0% { transform: scaleX(0); }
  100% { transform: scaleX(1); }
}
@keyframes talchaPoErrorShake {
  0%, 100% { transform: translateX(0); }
  22% { transform: translateX(-4px); }
  52% { transform: translateX(4px); }
  78% { transform: translateX(-2px); }
}
@keyframes talchaPoSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
.talcha-po-seal-pop {
  animation: talchaPoSealPop 600ms cubic-bezier(0.22, 1.25, 0.36, 1) both;
}
.talcha-po-ring-ripple {
  animation: talchaPoRingRipple 980ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.talcha-po-ring-ripple-delay {
  animation: talchaPoRingRipple 1180ms cubic-bezier(0.16, 1, 0.3, 1) 180ms forwards;
}
.talcha-po-check-path {
  stroke-dasharray: 32;
  stroke-dashoffset: 32;
  animation: talchaPoCheckDraw 480ms cubic-bezier(0.22, 1, 0.36, 1) 210ms forwards;
}
.talcha-po-card-enter {
  animation: talchaPoCardEnter 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
}
.talcha-po-shimmer {
  animation: talchaPoShimmer 1200ms cubic-bezier(0.22, 1, 0.36, 1) 180ms forwards;
}
.talcha-po-stamp {
  animation: talchaPoStamp 440ms cubic-bezier(0.22, 1.2, 0.36, 1) 340ms both;
}
.talcha-po-particle {
  position: absolute;
  left: 50%;
  top: 50%;
  pointer-events: none;
  animation: talchaPoParticle var(--dur, 1100ms) cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 80ms) forwards;
}
.talcha-po-timeline-line-fill {
  transform-origin: left center;
  animation: talchaPoTimelineLine 540ms cubic-bezier(0.16, 1, 0.3, 1) both;
}
.talcha-po-status-pop {
  animation: talchaPoSealPop 480ms cubic-bezier(0.22, 1.25, 0.36, 1) both;
}
.talcha-po-error-shake {
  animation: talchaPoErrorShake 320ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}
.talcha-po-spinner {
  animation: talchaPoSpin 720ms linear infinite;
}
@media (prefers-reduced-motion: reduce) {
  .talcha-po-seal-pop,
  .talcha-po-card-enter,
  .talcha-po-stamp,
  .talcha-po-timeline-line-fill,
  .talcha-po-status-pop,
  .talcha-po-error-shake {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
  .talcha-po-check-path {
    animation: none !important;
    stroke-dashoffset: 0 !important;
    opacity: 1 !important;
  }
  .talcha-po-ring-ripple,
  .talcha-po-ring-ripple-delay,
  .talcha-po-shimmer,
  .talcha-po-particle {
    display: none !important;
  }
  .talcha-po-spinner {
    animation-duration: 1800ms !important;
  }
}
`;

interface BurstParticle {
  tx: number;
  ty: number;
  rot: number;
  delay: number;
  dur: number;
  w: number;
  h: number;
  color: string;
  shape: 'petal' | 'diamond' | 'dot';
}

const APPROVAL_BURST_PARTICLES: BurstParticle[] = [
  { tx: -92, ty: -46, rot: -115, delay: 90, dur: 1120, w: 7, h: 4, color: '#C68A36', shape: 'petal' },
  { tx: -68, ty: -74, rot: 145, delay: 60, dur: 1080, w: 6, h: 6, color: '#2E6B34', shape: 'diamond' },
  { tx: -34, ty: -88, rot: -65, delay: 110, dur: 1200, w: 5, h: 5, color: '#DFB664', shape: 'dot' },
  { tx: 0, ty: -96, rot: 90, delay: 40, dur: 1160, w: 8, h: 4, color: '#2E6B34', shape: 'petal' },
  { tx: 36, ty: -86, rot: 125, delay: 100, dur: 1140, w: 6, h: 6, color: '#C68A36', shape: 'diamond' },
  { tx: 70, ty: -72, rot: -140, delay: 70, dur: 1060, w: 5, h: 5, color: '#8B2635', shape: 'dot' },
  { tx: 96, ty: -40, rot: 160, delay: 120, dur: 1220, w: 7, h: 4, color: '#DFB664', shape: 'petal' },
  { tx: 104, ty: 2, rot: -85, delay: 80, dur: 1080, w: 5, h: 5, color: '#2E6B34', shape: 'dot' },
  { tx: 88, ty: 44, rot: 110, delay: 130, dur: 1150, w: 7, h: 4, color: '#C68A36', shape: 'petal' },
  { tx: 54, ty: 72, rot: -125, delay: 95, dur: 1100, w: 6, h: 6, color: '#7FE08A', shape: 'diamond' },
  { tx: 12, ty: 82, rot: 75, delay: 140, dur: 1050, w: 4, h: 4, color: '#DFB664', shape: 'dot' },
  { tx: -32, ty: 78, rot: -95, delay: 105, dur: 1120, w: 7, h: 4, color: '#2E6B34', shape: 'petal' },
  { tx: -68, ty: 60, rot: 135, delay: 75, dur: 1180, w: 6, h: 6, color: '#8B2635', shape: 'diamond' },
  { tx: -98, ty: 22, rot: -165, delay: 125, dur: 1090, w: 5, h: 5, color: '#C68A36', shape: 'dot' },
  { tx: -108, ty: -10, rot: 55, delay: 65, dur: 1240, w: 7, h: 4, color: '#7FE08A', shape: 'petal' },
  { tx: 46, ty: -46, rot: -45, delay: 150, dur: 940, w: 4, h: 4, color: '#DFB664', shape: 'diamond' },
  { tx: -48, ty: -38, rot: 65, delay: 145, dur: 960, w: 4, h: 4, color: '#8B2635', shape: 'dot' },
  { tx: 58, ty: 28, rot: 85, delay: 160, dur: 980, w: 4, h: 4, color: '#C68A36', shape: 'dot' },
];

function ensureCelebrationStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(CELEBRATION_STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = CELEBRATION_STYLE_ID;
  st.textContent = CELEBRATION_CSS;
  document.head.appendChild(st);
}

function triggerSubtleSuccessHaptic() {
  try {
    const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
    if (bridge?.haptics?.success) {
      bridge.haptics.success();
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([16, 36, 24]);
    }
  } catch {
    // Ignore unsupported haptic APIs
  }
}

export default function SharedPropostaViewer({ shareId, onClose }: SharedPropostaViewerProps) {
  const [loading, setLoading] = useState(true);
  const [proposta, setProposta] = useState<SharedPropostaSnapshot | null>(null);
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Buyer PO decision form state
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Gerente de Compras');
  const [po, setPo] = useState('');
  const [nota, setNota] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<'aprovada' | 'ajustes_solicitados' | 'recusada' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [justSubmitted, setJustSubmitted] = useState<'aprovada' | 'ajustes_solicitados' | 'recusada' | null>(null);
  const [showBurst, setShowBurst] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const decisionBannerRef = useRef<HTMLElement | null>(null);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    ensureCelebrationStyles();
    return () => {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    };
  }, []);

  const commercialContact = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__?.storage?.commercialContact || {
    cleanPhone: '5511925963961',
    phone: '(11) 92596-3961',
    email: 'comercial4@talcha.com.br',
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSharedPropostaById(shareId)
      .then((res) => {
        if (!active) return;
        setProposta(res);
        if (res) {
          if (res.aprovadoPorNome) setNome(res.aprovadoPorNome);
          if (res.aprovadoPorCargo) setCargo(res.aprovadoPorCargo);
          if (res.numeroPedidoCompra) setPo(res.numeroPedidoCompra);
          if (res.decisaoNota) setNota(res.decisaoNota);
          if (res.ativo) {
            recordSharedPropostaView(shareId, res.visualizacoesCount).catch(() => {});
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareId]);

  const shareUrl = useMemo(() => buildPropostaShareUrl(shareId), [shareId]);

  const handleCopy = async () => {
    const ok = await copyPropostaShareUrl(shareUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const canDecide = Boolean(
    proposta &&
      proposta.ativo &&
      (proposta.status === 'pendente' ||
        proposta.status === 'em_analise' ||
        proposta.status === 'ajustes_solicitados')
  );

  const handleBuyerDecision = async (nextStatus: 'aprovada' | 'ajustes_solicitados' | 'recusada') => {
    if (!proposta) return;
    setFeedback(null);
    setSubmitting(true);
    setSubmittingAction(nextStatus);
    try {
      const res = await submitBuyerDecisionToSharedProposta(shareId, {
        status: nextStatus,
        aprovadoPorNome: nome,
        aprovadoPorCargo: cargo,
        numeroPedidoCompra: po,
        decisaoNota: nota,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Erro ao registrar decisão.' });
        return;
      }

      if (nextStatus === 'aprovada' || nextStatus === 'ajustes_solicitados') {
        dispatchSharedProposalWebhook(shareId).catch(() => {});
      }

      setProposta((prev) =>
        prev
          ? {
              ...prev,
              status: nextStatus,
              aprovadoPorNome: nome.trim(),
              aprovadoPorCargo: cargo.trim() || undefined,
              numeroPedidoCompra: po.trim() || undefined,
              decisaoNota: nota.trim() || undefined,
              decisaoEm: res.decisaoEm || new Date().toISOString(),
            }
          : prev
      );

      setJustSubmitted(nextStatus);
      if (nextStatus === 'aprovada') {
        setBurstKey((k) => k + 1);
        setShowBurst(true);
        triggerSubtleSuccessHaptic();
        if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
        burstTimerRef.current = setTimeout(() => {
          setShowBurst(false);
        }, 2300);
      } else {
        setShowBurst(false);
      }

      const messages: Record<typeof nextStatus, string> = {
        aprovada: `Proposta ${proposta.codigo} aprovada com sucesso! A equipe comercial Talchá já pode iniciar o faturamento.`,
        ajustes_solicitados: `Solicitação de ajustes registrada em ${proposta.codigo}. Nossa equipe revisará os pontos indicados.`,
        recusada: `Sua resposta para ${proposta.codigo} foi registrada.`,
      };
      setFeedback({ type: 'success', text: messages[nextStatus] });

      setTimeout(() => {
        try {
          decisionBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {
          // Ignore scroll errors in legacy browsers
        }
      }, 90);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Erro de conexão ao enviar sua decisão. Tente novamente em instantes.',
      });
    } finally {
      setSubmitting(false);
      setSubmittingAction(null);
    }
  };

  const handleExportPdf = async () => {
    if (!proposta) return;
    setExportingPdf(true);
    try {
      const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || {};
      const loadPdf = (globalThis as any).__TALCHA_LOAD_FINANCIAL_PDF__;
      const loadJsPdf = (globalThis as any).__TALCHA_LOAD_JSPDF__;
      const loadLogos = (globalThis as any).__TALCHA_LOAD_LOGO_DATA_URLS__;
      const [finMod, jsPdfCtor, loadedLogos] = await Promise.all([
        (globalThis as any).__TALCHA_FINANCIAL_CARTA_PDF__ ||
          (typeof loadPdf === 'function' ? loadPdf() : null),
        (globalThis as any).__TALCHA_JSPDF__ ||
          (typeof loadJsPdf === 'function' ? loadJsPdf() : null),
        typeof loadLogos === 'function' ? loadLogos().catch(() => null) : null,
      ]);
      if (finMod && typeof finMod.exportFinancialSummaryAndCartaPdf === 'function') {
        const monthlyCups = proposta.xicarasDia * DAYS_PER_MONTH;
        const monthlyRevenue = monthlyCups * proposta.precoVendaXicara;
        const monthlyCost = monthlyCups * COST_PER_CUP_BASE;
        const monthlyProfit = Math.max(0, monthlyRevenue - monthlyCost);
        const catalog: any[] = bridge.catalog?.products || [];
        const matchedTeas = proposta.blends.map((bName) => {
          const hit = catalog.find(
            (p) =>
              String(p?.name || '').toLowerCase() === bName.toLowerCase() ||
              String(p?.id || '').toLowerCase() === bName.toLowerCase()
          );
          if (hit) return { blend: hit, customPrice: proposta.precoVendaXicara };
          return {
            name: bName,
            category: 'Chá Especial Talchá',
            caffeine: 'Natural',
            customPrice: proposta.precoVendaXicara,
            ritual: '90-95°C · 3-4 min · Vapt Vupt',
          };
        });
        await finMod.exportFinancialSummaryAndCartaPdf({
          establishmentName: proposta.estabelecimento,
          businessType: proposta.segmento,
          serviceFormat: proposta.formatoServico || 'Serviço de Salão',
          menuTitle: proposta.titulo,
          menuSubtitle: `Proposta Comercial ${proposta.codigo} · ${getStatusMeta(proposta.status).label}`,
          sommelierIntro:
            proposta.observacoesComerciais ||
            `Condição comercial: ${proposta.condicaoPagamento || '28 dias faturado'}. Validade até ${formatDateBr(proposta.validadeAte)}.`,
          showPrices: true,
          salePrice: proposta.precoVendaXicara,
          costPerCup: COST_PER_CUP_BASE,
          cupsPerDay: proposta.xicarasDia,
          daysPerMonth: DAYS_PER_MONTH,
          monthlyCups,
          monthlyRevenue,
          monthlyCost,
          monthlyProfit,
          annualProfit: monthlyProfit * 12,
          teas: matchedTeas,
          language: 'pt',
          talchaLogoBlackDataUrl: loadedLogos?.logoBlack || bridge.branding?.logoBlack || null,
          talchaLogoWhiteDataUrl: loadedLogos?.logoWhite || bridge.branding?.logoWhite || null,
          commercialPhone: commercialContact.phone,
          commercialEmail: commercialContact.email,
          jsPDFCtor: jsPdfCtor || (globalThis as any).__TALCHA_JSPDF__,
          localizeBlend: bridge.catalog?.localizeProduct,
          localizeCategory: bridge.catalog?.localizeCategory,
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível gerar o PDF agora. Tente novamente.' });
    } finally {
      setExportingPdf(false);
    }
  };

  const renderTimeline = (status: SharedPropostaStatus) => {
    const steps = [
      { key: 'criada', label: 'Enviada', done: true, active: status === 'pendente', isDeclined: false },
      {
        key: 'analise',
        label: 'Análise B2B',
        done: status === 'em_analise' || status === 'ajustes_solicitados' || status === 'aprovada' || status === 'recusada',
        active: status === 'em_analise',
        isDeclined: false,
      },
      {
        key: 'ajustes',
        label: 'Decisão',
        done: status === 'aprovada' || status === 'recusada',
        active: status === 'ajustes_solicitados',
        isDeclined: false,
      },
      {
        key: 'final',
        label: status === 'recusada' ? 'Recusada' : 'Aprovada',
        done: status === 'aprovada' || status === 'recusada',
        active: status === 'aprovada' || status === 'recusada',
        isDeclined: status === 'recusada',
      },
    ];
    return (
      <div className="grid grid-cols-4 gap-2 pt-1">
        {steps.map((s, idx) => {
          const animateFinal = Boolean(justSubmitted && idx === steps.length - 1);
          const animateLine = Boolean(justSubmitted && s.done && !s.active);
          return (
            <div key={s.key} className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={`relative w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 transition-colors duration-300 ${
                    s.isDeclined
                      ? 'bg-[#8B2635] text-white'
                      : s.done && !s.active
                        ? 'bg-[#2E6B34] text-white'
                        : s.active
                          ? status === 'aprovada'
                            ? 'bg-[#2E6B34] text-white ring-2 ring-[#C68A36]/40'
                            : 'bg-[#C68A36] text-white ring-2 ring-[#C68A36]/25'
                          : 'bg-[#E8E1D5] dark:bg-[#2F2A24] text-[#7A7267]'
                  } ${animateFinal ? 'talcha-po-seal-pop' : ''}`}
                >
                  {animateFinal && status === 'aprovada' && showBurst && (
                    <span
                      aria-hidden="true"
                      className="talcha-po-ring-ripple absolute inset-0 rounded-full border-2 border-[#C68A36] pointer-events-none"
                    />
                  )}
                  {s.isDeclined ? '!' : s.done ? '✓' : idx + 1}
                </span>
                {idx < steps.length - 1 && (
                  <div className="relative h-[2px] flex-1 rounded-full bg-[#E5DACB] dark:bg-[#332D26] overflow-hidden">
                    {s.done && !s.active && (
                      <div
                        className={`h-full w-full bg-[#2E6B34] rounded-full ${
                          animateLine ? 'talcha-po-timeline-line-fill' : ''
                        }`}
                      />
                    )}
                  </div>
                )}
              </div>
              <span
                className={`block text-[11px] font-semibold leading-tight transition-colors duration-300 ${
                  s.active || s.done
                    ? 'text-[#1E1B18] dark:text-[#FAF8F5]'
                    : 'text-[#8A8275] dark:text-[#8E8578]'
                }`}
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const statusMeta = proposta ? getStatusMeta(proposta.status) : null;
  const waText = proposta
    ? encodeURIComponent(
        `Olá Talchá! Referente à proposta *${proposta.codigo}* (${proposta.estabelecimento}) — Status: *${statusMeta?.label}*${
          proposta.numeroPedidoCompra ? ` · PO: ${proposta.numeroPedidoCompra}` : ''
        }${proposta.aprovadoPorNome ? ` · Responsável: ${proposta.aprovadoPorNome}` : ''}.`
      )
    : '';

  return (
    <div
      id="talcha-shared-proposta-scope"
      className="min-h-screen bg-[#FAF7F2] dark:bg-[#12100E] text-[#1E1B18] dark:text-[#FAF7F2] font-sans antialiased"
    >
      {/* Top Action Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 dark:bg-[#12100E]/95 backdrop-blur-md border-b border-[#E5DACB] dark:border-[#2E2620] print:hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/logo_talcha_preto.png"
              alt="Talchá"
              className="h-7 w-auto object-contain dark:brightness-0 dark:invert shrink-0"
            />
            <span className="hidden sm:inline-block h-5 w-px bg-[#C68A36]" aria-hidden="true" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8B2635] dark:text-[#F3D78E] block truncate">
                Aprovação de Proposta B2B
              </span>
              <span className="text-xs text-[#6E6659] dark:text-[#A89E90] truncate block">
                Link exclusivo do cliente · Somente leitura
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="shared-proposta-copy-btn"
              onClick={handleCopy}
              className="min-h-[40px] px-3 py-2 rounded-lg border border-[#C68A36] bg-white dark:bg-[#1D1916] hover:bg-[#FAF5EE] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>{copied ? 'Link Copiado!' : 'Copiar Link'}</span>
            </button>
            <button
              type="button"
              id="shared-proposta-close-btn"
              onClick={onClose}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
            >
              Abrir Talchápidia
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {loading ? (
          <div className="bg-white dark:bg-[#191613] rounded-2xl border border-[#E5DACB] dark:border-[#322921] p-8 space-y-6 animate-pulse">
            <div className="h-4 w-44 bg-[#EFE9DF] dark:bg-[#2A231D] rounded" />
            <div className="h-9 w-2/3 bg-[#EFE9DF] dark:bg-[#2A231D] rounded" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div className="h-20 bg-[#FAF7F2] dark:bg-[#221C17] rounded-xl" />
              <div className="h-20 bg-[#FAF7F2] dark:bg-[#221C17] rounded-xl" />
              <div className="h-20 bg-[#FAF7F2] dark:bg-[#221C17] rounded-xl" />
              <div className="h-20 bg-[#FAF7F2] dark:bg-[#221C17] rounded-xl" />
            </div>
          </div>
        ) : !proposta ? (
          <div className="bg-white dark:bg-[#191613] rounded-2xl border border-[#DFD2BF] dark:border-[#352C23] p-8 sm:p-12 text-center space-y-4 shadow-xs">
            <h1 className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
              Proposta não encontrada ou indisponível
            </h1>
            <p className="text-sm text-[#6E6659] dark:text-[#A89E90] max-w-md mx-auto leading-relaxed">
              O link informado pode estar incompleto ou ter sido removido pelo consultor comercial. Solicite um novo link de aprovação ou entre em contato via WhatsApp B2B.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold cursor-pointer"
              >
                Voltar à Plataforma B2B
              </button>
            </div>
          </div>
        ) : (
          <article className="space-y-6">
            {/* Feedback Banner */}
            {feedback && feedback.type === 'error' && (
              <div
                role="alert"
                className="talcha-po-error-shake p-4 rounded-xl border text-xs sm:text-sm font-semibold bg-[#F8EAEB] border-[#E4BCC2] text-[#7D2230] dark:bg-[#2F1A1D] dark:border-[#572B32] dark:text-[#EE94A0]"
              >
                {feedback.text}
              </div>
            )}
            {feedback && feedback.type === 'success' && !justSubmitted && (
              <div
                role="status"
                aria-live="polite"
                className="talcha-po-card-enter p-4 rounded-xl border text-xs sm:text-sm font-semibold bg-[#EAF3EA] border-[#BCD4BF] text-[#235428] dark:bg-[#1A2D1C] dark:border-[#2C492E] dark:text-[#7FE08A]"
              >
                {feedback.text}
              </div>
            )}

            {/* Header Card */}
            <section className="bg-white dark:bg-[#191613] rounded-2xl border border-[#DFD2BF] dark:border-[#352C23] border-t-4 border-t-[#8B2635] p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-[#FAF5EB] dark:bg-[#251E16] border border-[#C68A36]/50 text-[#8B2635] dark:text-[#F3D78E]">
                    {proposta.codigo}
                  </span>
                  {statusMeta && (
                    <span
                      key={justSubmitted ? `status-${proposta.status}-${burstKey}` : `status-${proposta.status}`}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 transition-colors duration-300 ${statusMeta.cls} ${
                        justSubmitted ? 'talcha-po-status-pop' : ''
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                      {statusMeta.label}
                    </span>
                  )}
                  {!proposta.ativo && (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F8EAEB] text-[#7D2230] border border-[#E4BCC2]">
                      Link Encerrado
                    </span>
                  )}
                </div>

                {proposta.validadeAte && (
                  <span className="text-xs font-medium text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                    Validade até <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">{formatDateBr(proposta.validadeAte)}</strong>
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#C68A36]">
                  {proposta.estabelecimento} · {proposta.segmento}
                </p>
                <h1 className="font-serif-editorial text-2xl sm:text-4xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight">
                  {proposta.titulo}
                </h1>
                {proposta.formatoServico && (
                  <p className="text-xs sm:text-sm text-[#5C564D] dark:text-[#B8AFA2]">
                    Formato de serviço: {proposta.formatoServico}
                  </p>
                )}
              </div>

              {renderTimeline(proposta.status)}

              {/* Financial & Commercial Snapshot */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums pt-2">
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                  <span className="text-[#706B63] dark:text-[#A8A095] block">Receita Estimada / mês</span>
                  <strong className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
                    {formatBrl(proposta.valorMensalEstimado)}
                  </strong>
                  <span className="text-[11px] font-semibold text-[#2E6B34] dark:text-[#7FE08A]">
                    {proposta.margemBrutaPct.toFixed(1)}% margem bruta
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                  <span className="text-[#706B63] dark:text-[#A8A095] block">Volume &amp; Ticket</span>
                  <strong className="text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-1 block">
                    {proposta.xicarasDia} xíc./dia
                  </strong>
                  <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    Preço sug.: {formatBrl(proposta.precoVendaXicara)}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                  <span className="text-[#706B63] dark:text-[#A8A095] block">Pedido Inicial</span>
                  <strong className="text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-1 block">
                    {proposta.investimentoInicial ? formatBrl(proposta.investimentoInicial) : 'Sob consulta'}
                  </strong>
                  <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    Entrega: {proposta.prazoEntregaDias || 5} dias úteis
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
                  <span className="text-[#706B63] dark:text-[#A8A095] block">Pagamento</span>
                  <strong className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-1 block">
                    {proposta.condicaoPagamento || '28 dias (faturado B2B)'}
                  </strong>
                  <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {proposta.itensCount} blends selecionados
                  </span>
                </div>
              </div>
            </section>

            {/* Included Blends & Scope */}
            <section className="bg-white dark:bg-[#191613] rounded-2xl border border-[#E5DACB] dark:border-[#322921] p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                  Escopo &amp; Blends Incluídos
                </h2>
                <span className="text-xs font-semibold text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                  {proposta.blends.length} {proposta.blends.length === 1 ? 'item' : 'itens'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {proposta.blends.map((bName, i) => (
                  <div
                    key={`${i}-${bName}`}
                    className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23] flex items-center gap-2.5"
                  >
                    <span className="w-6 h-6 rounded-md bg-[#8B2635] text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                      {bName}
                    </span>
                  </div>
                ))}
              </div>

              {proposta.observacoesComerciais && (
                <div className="p-4 rounded-xl bg-[#FAF5EB] dark:bg-[#241D15] border border-[#D8C5A3] dark:border-[#4A3B28] text-xs sm:text-sm text-[#4E463B] dark:text-[#D4CCC0] leading-relaxed">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block mb-1">
                    Observações Comerciais
                  </span>
                  {proposta.observacoesComerciais}
                </div>
              )}
            </section>

            {/* Recorded Decision Banner (with celebratory seal & micro-animations on live submit) */}
            {(proposta.aprovadoPorNome || proposta.decisaoNota) && (() => {
              const isApproved = proposta.status === 'aprovada';
              const isDeclined = proposta.status === 'recusada';
              const isFresh = Boolean(justSubmitted && justSubmitted === proposta.status);
              const isFreshApproval = isApproved && isFresh;
              return (
                <section
                  ref={decisionBannerRef}
                  role="status"
                  aria-live="polite"
                  className={`relative overflow-hidden p-6 sm:p-8 rounded-2xl border text-xs sm:text-sm ${
                    isApproved
                      ? 'bg-[#EAF3EA] border-[#9EC3A2] text-[#1E4722] dark:bg-[#162718] dark:border-[#325B36] dark:text-[#B9F0C0]'
                      : isDeclined
                        ? 'bg-[#F8EAEB] border-[#E4BCC2] text-[#7D2230] dark:bg-[#2F1A1D] dark:border-[#572B32] dark:text-[#EE94A0]'
                        : 'bg-[#FAF5E6] border-[#DFC484] text-[#6D470F] dark:bg-[#2B2314] dark:border-[#5E481F] dark:text-[#F4D38B]'
                  } ${isFresh ? 'talcha-po-card-enter shadow-sm' : ''}`}
                >
                  {/* One-shot diagonal gold/ivory sheen sweep on fresh approval */}
                  {isFreshApproval && (
                    <span
                      key={`shimmer-${burstKey}`}
                      aria-hidden="true"
                      className="talcha-po-shimmer absolute inset-y-0 left-0 w-1/2 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,248,225,0.52) 50%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                  )}

                  <div className="relative flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5">
                    {/* Botanical Seal Icon with optional ripple + particle burst */}
                    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                      {isFreshApproval && showBurst && (
                        <>
                          <span
                            key={`r1-${burstKey}`}
                            aria-hidden="true"
                            className="talcha-po-ring-ripple absolute inset-0 rounded-full border-2 border-[#C68A36] pointer-events-none"
                          />
                          <span
                            key={`r2-${burstKey}`}
                            aria-hidden="true"
                            className="talcha-po-ring-ripple-delay absolute inset-0 rounded-full border border-[#2E6B34]/70 pointer-events-none"
                          />
                          <div
                            key={`burst-${burstKey}`}
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none overflow-visible"
                          >
                            {APPROVAL_BURST_PARTICLES.map((p, idx) => (
                              <span
                                key={idx}
                                className="talcha-po-particle"
                                style={{
                                  width: `${p.w}px`,
                                  height: `${p.h}px`,
                                  backgroundColor: p.color,
                                  borderRadius:
                                    p.shape === 'dot' ? '9999px' : p.shape === 'petal' ? '9999px 2px 9999px 2px' : '1px',
                                  ['--tx' as any]: `${p.tx}px`,
                                  ['--ty' as any]: `${p.ty}px`,
                                  ['--rot' as any]: `${p.rot}deg`,
                                  ['--delay' as any]: `${p.delay}ms`,
                                  ['--dur' as any]: `${p.dur}ms`,
                                }}
                              />
                            ))}
                          </div>
                        </>
                      )}

                      <div
                        key={isFresh ? `seal-${proposta.status}-${burstKey}` : `seal-${proposta.status}`}
                        className={`relative w-14 h-14 rounded-full flex items-center justify-center ring-2 shadow-sm ${
                          isApproved
                            ? 'bg-[#2E6B34] text-white ring-[#C68A36]/55'
                            : isDeclined
                              ? 'bg-[#8B2635] text-white ring-[#8B2635]/30'
                              : 'bg-[#C68A36] text-white ring-[#C68A36]/35'
                        } ${isFresh ? 'talcha-po-seal-pop' : ''}`}
                      >
                        {isApproved ? (
                          <svg
                            viewBox="0 0 28 28"
                            className="w-7 h-7"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M6.5 14.8l5 5 10-10.5"
                              stroke="currentColor"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className={isFreshApproval ? 'talcha-po-check-path' : ''}
                            />
                          </svg>
                        ) : isDeclined ? (
                          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                            <path
                              d="M7 7l10 10M17 7L7 17"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                            <path
                              d="M4 20h4l10.2-10.2a1.8 1.8 0 00-2.55-2.55L5.45 17.45 4 20z"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </div>
                    </div>

                    {/* Confirmation Copy & Details */}
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="font-serif-editorial text-lg sm:text-xl font-bold leading-tight">
                          {isApproved
                            ? isFreshApproval
                              ? 'Proposta Aprovada — Pedido Formalizado!'
                              : 'Decisão Registrada: Proposta Aprovada'
                            : isDeclined
                              ? 'Decisão Registrada: Proposta Recusada'
                              : 'Solicitação de Ajuste Registrada'}
                        </h3>
                        {proposta.decisaoEm && (
                          <span className="text-xs font-medium opacity-80 tabular-nums">
                            · {formatDateBr(proposta.decisaoEm)}
                          </span>
                        )}
                      </div>

                      {isFresh && feedback?.type === 'success' && (
                        <p className="text-xs sm:text-sm leading-relaxed opacity-95">
                          {feedback.text}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm pt-0.5">
                        {proposta.aprovadoPorNome && (
                          <span>
                            Responsável: <strong>{proposta.aprovadoPorNome}</strong>
                            {proposta.aprovadoPorCargo ? ` (${proposta.aprovadoPorCargo})` : ''}
                          </span>
                        )}
                        {proposta.numeroPedidoCompra && (
                          <span
                            key={isFresh ? `po-${burstKey}` : 'po-static'}
                            className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-md border tabular-nums ${
                              isApproved
                                ? 'bg-white/80 dark:bg-[#102012] border-[#C68A36]/70 text-[#235428] dark:text-[#F3D78E]'
                                : 'bg-white/70 dark:bg-[#1E1914] border-current/25'
                            } ${isFresh ? 'talcha-po-stamp' : ''}`}
                          >
                            PO: {proposta.numeroPedidoCompra}
                          </span>
                        )}
                      </div>

                      {proposta.decisaoNota && (
                        <p className="italic opacity-90 pt-0.5 leading-relaxed">“{proposta.decisaoNota}”</p>
                      )}
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Interactive Buyer PO Approval Form */}
            {canDecide && (
              <section className="bg-white dark:bg-[#191613] rounded-2xl border-2 border-[#C68A36]/70 p-6 sm:p-8 shadow-sm space-y-5">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#F3D78E]">
                    Formalização de Compra
                  </span>
                  <h2 className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                    Aprovar Proposta ou Solicitar Ajustes
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5C564D] dark:text-[#B8AFA2]">
                    Preencha os dados do responsável e, se desejar, informe o número interno do pedido de compra (PO).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
                  <label className="space-y-1">
                    <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                      Nome completo *
                    </span>
                    <input
                      type="text"
                      maxLength={120}
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Ex.: Mariana Silva"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                      Cargo
                    </span>
                    <select
                      value={cargo}
                      onChange={(e) => setCargo(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E]"
                    >
                      <option value="Proprietário(a)">Proprietário(a)</option>
                      <option value="Gerente de Compras">Gerente de Compras</option>
                      <option value="Diretor(a) de Operações">Diretor(a) de Operações</option>
                      <option value="Chef / Sommelier">Chef / Sommelier</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                      Nº Pedido de Compra (PO)
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={po}
                      onChange={(e) => setPo(e.target.value)}
                      placeholder="Ex.: PO-2026-0419"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E]"
                    />
                  </label>
                </div>

                <label className="space-y-1 block text-xs sm:text-sm">
                  <span className="font-semibold text-[#4E463B] dark:text-[#D1C8BB]">
                    Observações (opcional para aprovar, obrigatória para ajustes ou recusa)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    placeholder="Ex.: Entrega preferencial às terças-feiras pela manhã..."
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#12100E]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
                  <button
                    id="shared-proposta-approve-btn"
                    type="button"
                    disabled={submitting}
                    onClick={() => handleBuyerDecision('aprovada')}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2E6B34] hover:bg-[#245629] hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-70 disabled:hover:translate-y-0 text-white text-xs sm:text-sm font-bold cursor-pointer transition-all duration-150 inline-flex items-center justify-center gap-2 shadow-xs"
                  >
                    {submittingAction === 'aprovada' ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="talcha-po-spinner w-4 h-4 rounded-full border-2 border-white/35 border-t-white"
                        />
                        <span>Confirmando aprovação...</span>
                      </>
                    ) : (
                      <span>✓ Aprovar Proposta</span>
                    )}
                  </button>
                  <button
                    id="shared-proposta-adjust-btn"
                    type="button"
                    disabled={submitting}
                    onClick={() => handleBuyerDecision('ajustes_solicitados')}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FAF5E6] hover:bg-[#F3E8C8] active:scale-[0.98] disabled:opacity-70 border border-[#DFC484] text-[#7A5114] text-xs sm:text-sm font-semibold cursor-pointer transition-all duration-150 inline-flex items-center justify-center gap-2"
                  >
                    {submittingAction === 'ajustes_solicitados' ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="talcha-po-spinner w-3.5 h-3.5 rounded-full border-2 border-[#7A5114]/30 border-t-[#7A5114]"
                        />
                        <span>Enviando ajustes...</span>
                      </>
                    ) : (
                      <span>Solicitar Ajustes</span>
                    )}
                  </button>
                  <button
                    id="shared-proposta-decline-btn"
                    type="button"
                    disabled={submitting}
                    onClick={() => handleBuyerDecision('recusada')}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#12100E] hover:bg-[#F8EAEB] active:scale-[0.98] disabled:opacity-70 border border-[#E4BCC2] text-[#7D2230] dark:text-[#EE94A0] text-xs sm:text-sm font-semibold cursor-pointer transition-all duration-150 inline-flex items-center justify-center gap-2"
                  >
                    {submittingAction === 'recusada' ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="talcha-po-spinner w-3.5 h-3.5 rounded-full border-2 border-[#7D2230]/30 border-t-[#7D2230]"
                        />
                        <span>Registrando...</span>
                      </>
                    ) : (
                      <span>Recusar</span>
                    )}
                  </button>
                </div>
              </section>
            )}

            {/* Utility Action Row */}
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E5DACB] dark:border-[#2E2620] print:hidden">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleExportPdf}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#191612] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                >
                  {exportingPdf ? 'Gerando PDF...' : 'Baixar Dossiê PDF'}
                </button>
                <a
                  href={`https://wa.me/${commercialContact.cleanPhone}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3EA] dark:bg-[#1A2D1C] border border-[#BCD4BF] dark:border-[#2C492E] text-[#235428] dark:text-[#7FE08A] text-xs font-semibold inline-flex items-center justify-center"
                >
                  Falar no WhatsApp B2B
                </a>
              </div>

              <span className="text-[11px] font-mono text-[#8A8275]">
                Ref.: {proposta.codigo} · Talchá B2B
              </span>
            </section>
          </article>
        )}
      </main>
    </div>
  );
}
