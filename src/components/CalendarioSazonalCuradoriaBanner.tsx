/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  ChevronRight,
  Coffee,
  Filter,
  Leaf,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  subscribeSeasonalCatalog,
  type SeasonalBlendWindow,
} from '../services/seasonalRemindersService';
import CalendarioAnualModal from './CalendarioAnualModal';

export interface CuradoriaSeasonalBlendInput {
  id: string;
  name: string;
  category?: string;
  categoryLabel?: string;
  type?: string;
  headline?: string;
  profileHeadline?: string;
  pairings?: string;
  foodPairings?: string[];
  ritual?: string;
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
  };
  image?: string;
  imageUrl?: string;
  badge?: string;
  keyIngredient?: string;
  ingredients?: string[];
}

export type CuradoriaSeasonId = 'verao' | 'outono' | 'inverno' | 'primavera';

export interface CuradoriaSeasonOption {
  id: CuradoriaSeasonId;
  months: number[];
  centerMonth: number;
  labelPt: string;
  labelEn: string;
  labelEs: string;
  rangePt: string;
  rangeEn: string;
  rangeEs: string;
}

export const CURADORIA_SEASONS: CuradoriaSeasonOption[] = [
  {
    id: 'verao',
    months: [11, 0, 1],
    centerMonth: 0,
    labelPt: 'Verão',
    labelEn: 'Summer',
    labelEs: 'Verano',
    rangePt: 'Dez – Fev',
    rangeEn: 'Dec – Feb',
    rangeEs: 'Dic – Feb',
  },
  {
    id: 'outono',
    months: [2, 3, 4],
    centerMonth: 3,
    labelPt: 'Outono',
    labelEn: 'Autumn',
    labelEs: 'Otoño',
    rangePt: 'Mar – Mai',
    rangeEn: 'Mar – May',
    rangeEs: 'Mar – May',
  },
  {
    id: 'inverno',
    months: [5, 6, 7],
    centerMonth: 6,
    labelPt: 'Inverno',
    labelEn: 'Winter',
    labelEs: 'Invierno',
    rangePt: 'Jun – Ago',
    rangeEn: 'Jun – Aug',
    rangeEs: 'Jun – Ago',
  },
  {
    id: 'primavera',
    months: [8, 9, 10],
    centerMonth: 9,
    labelPt: 'Primavera',
    labelEn: 'Spring',
    labelEs: 'Primavera',
    rangePt: 'Set – Nov',
    rangeEn: 'Sep – Nov',
    rangeEs: 'Sep – Nov',
  },
];

export function getSeasonForMonth(monthIndex: number): CuradoriaSeasonId {
  const m = ((monthIndex % 12) + 12) % 12;
  if (m === 11 || m === 0 || m === 1) return 'verao';
  if (m >= 2 && m <= 4) return 'outono';
  if (m >= 5 && m <= 7) return 'inverno';
  return 'primavera';
}

export interface CalendarioSazonalCuradoriaBannerProps {
  blends: CuradoriaSeasonalBlendInput[];
  activeBlendFilter?: string;
  selectedBlendNamesInCarta?: string[];
  language?: 'pt' | 'en' | 'es';
  selectedMonth?: number;
  onSelectMonthChange?: (monthIndex: number) => void;
  onFilterBlendInCatalog?: (blend: CuradoriaSeasonalBlendInput) => void;
  onClearFilter?: () => void;
  onAddBlendToCarta?: (blend: CuradoriaSeasonalBlendInput) => void;
  onOpenPushConfig?: (blend?: CuradoriaSeasonalBlendInput) => void;
  className?: string;
}

interface MonthMeta {
  short: string;
  full: string;
  seasonTag: string;
}

const MONTHS_PT: MonthMeta[] = [
  { short: 'Jan', full: 'Janeiro', seasonTag: 'Verão · Iced Teas' },
  { short: 'Fev', full: 'Fevereiro', seasonTag: 'Verão · Refrescantes' },
  { short: 'Mar', full: 'Março', seasonTag: 'Fim de Verão · Transição' },
  { short: 'Abr', full: 'Abril', seasonTag: 'Outono · Equilíbrio' },
  { short: 'Mai', full: 'Maio', seasonTag: 'Outono · Quentes & Chai' },
  { short: 'Jun', full: 'Junho', seasonTag: 'Inverno · Encorpados' },
  { short: 'Jul', full: 'Julho', seasonTag: 'Inverno · Alta Extração' },
  { short: 'Ago', full: 'Agosto', seasonTag: 'Inverno · Conforto' },
  { short: 'Set', full: 'Setembro', seasonTag: 'Primavera · Florais' },
  { short: 'Out', full: 'Outubro', seasonTag: 'Primavera · Safra Verde' },
  { short: 'Nov', full: 'Novembro', seasonTag: 'Pré-Verão · Botânicos' },
  { short: 'Dez', full: 'Dezembro', seasonTag: 'Verão · Festas & Carta' },
];

