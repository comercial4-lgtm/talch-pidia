/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  FileText,
  PiggyBank,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { downloadRelatorioFinanceiroEstabelecimentoPdf } from '../utils/relatorioFinanceiroPdf';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface GraficoEconomiaAnualDashboardProps {
  cartasCount?: number;
  totalBlends?: number;
  suggestedDailyCups?: number;
  establishmentName?: string;
  loading?: boolean;
  language?: 'pt' | 'en' | 'es';
  onOpenLeadModal?: (interestType?: string, note?: string) => void;
  onOpenCarta?: () => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  className?: string;
}

type ConventionalBaselineId = 'sache_gourmet' | 'granel_generico' | 'sache_industrial';
type ChartLensMode = 'economia_cmv' | 'ganho_lucro';

interface BaselineBenchmark {
  id: ConventionalBaselineId;
  labelPt: string;
  labelEn: string;
  labelEs: string;
  nominalCostPerCup: number;
  wastePct: number;
  menuPrice: number;
  notePt: string;
  noteEn: string;
  noteEs: string;
}

const BASELINE_BENCHMARKS: BaselineBenchmark[] = [
  {
    id: 'sache_gourmet',
    labelPt: 'Sachê Piramidal Importado',
    labelEn: 'Imported Pyramid Bag',
    labelEs: 'Saquito Piramidal Importado',
    nominalCostPerCup: 3.8,
    wastePct: 4,
    menuPrice: 14.0,
    notePt: 'Redução imediata no CMV unitário ao substituir importados fracionados pela lata B2B 250g.',
    noteEn: 'Immediate COGS reduction by switching from imported pyramid bags to 250g B2B tins.',
    noteEs: 'Reducción inmediata de costo unitario al pasar de saquitos importados a lata B2B 250g.',
  },
  {
    id: 'granel_generico',
    labelPt: 'Granel Genérico s/ Padrão',
    labelEn: 'Generic Loose Leaf',
    labelEs: 'Granel Genérico sin Estándar',
    nominalCostPerCup: 1.8,
    wastePct: 18,
    menuPrice: 11.0,
    notePt: 'Elimina até 18% de quebra por superdosagem e oxidação com a colher dosadora de 2g e lata UV.',
    noteEn: 'Eliminates up to 18% over-dosing & oxidation loss via 2g scoop + UV airtight tin.',
    noteEs: 'Elimina hasta 18% de merma por sobredosis y oxidación con dosificador de 2g y lata UV.',
  },
  {
    id: 'sache_industrial',
    labelPt: 'Sachê Industrial Padrão',
    labelEn: 'Standard Tea Bag',
    labelEs: 'Saquito Industrial',
    nominalCostPerCup: 1.2,
    wastePct: 5,
    menuPrice: 8.5,
    notePt: 'Substitui comodities de baixo tíquete por ritual Whole-Leaf de R$ 16+ elevando o lucro líquido anual.',
    noteEn: 'Upgrades low-ticket commodity bags to a R$ 16+ Whole-Leaf ritual with ~91% gross margin.',
    noteEs: 'Reemplaza saquitos de bajo ticket por ritual Whole-Leaf de R$ 16+ con ~91% de margen.',
  },
];

const TALCHA_NOMINAL_COST_PER_CUP = 1.45; // R$ 1,45 / dose 2g (Lata B2B 250g = 125 doses)
const TALCHA_WASTE_PCT = 1.5; // < 2% com dosador calibrado 2g

interface AnnualSavingsPoint {
  monthIndex: number;
  monthLabel: string;
  custoConvencionalAcum: number;
  custoTalchaAcum: number;
  economiaInsumoAcum: number;
  lucroConvencionalAcum: number;
  lucroTalchaAcum: number;
  ganhoLucroAcum: number;
}

function formatBrl(value: number, decimals = 0): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatBrlCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1000) {
    return `${sign}R$ ${(abs / 1000).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}k`;
  }
  return formatBrl(value, 0);
}

