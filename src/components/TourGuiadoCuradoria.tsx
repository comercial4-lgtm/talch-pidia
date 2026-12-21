import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';

export type TourLanguage = 'pt' | 'en' | 'es';
export type TourMode = 'bundle' | 'app';

export interface TourStep {
  id: string;
  shortLabel: { pt: string; en: string; es: string };
  category: { pt: string; en: string; es: string };
  title: { pt: string; en: string; es: string };
  description: { pt: string; en: string; es: string };
  tip: { pt: string; en: string; es: string };
  selectors: string[];
  actionLabel?: { pt: string; en: string; es: string };
  actionTarget?: string;
  actionKind?: 'navigate' | 'lead';
}

export interface TourGuiadoCuradoriaProps {
  language?: TourLanguage;
  mode?: TourMode;
  onNavigate?: (destination: string) => void;
  onOpenLeadModal?: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface PopoverGeometry {
  top: number;
  left: number;
  width: number;
  placement: 'bottom' | 'top' | 'floating';
  arrowLeft: number;
}

const STORAGE_KEY = 'talcha_curadoria_tour_v1';

const BUNDLE_STEPS: TourStep[] = [
  {
    id: 'descoberta',
    shortLabel: { pt: 'Descoberta', en: 'Discovery', es: 'Descubrimiento' },
    category: { pt: 'Curadoria Sensorial', en: 'Sensory Curation', es: 'Curaduría Sensorial' },
    title: {
      pt: 'Encontre o blend ideal por prato ou ocasião',
      en: 'Find the ideal blend by dish or occasion',
      es: 'Encuentra el blend ideal por plato u ocasión',
    },
    description: {
      pt: 'Digite qualquer prato do seu cardápio (como salmão, sobremesas cítricas ou brunch) para receber indicações precisas de harmonização e rendimento B2B.',
      en: 'Enter any dish from your menu to receive tailored tea pairing recommendations and B2B yield specs.',
      es: 'Ingresa cualquier plato de tu carta para obtener recomendaciones exactas de maridaje y rendimiento B2B.',
    },
    tip: {
      pt: 'Use também o seletor rápido do Hero ou aperte Cmd/Ctrl + K para buscar por notas sensoriais.',
      en: 'You can also press Cmd/Ctrl + K at any time to search blends by flavor note.',
      es: 'También puedes usar Cmd/Ctrl + K para buscar blends por notas aromáticas.',
    },
    selectors: ['#descoberta-sensorial', '#home-dish-input'],
  },
  {
    id: 'harmonizacao',
    shortLabel: { pt: 'Harmonização', en: 'Pairings', es: 'Maridaje' },
    category: { pt: 'Mapa Gastronômico', en: 'Culinary Mapping', es: 'Mapa Gastronómico' },
    title: {
      pt: 'Filtre por momentos de serviço do salão',
      en: 'Filter across dining & hospitality moments',
      es: 'Filtra por momentos de servicio del salón',
    },
    description: {
      pt: 'Alterne entre brunch, sobremesas, queijos, carnes e frutos do mar para visualizar blends recomendados, perfil de cafeína e ritual de serviço.',
      en: 'Switch between brunch, desserts, cheese boards, meats, and seafood to inspect caffeine profiles and service rituals.',
      es: 'Alterna entre brunch, postres, quesos y carnes para ver cafeína y ritual de servicio.',
    },
    tip: {
      pt: 'Ideal para treinar brigadas de salão e baristas com temperatura e tempo de infusão exatos.',
      en: 'Designed for training waitstaff and baristas with exact water temperature and steep times.',
      es: 'Ideal para capacitar al equipo de salón con temperatura y tiempo exacto.',
    },
    selectors: ['#harmonizacao', '#sobremesas', '#btn-encontrar-meu-cha'],
  },
  {
    id: 'carta',
    shortLabel: { pt: 'Carta B2B', en: 'B2B Menu', es: 'Carta B2B' },
    category: { pt: 'Suíte Operacional B2B', en: 'B2B Operational Suite', es: 'Suite Operativa B2B' },
    title: {
      pt: 'Monte a Carta de Chás personalizada em PDF',
      en: 'Build a co-branded B2B Tea Menu PDF',
      es: 'Crea una Carta de Tés co-branded en PDF',
    },
    description: {
      pt: 'Na Suíte Operacional e na aba Carta B2B, você seleciona os blends do salão, insere a logo do estabelecimento, configura marca d’água e gera proposta completa.',
      en: 'Build a tailored tea list, upload your venue logo, tune watermark opacity, and download a complete proposal dossier.',
      es: 'Selecciona blends, sube el logotipo de tu local, ajusta la marca de agua y descarga la propuesta completa.',
    },
    tip: {
      pt: 'Todas as cartas criadas ficam salvas no Dashboard para edição posterior e aprovação comercial.',
      en: 'Every generated menu is saved in your Establishment Dashboard for future edits and proposal tracking.',
      es: 'Todas las cartas quedan guardadas en el Dashboard para edición y seguimiento.',
    },
    selectors: ['#curadoria-suite-b2b', '#nav-carta'],
    actionLabel: { pt: 'Abrir Montador de Carta', en: 'Open Menu Builder', es: 'Abrir Constructor de Carta' },
    actionTarget: 'carta',
    actionKind: 'navigate',
  },
  {
    id: 'consultoria',
    shortLabel: { pt: 'Consultoria', en: 'Consulting', es: 'Consultoría' },
    category: { pt: 'Rentabilidade & FAQ', en: 'Profitability & FAQ', es: 'Rentabilidad y FAQ' },
    title: {
      pt: 'Compare custos e consulte o FAQ estratégico B2B',
      en: 'Compare margins & browse B2B Tea Consulting',
      es: 'Compara márgenes y consulta el FAQ B2B',
    },
    description: {
      pt: 'Compare lado a lado o custo por xícara de sachês convencionais versus folhas soltas Talchá e tire dúvidas comerciais sobre logística e treinamento.',
      en: 'Compare cup economics of conventional tea bags vs. Talchá whole leaves and get instant answers on B2B logistics.',
      es: 'Compara el costo por taza frente a saquitos tradicionales y resuelve dudas comerciales y logísticas.',
    },
    tip: {
      pt: 'A conversão para folhas inteiras eleva o ticket médio mantendo margem superior a 750%.',
      en: 'Switching to whole leaves lifts average check while sustaining 750%+ gross margin.',
      es: 'El formato a granel eleva el ticket promedio con más del 750% de margen bruto.',
    },
    selectors: ['#nav-consultoria', '#nav-mega-trigger', '#talcha-interactive-header-scope'],
    actionLabel: { pt: 'Ir para Consultoria', en: 'Go to Consulting', es: 'Ir a Consultoría' },
    actionTarget: 'consultoria',
    actionKind: 'navigate',
  },
  {
    id: 'experiencias',
    shortLabel: { pt: '3D & Terroirs', en: '3D & Terroirs', es: '3D y Terroirs' },
    category: { pt: 'Laboratório Experiencial', en: 'Experiential Lab', es: 'Laboratorio Experiencial' },
    title: {
      pt: 'Explore a Mesa Ritual 3D, Mapas e Grafo de Sabores',
      en: 'Explore 3D Tea Ritual, Maps & Flavor Graph',
      es: 'Explora Mesa Ritual 3D, Mapas y Grafo',
    },
    description: {
      pt: 'Inspecione o infusor Vapt Vupt em 3D interativo, navegue pelo mapa de terroirs B2B e visualize conexões aromáticas entre blends e pratos.',
      en: 'Inspect the Vapt Vupt infuser in 3D, browse flagship locations on Google Maps, and map aromatic connections.',
      es: 'Inspecciona el infusor Vapt Vupt en 3D, explora ubicaciones B2B y visualiza conexiones aromáticas.',
    },
    tip: {
      pt: 'Perfeito para apresentar o ritual de mesa à diretoria ou chef executivo antes da degustação.',
      en: 'Great for showcasing the tableside service ritual to executive chefs before tasting.',
      es: 'Excelente para presentar el ritual de mesa al chef ejecutivo antes de la cata.',
    },
    selectors: ['#talcha-experiences-strip-scope', '#nav-catalogo'],
    actionLabel: { pt: 'Abrir Mesa Ritual 3D', en: 'Open 3D Ritual', es: 'Abrir Ritual 3D' },
    actionTarget: 'ritual_3d',
    actionKind: 'navigate',
  },
  {
    id: 'proposta',
    shortLabel: { pt: 'Proposta & Alertas', en: 'Proposal & Alerts', es: 'Propuesta y Alertas' },
    category: { pt: 'Acompanhamento Comercial', en: 'Commercial Tracking', es: 'Seguimiento B2B' },
    title: {
      pt: 'Solicite amostras, acompanhe o Dashboard e ative alertas',
      en: 'Request samples, track Dashboard & enable alerts',
      es: 'Solicita muestras, revisa el Panel y activa alertas',
    },
    description: {
      pt: 'Envie sua solicitação escolhendo contato via WhatsApp ou E-mail, acompanhe a economia anual no Dashboard e receba alertas de safras sazonais via FCM.',
      en: 'Choose WhatsApp or email as your preferred commercial channel, view annual savings charts, and opt in to seasonal restock push alerts.',
      es: 'Elige WhatsApp o correo para tu propuesta, analiza ahorros anuales y activa notificaciones de cosechas estacionales.',
    },
    tip: {
      pt: 'Você pode refazer este guia sempre que um novo membro da equipe iniciar na plataforma.',
      en: 'You can replay this interactive walkthrough anytime a new team member joins.',
      es: 'Puedes repetir esta guía cuando un nuevo miembro del equipo se sume a la plataforma.',
    },
    selectors: ['#header-cta-proposta', '#nav-dashboard', '#header-notification-btn'],
    actionLabel: { pt: 'Solicitar Proposta B2B', en: 'Request B2B Proposal', es: 'Solicitar Propuesta' },
    actionKind: 'lead',
  },
];

const APP_STEPS: TourStep[] = [
  {
    id: 'filtro',
    shortLabel: { pt: 'Busca & Filtro', en: 'Search & Filter', es: 'Búsqueda y Filtro' },
    category: { pt: 'Curadoria Sensorial', en: 'Sensory Curation', es: 'Curaduría Sensorial' },
    title: {
      pt: 'Busque blends por prato, ingrediente ou momento',
      en: 'Search blends by dish, ingredient, or moment',
      es: 'Busca blends por plato, ingrediente o momento',
    },
    description: {
      pt: 'Filtre rapidamente os chás por carnes, pescados, sobremesas ou digestivos e localize recomendações de harmonização instantâneas.',
      en: 'Filter curated teas across meats, seafood, desserts, or digestifs with instant dish pairing guidance.',
      es: 'Filtra tés por carnes, pescados, postres o digestivos con guía inmediata de maridaje.',
    },
    tip: {
      pt: 'Experimente digitar "salmão", "chocolate" ou "brunch" para filtrar o catálogo em tempo real.',
      en: 'Try typing "salmon", "chocolate", or "brunch" to filter the catalog live.',
      es: 'Prueba escribir "salmón" o "chocolate" para filtrar en tiempo real.',
    },
    selectors: ['#curadoria-busca-filtro'],
  },
  {
    id: 'catalogo',
    shortLabel: { pt: 'Blends & Ritual', en: 'Blends & Ritual', es: 'Blends y Ritual' },
    category: { pt: 'Fichas Técnicas B2B', en: 'B2B Spec Cards', es: 'Fichas Técnicas B2B' },
    title: {
      pt: 'Inspecione notas sensoriais e solicite amostras',
      en: 'Inspect tasting notes & request samples',
      es: 'Inspecciona notas sensoriales y solicita muestras',
    },
    description: {
      pt: 'Cada cartão exibe família botânica, harmonizações sugeridas, ritual exato de infusão e botão direto para adicionar à carta em edição ou pedir amostra.',
      en: 'Each card details botanical family, suggested pairings, exact infusion specs, and a one-click sample request.',
      es: 'Cada tarjeta muestra familia botánica, maridajes, ritual de infusión y solicitud de muestra.',
    },
    tip: {
      pt: 'Com uma carta aberta em edição, o botão verde adiciona ou remove o blend diretamente da sua proposta.',
      en: 'When editing a saved menu, the green toggle adds or removes the blend directly from your proposal.',
      es: 'Al editar una carta guardada, el botón verde añade o quita el blend de tu propuesta.',
    },
    selectors: ['#curadoria-catalogo-blends'],
  },
  {
    id: 'carta',
    shortLabel: { pt: 'Carta & PDF', en: 'Menu & PDF', es: 'Carta y PDF' },
    category: { pt: 'Proposta & Marca d’água', en: 'Proposal & Watermark', es: 'Propuesta y Marca de Agua' },
    title: {
      pt: 'Exporte Carta de Chás com marca d’água personalizada',
      en: 'Export Tea Menu with custom watermark',
      es: 'Exporta Carta de Tés con marca de agua',
    },
    description: {
      pt: 'Ajuste o texto e transparência da marca d’água, anexe o logotipo do estabelecimento e baixe a proposta comercial completa em PDF.',
      en: 'Configure custom watermark text and opacity, attach your venue logo, and download the complete PDF commercial proposal.',
      es: 'Personaliza texto y opacidad de marca de agua, adjunta tu logo y descarga la propuesta completa en PDF.',
    },
    tip: {
      pt: 'As preferências de marca d’água ficam sincronizadas entre o editor e o modal de exportação.',
      en: 'Watermark preferences stay synced between the curator bar and export view.',
      es: 'Las preferencias de marca de agua se sincronizan con la exportación.',
    },
    selectors: ['#tour-guiado-curadoria-bar'],
    actionLabel: { pt: 'Abrir Painel / Consultoria', en: 'Open Consulting', es: 'Abrir Consultoría' },
    actionTarget: 'consultoria',
    actionKind: 'navigate',
  },
  {
    id: 'proposta',
    shortLabel: { pt: 'Proposta & Alertas', en: 'Proposal & Alerts', es: 'Propuesta y Alertas' },
    category: { pt: 'Atendimento B2B', en: 'B2B Support', es: 'Atención B2B' },
    title: {
      pt: 'Escolha sua preferência de contato e acompanhe metas',
      en: 'Pick contact preference & track venue metrics',
      es: 'Elige preferencia de contacto y revisa métricas',
    },
    description: {
      pt: 'Solicite atendimento comercial escolhendo WhatsApp ou E-mail, acompanhe gráficos de economia anual no Dashboard e ative alertas de reposição sazonal.',
      en: 'Select WhatsApp or Email in the lead form, monitor annual savings in the Dashboard, and activate seasonal restock push notifications.',
      es: 'Elige WhatsApp o correo en el formulario, revisa ahorros en el Panel y activa alertas de reposición.',
    },
    tip: {
      pt: 'Você pode reiniciar este passo a passo interativo a qualquer momento pela barra acima.',
      en: 'You can restart this interactive walkthrough anytime from the bar above.',
      es: 'Puedes reiniciar esta guía interactiva en cualquier momento.',
    },
    selectors: ['#tour-guiado-curadoria-bar'],
    actionLabel: { pt: 'Solicitar Proposta B2B', en: 'Request B2B Proposal', es: 'Solicitar Propuesta' },
    actionKind: 'lead',
  },
];

function findTargetElement(selectors: string[]): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  for (const sel of selectors) {
    try {
      const el = document.querySelector<HTMLElement>(sel);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          return el;
        }
      }
    } catch {
      // Ignore malformed selector
    }
  }
  return null;
}

