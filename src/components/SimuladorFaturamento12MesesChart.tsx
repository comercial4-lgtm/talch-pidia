import React, { useMemo, useState } from 'react';
import {
  Area,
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
import { TrendingUp } from 'lucide-react';

export interface SimuladorFaturamento12MesesChartProps {
  salePrice: number;
  costPerCup: number;
  cupsPerDay: number;
  daysPerMonth?: number;
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
}

type GrowthScenario = 'conservador' | 'realista' | 'acelerado' | 'personalizado';
type ProjectionViewMode = 'mensal' | 'acumulado';

interface MonthProjectionPoint {
  monthNumber: number;
  monthLabel: string;
  fullMonthLabel: string;
  cupsMonth: number;
  monthlyRevenue: number;
  monthlyCost: number;
  monthlyProfit: number;
  cumulativeRevenue: number;
  cumulativeCost: number;
  cumulativeProfit: number;
  displayRevenue: number;
  displayCost: number;
  displayProfit: number;
  marginPct: number;
  growthFromM1Pct: number;
}

const SCENARIO_PRESETS: Array<{
  id: Exclude<GrowthScenario, 'personalizado'>;
  ratePct: number;
  pt: string;
  en: string;
  es: string;
}> = [
  { id: 'conservador', ratePct: 4.0, pt: 'Conservador (+4%/mês)', en: 'Conservative (+4%/mo)', es: 'Conservador (+4%/mes)' },
  { id: 'realista', ratePct: 7.5, pt: 'Realista (+7,5%/mês)', en: 'Realistic (+7.5%/mo)', es: 'Realista (+7,5%/mes)' },
  { id: 'acelerado', ratePct: 12.0, pt: 'Acelerado (+12%/mês)', en: 'Accelerated (+12%/mo)', es: 'Acelerado (+12%/mes)' },
];

function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function formatAxisCompact(value: number): string {
  if (Math.abs(value) >= 1000000) {
    return `R$ ${(value / 1000000).toFixed(1).replace('.', ',')}M`;
  }
  if (Math.abs(value) >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${Math.round(value)}`;
}

export default function SimuladorFaturamento12MesesChart({
  salePrice,
  costPerCup,
  cupsPerDay,
  daysPerMonth = 26,
  establishmentName,
  language = 'pt',
}: SimuladorFaturamento12MesesChartProps) {
  const localize = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const [scenario, setScenario] = useState<GrowthScenario>('realista');
  const [monthlyGrowthPct, setMonthlyGrowthPct] = useState<number>(7.5);
  const [viewMode, setViewMode] = useState<ProjectionViewMode>('mensal');

  const safePrice = Number.isFinite(salePrice) && salePrice > 0 ? salePrice : 16;
  const safeCost = Number.isFinite(costPerCup) && costPerCup >= 0 ? costPerCup : 1.45;
  const safeCups = Number.isFinite(cupsPerDay) && cupsPerDay > 0 ? cupsPerDay : 15;
  const safeDays = Number.isFinite(daysPerMonth) && daysPerMonth > 0 ? Math.min(31, daysPerMonth) : 26;

  const monthNames = useMemo(
    () =>
      language === 'en'
        ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        : language === 'es'
          ? ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
          : ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
    [language]
  );

  const series = useMemo<MonthProjectionPoint[]>(() => {
    const now = new Date();
    const rate = Math.max(0, monthlyGrowthPct) / 100;
    const baseMonthlyCups = safeCups * safeDays;

    let accRevenue = 0;
    let accCost = 0;
    let accProfit = 0;

    const points: MonthProjectionPoint[] = [];

    for (let i = 0; i < 12; i += 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const calLabel = `${monthNames[dt.getMonth()] || 'M'}/${String(dt.getFullYear()).slice(-2)}`;
      const growthFactor = Math.pow(1 + rate, i);
      const cupsMonth = Math.round(baseMonthlyCups * growthFactor);
      const monthlyRevenue = Math.round(cupsMonth * safePrice);
      const monthlyCost = Math.round(cupsMonth * safeCost);
      const monthlyProfit = Math.max(0, monthlyRevenue - monthlyCost);

      accRevenue += monthlyRevenue;
      accCost += monthlyCost;
      accProfit += monthlyProfit;

      const isCumulative = viewMode === 'acumulado';
      const displayRevenue = isCumulative ? accRevenue : monthlyRevenue;
      const displayCost = isCumulative ? accCost : monthlyCost;
      const displayProfit = isCumulative ? accProfit : monthlyProfit;
      const marginPct = monthlyRevenue > 0 ? (monthlyProfit / monthlyRevenue) * 100 : 0;

      points.push({
        monthNumber: i + 1,
        monthLabel: `M${i + 1} · ${calLabel}`,
        fullMonthLabel: `${localize('Mês', 'Month', 'Mes')} ${i + 1} (${calLabel})`,
        cupsMonth,
        monthlyRevenue,
        monthlyCost,
        monthlyProfit,
        cumulativeRevenue: accRevenue,
        cumulativeCost: accCost,
        cumulativeProfit: accProfit,
        displayRevenue,
        displayCost,
        displayProfit,
        marginPct,
        growthFromM1Pct: (growthFactor - 1) * 100,
      });
    }

    return points;
  }, [monthlyGrowthPct, safeCups, safeDays, safePrice, safeCost, viewMode, monthNames, language]);

  const summary = useMemo(() => {
    const first = series[0];
    const last = series[series.length - 1];
    const m1Rev = first?.monthlyRevenue ?? 0;
    const m12Rev = last?.monthlyRevenue ?? 0;
    const total12mRev = last?.cumulativeRevenue ?? 0;
    const total12mCost = last?.cumulativeCost ?? 0;
    const total12mProfit = last?.cumulativeProfit ?? 0;
    const total12mCups = series.reduce((sum, pt) => sum + pt.cupsMonth, 0);
    const expansionPct = m1Rev > 0 ? ((m12Rev - m1Rev) / m1Rev) * 100 : 0;

    return {
      m1Rev,
      m12Rev,
      total12mRev,
      total12mCost,
      total12mProfit,
      total12mCups,
      expansionPct,
    };
  }, [series]);

  const handleSelectScenario = (presetId: Exclude<GrowthScenario, 'personalizado'>, ratePct: number) => {
    setScenario(presetId);
    setMonthlyGrowthPct(ratePct);
  };

  return (
    <div id="talcha-simulador-12m-scope" className="w-full">
      <section
        id="simulador-crescimento-12m"
        aria-labelledby="simulador-12m-heading"
        className="rounded-2xl bg-[#FAF8F5] dark:bg-[#151311] border border-[#E3DBD0] dark:border-[#332C24] p-4 sm:p-5 space-y-5"
      >
        {/* Header & View Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-[#EAE1D3] dark:border-[#2C2620]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {localize(
                  'Projeção de Crescimento · 12 Meses',
                  '12-Month Revenue Growth Projection',
                  'Proyección de Crecimiento · 12 Meses'
                )}
              </span>
            </div>
            <h4
              id="simulador-12m-heading"
              className="font-serif-editorial text-base sm:text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
            >
              {localize(
                'Evolução do Faturamento com Chás ao Longo de 12 Meses',
                '12-Month Specialty Tea Revenue Trajectory',
                'Evolución de la Facturación con Tés a 12 Meses'
              )}
            </h4>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
              {localize(
                `Simulação dinâmica para ${establishmentName || 'o salão'} partindo de ${safeCups} xíc./dia a R$ ${safePrice.toFixed(2).replace('.', ',')} (${safeDays} dias/mês).`,
                `Live trajectory for ${establishmentName || 'your venue'} starting at ${safeCups} cups/day at R$ ${safePrice.toFixed(2)} (${safeDays} days/mo).`,
                `Simulación dinámica para ${establishmentName || 'el local'} partiendo de ${safeCups} tazas/día a R$ ${safePrice.toFixed(2).replace('.', ',')} (${safeDays} días/mes).`
              )}
            </p>
          </div>

          <div
            role="group"
            aria-label={localize('Modo de exibição do gráfico de 12 meses', '12-month chart display mode', 'Modo del gráfico')}
            className="inline-flex items-center self-start lg:self-auto p-1 rounded-xl bg-white dark:bg-[#201D19] border border-[#DDD5C7] dark:border-[#383229] text-xs shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('mensal')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'mensal'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#6B655B] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Evolução Mensal', 'Monthly Curve', 'Evolución Mensual')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('acumulado')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'acumulado'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#6B655B] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
              }`}
            >
              {localize('Acumulado 12M', '12M Cumulative', 'Acumulado 12M')}
            </button>
          </div>
        </div>

        {/* Interactive Growth Rate & Scenario Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            {SCENARIO_PRESETS.map((preset) => {
              const isActive = scenario === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectScenario(preset.id, preset.ratePct)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-[#2E6B34] border-[#2E6B34] text-white'
                      : 'bg-white dark:bg-[#1E1B18] border-[#DDD5C7] dark:border-[#383229] text-[#4E483E] dark:text-[#D5CCC0] hover:border-[#8B2635]'
                  }`}
                >
                  {localize(preset.pt, preset.en, preset.es)}
                </button>
              );
            })}
          </div>

          <label className="lg:col-span-5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#4E483E] dark:text-[#D5CCC0]">
                {localize('Taxa de crescimento mensal:', 'Monthly growth rate:', 'Tasa de crecimiento mensual:')}
              </span>
              <span className="font-mono font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                +{monthlyGrowthPct.toFixed(1).replace('.', ',')}% / {localize('mês', 'mo', 'mes')}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={monthlyGrowthPct}
              onChange={(e) => {
                setScenario('personalizado');
                setMonthlyGrowthPct(parseFloat(e.target.value));
              }}
              aria-label={localize('Taxa de crescimento mensal de faturamento (%)', 'Monthly revenue growth rate (%)', 'Tasa de crecimiento mensual (%)')}
              className="w-full accent-[#8B2635] cursor-pointer"
            />
          </label>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E8DFD3] dark:border-[#2C2620] px-3.5 py-3">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A7367] dark:text-[#A8A095] block">
              {localize('Mês 1 vs. Mês 12', 'Month 1 vs. Month 12', 'Mes 1 vs. Mes 12')}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 tabular-nums flex-wrap">
              <span className="text-sm font-semibold text-[#5C564D] dark:text-[#C2B8AA]">
                {formatBrl(summary.m1Rev)}
              </span>
              <span className="text-[#A89E90]" aria-hidden="true">→</span>
              <span className="font-serif-editorial text-xl font-bold text-[#8B2635] dark:text-[#E88E9B]">
                {formatBrl(summary.m12Rev)}
              </span>
              <span className="text-xs font-bold text-[#2E6B34] dark:text-[#6FD47B]">
                (+{summary.expansionPct.toFixed(0)}%)
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E8DFD3] dark:border-[#2C2620] px-3.5 py-3">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A7367] dark:text-[#A8A095] block">
              {localize('Faturamento Total (12 Meses)', 'Total 12-Month Revenue', 'Facturación Total (12 Meses)')}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
              <span className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {formatBrl(summary.total12mRev)}
              </span>
              <span className="text-[11px] text-[#7A7367] dark:text-[#A89E90]">
                · {summary.total12mCups.toLocaleString('pt-BR')} {localize('xíc.', 'cups', 'tazas')}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#EBF5ED]/75 dark:bg-[#1A2E20]/70 border border-[#CDE5D2] dark:border-[#28472E] px-3.5 py-3">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#76DB83] block">
              {localize('Lucro Líquido Acumulado (12M)', '12M Cumulative Net Profit', 'Beneficio Neto Acumulado (12M)')}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
              <span className="font-serif-editorial text-xl font-bold text-[#2E6B34] dark:text-[#6FD47B]">
                {formatBrl(summary.total12mProfit)}
              </span>
              <span className="text-[11px] text-[#4C7A52] dark:text-[#9ECFA4]">
                ({localize('insumo', 'cost', 'insumo')}: {formatBrl(summary.total12mCost)})
              </span>
            </div>
          </div>
        </div>

        {/* Recharts ComposedChart: Revenue Area + Net Profit Line + Botanical Cost Bar */}
        <div
          id="simulador-crescimento-12m-chart"
          className="w-full h-72 sm:h-80 bg-white dark:bg-[#1A1714] rounded-xl border border-[#EAE1D3] dark:border-[#2C2620] p-2 sm:p-3"
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
              <defs>
                <linearGradient id="talchaSim12mRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B2635" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#8B2635" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(198, 138, 54, 0.22)" />
              <XAxis
                dataKey="monthLabel"
                tick={{ fontSize: 10.5, fill: '#7A7367' }}
                axisLine={{ stroke: '#DDD5C7' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(val) => formatAxisCompact(Number(val) || 0)}
                tick={{ fontSize: 11, fill: '#7A7367' }}
                axisLine={false}
                tickLine={false}
                width={70}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as MonthProjectionPoint | undefined;
                  if (!pt) return null;

                  return (
                    <div className="bg-[#1E1B18] text-white p-3.5 rounded-xl shadow-xl border border-[#383229] text-xs space-y-1.5 min-w-[235px]">
                      <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-white/10">
                        <span className="font-serif-editorial font-bold text-sm text-[#FAF7F2]">
                          {pt.fullMonthLabel}
                        </span>
                        <span className="font-mono text-[10.5px] text-[#F3D78E] tabular-nums">
                          {pt.cupsMonth.toLocaleString('pt-BR')} {localize('xíc./mês', 'cups/mo', 'tazas/mes')}
                        </span>
                      </div>
                      <div className="space-y-1 font-mono text-[11px] tabular-nums">
                        <div className="flex items-center justify-between gap-4 text-[#F3A8B2] font-bold">
                          <span>
                            {viewMode === 'acumulado'
                              ? localize('Faturamento Acum.:', 'Cum. Revenue:', 'Facturación Acum.:')
                              : localize('Faturamento Mês:', 'Monthly Revenue:', 'Facturación Mes:')}
                          </span>
                          <span>{formatBrl(pt.displayRevenue)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-[#6FD47B] font-bold">
                          <span>
                            {viewMode === 'acumulado'
                              ? localize('Lucro Líquido Acum.:', 'Cum. Net Profit:', 'Beneficio Acum.:')
                              : localize('Lucro Líquido Mês:', 'Monthly Profit:', 'Beneficio Mes:')}
                          </span>
                          <span>+{formatBrl(pt.displayProfit)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-[#E6B87D]">
                          <span>{localize('Custo Insumo Talchá:', 'Botanical Cost:', 'Costo Insumo:')}</span>
                          <span>{formatBrl(pt.displayCost)}</span>
                        </div>
                      </div>
                      <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[10.5px] text-white/75 tabular-nums">
                        <span>
                          {localize('Expansão vs. M1:', 'Growth vs. M1:', 'Expansión vs. M1:')}{' '}
                          <strong className="text-[#F3D78E]">+{pt.growthFromM1Pct.toFixed(0)}%</strong>
                        </span>
                        <span>
                          {localize('Margem:', 'Margin:', 'Margen:')}{' '}
                          <strong className="text-white">{pt.marginPct.toFixed(1)}%</strong>
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                verticalAlign="top"
                height={32}
                wrapperStyle={{ fontSize: '11px', paddingTop: '0px' }}
                iconType="circle"
              />
              <Bar
                dataKey="displayCost"
                name={localize('Custo de Insumo (R$)', 'Botanical Cost (R$)', 'Costo de Insumo (R$)')}
                fill="#C47D3B"
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
              />
              <Area
                type="monotone"
                dataKey="displayRevenue"
                name={localize('Faturamento Projetado (R$)', 'Projected Revenue (R$)', 'Facturación Proyectada (R$)')}
                stroke="#8B2635"
                strokeWidth={2.5}
                fill="url(#talchaSim12mRevGrad)"
                activeDot={{ r: 5.5, fill: '#8B2635', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="displayProfit"
                name={localize('Lucro Líquido (R$)', 'Net Profit (R$)', 'Beneficio Neto (R$)')}
                stroke="#2E6B34"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#2E6B34', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#2E6B34', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
