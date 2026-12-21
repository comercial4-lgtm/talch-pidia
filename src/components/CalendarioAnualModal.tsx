/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Download,
  Filter,
  Flame,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { type SeasonalBlendWindow } from '../services/seasonalRemindersService';
import {
  resolveBlendCurationSeason,
  type CuradoriaSeasonalBlendInput,
} from './CalendarioSazonalCuradoriaBanner';

export interface CalendarioAnualModalProps {
  isOpen: boolean;
  onClose: () => void;
  blends: CuradoriaSeasonalBlendInput[];
  seasonalWindows: SeasonalBlendWindow[];
  selectedBlendNamesInCarta?: string[];
  language?: 'pt' | 'en' | 'es';
  onFilterBlendInCatalog?: (blend: CuradoriaSeasonalBlendInput) => void;
  onAddBlendToCarta?: (blend: CuradoriaSeasonalBlendInput) => void;
  onOpenPushConfig?: (blend?: CuradoriaSeasonalBlendInput) => void;
}

type QuarterKey = 'q1' | 'q2' | 'q3' | 'q4';
type SeasonFilterKey = 'todos' | 'verao' | 'outono' | 'inverno' | 'primavera' | 'plano';
type DemandTier = 'apex' | 'peak' | 'prep' | 'base';

interface AnnualQuarterPlan {
  q1: boolean;
  q2: boolean;
  q3: boolean;
  q4: boolean;
}

type AnnualPlanMap = Record<string, AnnualQuarterPlan>;

const ANNUAL_PLAN_STORAGE_KEY = 'talcha_annual_carta_plan_v1';