function readStoredCompletion(): { completed: boolean; lastStep: number } {
  if (typeof window === 'undefined') return { completed: false, lastStep: 0 };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { completed: false, lastStep: 0 };
    const parsed = JSON.parse(raw) as { completed?: boolean; lastStep?: number };
    return {
      completed: Boolean(parsed?.completed),
      lastStep: typeof parsed?.lastStep === 'number' ? parsed.lastStep : 0,
    };
  } catch {
    return { completed: false, lastStep: 0 };
  }
}

export function TourGuiadoCuradoria({
  language = 'pt',
  mode = 'bundle',
  onNavigate,
  onOpenLeadModal,
}: TourGuiadoCuradoriaProps) {
  const steps = useMemo(() => (mode === 'app' ? APP_STEPS : BUNDLE_STEPS), [mode]);
  const maskId = useId().replace(/:/g, '');

  const loc = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState<boolean>(() => readStoredCompletion().completed);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [popoverGeom, setPopoverGeom] = useState<PopoverGeometry>({
    top: 120,
    left: 16,
    width: 360,
    placement: 'floating',
    arrowLeft: 180,
  });

  const activeStep = steps[stepIndex] || steps[0];
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const observedElRef = useRef<HTMLElement | null>(null);

  const persistTourState = useCallback((done: boolean, idx: number) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ completed: done, lastStep: idx, updatedAt: Date.now() })
      );
    } catch {
      // Storage disabled
    }
  }, []);

  const computeGeometry = useCallback(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const popoverWidth = Math.min(392, vw - 24);
    const estPopoverHeight = popoverRef.current?.offsetHeight || 295;
    const pad = vw < 640 ? 6 : 10;

    const targetEl = findTargetElement(activeStep.selectors);
    observedElRef.current = targetEl;

    if (!targetEl) {
      setSpotlightRect(null);
      setPopoverGeom({
        top: Math.max(16, Math.round((vh - estPopoverHeight) / 2)),
        left: Math.max(12, Math.round((vw - popoverWidth) / 2)),
        width: popoverWidth,
        placement: 'floating',
        arrowLeft: Math.round(popoverWidth / 2),
      });
      return;
    }

    const r = targetEl.getBoundingClientRect();
    const clampedTop = Math.max(8, Math.min(vh - 48, r.top - pad));
    const clampedLeft = Math.max(8, Math.min(vw - 48, r.left - pad));
    const clampedWidth = Math.max(40, Math.min(vw - clampedLeft - 8, r.width + pad * 2));
    const clampedHeight = Math.max(36, Math.min(vh - clampedTop - 8, r.height + pad * 2));

    const rect: SpotlightRect = {
      top: clampedTop,
      left: clampedLeft,
      width: clampedWidth,
      height: clampedHeight,
    };
    setSpotlightRect(rect);

    const spaceBelow = vh - (rect.top + rect.height) - 16;
    const spaceAbove = rect.top - 16;

    let placement: 'bottom' | 'top' | 'floating' = 'bottom';
    let pTop = rect.top + rect.height + 14;

    if (spaceBelow >= estPopoverHeight || spaceBelow >= spaceAbove) {
      placement = 'bottom';
      pTop = Math.min(vh - estPopoverHeight - 12, rect.top + rect.height + 14);
    } else if (spaceAbove >= estPopoverHeight || spaceAbove > 180) {
      placement = 'top';
      pTop = Math.max(12, rect.top - estPopoverHeight - 14);
    } else {
      placement = 'floating';
      pTop = Math.max(16, vh - estPopoverHeight - 16);
    }

    const targetCenterX = rect.left + rect.width / 2;
    const rawLeft = targetCenterX - popoverWidth / 2;
    const clampedPopLeft = Math.max(12, Math.min(vw - popoverWidth - 12, rawLeft));
    const arrowLeft = Math.max(24, Math.min(popoverWidth - 24, targetCenterX - clampedPopLeft));

    setPopoverGeom({
      top: Math.round(pTop),
      left: Math.round(clampedPopLeft),
      width: Math.round(popoverWidth),
      placement,
      arrowLeft: Math.round(arrowLeft),
    });
  }, [activeStep, isOpen]);

  // Smooth scroll target into view when active step changes
  useEffect(() => {
    if (!isOpen) return;
    const targetEl = findTargetElement(activeStep.selectors);
    if (targetEl) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      try {
        targetEl.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
          inline: 'nearest',
        });
      } catch {
        // Fallback no-op
      }
    }

    computeGeometry();
    const t1 = window.setTimeout(computeGeometry, 120);
    const t2 = window.setTimeout(computeGeometry, 340);
    const t3 = window.setTimeout(computeGeometry, 620);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [activeStep, computeGeometry, isOpen]);

  // Track scroll / resize / element mutation while tour is active
  useEffect(() => {
    if (!isOpen) return;

    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(computeGeometry);
    };

    window.addEventListener('scroll', scheduleUpdate, true);
    window.addEventListener('resize', scheduleUpdate);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && observedElRef.current) {
      ro = new ResizeObserver(scheduleUpdate);
      ro.observe(observedElRef.current);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate, true);
      window.removeEventListener('resize', scheduleUpdate);
      ro?.disconnect();
    };
  }, [computeGeometry, isOpen, stepIndex]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleFinish = useCallback(() => {
    setCompleted(true);
    persistTourState(true, steps.length - 1);
    setIsOpen(false);
  }, [persistTourState, steps.length]);

  const handleStartAt = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, idx));
      setStepIndex(clamped);
      setIsOpen(true);
      persistTourState(completed, clamped);
    },
    [completed, persistTourState, steps.length]
  );

  const handleNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      handleFinish();
      return;
    }
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    persistTourState(completed, nextIdx);
  }, [completed, handleFinish, persistTourState, stepIndex, steps.length]);

  const handlePrev = useCallback(() => {
    if (stepIndex <= 0) return;
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    persistTourState(completed, prevIdx);
  }, [completed, persistTourState, stepIndex]);

  // Keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        handleClose();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        handleNext();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, handleNext, handlePrev, isOpen]);

  const handleStepAction = useCallback(() => {
    if (!activeStep.actionKind) return;
    setIsOpen(false);
    if (activeStep.actionKind === 'lead') {
      onOpenLeadModal?.();
      return;
    }
    if (activeStep.actionKind === 'navigate' && activeStep.actionTarget) {
      onNavigate?.(activeStep.actionTarget);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeStep, onNavigate, onOpenLeadModal]);

  const stepNum = String(stepIndex + 1).padStart(2, '0');
  const totalNum = String(steps.length).padStart(2, '0');

  return (
    <div id="talcha-tour-curadoria-scope" className="w-full">
      {/* Inline Interactive Walkthrough Strip on Curadoria Page */}
      <section
        id="tour-guiado-curadoria-bar"
        aria-label={loc(
          'Passo a Passo Interativo da Curadoria B2B',
          'Interactive B2B Curation Walkthrough',
          'Paso a Paso Interactivo de Curaduría B2B'
        )}
        className="w-full rounded-2xl bg-white dark:bg-[#191512] border border-[#DFD2BF] dark:border-[#352C23] p-4 sm:p-5 shadow-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#241E19] border border-[#E5DACB] dark:border-[#3D3329] flex items-center justify-center shrink-0 text-[#8B2635] dark:text-[#F3D78E]">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8B2635] dark:text-[#E88E9B]">
                <span>
                  {loc('Passo a Passo Interativo', 'Interactive Walkthrough', 'Paso a Paso Interactivo')}
                </span>
                <span aria-hidden="true" className="text-[#C68A36]">
                  ·
                </span>
                <span className="font-mono tabular-nums text-[#665D4F] dark:text-[#B5ACA0]">
                  {steps.length} {loc('etapas', 'steps', 'pasos')}
                </span>
                {completed && (
                  <>
                    <span aria-hidden="true" className="text-[#C68A36]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#2E6B34] dark:text-[#6FD47B]">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      {loc('Concluído', 'Completed', 'Completado')}
                    </span>
                  </>
                )}
              </div>
              <h3 className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-snug">
                {loc(
                  'Guia Rápido do Novo Parceiro B2B na Curadoria Talchá',
                  'Quick Tour for New B2B Partners on Talchá Curation',
                  'Guía Rápida para Nuevos Socios B2B en Talchá'
                )}
              </h3>
              <p className="text-xs sm:text-[13px] text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed max-w-2xl">
                {loc(
                  'Explore as ferramentas de harmonização, montagem de carta personalizada, simulação de margem e solicitação de amostras em um tour guiado passo a passo.',
                  'Explore dish pairings, co-branded tea menu building, margin simulation, and sample requests with an interactive spotlight walkthrough.',
                  'Explora el maridaje por platos, creación de carta personalizada, simulación de margen y solicitud de muestras paso a paso.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              id="btn-iniciar-tour-curadoria"
              onClick={() => handleStartAt(completed ? 0 : stepIndex)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#8B2635] hover:bg-[#721F2B] active:scale-[0.99] text-[#FAF7F2] text-xs font-bold tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C68A36]"
            >
              {completed ? (
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
              )}
              <span>
                {completed
                  ? loc('Refazer Tour Guiado', 'Replay Guided Tour', 'Repetir Tour Guiado')
                  : loc('Iniciar Tour Guiado', 'Start Guided Tour', 'Iniciar Tour Guiado')}
              </span>
            </button>
          </div>
        </div>

        {/* Clickable Step Quick-Jump Row */}
        <div className="mt-4 pt-3.5 border-t border-[#ECE2D3] dark:border-[#2E2620] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {steps.map((step, idx) => {
            const isCurrent = isOpen && idx === stepIndex;
            const num = String(idx + 1).padStart(2, '0');
            return (
              <button
                key={step.id}
                type="button"
                id={`btn-tour-step-${step.id}`}
                onClick={() => handleStartAt(idx)}
                className={`group flex items-center gap-2 px-2.5 py-2 min-h-[38px] rounded-lg border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C68A36] ${
                  isCurrent
                    ? 'bg-[#8B2635] border-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221D18] border-[#E5DACB] dark:border-[#362D25] text-[#3E3830] dark:text-[#E2D9CB] hover:border-[#C68A36] dark:hover:border-[#C68A36]'
                }`}
              >
                <span
                  className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                    isCurrent
                      ? 'text-[#F3D78E]'
                      : 'text-[#8B2635] dark:text-[#C68A36]'
                  }`}
                >
                  {num}
                </span>
                <span className="text-[11px] font-semibold truncate">
                  {step.shortLabel[language]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Driver.js-style Viewport Spotlight & Popover Overlay */}
      {isOpen && (
        <div
          id="tour-guiado-driver-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-popover-title"
          className="fixed inset-0 z-[90]"
        >
          {/* Dimmed Backdrop with Vector Cutout Mask */}
          <svg
            aria-hidden="true"
            onClick={handleClose}
            className="fixed inset-0 w-full h-full cursor-pointer"
            style={{ zIndex: 90 }}
          >
            <defs>
              <mask id={maskId}>
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {spotlightRect && (
                  <rect
                    x={spotlightRect.left}
                    y={spotlightRect.top}
                    width={spotlightRect.width}
                    height={spotlightRect.height}
                    rx={14}
                    ry={14}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(17, 26, 21, 0.74)"
              mask={`url(#${maskId})`}
            />
          </svg>

          {/* Spotlight Target Focus Ring */}
          {spotlightRect && (
            <div
              aria-hidden="true"
              className="fixed pointer-events-none rounded-[14px] border-2 border-[#C68A36] shadow-[0_0_0_4px_rgba(198,138,54,0.22)] transition-all duration-200"
              style={{
                zIndex: 91,
                top: spotlightRect.top,
                left: spotlightRect.left,
                width: spotlightRect.width,
                height: spotlightRect.height,
              }}
            />
          )}

          {/* Floating Driver Popover Card */}
          <div
            ref={popoverRef}
            className="fixed bg-white dark:bg-[#191512] text-[#1E1B18] dark:text-[#FAF7F2] rounded-2xl border border-[#DFD2BF] dark:border-[#3A3027] shadow-[0_18px_48px_rgba(10,16,13,0.42)] p-5 transition-all duration-200"
            style={{
              zIndex: 92,
              top: popoverGeom.top,
              left: popoverGeom.left,
              width: popoverGeom.width,
            }}
          >
            {/* Directional Pointer Triangle */}
            {popoverGeom.placement === 'bottom' && (
              <div
                aria-hidden="true"
                className="w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#191512] border-l border-t border-[#DFD2BF] dark:border-[#3A3027] absolute -top-2"
                style={{ left: popoverGeom.arrowLeft - 7 }}
              />
            )}
            {popoverGeom.placement === 'top' && (
              <div
                aria-hidden="true"
                className="w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#191512] border-r border-b border-[#DFD2BF] dark:border-[#3A3027] absolute -bottom-2"
                style={{ left: popoverGeom.arrowLeft - 7 }}
              />
            )}

            {/* Header Row: Step Counter + Close */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#ECE2D3] dark:border-[#2E2620]">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8B2635] dark:text-[#E88E9B] min-w-0">
                <span className="font-mono font-bold tabular-nums text-[#C68A36]">
                  {stepNum}/{totalNum}
                </span>
                <span aria-hidden="true" className="text-[#C9BCAA] dark:text-[#5B4F43]">
                  ·
                </span>
                <span className="truncate">{activeStep.category[language]}</span>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label={loc('Fechar tour', 'Close tour', 'Cerrar tour')}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E6659] dark:text-[#A89E90] hover:bg-[#FAF7F2] dark:hover:bg-[#26201A] hover:text-[#1E1B18] dark:hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="pt-3.5 space-y-2.5">
              <h4
                id="tour-popover-title"
                className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-snug"
              >
                {activeStep.title[language]}
              </h4>

              <p className="text-[13px] text-[#4B453D] dark:text-[#D1C8B9] leading-relaxed">
                {activeStep.description[language]}
              </p>

              <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221D18] border border-[#E5DACB] dark:border-[#352C23] px-3 py-2.5 flex items-start gap-2 text-[12px] text-[#5C564D] dark:text-[#C2B8AA]">
                <Sparkles
                  className="w-3.5 h-3.5 text-[#C68A36] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{activeStep.tip[language]}</span>
              </div>

              {activeStep.actionLabel && (
                <button
                  type="button"
                  onClick={handleStepAction}
                  className="w-full mt-1 inline-flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl bg-[#FAF7F2] dark:bg-[#241E19] hover:bg-[#F3EBD9] dark:hover:bg-[#2E2620] border border-[#C68A36]/60 text-xs font-bold text-[#8B2635] dark:text-[#F3D78E] transition-colors cursor-pointer"
                >
                  <span>{activeStep.actionLabel[language]}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Progress Segments */}
            <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
              {steps.map((s, idx) => (
                <div
                  key={s.id}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    idx <= stepIndex
                      ? 'bg-[#8B2635] dark:bg-[#C68A36]'
                      : 'bg-[#E5DACB] dark:bg-[#352C23]'
                  }`}
                />
              ))}
            </div>

            {/* Footer Controls */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-2.5 py-2 min-h-[38px] text-xs font-medium text-[#6E6659] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-white cursor-pointer"
              >
                {loc('Pular', 'Skip', 'Omitir')}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={handlePrev}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#3E3830] dark:text-[#E2D9CB] hover:bg-[#FAF7F2] dark:hover:bg-[#26201A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{loc('Anterior', 'Back', 'Anterior')}</span>
                </button>

                <button
                  type="button"
                  id="btn-tour-next-finish"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  <span>
                    {stepIndex >= steps.length - 1
                      ? loc('Concluir Tour', 'Finish Tour', 'Finalizar Tour')
                      : loc('Próximo', 'Next', 'Siguiente')}
                  </span>
                  {stepIndex >= steps.length - 1 ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TourGuiadoCuradoria;
