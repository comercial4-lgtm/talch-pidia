/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Coffee,
  FileDown,
  Layers,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downloadRelatorioFinanceiroEstabelecimentoPdf } from '../utils/relatorioFinanceiroPdf';

export interface ComparadorCustosConsultoriaProps {
  onOpenLeadModal?: (interestType?: string, note?: string) => void;
  onNavigateToCarta?: () => void;
  className?: string;
}

type ConventionalOptionId = 'sache_industrial' | 'sache_gourmet' | 'granel_generico';
type HorizonMode = 'mensal' | 'anual';
type ChartViewMode = 'direto' | 'todos';

interface ConventionalProfile {
  id: ConventionalOptionId;
  shortLabel: string;
  shortLabelEn: string;
  shortLabelEs: string;
  name: string;
  nameEn: string;
  nameEs: string;
  subtitle: string;
  subtitleEn: string;
  subtitleEs: string;
  packFormat: string;
  packFormatEn: string;
  packFormatEs: string;
  doseGrams: string;
  nominalCostPerCup: number;
  wastePct: number;
  menuPrice: number;
  reinfusionMultiplier: number;
  reinfusionYield: string;
  reinfusionYieldEn: string;
  reinfusionYieldEs: string;
  shelfLifeNote: string;
  shelfLifeNoteEn: string;
  shelfLifeNoteEs: string;
  experienceNote: string;
  experienceNoteEn: string;
  experienceNoteEs: string;
}

const CONVENTIONAL_OPTIONS: ConventionalProfile[] = [
  {
    id: 'sache_industrial',
    shortLabel: 'Sachê Comercial',
    shortLabelEn: 'Commercial Tea Bag',
    shortLabelEs: 'Saquito Comercial',
    name: 'Sachê Comercial Padrão',
    nameEn: 'Standard Commercial Tea Bag',
    nameEs: 'Saquito Comercial Estándar',
    subtitle: 'Parece barato na compra, mas usa folha triturada (fannings), não re-infusiona e trava o preço em ~R$ 8,50.',
    subtitleEn: 'Looks cheap upfront, but uses crushed fannings, cannot re-steep, and caps menu pricing near R$ 8.50.',
    subtitleEs: 'Parece barato al comprar, pero usa hoja triturada, no re-infusiona y limita el precio en ~R$ 8,50.',
    packFormat: 'Caixa 250 unid · R$ 300,00',
    packFormatEn: '250-bag case · R$ 300.00',
    packFormatEs: 'Caja 250 u. · R$ 300,00',
    doseGrams: '1,5g',
    nominalCostPerCup: 1.2,
    wastePct: 5,
    menuPrice: 8.5,
    reinfusionMultiplier: 1,
    reinfusionYield: '1x (não permite re-infusão)',
    reinfusionYieldEn: '1x (no re-steeping)',
    reinfusionYieldEs: '1x (sin re-infusión)',
    shelfLifeNote: '5,0% (sachês rasgados / umidade)',
    shelfLifeNoteEn: '5.0% (torn bags / humidity)',
    shelfLifeNoteEs: '5,0% (bolsitas rotas / humedad)',
    experienceNote: 'Genérica · xícara comum',
    experienceNoteEn: 'Generic · standard mug',
    experienceNoteEs: 'Genérica · taza común',
  },
  {
    id: 'sache_gourmet',
    shortLabel: 'Sachê Piramidal',
    shortLabelEn: 'Pyramid Tea Bag',
    shortLabelEs: 'Saquito Piramidal',
    name: 'Sachê Piramidal Importado',
    nameEn: 'Imported Pyramid Tea Bag',
    nameEs: 'Saquito Piramidal Importado',
    subtitle: 'Custo unitário alto por importação e nylon/PLA individual, comprimindo a margem do salão para 71,8%.',
    subtitleEn: 'High unit cost driven by import tariffs and individual nylon/PLA packaging, squeezing venue margin.',
    subtitleEs: 'Alto costo unitario por importación y envase individual, comprimiendo margen del salón.',
    packFormat: 'Caixa 15 unid · R$ 57,00',
    packFormatEn: '15-bag box · R$ 57.00',
    packFormatEs: 'Caja 15 u. · R$ 57,00',
    doseGrams: '2,0g',
    nominalCostPerCup: 3.8,
    wastePct: 4,
    menuPrice: 14.0,
    reinfusionMultiplier: 1,
    reinfusionYield: '1x (extração rápida e limitada)',
    reinfusionYieldEn: '1x (limited single steep)',
    reinfusionYieldEs: '1x (extracción única limitada)',
    shelfLifeNote: '4,0% (caixas fracionadas)',
    shelfLifeNoteEn: '4.0% (split cartons)',
    shelfLifeNoteEs: '4,0% (cajas fraccionadas)',
    experienceNote: 'Visual intermediário s/ ritual',
    experienceNoteEn: 'Mid-tier visual, no ritual',
    experienceNoteEs: 'Visual intermedio sin ritual',
  },
  {
    id: 'granel_generico',
    shortLabel: 'Granel Genérico',
    shortLabelEn: 'Generic Loose Leaf',
    shortLabelEs: 'Granel Genérico',
    name: 'Granel Genérico s/ Padrão',
    nameEn: 'Unstandardized Generic Loose Leaf',
    nameEs: 'Granel Genérico sin Estándar',
    subtitle: 'Sem colher dosadora 2g ou lata hermética UV, gera 18% de perda por excesso de dose e oxidação rápida.',
    subtitleEn: 'Lacks calibrated 2g dosing and UV-sealed tins, driving 18% waste from over-dosing and oxidation.',
    subtitleEs: 'Sin dosificador de 2g ni lata UV hermética, genera 18% de merma por sobredosis y oxidación.',
    packFormat: 'Pacote 250g · R$ 225,00',
    packFormatEn: '250g pouch · R$ 225.00',
    packFormatEs: 'Bolsa 250g · R$ 225,00',
    doseGrams: '2,0g+',
    nominalCostPerCup: 1.8,
    wastePct: 18,
    menuPrice: 11.0,
    reinfusionMultiplier: 1,
    reinfusionYield: '1x (inconstante sem padrão)',
    reinfusionYieldEn: '1x (inconsistent steeping)',
    reinfusionYieldEs: '1x (inconstante sin estándar)',
    shelfLifeNote: '18,0% (excesso de dose + oxidação)',
    shelfLifeNoteEn: '18.0% (over-dosing + oxidation)',
    shelfLifeNoteEs: '18,0% (exceso de dosis + oxidación)',
    experienceNote: 'Variável por turno da brigada',
    experienceNoteEn: 'Inconsistent across shifts',
    experienceNoteEs: 'Variable según el turno',
  },
];

const TALCHA_TIN_PRICE = 181.25; // Lata hermética UV B2B 250g (125 doses de 2g)
const TALCHA_UNIT_COST = 1.45; // R$ 1,45 / dose nominal de 2g
const TALCHA_WASTE_PCT = 1.5; // < 2% com colher dosadora 2g + Vapt Vupt

function formatBRL(value: number, decimals = 2): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatCompactBRL(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `R$ ${(value / 1000).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}k`;
  }
  return formatBRL(value, 0);
}

