import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, Download, FileText, Sparkles, TrendingUp } from 'lucide-react';
import { downloadRelatorioFinanceiroEstabelecimentoPdf } from '../utils/relatorioFinanceiroPdf';

export interface ProjecaoLucroCustoOperacionalChartProps {
  cartasCount?: number;
  totalBlends?: number;
  establishmentName?: string;
  loading?: boolean;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  onOpenLeadModal?: (interestType?: 'proposta' | 'experimentar' | 'carta', note?: string) => void;
}

interface MonthlyProfitVsCostPoint {
  monthIndex: number;
  monthLabel: string;
  xicarasMes: number;
  receitaBruta: number;
  custoInsumo: number;
  custoOperacionalSalao: number;
  custoOperacionalTotal: number;
  lucroLiquido: number;
  margemLiquidaPct: number;
}

const TALCHA_COST_PER_CUP_BRL = 1.45;
const VARIABLE_PREP_COST_PER_CUP_BRL = 0.75;
const TICKET_OPTIONS = [14, 16, 18, 22] as const;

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

function formatAxisCompact(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${Math.round(value)}`;
}

function csvSafeCell(raw: string | number): string {
  let str = String(raw ?? '').replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str}"`;
}

export default function ProjecaoLucroCustoOperacionalChart({
  cartasCount = 0,
  totalBlends = 0,
  establishmentName,
  loading = false,
  language = 'pt',
  onStatusFeedback,
  onOpenLeadModal,
}: ProjecaoLucroCustoOperacionalChartProps) {
  const localize = (pt: string, en?: string, es?: string) =>
    language === 'en' ? en || pt : language === 'es' ? es || pt : pt;

  const initialCupsPerDay = useMemo(() => {
    const base = Math.max(18, cartasCount * 12 + totalBlends * 2);
    return Math.min(90, base);
  }, [cartasCount, totalBlends]);

  const [cupsPerDay, setCupsPerDay] = useState<number>(initialCupsPerDay);
  const [ticketPrice, setTicketPrice] = useState<number>(16);
  const [fixedMonthlyOverhead, setFixedMonthlyOverhead] = useState<number>(650);
  const [horizonMonths, setHorizonMonths] = useState<6 | 12>(12);
  const [viewMode, setViewMode] = useState<'mensal' | 'acumulado'>('mensal');
  const [exportingPdf, setExportingPdf] = useState(false);

  const monthNames = useMemo(
    () =>
      language === 'en'
        ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        : language === 'es'
          ? ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
          : ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
    [language]
  );

  const series = useMemo<MonthlyProfitVsCostPoint[]>(() => {
    const now = new Date();
    const points: MonthlyProfitVsCostPoint[] = [];
    let accReceita = 0;
    let accInsumo = 0;
    let accOpSalao = 0;
    let accOpTotal = 0;
    let accLucro = 0;

    for (let i = 0; i < horizonMonths; i += 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthName = monthNames[dt.getMonth()] || 'Mês';
      const label = `${monthName}/${String(dt.getFullYear()).slice(-2)}`;

      // Gradual B2B adoption ramp (78% in M1 -> 100% by M4 + slight seasonal curve)
      const adoptionFactor = Math.min(1.08, 0.78 + i * 0.055);
      const xicarasMes = Math.round(cupsPerDay * 26 * adoptionFactor);
      const receitaBruta = Math.round(xicarasMes * ticketPrice);
      const custoInsumo = Math.round(xicarasMes * TALCHA_COST_PER_CUP_BRL);
      const custoOperacionalSalao = Math.round(
        fixedMonthlyOverhead + xicarasMes * VARIABLE_PREP_COST_PER_CUP_BRL
      );
      const custoOperacionalTotal = custoInsumo + custoOperacionalSalao;
      const lucroLiquido = Math.max(0, receitaBruta - custoOperacionalTotal);

      accReceita += receitaBruta;
      accInsumo += custoInsumo;
      accOpSalao += custoOperacionalSalao;
      accOpTotal += custoOperacionalTotal;
      accLucro += lucroLiquido;

      const useAcc = viewMode === 'acumulado';
      const rVal = useAcc ? accReceita : receitaBruta;
      const cVal = useAcc ? accOpTotal : custoOperacionalTotal;
      const lVal = useAcc ? accLucro : lucroLiquido;

      points.push({
        monthIndex: i + 1,
        monthLabel: label,
        xicarasMes,
        receitaBruta: rVal,
        custoInsumo: useAcc ? accInsumo : custoInsumo,
        custoOperacionalSalao: useAcc ? accOpSalao : custoOperacionalSalao,
        custoOperacionalTotal: cVal,
        lucroLiquido: lVal,
        margemLiquidaPct: rVal > 0 ? Math.round((lVal / rVal) * 1000) / 10 : 0,
      });
    }

    return points;
  }, [cupsPerDay, ticketPrice, fixedMonthlyOverhead, horizonMonths, viewMode, monthNames]);

  const summary = useMemo(() => {
    const monthlyCups = Math.round(cupsPerDay * 26);
    const monthlyRevenue = monthlyCups * ticketPrice;
    const monthlyTeaCmv = monthlyCups * TALCHA_COST_PER_CUP_BRL;
    const monthlyRoomOp = fixedMonthlyOverhead + monthlyCups * VARIABLE_PREP_COST_PER_CUP_BRL;
    const monthlyTotalOpCost = monthlyTeaCmv + monthlyRoomOp;
    const monthlyNetProfit = Math.max(0, monthlyRevenue - monthlyTotalOpCost);
    const netMarginPct = monthlyRevenue > 0 ? (monthlyNetProfit / monthlyRevenue) * 100 : 0;
    const unitContribution = Math.max(
      0.5,
      ticketPrice - TALCHA_COST_PER_CUP_BRL - VARIABLE_PREP_COST_PER_CUP_BRL
    );
    const breakEvenCupsMonth = Math.ceil(fixedMonthlyOverhead / unitContribution);

    const lastPoint = series[series.length - 1];
    return {
      monthlyCups,
      monthlyRevenue,
      monthlyTotalOpCost,
      monthlyNetProfit,
      netMarginPct,
      breakEvenCupsMonth,
      horizonTotalProfit:
        viewMode === 'acumulado'
          ? lastPoint?.lucroLiquido || 0
          : series.reduce((sum, pt) => sum + pt.lucroLiquido, 0),
    };
  }, [cupsPerDay, ticketPrice, fixedMonthlyOverhead, series, viewMode]);

  const handleExportCsv = () => {
    if (series.length === 0) return;
    const headers = [
      'Mes',
      'Modo',
      'Xicaras_Mes',
      'Receita_Bruta_BRL',
      'Custo_Insumo_CMV_BRL',
      'Custo_Operacional_Salao_BRL',
      'Custo_Operacional_Total_BRL',
      'Lucro_Liquido_Mensal_BRL',
      'Margem_Liquida_Pct',
    ];
    const rows = series.map((pt) =>
      [
        csvSafeCell(pt.monthLabel),
        csvSafeCell(viewMode === 'acumulado' ? 'Acumulado' : 'Mensal'),
        csvSafeCell(pt.xicarasMes),
        csvSafeCell(pt.receitaBruta.toFixed(2)),
        csvSafeCell(pt.custoInsumo.toFixed(2)),
        csvSafeCell(pt.custoOperacionalSalao.toFixed(2)),
        csvSafeCell(pt.custoOperacionalTotal.toFixed(2)),
        csvSafeCell(pt.lucroLiquido.toFixed(2)),
        csvSafeCell(`${pt.margemLiquidaPct.toFixed(1)}%`),
      ].join(';')
    );

    const csvContent = '\uFEFF' + [headers.map(csvSafeCell).join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `talcha-lucro-vs-custo-operacional-${horizonMonths}m.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onStatusFeedback?.(
      'success',
      localize(
        'Projeção de Lucro Mensal vs. Custo Operacional exportada em CSV.',
        'Monthly Profit vs. Operational Cost exported as CSV.',
        'Proyección exportada en CSV.'
      )
    );
  };

  const handleExportPdf = async () => {
    if (exportingPdf || series.length === 0) return;
    setExportingPdf(true);
    try {
      const monthlySeries =
        viewMode === 'acumulado'
          ? series.map((pt, idx) => {
              const prev = idx > 0 ? series[idx - 1] : null;
              const receitaBruta = pt.receitaBruta - (prev?.receitaBruta || 0);
              const custoInsumo = pt.custoInsumo - (prev?.custoInsumo || 0);
              const custoOperacionalSalao = pt.custoOperacionalSalao - (prev?.custoOperacionalSalao || 0);
              const custoOperacionalTotal = pt.custoOperacionalTotal - (prev?.custoOperacionalTotal || 0);
              const lucroLiquido = pt.lucroLiquido - (prev?.lucroLiquido || 0);
              return {
                monthLabel: pt.monthLabel,
                xicarasMes: pt.xicarasMes,
                receitaBruta,
                custoInsumo,
                custoOperacionalSalao,
                custoOperacionalTotal,
                lucroLiquido,
                margemLiquidaPct: receitaBruta > 0 ? (lucroLiquido / receitaBruta) * 100 : 0,
              };
            })
          : series;

      const { reportCode } = await downloadRelatorioFinanceiroEstabelecimentoPdf({
        establishmentName:
          establishmentName || localize('Estabelecimento B2B', 'B2B Partner Venue', 'Establecimiento B2B'),
        language,
        cartasCount,
        totalBlends,
        cupsPerDay,
        operatingDaysPerMonth: 26,
        ticketPriceBrl: ticketPrice,
        fixedMonthlyOverheadBrl: fixedMonthlyOverhead,
        horizonMonths,
        costPerCupBrl: TALCHA_COST_PER_CUP_BRL,
        prepCostPerCupBrl: VARIABLE_PREP_COST_PER_CUP_BRL,
        profitCostSeries: monthlySeries,
        sourceContextLabel: localize(
          `Simulação Lucro vs. Operação (${horizonMonths}M)`,
          `Profit vs. Cost Forecast (${horizonMonths}M)`,
          `Proyección Beneficio vs. Costo (${horizonMonths}M)`
        ),
      });

      onStatusFeedback?.(
        'success',
        localize(
          `Relatório completo de rentabilidade e margens exportado em PDF (${reportCode}).`,
          `Profitability & margin PDF report downloaded (${reportCode}).`,
          `Informe de rentabilidad y márgenes exportado en PDF (${reportCode}).`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Não foi possível gerar o PDF.', 'Could not generate PDF report.', 'Error al generar PDF.')
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <section
      aria-labelledby="heading-lucro-vs-custo-operacional"
      className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5"
    >
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#8B2635] dark:text-[#E88E9B]">
            <Calculator className="w-3.5 h-3.5" />
            <span>
              {localize(
                'Engenharia Financeira B2B · Lucro vs. Operação',
                'B2B Financial Engineering · Profit vs. Cost',
                'Ingeniería Financiera B2B · Beneficio vs. Costo'
              )}
            </span>
          </div>
          <h3
            id="heading-lucro-vs-custo-operacional"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
          >
            {localize(
              'Projeção de Lucro Mensal vs. Custo Operacional',
              'Monthly Profit vs. Operational Cost Projection',
              'Proyección de Beneficio Mensual vs. Costo Operacional'
            )}
          </h3>
          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] max-w-2xl">
            {localize(
              `Comparativo dinâmico para ${establishmentName || 'o estabelecimento'} considerando insumo Talchá (R$ 1,45/dose) + estrutura operacional de preparo e salão.`,
              `Dynamic comparison for ${establishmentName || 'your venue'} combining Talchá whole-leaf input (R$ 1.45/cup) and dining-room operational overhead.`,
              `Comparativa dinámica para ${establishmentName || 'tu local'} combinando insumo Talchá (R$ 1,45/taza) y estructura operativa.`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={localize('Modo de visualização', 'View mode', 'Modo')}
            className="inline-flex items-center p-1 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17]"
          >
            <button
              type="button"
              onClick={() => setViewMode('mensal')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'mensal'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Mensal', 'Monthly', 'Mensual')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('acumulado')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'acumulado'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Acumulado', 'Cumulative', 'Acumulado')}
            </button>
          </div>

          <div
            role="group"
            aria-label={localize('Horizonte em meses', 'Horizon months', 'Horizonte')}
            className="inline-flex items-center p-1 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17]"
          >
            {([6, 12] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonMonths(h)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  horizonMonths === h
                    ? 'bg-[#2E6B34] text-white'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
              >
                {h}M
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || series.length === 0}
            className="px-3 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
            <span>{localize('CSV', 'CSV', 'CSV')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={loading || exportingPdf || series.length === 0}
            aria-label={localize(
              'Exportar relatório completo de lucro e margens em PDF',
              'Export complete profit & margin PDF report',
              'Exportar informe completo en PDF'
            )}
            className="px-3 py-1.5 rounded-xl border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-[#C68A36]" />
            <span>
              {exportingPdf
                ? localize('Gerando...', 'Generating...', 'Generando...')
                : localize('Exportar PDF', 'Export PDF', 'Exportar PDF')}
            </span>
          </button>
        </div>
      </div>

      {/* Interactive Sliders & Ticket Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#211C17] border border-[#EDE3D5] dark:border-[#322921]">
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize('Demanda Estimada', 'Daily Volume', 'Demanda Diaria')}
            </span>
            <span className="font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
              {cupsPerDay} {localize('xícaras/dia', 'cups/day', 'tazas/día')}
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={120}
            step={2}
            value={cupsPerDay}
            onChange={(e) => setCupsPerDay(Number(e.target.value))}
            aria-label={localize('Demanda diária de xícaras', 'Daily cup volume', 'Demanda diaria')}
            className="w-full accent-[#8B2635] cursor-pointer"
          />
          <div className="flex justify-between text-[10.5px] text-[#70675A] dark:text-[#9E9487] tabular-nums">
            <span>10/dia</span>
            <span>{summary.monthlyCups} xícaras/mês</span>
            <span>120/dia</span>
          </div>
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize('Preço Sugerido no Salão', 'Menu Selling Price', 'Precio en Carta')}
            </span>
            <span className="font-bold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
              {formatBrlDecimal(ticketPrice)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {TICKET_OPTIONS.map((price) => (
              <button
                key={price}
                type="button"
                onClick={() => setTicketPrice(price)}
                className={`py-1.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  ticketPrice === price
                    ? 'bg-[#8B2635] border-[#8B2635] text-white'
                    : 'bg-white dark:bg-[#1A1613] border-[#DFD2BF] dark:border-[#3A3027] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#C68A36]'
                }`}
              >
                R$ {price}
              </button>
            ))}
          </div>
          <p className="text-[10.5px] text-[#70675A] dark:text-[#9E9487] tabular-nums">
            {localize(
              `Insumo Talchá: R$ ${TALCHA_COST_PER_CUP_BRL.toFixed(2).replace('.', ',')}/xícara · Preparo: R$ ${VARIABLE_PREP_COST_PER_CUP_BRL.toFixed(2).replace('.', ',')}`,
              `Talchá tea cost: R$ 1.45/cup · Prep cost: R$ 0.75/cup`,
              `Insumo Talchá: R$ 1,45/taza · Preparación: R$ 0,75`
            )}
          </p>
        </div>

        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize('Custo Operacional Fixo (Salão)', 'Monthly Room Overhead', 'Costo Operativo Fijo')}
            </span>
            <span className="font-bold text-[#8F5F14] dark:text-[#F2C374] tabular-nums">
              {formatBrl(fixedMonthlyOverhead)}/mês
            </span>
          </div>
          <input
            type="range"
            min={200}
            max={2500}
            step={50}
            value={fixedMonthlyOverhead}
            onChange={(e) => setFixedMonthlyOverhead(Number(e.target.value))}
            aria-label={localize('Custo operacional fixo mensal', 'Monthly fixed operational cost', 'Costo operacional fijo')}
            className="w-full accent-[#C68A36] cursor-pointer"
          />
          <div className="flex justify-between text-[10.5px] text-[#70675A] dark:text-[#9E9487] tabular-nums">
            <span>R$ 200</span>
            <span>
              {localize('Ponto de equilíbrio:', 'Break-even:', 'Equilibrio:')} {summary.breakEvenCupsMonth} xíc./mês
            </span>
            <span>R$ 2.500</span>
          </div>
        </label>
      </div>

      {/* 4 Single-Elevation KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/80 dark:bg-[#221C17] px-3.5 py-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block">
            {localize('Receita Bruta (Mês)', 'Gross Revenue (Mo)', 'Ingresos Brutos (Mes)')}
          </span>
          {loading ? (
            <div className="h-6 w-24 mt-1 rounded bg-gray-300 dark:bg-neutral-700 animate-pulse" />
          ) : (
            <span className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums">
              {formatBrl(summary.monthlyRevenue)}
            </span>
          )}
        </div>

        <div className="rounded-xl border border-[#8B2635]/25 bg-[#8B2635]/6 dark:bg-[#8B2635]/15 px-3.5 py-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B] block">
            {localize('Custo Operacional Total', 'Total Operational Cost', 'Costo Operacional Total')}
          </span>
          {loading ? (
            <div className="h-6 w-24 mt-1 rounded bg-gray-300 dark:bg-neutral-700 animate-pulse" />
          ) : (
            <span className="font-serif-editorial text-lg sm:text-xl font-bold text-[#8B2635] dark:text-[#F099A5] tabular-nums">
              {formatBrl(summary.monthlyTotalOpCost)}
            </span>
          )}
        </div>

        <div className="rounded-xl border border-[#2E6B34]/25 bg-[#2E6B34]/8 dark:bg-[#2E6B34]/18 px-3.5 py-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#235428] dark:text-[#7FE08A] block">
            {localize('Lucro Líquido Mensal', 'Monthly Net Profit', 'Beneficio Neto Mensual')}
          </span>
          {loading ? (
            <div className="h-6 w-24 mt-1 rounded bg-gray-300 dark:bg-neutral-700 animate-pulse" />
          ) : (
            <span className="font-serif-editorial text-lg sm:text-xl font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums">
              {formatBrl(summary.monthlyNetProfit)}
            </span>
          )}
        </div>

        <div className="rounded-xl border border-[#C68A36]/30 bg-[#C68A36]/10 dark:bg-[#C68A36]/16 px-3.5 py-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F5F14] dark:text-[#F2C374] block">
            {localize(`Lucro Acumulado (${horizonMonths}M)`, `Projected (${horizonMonths}M)`, `Acumulado (${horizonMonths}M)`)}
          </span>
          {loading ? (
            <div className="h-6 w-24 mt-1 rounded bg-gray-300 dark:bg-neutral-700 animate-pulse" />
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="font-serif-editorial text-lg sm:text-xl font-bold text-[#8F5F14] dark:text-[#F3D78E] tabular-nums">
                {formatBrl(summary.horizonTotalProfit)}
              </span>
              <span className="text-[11px] font-bold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums">
                {summary.netMarginPct.toFixed(1)}%
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Recharts ComposedChart: Lucro Mensal (Bar) vs Custo Operacional (Bar) + Receita Bruta (Line) */}
      {loading ? (
        <div
          role="status"
          aria-label={localize('Carregando projeção de lucro vs. custo operacional...', 'Loading profit vs operational cost chart...', 'Cargando gráfico...')}
          className="h-72 w-full rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/70 dark:bg-[#221C17]/70 p-4 flex flex-col justify-between animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-48 rounded bg-gray-200 dark:bg-neutral-800" />
            <div className="h-3 w-28 rounded bg-gray-200 dark:bg-neutral-800" />
          </div>
          <div className="flex-1 flex items-end gap-3 py-4">
            {[28, 36, 44, 52, 58, 64].map((pct, i) => (
              <div key={i} className="flex-1 flex items-end gap-1">
                <div className="flex-1 rounded bg-[#2E6B34]/25" style={{ height: `${pct}%` }} />
                <div className="flex-1 rounded bg-[#8B2635]/20" style={{ height: `${Math.round(pct * 0.35)}%` }} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="h-72 sm:h-80 w-full min-w-0">
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={series} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(198, 138, 54, 0.22)" vertical={false} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fontSize: 11, fill: '#70675A' }}
                axisLine={{ stroke: '#DFD2BF' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatAxisCompact(Number(val) || 0)}
                tick={{ fontSize: 11, fill: '#70675A' }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as MonthlyProfitVsCostPoint | undefined;
                  if (!pt) return null;
                  return (
                    <div className="rounded-xl border border-[#E5DACB] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] px-3.5 py-2.5 shadow-md text-xs space-y-1.5 min-w-[220px]">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-bold uppercase tracking-wider text-[10px] text-[#C68A36]">
                          {pt.monthLabel} ({viewMode === 'acumulado' ? 'Acumulado' : 'Mensal'})
                        </span>
                        <span className="text-[10px] font-semibold text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                          {pt.xicarasMes} xíc.
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 tabular-nums">
                        <span className="text-[#235428] dark:text-[#7FE08A] font-semibold">
                          {localize('Lucro Líquido:', 'Net Profit:', 'Beneficio Neto:')}
                        </span>
                        <span className="font-bold text-[#235428] dark:text-[#7FE08A]">
                          {formatBrl(pt.lucroLiquido)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 tabular-nums">
                        <span className="text-[#8B2635] dark:text-[#F099A5] font-semibold">
                          {localize('Custo Operacional:', 'Operational Cost:', 'Costo Operativo:')}
                        </span>
                        <span className="font-bold text-[#8B2635] dark:text-[#F099A5]">
                          {formatBrl(pt.custoOperacionalTotal)}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#6E6659] dark:text-[#A89E90] pl-2 border-l border-[#DFD2BF] dark:border-[#3A3027] space-y-0.5 tabular-nums">
                        <div>Insumo Talchá (CMV): {formatBrl(pt.custoInsumo)}</div>
                        <div>Operação & Salão: {formatBrl(pt.custoOperacionalSalao)}</div>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#EDE3D5] dark:border-[#2E251D] tabular-nums">
                        <span className="text-[#8F5F14] dark:text-[#F2C374] font-semibold">
                          {localize('Receita Bruta:', 'Gross Revenue:', 'Ingresos Brutos:')}
                        </span>
                        <span className="font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                          {formatBrl(pt.receitaBruta)} ({pt.margemLiquidaPct.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                iconType="circle"
              />
              <Bar
                dataKey="lucroLiquido"
                name={localize('Lucro Líquido Mensal (R$)', 'Monthly Net Profit (R$)', 'Beneficio Neto (R$)')}
                fill="#2E6B34"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="custoOperacionalTotal"
                name={localize('Custo Operacional Total (R$)', 'Total Operational Cost (R$)', 'Costo Operativo Total (R$)')}
                fill="#8B2635"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
              <Line
                type="monotone"
                dataKey="receitaBruta"
                name={localize('Receita Bruta Estimada (R$)', 'Estimated Gross Revenue (R$)', 'Ingresos Brutos (R$)')}
                stroke="#C68A36"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#C68A36', stroke: '#FAF7F2', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#C68A36', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Footer CTA Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#EDE3D5] dark:border-[#2E251D] text-xs">
        <div className="inline-flex items-center gap-2 text-[#5C564D] dark:text-[#C2B8AA]">
          <TrendingUp className="w-4 h-4 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
          <span className="tabular-nums">
            {localize(
              `Margem líquida projetada de ${summary.netMarginPct.toFixed(1)}% · Break-even operacional em ${summary.breakEvenCupsMonth} xícaras/mês.`,
              `Projected net margin of ${summary.netMarginPct.toFixed(1)}% · Operational break-even at ${summary.breakEvenCupsMonth} cups/month.`,
              `Margen neto proyectado del ${summary.netMarginPct.toFixed(1)}% · Equilibrio en ${summary.breakEvenCupsMonth} tazas/mes.`
            )}
          </span>
        </div>

        {onOpenLeadModal && (
          <button
            type="button"
            onClick={() =>
              onOpenLeadModal(
                'proposta',
                `${cupsPerDay} xícaras/dia · Ticket R$ ${ticketPrice} (${establishmentName || 'B2B'})`
              )
            }
            className="px-3.5 py-1.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{localize('Solicitar Condição Atacado', 'Request Wholesale Terms', 'Solicitar Condición B2B')}</span>
          </button>
        )}
      </div>
    </section>
  );
}
