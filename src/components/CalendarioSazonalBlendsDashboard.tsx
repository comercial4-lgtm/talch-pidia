/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Calendar,
  Check,
  ChevronRight,
  Coffee,
  Filter,
  Leaf,
  PencilLine,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import BlendImageOptimized from './BlendImageOptimized';
import {
  subscribeSeasonalCatalog,
  type SeasonalBlendWindow,
} from '../services/seasonalRemindersService';
import {
  MESES_SAZONALIDADE_PT,
  registerBlendPushReminderTrigger,
  subscribeLembretesPush,
  type LembretePushRecord,
} from '../services/lembretesPushService';

export interface CalendarCartaItemSeed {
  id: string;
  name?: string;
  nome?: string;
  establishmentName?: string;
  estabelecimento?: string;
  businessType?: string;
  segmento?: string;
  customBlendIds?: string[];
  blends?: string[];
  dicasHarmonizacao?: Record<string, string>;
}

export interface CalendarioSazonalBlendsDashboardProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  cartas?: CalendarCartaItemSeed[];
  catalogProducts?: Array<{ id?: string; name?: string; [k: string]: any }>;
  resolveCartaBlends?: (carta: any) => { tpl?: any; items: any[] };
  establishmentName?: string;
  loading?: boolean;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  onOpenCarta?: (carta?: any) => void;
  onJumpToReminderScheduler?: (blendId: string, blendName: string) => void;
  className?: string;
}

type MonthPriorityLevel = 'peak' | 'prep' | 'steady';
type ScopeFilterMode = 'selected' | 'all_catalog';

interface BlendSeasonProfile {
  blendId: string;
  blendName: string;
  category: string;
  caffeine: string;
  imageUrl?: string;
  isSelectedInCarta: boolean;
  selectedInCartas: string[];
  isSeasonal: boolean;
  seasonLabel: string;
  firestoreWindow?: SeasonalBlendWindow;
  /** 12 entries (0 = Jan .. 11 = Dec) */
  monthLevels: MonthPriorityLevel[];
  peakMonths: number[];
  prepMonths: number[];
  attractionHeadline: {
    pt: string;
    en: string;
    es: string;
  };
  attractionAction: {
    pt: string;
    en: string;
    es: string;
  };
  pairingHighlight: string;
  tempLabel: string;
  marginBadge: string;
}

const MONTH_LABELS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MONTH_LABELS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LABELS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const MONTH_FULL_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const MONTH_FULL_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTH_FULL_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function normText(v: unknown): string {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugText(v: unknown): string {
  return normText(v).replace(/\s+/g, '-');
}

function parseYmdMonths(startDate?: string, endDate?: string): number[] | null {
  const sm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate || '');
  const em = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate || '');
  if (!sm || !em) return null;
  const sYear = Number(sm[1]);
  const sMonth = Number(sm[2]) - 1;
  const eYear = Number(em[1]);
  const eMonth = Number(em[2]) - 1;
  const totalMonths = (eYear - sYear) * 12 + (eMonth - sMonth);
  if (totalMonths < 0 || totalMonths > 24) return null;
  const span: number[] = [];
  const count = Math.min(11, totalMonths + 1);
  for (let i = 0; i < count; i++) {
    const m = (sMonth + i) % 12;
    if (!span.includes(m)) span.push(m);
  }
  return span.length > 0 ? span : null;
}

interface CuratedSeasonRule {
  peakMonths: number[];
  seasonLabel: { pt: string; en: string; es: string };
  attractionHeadline: { pt: string; en: string; es: string };
  attractionAction: { pt: string; en: string; es: string };
}