function formatPct(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

export default function ComparadorCustosConsultoria({
  onOpenLeadModal,
  onNavigateToCarta,
  className = '',
}: ComparadorCustosConsultoriaProps) {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  const langCtx = bridge?.useLang?.() || {
    language: 'pt' as const,
    localize: (pt: string) => pt,
  };
  const language: 'pt' | 'en' | 'es' = langCtx.language || 'pt';
  const localize: (pt: string, en?: string, es?: string) => string =
    langCtx.localize || ((pt: string) => pt);

  const [selectedConventionalId, setSelectedConventionalId] =
    useState<ConventionalOptionId>('sache_industrial');
  const [dailyCups, setDailyCups] = useState<number>(25);
  const [talchaPrice, setTalchaPrice] = useState<number>(16);
  const [operatingDays, setOperatingDays] = useState<22 | 26 | 30>(30);
  const [horizon, setHorizon] = useState<HorizonMode>('mensal');
  const [chartView, setChartView] = useState<ChartViewMode>('direto');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const convProfile = useMemo(
    () =>
      CONVENTIONAL_OPTIONS.find((item) => item.id === selectedConventionalId) ||
      CONVENTIONAL_OPTIONS[0],
    [selectedConventionalId]
  );

  const convLabel =
    language === 'en'
      ? convProfile.nameEn
      : language === 'es'
      ? convProfile.nameEs
      : convProfile.name;

  const convShortLabel =
    language === 'en'
      ? convProfile.shortLabelEn
      : language === 'es'
      ? convProfile.shortLabelEs
      : convProfile.shortLabel;

  const convSubtitle =
    language === 'en'
      ? convProfile.subtitleEn
      : language === 'es'
      ? convProfile.subtitleEs
      : convProfile.subtitle;

  const metrics = useMemo(() => {
    const monthsMultiplier = horizon === 'anual' ? 12 : 1;
    const monthlyCups = dailyCups * operatingDays;
    const periodCups = monthlyCups * monthsMultiplier;

    const convRealCostPerCup =
      convProfile.nominalCostPerCup * (1 + convProfile.wastePct / 100);
    const talchaRealCostPerCup = TALCHA_UNIT_COST * (1 + TALCHA_WASTE_PCT / 100);
    const talchaReinfusedCostPerCup = talchaRealCostPerCup / 2;

    const convProfitPerCup = Math.max(0, convProfile.menuPrice - convRealCostPerCup);
    const talchaProfitPerCup = Math.max(0, talchaPrice - talchaRealCostPerCup);

    const convMarginPct =
      convProfile.menuPrice > 0 ? (convProfitPerCup / convProfile.menuPrice) * 100 : 0;
    const talchaMarginPct =
      talchaPrice > 0 ? (talchaProfitPerCup / talchaPrice) * 100 : 0;

    const convCostSharePct = Math.max(0, Math.min(100, 100 - convMarginPct));
    const talchaCostSharePct = Math.max(0, Math.min(100, 100 - talchaMarginPct));

    const convRoiPct =
      convRealCostPerCup > 0 ? (convProfitPerCup / convRealCostPerCup) * 100 : 0;
    const talchaRoiPct =
      talchaRealCostPerCup > 0 ? (talchaProfitPerCup / talchaRealCostPerCup) * 100 : 0;

    const talchaMarkupX =
      talchaRealCostPerCup > 0 ? talchaPrice / talchaRealCostPerCup : 0;
    const convMarkupX =
      convRealCostPerCup > 0 ? convProfile.menuPrice / convRealCostPerCup : 0;

    const convPeriodCost = convRealCostPerCup * periodCups;
    const talchaPeriodCost = talchaRealCostPerCup * periodCups;

    const convPeriodRevenue = convProfile.menuPrice * periodCups;
    const talchaPeriodRevenue = talchaPrice * periodCups;

    const convPeriodProfit = convProfitPerCup * periodCups;
    const talchaPeriodProfit = talchaProfitPerCup * periodCups;

    const monthlyExtraProfit = (talchaProfitPerCup - convProfitPerCup) * monthlyCups;
    const annualExtraProfit = monthlyExtraProfit * 12;
    const extraProfitPerCup = talchaProfitPerCup - convProfitPerCup;
    const costDeltaPerCup = convRealCostPerCup - talchaRealCostPerCup;

    // Proof Thesis calculations ("Por que o mais caro sai mais barato")
    const nominalPremiumPct =
      convProfile.nominalCostPerCup > 0
        ? ((TALCHA_UNIT_COST - convProfile.nominalCostPerCup) /
            convProfile.nominalCostPerCup) *
          100
        : 0;
    const cmvPointReduction = convCostSharePct - talchaCostSharePct;
    const cmvRelativeSavingsPct =
      convCostSharePct > 0 ? (cmvPointReduction / convCostSharePct) * 100 : 0;

    const ticketUpliftBrl = talchaPrice - convProfile.menuPrice;
    const ticketUpliftPct =
      convProfile.menuPrice > 0 ? (ticketUpliftBrl / convProfile.menuPrice) * 100 : 0;
    const monthlyExtraRevenue = ticketUpliftBrl * monthlyCups;

    const convCupsFor1kProfit =
      convProfitPerCup > 0 ? Math.ceil(1000 / convProfitPerCup) : 0;
    const talchaCupsFor1kProfit =
      talchaProfitPerCup > 0 ? Math.ceil(1000 / talchaProfitPerCup) : 0;

    const talchaTinProfit = talchaProfitPerCup * 125;

    return {
      monthlyCups,
      periodCups,
      convRealCostPerCup,
      talchaRealCostPerCup,
      talchaReinfusedCostPerCup,
      convProfitPerCup,
      talchaProfitPerCup,
      convMarginPct,
      talchaMarginPct,
      convCostSharePct,
      talchaCostSharePct,
      convRoiPct,
      talchaRoiPct,
      talchaMarkupX,
      convMarkupX,
      convPeriodCost,
      talchaPeriodCost,
      convPeriodRevenue,
      talchaPeriodRevenue,
      convPeriodProfit,
      talchaPeriodProfit,
      monthlyExtraProfit,
      annualExtraProfit,
      extraProfitPerCup,
      costDeltaPerCup,
      nominalPremiumPct,
      cmvPointReduction,
      cmvRelativeSavingsPct,
      ticketUpliftBrl,
      ticketUpliftPct,
      monthlyExtraRevenue,
      convCupsFor1kProfit,
      talchaCupsFor1kProfit,
      talchaTinProfit,
    };
  }, [convProfile, dailyCups, talchaPrice, operatingDays, horizon]);

  const directChartData = useMemo(
    () => [
      {
        metric: localize('Custo de Insumos', 'Tea Cost', 'Costo de Insumos'),
        convencional: Number(metrics.convPeriodCost.toFixed(0)),
        talcha: Number(metrics.talchaPeriodCost.toFixed(0)),
      },
      {
        metric: localize('Faturamento Bruto', 'Gross Revenue', 'Facturación Bruta'),
        convencional: Number(metrics.convPeriodRevenue.toFixed(0)),
        talcha: Number(metrics.talchaPeriodRevenue.toFixed(0)),
      },
      {
        metric: localize('Lucro Líquido', 'Net Profit', 'Ganancia Neta'),
        convencional: Number(metrics.convPeriodProfit.toFixed(0)),
        talcha: Number(metrics.talchaPeriodProfit.toFixed(0)),
      },
    ],
    [metrics, localize]
  );

  // Full 4-format breakdown for both the Recharts multi-format view and the 4-column table
  const allFormatRows = useMemo(() => {
    const convComputed = CONVENTIONAL_OPTIONS.map((opt) => {
      const realCost = opt.nominalCostPerCup * (1 + opt.wastePct / 100);
      const profit = Math.max(0, opt.menuPrice - realCost);
      const cmvPct = opt.menuPrice > 0 ? (realCost / opt.menuPrice) * 100 : 0;
      const marginPct = 100 - cmvPct;
      const cupsFor1k = profit > 0 ? Math.ceil(1000 / profit) : 0;
      return {
        id: opt.id,
        isTalcha: false,
        shortLabel:
          language === 'en'
            ? opt.shortLabelEn
            : language === 'es'
            ? opt.shortLabelEs
            : opt.shortLabel,
        packFormat:
          language === 'en'
            ? opt.packFormatEn
            : language === 'es'
            ? opt.packFormatEs
            : opt.packFormat,
        doseGrams: opt.doseGrams,
        nominalCost: opt.nominalCostPerCup,
        wastePct: opt.wastePct,
        realCost,
        reinfusedCost: realCost / opt.reinfusionMultiplier,
        reinfusionLabel:
          language === 'en'
            ? opt.reinfusionYieldEn
            : language === 'es'
            ? opt.reinfusionYieldEs
            : opt.reinfusionYield,
        menuPrice: opt.menuPrice,
        cmvPct,
        marginPct,
        profitPerCup: profit,
        cupsFor1k,
        profitPer125Doses: profit * 125,
      };
    });

    const talchaRow = {
      id: 'talcha_b2b',
      isTalcha: true,
      shortLabel: localize('Talchá Granel 250g', 'Talchá Loose-Leaf 250g', 'Talchá Granel 250g'),
      packFormat: localize(
        `Lata UV 250g · ${formatBRL(TALCHA_TIN_PRICE)}`,
        `250g UV Tin · ${formatBRL(TALCHA_TIN_PRICE)}`,
        `Lata UV 250g · ${formatBRL(TALCHA_TIN_PRICE)}`
      ),
      doseGrams: '2,0g',
      nominalCost: TALCHA_UNIT_COST,
      wastePct: TALCHA_WASTE_PCT,
      realCost: metrics.talchaRealCostPerCup,
      reinfusedCost: metrics.talchaReinfusedCostPerCup,
      reinfusionLabel: localize(
        '2x à mesa (400–500ml)',
        '2x tableside (400–500ml)',
        '2x en mesa (400–500ml)'
      ),
      menuPrice: talchaPrice,
      cmvPct: metrics.talchaCostSharePct,
      marginPct: metrics.talchaMarginPct,
      profitPerCup: metrics.talchaProfitPerCup,
      cupsFor1k: metrics.talchaCupsFor1kProfit,
      profitPer125Doses: metrics.talchaTinProfit,
    };

    return [...convComputed, talchaRow];
  }, [language, localize, metrics, talchaPrice]);

  const allFormatsChartData = useMemo(
    () =>
      allFormatRows.map((item) => ({
        name: item.shortLabel,
        custoPorXicara: Number(item.realCost.toFixed(2)),
        lucroPorXicara: Number(item.profitPerCup.toFixed(2)),
        ticketMedio: Number(item.menuPrice.toFixed(2)),
      })),
    [allFormatRows]
  );

  const comparisonRows = useMemo(
    () => [
      {
        label: localize(
          'Custo nominal por unidade / dose',
          'Nominal unit / dose cost',
          'Costo nominal por unidad / dosis'
        ),
        conv: `${formatBRL(convProfile.nominalCostPerCup)} (${convProfile.doseGrams})`,
        talcha: `${formatBRL(TALCHA_UNIT_COST)} (2,0g · Lata 250g)`,
        highlight: TALCHA_UNIT_COST <= convProfile.nominalCostPerCup,
      },
      {
        label: localize(
          'Custo real na bancada (c/ perda)',
          'True bar cost (incl. waste)',
          'Costo real en barra (con merma)'
        ),
        conv: `${formatBRL(metrics.convRealCostPerCup)} (+${convProfile.wastePct}%)`,
        talcha: `${formatBRL(metrics.talchaRealCostPerCup)} (+${TALCHA_WASTE_PCT.toFixed(1).replace('.', '%,').replace('%,', ',')}% perda)`,
        highlight: metrics.costDeltaPerCup > 0,
      },
      {
        label: localize(
          'Custo efetivo com 2ª re-infusão na mesa',
          'Effective cost w/ 2nd tableside steep',
          'Costo efectivo con 2ª re-infusión'
        ),
        conv: `${formatBRL(metrics.convRealCostPerCup)} (${
          language === 'en'
            ? convProfile.reinfusionYieldEn
            : language === 'es'
            ? convProfile.reinfusionYieldEs
            : convProfile.reinfusionYield
        })`,
        talcha: localize(
          `${formatBRL(metrics.talchaReinfusedCostPerCup)} / serviço (até 2x com 2g)`,
          `${formatBRL(metrics.talchaReinfusedCostPerCup)} / steep (up to 2x from 2g)`,
          `${formatBRL(metrics.talchaReinfusedCostPerCup)} / servicio (hasta 2x)`
        ),
        highlight: true,
      },
      {
        label: localize(
          'CMV sobre a venda (quanto consome de cada R$ 100)',
          'COGS ratio (% of every R$ 100 sold)',
          'Costo sobre venta (% de cada R$ 100)'
        ),
        conv: `${formatPct(metrics.convCostSharePct)} (R$ ${metrics.convCostSharePct.toFixed(2).replace('.', ',')})`,
        talcha: `${formatPct(metrics.talchaCostSharePct)} (R$ ${metrics.talchaCostSharePct.toFixed(2).replace('.', ',')})`,
        highlight: metrics.talchaCostSharePct < metrics.convCostSharePct,
      },
      {
        label: localize(
          'Ticket médio suportado no salão',
          'Supported menu price',
          'Precio promedio en carta'
        ),
        conv: formatBRL(convProfile.menuPrice),
        talcha: `${formatBRL(talchaPrice)} (${metrics.ticketUpliftBrl >= 0 ? '+' : ''}${formatBRL(metrics.ticketUpliftBrl)})`,
        highlight: talchaPrice >= convProfile.menuPrice,
      },
      {
        label: localize(
          'Apresentação & ritual à mesa',
          'Tableside ritual & aroma',
          'Ritual y presentación en mesa'
        ),
        conv:
          language === 'en'
            ? convProfile.experienceNoteEn
            : language === 'es'
            ? convProfile.experienceNoteEs
            : convProfile.experienceNote,
        talcha: localize(
          'Display olfativo + Infusor Vapt Vupt',
          'Aroma tubes + Vapt Vupt brewer',
          'Display olfativo + Infusor Vapt Vupt'
        ),
        highlight: true,
      },
    ],
    [metrics, convProfile, talchaPrice, language, localize]
  );

  const handleExportPdf = () => {
    setIsExportingPdf(true);
    try {
      downloadRelatorioFinanceiroEstabelecimentoPdf({
        establishmentName: localize(
          'Estudo Comparativo — Granel Talchá vs. Sachês Comerciais',
          'Comparative Study — Talchá Loose-Leaf vs. Commercial Tea Bags',
          'Estudio Comparativo — Granel Talchá vs. Saquitos Comerciales'
        ),
        segment: localize('Consultoria B2B HORECA', 'HORECA B2B Consulting', 'Consultoría B2B HORECA'),
        language,
        cupsPerDay: dailyCups,
        operatingDaysPerMonth: operatingDays,
        ticketPriceBrl: talchaPrice,
        costPerCupBrl: TALCHA_UNIT_COST,
        horizonMonths: horizon === 'anual' ? 12 : 6,
        annualBenchmarkLabel: convLabel,
        annualBenchmarkCostPerCup: metrics.convRealCostPerCup,
        annualSavingsTotalBrl: Math.max(0, metrics.costDeltaPerCup * metrics.monthlyCups * 12),
        annualExtraProfitTotalBrl: Math.max(0, metrics.annualExtraProfit),
        sourceContextLabel: `Comparativo Consultoria (${convShortLabel} R$ ${convProfile.menuPrice.toFixed(2)} vs Talchá R$ ${talchaPrice.toFixed(2)})`,
      });
    } finally {
      setTimeout(() => setIsExportingPdf(false), 350);
    }
  };

  return (
    <section
      aria-labelledby="comparador-custos-heading"
      className={`rounded-3xl bg-white dark:bg-[#171411] border border-[#E5DACB] dark:border-[#332B24] shadow-xs overflow-hidden ${className}`}
    >
      {/* Header & Benchmark Selector */}
      <div className="p-6 sm:p-8 border-b border-[#EFE7DA] dark:border-[#2C241E] bg-[#FAF7F2]/70 dark:bg-[#1D1915]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B]">
              {localize(
                'Comparativo Financeiro · Granel vs. Sachês Comerciais',
                'Financial Proof · Loose-Leaf vs. Commercial Tea Bags',
                'Comparativo Financiero · Granel vs. Saquitos Comerciales'
              )}
            </div>
            <h2
              id="comparador-custos-heading"
              className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight"
            >
              {localize(
                'Por que o chá especial sai mais barato no caixa do que o sachê comercial',
                'Why Specialty Loose-Leaf Costs Less in Practice Than Commercial Tea Bags',
                'Por qué el té especial resulta más barato en caja que el saquito comercial'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
              {localize(
                'Mesmo com custo nominal R$ 0,25 acima de um sachê comercial simples, a dose exata de 2g com 2ª re-infusão reduz o CMV proporcional sobre a venda, eleva o ticket médio e mais que dobra o lucro líquido por xícara.',
                'Even with a higher nominal dose price than a basic tea bag, precision 2g dosing with 2nd re-steeping cuts relative COGS %, raises average check, and more than doubles net profit per cup.',
                'Incluso con un costo nominal superior al saquito simple, la dosis exacta de 2g con 2ª re-infusión reduce el costo sobre venta, eleva el ticket promedio y duplica la ganancia por taza.'
              )}
            </p>
          </div>

          {/* Conventional Tea Type Segmented Selector */}
          <div className="space-y-1.5 shrink-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E665A] dark:text-[#A8A095]">
              {localize(
                'Comparar Talchá contra:',
                'Compare Talchá against:',
                'Comparar Talchá contra:'
              )}
            </span>
            <div
              role="tablist"
              aria-label={localize(
                'Tipo de chá convencional',
                'Conventional tea benchmark',
                'Tipo de té convencional'
              )}
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23]"
            >
              {CONVENTIONAL_OPTIONS.map((opt) => {
                const active = selectedConventionalId === opt.id;
                const label =
                  language === 'en'
                    ? opt.shortLabelEn
                    : language === 'es'
                    ? opt.shortLabelEs
                    : opt.shortLabel;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedConventionalId(opt.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                      active
                        ? 'bg-[#8B2635] text-white shadow-2xs'
                        : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6 sm:p-8 space-y-8">
        {/* Mathematical Proof Strip: Why "more expensive" is actually cheaper */}
        <div className="rounded-2xl border border-[#DFD2BF] dark:border-[#3A3128] bg-[#FAF7F2] dark:bg-[#1C1814] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7DDD0] dark:border-[#2F2720] pb-3.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8B2635] dark:text-[#E88E9B]">
                {localize(
                  'A Prova Matemática · Custo Nominal vs. Resultado Real',
                  'The Mathematical Proof · Nominal Cost vs. Bottom-Line Reality',
                  'La Prueba Matemática · Costo Nominal vs. Resultado Real'
                )}
              </div>
              <h3 className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] mt-0.5">
                {metrics.nominalPremiumPct > 0
                  ? localize(
                      `Por que pagar ${formatBRL(TALCHA_UNIT_COST)} na dose Talchá sai mais barato que ${formatBRL(convProfile.nominalCostPerCup)} no ${convShortLabel}`,
                      `Why paying ${formatBRL(TALCHA_UNIT_COST)} per Talchá dose beats ${formatBRL(convProfile.nominalCostPerCup)} on ${convShortLabel}`,
                      `Por qué pagar ${formatBRL(TALCHA_UNIT_COST)} en Talchá sale más barato que ${formatBRL(convProfile.nominalCostPerCup)} en ${convShortLabel}`
                    )
                  : localize(
                      `Como Talchá vence o ${convShortLabel} no CMV, na margem e no ticket médio`,
                      `How Talchá outperforms ${convShortLabel} across COGS %, margin, and average check`,
                      `Cómo Talchá supera al ${convShortLabel} en costo sobre venta, margen y ticket promedio`
                    )}
              </h3>
            </div>
            <div className="text-xs font-semibold text-[#2E6B34] dark:text-[#6FD47B] tabular-nums whitespace-nowrap shrink-0">
              {localize(
                `Lucro na lata 250g: ${formatBRL(metrics.talchaTinProfit, 0)}`,
                `Net profit / 250g tin: ${formatBRL(metrics.talchaTinProfit, 0)}`,
                `Ganancia / lata 250g: ${formatBRL(metrics.talchaTinProfit, 0)}`
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Proof 01: Lower CMV% per R$ 100 sold */}
            <div className="rounded-xl bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#332B24] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                <span>{localize('01 · Menor CMV sobre a Venda', '01 · Lower COGS % of Sales', '01 · Menor Costo sobre Venta')}</span>
                <span className="tabular-nums text-[#2E6B34] dark:text-[#6FD47B]">
                  {metrics.cmvPointReduction > 0
                    ? `-${formatPct(metrics.cmvPointReduction)} p.p.`
                    : formatPct(metrics.talchaCostSharePct)}
                </span>
              </div>
              <div className="text-base font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                {localize(
                  `CMV ${formatPct(metrics.talchaCostSharePct)} vs. ${formatPct(metrics.convCostSharePct)}`,
                  `COGS ${formatPct(metrics.talchaCostSharePct)} vs. ${formatPct(metrics.convCostSharePct)}`,
                  `Costo ${formatPct(metrics.talchaCostSharePct)} vs. ${formatPct(metrics.convCostSharePct)}`
                )}
              </div>
              <p className="text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed tabular-nums">
                {localize(
                  `A cada R$ 100 faturados, o ${convShortLabel} consome R$ ${metrics.convCostSharePct.toFixed(2).replace('.', ',')} de insumo. O Talchá consome apenas R$ ${metrics.talchaCostSharePct.toFixed(2).replace('.', ',')} — ${Math.round(metrics.cmvRelativeSavingsPct)}% mais barato proporcionalmente.`,
                  `Out of every R$ 100 in sales, ${convShortLabel} consumes R$ ${metrics.convCostSharePct.toFixed(2)}. Talchá consumes only R$ ${metrics.talchaCostSharePct.toFixed(2)} — ${Math.round(metrics.cmvRelativeSavingsPct)}% cheaper relative to revenue.`,
                  `De cada R$ 100 vendidos, ${convShortLabel} consume R$ ${metrics.convCostSharePct.toFixed(2)}. Talchá solo R$ ${metrics.talchaCostSharePct.toFixed(2)} — ${Math.round(metrics.cmvRelativeSavingsPct)}% más económico.`
                )}
              </p>
            </div>

            {/* Proof 02: Re-infusion Yield */}
            <div className="rounded-xl bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#332B24] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#6FD47B]">
                <span>{localize('02 · 2ª Re-infusão na Mesa', '02 · 2nd Tableside Steep', '02 · 2ª Re-infusión en Mesa')}</span>
                <span className="tabular-nums">2x · 400–500ml</span>
              </div>
              <div className="text-base font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                {localize(
                  `${formatBRL(metrics.talchaReinfusedCostPerCup)} / xícara efetiva`,
                  `${formatBRL(metrics.talchaReinfusedCostPerCup)} / effective cup`,
                  `${formatBRL(metrics.talchaReinfusedCostPerCup)} / taza efectiva`
                )}
              </div>
              <p className="text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed tabular-nums">
                {localize(
                  `Folhas inteiras permitem 2ª extração no infusor Vapt Vupt com os mesmos 2g (${formatBRL(metrics.talchaReinfusedCostPerCup)}/serviço), ficando abaixo até do custo nominal do sachê (${formatBRL(metrics.convRealCostPerCup)}).`,
                  `Whole leaves support a 2nd steep in the Vapt Vupt brewer from the same 2g (${formatBRL(metrics.talchaReinfusedCostPerCup)}/serve), undercutting even ${convShortLabel} (${formatBRL(metrics.convRealCostPerCup)}).`,
                  `Las hojas enteras permiten 2ª extracción con los mismos 2g (${formatBRL(metrics.talchaReinfusedCostPerCup)}/servicio), por debajo del saquito (${formatBRL(metrics.convRealCostPerCup)}).`
                )}
              </p>
            </div>

            {/* Proof 03: Ticket Médio & Fewer Cups Needed */}
            <div className="rounded-xl bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#332B24] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#9E6B22] dark:text-[#F3D78E]">
                <span>{localize('03 · Alavanca de Ticket Médio', '03 · Average Check Uplift', '03 · Impulso al Ticket Promedio')}</span>
                <span className="tabular-nums text-[#2E6B34] dark:text-[#6FD47B]">
                  +{formatPct(metrics.ticketUpliftPct)}
                </span>
              </div>
              <div className="text-base font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                {localize(
                  `${metrics.talchaCupsFor1kProfit} vs. ${metrics.convCupsFor1kProfit} xícaras p/ R$ 1 mil`,
                  `${metrics.talchaCupsFor1kProfit} vs. ${metrics.convCupsFor1kProfit} cups per R$ 1k`,
                  `${metrics.talchaCupsFor1kProfit} vs. ${metrics.convCupsFor1kProfit} tazas para R$ 1 mil`
                )}
              </div>
              <p className="text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed tabular-nums">
                {localize(
                  `Subindo o ticket de ${formatBRL(convProfile.menuPrice)} para ${formatBRL(talchaPrice)}, seu salão adiciona +${formatBRL(metrics.monthlyExtraRevenue, 0)}/mês de receita sem aumentar equipe ou aluguel.`,
                  `Lifting tea check from ${formatBRL(convProfile.menuPrice)} to ${formatBRL(talchaPrice)} adds +${formatBRL(metrics.monthlyExtraRevenue, 0)}/mo revenue with zero extra labor or rent.`,
                  `Elevando el ticket de ${formatBRL(convProfile.menuPrice)} a ${formatBRL(talchaPrice)}, tu salón suma +${formatBRL(metrics.monthlyExtraRevenue, 0)}/mes sin más costos fijos.`
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Top Differential KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#2E6B34]/8 dark:bg-[#2E6B34]/20 border border-[#2E6B34]/25 p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#6FD47B] block">
              {localize('Lucro Extra Mensal', 'Monthly Extra Profit', 'Ganancia Extra Mensual')}
            </span>
            <div className="text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
              +{formatBRL(metrics.monthlyExtraProfit, 0)}
            </div>
            <p className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] tabular-nums">
              {localize(
                `em ${metrics.monthlyCups.toLocaleString('pt-BR')} xícaras/mês`,
                `on ${metrics.monthlyCups.toLocaleString('en-US')} cups/mo`,
                `en ${metrics.monthlyCups.toLocaleString('es-ES')} tazas/mes`
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#1E1A16] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B] block">
              {localize('Ganho Adicional em 12 Meses', '12-Month Profit Upside', 'Ganancia Extra en 12 Meses')}
            </span>
            <div className="text-2xl font-bold text-[#8B2635] dark:text-[#F3D78E] tabular-nums">
              +{formatBRL(metrics.annualExtraProfit, 0)}
            </div>
            <p className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA]">
              {localize(
                `Lucro líquido acima do ${convShortLabel}`,
                `Net profit above ${convShortLabel}`,
                `Ganancia neta sobre ${convShortLabel}`
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#1E1A16] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#C68A36] dark:text-[#F3D78E] block">
              {localize('ROI sobre o Insumo', 'ROI on Tea Cost', 'ROI sobre el Insumo')}
            </span>
            <div className="flex items-baseline gap-2 tabular-nums">
              <strong className="text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                +{Math.round(metrics.talchaRoiPct).toLocaleString('pt-BR')}%
              </strong>
              <span className="text-xs font-semibold text-[#2E6B34] dark:text-[#6FD47B]">
                ({metrics.talchaMarkupX.toFixed(1).replace('.', ',')}x)
              </span>
            </div>
            <p className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] tabular-nums">
              {localize('vs.', 'vs.', 'vs.')} +{Math.round(metrics.convRoiPct).toLocaleString('pt-BR')}% ({convShortLabel})
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#1E1A16] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E665A] dark:text-[#A8A095] block">
              {localize('Lucro Extra por Xícara', 'Extra Profit per Cup', 'Ganancia Extra por Taza')}
            </span>
            <div className="text-2xl font-bold text-[#2E6B34] dark:text-[#6FD47B] tabular-nums">
              +{formatBRL(metrics.extraProfitPerCup)}
            </div>
            <p className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] tabular-nums">
              {localize(
                `Margem Talchá: ${formatPct(metrics.talchaMarginPct)} vs. ${formatPct(metrics.convMarginPct)}`,
                `Talchá margin: ${formatPct(metrics.talchaMarginPct)} vs. ${formatPct(metrics.convMarginPct)}`,
                `Margen Talchá: ${formatPct(metrics.talchaMarginPct)} vs. ${formatPct(metrics.convMarginPct)}`
              )}
            </p>
          </div>
        </div>

        {/* Interactive Volume & Price Sliders */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 p-5 rounded-2xl bg-[#FAF7F2] dark:bg-[#1D1915] border border-[#E5DACB] dark:border-[#332B24]">
          {/* Slider 1: Daily Cups */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="comparador-daily-cups"
                className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2]"
              >
                {localize('Xícaras vendidas / dia', 'Cups sold / day', 'Tazas vendidas / día')}
              </label>
              <span className="text-sm font-bold text-[#8B2635] dark:text-[#F3D78E] tabular-nums">
                {dailyCups} {localize('doses', 'cups', 'tazas')}
              </span>
            </div>
            <input
              id="comparador-daily-cups"
              type="range"
              min={5}
              max={100}
              step={5}
              value={dailyCups}
              onChange={(e) => setDailyCups(Number(e.target.value))}
              className="w-full accent-[#8B2635] cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#70675A] dark:text-[#A8A095]">
              <span>5/dia</span>
              <div className="flex items-center gap-1.5">
                {[15, 25, 60].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDailyCups(preset)}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-colors cursor-pointer tabular-nums ${
                      dailyCups === preset
                        ? 'bg-[#8B2635] text-white'
                        : 'bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <span>100/dia</span>
            </div>
          </div>

          {/* Slider 2: Talchá Menu Price */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="comparador-talcha-price"
                className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2]"
              >
                {localize('Ticket médio Talchá no cardápio', 'Talchá menu check price', 'Precio Talchá en carta')}
              </label>
              <span className="text-sm font-bold text-[#2E6B34] dark:text-[#6FD47B] tabular-nums">
                {formatBRL(talchaPrice)}
              </span>
            </div>
            <input
              id="comparador-talcha-price"
              type="range"
              min={12}
              max={26}
              step={1}
              value={talchaPrice}
              onChange={(e) => setTalchaPrice(Number(e.target.value))}
              className="w-full accent-[#2E6B34] cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#70675A] dark:text-[#A8A095] tabular-nums">
              <span>R$ 12</span>
              <span>
                {localize(
                  `Ticket +${formatBRL(metrics.ticketUpliftBrl)} vs. ${convShortLabel}`,
                  `Check +${formatBRL(metrics.ticketUpliftBrl)} vs. ${convShortLabel}`,
                  `Ticket +${formatBRL(metrics.ticketUpliftBrl)} vs. ${convShortLabel}`
                )}
              </span>
              <span>R$ 26</span>
            </div>
          </div>

          {/* Selector 3: Operating Days */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2]">
                {localize('Dias de funcionamento / mês', 'Operating days / month', 'Días de operación / mes')}
              </span>
              <span className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                {operatingDays}d
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([22, 26, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setOperatingDays(days)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                    operatingDays === days
                      ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                      : 'bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] text-[#5C564D] dark:text-[#C2B8AA] hover:border-[#8B2635]'
                  }`}
                >
                  {days} {localize('dias', 'days', 'días')}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#70675A] dark:text-[#A8A095] tabular-nums">
              {localize(
                `Volume mensal simulado: ${metrics.monthlyCups.toLocaleString('pt-BR')} xícaras (${(metrics.monthlyCups / 125).toFixed(1).replace('.', ',')} latas 250g)`,
                `Monthly volume: ${metrics.monthlyCups.toLocaleString('en-US')} cups (${(metrics.monthlyCups / 125).toFixed(1)} x 250g tins)`,
                `Volumen mensual: ${metrics.monthlyCups.toLocaleString('es-ES')} tazas (${(metrics.monthlyCups / 125).toFixed(1)} latas 250g)`
              )}
            </p>
          </div>
        </div>

        {/* Side-by-Side Unit Economics Split + Recharts Bar Comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left 5 cols: Visual Unit Economics Split per Cup */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                <Scale className="w-4 h-4" />
                <span>
                  {localize(
                    'Raio-X de 1 Xícara Servida',
                    'Per-Cup Cost & Profit Split',
                    'Radiografía de 1 Taza Servida'
                  )}
                </span>
              </div>
              <p className="text-xs text-[#6E665A] dark:text-[#A8A095]">
                {localize(
                  'Fatia do preço de venda que vira custo de insumo (CMV) vs. lucro líquido que fica no seu caixa.',
                  'Share of menu price consumed by tea cost (COGS %) vs. net profit retained by your venue.',
                  'Porción del precio destinada a costo de insumo vs. ganancia neta retenida.'
                )}
              </p>
            </div>

            {/* Conventional Card */}
            <div className="rounded-2xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/60 dark:bg-[#1D1915] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A8A095]">
                    {localize('Referência Convencional', 'Conventional Benchmark', 'Referencia Convencional')}
                  </div>
                  <h3 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF7F2] truncate">
                    {convLabel}
                  </h3>
                  <p className="text-[11px] text-[#6E665A] dark:text-[#A8A095] leading-snug mt-0.5">
                    {convSubtitle}
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-[10px] uppercase font-semibold text-[#70675A] dark:text-[#A8A095] block">
                    {localize('Lucro/xícara', 'Profit/cup', 'Ganancia/taza')}
                  </span>
                  <strong className="text-lg font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                    {formatBRL(metrics.convProfitPerCup)}
                  </strong>
                </div>
              </div>

              {/* Proportional Stacked Bar */}
              <div className="space-y-1.5">
                <div className="h-4 w-full rounded-lg overflow-hidden bg-[#EBE4D8] dark:bg-[#2C241E] flex">
                  <div
                    style={{ width: `${metrics.convCostSharePct}%` }}
                    className="h-full bg-[#A87556] dark:bg-[#C68A36] transition-all duration-300"
                    title={`${localize('Custo Real', 'True Cost')}: ${formatBRL(metrics.convRealCostPerCup)}`}
                  />
                  <div
                    style={{ width: `${metrics.convMarginPct}%` }}
                    className="h-full bg-[#9D9589] dark:bg-[#5E574E] transition-all duration-300"
                    title={`${localize('Lucro Líquido', 'Net Profit')}: ${formatBRL(metrics.convProfitPerCup)}`}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium text-[#5C564D] dark:text-[#C2B8AA] tabular-nums">
                  <span>
                    {localize('CMV real', 'True COGS', 'Costo real')}:{' '}
                    <strong className="text-[#1E1B18] dark:text-white">
                      {formatBRL(metrics.convRealCostPerCup)}
                    </strong>{' '}
                    ({formatPct(metrics.convCostSharePct)})
                  </span>
                  <span>
                    {localize('Margem', 'Margin', 'Margen')}:{' '}
                    <strong className="text-[#1E1B18] dark:text-white">
                      {formatPct(metrics.convMarginPct)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Talchá Card */}
            <div className="rounded-2xl border-2 border-[#2E6B34]/45 dark:border-[#6FD47B]/45 bg-[#2E6B34]/[0.04] dark:bg-[#19281D] p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#6FD47B]">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>{localize('Padrão Talchá B2B', 'Talchá B2B Standard', 'Estándar Talchá B2B')}</span>
                  </div>
                  <h3 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize(
                      'Granel Folhas Inteiras + Vapt Vupt',
                      'Whole-Leaf Loose Tea + Vapt Vupt',
                      'Granel Hojas Enteras + Vapt Vupt'
                    )}
                  </h3>
                  <p className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] leading-snug mt-0.5 tabular-nums">
                    {localize(
                      `Lata UV 250g (${formatBRL(TALCHA_TIN_PRICE)} · 125 doses de 2g) com 2ª re-infusão (${formatBRL(metrics.talchaReinfusedCostPerCup)}/serviço).`,
                      `250g UV tin (${formatBRL(TALCHA_TIN_PRICE)} · 125 x 2g servings) with 2nd steep (${formatBRL(metrics.talchaReinfusedCostPerCup)}/serve).`,
                      `Lata UV 250g (${formatBRL(TALCHA_TIN_PRICE)} · 125 dosis de 2g) con 2ª re-infusión (${formatBRL(metrics.talchaReinfusedCostPerCup)}/servicio).`
                    )}
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-[10px] uppercase font-semibold text-[#2E6B34] dark:text-[#6FD47B] block">
                    {localize('Lucro/xícara', 'Profit/cup', 'Ganancia/taza')}
                  </span>
                  <strong className="text-xl font-bold text-[#2E6B34] dark:text-[#6FD47B]">
                    {formatBRL(metrics.talchaProfitPerCup)}
                  </strong>
                </div>
              </div>

              {/* Proportional Stacked Bar */}
              <div className="space-y-1.5">
                <div className="h-4 w-full rounded-lg overflow-hidden bg-[#DCE8DE] dark:bg-[#233628] flex">
                  <div
                    style={{ width: `${metrics.talchaCostSharePct}%` }}
                    className="h-full bg-[#8B2635] transition-all duration-300"
                    title={`${localize('Custo Real', 'True Cost')}: ${formatBRL(metrics.talchaRealCostPerCup)}`}
                  />
                  <div
                    style={{ width: `${metrics.talchaMarginPct}%` }}
                    className="h-full bg-[#2E6B34] dark:bg-[#49A555] transition-all duration-300"
                    title={`${localize('Lucro Líquido', 'Net Profit')}: ${formatBRL(metrics.talchaProfitPerCup)}`}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium text-[#3F3A34] dark:text-[#D5CEC3] tabular-nums">
                  <span>
                    {localize('CMV real', 'True COGS', 'Costo real')}:{' '}
                    <strong className="text-[#8B2635] dark:text-[#F3D78E]">
                      {formatBRL(metrics.talchaRealCostPerCup)}
                    </strong>{' '}
                    ({formatPct(metrics.talchaCostSharePct)})
                  </span>
                  <span>
                    {localize('Margem retida', 'Retained margin', 'Margen retenido')}:{' '}
                    <strong className="text-[#2E6B34] dark:text-[#6FD47B]">
                      {formatPct(metrics.talchaMarginPct)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 7 cols: Recharts Financial Comparison Chart */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/50 dark:bg-[#1D1915] p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#6FD47B]">
                  <TrendingUp className="w-4 h-4" />
                  <span>
                    {chartView === 'direto'
                      ? localize(
                          'Comparativo Financeiro Consolidado',
                          'Consolidated Financial Comparison',
                          'Comparativo Financiero Consolidado'
                        )
                      : localize(
                          'Lucro & Ticket Médio entre os 4 Formatos',
                          'Profit & Menu Price Across All 4 Formats',
                          'Ganancia y Ticket entre los 4 Formatos'
                        )}
                  </span>
                </div>
                <p className="text-xs text-[#6E665A] dark:text-[#A8A095] mt-0.5 tabular-nums">
                  {chartView === 'direto'
                    ? horizon === 'mensal'
                      ? localize(
                          `Projeção mensal para ${metrics.periodCups.toLocaleString('pt-BR')} xícaras`,
                          `Monthly forecast for ${metrics.periodCups.toLocaleString('en-US')} cups`,
                          `Proyección mensual para ${metrics.periodCups.toLocaleString('es-ES')} tazas`
                        )
                      : localize(
                          `Projeção anual (12 meses · ${metrics.periodCups.toLocaleString('pt-BR')} xícaras)`,
                          `12-month forecast (${metrics.periodCups.toLocaleString('en-US')} cups)`,
                          `Proyección anual (12 meses · ${metrics.periodCups.toLocaleString('es-ES')} tazas)`
                        )
                    : localize(
                        'Comparação unitária (R$/xícara): Custo Real, Lucro Líquido e Ticket Médio suportado',
                        'Unit economics (R$/cup): True Cost, Net Profit & Supported Menu Price',
                        'Economía unitaria (R$/taza): Costo Real, Ganancia Neta y Ticket Promedio'
                      )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {/* Chart Mode Toggle */}
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23]">
                  <button
                    type="button"
                    onClick={() => setChartView('direto')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      chartView === 'direto'
                        ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                        : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                    }`}
                  >
                    {localize('Caixa (R$)', 'Cashflow (R$)', 'Caja (R$)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartView('todos')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      chartView === 'todos'
                        ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                        : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                    }`}
                  >
                    {localize('4 Formatos / Xícara', 'All 4 Formats', '4 Formatos / Taza')}
                  </button>
                </div>

                {chartView === 'direto' && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23]">
                    {(
                      [
                        ['mensal', localize('Mensal', 'Monthly', 'Mensual')],
                        ['anual', localize('12 Meses', '12 Months', '12 Meses')],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setHorizon(mode)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          horizon === mode
                            ? 'bg-[#8B2635] text-white'
                            : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="w-full h-[270px] sm:h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                {chartView === 'direto' ? (
                  <BarChart
                    data={directChartData}
                    margin={{ top: 10, right: 14, left: 4, bottom: 4 }}
                    barGap={8}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DACB" opacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="metric"
                      tick={{ fill: '#6E665A', fontSize: 11, fontWeight: 600 }}
                      axisLine={{ stroke: '#DFD2BF' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(val) => formatCompactBRL(Number(val))}
                      tick={{ fill: '#6E665A', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={62}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatBRL(Number(value ?? 0), 0),
                        String(name ?? ''),
                      ]}
                      contentStyle={{
                        backgroundColor: '#1E1B18',
                        borderColor: '#C68A36',
                        borderRadius: '12px',
                        color: '#FAF7F2',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#FAF7F2', fontWeight: 600 }}
                      labelStyle={{ color: '#F3D78E', fontWeight: 700, marginBottom: '4px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Bar
                      dataKey="convencional"
                      name={convLabel}
                      fill="#B8AA96"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                    <Bar
                      dataKey="talcha"
                      name={localize('Talchá B2B (Granel 250g)', 'Talchá B2B (250g Loose-Leaf)', 'Talchá B2B (Granel 250g)')}
                      fill="#2E6B34"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                ) : (
                  <BarChart
                    data={allFormatsChartData}
                    margin={{ top: 10, right: 14, left: 4, bottom: 4 }}
                    barGap={6}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DACB" opacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#6E665A', fontSize: 10, fontWeight: 600 }}
                      axisLine={{ stroke: '#DFD2BF' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(val) => `R$ ${Number(val).toFixed(0)}`}
                      tick={{ fill: '#6E665A', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={54}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatBRL(Number(value ?? 0), 2),
                        String(name ?? ''),
                      ]}
                      contentStyle={{
                        backgroundColor: '#1E1B18',
                        borderColor: '#C68A36',
                        borderRadius: '12px',
                        color: '#FAF7F2',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#FAF7F2', fontWeight: 600 }}
                      labelStyle={{ color: '#F3D78E', fontWeight: 700, marginBottom: '4px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Bar
                      dataKey="custoPorXicara"
                      name={localize('Custo Real / Xícara', 'True Cost / Cup', 'Costo Real / Taza')}
                      fill="#8B2635"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="lucroPorXicara"
                      name={localize('Lucro Líquido / Xícara', 'Net Profit / Cup', 'Ganancia Neta / Taza')}
                      fill="#2E6B34"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="ticketMedio"
                      name={localize('Ticket Médio na Carta', 'Menu Ticket Price', 'Ticket Promedio')}
                      fill="#C68A36"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Complete 4-Column Loose-Leaf vs. Commercial Tea Bags Cost Matrix */}
        <div className="rounded-2xl border border-[#E5DACB] dark:border-[#352C23] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FAF7F2] dark:bg-[#1D1915] border-b border-[#E5DACB] dark:border-[#352C23] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E1B18] dark:text-[#FAF7F2]">
              <Layers className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
              <span>
                {localize(
                  'Matriz Completa de Custos: Granel Talchá vs. Sachês Comerciais vs. Granel Genérico',
                  'Complete Cost & Margin Matrix: Talchá Loose-Leaf vs. Commercial Tea Bags',
                  'Matriz Completa de Costos: Granel Talchá vs. Saquitos Comerciales'
                )}
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A8A095]">
              {localize(
                'Todos os 4 formatos lado a lado · Base 125 doses (250g)',
                'All 4 formats side by side · 125-serving basis (250g)',
                'Los 4 formatos lado a lado · Base 125 dosis (250g)'
              )}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[740px]">
              <thead>
                <tr className="bg-white dark:bg-[#171411] border-b border-[#EFE7DA] dark:border-[#2C241E] text-[#6E665A] dark:text-[#A8A095]">
                  <th className="py-3 px-4 font-semibold">
                    {localize('Indicador Financeiro & Operacional', 'Financial & Operational Metric', 'Indicador Financiero y Operativo')}
                  </th>
                  {allFormatRows.map((col) => (
                    <th
                      key={col.id}
                      className={`py-3 px-4 font-bold ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/8 dark:bg-[#2E6B34]/20 text-[#2E6B34] dark:text-[#6FD47B]'
                          : col.id === selectedConventionalId
                          ? 'text-[#8B2635] dark:text-[#E88E9B]'
                          : 'text-[#5C564D] dark:text-[#C2B8AA]'
                      }`}
                    >
                      {col.shortLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] dark:divide-[#2C241E]">
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Embalagem & Preço B2B', 'Pack Format & B2B Price', 'Envase y Precio B2B')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-semibold text-[#1E1B18] dark:text-[#FAF7F2]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      {col.packFormat}
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Custo Nominal da Dose', 'Nominal Dose Cost', 'Costo Nominal por Dosis')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-semibold text-[#1E1B18] dark:text-[#FAF7F2]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      {formatBRL(col.nominalCost)} ({col.doseGrams})
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Perda Operacional + Custo Real 1ª Dose', 'Waste Rate + True 1st Steep Cost', 'Merma Operativa + Costo Real')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-semibold text-[#2E6B34] dark:text-[#6FD47B]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      {formatBRL(col.realCost)} ({col.wastePct.toFixed(1).replace('.', ',')}%)
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Custo Efetivo c/ Re-infusão à Mesa', 'Effective Cost w/ Re-steeping', 'Costo Efectivo c/ Re-infusión')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-bold text-[#2E6B34] dark:text-[#6FD47B]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      <div>{formatBRL(col.reinfusedCost)}</div>
                      <div className="text-[10px] opacity-80">{col.reinfusionLabel}</div>
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Ticket Médio no Cardápio', 'Supported Menu Price', 'Ticket Promedio en Carta')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-bold text-[#1E1B18] dark:text-[#FAF7F2]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      {formatBRL(col.menuPrice)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('CMV Real (% sobre Venda)', 'True COGS (% of Revenue)', 'Costo sobre Venta (%)')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-bold text-[#2E6B34] dark:text-[#6FD47B]'
                          : 'text-[#8B2635] dark:text-[#E88E9B] font-semibold'
                      }`}
                    >
                      {formatPct(col.cmvPct)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Lucro Líquido / Xícara (Margem)', 'Net Profit / Cup (Margin)', 'Ganancia Neta / Taza (Margen)')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-bold text-[#2E6B34] dark:text-[#6FD47B]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      {formatBRL(col.profitPerCup)} ({formatPct(col.marginPct)})
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-[#171411]">
                  <td className="py-2.5 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Xícaras p/ Lucrar R$ 1.000', 'Cups Needed for R$ 1k Profit', 'Tazas para Ganar R$ 1.000')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-2.5 px-4 tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/[0.04] dark:bg-[#2E6B34]/10 font-bold text-[#2E6B34] dark:text-[#6FD47B]'
                          : 'text-[#635B4E] dark:text-[#B5ACA0]'
                      }`}
                    >
                      {col.cupsFor1k} {localize('xícaras', 'cups', 'tazas')}
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#FAF7F2]/50 dark:bg-[#1D1915]/70">
                  <td className="py-3 px-4 font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                    {localize('Retorno Líquido em 125 Doses (1 Lata)', 'Net Profit per 125 Servings (1 Tin)', 'Retorno Neto en 125 Dosis (1 Lata)')}
                  </td>
                  {allFormatRows.map((col) => (
                    <td
                      key={col.id}
                      className={`py-3 px-4 font-bold tabular-nums ${
                        col.isTalcha
                          ? 'bg-[#2E6B34]/12 dark:bg-[#2E6B34]/25 text-[#2E6B34] dark:text-[#6FD47B]'
                          : 'text-[#1E1B18] dark:text-[#FAF7F2]'
                      }`}
                    >
                      {formatBRL(col.profitPer125Doses, 0)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Head-to-Head Operational Summary Table */}
        <div className="rounded-2xl border border-[#E5DACB] dark:border-[#352C23] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FAF7F2] dark:bg-[#1D1915] border-b border-[#E5DACB] dark:border-[#352C23] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E1B18] dark:text-[#FAF7F2]">
              <CheckCircle2 className="w-4 h-4 text-[#2E6B34] dark:text-[#6FD47B]" />
              <span>
                {localize(
                  `Resumo Executivo: Talchá Granel vs. ${convLabel}`,
                  `Executive Summary: Talchá Loose-Leaf vs. ${convLabel}`,
                  `Resumen Ejecutivo: Talchá Granel vs. ${convLabel}`
                )}
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A8A095] hidden sm:inline">
              {localize('Base: dose padrão 2g', 'Basis: 2g standard dose', 'Base: dosis estándar 2g')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-white dark:bg-[#171411] border-b border-[#EFE7DA] dark:border-[#2C241E] text-[#6E665A] dark:text-[#A8A095]">
                  <th className="py-3 px-4 font-semibold">
                    {localize('Critério de Avaliação', 'Evaluation Criteria', 'Criterio de Evaluación')}
                  </th>
                  <th className="py-3 px-4 font-semibold">{convLabel}</th>
                  <th className="py-3 px-4 font-bold text-[#2E6B34] dark:text-[#6FD47B]">
                    Talchá B2B (250g)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] dark:divide-[#2C241E]">
                {comparisonRows.map((row, idx) => (
                  <tr
                    key={idx}
                    className="bg-white dark:bg-[#171411] hover:bg-[#FAF7F2]/60 dark:hover:bg-[#1D1915]/70 transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                      {row.label}
                    </td>
                    <td className="py-3 px-4 text-[#635B4E] dark:text-[#B5ACA0] tabular-nums">
                      {row.conv}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#2E6B34] dark:text-[#6FD47B] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        {row.highlight && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span>{row.talcha}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Action Footer */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#EFE7DA] dark:border-[#2C241E]">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#5C564D] dark:text-[#C2B8AA]">
            <ShieldCheck className="w-4 h-4 text-[#C68A36] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              {localize(
                'Valores de referência para latas herméticas B2B de 250g e 500g com dosador 2g e treinamento de brigada incluso.',
                'Benchmark figures based on 250g & 500g UV-sealed B2B tins with 2g scoop and staff training included.',
                'Valores de referencia para latas B2B de 250g y 500g con dosificador de 2g y capacitación incluida.'
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="px-4 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3128] bg-white dark:bg-[#1D1915] hover:border-[#2E6B34] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <FileDown className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#6FD47B]" />
              <span>
                {isExportingPdf
                  ? localize('Gerando PDF...', 'Generating PDF...', 'Generando PDF...')
                  : localize('Baixar Estudo em PDF', 'Download PDF Study', 'Descargar Estudio PDF')}
              </span>
            </button>
            {onNavigateToCarta && (
              <button
                type="button"
                onClick={onNavigateToCarta}
                className="px-4 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3128] bg-white dark:bg-[#1D1915] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Coffee className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                <span>{localize('Montar Carta de Chás', 'Build Tea Menu', 'Armar Carta de Tés')}</span>
              </button>
            )}
            {onOpenLeadModal && (
              <button
                type="button"
                onClick={() =>
                  onOpenLeadModal(
                    'especialista',
                    `Comparativo Consultoria (${convLabel} vs Talchá · ${dailyCups} doses/dia · Lucro extra estimado ${formatBRL(metrics.monthlyExtraProfit, 0)}/mês)`
                  )
                }
                className="px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap shrink-0"
              >
                <span>
                  {localize(
                    'Solicitar Estudo & Tabela B2B',
                    'Request B2B Cost Study',
                    'Solicitar Estudio B2B'
                  )}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