const MONTHS_EN: MonthMeta[] = [
  { short: 'Jan', full: 'January', seasonTag: 'Summer · Iced Teas' },
  { short: 'Feb', full: 'February', seasonTag: 'Summer · Refreshing' },
  { short: 'Mar', full: 'March', seasonTag: 'Late Summer · Balance' },
  { short: 'Apr', full: 'April', seasonTag: 'Autumn · Transition' },
  { short: 'May', full: 'May', seasonTag: 'Autumn · Spiced & Warm' },
  { short: 'Jun', full: 'June', seasonTag: 'Winter · Full-Bodied' },
  { short: 'Jul', full: 'July', seasonTag: 'Winter · Rich Infusions' },
  { short: 'Aug', full: 'August', seasonTag: 'Winter · Comfort' },
  { short: 'Sep', full: 'September', seasonTag: 'Spring · Floral Harvest' },
  { short: 'Oct', full: 'October', seasonTag: 'Spring · Botanical Green' },
  { short: 'Nov', full: 'November', seasonTag: 'Early Summer · Botanical' },
  { short: 'Dez'.replace('Dez', 'Dec'), full: 'December', seasonTag: 'Festive · Tea Pairing' },
];

const MONTHS_ES: MonthMeta[] = [
  { short: 'Ene', full: 'Enero', seasonTag: 'Verano · Tés Fríos' },
  { short: 'Feb', full: 'Febrero', seasonTag: 'Verano · Refrescantes' },
  { short: 'Mar', full: 'Marzo', seasonTag: 'Fin de Verano · Balance' },
  { short: 'Abr', full: 'Abril', seasonTag: 'Otoño · Transición' },
  { short: 'May', full: 'Mayo', seasonTag: 'Otoño · Especiados' },
  { short: 'Jun', full: 'Junio', seasonTag: 'Invierno · Intensos' },
  { short: 'Jul', full: 'Julio', seasonTag: 'Invierno · Confort' },
  { short: 'Ago', full: 'Agosto', seasonTag: 'Invierno · Infusión Cálida' },
  { short: 'Sep', full: 'Septiembre', seasonTag: 'Primavera · Florales' },
  { short: 'Oct', full: 'Octubre', seasonTag: 'Primavera · Té Verde' },
  { short: 'Nov', full: 'Noviembre', seasonTag: 'Pre-Verano · Botánicos' },
  { short: 'Dic', full: 'Diciembre', seasonTag: 'Verano · Fiestas y Carta' },
];

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugText(value: unknown): string {
  return normalizeText(value).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function parseFirestoreMonths(startDate?: string, endDate?: string): number[] | null {
  const sm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate || '');
  const em = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate || '');
  if (!sm || !em) return null;
  const startMonth = Number(sm[2]) - 1;
  const endMonth = Number(em[2]) - 1;
  const totalSpan = (Number(em[1]) - Number(sm[1])) * 12 + (endMonth - startMonth);
  if (totalSpan < 0 || totalSpan > 24) return null;
  const months: number[] = [];
  const cap = Math.min(11, totalSpan + 1);
  for (let i = 0; i < cap; i++) {
    const idx = (startMonth + i) % 12;
    if (!months.includes(idx)) months.push(idx);
  }
  return months.length > 0 ? months : null;
}

interface ResolvedCuradoriaSeason {
  blend: CuradoriaSeasonalBlendInput;
  peakMonths: number[];
  prepMonths: number[];
  seasonLabel: string;
  curationReason: string;
  pairingSummary: string;
  imageUrl: string;
  isFirestoreSeasonal: boolean;
}