// Deterministic B2B hospitality demand factor across Jan (0) .. Dec (11)
const HOSPITALITY_DEMAND_INDEX = [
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

const MONTHS_SHORT_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_SHORT_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const MONTHS_FULL_PT = [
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
const MONTHS_FULL_EN = [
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
const MONTHS_FULL_ES = [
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
    .trim();
}

function slugText(v: unknown): string {
  return normText(v).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function monthToQuarter(monthIdx: number): QuarterKey {
  if (monthIdx <= 2) return 'q1';
  if (monthIdx <= 5) return 'q2';
  if (monthIdx <= 8) return 'q3';
  return 'q4';
}

function quarterMonths(q: QuarterKey): number[] {
  if (q === 'q1') return [0, 1, 2];
  if (q === 'q2') return [3, 4, 5];
  if (q === 'q3') return [6, 7, 8];
  return [9, 10, 11];
}

function getBlendCategoryFamily(blend: CuradoriaSeasonalBlendInput): 'verao' | 'outono' | 'inverno' | 'primavera' | 'base' {
  const hay = normText(
    `${blend.id} ${blend.name} ${blend.categoryLabel || blend.category || ''} ${blend.type || ''} ${
      blend.headline || blend.profileHeadline || ''
    } ${blend.keyIngredient || ''} ${Array.isArray(blend.ingredients) ? blend.ingredients.join(' ') : ''}`
  );
  if (hay.includes('cherry') || hay.includes('cerej') || hay.includes('jasmim') || hay.includes('floral') || hay.includes('rosa') || hay.includes('verde')) {
    return 'primavera';
  }
  if (hay.includes('amendoa') || hay.includes('canela') || hay.includes('masala') || hay.includes('chai') || hay.includes('cacau') || hay.includes('maca') || hay.includes('sobremesa')) {
    return 'inverno';
  }
  if (hay.includes('gengibre') || hay.includes('hibisc') || hay.includes('hortela') || hay.includes('menta') || hay.includes('vermelho') || hay.includes('fresh') || hay.includes('citric') || hay.includes('rtd')) {
    return 'verao';
  }
  if (hay.includes('earl grey') || hay.includes('bergamota') || hay.includes('preto') || hay.includes('rooibos')) {
    return 'outono';
  }
  return 'base';
}

function computeMonthCellForBlend(
  peakMonths: number[],
  prepMonths: number[],
  family: ReturnType<typeof getBlendCategoryFamily>,
  monthIdx: number
): { tier: DemandTier; score: number } {
  const hosp = HOSPITALITY_DEMAND_INDEX[monthIdx] || 1;
  const isPeak = peakMonths.includes(monthIdx);
  const isPrep = !isPeak && prepMonths.includes(monthIdx);

  let familyBoost = 0;
  if (family === 'verao' && [0, 1, 10, 11].includes(monthIdx)) familyBoost = 8;
  if (family === 'inverno' && [5, 6, 7].includes(monthIdx)) familyBoost = 9;
  if (family === 'outono' && [3, 4, 5, 6].includes(monthIdx)) familyBoost = 7;
  if (family === 'primavera' && [8, 9, 10].includes(monthIdx)) familyBoost = 8;

  if (isPeak) {
    const raw = Math.round(76 + (hosp - 0.85) * 38 + familyBoost);
    return { tier: 'peak', score: Math.min(100, Math.max(82, raw)) };
  }
  if (isPrep) {
    const raw = Math.round(62 + (hosp - 0.85) * 26 + familyBoost * 0.5);
    return { tier: 'prep', score: Math.min(81, Math.max(60, raw)) };
  }
  const raw = Math.round(44 + (hosp - 0.85) * 20);
  return { tier: 'base', score: Math.min(59, Math.max(42, raw)) };
}

function loadSavedAnnualPlan(): AnnualPlanMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(ANNUAL_PLAN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveAnnualPlan(plan: AnnualPlanMap) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ANNUAL_PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch {}
}

export default function CalendarioAnualModal({
  isOpen,
  onClose,
  blends,
  seasonalWindows,
  selectedBlendNamesInCarta = [],
  language = 'pt',
  onFilterBlendInCatalog,
  onAddBlendToCarta,
  onOpenPushConfig,
}: CalendarioAnualModalProps) {
  const localize = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const now = useMemo(() => new Date(), []);
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const currentQuarter = monthToQuarter(currentMonth);

  const monthsShort =
    language === 'en' ? MONTHS_SHORT_EN : language === 'es' ? MONTHS_SHORT_ES : MONTHS_SHORT_PT;
  const monthsFull =
    language === 'en' ? MONTHS_FULL_EN : language === 'es' ? MONTHS_FULL_ES : MONTHS_FULL_PT;

  const [searchQuery, setSearchQuery] = useState('');
  const [seasonFilter, setSeasonFilter] = useState<SeasonFilterKey>('todos');
  const [selectedQuarter, setSelectedQuarter] = useState<QuarterKey | 'all'>('all');
  const [focusedBlendId, setFocusedBlendId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [annualPlan, setAnnualPlan] = useState<AnnualPlanMap>(() => loadSavedAnnualPlan());

  const seasonalByKey = useMemo(() => {
    const map = new Map<string, SeasonalBlendWindow>();
    for (const w of seasonalWindows || []) {
      if (w.blendId) map.set(slugText(w.blendId), w);
      if (w.blendName) map.set(slugText(w.blendName), w);
    }
    return map;
  }, [seasonalWindows]);

  const enrichedRows = useMemo(() => {
    return (blends || []).map((blend) => {
      const win =
        seasonalByKey.get(slugText(blend.id)) || seasonalByKey.get(slugText(blend.name));
      const resolved = resolveBlendCurationSeason(blend, win, language);
      const family = getBlendCategoryFamily(blend);

      const cells = Array.from({ length: 12 }, (_, mIdx) =>
        computeMonthCellForBlend(resolved.peakMonths, resolved.prepMonths, family, mIdx)
      );

      // Determine top apex peak month(s) (top 1-2 highest scores inside peakMonths)
      const maxPeakScore = Math.max(
        ...cells
          .map((c, idx) => (resolved.peakMonths.includes(idx) ? c.score : 0))
      );
      const finalCells = cells.map((c, idx) => {
        if (c.tier === 'peak' && c.score >= maxPeakScore - 2) {
          return { ...c, tier: 'apex' as DemandTier };
        }
        return c;
      });

      let apexMonthIdx = 0;
      let bestScore = -1;
      finalCells.forEach((c, idx) => {
        if (c.score > bestScore) {
          bestScore = c.score;
          apexMonthIdx = idx;
        }
      });

      const defaultPlan: AnnualQuarterPlan = {
        q1: resolved.peakMonths.some((m) => m <= 2),
        q2: resolved.peakMonths.some((m) => m >= 3 && m <= 5),
        q3: resolved.peakMonths.some((m) => m >= 6 && m <= 8),
        q4: resolved.peakMonths.some((m) => m >= 9),
      };

      const savedPlan = annualPlan[blend.id] || defaultPlan;

      return {
        blend,
        resolved,
        family,
        cells: finalCells,
        apexMonthIdx,
        apexScore: bestScore,
        plan: savedPlan,
      };
    });
  }, [blends, seasonalByKey, language, annualPlan]);

  // Seed default plan for missing blends cleanly on first interaction/open
  useEffect(() => {
    if (!isOpen) return;
    setFocusedBlendId((cur) => cur || enrichedRows[0]?.blend.id || null);
  }, [isOpen, enrichedRows]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const normalizedCartaNames = useMemo(
    () => new Set(selectedBlendNamesInCarta.map((n) => normText(n))),
    [selectedBlendNamesInCarta]
  );

  const filteredRows = useMemo(() => {
    const q = normText(searchQuery);
    return enrichedRows.filter((row) => {
      if (seasonFilter === 'plano') {
        const p = row.plan;
        if (!(p.q1 || p.q2 || p.q3 || p.q4)) return false;
      } else if (seasonFilter !== 'todos') {
        if (row.family !== seasonFilter) return false;
      }

      if (selectedQuarter !== 'all') {
        const qMonths = quarterMonths(selectedQuarter);
        const peaksInQuarter = row.resolved.peakMonths.some((m) => qMonths.includes(m));
        const plannedInQuarter = row.plan[selectedQuarter];
        if (!peaksInQuarter && !plannedInQuarter) return false;
      }

      if (!q) return true;
      const hay = normText(
        `${row.blend.name} ${row.blend.categoryLabel || row.blend.category || ''} ${
          row.blend.type || ''
        } ${row.resolved.seasonLabel} ${row.resolved.pairingSummary} ${
          Array.isArray(row.blend.ingredients) ? row.blend.ingredients.join(' ') : ''
        }`
      );
      return hay.includes(q);
    });
  }, [enrichedRows, searchQuery, seasonFilter, selectedQuarter]);

  const monthlyRollups = useMemo(() => {
    return Array.from({ length: 12 }, (_, mIdx) => {
      const qKey = monthToQuarter(mIdx);
      const peakCount = enrichedRows.filter(
        (r) => r.cells[mIdx].tier === 'apex' || r.cells[mIdx].tier === 'peak'
      ).length;
      const plannedCount = enrichedRows.filter((r) => r.plan[qKey]).length;
      const demandPct = Math.round((HOSPITALITY_DEMAND_INDEX[mIdx] || 1) * 100);
      return { peakCount, plannedCount, demandPct };
    });
  }, [enrichedRows]);

  const focusedRow = useMemo(() => {
    return (
      enrichedRows.find((r) => r.blend.id === focusedBlendId) ||
      filteredRows[0] ||
      enrichedRows[0] ||
      null
    );
  }, [enrichedRows, filteredRows, focusedBlendId]);

  const totalPlannedBlends = useMemo(
    () =>
      enrichedRows.filter((r) => r.plan.q1 || r.plan.q2 || r.plan.q3 || r.plan.q4).length,
    [enrichedRows]
  );

  const toggleQuarterForBlend = (blendId: string, q: QuarterKey, currentPlan: AnnualQuarterPlan) => {
    setAnnualPlan((prev) => {
      const existing = prev[blendId] || currentPlan;
      const updated: AnnualPlanMap = {
        ...prev,
        [blendId]: {
          ...existing,
          [q]: !existing[q],
        },
      };
      saveAnnualPlan(updated);
      return updated;
    });
  };

  const handleAutoSuggestAnnualPlan = () => {
    const nextPlan: AnnualPlanMap = {};
    enrichedRows.forEach((row) => {
      nextPlan[row.blend.id] = {
        q1: row.resolved.peakMonths.some((m) => m <= 2),
        q2: row.resolved.peakMonths.some((m) => m >= 3 && m <= 5),
        q3: row.resolved.peakMonths.some((m) => m >= 6 && m <= 8),
        q4: row.resolved.peakMonths.some((m) => m >= 9),
      };
    });
    setAnnualPlan(nextPlan);
    saveAnnualPlan(nextPlan);
    setActionNotice(
      localize(
        'Plano anual sugerido automaticamente conforme o pico de demanda de cada blend.',
        'Annual plan auto-populated based on each blend peak demand window.',
        'Plan anual sugerido según el pico de demanda de cada blend.'
      )
    );
    setTimeout(() => setActionNotice(null), 3500);
  };

  const handleApplyQuarterToCarta = (targetQuarter: QuarterKey) => {
    if (!onAddBlendToCarta) return;
    const targets = enrichedRows.filter((r) => r.plan[targetQuarter]);
    if (targets.length === 0) {
      setActionNotice(
        localize(
          `Nenhum blend selecionado no plano para ${targetQuarter.toUpperCase()}.`,
          `No blends scheduled in the plan for ${targetQuarter.toUpperCase()}.`,
          `No hay blends programados para ${targetQuarter.toUpperCase()}.`
        )
      );
      setTimeout(() => setActionNotice(null), 3200);
      return;
    }
    targets.forEach((r) => onAddBlendToCarta(r.blend));
    setActionNotice(
      localize(
        `${targets.length} blend(s) do ${targetQuarter.toUpperCase()} incluídos na montagem da carta.`,
        `${targets.length} blend(s) from ${targetQuarter.toUpperCase()} added to your menu draft.`,
        `${targets.length} blend(s) de ${targetQuarter.toUpperCase()} añadidos a tu carta.`
      )
    );
    setTimeout(() => setActionNotice(null), 3500);
  };

  const handleExportAnnualCsv = () => {
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = [
      'Blend',
      'Categoria',
      'Janela Sazonal',
      'Mês de Ápice',
      'Score Ápice (%)',
      ...monthsShort,
      'Plano T1 (Jan-Mar)',
      'Plano T2 (Abr-Jun)',
      'Plano T3 (Jul-Set)',
      'Plano T4 (Out-Dez)',
    ];
    const rows = filteredRows.map((row) => [
      row.blend.name,
      row.blend.categoryLabel || row.blend.category || 'Curadoria Talchá',
      row.resolved.seasonLabel,
      monthsFull[row.apexMonthIdx],
      `${row.apexScore}%`,
      ...row.cells.map((c) =>
        c.tier === 'apex'
          ? `ÁPICE (${c.score}%)`
          : c.tier === 'peak'
          ? `PICO (${c.score}%)`
          : c.tier === 'prep'
          ? `PREP (${c.score}%)`
          : `BASE (${c.score}%)`
      ),
      row.plan.q1 ? 'Sim' : 'Não',
      row.plan.q2 ? 'Sim' : 'Não',
      row.plan.q3 ? 'Sim' : 'Não',
      row.plan.q4 ? 'Sim' : 'Não',
    ]);

    const csvContent = '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `talcha-calendario-anual-${currentYear}.csv`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setActionNotice(
      localize(
        `Planilha anual (${filteredRows.length} blends) exportada em CSV.`,
        `Annual schedule (${filteredRows.length} blends) exported to CSV.`,
        `Calendario anual (${filteredRows.length} blends) exportado a CSV.`
      )
    );
    setTimeout(() => setActionNotice(null), 3200);
  };

  if (!isOpen) return null;

  const activeApplyQuarter: QuarterKey =
    selectedQuarter === 'all' ? currentQuarter : selectedQuarter;

  return (
    <div
      id="calendario-anual-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calendario-anual-title"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-6xl bg-white dark:bg-[#151310] rounded-2xl border border-[#E5DACB] dark:border-[#332D26] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Editorial Modal Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[#EFE7DA] dark:border-[#2B251F] bg-[#FAF7F2] dark:bg-[#1B1814] flex flex-col sm:flex-row sm:items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>
                {localize(
                  `Planejamento Anual da Carta · ${currentYear}`,
                  `Annual Menu Planning · ${currentYear}`,
                  `Planificación Anual de Carta · ${currentYear}`
                )}
              </span>
              <span aria-hidden="true" className="text-[#C68A36]">·</span>
              <span className="text-[#2E6B34] dark:text-[#76DB83] tabular-nums">
                {localize(
                  `${enrichedRows.length} blends mapeados nos 12 meses`,
                  `${enrichedRows.length} blends mapped across 12 months`,
                  `${enrichedRows.length} blends mapeados en 12 meses`
                )}
              </span>
            </div>
            <h3
              id="calendario-anual-title"
              className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tracking-tight"
            >
              {localize(
                'Calendário Anual de Sazonalidade & Picos de Demanda',
                'Annual Seasonality & Peak Demand Calendar',
                'Calendario Anual de Estacionalidad y Picos de Demanda'
              )}
            </h3>
            <p className="text-xs text-[#5C554B] dark:text-[#A8A095] max-w-3xl">
              {localize(
                'Visualize em uma única matriz quando cada blend atinge seu pico de demanda, antecipe reposições e defina quais chás entram em cada trimestre da carta.',
                'Inspect peak demand windows for every blend in one matrix, anticipate stock prep, and schedule which teas rotate into each quarter.',
                'Visualice en una sola matriz cuándo cada blend alcanza su pico de demanda y programe su carta trimestral.'
              )}
            </p>
          </div>

          <button
            id="btn-fechar-calendario-anual"
            type="button"
            onClick={onClose}
            aria-label={localize('Fechar Calendário Anual', 'Close Annual Calendar', 'Cerrar Calendario Anual')}
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#231E19] text-[#5C554B] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white hover:border-[#8B2635] transition-colors flex items-center justify-center shrink-0 cursor-pointer self-end sm:self-start"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Strip + Filter Controls */}
        <div className="px-5 py-3.5 sm:px-6 border-b border-[#EFE7DA] dark:border-[#2B251F] bg-white dark:bg-[#151310] space-y-3 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="px-3.5 py-2.5 rounded-xl border border-[#EAE1D3] dark:border-[#2D2720] bg-[#FAF8F5] dark:bg-[#1A1713] flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#666056] dark:text-[#A8A095]">
                {localize('Blends no Plano Anual', 'Blends in Annual Plan', 'Blends en Plan Anual')}
              </span>
              <span className="text-sm font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                {totalPlannedBlends}/{enrichedRows.length}
              </span>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl border border-[#EAE1D3] dark:border-[#2D2720] bg-[#FAF8F5] dark:bg-[#1A1713] flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#666056] dark:text-[#A8A095]">
                {localize('Mês Atual · Foco', 'Current Month · Focus', 'Mes Actual · Foco')}
              </span>
              <span className="text-sm font-bold text-[#2E6B34] dark:text-[#76DB83] tabular-nums">
                {monthsFull[currentMonth]} · {monthlyRollups[currentMonth].peakCount}{' '}
                {localize('em pico', 'at peak', 'en pico')}
              </span>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl border border-[#EAE1D3] dark:border-[#2D2720] bg-[#FAF8F5] dark:bg-[#1A1713] flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#666056] dark:text-[#A8A095]">
                {localize('Maior Demanda B2B', 'Highest B2B Demand', 'Mayor Demanda B2B')}
              </span>
              <span className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
                {monthsFull[6]} · 122%
              </span>
            </div>
          </div>

          {/* Search + Season Tabs + Planning Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="calendario-anual-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={localize(
                    'Filtrar blend, nota ou estação...',
                    'Filter blend, note or season...',
                    'Filtrar blend, nota o estación...'
                  )}
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#1A1713] text-xs text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'todos', label: localize('Todos', 'All', 'Todos') },
                    { id: 'verao', label: localize('Verão', 'Summer', 'Verano') },
                    { id: 'outono', label: localize('Outono', 'Autumn', 'Otoño') },
                    { id: 'inverno', label: localize('Inverno', 'Winter', 'Invierno') },
                    { id: 'primavera', label: localize('Primavera', 'Spring', 'Primavera') },
                    { id: 'plano', label: localize('No Plano', 'Planned', 'En Plan') },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSeasonFilter(item.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      seasonFilter === item.id
                        ? 'bg-[#8B2635] text-white'
                        : 'bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E5DDD0] dark:border-[#322C25] text-[#5C554B] dark:text-[#C2B8AA] hover:border-[#8B2635]/50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAutoSuggestAnnualPlan}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#C68A36] bg-[#FAF5EB] dark:bg-[#241D15] text-[#8B2635] dark:text-[#F3D78E] hover:bg-[#F3E9D6] dark:hover:bg-[#2F251A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {localize('Sugerir Plano Anual', 'Auto-Plan Year', 'Sugerir Plan Anual')}
                </span>
              </button>

              {onAddBlendToCarta && (
                <button
                  id="btn-aplicar-trimestre-carta"
                  type="button"
                  onClick={() => handleApplyQuarterToCarta(activeApplyQuarter)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {localize(
                      `Aplicar ${activeApplyQuarter.toUpperCase()} à Carta`,
                      `Apply ${activeApplyQuarter.toUpperCase()} to Menu`,
                      `Aplicar ${activeApplyQuarter.toUpperCase()} a Carta`
                    )}
                  </span>
                </button>
              )}

              <button
                id="btn-exportar-calendario-anual-csv"
                type="button"
                onClick={handleExportAnnualCsv}
                disabled={filteredRows.length === 0}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#201D19] hover:border-[#2E6B34] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#76DB83] shrink-0" />
                <span>{localize('Exportar CSV', 'Export CSV', 'Exportar CSV')}</span>
              </button>
            </div>
          </div>

          {/* Quarter Focus Bar + Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F0EAE1] dark:border-[#26211B]">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-[#5C554B] dark:text-[#A8A095] mr-1">
                {localize('Foco trimestral:', 'Quarter focus:', 'Trimestre:')}
              </span>
              {(
                [
                  { id: 'all', label: localize('Ano Completo', 'Full Year', 'Todo el Año') },
                  { id: 'q1', label: localize('T1 · Verão (Jan–Mar)', 'Q1 (Jan–Mar)', 'T1 (Ene–Mar)') },
                  { id: 'q2', label: localize('T2 · Outono (Abr–Jun)', 'Q2 (Apr–Jun)', 'T2 (Abr–Jun)') },
                  { id: 'q3', label: localize('T3 · Inverno (Jul–Set)', 'Q3 (Jul–Sep)', 'T3 (Jul–Sep)') },
                  { id: 'q4', label: localize('T4 · Festas (Out–Dez)', 'Q4 (Oct–Dec)', 'T4 (Oct–Dic)') },
                ] as const
              ).map((qItem) => (
                <button
                  key={qItem.id}
                  type="button"
                  onClick={() => setSelectedQuarter(qItem.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedQuarter === qItem.id
                      ? 'bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18]'
                      : 'text-[#5C554B] dark:text-[#A8A095] hover:bg-[#FAF5EE] dark:hover:bg-[#231F1A]'
                  }`}
                >
                  {qItem.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5C554B] dark:text-[#A8A095]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#8B2635] inline-block" />
                <span>{localize('Ápice de Demanda', 'Apex Demand', 'Ápice')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#2E6B34] inline-block" />
                <span>{localize('Alta Estação', 'Peak Season', 'Temporada Alta')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#C68A36]/35 border border-[#C68A36] inline-block" />
                <span>{localize('Pré-Estação', 'Prep Window', 'Pre-Temporada')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#EFE9DF] dark:bg-[#26211C] border border-[#DDD5C7] dark:border-[#383229] inline-block" />
                <span>{localize('Base Anual', 'Year-Round', 'Base')}</span>
              </span>
            </div>
          </div>

          {actionNotice && (
            <div
              role="status"
              aria-live="polite"
              className="px-3.5 py-2 rounded-xl bg-[#F4FAF5] dark:bg-[#142216] border border-[#2E6B34]/40 text-xs font-medium text-[#235428] dark:text-[#7FE08A] flex items-center justify-between gap-2"
            >
              <span>{actionNotice}</span>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="text-xs font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* Scrollable 12-Month Matrix Table */}
        <div className="flex-1 overflow-auto">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Nenhum blend corresponde a esse filtro',
                  'No blends match this filter',
                  'Ningún blend coincide con este filtro'
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSeasonFilter('todos');
                  setSelectedQuarter('all');
                }}
                className="px-4 py-2 rounded-xl bg-[#8B2635] text-white text-xs font-semibold cursor-pointer"
              >
                {localize('Limpar Filtros', 'Reset Filters', 'Limpiar Filtros')}
              </button>
            </div>
          ) : (
            <table className="w-full border-collapse text-left min-w-[960px]">
              <thead className="sticky top-0 z-20 bg-[#FAF7F2] dark:bg-[#1B1814] border-b border-[#E5DACB] dark:border-[#332D26]">
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-30 bg-[#FAF7F2] dark:bg-[#1B1814] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-[#5C554B] dark:text-[#C2B8AA] min-w-[230px] border-r border-[#EFE7DA] dark:border-[#2B251F]"
                  >
                    {localize('Blend & Janela Sazonal', 'Blend & Seasonal Window', 'Blend y Ventana')}
                  </th>
                  {monthsShort.map((mShort, mIdx) => {
                    const isCur = mIdx === currentMonth;
                    const rollup = monthlyRollups[mIdx];
                    return (
                      <th
                        key={mShort}
                        scope="col"
                        title={`${monthsFull[mIdx]} · ${rollup.demandPct}% demanda B2B · ${rollup.peakCount} blends em pico`}
                        className={`px-1.5 py-2.5 text-center min-w-[54px] border-r border-[#F2ECE2] dark:border-[#25201B] ${
                          isCur ? 'bg-[#8B2635]/10 dark:bg-[#8B2635]/25' : ''
                        }`}
                      >
                        <div className="flex flex-col items-center gap-0.5">
                          <span
                            className={`text-[11px] font-bold tabular-nums ${
                              isCur
                                ? 'text-[#8B2635] dark:text-[#E88E9B]'
                                : 'text-[#1E1B18] dark:text-[#FAF8F5]'
                            }`}
                          >
                            {mShort}
                          </span>
                          <span className="text-[9.5px] font-medium text-[#70675A] dark:text-[#9E9589] tabular-nums">
                            {rollup.demandPct}%
                          </span>
                        </div>
                      </th>
                    );
                  })}
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#5C554B] dark:text-[#C2B8AA] text-center min-w-[155px] border-r border-[#F2ECE2] dark:border-[#25201B]"
                  >
                    {localize('Plano Anual (T1–T4)', 'Annual Plan (Q1–Q4)', 'Plan Anual (T1–T4)')}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#5C554B] dark:text-[#C2B8AA] text-right min-w-[150px]"
                  >
                    {localize('Ações', 'Actions', 'Acciones')}
                  </th>
                </tr>

                {/* Monthly Demand & Coverage Index Row */}
                <tr className="bg-[#FDFBF7] dark:bg-[#14110E] border-b border-[#EFE7DA] dark:border-[#2B251F]">
                  <td className="sticky left-0 z-30 bg-[#FDFBF7] dark:bg-[#14110E] px-4 py-1.5 text-[10px] font-semibold text-[#666056] dark:text-[#A8A095] border-r border-[#EFE7DA] dark:border-[#2B251F]">
                    {localize('Blends em Pico / no Plano', 'Peak / Planned Blends', 'En Pico / en Plan')}
                  </td>
                  {monthlyRollups.map((rollup, mIdx) => (
                    <td
                      key={`rollup-${mIdx}`}
                      className={`px-1 py-1.5 text-center text-[10px] tabular-nums border-r border-[#F2ECE2] dark:border-[#25201B] ${
                        mIdx === currentMonth ? 'bg-[#8B2635]/[0.06] dark:bg-[#8B2635]/15' : ''
                      }`}
                    >
                      <span className="font-bold text-[#2E6B34] dark:text-[#76DB83]">
                        {rollup.peakCount}
                      </span>
                      <span className="text-[#9E9589]">/</span>
                      <span className="font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                        {rollup.plannedCount}
                      </span>
                    </td>
                  ))}
                  <td
                    colSpan={2}
                    className="px-3 py-1.5 text-[10px] text-[#666056] dark:text-[#A8A095] text-right tabular-nums"
                  >
                    {localize(
                      'Clique em T1–T4 ou nos meses para planejar',
                      'Click Q1–Q4 or cells to schedule',
                      'Haga clic en T1–T4 para programar'
                    )}
                  </td>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EFE7DA] dark:divide-[#26211B]">
                {filteredRows.map((row) => {
                  const blend = row.blend;
                  const isFocused = focusedRow?.blend.id === blend.id;
                  const isInCarta = normalizedCartaNames.has(normText(blend.name));
                  const categoryLabel =
                    blend.categoryLabel || blend.category || localize('Curadoria', 'Curated', 'Curaduría');

                  return (
                    <tr
                      key={blend.id}
                      onClick={() => setFocusedBlendId(blend.id)}
                      className={`transition-colors cursor-pointer ${
                        isFocused
                          ? 'bg-[#FAF3EA] dark:bg-[#221C16]'
                          : 'bg-white dark:bg-[#151310] hover:bg-[#FCF9F4] dark:hover:bg-[#1A1713]'
                      }`}
                    >
                      {/* Sticky Blend Column */}
                      <td
                        className={`sticky left-0 z-10 px-4 py-2.5 border-r border-[#EFE7DA] dark:border-[#2B251F] ${
                          isFocused
                            ? 'bg-[#FAF3EA] dark:bg-[#221C16]'
                            : 'bg-white dark:bg-[#151310]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={row.resolved.imageUrl}
                            alt={blend.name}
                            loading="lazy"
                            decoding="async"
                            className="w-9 h-9 rounded-lg object-cover border border-[#E5DACB] dark:border-[#332D26] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                              {blend.name}
                            </div>
                            <div className="text-[10.5px] text-[#666056] dark:text-[#A8A095] truncate">
                              {categoryLabel}
                            </div>
                            <div className="text-[10px] font-semibold text-[#8B2635] dark:text-[#E88E9B] truncate tabular-nums">
                              {localize(
                                `Ápice: ${monthsShort[row.apexMonthIdx]} (${row.apexScore}%)`,
                                `Apex: ${monthsShort[row.apexMonthIdx]} (${row.apexScore}%)`,
                                `Ápice: ${monthsShort[row.apexMonthIdx]} (${row.apexScore}%)`
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 12 Month Demand Heatmap Cells */}
                      {row.cells.map((cell, mIdx) => {
                        const isCur = mIdx === currentMonth;
                        const qKey = monthToQuarter(mIdx);
                        const isPlannedMonth = row.plan[qKey];
                        const tierLabel =
                          cell.tier === 'apex'
                            ? localize('Ápice', 'Apex', 'Ápice')
                            : cell.tier === 'peak'
                            ? localize('Pico', 'Peak', 'Pico')
                            : cell.tier === 'prep'
                            ? localize('Prep', 'Prep', 'Prep')
                            : '·';

                        let cellStyle =
                          'bg-[#F6F1E9] dark:bg-[#1F1B17] text-[#8E8578] dark:text-[#7D756A] border-[#E8E0D4] dark:border-[#2E2822]';
                        if (cell.tier === 'apex') {
                          cellStyle =
                            'bg-[#8B2635] text-white border-[#721F2B] font-bold shadow-xs';
                        } else if (cell.tier === 'peak') {
                          cellStyle =
                            'bg-[#2E6B34] text-white border-[#245629] font-semibold';
                        } else if (cell.tier === 'prep') {
                          cellStyle =
                            'bg-[#C68A36]/20 dark:bg-[#C68A36]/25 text-[#6E4A11] dark:text-[#F3D78E] border-[#C68A36]/60 font-medium';
                        }

                        return (
                          <td
                            key={`${blend.id}-m-${mIdx}`}
                            className={`px-1 py-2 text-center border-r border-[#F2ECE2] dark:border-[#25201B] ${
                              isCur ? 'bg-[#8B2635]/[0.05] dark:bg-[#8B2635]/15' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setFocusedBlendId(blend.id);
                                toggleQuarterForBlend(blend.id, qKey, row.plan);
                              }}
                              title={`${blend.name} · ${monthsFull[mIdx]}: ${cell.score}% (${tierLabel}) · ${
                                isPlannedMonth
                                  ? localize('Incluído no plano do trimestre', 'Scheduled in quarter plan', 'Incluido en plan')
                                  : localize('Clique para incluir trimestre no plano', 'Click to include quarter in plan', 'Clic para incluir')
                              }`}
                              className={`w-full min-h-[34px] rounded-lg border text-[10px] tabular-nums flex flex-col items-center justify-center leading-tight transition-transform hover:scale-105 cursor-pointer relative ${cellStyle}`}
                            >
                              <span>{tierLabel}</span>
                              {cell.tier !== 'base' && (
                                <span className="text-[8.5px] opacity-90">{cell.score}%</span>
                              )}
                              {isPlannedMonth && (
                                <span
                                  aria-hidden="true"
                                  className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#C68A36] border border-white dark:border-[#151310]"
                                />
                              )}
                            </button>
                          </td>
                        );
                      })}

                      {/* Quarter Planning Toggles (T1-T4) */}
                      <td className="px-2.5 py-2 border-r border-[#F2ECE2] dark:border-[#25201B]">
                        <div className="grid grid-cols-4 gap-1">
                          {(['q1', 'q2', 'q3', 'q4'] as const).map((qKey, qIdx) => {
                            const active = row.plan[qKey];
                            return (
                              <button
                                key={qKey}
                                type="button"
                                aria-pressed={active}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  toggleQuarterForBlend(blend.id, qKey, row.plan);
                                }}
                                title={localize(
                                  `${active ? 'Remover' : 'Incluir'} ${blend.name} no T${qIdx + 1}`,
                                  `${active ? 'Remove' : 'Add'} ${blend.name} in Q${qIdx + 1}`,
                                  `${active ? 'Quitar' : 'Incluir'} ${blend.name} en T${qIdx + 1}`
                                )}
                                className={`min-h-[30px] rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#8B2635] border-[#8B2635] text-white'
                                    : 'bg-white dark:bg-[#1D1A16] border-[#DDD5C7] dark:border-[#383229] text-[#70675A] dark:text-[#9E9589] hover:border-[#8B2635]'
                                }`}
                              >
                                {language === 'en' ? `Q${qIdx + 1}` : `T${qIdx + 1}`}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      {/* Quick Row Actions */}
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onAddBlendToCarta && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onAddBlendToCarta(blend);
                              }}
                              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                isInCarta
                                  ? 'bg-[#2E6B34]/15 text-[#2E6B34] dark:text-[#76DB83] border border-[#2E6B34]/30'
                                  : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                              }`}
                            >
                              {isInCarta ? (
                                <Check className="w-3 h-3 shrink-0" />
                              ) : (
                                <Plus className="w-3 h-3 shrink-0" />
                              )}
                              <span>{isInCarta ? localize('Carta', 'Menu', 'Carta') : localize('+ Carta', '+ Menu', '+ Carta')}</span>
                            </button>
                          )}

                          {onOpenPushConfig && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onClose();
                                onOpenPushConfig(blend);
                              }}
                              title={localize(
                                `Configurar alerta push sazonal para ${blend.name}`,
                                `Configure seasonal push alert for ${blend.name}`,
                                `Configurar alerta push para ${blend.name}`
                              )}
                              className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1D1A16] text-[#8B2635] dark:text-[#E88E9B] hover:border-[#8B2635] transition-colors inline-flex items-center justify-center cursor-pointer"
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Focused Blend Detail Bar (Footer Inspector) */}
        {focusedRow && (
          <div className="px-5 py-3.5 sm:px-6 border-t border-[#E5DACB] dark:border-[#332D26] bg-[#FAF7F2] dark:bg-[#1B1814] flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-[#8B2635] dark:text-[#E88E9B]">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>{focusedRow.blend.name}</span>
                </span>
                <span aria-hidden="true" className="text-[#C68A36]">·</span>
                <span className="text-[#453F36] dark:text-[#D4CCC0] font-medium">
                  {focusedRow.resolved.seasonLabel}
                </span>
                <span aria-hidden="true" className="text-[#C68A36]">·</span>
                <span className="inline-flex items-center gap-1 text-[#2E6B34] dark:text-[#76DB83] font-semibold tabular-nums">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {localize(
                      `Pico máximo em ${monthsFull[focusedRow.apexMonthIdx]} (${focusedRow.apexScore}%)`,
                      `Peak demand in ${monthsFull[focusedRow.apexMonthIdx]} (${focusedRow.apexScore}%)`,
                      `Pico máximo en ${monthsFull[focusedRow.apexMonthIdx]} (${focusedRow.apexScore}%)`
                    )}
                  </span>
                </span>
              </div>
              <p className="text-xs text-[#5C554B] dark:text-[#A8A095] line-clamp-2">
                {focusedRow.resolved.curationReason}
                {focusedRow.resolved.pairingSummary
                  ? ` · ${localize('Harmonização:', 'Pairing:', 'Maridaje:')} ${focusedRow.resolved.pairingSummary}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onFilterBlendInCatalog && (
                <button
                  type="button"
                  onClick={() => {
                    onFilterBlendInCatalog(focusedRow.blend);
                    onClose();
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#231F1A] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Filter className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                  <span>
                    {localize('Ver no Catálogo', 'View in Catalog', 'Ver en Catálogo')}
                  </span>
                </button>
              )}

              {onOpenPushConfig && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPushConfig(focusedRow.blend);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#231F1A] hover:border-[#8B2635] text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>{localize('Configurar Push', 'Configure Push', 'Configurar Push')}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