function inferSeasonRuleForBlend(
  blendId: string,
  blendName: string,
  category: string,
  benefitsText: string
): CuratedSeasonRule {
  const hay = `${normText(blendId)} ${normText(blendName)} ${normText(category)} ${normText(benefitsText)}`;

  if (hay.includes('cherry') || hay.includes('cerejeira') || hay.includes('jasmim') || hay.includes('jasmine') || hay.includes('branco') || hay.includes('white') || hay.includes('floral')) {
    return {
      peakMonths: [8, 9, 10, 11], // Set-Dez (Primavera & Brunchs)
      seasonLabel: {
        pt: 'Primavera · Colheita Floral & Brunch',
        en: 'Spring · Floral Harvest & Brunch',
        es: 'Primavera · Cosecha Floral y Brunch',
      },
      attractionHeadline: {
        pt: 'Destaque visual nos tubos olfativos para brunchs, confeitaria e mesas de dia.',
        en: 'Showcase in aroma vials for weekend brunches, patisserie, and daytime service.',
        es: 'Destaque en frascos aromáticos para brunch, repostería y servicio diurno.',
      },
      attractionAction: {
        pt: 'Posicione no topo do cardápio de dia e sugira degustação aromática ao lado de sobremesas leves.',
        en: 'Feature at the top of the daytime menu paired with fruit tarts and light patisserie.',
        es: 'Ubíquelo arriba en la carta diurna junto a tartas de frutas y pastelería fina.',
      },
    };
  }

  if (hay.includes('vermelho') || hay.includes('hibisc') || hay.includes('frutas') || hay.includes('citric') || hay.includes('hortela') || hay.includes('mint') || hay.includes('morango')) {
    return {
      peakMonths: [0, 1, 2, 10, 11], // Nov-Mar (Verão & Iced Tea)
      seasonLabel: {
        pt: 'Verão · Iced Teas & Mocktails Autorais',
        en: 'Summer · Iced Teas & Zero-Proof Cocktails',
        es: 'Verano · Tés Helados y Cócteles sin Alcohol',
      },
      attractionHeadline: {
        pt: 'Máxima atração em versões geladas com gelo translúcido e frutas frescas no salão.',
        en: 'Peak guest appeal served iced over crystal ice with fresh botanicals.',
        es: 'Máxima atracción servido frío con hielo cristalino y botánicos frescos.',
      },
      attractionAction: {
        pt: 'Promova como "Mocktail Botânico Sem Álcool" na carta de drinks e cardápios de almoço.',
        en: 'Promote as a signature Zero-Proof Botanical Drink on the cocktail and lunch menu.',
        es: 'Promuévalo como Mocktail Botánico sin alcohol en la carta de cócteles y almuerzo.',
      },
    };
  }

  if (hay.includes('amendoa') || hay.includes('canela') || hay.includes('masala') || hay.includes('chai') || hay.includes('cacau') || hay.includes('chocolate') || hay.includes('baunilha')) {
    return {
      peakMonths: [4, 5, 6, 7], // Mai-Ago (Outono/Inverno & Conforto)
      seasonLabel: {
        pt: 'Outono/Inverno · Conforto & Sobremesas',
        en: 'Autumn/Winter · Comfort & Dessert Pairing',
        es: 'Otoño/Invierno · Confort y Postres',
      },
      attractionHeadline: {
        pt: 'Alta conversão no pós-jantar substituindo ou acompanhando cafés especiais e chocolates.',
        en: 'High conversion after dinner alongside chocolate desserts and afternoon pastries.',
        es: 'Alta conversión después de cenar junto a postres de chocolate y pastelería.',
      },
      attractionAction: {
        pt: 'Inclua sugestão de combo "Sobremesa + Infusão Quente Vapt Vupt" no turno da noite.',
        en: 'Bundle as a "Dessert + Hot Vapt Vupt Infusion" suggestion during dinner service.',
        es: 'Ofrezca como combo "Postre + Infusión Caliente Vapt Vupt" en el servicio nocturno.',
      },
    };
  }

  if (hay.includes('gengibre') || hay.includes('capim') || hay.includes('digestiv') || hay.includes('frescor') || hay.includes('matcha') || hay.includes('verde')) {
    return {
      peakMonths: [0, 1, 2, 3, 8, 9], // Verão & Meia-estação (Digestivo/Wellness)
      seasonLabel: {
        pt: 'Temporada Bem-Estar & Almoço Executivo',
        en: 'Wellness & Executive Lunch Season',
        es: 'Temporada Bienestar y Almuerzo Ejecutivo',
      },
      attractionHeadline: {
        pt: 'Atrai clientes que buscam energia limpa e leveza digestiva após refeições principais.',
        en: 'Draws guests looking for clean energy and light digestive pairings after mains.',
        es: 'Atrae clientes que buscan energía limpia y digestión ligera tras platos principales.',
      },
      attractionAction: {
        pt: 'Destaque como opção zero açúcar para almoços executivos e spas/academias do hotel.',
        en: 'Highlight as a clean, zero-sugar ritual for executive lunches and hotel wellness.',
        es: 'Destaque como opción sin azúcar para almuerzos ejecutivos y bienestar.',
      },
    };
  }

  if (hay.includes('rooibos') || hay.includes('camomila') || hay.includes('lavanda') || hay.includes('calmaria') || hay.includes('equilibrio')) {
    return {
      peakMonths: [3, 4, 5, 6, 7], // Abr-Ago (Noite & Room Service)
      seasonLabel: {
        pt: 'Ritual Noturno · Sem Cafeína',
        en: 'Evening & Caffeine-Free Ritual',
        es: 'Ritual Nocturno · Sin Cafeína',
      },
      attractionHeadline: {
        pt: 'Captura demanda noturna de clientes que evitam cafeína após as 18h.',
        en: 'Captures evening demand from guests avoiding caffeine after 6 PM.',
        es: 'Captura demanda nocturna de clientes que evitan la cafeína tras las 18h.',
      },
      attractionAction: {
        pt: 'Sugira à mesa na carta de sobremesas e em folhetos de room service / turn-down.',
        en: 'Recommend on the evening dessert list and hotel room-service / turn-down menus.',
        es: 'Sugiera en mesa con los postres y en cartas de room service.',
      },
    };
  }

  if (hay.includes('preto') || hay.includes('black') || hay.includes('earl') || hay.includes('ceilao') || hay.includes('breakfast') || hay.includes('assam')) {
    return {
      peakMonths: [4, 5, 6, 7, 8], // Mai-Set (Café da manhã & Frio)
      seasonLabel: {
        pt: 'Alta Estação Matinal & Mesas de Inverno',
        en: 'Peak Breakfast & Cooler Season Classic',
        es: 'Alta Temporada de Desayunos & Invierno',
      },
      attractionHeadline: {
        pt: 'Âncora clássica de alta fidelização no café da manhã e harmonização com folhados.',
        en: 'High-loyalty anchor for breakfast service, brunch pastries, and savory dishes.',
        es: 'Ancla clásica de alta fidelidad en desayunos y pastelería horneada.',
      },
      attractionAction: {
        pt: 'Use como primeira recomendação do garçom no café da manhã e chá da tarde.',
        en: 'Position as the server’s first classic recommendation at breakfast and tea time.',
        es: 'Posiciónelo como recomendación clásica en desayunos y meriendas.',
      },
    };
  }

  return {
    peakMonths: [5, 6, 7, 8], // Jun-Set padrão
    seasonLabel: {
      pt: 'Curadoria Gastronômica Sazonal',
      en: 'Seasonal Gastronomic Curation',
      es: 'Curaduría Gastronómica Estacional',
    },
    attractionHeadline: {
      pt: 'Excelente giro com amostra olfativa na mesa e apresentação Vapt Vupt.',
      en: 'Strong turnover when paired with tableside aroma presentation.',
      es: 'Alta rotación con muestra olfativa en mesa y ritual Vapt Vupt.',
    },
    attractionAction: {
      pt: 'Inclua nas sugestões do dia do salão para elevar o ticket médio de bebidas.',
      en: 'Add to daily sommelier suggestions to lift beverage check average.',
      es: 'Incluya en sugerencias del día para elevar el ticket promedio.',
    },
  };
}

function buildMonthLevels(peakMonths: number[]): {
  monthLevels: MonthPriorityLevel[];
  prepMonths: number[];
} {
  const peakSet = new Set(peakMonths.map((m) => ((m % 12) + 12) % 12));
  const prepSet = new Set<number>();
  for (const pm of peakSet) {
    const prev = (pm + 11) % 12;
    if (!peakSet.has(prev)) {
      prepSet.add(prev);
    }
  }
  const monthLevels: MonthPriorityLevel[] = Array.from({ length: 12 }, (_, m) => {
    if (peakSet.has(m)) return 'peak';
    if (prepSet.has(m)) return 'prep';
    return 'steady';
  });
  return {
    monthLevels,
    prepMonths: Array.from(prepSet).sort((a, b) => a - b),
  };
}