export function resolveBlendCurationSeason(
  blend: CuradoriaSeasonalBlendInput,
  seasonalWindow: SeasonalBlendWindow | undefined,
  lang: 'pt' | 'en' | 'es' = 'pt'
): ResolvedCuradoriaSeason {
  const localize = (pt: string, en: string, es: string) =>
    lang === 'en' ? en : lang === 'es' ? es : pt;

  const ingredients = Array.isArray(blend.ingredients) ? blend.ingredients.join(' ') : '';
  const pairings =
    blend.pairings ||
    (Array.isArray(blend.foodPairings) ? blend.foodPairings.join(', ') : '') ||
    blend.headline ||
    blend.profileHeadline ||
    '';

  const hay = normalizeText(
    `${blend.id} ${blend.name} ${blend.categoryLabel || blend.category || ''} ${blend.type || ''} ${
      blend.headline || blend.profileHeadline || ''
    } ${blend.keyIngredient || ''} ${ingredients} ${pairings}`
  );

  let peakMonths: number[] = [0, 2, 4, 6, 8, 10];
  let seasonLabel = localize(
    'Clássico Anual · Base da Carta',
    'Year-Round Signature · Core Menu',
    'Clásico Anual · Base de Carta'
  );
  let curationReason = localize(
    'Âncora versátil de alta margem para abrir o serviço em qualquer estação.',
    'Versatile high-margin anchor for steady table service across seasons.',
    'Ancla versátil de alto margen para servicio continuo todo el año.'
  );

  if (hay.includes('cherry') || hay.includes('cerej') || hay.includes('jasmim') || hay.includes('floral') || hay.includes('rosa') || hay.includes('verde')) {
    peakMonths = [8, 9, 10, 11, 2];
    seasonLabel = localize(
      'Primavera & Brunchs · Notas Florais',
      'Spring & Brunch · Floral Notes',
      'Primavera y Brunch · Notas Florales'
    );
    curationReason = localize(
      'Priorize na curadoria de primavera e pratos leves pela delicadeza floral no aroma e frescor em salão.',
      'Prioritize in spring curations and light seafood/brunch courses for delicate floral aroma.',
      'Priorice en primavera y platos ligeros por su frescura vegetal y aroma floral.'
    );
  } else if (
    hay.includes('gengibre') ||
    hay.includes('hibisc') ||
    hay.includes('hortela') ||
    hay.includes('menta') ||
    hay.includes('frutas') ||
    hay.includes('vermelho') ||
    hay.includes('fresh') ||
    hay.includes('citric')
  ) {
    peakMonths = [0, 1, 2, 3, 10, 11];
    seasonLabel = localize(
      'Verão & Pós-Refeição · Digestivo / Gelado',
      'Summer & Digestif · Iced & Refreshing',
      'Verano y Digestivo · Helado y Refrescante'
    );
    curationReason = localize(
      'Destaque em dias quentes como iced tea botânico e digestivo refrescante de alta saída no almoço.',
      'Feature on warm days as an iced botanical signature and high-velocity lunch digestif.',
      'Destaque en días cálidos como té helado botánico y digestivo refrescante de almuerzo.'
    );
  } else if (
    hay.includes('amendoa') ||
    hay.includes('canela') ||
    hay.includes('masala') ||
    hay.includes('chai') ||
    hay.includes('cacau') ||
    hay.includes('maca') ||
    hay.includes('sobremesa')
  ) {
    peakMonths = [4, 5, 6, 7, 8];
    seasonLabel = localize(
      'Outono/Inverno · Conforto & Confeitaria',
      'Autumn/Winter · Comfort & Patisserie',
      'Otoño/Invierno · Confort y Repostería'
    );
    curationReason = localize(
      'Prioridade nos meses frios para harmonizar com tortas quentes, chocolates e chá da tarde.',
      'Top priority during cooler months alongside warm pastries, chocolates, and afternoon tea.',
      'Prioridad en meses fríos para maridar con pastelería tibia y chocolate.'
    );
  } else if (hay.includes('earl grey') || hay.includes('bergamota') || hay.includes('preto') || hay.includes('assam')) {
    peakMonths = [3, 4, 5, 6, 7, 9];
    seasonLabel = localize(
      'Outono & Salão Gourmet · Cítrico Encorpado',
      'Autumn & Fine Dining · Citrus Black Tea',
      'Otoño y Alta Cocina · Cítrico Intenso'
    );
    curationReason = localize(
      'Líder de giro em cartas gastronômicas para equilibrar carnes grelhadas, queijos curados e brunchs.',
      'Menu anchor for balancing grilled meats, aged cheeses, and specialty brunch pairings.',
      'Líder de rotación para equilibrar carnes, quesos curados y brunch.'
    );
  }

  let isFirestoreSeasonal = false;
  if (seasonalWindow?.isSeasonal) {
    const fwMonths = parseFirestoreMonths(seasonalWindow.startDate, seasonalWindow.endDate);
    if (fwMonths) {
      peakMonths = fwMonths;
      isFirestoreSeasonal = true;
    }
    if (seasonalWindow.seasonLabel) {
      seasonLabel = seasonalWindow.seasonLabel;
      isFirestoreSeasonal = true;
    }
    if (seasonalWindow.notes) {
      curationReason = seasonalWindow.notes;
    }
  }

  const prepMonths: number[] = [];
  for (const m of peakMonths) {
    const prev = (m + 11) % 12;
    if (!peakMonths.includes(prev) && !prepMonths.includes(prev)) {
      prepMonths.push(prev);
    }
  }

  const imageUrl =
    blend.image ||
    blend.imageUrl ||
    seasonalWindow?.imageUrl ||
    '/assets/creamearlgrey-yC8DmIAI.jpg';

  return {
    blend,
    peakMonths,
    prepMonths,
    seasonLabel,
    curationReason,
    pairingSummary: pairings,
    imageUrl,
    isFirestoreSeasonal,
  };
}