export default function GraficoEconomiaAnualDashboard({
  cartasCount = 0,
  totalBlends = 0,
  suggestedDailyCups,
  establishmentName,
  loading = false,
  language: languageProp,
  onOpenLeadModal,
  onOpenCarta,
  onStatusFeedback,
  className = '',
}: GraficoEconomiaAnualDashboardProps) {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  const langCtx = bridge?.useLang?.();
  const language: 'pt' | 'en' | 'es' = languageProp || langCtx?.language || 'pt';

  const localize = useMemo(
    () =>
      langCtx?.localize ||
      ((pt: string, en?: string, es?: string) =>
        language === 'en' ? en || pt : language === 'es' ? es || pt : pt),
    [langCtx?.localize, language]
  );

  const computedSuggestedCups = useMemo(() => {
    if (typeof suggestedDailyCups === 'number' && suggestedDailyCups > 0) {
      return Math.max(10, Math.min(120, Math.round(suggestedDailyCups)));
    }
    if (cartasCount > 0 || totalBlends > 0) {
      return Math.max(20, Math.min(75, cartasCount * 12 + totalBlends * 2));
    }
    return 25;
  }, [suggestedDailyCups, cartasCount, totalBlends]);

  const [baselineId, setBaselineId] = useState<ConventionalBaselineId>('sache_gourmet');
  const [chartLens, setChartLens] = useState<ChartLensMode>('economia_cmv');
  const [dailyCups, setDailyCups] = useState<number>(computedSuggestedCups);
  const [hasCustomizedCups, setHasCustomizedCups] = useState<boolean>(false);
  const [operatingDays, setOperatingDays] = useState<22 | 26 | 30>(30);
  const [talchaMenuPrice, setTalchaMenuPrice] = useState<number>(16);
  const [csvExported, setCsvExported] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  useEffect(() => {
    if (!hasCustomizedCups) {
      setDailyCups(computedSuggestedCups);
    }
  }, [computedSuggestedCups, hasCustomizedCups]);

  const activeBenchmark = useMemo(
    () => BASELINE_BENCHMARKS.find((b) => b.id === baselineId) || BASELINE_BENCHMARKS[0],
    [baselineId]
  );

  const handleSelectBaseline = (nextId: ConventionalBaselineId) => {
    setBaselineId(nextId);
    // Sachê industrial has cheaper raw leaf cost (R$ 1,26 vs R$ 1,47), so default chart lens cleanly
    // highlights annual net profit gain; higher-cost inputs highlight direct CMV savings by default.
    if (nextId === 'sache_industrial') {
      setChartLens('ganho_lucro');
    } else if (chartLens === 'ganho_lucro' && baselineId === 'sache_industrial') {
      setChartLens('economia_cmv');
    }
  };

  const calculation = useMemo(() => {
    const monthlyCups = dailyCups * operatingDays;
    const annualCups = monthlyCups * 12;

    const convRealCostPerCup =
      activeBenchmark.nominalCostPerCup * (1 + activeBenchmark.wastePct / 100);
    const talchaRealCostPerCup =
      TALCHA_NOMINAL_COST_PER_CUP * (1 + TALCHA_WASTE_PCT / 100);

    const convProfitPerCup = Math.max(0, activeBenchmark.menuPrice - convRealCostPerCup);
    const talchaProfitPerCup = Math.max(0, talchaMenuPrice - talchaRealCostPerCup);

    const annualConvCost = convRealCostPerCup * annualCups;
    const annualTalchaCost = talchaRealCostPerCup * annualCups;
    const annualCmvSavings = annualConvCost - annualTalchaCost;

    const annualConvWasteCost =
      (activeBenchmark.nominalCostPerCup * (activeBenchmark.wastePct / 100)) * annualCups;
    const annualTalchaWasteCost =
      (TALCHA_NOMINAL_COST_PER_CUP * (TALCHA_WASTE_PCT / 100)) * annualCups;
    const annualWasteAvoided = Math.max(0, annualConvWasteCost - annualTalchaWasteCost);

    const annualConvProfit = convProfitPerCup * annualCups;
    const annualTalchaProfit = talchaProfitPerCup * annualCups;
    const annualExtraProfit = annualTalchaProfit - annualConvProfit;

    const costReductionPct =
      convRealCostPerCup > 0
        ? ((convRealCostPerCup - talchaRealCostPerCup) / convRealCostPerCup) * 100
        : 0;

    const talchaMarginPct =
      talchaMenuPrice > 0 ? (talchaProfitPerCup / talchaMenuPrice) * 100 : 0;

    const monthlySeries: AnnualSavingsPoint[] = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const monthPrefix = language === 'en' ? 'Mo' : 'Mês';
      return {
        monthIndex: m,
        monthLabel: `${monthPrefix} ${m}`,
        custoConvencionalAcum: Math.round(convRealCostPerCup * monthlyCups * m),
        custoTalchaAcum: Math.round(talchaRealCostPerCup * monthlyCups * m),
        economiaInsumoAcum: Math.round((convRealCostPerCup - talchaRealCostPerCup) * monthlyCups * m),
        lucroConvencionalAcum: Math.round(convProfitPerCup * monthlyCups * m),
        lucroTalchaAcum: Math.round(talchaProfitPerCup * monthlyCups * m),
        ganhoLucroAcum: Math.round((talchaProfitPerCup - convProfitPerCup) * monthlyCups * m),
      };
    });

    return {
      monthlyCups,
      annualCups,
      convRealCostPerCup,
      talchaRealCostPerCup,
      annualConvCost,
      annualTalchaCost,
      annualCmvSavings,
      annualWasteAvoided,
      annualConvProfit,
      annualTalchaProfit,
      annualExtraProfit,
      costReductionPct,
      talchaMarginPct,
      monthlySeries,
    };
  }, [activeBenchmark, dailyCups, operatingDays, talchaMenuPrice, language]);

  const benchmarkLabel =
    language === 'en'
      ? activeBenchmark.labelEn
      : language === 'es'
      ? activeBenchmark.labelEs
      : activeBenchmark.labelPt;

  const benchmarkNote =
    language === 'en'
      ? activeBenchmark.noteEn
      : language === 'es'
      ? activeBenchmark.noteEs
      : activeBenchmark.notePt;

  const directSavingsPositive = calculation.annualCmvSavings >= 0;

  useEffect(() => {
    if (!csvExported) return;
    const timer = window.setTimeout(() => setCsvExported(false), 2600);
    return () => window.clearTimeout(timer);
  }, [csvExported]);

  const handleExportSimulationCsv = () => {
    try {
      const escapeCsvCell = (value: unknown): string => {
        let str = String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
        if (/^[=+\-@\t]/.test(str)) {
          str = `'${str}`;
        }
        return `"${str.replace(/"/g, '""')}"`;
      };

      const toCsvLine = (cells: unknown[]) => cells.map(escapeCsvCell).join(',');
      const locale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR';
      const nowLabel = new Date().toLocaleString(locale);
      const dateStamp = new Date().toISOString().slice(0, 10);

      const convProfitPerCup = Math.max(0, activeBenchmark.menuPrice - calculation.convRealCostPerCup);
      const talchaProfitPerCup = Math.max(0, talchaMenuPrice - calculation.talchaRealCostPerCup);
      const convMarginPct =
        activeBenchmark.menuPrice > 0 ? (convProfitPerCup / activeBenchmark.menuPrice) * 100 : 0;

      const annualConvWasteCost =
        activeBenchmark.nominalCostPerCup * (activeBenchmark.wastePct / 100) * calculation.annualCups;
      const annualTalchaWasteCost =
        TALCHA_NOMINAL_COST_PER_CUP * (TALCHA_WASTE_PCT / 100) * calculation.annualCups;

      const rows: string[] = [];

      // 1. Metadata & Simulation Parameters
      rows.push(
        toCsvLine([
          localize(
            'Relatório Financeiro — Simulação de Conversão para Talchá B2B',
            'Financial Report — Talchá B2B Conversion Simulation',
            'Informe Financiero — Simulación de Conversión Talchá B2B'
          ),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Estabelecimento / Parceiro', 'Establishment / Partner', 'Establecimiento / Socio'),
          establishmentName || localize('Parceiro Talchá B2B', 'Talchá B2B Partner', 'Socio Talchá B2B'),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Data da Exportação', 'Export Date', 'Fecha de Exportación'),
          nowLabel,
        ])
      );
      rows.push(
        toCsvLine([
          localize('Modelo Atual Comparado', 'Current Menu Baseline', 'Modelo Actual Comparado'),
          benchmarkLabel,
        ])
      );
      rows.push(
        toCsvLine([
          localize('Dias de Operação por Mês', 'Operating Days per Month', 'Días de Operación por Mes'),
          operatingDays,
        ])
      );
      rows.push(
        toCsvLine([
          localize('Volume Diário Estimado (xícaras/dia)', 'Estimated Daily Volume (cups/day)', 'Volumen Diario Estimado (tazas/día)'),
          dailyCups,
        ])
      );
      rows.push(
        toCsvLine([
          localize('Volume Mensal Simulado (xícaras/mês)', 'Simulated Monthly Volume (cups/mo)', 'Volumen Mensual Simulado (tazas/mes)'),
          calculation.monthlyCups,
        ])
      );
      rows.push(
        toCsvLine([
          localize('Volume Anual Simulado (xícaras/ano)', 'Simulated Annual Volume (cups/yr)', 'Volumen Anual Simulado (tazas/año)'),
          calculation.annualCups,
        ])
      );
      rows.push('');

      // 2. Executive Comparison Summary (Annual)
      rows.push(
        toCsvLine([
          localize('Resumo Executivo Anual (12 Meses)', 'Annual Executive Summary (12 Months)', 'Resumen Ejecutivo Anual (12 Meses)'),
          benchmarkLabel,
          localize('Padrão Talchá B2B', 'Talchá B2B Standard', 'Estándar Talchá B2B'),
          localize('Impacto / Diferença', 'Impact / Difference', 'Impacto / Diferencia'),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Preço de Venda no Cardápio (R$)', 'Menu Price (BRL)', 'Precio en Carta (BRL)'),
          activeBenchmark.menuPrice.toFixed(2),
          talchaMenuPrice.toFixed(2),
          (talchaMenuPrice - activeBenchmark.menuPrice).toFixed(2),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Custo Nominal por Dose (R$)', 'Nominal Cost per Cup (BRL)', 'Costo Nominal por Dosis (BRL)'),
          activeBenchmark.nominalCostPerCup.toFixed(2),
          TALCHA_NOMINAL_COST_PER_CUP.toFixed(2),
          (activeBenchmark.nominalCostPerCup - TALCHA_NOMINAL_COST_PER_CUP).toFixed(2),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Taxa de Desperdício / Quebra (%)', 'Waste Rate (%)', 'Tasa de Merma (%)'),
          activeBenchmark.wastePct.toFixed(1),
          TALCHA_WASTE_PCT.toFixed(1),
          (activeBenchmark.wastePct - TALCHA_WASTE_PCT).toFixed(1),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Custo Real por Dose c/ Quebra (R$)', 'Real Cost per Cup incl. Waste (BRL)', 'Costo Real por Dosis c/ Merma (BRL)'),
          calculation.convRealCostPerCup.toFixed(2),
          calculation.talchaRealCostPerCup.toFixed(2),
          (calculation.convRealCostPerCup - calculation.talchaRealCostPerCup).toFixed(2),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Lucro Líquido por Xícara (R$)', 'Net Profit per Cup (BRL)', 'Ganancia Neta por Taza (BRL)'),
          convProfitPerCup.toFixed(2),
          talchaProfitPerCup.toFixed(2),
          (talchaProfitPerCup - convProfitPerCup).toFixed(2),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Margem Bruta Retida (%)', 'Retained Gross Margin (%)', 'Margen Bruto Retenido (%)'),
          convMarginPct.toFixed(1),
          calculation.talchaMarginPct.toFixed(1),
          (calculation.talchaMarginPct - convMarginPct).toFixed(1),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Custo Anual com Insumo — 12m (R$)', 'Annual Input Cost — 12m (BRL)', 'Costo Anual de Insumo — 12m (BRL)'),
          calculation.annualConvCost.toFixed(2),
          calculation.annualTalchaCost.toFixed(2),
          calculation.annualCmvSavings.toFixed(2),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Custo Anual de Desperdício (R$)', 'Annual Waste Cost (BRL)', 'Costo Anual de Merma (BRL)'),
          annualConvWasteCost.toFixed(2),
          annualTalchaWasteCost.toFixed(2),
          calculation.annualWasteAvoided.toFixed(2),
        ])
      );
      rows.push(
        toCsvLine([
          localize('Lucro Bruto Anual Estimado — 12m (R$)', 'Estimated Annual Gross Profit — 12m (BRL)', 'Beneficio Bruto Anual — 12m (BRL)'),
          calculation.annualConvProfit.toFixed(2),
          calculation.annualTalchaProfit.toFixed(2),
          calculation.annualExtraProfit.toFixed(2),
        ])
      );
      rows.push('');

      // 3. 12-Month Cumulative Series
      rows.push(
        toCsvLine([
          localize('Mês', 'Month', 'Mes'),
          localize('Xícaras Acumuladas', 'Cumulative Cups', 'Tazas Acumuladas'),
          localize(`Custo Acumulado — ${benchmarkLabel} (R$)`, `Cumulative Cost — ${benchmarkLabel} (BRL)`, `Costo Acumulado — ${benchmarkLabel} (BRL)`),
          localize('Custo Acumulado — Talchá (R$)', 'Cumulative Cost — Talchá (BRL)', 'Costo Acumulado — Talchá (BRL)'),
          localize('Economia Acumulada em Insumo (R$)', 'Cumulative COGS Savings (BRL)', 'Ahorro Acumulado en Insumo (BRL)'),
          localize(`Lucro Acumulado — ${benchmarkLabel} (R$)`, `Cumulative Profit — ${benchmarkLabel} (BRL)`, `Beneficio Acumulado — ${benchmarkLabel} (BRL)`),
          localize('Lucro Acumulado — Talchá (R$)', 'Cumulative Profit — Talchá (BRL)', 'Beneficio Acumulado — Talchá (BRL)'),
          localize('Ganho Adicional Acumulado no Caixa (R$)', 'Cumulative Extra Profit Uplift (BRL)', 'Ganancia Adicional Acumulada (BRL)'),
        ])
      );

      for (const pt of calculation.monthlySeries) {
        rows.push(
          toCsvLine([
            pt.monthLabel,
            calculation.monthlyCups * pt.monthIndex,
            pt.custoConvencionalAcum.toFixed(2),
            pt.custoTalchaAcum.toFixed(2),
            pt.economiaInsumoAcum.toFixed(2),
            pt.lucroConvencionalAcum.toFixed(2),
            pt.lucroTalchaAcum.toFixed(2),
            pt.ganhoLucroAcum.toFixed(2),
          ])
        );
      }

      const venueSlug = (establishmentName || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);

      const fileName = venueSlug
        ? `talcha_simulacao_financeira_${venueSlug}_${dateStamp}.csv`
        : `talcha_simulacao_financeira_${dateStamp}.csv`;

      const csvContent = '\uFEFF' + rows.join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setCsvExported(true);
      onStatusFeedback?.(
        'success',
        localize(
          'Simulação financeira exportada em CSV com sucesso para reporte interno.',
          'Financial simulation exported to CSV for internal reporting.',
          'Simulación financiera exportada en CSV con éxito.'
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize(
          'Não foi possível exportar a simulação em CSV.',
          'Could not export the simulation as CSV.',
          'No se pudo exportar la simulación en CSV.'
        )
      );
    }
  };

  const handleExportSimulationPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const { reportCode } = await downloadRelatorioFinanceiroEstabelecimentoPdf({
        establishmentName:
          establishmentName || localize('Parceiro Talchá B2B', 'Talchá B2B Partner', 'Socio Talchá B2B'),
        language,
        cartasCount,
        totalBlends,
        cupsPerDay: dailyCups,
        operatingDaysPerMonth: operatingDays,
        ticketPriceBrl: talchaMenuPrice,
        costPerCupBrl: TALCHA_NOMINAL_COST_PER_CUP,
        annualSavingsSeries: calculation.monthlySeries,
        annualBenchmarkLabel: benchmarkLabel,
        annualBenchmarkCostPerCup: activeBenchmark.nominalCostPerCup,
        annualSavingsTotalBrl: calculation.annualCmvSavings,
        annualExtraProfitTotalBrl: calculation.annualExtraProfit,
        sourceContextLabel: localize(
          `Conversão & Economia Anual vs. ${benchmarkLabel}`,
          `Annual Conversion vs. ${benchmarkLabel}`,
          `Conversión Anual vs. ${benchmarkLabel}`
        ),
      });
      onStatusFeedback?.(
        'success',
        localize(
          `Relatório completo de rentabilidade e economia anual exportado em PDF (${reportCode}).`,
          `Full annual savings & margin PDF report downloaded (${reportCode}).`,
          `Informe de ahorro anual y márgenes exportado en PDF (${reportCode}).`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize(
          'Não foi possível gerar o relatório em PDF.',
          'Could not generate PDF report.',
          'No se pudo generar el informe en PDF.'
        )
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <section
      aria-labelledby="heading-economia-anual-talcha"
      className={`rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5 ${className}`}
    >
      {/* ── Header & Lens Switcher ────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#2E6B34] dark:text-[#7FE08A]">
            <PiggyBank className="w-3.5 h-3.5 shrink-0" />
            <span>
              {localize(
                'Simulação de Conversão · Projeção 12 Meses',
                'Menu Conversion Forecast · 12-Month Projection',
                'Simulación de Conversión · Proyección 12 Meses'
              )}
            </span>
            {cartasCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#C68A36]">·</span>
                <span className="text-[#6E6659] dark:text-[#A89E90] font-semibold">
                  {establishmentName
                    ? `${establishmentName} (${cartasCount} ${cartasCount === 1 ? 'carta' : 'cartas'})`
                    : `${cartasCount} ${cartasCount === 1 ? 'carta salva' : 'cartas salvas'}`}
                </span>
              </>
            )}
          </div>

          <h3
            id="heading-economia-anual-talcha"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
          >
            {localize(
              'Economia Anual Estimada ao Converter para Talchá',
              'Estimated Annual Savings Converting to Talchá',
              'Ahorro Anual Estimado al Convertir a Talchá'
            )}
          </h3>

          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] max-w-2xl">
            {benchmarkNote}
          </p>
        </div>

        {/* Lens Mode Switcher + CSV Export */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
          <div
            role="group"
            aria-label={localize('Modo de visualização do gráfico anual', 'Annual chart lens mode', 'Modo del gráfico anual')}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
          >
            <button
              type="button"
              aria-pressed={chartLens === 'economia_cmv'}
              onClick={() => setChartLens('economia_cmv')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                chartLens === 'economia_cmv'
                  ? 'bg-[#2E6B34] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Economia de Insumo (CMV)', 'COGS & Waste Savings', 'Ahorro de Insumo (CMV)')}
            </button>
            <button
              type="button"
              aria-pressed={chartLens === 'ganho_lucro'}
              onClick={() => setChartLens('ganho_lucro')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                chartLens === 'ganho_lucro'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Lucro Bruto Acumulado', 'Cumulative Gross Profit', 'Beneficio Bruto Anual')}
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportSimulationCsv}
            disabled={loading}
            aria-label={localize(
              'Exportar simulação financeira do dashboard em CSV',
              'Export dashboard financial simulation as CSV',
              'Exportar simulación financiera del panel en CSV'
            )}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] disabled:opacity-50 disabled:cursor-not-allowed ${
              csvExported
                ? 'bg-[#2E6B34]/12 border-[#2E6B34]/40 text-[#235428] dark:bg-[#2E6B34]/25 dark:text-[#7FE08A]'
                : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#DFD2BF] dark:border-[#3A3027] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5]'
            }`}
          >
            {csvExported ? (
              <Check className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
            )}
            <span>
              {csvExported
                ? localize('CSV exportado', 'CSV exported', 'CSV exportado')
                : localize('CSV', 'CSV', 'CSV')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportSimulationPdf}
            disabled={loading || exportingPdf}
            aria-label={localize(
              'Exportar relatório completo de economia anual e margens em PDF',
              'Export full annual savings and margin report as PDF',
              'Exportar informe de ahorro anual y márgenes en PDF'
            )}
            className="px-3.5 py-2 rounded-xl border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5 text-[#C68A36] shrink-0" />
            <span>
              {exportingPdf
                ? localize('Gerando PDF...', 'Generating PDF...', 'Generando...')
                : localize('Exportar PDF', 'Export PDF', 'Exportar PDF')}
            </span>
          </button>
        </div>
      </div>

      {/* ── Interactive Baseline Selector + Volume Sliders ────────────────── */}
      <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/80 dark:bg-[#221C17]/80 p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#C68A36]" />
              <span>
                {localize(
                  'Modelo Atual do Cardápio (Comparativo)',
                  'Current Menu Baseline (Comparison)',
                  'Modelo Actual del Menú'
                )}
              </span>
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {BASELINE_BENCHMARKS.map((opt) => {
                const isSelected = opt.id === baselineId;
                const label =
                  language === 'en' ? opt.labelEn : language === 'es' ? opt.labelEs : opt.labelPt;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectBaseline(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#8B2635] border-[#8B2635] text-white'
                        : 'bg-white dark:bg-[#1A1613] border-[#DFD2BF] dark:border-[#3A3027] text-[#4F4840] dark:text-[#C7BFB2] hover:border-[#C68A36]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operating days + Talchá price */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                {localize('Operação:', 'Days/mo:', 'Días/mes:')}
              </span>
              {([22, 26, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={operatingDays === days}
                  onClick={() => setOperatingDays(days)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums border transition-colors cursor-pointer ${
                    operatingDays === days
                      ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18] border-[#1E1B18] dark:border-[#FAF7F2]'
                      : 'bg-white dark:bg-[#1A1613] text-[#5C564D] dark:text-[#C2B8AA] border-[#DFD2BF] dark:border-[#3A3027]'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="talcha-annual-price-select"
                className="text-[11px] font-semibold text-[#6E6659] dark:text-[#A89E90]"
              >
                {localize('Venda Talchá:', 'Talchá Price:', 'Venta Talchá:')}
              </label>
              <select
                id="talcha-annual-price-select"
                value={talchaMenuPrice}
                onChange={(e) => setTalchaMenuPrice(Number(e.target.value))}
                className="px-2.5 py-1 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums cursor-pointer"
              >
                {[12, 14, 16, 18, 20, 24].map((price) => (
                  <option key={price} value={price}>
                    R$ {price},00
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Daily Cups Slider */}
        <div className="pt-2 border-t border-[#E5DACB] dark:border-[#322921] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <label
              htmlFor="talcha-annual-cups-slider"
              className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5]"
            >
              {localize('Volume diário estimado:', 'Estimated daily volume:', 'Volumen diario estimado:')}
            </label>
            <span className="font-serif-editorial text-base font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
              {dailyCups} {localize('xícaras/dia', 'cups/day', 'tazas/día')}
            </span>
          </div>

          <div className="flex-1 flex items-center gap-3 max-w-md">
            <span className="text-[11px] text-[#70675A] dark:text-[#A89E90] tabular-nums">10</span>
            <input
              id="talcha-annual-cups-slider"
              type="range"
              min={10}
              max={120}
              step={5}
              value={dailyCups}
              onChange={(e) => {
                setHasCustomizedCups(true);
                setDailyCups(Number(e.target.value));
              }}
              className="w-full accent-[#8B2635] cursor-pointer"
            />
            <span className="text-[11px] text-[#70675A] dark:text-[#A89E90] tabular-nums">120</span>
          </div>

          <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums shrink-0">
            {calculation.annualCups.toLocaleString('pt-BR')} {localize('doses/ano', 'cups/yr', 'dosis/año')}
          </span>
        </div>
      </div>

      {/* ── 4 Key Tabular KPIs ────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-2"
            >
              <div className="h-3 w-28 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
              <div className="h-6 w-24 rounded bg-[#DFD2BF] dark:bg-[#3D3329]" />
              <div className="h-3 w-32 rounded bg-[#EDE3D5] dark:bg-[#2E251D]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* KPI 1: Economia Anual em Insumo / CMV */}
          <div className="rounded-xl border border-[#2E6B34]/30 bg-[#2E6B34]/8 dark:bg-[#2E6B34]/16 p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A] block">
              {directSavingsPositive
                ? localize('Economia Anual em Insumo', 'Annual COGS Savings', 'Ahorro Anual en Insumo')
                : localize('Diferencial de Insumo / Ano', 'Annual Input Delta', 'Diferencial Insumo / Año')}
            </span>
            <div className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums">
              {directSavingsPositive
                ? formatBrl(calculation.annualCmvSavings)
                : `+${formatBrl(Math.abs(calculation.annualCmvSavings))}`}
            </div>
            <p className="text-[11px] text-[#355E39] dark:text-[#A4E4AC] tabular-nums">
              {directSavingsPositive
                ? localize(
                    `${calculation.costReductionPct.toFixed(1).replace('.', ',')}% menor custo real por dose`,
                    `${calculation.costReductionPct.toFixed(1)}% lower real cost per cup`,
                    `${calculation.costReductionPct.toFixed(1)}% menor costo por dosis`
                  )
                : localize(
                    'Investimento de R$ 0,21/dose para dobrar o tíquete',
                    'R$ 0.21/cup upgrade to double menu ticket',
                    'Inversión de R$ 0,21/dosis para duplicar ticket'
                  )}
            </p>
          </div>

          {/* KPI 2: Ganho Líquido Adicional no Lucro */}
          <div className="rounded-xl border border-[#8B2635]/25 bg-[#8B2635]/6 dark:bg-[#8B2635]/15 p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F099A5] block">
              {localize('Ganho Adicional no Caixa (12m)', 'Extra Annual Profit (12m)', 'Ganancia Adicional (12m)')}
            </span>
            <div className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#8B2635] dark:text-[#F099A5] tabular-nums">
              +{formatBrl(calculation.annualExtraProfit)}
            </div>
            <p className="text-[11px] text-[#6E474C] dark:text-[#D5A7AD] tabular-nums">
              {localize(
                `Lucro anual total Talchá: ${formatBrl(calculation.annualTalchaProfit)}`,
                `Talchá total annual profit: ${formatBrl(calculation.annualTalchaProfit)}`,
                `Beneficio anual Talchá: ${formatBrl(calculation.annualTalchaProfit)}`
              )}
            </p>
          </div>

          {/* KPI 3: Economia contra Desperdício & Quebra */}
          <div className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
              {localize('Desperdício Evitado / Ano', 'Annual Waste Avoided', 'Merma Evitada / Año')}
            </span>
            <div className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
              {formatBrl(calculation.annualWasteAvoided)}
            </div>
            <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
              {localize(
                `Quebra reduzida de ${activeBenchmark.wastePct}% para 1,5%`,
                `Waste reduced from ${activeBenchmark.wastePct}% to 1.5%`,
                `Merma reducida de ${activeBenchmark.wastePct}% a 1,5%`
              )}
            </p>
          </div>

          {/* KPI 4: Custo Real & Margem Bruta */}
          <div className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
              {localize('Custo Real / Dose (c/ quebra)', 'Real Cost / Cup', 'Costo Real / Dosis')}
            </span>
            <div className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
              {formatBrl(calculation.talchaRealCostPerCup, 2)}
              <span className="text-xs font-sans font-medium text-[#70675A] dark:text-[#A89E90] ml-1.5">
                vs {formatBrl(calculation.convRealCostPerCup, 2)}
              </span>
            </div>
            <p className="text-[11px] text-[#235428] dark:text-[#7FE08A] font-semibold tabular-nums">
              {localize(
                `Margem Bruta Talchá: ${calculation.talchaMarginPct.toFixed(1).replace('.', ',')}%`,
                `Talchá Gross Margin: ${calculation.talchaMarginPct.toFixed(1)}%`,
                `Margen Bruto Talchá: ${calculation.talchaMarginPct.toFixed(1)}%`
              )}
            </p>
          </div>
        </div>
      )}

      {/* ── Recharts 12-Month Cumulative Chart ────────────────────────────── */}
      {loading ? (
        <div
          role="status"
          aria-label={localize('Carregando projeção anual de economia...', 'Loading annual savings chart...', 'Cargando proyección anual...')}
          className="h-[290px] w-full rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/70 dark:bg-[#221C17]/70 p-5 flex flex-col justify-between animate-pulse"
        >
          <div className="flex justify-between">
            <div className="h-3 w-48 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
            <div className="h-3 w-28 rounded bg-[#E5DACB] dark:bg-[#352C23]" />
          </div>
          <div className="flex-1 flex items-end gap-2.5 py-4">
            {[16, 22, 28, 34, 42, 48, 56, 62, 70, 76, 84, 92].map((pct, i) => (
              <div
                key={i}
                style={{ height: `${pct}%` }}
                className="flex-1 rounded-t bg-[#E5DACB] dark:bg-[#352C23]"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/40 dark:bg-[#201A15]/60 p-3 sm:p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
              <TrendingUp className="w-4 h-4 text-[#2E6B34] dark:text-[#7FE08A]" />
              <span>
                {chartLens === 'economia_cmv'
                  ? localize(
                      `Curva Acumulada de Custo em 12 Meses: ${benchmarkLabel} vs. Talchá`,
                      `12-Month Cumulative Cost Curve: ${benchmarkLabel} vs. Talchá`,
                      `Curva Acumulada de Costo en 12 Meses: ${benchmarkLabel} vs. Talchá`
                    )
                  : localize(
                      `Curva Acumulada de Lucro Bruto em 12 Meses: ${benchmarkLabel} vs. Talchá`,
                      `12-Month Cumulative Gross Profit: ${benchmarkLabel} vs. Talchá`,
                      `Curva Acumulada de Beneficio en 12 Meses: ${benchmarkLabel} vs. Talchá`
                    )}
              </span>
            </div>
            <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
              {localize('Base: Lata 250g (125 doses de 2g) · R$ 1,45/dose', 'Base: 250g Tin (125×2g) · R$ 1.45/cup', 'Base: Lata 250g (125 dosis) · R$ 1,45/dosis')}
            </span>
          </div>

          <div className="h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={290}>
              {chartLens === 'economia_cmv' ? (
                <AreaChart
                  data={calculation.monthlySeries}
                  margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="talchaSavingsConvGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B2635" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#8B2635" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="talchaSavingsTalchaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2E6B34" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#2E6B34" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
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
                    tickFormatter={(val) => formatBrlCompact(Number(val) || 0)}
                    tick={{ fontSize: 11, fill: '#70675A' }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as AnnualSavingsPoint | undefined;
                      if (!pt) return null;
                      const isPositiveSaving = pt.economiaInsumoAcum >= 0;
                      return (
                        <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3.5 py-2.5 shadow-md text-xs space-y-1.5 min-w-[215px]">
                          <div className="font-bold uppercase tracking-wider text-[10px] text-[#C68A36]">
                            {pt.monthLabel} · {localize('Acumulado', 'Cumulative', 'Acumulado')}
                          </div>
                          <div className="flex items-center justify-between gap-4 tabular-nums">
                            <span className="text-[#8B2635] dark:text-[#F099A5] font-medium">
                              {benchmarkLabel}:
                            </span>
                            <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                              {formatBrl(pt.custoConvencionalAcum)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 tabular-nums">
                            <span className="text-[#235428] dark:text-[#7FE08A] font-medium">
                              Talchá Whole-Leaf:
                            </span>
                            <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                              {formatBrl(pt.custoTalchaAcum)}
                            </span>
                          </div>
                          <div className="pt-1.5 border-t border-[#EDE3D5] dark:border-[#2E251D] flex items-center justify-between gap-4 tabular-nums font-bold">
                            <span className="text-[#5C564D] dark:text-[#C7BFB2]">
                              {isPositiveSaving
                                ? localize('Economia acumulada:', 'Cumulative savings:', 'Ahorro acumulado:')
                                : localize('Ganho líquido no caixa:', 'Net profit uplift:', 'Ganancia neta:')}
                            </span>
                            <span className="text-[#235428] dark:text-[#7FE08A]">
                              {isPositiveSaving
                                ? formatBrl(pt.economiaInsumoAcum)
                                : `+${formatBrl(pt.ganhoLucroAcum)}`}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Area
                    type="monotone"
                    dataKey="custoConvencionalAcum"
                    name={benchmarkLabel}
                    stroke="#8B2635"
                    strokeWidth={2.25}
                    strokeDasharray="5 4"
                    fill="url(#talchaSavingsConvGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="custoTalchaAcum"
                    name={localize('Custo Acumulado Talchá', 'Talchá Cumulative Cost', 'Costo Acumulado Talchá')}
                    stroke="#2E6B34"
                    strokeWidth={2.75}
                    fill="url(#talchaSavingsTalchaGrad)"
                  />
                </AreaChart>
              ) : (
                <AreaChart
                  data={calculation.monthlySeries}
                  margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="talchaProfitTalchaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2E6B34" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2E6B34" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="talchaProfitConvGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9C8F7E" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#9C8F7E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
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
                    tickFormatter={(val) => formatBrlCompact(Number(val) || 0)}
                    tick={{ fontSize: 11, fill: '#70675A' }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as AnnualSavingsPoint | undefined;
                      if (!pt) return null;
                      return (
                        <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3.5 py-2.5 shadow-md text-xs space-y-1.5 min-w-[225px]">
                          <div className="font-bold uppercase tracking-wider text-[10px] text-[#C68A36]">
                            {pt.monthLabel} · {localize('Resultado Acumulado', 'Cumulative Profit', 'Resultado Acumulado')}
                          </div>
                          <div className="flex items-center justify-between gap-4 tabular-nums">
                            <span className="text-[#235428] dark:text-[#7FE08A] font-medium">
                              {localize('Lucro Bruto Talchá:', 'Talchá Gross Profit:', 'Beneficio Talchá:')}
                            </span>
                            <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                              {formatBrl(pt.lucroTalchaAcum)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 tabular-nums">
                            <span className="text-[#6E6659] dark:text-[#A89E90]">
                              {benchmarkLabel}:
                            </span>
                            <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                              {formatBrl(pt.lucroConvencionalAcum)}
                            </span>
                          </div>
                          <div className="pt-1.5 border-t border-[#EDE3D5] dark:border-[#2E251D] flex items-center justify-between gap-4 tabular-nums font-bold">
                            <span className="text-[#8B2635] dark:text-[#F099A5]">
                              {localize('Ganho adicional:', 'Extra profit:', 'Ganancia extra:')}
                            </span>
                            <span className="text-[#235428] dark:text-[#7FE08A]">
                              +{formatBrl(pt.ganhoLucroAcum)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Area
                    type="monotone"
                    dataKey="lucroTalchaAcum"
                    name={localize('Lucro Acumulado Talchá', 'Talchá Cumulative Profit', 'Beneficio Acumulado Talchá')}
                    stroke="#2E6B34"
                    strokeWidth={2.75}
                    fill="url(#talchaProfitTalchaGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="lucroConvencionalAcum"
                    name={`${localize('Lucro', 'Profit', 'Beneficio')} · ${benchmarkLabel}`}
                    stroke="#8C7E6A"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    fill="url(#talchaProfitConvGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Action Footer ─────────────────────────────────────────────────── */}
      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90]">
          <ShieldCheck className="w-4 h-4 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
          <span>
            {localize(
              'Projeção considera re-infusão 2x (Vapt Vupt / bule) e conservação hermética UV sem perda aromática.',
              'Projection includes up to 2x re-steeping yield and UV airtight preservation with minimal waste.',
              'Proyección incluye re-infusión 2x y conservación hermética UV sin pérdida aromática.'
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenCarta && (
            <button
              type="button"
              onClick={onOpenCarta}
              className="px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
            >
              {localize('Personalizar Carta', 'Customize Menu', 'Personalizar Carta')}
            </button>
          )}
          {onOpenLeadModal && (
            <button
              type="button"
              onClick={() =>
                onOpenLeadModal(
                  'proposta',
                  localize(
                    `Simulação Anual Dashboard: ${dailyCups} xíc/dia (${operatingDays}d/mês) vs. ${benchmarkLabel} · Ganho estimado +${formatBrl(calculation.annualExtraProfit)}/ano`,
                    `Annual Dashboard Forecast: ${dailyCups} cups/day (${operatingDays}d/mo) vs. ${benchmarkLabel} · Est. gain +${formatBrl(calculation.annualExtraProfit)}/yr`,
                    `Simulación Anual: ${dailyCups} tazas/día vs. ${benchmarkLabel} · Ganancia +${formatBrl(calculation.annualExtraProfit)}/año`
                  )
                )
              }
              className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>
                {localize(
                  'Converter Cardápio & Pedir Amostras',
                  'Convert Menu & Request Samples',
                  'Convertir Menú y Pedir Muestras'
                )}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