export default function CalendarioSazonalBlendsDashboard({
  uid,
  emailVerified = false,
  isAdmin = false,
  cartas = [],
  catalogProducts = [],
  resolveCartaBlends,
  establishmentName = '',
  loading = false,
  language = 'pt',
  onStatusFeedback,
  onOpenCarta,
  onJumpToReminderScheduler,
  className = '',
}: CalendarioSazonalBlendsDashboardProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const monthShorts = useMemo(
    () => (language === 'en' ? MONTH_LABELS_EN : language === 'es' ? MONTH_LABELS_ES : MONTH_LABELS_PT),
    [language]
  );
  const monthFulls = useMemo(
    () => (language === 'en' ? MONTH_FULL_EN : language === 'es' ? MONTH_FULL_ES : MONTH_FULL_PT),
    [language]
  );

  const currentMonthIdx = new Date().getMonth();
  const [focusedMonth, setFocusedMonth] = useState<number>(currentMonthIdx);
  const [scopeMode, setScopeMode] = useState<ScopeFilterMode>('selected');
  const [selectedCartaFilter, setSelectedCartaFilter] = useState<string>('all');
  const [onlyPriorityInFocusedMonth, setOnlyPriorityInFocusedMonth] = useState<boolean>(false);
  const [seasonalWindows, setSeasonalWindows] = useState<SeasonalBlendWindow[]>([]);
  const [activeCuratorRev, setActiveCuratorRev] = useState<number>(0);
  const [selectedBlendId, setSelectedBlendId] = useState<string>('');
  const [lembretesPush, setLembretesPush] = useState<LembretePushRecord[]>([]);
  const [savingLembreteId, setSavingLembreteId] = useState<string | null>(null);
  const [lembreteToast, setLembreteToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsub = subscribeSeasonalCatalog(catalogProducts, (windows) => {
      setSeasonalWindows(windows);
    });
    return () => unsub();
  }, [catalogProducts]);

  useEffect(() => {
    return subscribeLembretesPush({
      uid,
      isAdmin,
      onUpdate: (items) => {
        setLembretesPush(items);
      },
    });
  }, [uid, isAdmin]);

  useEffect(() => {
    const bump = () => setActiveCuratorRev((n) => n + 1);
    window.addEventListener('talcha_dashboard_refresh', bump);
    return () => window.removeEventListener('talcha_dashboard_refresh', bump);
  }, []);

  // Build normalized lookup across catalogProducts + seasonalWindows
  const catalogIndex = useMemo(() => {
    const byKey = new Map<string, any>();
    for (const p of catalogProducts || []) {
      if (!p) continue;
      if (p.id) byKey.set(slugText(p.id), p);
      if (p.name) {
        byKey.set(normText(p.name), p);
        byKey.set(slugText(p.name), p);
      }
    }
    return byKey;
  }, [catalogProducts]);

  const seasonalByKey = useMemo(() => {
    const byKey = new Map<string, SeasonalBlendWindow>();
    for (const w of seasonalWindows) {
      byKey.set(slugText(w.blendId), w);
      byKey.set(normText(w.blendName), w);
      const shortName = w.blendName.split('(')[0].trim();
      if (shortName) {
        byKey.set(normText(shortName), w);
        byKey.set(slugText(shortName), w);
      }
    }
    return byKey;
  }, [seasonalWindows]);

  // Extract selected blends across saved Cartas + live active curator state
  const selectionExtraction = useMemo(() => {
    void activeCuratorRev;
    const selectedMap = new Map<
      string,
      { product?: any; displayName: string; cartaNames: Set<string> }
    >();

    const registerBlend = (rawProduct: any, rawLabel: string | undefined, cartaLabel: string) => {
      const label = (rawProduct?.name || rawLabel || rawProduct?.id || '').trim();
      if (!label) return;
      const matchedCatalog =
        rawProduct ||
        catalogIndex.get(slugText(label)) ||
        catalogIndex.get(normText(label));
      const key = slugText(matchedCatalog?.id || label);
      if (!key) return;
      const existing = selectedMap.get(key);
      if (existing) {
        existing.cartaNames.add(cartaLabel);
        if (!existing.product && matchedCatalog) existing.product = matchedCatalog;
      } else {
        selectedMap.set(key, {
          product: matchedCatalog,
          displayName: matchedCatalog?.name || label,
          cartaNames: new Set([cartaLabel]),
        });
      }
    };

    const filteredCartasList =
      selectedCartaFilter === 'all'
        ? cartas
        : cartas.filter((c) => c.id === selectedCartaFilter);

    for (const carta of filteredCartasList) {
      const cLabel = carta.name || carta.nome || carta.establishmentName || 'Carta B2B';
      if (resolveCartaBlends) {
        try {
          const resolved = resolveCartaBlends(carta);
          for (const it of resolved?.items || []) {
            if (it?.blend) {
              registerBlend(it.blend, it.blend.name, cLabel);
            }
          }
        } catch {}
      }
      if (Array.isArray(carta.customBlendIds)) {
        for (const bid of carta.customBlendIds) {
          registerBlend(undefined, bid, cLabel);
        }
      }
      if (Array.isArray(carta.blends)) {
        for (const bName of carta.blends) {
          registerBlend(undefined, bName, cLabel);
        }
      }
    }

    // Also include active Curator draft when viewing "all" or if no saved Cartas yet
    if (selectedCartaFilter === 'all') {
      const activeCarta = (globalThis as any).__TALCHA_ACTIVE_CARTA__;
      if (Array.isArray(activeCarta?.items) && activeCarta.items.length > 0) {
        const label =
          activeCarta.cartaTitle ||
          (activeCarta.establishmentName
            ? `${localize('Rascunho', 'Draft', 'Borrador')} · ${activeCarta.establishmentName}`
            : localize('Curadoria Ativa', 'Active Curation', 'Curaduría Activa'));
        for (const it of activeCarta.items) {
          if (it?.blend) {
            registerBlend(it.blend, it.blend.name, label);
          }
        }
      }
    }

    return selectedMap;
  }, [cartas, selectedCartaFilter, resolveCartaBlends, catalogIndex, activeCuratorRev, localize]);

  // Build complete BlendSeasonProfile list
  const allProfiles = useMemo<BlendSeasonProfile[]>(() => {
    const profileMap = new Map<string, BlendSeasonProfile>();

    const upsertProfile = (opts: {
      blendId: string;
      blendName: string;
      product?: any;
      window?: SeasonalBlendWindow;
      isSelectedInCarta: boolean;
      selectedInCartas: string[];
    }) => {
      const key = slugText(opts.blendId || opts.blendName);
      if (!key) return;
      const p = opts.product;
      const w = opts.window;
      const cleanName = (p?.name || w?.blendName || opts.blendName || opts.blendId)
        .split('(')[0]
        .trim();
      const category = p?.category || w?.category || 'Especialidade Talchá';
      const caffeine = p?.caffeine || w?.caffeine || 'Sob consulta';
      const benefitsText = [
        w?.seasonLabel || '',
        w?.notes || '',
        p?.profileHeadline || '',
        ...(Array.isArray(p?.benefits) ? p.benefits : []),
        ...(Array.isArray(p?.ingredients) ? p.ingredients : []),
      ]
        .filter(Boolean)
        .join(' ');

      const curated = inferSeasonRuleForBlend(key, cleanName, category, benefitsText);

      // If Firestore/curated seasonal window marks isSeasonal=true with explicit start/end months, use those months!
      const parsedFirestoreMonths =
        w?.isSeasonal ? parseYmdMonths(w.startDate, w.endDate) : null;
      const peakMonths =
        parsedFirestoreMonths && parsedFirestoreMonths.length <= 6
          ? parsedFirestoreMonths
          : curated.peakMonths;

      const { monthLevels, prepMonths } = buildMonthLevels(peakMonths);
      const imageUrl = w?.imageUrl || p?.imageUrl || p?.image;

      const pairingHighlight =
        Array.isArray(p?.foodPairings) && p.foodPairings.length > 0
          ? p.foodPairings.slice(0, 2).join(', ')
          : localize('Confeitaria artesanal e queijos suaves', 'Artisan pastries & soft cheeses', 'Pastelería artesanal y quesos');

      const tempLabel = p?.brewGuide?.tempC
        ? `${p.brewGuide.tempC} · ${p.brewGuide.infusionTime || '3 min'}`
        : '90°C · 3 min';

      const prev = profileMap.get(key);
      if (prev) {
        profileMap.set(key, {
          ...prev,
          isSelectedInCarta: prev.isSelectedInCarta || opts.isSelectedInCarta,
          selectedInCartas: Array.from(
            new Set([...prev.selectedInCartas, ...opts.selectedInCartas])
          ),
        });
        return;
      }

      profileMap.set(key, {
        blendId: opts.blendId || key,
        blendName: cleanName,
        category,
        caffeine,
        imageUrl,
        isSelectedInCarta: opts.isSelectedInCarta,
        selectedInCartas: opts.selectedInCartas,
        isSeasonal: Boolean(w?.isSeasonal),
        seasonLabel: w?.isSeasonal && w.seasonLabel ? w.seasonLabel : curated.seasonLabel[language],
        firestoreWindow: w,
        monthLevels,
        peakMonths,
        prepMonths,
        attractionHeadline: curated.attractionHeadline,
        attractionAction: curated.attractionAction,
        pairingHighlight,
        tempLabel,
        marginBadge: '~89% margem',
      });
    };

    // 1. Add user's selected blends from Cartas
    for (const [key, entry] of selectionExtraction.entries()) {
      const p = entry.product;
      const w =
        seasonalByKey.get(key) ||
        seasonalByKey.get(normText(entry.displayName)) ||
        (p?.id ? seasonalByKey.get(slugText(p.id)) : undefined);
      upsertProfile({
        blendId: p?.id || w?.blendId || key,
        blendName: entry.displayName,
        product: p,
        window: w,
        isSelectedInCarta: true,
        selectedInCartas: Array.from(entry.cartaNames),
      });
    }

    // 2. Add seasonal catalog blends + full catalog blends so full toggle works smoothly
    for (const w of seasonalWindows) {
      const p =
        catalogIndex.get(slugText(w.blendId)) ||
        catalogIndex.get(normText(w.blendName.split('(')[0]));
      upsertProfile({
        blendId: w.blendId,
        blendName: p?.name || w.blendName,
        product: p,
        window: w,
        isSelectedInCarta: false,
        selectedInCartas: [],
      });
    }

    for (const p of catalogProducts || []) {
      if (!p?.id) continue;
      const w = seasonalByKey.get(slugText(p.id));
      upsertProfile({
        blendId: p.id,
        blendName: p.name || p.id,
        product: p,
        window: w,
        isSelectedInCarta: false,
        selectedInCartas: [],
      });
    }

    return Array.from(profileMap.values());
  }, [selectionExtraction, seasonalWindows, catalogProducts, catalogIndex, seasonalByKey, language, localize]);

  const selectedCount = useMemo(
    () => allProfiles.filter((p) => p.isSelectedInCarta).length,
    [allProfiles]
  );

  // Determine effective displayed rows
  const displayedProfiles = useMemo(() => {
    const base =
      scopeMode === 'selected'
        ? selectedCount > 0
          ? allProfiles.filter((p) => p.isSelectedInCarta)
          : allProfiles.slice(0, 6) // Editorial showcase fallback when no Carta exists yet
        : allProfiles.slice(0, 12);

    const sorted = [...base].sort((a, b) => {
      const rank = (lvl: MonthPriorityLevel) => (lvl === 'peak' ? 0 : lvl === 'prep' ? 1 : 2);
      const diff = rank(a.monthLevels[focusedMonth]) - rank(b.monthLevels[focusedMonth]);
      if (diff !== 0) return diff;
      if (a.isSelectedInCarta !== b.isSelectedInCarta) return a.isSelectedInCarta ? -1 : 1;
      return a.blendName.localeCompare(b.blendName);
    });

    if (onlyPriorityInFocusedMonth) {
      return sorted.filter((p) => p.monthLevels[focusedMonth] !== 'steady');
    }
    return sorted;
  }, [allProfiles, scopeMode, selectedCount, focusedMonth, onlyPriorityInFocusedMonth]);

  // Keep selectedBlendId synced to a valid visible profile
  useEffect(() => {
    if (displayedProfiles.length === 0) return;
    if (!selectedBlendId || !displayedProfiles.some((p) => p.blendId === selectedBlendId)) {
      setSelectedBlendId(displayedProfiles[0].blendId);
    }
  }, [displayedProfiles, selectedBlendId]);

  const inspectedBlend = useMemo(
    () =>
      displayedProfiles.find((p) => p.blendId === selectedBlendId) ||
      displayedProfiles[0] ||
      null,
    [displayedProfiles, selectedBlendId]
  );

  // Recharts 12-month priority aggregation dataset
  const monthlyChartData = useMemo(() => {
    const universe =
      scopeMode === 'selected'
        ? selectedCount > 0
          ? allProfiles.filter((p) => p.isSelectedInCarta)
          : allProfiles.slice(0, 6)
        : allProfiles;

    return monthShorts.map((label, mIdx) => {
      let peakCount = 0;
      let prepCount = 0;
      const peakNames: string[] = [];
      for (const p of universe) {
        if (p.monthLevels[mIdx] === 'peak') {
          peakCount += 1;
          peakNames.push(p.blendName);
        } else if (p.monthLevels[mIdx] === 'prep') {
          prepCount += 1;
        }
      }
      return {
        monthIndex: mIdx,
        monthLabel: label,
        monthFull: monthFulls[mIdx],
        peakCount,
        prepCount,
        totalPriority: peakCount + prepCount,
        peakNames,
      };
    });
  }, [allProfiles, scopeMode, selectedCount, monthShorts, monthFulls]);

  const kpis = useMemo(() => {
    const activeData = monthlyChartData[focusedMonth] || { peakCount: 0, prepCount: 0, peakNames: [] };
    const monthsCovered = monthlyChartData.filter((m) => m.peakCount > 0).length;
    const topBlendsLabel =
      activeData.peakNames.slice(0, 2).join(', ') ||
      localize('Nenhum pico isolado', 'No isolated peak', 'Sin pico aislado');
    return {
      peakInFocused: activeData.peakCount,
      prepInFocused: activeData.prepCount,
      topBlendsLabel,
      monthsCovered,
      showingFallbackShowcase: scopeMode === 'selected' && selectedCount === 0,
    };
  }, [monthlyChartData, focusedMonth, scopeMode, selectedCount, localize]);

  const handleSchedulePushForBlend = (blend: BlendSeasonProfile) => {
    if (onJumpToReminderScheduler) {
      onJumpToReminderScheduler(blend.blendId, blend.blendName);
      return;
    }
    try {
      window.dispatchEvent(
        new CustomEvent('talcha_prefill_seasonal_reminder', {
          detail: { blendId: blend.blendId, blendName: blend.blendName },
        })
      );
      document
        .getElementById('seasonal-push-scheduler-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {}
  };

  const handleRegisterDirectLembrete = async (blend: BlendSeasonProfile) => {
    if (savingLembreteId) return;
    setSavingLembreteId(blend.blendId);
    setLembreteToast(null);
    const primaryMonthIdx =
      blend.peakMonths.includes(focusedMonth)
        ? focusedMonth
        : (blend.peakMonths[0] ?? focusedMonth);
    const mesCanonical = MESES_SAZONALIDADE_PT[primaryMonthIdx] || MESES_SAZONALIDADE_PT[focusedMonth];

    try {
      const created = await registerBlendPushReminderTrigger(
        {
          blendId: blend.blendId,
          blendName: blend.blendName,
          mesSazonalidade: mesCanonical,
          mesSazonalidadeNumero: primaryMonthIdx + 1,
          periodoSazonal: blend.seasonLabel,
          fcmTopic: 'seasonal_stock_restock',
          triggerSource: 'calendario_sazonal',
          establishmentName,
          seasonalWindows,
        },
        {
          uid,
          emailVerified,
          isAdmin,
          establishmentName,
        }
      );
      setLembretesPush((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      const msg = localize(
        `Gatilho de "${blend.blendName}" salvo em lembretes_push (${created.mesSazonalidade}) para Firebase Messaging.`,
        `FCM trigger for "${blend.blendName}" saved to lembretes_push (${created.mesSazonalidade}).`,
        `Disparador de "${blend.blendName}" guardado en lembretes_push (${created.mesSazonalidade}).`
      );
      setLembreteToast({ type: 'success', text: msg });
      onStatusFeedback?.('success', msg);
    } catch (err: any) {
      const msg =
        err?.message && !String(err.message).startsWith('{')
          ? err.message
          : localize(
              'Entre com sua conta Google verificada para salvar em lembretes_push.',
              'Sign in with a verified Google account to register lembretes_push.',
              'Inicia sesión con Google verificado para registrar en lembretes_push.'
            );
      setLembreteToast({ type: 'error', text: msg });
      onStatusFeedback?.('error', msg);
    } finally {
      setSavingLembreteId(null);
    }
  };

  return (
    <section
      id="calendario-sazonal-blends"
      aria-labelledby="heading-calendario-sazonal"
      className={`rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5 ${className}`}
    >
      {/* ── Header & View Controls ─────────────────────────────────────────── */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6E6659] dark:text-[#A89E90]">
            <span className="font-semibold text-[#8B2635] dark:text-[#E88E9B]">
              {localize('Planejamento Sazonal da Carta', 'Seasonal Menu Planning', 'Planificación Estacional')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {selectedCount > 0
                ? localize(
                    `${selectedCount} blends selecionados`,
                    `${selectedCount} selected blends`,
                    `${selectedCount} blends seleccionados`
                  )
                : localize('Curadoria sugerida (prévia)', 'Suggested showcase (preview)', 'Curaduría sugerida')}
            </span>
            {establishmentName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[220px]">{establishmentName}</span>
              </>
            )}
          </div>

          <h3
            id="heading-calendario-sazonal"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] text-balance"
          >
            {localize(
              'Calendário Sazonal dos Blends Selecionados',
              'Seasonal Calendar of Selected Blends',
              'Calendario Estacional de Blends Seleccionados'
            )}
          </h3>
          <p className="text-xs sm:text-sm text-[#6E6659] dark:text-[#A89E90] max-w-3xl leading-relaxed">
            {localize(
              'Descubra em quais meses cada chá da sua carta deve ganhar destaque no salão para atrair clientes e aproveitar o auge de demanda sazonal.',
              'Identify which months each blend on your menu should be prioritized to attract guests and capture peak seasonal demand.',
              'Identifica en qué meses priorizar cada blend en la carta para atraer clientes en el auge de temporada.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Segmented Scope Control */}
          <div
            role="group"
            aria-label={localize('Escopo dos blends no calendário', 'Calendar blend scope', 'Alcance')}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
          >
            <button
              type="button"
              onClick={() => setScopeMode('selected')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                scopeMode === 'selected'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Na Minha Carta', 'In My Menu', 'En Mi Carta')} ({selectedCount > 0 ? selectedCount : Math.min(6, allProfiles.length)})
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all_catalog')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                scopeMode === 'all_catalog'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Catálogo Sazonal', 'Seasonal Catalog', 'Catálogo Estacional')}
            </button>
          </div>

          {/* Optional Carta Dropdown when user has 2+ Cartas */}
          {scopeMode === 'selected' && cartas.length > 1 && (
            <select
              value={selectedCartaFilter}
              onChange={(e) => setSelectedCartaFilter(e.target.value)}
              aria-label={localize('Filtrar por carta salva', 'Filter by saved menu', 'Filtrar por carta')}
              className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635] cursor-pointer"
            >
              <option value="all">
                {localize('Todas as Cartas', 'All Menus', 'Todas las Cartas')} ({cartas.length})
              </option>
              {cartas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || c.nome || c.establishmentName || c.id}
                </option>
              ))}
            </select>
          )}

          {/* Month Priority Toggle */}
          <button
            type="button"
            onClick={() => setOnlyPriorityInFocusedMonth((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              onlyPriorityInFocusedMonth
                ? 'border-[#8B2635] bg-[#8B2635]/10 text-[#8B2635] dark:text-[#E88E9B]'
                : 'border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-[#1E1B18] dark:text-[#FAF8F5]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>
              {onlyPriorityInFocusedMonth
                ? localize(`Só destaques de ${monthShorts[focusedMonth]}`, `Only ${monthShorts[focusedMonth]} priorities`, `Solo ${monthShorts[focusedMonth]}`)
                : localize(`Filtrar ${monthShorts[focusedMonth]}`, `Filter ${monthShorts[focusedMonth]}`, `Filtrar ${monthShorts[focusedMonth]}`)}
            </span>
          </button>
        </div>
      </div>

      {/* Empty-user guidance notice when showing starter showcase */}
      {kpis.showingFallbackShowcase && !loading && (
        <div className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#5C564D] dark:text-[#C7BFB2] space-y-0.5">
            <p className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Prévia baseada nos 6 blends campeões B2B — crie sua carta para personalizar este calendário.',
                'Previewing top 6 B2B blends — build your tea menu to customize this calendar.',
                'Vista previa con los 6 blends B2B clave — crea tu carta para personalizar.'
              )}
            </p>
            <p>
              {localize(
                'Assim que você selecionar ou salvar uma Carta de Chás, os blends reais dela aparecerão automaticamente aqui.',
                'As soon as you select or save a tea menu, its exact blends will populate this seasonal timeline.',
                'En cuanto guardes tu Carta de Té, sus blends aparecerán aquí.'
              )}
            </p>
          </div>
          {onOpenCarta && (
            <button
              type="button"
              onClick={() => onOpenCarta()}
              className="px-3.5 py-2 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>{localize('Montar Carta B2B', 'Build Tea Menu', 'Armar Carta B2B')}</span>
            </button>
          )}
        </div>
      )}

      {/* ── KPI Summary Strip (1px hairline grid, zero nested drop shadows) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#EDE3D5] dark:border-[#2E251D] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#EDE3D5] dark:divide-[#2E251D] bg-[#FAF7F2]/60 dark:bg-[#211C17]/70">
        <div className="p-3.5 space-y-1">
          <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A89E90] block">
            {localize(`Prioridade em ${monthFulls[focusedMonth]}`, `Priority in ${monthFulls[focusedMonth]}`, `Prioridad en ${monthFulls[focusedMonth]}`)}
          </span>
          {loading ? (
            <div className="h-6 w-20 rounded bg-gray-200 dark:bg-neutral-800 animate-pulse" />
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="font-serif-editorial text-2xl font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                {kpis.peakInFocused}
              </span>
              <span className="text-xs text-[#5C564D] dark:text-[#C7BFB2]">
                {kpis.peakInFocused === 1
                  ? localize('blend no auge', 'blend at peak', 'blend en auge')
                  : localize('blends no auge', 'blends at peak', 'blends en auge')}
              </span>
            </div>
          )}
        </div>

        <div className="p-3.5 space-y-1">
          <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A89E90] block">
            {localize('Pré-Safra (Antecipar Estoque)', 'Pre-Season (Stock Prep)', 'Pre-Temporada')}
          </span>
          {loading ? (
            <div className="h-6 w-20 rounded bg-gray-200 dark:bg-neutral-800 animate-pulse" />
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="font-serif-editorial text-2xl font-bold text-[#94621C] dark:text-[#F2C374] tabular-nums">
                {kpis.prepInFocused}
              </span>
              <span className="text-xs text-[#5C564D] dark:text-[#C7BFB2]">
                {localize('blends em preparação', 'blends prepping', 'en preparación')}
              </span>
            </div>
          )}
        </div>

        <div className="p-3.5 space-y-1">
          <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A89E90] block">
            {localize(`Aposta do Mês (${monthShorts[focusedMonth]})`, `Top Focus (${monthShorts[focusedMonth]})`, `Foco (${monthShorts[focusedMonth]})`)}
          </span>
          {loading ? (
            <div className="h-5 w-36 rounded bg-gray-200 dark:bg-neutral-800 animate-pulse" />
          ) : (
            <div className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
              {kpis.topBlendsLabel}
            </div>
          )}
        </div>

        <div className="p-3.5 space-y-1">
          <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A89E90] block">
            {localize('Cobertura Anual da Carta', 'Annual Menu Coverage', 'Cobertura Anual')}
          </span>
          {loading ? (
            <div className="h-6 w-24 rounded bg-gray-200 dark:bg-neutral-800 animate-pulse" />
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="font-serif-editorial text-2xl font-bold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
                {kpis.monthsCovered}/12
              </span>
              <span className="text-xs text-[#5C564D] dark:text-[#C7BFB2]">
                {localize('meses com destaque', 'months highlighted', 'meses destacados')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Main Content Grid: 12-Month Matrix Calendar (Left 8 cols) + Active Blend Inspector (Right 4 cols) ── */}
      {loading ? (
        <div
          role="status"
          aria-label={localize('Carregando calendário sazonal...', 'Loading seasonal calendar...', 'Cargando calendario...')}
          className="h-64 rounded-xl border border-[#EDE3D5] dark:border-[#2E251D] bg-[#FAF7F2]/60 dark:bg-[#221C17]/60 p-4 animate-pulse space-y-3"
        >
          <div className="h-5 w-48 rounded bg-gray-200 dark:bg-neutral-800" />
          <div className="h-10 w-full rounded bg-gray-200 dark:bg-neutral-800" />
          <div className="h-10 w-full rounded bg-gray-200 dark:bg-neutral-800" />
          <div className="h-10 w-full rounded bg-gray-200 dark:bg-neutral-800" />
        </div>
      ) : displayedProfiles.length === 0 ? (
        <div className="talcha-empty-state py-11 px-5 text-center rounded-2xl border border-dashed border-[#D9C8B0] dark:border-[#3A3027] bg-[#FAF7F2]/75 dark:bg-[#1D1813] space-y-4">
          <div className="talcha-empty-icon w-12 h-12 rounded-2xl bg-white dark:bg-[#26201A] border border-[#E5DACB] dark:border-[#3B3229] shadow-sm flex items-center justify-center mx-auto text-[#C68A36]">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                `Sem pico sazonal isolado em ${monthFulls[focusedMonth]}`,
                `No isolated peak in ${monthFulls[focusedMonth]}`,
                `Sin pico estacional aislado en ${monthFulls[focusedMonth]}`
              )}
            </h4>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90] leading-relaxed">
              {localize(
                `Limpe o filtro de ${monthShorts[focusedMonth]} para visualizar toda a carta ou selecione outro mês no calendário.`,
                `Clear the ${monthShorts[focusedMonth]} filter to view the full menu or choose another month.`,
                `Quita el filtro de ${monthShorts[focusedMonth]} para ver toda la carta o elige otro mes.`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyPriorityInFocusedMonth(false)}
            className="talcha-tactile px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer"
          >
            {localize('Exibir Todos os Blends', 'Show All Blends', 'Mostrar Todos')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* ── 12-Month Matrix Timeline ─────────────────────────────────────── */}
          <div className="xl:col-span-8 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              <span>
                {localize(
                  'Clique em qualquer mês para inspecionar prioridades ou em um blend para ver táticas de venda.',
                  'Click any month column to inspect priorities or any blend row for merchandising tips.',
                  'Haz clic en un mes para inspeccionar prioridades o en un blend para ver tácticas.'
                )}
              </span>
              <div className="flex flex-wrap items-center gap-3 font-medium">
                <span className="inline-flex items-center gap-1.5 text-[#8B2635] dark:text-[#F099A5]">
                  <span className="w-3 h-2.5 rounded-xs bg-[#8B2635] inline-block" aria-hidden="true" />
                  <span>{localize('Pico na Carta', 'Peak Priority', 'Prioridad Pico')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#94621C] dark:text-[#F2C374]">
                  <span className="w-3 h-2.5 rounded-xs bg-[#C68A36] inline-block" aria-hidden="true" />
                  <span>{localize('Pré-Safra', 'Pre-Season', 'Pre-Temporada')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#70675A] dark:text-[#9E9487]">
                  <span className="w-3 h-2.5 rounded-xs bg-[#E5DACB] dark:bg-[#3A3027] inline-block" aria-hidden="true" />
                  <span>{localize('Base Contínua', 'Steady Base', 'Base Continua')}</span>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E5DACB] dark:border-[#352C23]">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#FAF7F2] dark:bg-[#221C17] border-b border-[#E5DACB] dark:border-[#352C23]">
                    <th className="py-2.5 px-3 font-semibold text-[#5C564D] dark:text-[#C7BFB2] w-[220px]">
                      {localize('Blend · Categoria', 'Blend · Category', 'Blend · Categoría')}
                    </th>
                    {monthShorts.map((mLabel, mIdx) => {
                      const isTodayMonth = mIdx === currentMonthIdx;
                      const isFocused = mIdx === focusedMonth;
                      return (
                        <th key={mLabel} className="py-1.5 px-1 text-center w-[38px]">
                          <button
                            type="button"
                            onClick={() => setFocusedMonth(mIdx)}
                            title={monthFulls[mIdx]}
                            className={`w-full py-1 px-1 rounded-md text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                              isFocused
                                ? 'bg-[#8B2635] text-white'
                                : isTodayMonth
                                  ? 'bg-[#2E6B34]/15 text-[#235428] dark:text-[#7FE08A]'
                                  : 'text-[#5C564D] dark:text-[#C7BFB2] hover:bg-[#EDE3D5] dark:hover:bg-[#322921]'
                            }`}
                          >
                            {mLabel}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D] bg-white dark:bg-[#1A1613]">
                  {displayedProfiles.map((blend) => {
                    const isActiveRow = inspectedBlend?.blendId === blend.blendId;
                    return (
                      <tr
                        key={blend.blendId}
                        onClick={() => setSelectedBlendId(blend.blendId)}
                        className={`transition-colors cursor-pointer ${
                          isActiveRow
                            ? 'bg-[#FAF4EA] dark:bg-[#271F17]'
                            : 'hover:bg-[#FAF7F2]/75 dark:hover:bg-[#221C17]/75'
                        }`}
                      >
                        <td className="py-2.5 px-3 align-middle">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {blend.imageUrl ? (
                              <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17]">
                                <BlendImageOptimized
                                  src={blend.imageUrl}
                                  alt={blend.blendName}
                                  width={64}
                                  height={64}
                                  wrapperClassName="w-full h-full"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="w-8 h-8 rounded-lg shrink-0 border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] flex items-center justify-center text-[#8B2635] dark:text-[#E88E9B]">
                                <Leaf className="w-3.5 h-3.5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5] truncate max-w-[165px]">
                                {blend.blendName}
                              </div>
                              <div className="text-[11px] text-[#70675A] dark:text-[#9E9487] truncate max-w-[165px]">
                                {blend.category}
                                {blend.isSelectedInCarta
                                  ? ` · ${localize('Na carta', 'In menu', 'En carta')}`
                                  : blend.isSeasonal
                                    ? ` · ${localize('Sazonal', 'Seasonal', 'Estacional')}`
                                    : ''}
                              </div>
                            </div>
                          </div>
                        </td>

                        {blend.monthLevels.map((lvl, mIdx) => {
                          const isColFocused = mIdx === focusedMonth;
                          return (
                            <td
                              key={`${blend.blendId}-${mIdx}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBlendId(blend.blendId);
                                setFocusedMonth(mIdx);
                              }}
                              className={`p-1 text-center align-middle ${
                                isColFocused ? 'bg-[#8B2635]/6 dark:bg-[#8B2635]/14' : ''
                              }`}
                            >
                              {lvl === 'peak' ? (
                                <div
                                  title={`${blend.blendName} · ${monthFulls[mIdx]}: ${localize('Prioridade máxima na carta', 'Peak menu priority', 'Prioridad pico')}`}
                                  className="h-7 rounded-md bg-[#8B2635] text-white text-[10px] font-bold flex items-center justify-center tracking-tight tabular-nums"
                                >
                                  {localize('Pico', 'Peak', 'Pico')}
                                </div>
                              ) : lvl === 'prep' ? (
                                <div
                                  title={`${blend.blendName} · ${monthFulls[mIdx]}: ${localize('Pré-safra · preparar destaque e estoque', 'Pre-season · prepare stock & feature', 'Pre-temporada')}`}
                                  className="h-7 rounded-md bg-[#C68A36]/22 dark:bg-[#C68A36]/30 border border-[#C68A36]/45 text-[#7A4E0F] dark:text-[#F6D392] text-[10px] font-semibold flex items-center justify-center tabular-nums"
                                >
                                  {localize('Prep', 'Prep', 'Prep')}
                                </div>
                              ) : (
                                <div
                                  title={`${blend.blendName} · ${monthFulls[mIdx]}: ${localize('Base contínua na carta', 'Steady menu presence', 'Presencia estable')}`}
                                  className="h-2.5 mx-1 rounded-xs bg-[#E8DFD1] dark:bg-[#332B23]"
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Right Column: Blend Priority & Attraction Playbook Inspector ─── */}
          {inspectedBlend && (
            <aside
              aria-label={localize('Detalhes de priorização do blend', 'Blend prioritization playbook', 'Detalles del blend')}
              className="xl:col-span-4 rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start gap-3 pb-3.5 border-b border-[#E5DACB] dark:border-[#352C23]">
                {inspectedBlend.imageUrl ? (
                  <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613]">
                    <BlendImageOptimized
                      src={inspectedBlend.imageUrl}
                      alt={inspectedBlend.blendName}
                      width={96}
                      height={96}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-xl shrink-0 border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] flex items-center justify-center text-[#8B2635]">
                    <Sun className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                    {inspectedBlend.seasonLabel}
                  </div>
                  <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-snug">
                    {inspectedBlend.blendName}
                  </h4>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                    {inspectedBlend.category} · {inspectedBlend.tempLabel} · {inspectedBlend.marginBadge}
                  </p>
                </div>
              </div>

              {/* Priority window for focused month */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                    {localize(`Status em ${monthFulls[focusedMonth]}`, `Status in ${monthFulls[focusedMonth]}`, `Estado en ${monthFulls[focusedMonth]}`)}
                  </span>
                  <span
                    className={`font-bold ${
                      inspectedBlend.monthLevels[focusedMonth] === 'peak'
                        ? 'text-[#8B2635] dark:text-[#E88E9B]'
                        : inspectedBlend.monthLevels[focusedMonth] === 'prep'
                          ? 'text-[#94621C] dark:text-[#F2C374]'
                          : 'text-[#2E6B34] dark:text-[#7FE08A]'
                    }`}
                  >
                    {inspectedBlend.monthLevels[focusedMonth] === 'peak'
                      ? localize('Prioridade Máxima na Carta', 'Peak Menu Priority', 'Prioridad Máxima')
                      : inspectedBlend.monthLevels[focusedMonth] === 'prep'
                        ? localize('Pré-Safra · Preparar Campanha', 'Pre-Season · Prepare Promo', 'Pre-Temporada')
                        : localize('Presença Estável na Carta', 'Steady Menu Presence', 'Presencia Estable')}
                  </span>
                </div>

                <div className="text-[11px] text-[#5C564D] dark:text-[#C7BFB2] tabular-nums">
                  <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {localize('Melhores meses para priorizar:', 'Best months to prioritize:', 'Mejores meses para priorizar:')}{' '}
                  </span>
                  {inspectedBlend.peakMonths.map((m) => monthFulls[m]).join(', ')}
                </div>

                {inspectedBlend.firestoreWindow?.isSeasonal && (
                  <div className="text-[11px] text-[#235428] dark:text-[#7FE08A] tabular-nums">
                    {localize('Janela oficial Firestore:', 'Firestore seasonal window:', 'Ventana Firestore:')}{' '}
                    {inspectedBlend.firestoreWindow.startDate.split('-').reverse().join('/')} –{' '}
                    {inspectedBlend.firestoreWindow.endDate.split('-').reverse().join('/')}
                  </div>
                )}
              </div>

              {/* Actionable Hospitality Playbook */}
              <div className="pt-3 border-t border-[#E5DACB] dark:border-[#352C23] space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                  <Sparkles className="w-3.5 h-3.5 text-[#C68A36] shrink-0" />
                  <span>{localize('Como Atrair Clientes neste Período', 'How to Attract Guests', 'Cómo Atraer Clientes')}</span>
                </div>
                <p className="text-[#4F4840] dark:text-[#D5CEC3] leading-relaxed">
                  {inspectedBlend.attractionHeadline[language]}
                </p>
                <p className="text-[#6E6659] dark:text-[#A89E90] leading-relaxed">
                  <span className="font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                    {localize('Ação recomendada:', 'Recommended action:', 'Acción recomendada:')}{' '}
                  </span>
                  {inspectedBlend.attractionAction[language]}
                </p>
                <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                  <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {localize('Harmonização base:', 'Base pairing:', 'Maridaje base:')}{' '}
                  </span>
                  {inspectedBlend.pairingHighlight}
                </p>
              </div>

              {inspectedBlend.selectedInCartas.length > 0 && (
                <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] pt-2 border-t border-[#E5DACB] dark:border-[#352C23]">
                  <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                    {localize('Presente em:', 'Featured in:', 'Presente en:')}{' '}
                  </span>
                  {inspectedBlend.selectedInCartas.slice(0, 3).join(' · ')}
                </div>
              )}

              {/* Functional CTAs */}
              {(() => {
                const targetIdx = inspectedBlend.peakMonths.includes(focusedMonth)
                  ? focusedMonth
                  : (inspectedBlend.peakMonths[0] ?? focusedMonth);
                const targetMonthShort = monthShorts[targetIdx] || monthShorts[focusedMonth];
                const isSavingTrigger = savingLembreteId === inspectedBlend.blendId;
                const isSavedInFirestore = lembretesPush.some(
                  (item) => item.blendId === inspectedBlend.blendId
                );

                return (
                  <div className="pt-2 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        id="calendario-blend-register-lembrete-btn"
                        disabled={isSavingTrigger}
                        onClick={() => handleRegisterDirectLembrete(inspectedBlend)}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 ${
                          isSavedInFirestore
                            ? 'bg-[#2E6B34] hover:bg-[#235428] text-white'
                            : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                        }`}
                      >
                        {isSavedInFirestore ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <BellRing className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {isSavingTrigger
                            ? localize('Registrando...', 'Saving...', 'Guardando...')
                            : isSavedInFirestore
                              ? localize(
                                  `Push Ativo · ${targetMonthShort}`,
                                  `Push Set · ${targetMonthShort}`,
                                  `Push Activo · ${targetMonthShort}`
                                )
                              : localize(
                                  `Lembrete Push (${targetMonthShort})`,
                                  `Push Trigger (${targetMonthShort})`,
                                  `Alerta Push (${targetMonthShort})`
                                )}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSchedulePushForBlend(inspectedBlend)}
                        className="px-3 py-2 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#8B2635]" />
                        <span>{localize('Agendar Data', 'Schedule Date', 'Programar Fecha')}</span>
                      </button>

                      {onOpenCarta && (
                        <button
                          type="button"
                          onClick={() => onOpenCarta()}
                          className="px-3 py-2 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                        >
                          <PencilLine className="w-3.5 h-3.5 text-[#8B2635]" />
                          <span>{localize('Editar na Carta', 'Edit in Menu', 'Editar en Carta')}</span>
                        </button>
                      )}
                    </div>

                    {lembreteToast && (
                      <div
                        role="status"
                        className={`px-3 py-2 rounded-lg border text-[11px] font-medium ${
                          lembreteToast.type === 'success'
                            ? 'border-[#CFE3D2] dark:border-[#2C492E] bg-[#F4FAF5] dark:bg-[#19281B] text-[#235428] dark:text-[#7FE08A]'
                            : 'border-[#8B2635]/30 bg-[#FDF2F4] dark:bg-[#2B161A] text-[#8B2635] dark:text-[#F4A2AE]'
                        }`}
                      >
                        {lembreteToast.text}
                      </div>
                    )}
                  </div>
                );
              })()}
            </aside>
          )}
        </div>
      )}

      {/* ── Bottom Recharts Bar Chart: Mensal Priority Intensity Across the Year ── */}
      {!loading && monthlyChartData.length > 0 && (
        <div className="pt-4 border-t border-[#EDE3D5] dark:border-[#2E251D] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
              <h4 className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Concentração Mensal de Destaques Sazonais (Jan – Dez)',
                  'Monthly Seasonal Highlight Intensity (Jan – Dec)',
                  'Concentración Mensual de Destacados (Ene – Dic)'
                )}
              </h4>
            </div>
            <span className="text-[11px] text-[#70675A] dark:text-[#A89E90] tabular-nums inline-flex items-center gap-1">
              <span>{localize(`Mês em foco: ${monthFulls[focusedMonth]}`, `Focused month: ${monthFulls[focusedMonth]}`, `Mes enfocado: ${monthFulls[focusedMonth]}`)}</span>
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>

          <div className="h-44 w-full min-w-0">
            <ResponsiveContainer width="100%" height={172}>
              <BarChart
                data={monthlyChartData}
                margin={{ top: 8, right: 8, left: -18, bottom: 2 }}
                onClick={(state: any) => {
                  const idx = state?.activePayload?.[0]?.payload?.monthIndex;
                  if (typeof idx === 'number') setFocusedMonth(idx);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(198, 138, 54, 0.2)" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fill: '#70675A' }}
                  axisLine={{ stroke: '#DFD2BF' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#70675A' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(139, 38, 53, 0.06)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0]?.payload;
                    if (!pt) return null;
                    return (
                      <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3 py-2 text-xs shadow-sm space-y-1 max-w-[240px]">
                        <div className="font-bold text-[#8B2635] dark:text-[#E88E9B]">
                          {pt.monthFull}
                        </div>
                        <div className="tabular-nums text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize('Blends em pico:', 'Peak blends:', 'Blends en pico:')}{' '}
                          <span className="font-bold">{pt.peakCount}</span>
                          {' · '}
                          {localize('Pré-safra:', 'Pre-season:', 'Pre-temp:')}{' '}
                          <span className="font-bold">{pt.prepCount}</span>
                        </div>
                        {Array.isArray(pt.peakNames) && pt.peakNames.length > 0 && (
                          <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] pt-1 border-t border-[#EDE3D5] dark:border-[#2E251D]">
                            {pt.peakNames.slice(0, 4).join(', ')}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="peakCount"
                  stackId="a"
                  name={localize('Pico na Carta', 'Peak Priority', 'Prioridad Pico')}
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                >
                  {monthlyChartData.map((entry) => (
                    <Cell
                      key={`peak-${entry.monthIndex}`}
                      fill={entry.monthIndex === focusedMonth ? '#8B2635' : '#A94956'}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="prepCount"
                  stackId="a"
                  name={localize('Pré-Safra', 'Pre-Season', 'Pre-Temporada')}
                  fill="#C68A36"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