export function matchesBlendSeasonalPeriod(
  blend: CuradoriaSeasonalBlendInput,
  seasonalWindow: SeasonalBlendWindow | undefined,
  selection:
    | { mode: 'month' | 'current'; monthIndex: number }
    | { mode: 'season'; seasonId: CuradoriaSeasonId },
  lang: 'pt' | 'en' | 'es' = 'pt'
): { isRecommended: boolean; resolved: ResolvedCuradoriaSeason } {
  const resolved = resolveBlendCurationSeason(blend, seasonalWindow, lang);
  if (selection.mode === 'season') {
    const seasonObj = CURADORIA_SEASONS.find((s) => s.id === selection.seasonId) || CURADORIA_SEASONS[0];
    const overlapCount = resolved.peakMonths.filter((m) => seasonObj.months.includes(m)).length;
    const isRecommended = resolved.isFirestoreSeasonal
      ? overlapCount >= 1
      : overlapCount >= 2;
    return { isRecommended, resolved };
  }
  return {
    isRecommended: resolved.peakMonths.includes(selection.monthIndex),
    resolved,
  };
}

export default function CalendarioSazonalCuradoriaBanner({
  blends,
  activeBlendFilter = '',
  selectedBlendNamesInCarta = [],
  language = 'pt',
  selectedMonth: controlledMonth,
  onSelectMonthChange,
  onFilterBlendInCatalog,
  onClearFilter,
  onAddBlendToCarta,
  onOpenPushConfig,
  className = '',
}: CalendarioSazonalCuradoriaBannerProps) {
  const now = useMemo(() => new Date(), []);
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const [internalMonth, setInternalMonth] = useState<number>(currentMonth);
  const selectedMonth =
    typeof controlledMonth === 'number' && controlledMonth >= 0 && controlledMonth <= 11
      ? controlledMonth
      : internalMonth;
  const handleSelectMonth = (nextMonth: number) => {
    setInternalMonth(nextMonth);
    onSelectMonthChange?.(nextMonth);
  };
  const [seasonalWindows, setSeasonalWindows] = useState<SeasonalBlendWindow[]>([]);
  const [annualModalOpen, setAnnualModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const onOpenAnnual = () => setAnnualModalOpen(true);
    window.addEventListener('talcha_open_calendario_anual_modal', onOpenAnnual);
    return () => {
      window.removeEventListener('talcha_open_calendario_anual_modal', onOpenAnnual);
    };
  }, []);

  const localize = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  useEffect(() => {
    const unsub = subscribeSeasonalCatalog(
      blends as Array<{ id?: string; name?: string; [k: string]: any }>,
      (windows) => {
        setSeasonalWindows(windows);
        try {
          (globalThis as any).__TALCHA_SEASONAL_WINDOWS__ = windows;
          window.dispatchEvent(
            new CustomEvent('talcha_seasonal_catalog_updated', { detail: windows })
          );
        } catch {}
      }
    );
    return () => {
      try {
        unsub?.();
      } catch {}
    };
  }, [blends]);

  const monthsMeta = language === 'en' ? MONTHS_EN : language === 'es' ? MONTHS_ES : MONTHS_PT;

  const seasonalByKey = useMemo(() => {
    const map = new Map<string, SeasonalBlendWindow>();
    for (const w of seasonalWindows) {
      if (w.blendId) map.set(slugText(w.blendId), w);
      if (w.blendName) map.set(slugText(w.blendName), w);
    }
    return map;
  }, [seasonalWindows]);

  const resolvedBlends = useMemo(() => {
    return (blends || []).map((blend) => {
      const win =
        seasonalByKey.get(slugText(blend.id)) ||
        seasonalByKey.get(slugText(blend.name));
      return resolveBlendCurationSeason(blend, win, language);
    });
  }, [blends, seasonalByKey, language]);

  const countsByMonth = useMemo(() => {
    return monthsMeta.map((_, mIdx) => {
      const peakCount = resolvedBlends.filter((rb) => rb.peakMonths.includes(mIdx)).length;
      return peakCount;
    });
  }, [monthsMeta, resolvedBlends]);

  const prioritizedForMonth = useMemo(() => {
    const peaks = resolvedBlends.filter((rb) => rb.peakMonths.includes(selectedMonth));
    if (peaks.length > 0) return peaks;
    return resolvedBlends.slice(0, Math.min(3, resolvedBlends.length));
  }, [resolvedBlends, selectedMonth]);

  const prepForMonth = useMemo(() => {
    return resolvedBlends.filter(
      (rb) => !rb.peakMonths.includes(selectedMonth) && rb.prepMonths.includes(selectedMonth)
    );
  }, [resolvedBlends, selectedMonth]);

  const activeMonthInfo = monthsMeta[selectedMonth] || monthsMeta[0];
  const isViewingCurrentMonth = selectedMonth === currentMonth;

  const normalizedSelectedNames = useMemo(
    () => new Set(selectedBlendNamesInCarta.map((n) => normalizeText(n))),
    [selectedBlendNamesInCarta]
  );

  if (!blends || blends.length === 0) return null;

  return (
    <>
    <section
      id="curadoria-calendario-sazonal"
      aria-label={localize(
        'Calendário sazonal de blends para curadoria da carta',
        'Seasonal blend calendar for tea menu curation',
        'Calendario estacional de blends para curaduría'
      )}
      className={`rounded-2xl bg-white dark:bg-[#151310] border border-[#E5DACB] dark:border-[#332D26] shadow-xs overflow-hidden ${className}`}
    >
      {/* Top Typographic Header */}
      <div className="px-5 py-4 sm:px-6 border-b border-[#EFE7DA] dark:border-[#2B251F] bg-[#FAF7F2]/75 dark:bg-[#1B1814] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>
              {localize(
                'Calendário Sazonal · Curadoria da Carta',
                'Seasonal Calendar · Menu Curation',
                'Calendario Estacional · Curaduría'
              )}
            </span>
            <span aria-hidden="true" className="text-[#C68A36]">·</span>
            <span className="text-[#6E6559] dark:text-[#A8A095] tabular-nums">
              {isViewingCurrentMonth
                ? localize(
                    `Mês Atual: ${activeMonthInfo.full} ${currentYear}`,
                    `Current Month: ${activeMonthInfo.full} ${currentYear}`,
                    `Mes Actual: ${activeMonthInfo.full} ${currentYear}`
                  )
                : `${activeMonthInfo.full} ${currentYear}`}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mt-1">
            <h4 className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tracking-tight">
              {localize(
                `Blends Prioritários em ${activeMonthInfo.full}`,
                `Priority Blends for ${activeMonthInfo.full}`,
                `Blends Prioritarios en ${activeMonthInfo.full}`
              )}
            </h4>
            <span className="text-xs font-medium text-[#2E6B34] dark:text-[#76DB83] tabular-nums">
              {activeMonthInfo.seasonTag} · {prioritizedForMonth.length}{' '}
              {prioritizedForMonth.length === 1
                ? localize('blend em destaque', 'featured blend', 'blend destacado')
                : localize('blends em destaque', 'featured blends', 'blends destacados')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={() => handleSelectMonth(currentMonth)}
              className="px-3 py-1.5 rounded-lg border border-[#C68A36] bg-[#FAF5EB] dark:bg-[#241D15] text-[#8B2635] dark:text-[#F3D78E] text-xs font-semibold hover:bg-[#F3E9D6] dark:hover:bg-[#2F251A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {localize('Voltar ao Mês Atual', 'Jump to Current Month', 'Volver al Mes Actual')}
            </button>
          )}
          {activeBlendFilter && onClearFilter && (
            <button
              type="button"
              onClick={onClearFilter}
              className="px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#201D19] text-[#5C564D] dark:text-[#C2B8AA] text-xs font-semibold hover:border-[#8B2635] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {localize('Mostrar Todos na Grade', 'Show Full Grid', 'Mostrar Todos')}
            </button>
          )}
          <button
            id="btn-abrir-calendario-anual"
            type="button"
            onClick={() => setAnnualModalOpen(true)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>
              {localize('Calendário Anual', 'Annual Calendar', 'Calendario Anual')}
            </span>
          </button>
          {onOpenPushConfig && (
            <button
              type="button"
              onClick={() => onOpenPushConfig(prioritizedForMonth[0]?.blend)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#201D19] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
              <span>
                {localize(
                  'Alertas Push Sazonais',
                  'Seasonal Push Alerts',
                  'Alertas Push Estacionales'
                )}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 12-Month Interactive Strip */}
      <div className="px-5 py-3.5 sm:px-6 border-b border-[#EFE7DA] dark:border-[#2B251F] bg-[#FCFBF8] dark:bg-[#13110E]">
        <div
          role="tablist"
          aria-label={localize('Meses do calendário sazonal', 'Seasonal calendar months', 'Meses del calendario')}
          className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5"
        >
          {monthsMeta.map((m, idx) => {
            const isSelected = idx === selectedMonth;
            const isCurrent = idx === currentMonth;
            const count = countsByMonth[idx] || 0;
            return (
              <button
                key={m.short}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectMonth(idx)}
                className={`relative px-2 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[54px] ${
                  isSelected
                    ? 'bg-[#8B2635] border-[#8B2635] text-white shadow-xs'
                    : isCurrent
                    ? 'bg-[#FAF5EB] dark:bg-[#231C15] border-[#C68A36] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#8B2635]'
                    : 'bg-white dark:bg-[#1A1714] border-[#E5DDD0] dark:border-[#2E2822] text-[#4F473C] dark:text-[#C2B8AA] hover:border-[#8B2635]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span className="text-xs font-bold tabular-nums">{m.short}</span>
                  {isCurrent && (
                    <span
                      className={`text-[9px] font-bold uppercase tracking-wider ${
                        isSelected ? 'text-[#F3D78E]' : 'text-[#8B2635] dark:text-[#F3D78E]'
                      }`}
                    >
                      {localize('Hoje', 'Now', 'Hoy')}
                    </span>
                  )}
                </div>
                <div
                  className={`text-[10px] tabular-nums mt-1 ${
                    isSelected ? 'text-white/90' : 'text-[#70675A] dark:text-[#9E9589]'
                  }`}
                >
                  {count} {localize('alta', 'peak', 'alta')}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prioritized Blends for the Selected Month */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {prioritizedForMonth.map((item) => {
            const blend = item.blend;
            const isFiltered =
              activeBlendFilter &&
              normalizeText(activeBlendFilter) === normalizeText(blend.name);
            const isInCarta = normalizedSelectedNames.has(normalizeText(blend.name));
            const categoryText =
              blend.categoryLabel || blend.category || localize('Curadoria Talchá', 'Talchá Curation', 'Curaduría Talchá');
            const ritualText =
              blend.ritual ||
              (blend.brewGuide?.tempC
                ? `${blend.brewGuide.tempC} · ${blend.brewGuide.infusionTime || '3 min'}`
                : '');

            return (
              <div
                key={blend.id}
                className={`rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                  isFiltered
                    ? 'border-[#8B2635] bg-[#8B2635]/[0.04] dark:bg-[#8B2635]/15'
                    : 'border-[#E6DDD0] dark:border-[#322C25] bg-[#FAF8F5] dark:bg-[#1B1814] hover:border-[#C68A36]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#E5DACB] dark:border-[#38312A] bg-white dark:bg-[#12100E] shrink-0">
                      <img
                        src={item.imageUrl}
                        alt={blend.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#76DB83]">
                        {isViewingCurrentMonth ? (
                          <Sun className="w-3 h-3 shrink-0" />
                        ) : (
                          <Leaf className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate">
                          {isViewingCurrentMonth
                            ? localize('Prioridade do Mês', 'Top Priority Now', 'Prioridad del Mes')
                            : localize(`Em Alta · ${activeMonthInfo.short}`, `Peak · ${activeMonthInfo.short}`, `Pico · ${activeMonthInfo.short}`)}
                        </span>
                        {item.isFirestoreSeasonal && (
                          <span className="text-[#8B2635] dark:text-[#E88E9B]">· Sazonal</span>
                        )}
                      </div>
                      <h5 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate mt-0.5">
                        {blend.name}
                      </h5>
                      <div className="text-[11px] text-[#70675A] dark:text-[#A8A095] truncate">
                        {categoryText}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#453F36] dark:text-[#D4CCC0] leading-relaxed">
                    {item.curationReason}
                  </p>

                  <div className="pt-2 border-t border-[#EAE1D3] dark:border-[#2C2620] space-y-1 text-[11px] text-[#5C554B] dark:text-[#A8A095]">
                    <div className="truncate">
                      <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                        {localize('Janela:', 'Window:', 'Ventana:')}
                      </strong>{' '}
                      {item.seasonLabel}
                    </div>
                    {ritualText && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Coffee className="w-3 h-3 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                        <span>{ritualText}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE1D3] dark:border-[#2C2620]">
                  {onFilterBlendInCatalog && (
                    <button
                      type="button"
                      onClick={() => onFilterBlendInCatalog(blend)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isFiltered
                          ? 'bg-[#8B2635] text-white'
                          : 'bg-white dark:bg-[#231F1A] border border-[#DDD5C7] dark:border-[#383229] text-[#8B2635] dark:text-[#E88E9B] hover:border-[#8B2635]'
                      }`}
                    >
                      <Filter className="w-3 h-3 shrink-0" />
                      <span>
                        {isFiltered
                          ? localize('Filtrado na Grade', 'Filtered Below', 'Filtrado Abajo')
                          : localize('Destacar na Grade', 'Highlight Blend', 'Ver en Catálogo')}
                      </span>
                    </button>
                  )}

                  {onAddBlendToCarta && (
                    <button
                      type="button"
                      onClick={() => onAddBlendToCarta(blend)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isInCarta
                          ? 'bg-[#2E6B34]/15 text-[#2E6B34] dark:text-[#76DB83] border border-[#2E6B34]/30'
                          : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                      }`}
                    >
                      {!isInCarta && <Plus className="w-3 h-3 shrink-0" />}
                      <span>
                        {isInCarta
                          ? localize('Na Carta', 'In Menu', 'En Carta')
                          : localize('Incluir na Carta', 'Add to Menu', 'Incluir en Carta')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Upcoming Prep Row (Anticipation for next month) */}
        {prepForMonth.length > 0 && (
          <div className="pt-3 border-t border-[#EFE7DA] dark:border-[#2B251F] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5C554B] dark:text-[#A8A095]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-[#8B2635] dark:text-[#E88E9B]">
                {localize(
                  'Preparação para o próximo mês:',
                  'Prep for next month:',
                  'Preparación próximo mes:'
                )}
              </span>
              {prepForMonth.map((item, idx) => (
                <React.Fragment key={item.blend.id}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <button
                    type="button"
                    onClick={() => onFilterBlendInCatalog?.(item.blend)}
                    className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5] hover:text-[#8B2635] dark:hover:text-[#E88E9B] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                  >
                    <span>{item.blend.name}</span>
                    <ChevronRight className="w-3 h-3 opacity-70" />
                  </button>
                </React.Fragment>
              ))}
            </div>
            <span className="text-[11px] tabular-nums shrink-0">
              {localize(
                'Planeje estoque e atualização da carta com 30 dias',
                'Plan pantry & menu updates 30 days ahead',
                'Planifique stock con 30 días de anticipación'
              )}
            </span>
          </div>
        )}
      </div>
    </section>

    <CalendarioAnualModal
      isOpen={annualModalOpen}
      onClose={() => setAnnualModalOpen(false)}
      blends={blends}
      seasonalWindows={seasonalWindows}
      selectedBlendNamesInCarta={selectedBlendNamesInCarta}
      language={language}
      onFilterBlendInCatalog={onFilterBlendInCatalog}
      onAddBlendToCarta={onAddBlendToCarta}
      onOpenPushConfig={onOpenPushConfig}
    />
    </>
  );
}
