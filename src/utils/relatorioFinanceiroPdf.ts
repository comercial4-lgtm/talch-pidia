import { jsPDF } from 'jspdf';

export type ReportLanguage = 'pt' | 'en' | 'es';

export interface MonthlyRevenuePointInput {
  monthLabel: string;
  receitaPotencialMensal: number;
  lucroBrutoEstimado: number;
  cartasAcumuladas?: number;
  blendsAcumulados?: number;
}

export interface MonthlyProfitCostPointInput {
  monthLabel: string;
  xicarasMes: number;
  receitaBruta: number;
  custoInsumo: number;
  custoOperacionalSalao: number;
  custoOperacionalTotal: number;
  lucroLiquido: number;
  margemLiquidaPct: number;
}

export interface BlendProfitabilityInput {
  name: string;
  category?: string;
  costPerCupBrl: number;
  suggestedPriceBrl: number;
  prepCostBrl?: number;
  netProfitPerCupBrl: number;
  marginPct: number;
  monthlyCups: number;
  monthlyRevenueBrl: number;
  monthlyProfitBrl: number;
  monthlyTins?: number;
  volumeSharePct?: number;
  profitSharePct?: number;
}

export interface AnnualSavingsPointInput {
  monthLabel: string;
  custoConvencionalAcum: number;
  custoTalchaAcum: number;
  economiaInsumoAcum: number;
  lucroConvencionalAcum?: number;
  lucroTalchaAcum?: number;
  ganhoLucroAcum?: number;
}

export interface CartaReportItemInput {
  name: string;
  businessType?: string;
  itemCount?: number;
  statusLabel?: string;
  updatedAt?: string;
}

export interface ProposalReportItemInput {
  company: string;
  statusLabel: string;
  interestLabel?: string;
  estimatedQuantity?: string;
  createdAt?: string;
}

export interface AnalyticsRowInput {
  month: string;
  doses: number;
  vendas: number;
  economia: number;
  margemPerc: number;
  pedidosB2B?: number;
}

export interface EstablishmentProfitabilityReportOptions {
  establishmentName: string;
  partnerName?: string;
  segment?: string;
  city?: string;
  language?: ReportLanguage;
  clientLogoDataUrl?: string | null;

  // High-level KPIs & simulation settings
  cartasCount?: number;
  totalBlends?: number;
  approvedProposalsCount?: number;
  pendingProposalsCount?: number;
  inReviewProposalsCount?: number;
  monthlyPotentialRevenue?: number;
  monthlyGrossProfit?: number;

  // Operational simulator parameters
  cupsPerDay?: number;
  operatingDaysPerMonth?: number;
  ticketPriceBrl?: number;
  fixedMonthlyOverheadBrl?: number;
  horizonMonths?: 6 | 12;
  costPerCupBrl?: number;
  prepCostPerCupBrl?: number;

  // Chart datasets (any omitted datasets are derived accurately from parameters)
  revenueTrend?: MonthlyRevenuePointInput[];
  profitCostSeries?: MonthlyProfitCostPointInput[];
  blendProfiles?: BlendProfitabilityInput[];
  annualSavingsSeries?: AnnualSavingsPointInput[];
  annualBenchmarkLabel?: string;
  annualBenchmarkCostPerCup?: number;
  annualSavingsTotalBrl?: number;
  annualExtraProfitTotalBrl?: number;

  // Optional operational / CRM detail sections
  cartas?: CartaReportItemInput[];
  proposals?: ProposalReportItemInput[];
  analyticsRows?: AnalyticsRowInput[];
  analyticsPeriodLabel?: string;
  sourceContextLabel?: string;
  /** Internal flag for automated verification tests */
  skipDownload?: boolean;
}

const RGB = {
  cream: [250, 247, 242] as const,
  creamSoft: [252, 250, 246] as const,
  white: [255, 255, 255] as const,
  burgundy: [139, 38, 53] as const,
  burgundySoft: [247, 234, 236] as const,
  green: [46, 107, 52] as const,
  greenSoft: [236, 244, 237] as const,
  gold: [198, 138, 54] as const,
  goldDark: [143, 95, 20] as const,
  goldSoft: [251, 245, 233] as const,
  teal: [29, 91, 121] as const,
  ink: [30, 27, 24] as const,
  muted: [106, 98, 86] as const,
  border: [223, 210, 191] as const,
  grid: [232, 224, 212] as const,
  slate: [122, 114, 102] as const,
};

function sanitizePdfText(value?: unknown, fallback = ''): string {
  const cleaned = String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[^\u0020-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function fmtBrl(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `R$ ${safe.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function fmtCompactBrl(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}R$ ${k >= 100 ? Math.round(k) : k.toFixed(1).replace('.', ',')}k`;
  }
  return `${sign}R$ ${Math.round(abs)}`;
}

function fmtPct(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals).replace('.', ',')}%`;
}

function isSupportedLogoDataUrl(logo?: string | null): logo is string {
  if (!logo || typeof logo !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(logo.trim());
}

function resolveBridgeLogos(): { logoBlack: string | null; logoWhite: string | null } {
  try {
    const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
    const branding = bridge?.branding;
    return {
      logoBlack: typeof branding?.logoBlack === 'string' ? branding.logoBlack : null,
      logoWhite: typeof branding?.logoWhite === 'string' ? branding.logoWhite : null,
    };
  } catch {
    return { logoBlack: null, logoWhite: null };
  }
}

function addAspectLogo(
  doc: jsPDF,
  imgData: string,
  x: number,
  y: number,
  boxW: number,
  boxH: number
): boolean {
  try {
    const fmt = imgData.toLowerCase().includes('image/png')
      ? 'PNG'
      : imgData.toLowerCase().includes('image/webp')
        ? 'WEBP'
        : 'JPEG';
    let natW = 300;
    let natH = 140;
    if (typeof doc.getImageProperties === 'function') {
      const props = doc.getImageProperties(imgData);
      if (props && props.width > 0 && props.height > 0) {
        natW = props.width;
        natH = props.height;
      }
    }
    const scale = Math.min(boxW / natW, boxH / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    doc.addImage(
      imgData,
      fmt,
      x + (boxW - drawW) / 2,
      y + (boxH - drawH) / 2,
      drawW,
      drawH,
      undefined,
      'FAST'
    );
    return true;
  } catch {
    return false;
  }
}

function buildReportCode(seed: string): string {
  const year = new Date().getFullYear();
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `TALCHA-FIN-${year}-${(h >>> 0).toString(36).toUpperCase().padStart(5, '0').slice(0, 5)}`;
}

function buildFallbackProfitCostSeries(
  horizonMonths: 6 | 12,
  cupsPerDay: number,
  operatingDays: number,
  ticketPrice: number,
  fixedOverhead: number,
  costPerCup: number,
  prepPerCup: number,
  lang: ReportLanguage
): MonthlyProfitCostPointInput[] {
  const seasonal = [0.92, 0.96, 1.0, 1.04, 1.08, 1.12, 1.15, 1.11, 1.06, 1.03, 1.08, 1.16];
  const monthNamesPt = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const monthNamesEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthNamesEs = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const names = lang === 'en' ? monthNamesEn : lang === 'es' ? monthNamesEs : monthNamesPt;
  const nowMonth = new Date().getMonth();
  const baseCups = Math.max(150, cupsPerDay * operatingDays);

  const out: MonthlyProfitCostPointInput[] = [];
  for (let i = 0; i < horizonMonths; i += 1) {
    const mIdx = (nowMonth + i) % 12;
    const ramp = 1 + i * 0.02;
    const xicarasMes = Math.round(baseCups * seasonal[mIdx] * ramp);
    const receitaBruta = Math.round(xicarasMes * ticketPrice);
    const custoInsumo = Math.round(xicarasMes * costPerCup);
    const custoOperacionalSalao = Math.round(fixedOverhead + xicarasMes * prepPerCup);
    const custoOperacionalTotal = custoInsumo + custoOperacionalSalao;
    const lucroLiquido = receitaBruta - custoOperacionalTotal;
    const margemLiquidaPct = receitaBruta > 0 ? (lucroLiquido / receitaBruta) * 100 : 0;
    out.push({
      monthLabel: names[mIdx],
      xicarasMes,
      receitaBruta,
      custoInsumo,
      custoOperacionalSalao,
      custoOperacionalTotal,
      lucroLiquido,
      margemLiquidaPct,
    });
  }
  return out;
}

function buildFallbackRevenueTrend(
  monthlyPotential: number,
  lang: ReportLanguage
): MonthlyRevenuePointInput[] {
  const monthNamesPt = ['Out/25', 'Nov/25', 'Dez/25', 'Jan/26', 'Fev/26', 'Mar/26'];
  const monthNamesEn = ['Oct/25', 'Nov/25', 'Dec/25', 'Jan/26', 'Feb/26', 'Mar/26'];
  const monthNamesEs = ['Oct/25', 'Nov/25', 'Dic/25', 'Ene/26', 'Feb/26', 'Mar/26'];
  const labels = lang === 'en' ? monthNamesEn : lang === 'es' ? monthNamesEs : monthNamesPt;
  const weights = [0.58, 0.67, 0.78, 0.84, 0.93, 1.0];
  const base = Math.max(4800, monthlyPotential);
  return labels.map((monthLabel, idx) => {
    const rev = Math.round(base * weights[idx]);
    return {
      monthLabel,
      receitaPotencialMensal: rev,
      lucroBrutoEstimado: Math.round(rev * 0.89),
    };
  });
}

function buildFallbackBlendProfiles(
  ticketPrice: number,
  monthlyCupsTotal: number
): BlendProfitabilityInput[] {
  const seeds = [
    { name: 'Cherry Rose', category: 'Chá Verde Floral', cost: 1.55, priceOff: 4, weight: 0.21 },
    { name: 'Earl Grey Especial', category: 'Chá Preto Nobre', cost: 1.55, priceOff: 3, weight: 0.19 },
    { name: 'Hibisco & Frutas Vermelhas', category: 'Infusão Gourmet', cost: 1.38, priceOff: 2, weight: 0.17 },
    { name: 'Doce Amêndoa', category: 'Infusão Aromática', cost: 1.52, priceOff: 3, weight: 0.14 },
    { name: 'Chá Verde Jasmin', category: 'Chá Verde Tradicional', cost: 1.42, priceOff: 1, weight: 0.12 },
    { name: 'Gengibre Fresh', category: 'Infusão Digestiva', cost: 1.35, priceOff: 1, weight: 0.09 },
    { name: 'Rooibos Baunilha', category: 'Infusão Sem Cafeína', cost: 1.48, priceOff: 2, weight: 0.08 },
  ];
  const prepCost = 0.75;
  const totalBaseCups = Math.max(480, monthlyCupsTotal);

  const items: BlendProfitabilityInput[] = seeds.map((s) => {
    const cups = Math.max(45, Math.round(totalBaseCups * s.weight));
    const price = Math.max(12, ticketPrice + s.priceOff);
    const netPerCup = Math.max(1, price - s.cost - prepCost);
    const rev = Math.round(cups * price);
    const prof = Math.round(cups * netPerCup);
    return {
      name: s.name,
      category: s.category,
      costPerCupBrl: s.cost,
      suggestedPriceBrl: price,
      prepCostBrl: prepCost,
      netProfitPerCupBrl: netPerCup,
      marginPct: (netPerCup / price) * 100,
      monthlyCups: cups,
      monthlyRevenueBrl: rev,
      monthlyProfitBrl: prof,
      monthlyTins: Number((cups / 125).toFixed(1)),
    };
  });

  items.sort((a, b) => b.monthlyProfitBrl - a.monthlyProfitBrl);
  const sumCups = items.reduce((acc, it) => acc + it.monthlyCups, 0) || 1;
  const sumProf = items.reduce((acc, it) => acc + it.monthlyProfitBrl, 0) || 1;
  return items.map((it) => ({
    ...it,
    volumeSharePct: (it.monthlyCups / sumCups) * 100,
    profitSharePct: (it.monthlyProfitBrl / sumProf) * 100,
  }));
}

function buildFallbackAnnualSavingsSeries(
  monthlyCups: number,
  ticketPrice: number,
  costPerCup: number,
  benchmarkCostPerCup: number,
  lang: ReportLanguage
): AnnualSavingsPointInput[] {
  const convReal = benchmarkCostPerCup * 1.08;
  const talchaReal = costPerCup * 1.015;
  const convProfitCup = Math.max(0, 14 - convReal);
  const talchaProfitCup = Math.max(0, ticketPrice - talchaReal);
  const prefix = lang === 'en' ? 'Mo' : 'Mês';
  return Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const convCost = Math.round(convReal * monthlyCups * m);
    const talCost = Math.round(talchaReal * monthlyCups * m);
    const convProf = Math.round(convProfitCup * monthlyCups * m);
    const talProf = Math.round(talchaProfitCup * monthlyCups * m);
    return {
      monthLabel: `${prefix} ${m}`,
      custoConvencionalAcum: convCost,
      custoTalchaAcum: talCost,
      economiaInsumoAcum: convCost - talCost,
      lucroConvencionalAcum: convProf,
      lucroTalchaAcum: talProf,
      ganhoLucroAcum: talProf - convProf,
    };
  });
}

function drawPageChrome(
  doc: jsPDF,
  opts: {
    pageNum: number;
    sectionTag: string;
    venueName: string;
    issuedDate: string;
    reportCode: string;
    clientLogo: string | null;
    talchaLogo: string | null;
    lang: ReportLanguage;
  }
) {
  const { pageNum, sectionTag, venueName, issuedDate, reportCode, clientLogo, talchaLogo, lang } = opts;

  // Warm cream parchment full bleed background
  doc.setFillColor(...RGB.cream);
  doc.rect(0, 0, 210, 297, 'F');

  // Top Burgundy & Gold accent bar
  doc.setFillColor(...RGB.burgundy);
  doc.rect(0, 0, 210, 3.2, 'F');
  doc.setFillColor(...RGB.gold);
  doc.rect(0, 3.2, 210, 0.7, 'F');

  // Crisp White Masthead
  doc.setFillColor(...RGB.white);
  doc.rect(0, 3.9, 210, pageNum === 1 ? 26.5 : 19.5, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.35);
  doc.line(0, pageNum === 1 ? 30.4 : 23.4, 210, pageNum === 1 ? 30.4 : 23.4);

  if (pageNum === 1) {
    if (!talchaLogo || !addAspectLogo(doc, talchaLogo, 14, 8, 30, 15)) {
      doc.setFont('times', 'bold');
      doc.setFontSize(19);
      doc.setTextColor(...RGB.burgundy);
      doc.text('talchá', 14, 17.5);
    }

    doc.setDrawColor(...RGB.gold);
    doc.setLineWidth(0.3);
    doc.line(47, 8.2, 47, 25);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...RGB.goldDark);
    doc.text(sectionTag.toUpperCase(), 51, 12.2);

    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...RGB.ink);
    doc.text(venueName, 51, 18.2, { maxWidth: clientLogo ? 96 : 104 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...RGB.muted);
    doc.text(`${issuedDate}  ·  ${reportCode}`, 51, 23.2);

    if (clientLogo) {
      doc.setFillColor(...RGB.white);
      doc.roundedRect(156, 6.2, 40, 17, 1.8, 1.8, 'F');
      doc.setDrawColor(...RGB.gold);
      doc.setLineWidth(0.32);
      doc.roundedRect(156, 6.2, 40, 17, 1.8, 1.8, 'S');
      addAspectLogo(doc, clientLogo, 158, 7.2, 36, 15);
    } else {
      doc.setFillColor(...RGB.burgundy);
      doc.roundedRect(150, 9.2, 46, 7.2, 1.4, 1.4, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.4);
      doc.setTextColor(...RGB.white);
      const badge =
        lang === 'en'
          ? 'EXECUTIVE B2B REPORT'
          : lang === 'es'
            ? 'INFORME EJECUTIVO B2B'
            : 'RELATÓRIO B2B OFICIAL';
      doc.text(badge, 173, 13.8, { align: 'center' });
    }
  } else {
    if (!talchaLogo || !addAspectLogo(doc, talchaLogo, 14, 6.8, 21, 10.5)) {
      doc.setFont('times', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(...RGB.burgundy);
      doc.text('talchá', 14, 14.5);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...RGB.burgundy);
    doc.text(sectionTag.toUpperCase(), 40, 12.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...RGB.muted);
    doc.text(venueName, 40, 16.8, { maxWidth: 108 });

    if (clientLogo) {
      doc.setFillColor(...RGB.white);
      doc.roundedRect(170, 6.4, 26, 11.4, 1.4, 1.4, 'F');
      doc.setDrawColor(...RGB.gold);
      doc.setLineWidth(0.28);
      doc.roundedRect(170, 6.4, 26, 11.4, 1.4, 1.4, 'S');
      addAspectLogo(doc, clientLogo, 171.2, 7.1, 23.6, 10);
    } else {
      doc.setFont('courier', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...RGB.muted);
      doc.text(reportCode, 196, 14.5, { align: 'right' });
    }
  }
}

function drawAllPageFooters(doc: jsPDF, venueName: string, reportCode: string, lang: ReportLanguage) {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...RGB.border);
    doc.setLineWidth(0.3);
    doc.line(14, 285.5, 196, 285.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...RGB.muted);
    const leftText =
      lang === 'en'
        ? `Talchá Specialty Teas · B2B Profitability & Margin Report · ${venueName}`
        : lang === 'es'
          ? `Talchá Tés Especiales · Informe de Rentabilidad y Márgenes B2B · ${venueName}`
          : `Talchá Chás Especiais · Relatório de Rentabilidade & Margens B2B · ${venueName}`;
    doc.text(sanitizePdfText(leftText).slice(0, 92), 14, 290);

    const pageStr =
      lang === 'en'
        ? `${reportCode} · Page ${p} of ${totalPages}`
        : lang === 'es'
          ? `${reportCode} · Pág. ${p} de ${totalPages}`
          : `${reportCode} · Pág. ${p} de ${totalPages}`;
    doc.text(pageStr, 196, 290, { align: 'right' });
  }
}

function drawSectionHeader(
  doc: jsPDF,
  x: number,
  y: number,
  tag: string,
  title: string,
  subtitle?: string
): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...RGB.goldDark);
  doc.text(sanitizePdfText(tag).toUpperCase(), x, y);

  doc.setFont('times', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...RGB.ink);
  doc.text(sanitizePdfText(title), x, y + 5.2);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...RGB.muted);
    doc.text(sanitizePdfText(subtitle), x, y + 9.6, { maxWidth: 182 });
    return y + 13;
  }
  return y + 8.5;
}

function drawKpiCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    label: string;
    value: string;
    sublabel: string;
    accent: readonly [number, number, number];
    bg: readonly [number, number, number];
  }
) {
  doc.setFillColor(...opts.bg);
  doc.roundedRect(x, y, w, h, 2.2, 2.2, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(x, y, w, h, 2.2, 2.2, 'S');

  // Top accent strip inside card
  doc.setFillColor(...opts.accent);
  doc.roundedRect(x + 2.5, y + 2, w - 5, 1.1, 0.5, 0.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.muted);
  doc.text(sanitizePdfText(opts.label).toUpperCase(), x + 3, y + 6.8, { maxWidth: w - 6 });

  doc.setFont('times', 'bold');
  doc.setFontSize(12.2);
  doc.setTextColor(...opts.accent);
  doc.text(sanitizePdfText(opts.value), x + 3, y + 13.4, { maxWidth: w - 6 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.4);
  doc.setTextColor(...RGB.muted);
  doc.text(sanitizePdfText(opts.sublabel), x + 3, y + 18.2, { maxWidth: w - 6 });
}

/**
 * Vector Chart 1: Dual-line Revenue & Gross Profit Trend Chart
 */
function drawRevenueTrendChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  data: MonthlyRevenuePointInput[],
  lang: ReportLanguage
) {
  doc.setFillColor(...RGB.white);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'S');

  const title =
    lang === 'en'
      ? 'Monthly Potential Revenue vs. Gross Profit Trend'
      : lang === 'es'
        ? 'Tendencia de Ingresos Potenciales vs. Beneficio Bruto'
        : 'Tendência de Receita Potencial vs. Lucro Bruto Mensal';

  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...RGB.ink);
  doc.text(title, x + 5, y + 7.2);

  // Legend top-right
  const legRev = lang === 'en' ? 'Revenue' : lang === 'es' ? 'Ingresos' : 'Receita Bruta';
  const legProf = lang === 'en' ? 'Gross Profit (~89%)' : lang === 'es' ? 'Beneficio Bruto' : 'Lucro Bruto (~89%)';

  doc.setFillColor(...RGB.burgundy);
  doc.circle(x + w - 63, y + 6.1, 1.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...RGB.burgundy);
  doc.text(legRev, x + w - 60.5, y + 7);

  doc.setFillColor(...RGB.green);
  doc.circle(x + w - 34, y + 6.1, 1.4, 'F');
  doc.setTextColor(...RGB.green);
  doc.text(legProf, x + w - 31.5, y + 7);

  if (data.length === 0) return;

  const plotX = x + 20;
  const plotY = y + 14;
  const plotW = w - 26;
  const plotH = h - 25;

  const maxVal = Math.max(
    1000,
    ...data.map((d) => Math.max(d.receitaPotencialMensal, d.lucroBrutoEstimado))
  );
  const yCeiling = Math.ceil((maxVal * 1.15) / 500) * 500;

  // Horizontal grid + Y labels
  const gridSteps = 4;
  for (let i = 0; i <= gridSteps; i += 1) {
    const ratio = i / gridSteps;
    const gy = plotY + plotH - ratio * plotH;
    const val = yCeiling * ratio;
    doc.setDrawColor(...RGB.grid);
    doc.setLineWidth(0.24);
    doc.line(plotX, gy, plotX + plotW, gy);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...RGB.muted);
    doc.text(fmtCompactBrl(val), plotX - 2, gy + 1.2, { align: 'right' });
  }

  const ptsRev: Array<{ px: number; py: number; val: number; label: string }> = [];
  const ptsProf: Array<{ px: number; py: number; val: number }> = [];

  data.forEach((d, idx) => {
    const px =
      data.length === 1
        ? plotX + plotW / 2
        : plotX + (idx / (data.length - 1)) * plotW;
    const pyRev = plotY + plotH - Math.min(1, Math.max(0, d.receitaPotencialMensal / yCeiling)) * plotH;
    const pyProf = plotY + plotH - Math.min(1, Math.max(0, d.lucroBrutoEstimado / yCeiling)) * plotH;
    ptsRev.push({ px, py: pyRev, val: d.receitaPotencialMensal, label: d.monthLabel });
    ptsProf.push({ px, py: pyProf, val: d.lucroBrutoEstimado });
  });

  // Soft polygon fill under gross profit line
  for (let i = 0; i < ptsProf.length - 1; i += 1) {
    const a = ptsProf[i];
    const b = ptsProf[i + 1];
    const baseY = plotY + plotH;
    doc.setFillColor(...RGB.greenSoft);
    doc.triangle(a.px, a.py, b.px, b.py, b.px, baseY, 'F');
    doc.triangle(a.px, a.py, b.px, baseY, a.px, baseY, 'F');
  }

  // Re-draw horizontal gridlines lightly over fill
  for (let i = 1; i <= gridSteps; i += 1) {
    const gy = plotY + plotH - (i / gridSteps) * plotH;
    doc.setDrawColor(235, 229, 218);
    doc.setLineWidth(0.2);
    doc.line(plotX, gy, plotX + plotW, gy);
  }

  // Draw Gross Profit line (Botanical Green)
  doc.setDrawColor(...RGB.green);
  doc.setLineWidth(0.75);
  for (let i = 0; i < ptsProf.length - 1; i += 1) {
    doc.line(ptsProf[i].px, ptsProf[i].py, ptsProf[i + 1].px, ptsProf[i + 1].py);
  }

  // Draw Revenue line (Deep Burgundy)
  doc.setDrawColor(...RGB.burgundy);
  doc.setLineWidth(0.95);
  for (let i = 0; i < ptsRev.length - 1; i += 1) {
    doc.line(ptsRev[i].px, ptsRev[i].py, ptsRev[i + 1].px, ptsRev[i + 1].py);
  }

  // Draw markers and X-axis labels
  ptsRev.forEach((pt, idx) => {
    const profPt = ptsProf[idx];
    doc.setFillColor(...RGB.white);
    doc.circle(profPt.px, profPt.py, 1.5, 'F');
    doc.setFillColor(...RGB.green);
    doc.circle(profPt.px, profPt.py, 1.05, 'F');

    doc.setFillColor(...RGB.white);
    doc.circle(pt.px, pt.py, 1.8, 'F');
    doc.setFillColor(...RGB.burgundy);
    doc.circle(pt.px, pt.py, 1.25, 'F');

    // Show concise data callouts on first, middle, and last points
    const showLabel =
      ptsRev.length <= 6 || idx === 0 || idx === ptsRev.length - 1 || idx % 2 === 0;
    if (showLabel) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(...RGB.burgundy);
      doc.text(fmtCompactBrl(pt.val), pt.px, pt.py - 2.6, { align: 'center' });
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...RGB.muted);
    doc.text(sanitizePdfText(pt.label).slice(0, 8), pt.px, plotY + plotH + 4.5, {
      align: 'center',
    });
  });
}

/**
 * Vector Chart 2: Grouped Bars (Lucro Líquido vs Custo Operacional) + Receita Bruta Line + Net Margin % Strip
 */
function drawProfitVsCostComboChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  series: MonthlyProfitCostPointInput[],
  lang: ReportLanguage
) {
  doc.setFillColor(...RGB.white);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'S');

  const title =
    lang === 'en'
      ? `Profit vs. Operational Cost & Net Margin % (${series.length} Months)`
      : lang === 'es'
        ? `Beneficio vs. Costo Operativo y Margen Neto % (${series.length} Meses)`
        : `Lucro Líquido vs. Custo Operacional & Margem Líquida % (${series.length} Meses)`;

  doc.setFont('times', 'bold');
  doc.setFontSize(10.4);
  doc.setTextColor(...RGB.ink);
  doc.text(title, x + 5, y + 7);

  // Legend row
  const legendItems: Array<{ label: string; color: readonly [number, number, number] }> = [
    {
      label: lang === 'en' ? 'Net Profit' : lang === 'es' ? 'Beneficio Neto' : 'Lucro Líquido',
      color: RGB.green,
    },
    {
      label: lang === 'en' ? 'Operational Cost' : lang === 'es' ? 'Costo Operativo' : 'Custo Operacional',
      color: RGB.burgundy,
    },
    {
      label: lang === 'en' ? 'Gross Revenue' : lang === 'es' ? 'Ingresos Brutos' : 'Receita Bruta',
      color: RGB.gold,
    },
    {
      label: lang === 'en' ? 'Net Margin %' : lang === 'es' ? 'Margen Neto %' : 'Margem Líquida %',
      color: RGB.teal,
    },
  ];
  let lx = x + 5;
  legendItems.forEach((it) => {
    doc.setFillColor(...it.color);
    doc.roundedRect(lx, y + 10, 2.6, 2.2, 0.5, 0.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...RGB.ink);
    doc.text(it.label, lx + 3.8, y + 11.8);
    lx += doc.getTextWidth(it.label) + 10;
  });

  if (series.length === 0) return;

  const plotX = x + 20;
  const plotY = y + 18;
  const plotW = w - 26;
  const plotH = h - 35; // leave room at bottom for X labels + Margin % strip

  const maxMoney = Math.max(
    1000,
    ...series.map((s) => Math.max(s.receitaBruta, s.lucroLiquido, s.custoOperacionalTotal))
  );
  const yCeiling = Math.ceil((maxMoney * 1.18) / 500) * 500;

  // Grid lines
  for (let i = 0; i <= 4; i += 1) {
    const ratio = i / 4;
    const gy = plotY + plotH - ratio * plotH;
    doc.setDrawColor(...RGB.grid);
    doc.setLineWidth(0.24);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...RGB.muted);
    doc.text(fmtCompactBrl(yCeiling * ratio), plotX - 2, gy + 1.2, { align: 'right' });
  }

  const slotW = plotW / series.length;
  const barW = Math.min(5.2, Math.max(2.6, slotW * 0.34));
  const revPts: Array<{ cx: number; cy: number }> = [];

  series.forEach((pt, idx) => {
    const center = plotX + slotW * idx + slotW / 2;
    const baseY = plotY + plotH;

    // Green bar (Lucro Liquido)
    const hProf = Math.max(0.8, Math.min(plotH, (Math.max(0, pt.lucroLiquido) / yCeiling) * plotH));
    doc.setFillColor(...RGB.green);
    doc.roundedRect(center - barW - 0.4, baseY - hProf, barW, hProf, 0.7, 0.7, 'F');

    // Burgundy bar (Custo Operacional Total)
    const hCost = Math.max(
      0.8,
      Math.min(plotH, (Math.max(0, pt.custoOperacionalTotal) / yCeiling) * plotH)
    );
    doc.setFillColor(...RGB.burgundy);
    doc.roundedRect(center + 0.4, baseY - hCost, barW, hCost, 0.7, 0.7, 'F');

    // Revenue trend point
    const revY = baseY - Math.min(plotH, (Math.max(0, pt.receitaBruta) / yCeiling) * plotH);
    revPts.push({ cx: center, cy: revY });

    // X-axis Month Label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...RGB.ink);
    doc.text(sanitizePdfText(pt.monthLabel).slice(0, 6), center, baseY + 4.5, { align: 'center' });

    // Net Margin % badge pill below X-axis
    doc.setFillColor(232, 241, 246);
    doc.roundedRect(center - 5.2, baseY + 6.4, 10.4, 4.4, 0.8, 0.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(...RGB.teal);
    doc.text(`${Math.round(pt.margemLiquidaPct)}%`, center, baseY + 9.4, { align: 'center' });
  });

  // Gold Gross Revenue trend line on top
  doc.setDrawColor(...RGB.gold);
  doc.setLineWidth(0.85);
  for (let i = 0; i < revPts.length - 1; i += 1) {
    doc.line(revPts[i].cx, revPts[i].cy, revPts[i + 1].cx, revPts[i + 1].cy);
  }
  revPts.forEach((rp, idx) => {
    doc.setFillColor(...RGB.white);
    doc.circle(rp.cx, rp.cy, 1.5, 'F');
    doc.setFillColor(...RGB.gold);
    doc.circle(rp.cx, rp.cy, 1.05, 'F');

    if (series.length <= 6 || idx === 0 || idx === series.length - 1 || idx === Math.floor(series.length / 2)) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(...RGB.goldDark);
      doc.text(fmtCompactBrl(series[idx].receitaBruta), rp.cx, rp.cy - 2.3, { align: 'center' });
    }
  });
}

/**
 * Vector Chart 3A: Smooth Polygon Donut Ring showing Profit Share by Blend / Top 3 vs Rest
 */
function drawVectorDonutChart(
  doc: jsPDF,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  slices: Array<{ label: string; pct: number; color: readonly [number, number, number] }>,
  centerTop: string,
  centerBottom: string
) {
  let startDeg = -90;
  slices.forEach((s) => {
    const sweep = Math.max(2, (s.pct / 100) * 360);
    const endDeg = startDeg + sweep;
    const stepDeg = 3;
    doc.setFillColor(...s.color);
    for (let deg = startDeg; deg < endDeg; deg += stepDeg) {
      const nextDeg = Math.min(endDeg, deg + stepDeg + 0.35);
      const a1 = (deg * Math.PI) / 180;
      const a2 = (nextDeg * Math.PI) / 180;
      const ox1 = cx + outerR * Math.cos(a1);
      const oy1 = cy + outerR * Math.sin(a1);
      const ox2 = cx + outerR * Math.cos(a2);
      const oy2 = cy + outerR * Math.sin(a2);
      const ix1 = cx + innerR * Math.cos(a1);
      const iy1 = cy + innerR * Math.sin(a1);
      const ix2 = cx + innerR * Math.cos(a2);
      const iy2 = cy + innerR * Math.sin(a2);
      doc.triangle(ox1, oy1, ox2, oy2, ix2, iy2, 'F');
      doc.triangle(ox1, oy1, ix2, iy2, ix1, iy1, 'F');
    }
    startDeg = endDeg;
  });

  // Crisp inner cutout + thin ring accent
  doc.setFillColor(...RGB.white);
  doc.circle(cx, cy, innerR, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.25);
  doc.circle(cx, cy, innerR, 'S');

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...RGB.burgundy);
  doc.text(centerTop, cx, cy + 0.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(...RGB.muted);
  doc.text(centerBottom, cx, cy + 5, { align: 'center', maxWidth: innerR * 1.75 });
}

/**
 * Vector Chart 3B: Horizontal Margin % & Monthly Profit Bars per Blend
 */
function drawBlendMarginsHorizontalChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  blends: BlendProfitabilityInput[],
  lang: ReportLanguage
) {
  doc.setFillColor(...RGB.white);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'S');

  const topBlends = blends.slice(0, 7);
  const title =
    lang === 'en'
      ? 'Profit Contribution & Net Margin (%) by Blend'
      : lang === 'es'
        ? 'Contribución al Beneficio y Margen Neto (%) por Blend'
        : 'Contribuição no Lucro & Margem Líquida (%) por Blend';

  doc.setFont('times', 'bold');
  doc.setFontSize(10.4);
  doc.setTextColor(...RGB.ink);
  doc.text(title, x + 5, y + 7);

  if (topBlends.length === 0) return;

  // Left half (114mm): Horizontal bars per blend; Right half (62mm): Donut chart showing Top 3 vs Rest
  const barAreaX = x + 5;
  const barAreaW = w - 72;
  const maxProfit = Math.max(100, ...topBlends.map((b) => b.monthlyProfitBrl));
  const rowStartY = y + 14;
  const rowStep = Math.min(11.2, (h - 19) / topBlends.length);

  const barColors: Array<readonly [number, number, number]> = [
    RGB.burgundy,
    RGB.green,
    RGB.gold,
    RGB.teal,
    [109, 76, 61],
    [154, 76, 101],
    RGB.slate,
  ];

  topBlends.forEach((b, idx) => {
    const ry = rowStartY + idx * rowStep;
    const color = barColors[idx % barColors.length];
    const barTrackX = barAreaX + 38;
    const barTrackW = barAreaW - 60;
    const fillW = Math.max(2, (b.monthlyProfitBrl / maxProfit) * barTrackW);

    // Blend name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...RGB.ink);
    doc.text(sanitizePdfText(b.name).slice(0, 22), barAreaX, ry + 3.4, { maxWidth: 36 });

    // Track background
    doc.setFillColor(...RGB.cream);
    doc.roundedRect(barTrackX, ry + 0.5, barTrackW, 4.2, 0.9, 0.9, 'F');

    // Value bar
    doc.setFillColor(...color);
    doc.roundedRect(barTrackX, ry + 0.5, fillW, 4.2, 0.9, 0.9, 'F');

    // Right value + margin badge
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(...color);
    doc.text(
      `${fmtBrl(b.monthlyProfitBrl)} (${Math.round(b.marginPct)}%)`,
      barTrackX + barTrackW + 2,
      ry + 3.5
    );
  });

  // Divider between Horizontal Chart & Donut
  const dividerX = x + w - 65;
  doc.setDrawColor(...RGB.grid);
  doc.setLineWidth(0.3);
  doc.line(dividerX, y + 12, dividerX, y + h - 5);

  const totalProf = blends.reduce((acc, b) => acc + b.monthlyProfitBrl, 0) || 1;
  const top3 = blends.slice(0, 3);
  const top3Sum = top3.reduce((acc, b) => acc + b.monthlyProfitBrl, 0);
  const top3Pct = Math.round((top3Sum / totalProf) * 100);
  const restPct = Math.max(0, 100 - top3Pct);

  const slices = top3.map((b, idx) => ({
    label: b.name,
    pct: Math.max(5, (b.monthlyProfitBrl / totalProf) * 100),
    color: barColors[idx],
  }));
  if (restPct > 0) {
    slices.push({
      label: lang === 'en' ? 'Others' : lang === 'es' ? 'Otros' : 'Demais Blends',
      pct: restPct,
      color: [185, 174, 158],
    });
  }

  const donutCx = dividerX + 32.5;
  const donutCy = y + 34;
  drawVectorDonutChart(
    doc,
    donutCx,
    donutCy,
    16.5,
    9.5,
    slices,
    `${top3Pct}%`,
    lang === 'en' ? 'TOP 3 PROFIT' : lang === 'es' ? 'TOP 3 BENEF.' : 'TOP 3 LUCRO'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...RGB.ink);
  const subHead =
    lang === 'en'
      ? 'Top 3 Profit Concentration'
      : lang === 'es'
        ? 'Concentración Top 3'
        : 'Participação Top 3 Lucro';
  doc.text(subHead, donutCx, y + 56, { align: 'center' });

  let ly = y + 61;
  slices.slice(0, 4).forEach((s) => {
    doc.setFillColor(...s.color);
    doc.circle(dividerX + 6, ly - 1, 1.3, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...RGB.ink);
    doc.text(sanitizePdfText(s.label).slice(0, 19), dividerX + 9, ly);
    doc.setFont('helvetica', 'bold');
    doc.text(`${Math.round(s.pct)}%`, dividerX + 59, ly, { align: 'right' });
    ly += 4.8;
  });
}

/**
 * Vector Chart 4: 12-Month Cumulative Cost Comparison (Conventional vs Talchá)
 */
function drawAnnualSavingsComparisonChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  series: AnnualSavingsPointInput[],
  benchmarkLabel: string,
  lang: ReportLanguage
) {
  doc.setFillColor(...RGB.white);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'S');

  const title =
    lang === 'en'
      ? `12-Month Cumulative COGS & Waste: ${benchmarkLabel} vs. Talchá`
      : lang === 'es'
        ? `Costo Acumulado 12 Meses: ${benchmarkLabel} vs. Talchá`
        : `Custo Real Acumulado (12 Meses): ${benchmarkLabel} vs. Talchá`;

  doc.setFont('times', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(...RGB.ink);
  doc.text(sanitizePdfText(title), x + 5, y + 7, { maxWidth: w - 10 });

  doc.setFillColor(...RGB.slate);
  doc.circle(x + 6, y + 12, 1.3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.slate);
  doc.text(sanitizePdfText(benchmarkLabel).slice(0, 32), x + 8.5, y + 12.8);

  doc.setFillColor(...RGB.green);
  doc.circle(x + 76, y + 12, 1.3, 'F');
  doc.setTextColor(...RGB.green);
  doc.text('Talchá B2B (Whole-Leaf 250g)', x + 78.5, y + 12.8);

  if (series.length === 0) return;

  const plotX = x + 20;
  const plotY = y + 18;
  const plotW = w - 28;
  const plotH = h - 29;

  const maxCost = Math.max(
    1000,
    ...series.map((s) => Math.max(s.custoConvencionalAcum, s.custoTalchaAcum))
  );
  const yCeiling = Math.ceil((maxCost * 1.15) / 1000) * 1000;

  for (let i = 0; i <= 4; i += 1) {
    const ratio = i / 4;
    const gy = plotY + plotH - ratio * plotH;
    doc.setDrawColor(...RGB.grid);
    doc.setLineWidth(0.24);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...RGB.muted);
    doc.text(fmtCompactBrl(yCeiling * ratio), plotX - 2, gy + 1.2, { align: 'right' });
  }

  const ptsConv: Array<{ px: number; py: number; val: number; label: string }> = [];
  const ptsTal: Array<{ px: number; py: number; val: number }> = [];

  series.forEach((s, idx) => {
    const px =
      series.length === 1 ? plotX + plotW / 2 : plotX + (idx / (series.length - 1)) * plotW;
    const pyConv = plotY + plotH - Math.min(1, s.custoConvencionalAcum / yCeiling) * plotH;
    const pyTal = plotY + plotH - Math.min(1, s.custoTalchaAcum / yCeiling) * plotH;
    ptsConv.push({ px, py: pyConv, val: s.custoConvencionalAcum, label: s.monthLabel });
    ptsTal.push({ px, py: pyTal, val: s.custoTalchaAcum });
  });

  // Shaded savings gap between Conventional and Talchá curves
  for (let i = 0; i < ptsConv.length - 1; i += 1) {
    const c1 = ptsConv[i];
    const c2 = ptsConv[i + 1];
    const t1 = ptsTal[i];
    const t2 = ptsTal[i + 1];
    if (t1.py >= c1.py || t2.py >= c2.py) {
      doc.setFillColor(...RGB.greenSoft);
      doc.triangle(c1.px, c1.py, c2.px, c2.py, t2.px, t2.py, 'F');
      doc.triangle(c1.px, c1.py, t2.px, t2.py, t1.px, t1.py, 'F');
    }
  }

  // Conventional line
  doc.setDrawColor(...RGB.slate);
  doc.setLineWidth(0.75);
  for (let i = 0; i < ptsConv.length - 1; i += 1) {
    doc.line(ptsConv[i].px, ptsConv[i].py, ptsConv[i + 1].px, ptsConv[i + 1].py);
  }

  // Talchá line
  doc.setDrawColor(...RGB.green);
  doc.setLineWidth(0.95);
  for (let i = 0; i < ptsTal.length - 1; i += 1) {
    doc.line(ptsTal[i].px, ptsTal[i].py, ptsTal[i + 1].px, ptsTal[i + 1].py);
  }

  ptsConv.forEach((pt, idx) => {
    const tPt = ptsTal[idx];
    doc.setFillColor(...RGB.slate);
    doc.circle(pt.px, pt.py, 1.0, 'F');
    doc.setFillColor(...RGB.green);
    doc.circle(tPt.px, tPt.py, 1.15, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(...RGB.muted);
    doc.text(sanitizePdfText(pt.label).slice(0, 7), pt.px, plotY + plotH + 4.2, { align: 'center' });
  });

  // End-of-year labels
  const lastConv = ptsConv[ptsConv.length - 1];
  const lastTal = ptsTal[ptsTal.length - 1];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.slate);
  doc.text(fmtCompactBrl(lastConv.val), lastConv.px - 1, lastConv.py - 2, { align: 'right' });
  doc.setTextColor(...RGB.green);
  doc.text(fmtCompactBrl(lastTal.val), lastTal.px - 1, lastTal.py + 4.2, { align: 'right' });
}

export async function downloadRelatorioFinanceiroEstabelecimentoPdf(
  opts: EstablishmentProfitabilityReportOptions
): Promise<{ fileName: string; reportCode: string; pageCount: number; doc: jsPDF }> {
  const lang: ReportLanguage = opts.language || 'pt';
  const venueName = sanitizePdfText(
    opts.establishmentName,
    lang === 'en' ? 'Partner Venue' : lang === 'es' ? 'Establecimiento Socio' : 'Estabelecimento Parceiro'
  );
  const partnerName = sanitizePdfText(opts.partnerName, '');
  const segment = sanitizePdfText(opts.segment, 'Hospitalidade & Gastronomia B2B');
  const city = sanitizePdfText(opts.city, '');

  const cupsPerDay = Math.max(10, Math.round(opts.cupsPerDay || 34));
  const operatingDays = opts.operatingDaysPerMonth || 30;
  const ticketPrice = Math.max(8, Number(opts.ticketPriceBrl) || 16);
  const fixedOverhead = Math.max(0, Number(opts.fixedMonthlyOverheadBrl) || 650);
  const horizonMonths: 6 | 12 = opts.horizonMonths === 6 ? 6 : 12;
  const costPerCup = Math.max(0.5, Number(opts.costPerCupBrl) || 1.45);
  const prepPerCup = Math.max(0.1, Number(opts.prepCostPerCupBrl) || 0.75);

  const profitCostSeries =
    opts.profitCostSeries && opts.profitCostSeries.length > 0
      ? opts.profitCostSeries
      : buildFallbackProfitCostSeries(
          horizonMonths,
          cupsPerDay,
          operatingDays,
          ticketPrice,
          fixedOverhead,
          costPerCup,
          prepPerCup,
          lang
        );

  const totalRevPeriod = profitCostSeries.reduce((s, r) => s + r.receitaBruta, 0);
  const totalCostPeriod = profitCostSeries.reduce((s, r) => s + r.custoOperacionalTotal, 0);
  const totalProfitPeriod = profitCostSeries.reduce((s, r) => s + r.lucroLiquido, 0);
  const avgMonthlyRev =
    opts.monthlyPotentialRevenue && opts.monthlyPotentialRevenue > 0
      ? opts.monthlyPotentialRevenue
      : Math.round(totalRevPeriod / Math.max(1, profitCostSeries.length));
  const avgMonthlyProfit = Math.round(totalProfitPeriod / Math.max(1, profitCostSeries.length));
  const avgNetMarginPct = totalRevPeriod > 0 ? (totalProfitPeriod / totalRevPeriod) * 100 : 0;
  const grossMarginRate = ticketPrice > 0 ? ((ticketPrice - costPerCup) / ticketPrice) * 100 : 89;
  const grossProfitMonthly =
    opts.monthlyGrossProfit && opts.monthlyGrossProfit > 0
      ? opts.monthlyGrossProfit
      : Math.round(avgMonthlyRev * (grossMarginRate / 100));

  const contribMarginPerCup = Math.max(0.5, ticketPrice - costPerCup - prepPerCup);
  const breakEvenCupsMonth = Math.ceil(fixedOverhead / contribMarginPerCup);

  const revenueTrend =
    opts.revenueTrend && opts.revenueTrend.length > 0
      ? opts.revenueTrend
      : buildFallbackRevenueTrend(avgMonthlyRev, lang);

  const monthlyCupsAvg = Math.round(
    profitCostSeries.reduce((s, r) => s + r.xicarasMes, 0) / Math.max(1, profitCostSeries.length)
  );

  const blendProfiles =
    opts.blendProfiles && opts.blendProfiles.length > 0
      ? opts.blendProfiles
      : buildFallbackBlendProfiles(ticketPrice, monthlyCupsAvg);

  const benchmarkLabel = sanitizePdfText(
    opts.annualBenchmarkLabel,
    lang === 'en'
      ? 'Imported Pyramid Bag'
      : lang === 'es'
        ? 'Saquito Piramidal Importado'
        : 'Sachê Piramidal Importado'
  );
  const benchmarkCost = Number(opts.annualBenchmarkCostPerCup) || 3.8;
  const annualSavingsSeries =
    opts.annualSavingsSeries && opts.annualSavingsSeries.length > 0
      ? opts.annualSavingsSeries
      : buildFallbackAnnualSavingsSeries(monthlyCupsAvg, ticketPrice, costPerCup, benchmarkCost, lang);

  const lastSavingsPt = annualSavingsSeries[annualSavingsSeries.length - 1];
  const annualSavingsBrl =
    opts.annualSavingsTotalBrl !== undefined
      ? opts.annualSavingsTotalBrl
      : lastSavingsPt?.economiaInsumoAcum || 0;
  const annualExtraProfitBrl =
    opts.annualExtraProfitTotalBrl !== undefined
      ? opts.annualExtraProfitTotalBrl
      : lastSavingsPt?.ganhoLucroAcum || 0;

  let clientLogo: string | null = opts.clientLogoDataUrl || null;
  if (!clientLogo && typeof localStorage !== 'undefined') {
    try {
      clientLogo = localStorage.getItem('talcha_carta_client_logo');
    } catch {
      clientLogo = null;
    }
  }
  if (!isSupportedLogoDataUrl(clientLogo)) clientLogo = null;

  const { logoBlack } = resolveBridgeLogos();
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  const issuedDate = new Date().toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const reportCode = buildReportCode(`${venueName}|${issuedDate}|${horizonMonths}`);

  const loadJsPdf = (globalThis as any).__TALCHA_LOAD_JSPDF__;
  const PdfCtor =
    (typeof loadJsPdf === 'function' ? await loadJsPdf() : null) ||
    (globalThis as any).__TALCHA_JSPDF__ ||
    jsPDF;

  const doc = new PdfCtor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 1 — Executive Summary, KPI Dashboard & Revenue vs. Gross Profit Trend
  // ═══════════════════════════════════════════════════════════════════════════
  drawPageChrome(doc, {
    pageNum: 1,
    sectionTag:
      lang === 'en'
        ? 'Profitability & Margin Executive Report'
        : lang === 'es'
          ? 'Informe Ejecutivo de Rentabilidad y Márgenes'
          : 'Relatório Executivo de Rentabilidade & Margens',
    venueName,
    issuedDate,
    reportCode,
    clientLogo,
    talchaLogo: logoBlack,
    lang,
  });

  let y = 37;
  y = drawSectionHeader(
    doc,
    14,
    y,
    lang === 'en' ? '01 · Executive Overview' : lang === 'es' ? '01 · Resumen Ejecutivo' : '01 · Visão Executiva B2B',
    lang === 'en'
      ? `Financial & Margin Summary — ${venueName}`
      : lang === 'es'
        ? `Resumen Financiero y Márgenes — ${venueName}`
        : `Diagnóstico Financeiro & Margens — ${venueName}`,
    [
      segment,
      city || null,
      partnerName ? `${lang === 'en' ? 'Contact' : lang === 'es' ? 'Responsable' : 'Responsável'}: ${partnerName}` : null,
      opts.sourceContextLabel || null,
    ]
      .filter(Boolean)
      .join('  ·  ')
  );

  // 4 Executive KPI Cards (4 x 43.5mm + 3 x 2.66mm = 182mm)
  const kpiW = 43.5;
  const kpiGap = 2.66;
  const kpiH = 22.5;

  drawKpiCard(doc, 14, y, kpiW, kpiH, {
    label: lang === 'en' ? 'Monthly Potential' : lang === 'es' ? 'Potencial Mensual' : 'Receita Potencial/Mês',
    value: fmtBrl(avgMonthlyRev),
    sublabel: `${fmtBrl(avgMonthlyRev * 12)}/${lang === 'en' ? 'yr' : 'ano'}`,
    accent: RGB.burgundy,
    bg: RGB.white,
  });

  drawKpiCard(doc, 14 + (kpiW + kpiGap) * 1, y, kpiW, kpiH, {
    label: lang === 'en' ? 'Monthly Net Profit' : lang === 'es' ? 'Beneficio Neto/Mes' : 'Lucro Líquido/Mês',
    value: fmtBrl(avgMonthlyProfit),
    sublabel: `${lang === 'en' ? 'Margin' : lang === 'es' ? 'Margen' : 'Margem'} ${fmtPct(avgNetMarginPct)}`,
    accent: RGB.green,
    bg: RGB.greenSoft,
  });

  drawKpiCard(doc, 14 + (kpiW + kpiGap) * 2, y, kpiW, kpiH, {
    label: lang === 'en' ? 'Gross Margin (COGS)' : lang === 'es' ? 'Margen Bruto (CMV)' : 'Margem Bruta Insumo',
    value: fmtPct(grossMarginRate),
    sublabel: `${fmtBrl(grossProfitMonthly)}/${lang === 'en' ? 'mo' : 'mês'}`,
    accent: RGB.goldDark,
    bg: RGB.goldSoft,
  });

  drawKpiCard(doc, 14 + (kpiW + kpiGap) * 3, y, kpiW, kpiH, {
    label: lang === 'en' ? 'Annual Savings' : lang === 'es' ? 'Ahorro Anual' : 'Economia / Uplift 12M',
    value: fmtBrl(Math.max(annualSavingsBrl, annualExtraProfitBrl)),
    sublabel: `Break-even: ${breakEvenCupsMonth} ${lang === 'en' ? 'cups' : 'xíc.'}`,
    accent: RGB.teal,
    bg: RGB.white,
  });

  y += kpiH + 5;

  // Chart 1: Monthly Revenue & Gross Profit Trend
  drawRevenueTrendChart(doc, 14, y, 182, 76, revenueTrend, lang);
  y += 81;

  // Operational & Curation Premise Summary Box
  doc.setFillColor(...RGB.white);
  doc.roundedRect(14, y, 182, 42, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(14, y, 182, 42, 2.4, 2.4, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...RGB.burgundy);
  doc.text(
    lang === 'en'
      ? 'UNIT ECONOMICS & OPERATING PREMISES'
      : lang === 'es'
        ? 'PREMISAS OPERATIVAS & ECONOMÍA UNITARIA'
        : 'PREMISSAS OPERACIONAIS & ECONOMIA UNITÁRIA DO SALÃO',
    19,
    y + 6.8
  );

  const premiseCols: Array<{ k: string; v: string }> = [
    {
      k: lang === 'en' ? 'Talchá Whole-Leaf COGS' : lang === 'es' ? 'Costo Insumo Talchá' : 'Insumo Talchá (Lata 250g)',
      v: `${fmtBrl(costPerCup, 2)} / ${lang === 'en' ? 'cup (2g)' : 'xícara (2g)'}`,
    },
    {
      k: lang === 'en' ? 'Recommended Ticket' : lang === 'es' ? 'Ticket Sugerido' : 'Tíquete Médio Sugerido',
      v: `${fmtBrl(ticketPrice, 2)} / ${lang === 'en' ? 'cup' : 'xícara'}`,
    },
    {
      k: lang === 'en' ? 'Daily Run-Rate' : lang === 'es' ? 'Volumen Diario' : 'Demanda Simulada',
      v: `${cupsPerDay} ${lang === 'en' ? 'cups/day' : 'xíc./dia'} (${cupsPerDay * operatingDays}/${lang === 'en' ? 'mo' : 'mês'})`,
    },
    {
      k: lang === 'en' ? 'Fixed Monthly Overhead' : lang === 'es' ? 'Costo Fijo Sala' : 'Estrutura Fixa Salão',
      v: `${fmtBrl(fixedOverhead)}/${lang === 'en' ? 'mo' : 'mês'}`,
    },
    {
      k: lang === 'en' ? 'Active Tea Menus' : lang === 'es' ? 'Cartas Activas' : 'Cartas & Mix B2B',
      v: `${opts.cartasCount ?? opts.cartas?.length ?? 1} ${lang === 'en' ? 'menus' : 'cartas'} · ${opts.totalBlends ?? blendProfiles.length} blends`,
    },
    {
      k: lang === 'en' ? 'Net Profit per Cup' : lang === 'es' ? 'Ganancia Neta/Taza' : 'Margem Contrib. / Xícara',
      v: `${fmtBrl(contribMarginPerCup, 2)} (${fmtPct((contribMarginPerCup / ticketPrice) * 100)})`,
    },
  ];

  premiseCols.forEach((item, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const px = 19 + col * 59;
    const py = y + 14 + row * 12.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...RGB.muted);
    doc.text(item.k, px, py);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...RGB.ink);
    doc.text(item.v, px, py + 4.4);
  });

  y += 47;

  // Compact Revenue vs Analytics / Monthly Highlights Strip if analyticsRows provided or general highlights
  if (opts.analyticsRows && opts.analyticsRows.length > 0) {
    doc.setFillColor(...RGB.white);
    doc.roundedRect(14, y, 182, 42, 2.4, 2.4, 'F');
    doc.setDrawColor(...RGB.border);
    doc.setLineWidth(0.32);
    doc.roundedRect(14, y, 182, 42, 2.4, 2.4, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...RGB.green);
    doc.text(
      sanitizePdfText(
        `${lang === 'en' ? 'ACTUAL SALES & ESG SNAPSHOT' : lang === 'es' ? 'HISTORIAL DE VENTAS & ESG' : 'HISTÓRICO DE VENDAS & ECONOMIA REAL'} (${opts.analyticsPeriodLabel || '6M'})`
      ),
      19,
      y + 6.5
    );

    const colXs = [19, 46, 76, 110, 146, 174];
    const headers = [
      lang === 'en' ? 'Month' : lang === 'es' ? 'Mes' : 'Mês',
      lang === 'en' ? 'Servings' : 'Doses',
      lang === 'en' ? 'Revenue' : 'Faturamento',
      lang === 'en' ? 'Savings' : 'Economia',
      lang === 'en' ? 'Margin %' : 'Margem %',
      lang === 'en' ? 'Orders' : 'Pedidos',
    ];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...RGB.muted);
    headers.forEach((h, i) => doc.text(h, colXs[i], y + 11.8));
    doc.setDrawColor(...RGB.grid);
    doc.line(19, y + 13.5, 191, y + 13.5);

    opts.analyticsRows.slice(0, 6).forEach((row, idx) => {
      const ry = y + 17.5 + idx * 4.1;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
      doc.setTextColor(...RGB.ink);
      doc.text(sanitizePdfText(row.month), colXs[0], ry);
      doc.text(String(row.doses), colXs[1], ry);
      doc.text(fmtBrl(row.vendas), colXs[2], ry);
      doc.setTextColor(...RGB.green);
      doc.text(fmtBrl(row.economia), colXs[3], ry);
      doc.setTextColor(...RGB.burgundy);
      doc.text(fmtPct(row.margemPerc), colXs[4], ry);
      doc.setTextColor(...RGB.ink);
      doc.text(String(row.pedidosB2B ?? 0), colXs[5], ry);
    });
  } else {
    // Key Highlights Strip
    doc.setFillColor(...RGB.goldSoft);
    doc.roundedRect(14, y, 182, 34, 2.4, 2.4, 'F');
    doc.setDrawColor(...RGB.gold);
    doc.setLineWidth(0.35);
    doc.roundedRect(14, y, 182, 34, 2.4, 2.4, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...RGB.goldDark);
    doc.text(
      lang === 'en'
        ? 'EXECUTIVE TAKEAWAYS FOR HOSPITALITY MANAGEMENT'
        : lang === 'es'
          ? 'CONCLUSIONES CLAVE PARA LA DIRECCIÓN DEL ESTABLECIMIENTO'
          : 'DESTAQUES EXECUTIVOS PARA GESTÃO DO ESTABELECIMENTO',
      19,
      y + 6.8
    );

    const bestBlend = blendProfiles[0];
    const takeaways =
      lang === 'en'
        ? [
            `• Top margin leader: ${bestBlend.name} achieves ${fmtPct(bestBlend.marginPct)} net margin (${fmtBrl(bestBlend.netProfitPerCupBrl, 2)}/cup).`,
            `• Whole-leaf 250g B2B format keeps waste under 1.5% with calibrated 2g dosing and UV-sealed tins.`,
            `• Operational break-even occurs at ${breakEvenCupsMonth} cups/month (~${Math.max(1, Math.ceil(breakEvenCupsMonth / operatingDays))} cups/day).`,
          ]
        : lang === 'es'
          ? [
              `• Mayor rentabilidad: ${bestBlend.name} alcanza ${fmtPct(bestBlend.marginPct)} de margen neto (${fmtBrl(bestBlend.netProfitPerCupBrl, 2)}/taza).`,
              `• Lata hermética B2B de 250g reduce la merma debajo del 1,5% frente a 4%–18% de formatos convencionales.`,
              `• Punto de equilibrio operativo en solo ${breakEvenCupsMonth} tazas/mes (~${Math.max(1, Math.ceil(breakEvenCupsMonth / operatingDays))} tazas/día).`,
            ]
          : [
              `• Líder de rentabilidade: ${bestBlend.name} gera ${fmtPct(bestBlend.marginPct)} de margem líquida (${fmtBrl(bestBlend.netProfitPerCupBrl, 2)}/xícara).`,
              `• Lata hermética UV de 250g mantém quebra abaixo de 1,5% contra 4% a 18% dos insumos convencionais.`,
              `• Ponto de equilíbrio operacional atingido com apenas ${breakEvenCupsMonth} xícaras/mês (~${Math.max(1, Math.ceil(breakEvenCupsMonth / operatingDays))} xícaras/dia).`,
            ];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...RGB.ink);
    takeaways.forEach((line, idx) => {
      doc.text(sanitizePdfText(line), 19, y + 13.5 + idx * 6.2, { maxWidth: 172 });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 2 — 12-Month Profit vs. Operational Cost & Monthly Margin Table
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage();
  drawPageChrome(doc, {
    pageNum: 2,
    sectionTag:
      lang === 'en'
        ? 'Profitability & Operational Margin Forecast'
        : lang === 'es'
          ? 'Proyección de Rentabilidad y Márgenes Operativos'
          : 'Projeção de Lucro vs. Custo Operacional & Margens',
    venueName,
    issuedDate,
    reportCode,
    clientLogo,
    talchaLogo: logoBlack,
    lang,
  });

  y = 30;
  y = drawSectionHeader(
    doc,
    14,
    y,
    lang === 'en'
      ? `02 · ${horizonMonths}-Month Financial Model`
      : lang === 'es'
        ? `02 · Modelo Financiero ${horizonMonths}M`
        : `02 · Projeção Financeira (${horizonMonths} Meses)`,
    lang === 'en'
      ? 'Revenue, Operational Cost & Net Margin Trajectory'
      : lang === 'es'
        ? 'Trayectoria de Ingresos, Costo Operativo y Margen Neto'
        : 'Evolução de Receita, Custo Operacional & Margem Líquida',
    lang === 'en'
      ? `Simulated at ${cupsPerDay} cups/day, average ticket ${fmtBrl(ticketPrice, 2)}, fixed room overhead ${fmtBrl(fixedOverhead)}/mo.`
      : lang === 'es'
        ? `Simulación con ${cupsPerDay} tazas/día, ticket promedio ${fmtBrl(ticketPrice, 2)} y costo fijo de ${fmtBrl(fixedOverhead)}/mes.`
        : `Simulação base de ${cupsPerDay} xícaras/dia, tíquete médio ${fmtBrl(ticketPrice, 2)} e estrutura fixa de salão de ${fmtBrl(fixedOverhead)}/mês.`
  );

  // Vector Chart 2
  drawProfitVsCostComboChart(doc, 14, y, 182, 84, profitCostSeries, lang);
  y += 90;

  // Monthly Financial Breakdown Table
  doc.setFillColor(...RGB.white);
  const rowH = 6.2;
  const tableRows = profitCostSeries.slice(0, 12);
  const tableH = 14 + tableRows.length * rowH + 8;
  doc.roundedRect(14, y, 182, tableH, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(14, y, 182, tableH, 2.4, 2.4, 'S');

  // Table header band
  doc.setFillColor(...RGB.burgundy);
  doc.roundedRect(14, y, 182, 8.5, 2.2, 2.2, 'F');
  doc.rect(14, y + 4.5, 182, 4, 'F');

  const tCols = [18, 40, 62, 88, 113, 139, 166, 192];
  const tHeaders =
    lang === 'en'
      ? ['Month', 'Cups', 'Gross Rev.', 'Tea COGS', 'Room Op.', 'Total Cost', 'Net Profit', 'Margin']
      : lang === 'es'
        ? ['Mes', 'Tazas', 'Ingresos', 'CMV Té', 'Op. Sala', 'Costo Tot.', 'Benef. Neto', 'Margen']
        : ['Mês', 'Xícaras', 'Rec. Bruta', 'Insumo CMV', 'Op. Salão', 'Custo Tot.', 'Lucro Líq.', 'Margem'];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.4);
  doc.setTextColor(...RGB.white);
  tHeaders.forEach((hd, i) => {
    doc.text(hd, tCols[i], y + 5.7, { align: i === 0 ? 'left' : 'right' });
  });

  tableRows.forEach((r, idx) => {
    const ry = y + 13.5 + idx * rowH;
    if (idx % 2 === 1) {
      doc.setFillColor(...RGB.creamSoft);
      doc.rect(14.4, ry - 4.1, 181.2, rowH, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...RGB.ink);
    doc.text(sanitizePdfText(r.monthLabel), tCols[0], ry);

    doc.setFont('helvetica', 'normal');
    doc.text(String(r.xicarasMes), tCols[1], ry, { align: 'right' });
    doc.text(fmtBrl(r.receitaBruta), tCols[2], ry, { align: 'right' });
    doc.text(fmtBrl(r.custoInsumo), tCols[3], ry, { align: 'right' });
    doc.text(fmtBrl(r.custoOperacionalSalao), tCols[4], ry, { align: 'right' });

    doc.setTextColor(...RGB.burgundy);
    doc.text(fmtBrl(r.custoOperacionalTotal), tCols[5], ry, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...RGB.green);
    doc.text(fmtBrl(r.lucroLiquido), tCols[6], ry, { align: 'right' });

    doc.setTextColor(...RGB.teal);
    doc.text(fmtPct(r.margemLiquidaPct), tCols[7], ry, { align: 'right' });
  });

  // Total Footer inside table
  const totY = y + 13.5 + tableRows.length * rowH + 1.5;
  doc.setDrawColor(...RGB.gold);
  doc.setLineWidth(0.4);
  doc.line(16, totY - 4.2, 194, totY - 4.2);

  const totCups = tableRows.reduce((s, r) => s + r.xicarasMes, 0);
  const totCmv = tableRows.reduce((s, r) => s + r.custoInsumo, 0);
  const totSala = tableRows.reduce((s, r) => s + r.custoOperacionalSalao, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...RGB.ink);
  doc.text(lang === 'en' ? 'TOTAL / AVG' : 'TOTAL / MÉDIA', tCols[0], totY);
  doc.text(totCups.toLocaleString('pt-BR'), tCols[1], totY, { align: 'right' });
  doc.text(fmtBrl(totalRevPeriod), tCols[2], totY, { align: 'right' });
  doc.text(fmtBrl(totCmv), tCols[3], totY, { align: 'right' });
  doc.text(fmtBrl(totSala), tCols[4], totY, { align: 'right' });
  doc.setTextColor(...RGB.burgundy);
  doc.text(fmtBrl(totalCostPeriod), tCols[5], totY, { align: 'right' });
  doc.setTextColor(...RGB.green);
  doc.text(fmtBrl(totalProfitPeriod), tCols[6], totY, { align: 'right' });
  doc.setTextColor(...RGB.teal);
  doc.text(fmtPct(avgNetMarginPct), tCols[7], totY, { align: 'right' });

  // Break-even insight bar below table
  const insY = y + tableH + 5;
  if (insY + 18 <= 280) {
    doc.setFillColor(...RGB.greenSoft);
    doc.roundedRect(14, insY, 182, 17, 2, 2, 'F');
    doc.setDrawColor(...RGB.green);
    doc.setLineWidth(0.3);
    doc.roundedRect(14, insY, 182, 17, 2, 2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...RGB.green);
    doc.text(
      lang === 'en'
        ? `Projected ${horizonMonths}-Month Net Profit: ${fmtBrl(totalProfitPeriod)}  ·  Operational Break-Even: ${breakEvenCupsMonth} cups/mo`
        : lang === 'es'
          ? `Beneficio Neto Proyectado (${horizonMonths}M): ${fmtBrl(totalProfitPeriod)}  ·  Equilibrio Operativo: ${breakEvenCupsMonth} tazas/mes`
          : `Lucro Líquido Acumulado (${horizonMonths}M): ${fmtBrl(totalProfitPeriod)}  ·  Break-even Operacional: ${breakEvenCupsMonth} xícaras/mês`,
      19,
      insY + 6.8
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...RGB.ink);
    doc.text(
      lang === 'en'
        ? 'Above break-even, each additional cup retains up to 86% net contribution after whole-leaf tea COGS and preparation.'
        : lang === 'es'
          ? 'Por encima del punto de equilibrio, cada taza adicional retiene hasta 86% de contribución neta directa al resultado.'
          : 'Acima do ponto de equilíbrio, cada xícara adicional retém até 86% de margem de contribuição direta no caixa do salão.',
      19,
      insY + 12.2,
      { maxWidth: 172 }
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 3 — Blend-by-Blend Margin & Profitability Ranking + Donut Mix
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage();
  drawPageChrome(doc, {
    pageNum: 3,
    sectionTag:
      lang === 'en'
        ? 'Blend Margin & Menu Mix Engineering'
        : lang === 'es'
          ? 'Ingeniería de Márgenes por Blend'
          : 'Engenharia de Margens & Rentabilidade por Blend',
    venueName,
    issuedDate,
    reportCode,
    clientLogo,
    talchaLogo: logoBlack,
    lang,
  });

  y = 30;
  y = drawSectionHeader(
    doc,
    14,
    y,
    lang === 'en'
      ? '03 · Portfolio & Menu Engineering'
      : lang === 'es'
        ? '03 · Ingeniería de Carta y Márgenes'
        : '03 · Rentabilidade & Margem por Blend',
    lang === 'en'
      ? 'Most Profitable Teas vs. Monthly Sales Volume'
      : lang === 'es'
        ? 'Tés Más Rentables vs. Volumen Mensual'
        : 'Mix de Rentabilidade: Lucro vs. Volume por Blend',
    lang === 'en'
      ? 'Unit economics, recommended tableside pricing, net margin %, and profit share across curated blends.'
      : lang === 'es'
        ? 'Economía unitaria, precio sugerido en mesa, margen neto % y participación en el beneficio mensual.'
        : 'Custo por dose de 2g, preço sugerido no salão, margem líquida % e participação de cada blend no lucro mensal.'
  );

  // Chart 3: Horizontal Blend Margins + Vector Donut Concentration
  drawBlendMarginsHorizontalChart(doc, 14, y, 182, 92, blendProfiles, lang);
  y += 98;

  // Detailed Blend Margin Table
  const blendRows = blendProfiles.slice(0, 10);
  const bRowH = 7;
  const bTableH = 14 + blendRows.length * bRowH + 7;
  doc.setFillColor(...RGB.white);
  doc.roundedRect(14, y, 182, bTableH, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(14, y, 182, bTableH, 2.4, 2.4, 'S');

  doc.setFillColor(...RGB.green);
  doc.roundedRect(14, y, 182, 8.5, 2.2, 2.2, 'F');
  doc.rect(14, y + 4.5, 182, 4, 'F');

  const bCols = [18, 24, 73, 94, 113, 132, 152, 174, 193];
  const bHeaders =
    lang === 'en'
      ? ['#', 'Blend / Tea', 'Cups/Mo', 'COGS', 'Price', 'Net/Cup', 'Margin', 'Profit/Mo', 'Share']
      : lang === 'es'
        ? ['#', 'Blend / Té', 'Tazas', 'CMV', 'Precio', 'Neto', 'Margen', 'Benef./Mes', 'Part.']
        : ['#', 'Blend / Chá', 'Xíc./Mês', 'CMV', 'Preço', 'Lucro/Xíc.', 'Margem', 'Lucro/Mês', 'Part.'];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.white);
  bHeaders.forEach((hd, i) => {
    doc.text(hd, bCols[i], y + 5.7, { align: i <= 1 ? 'left' : 'right' });
  });

  const totBlendCups = blendProfiles.reduce((s, b) => s + b.monthlyCups, 0) || 1;
  const totBlendProfit = blendProfiles.reduce((s, b) => s + b.monthlyProfitBrl, 0) || 1;

  blendRows.forEach((b, idx) => {
    const ry = y + 13.5 + idx * bRowH;
    if (idx % 2 === 1) {
      doc.setFillColor(...RGB.creamSoft);
      doc.rect(14.4, ry - 4.5, 181.2, bRowH, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    const rankColor = idx < 3 ? RGB.burgundy : RGB.muted;
    doc.setTextColor(rankColor[0], rankColor[1], rankColor[2]);
    doc.text(String(idx + 1), bCols[0], ry);

    doc.setTextColor(...RGB.ink);
    doc.text(sanitizePdfText(b.name).slice(0, 26), bCols[1], ry, { maxWidth: 46 });

    doc.setFont('helvetica', 'normal');
    doc.text(String(b.monthlyCups), bCols[2], ry, { align: 'right' });
    doc.text(fmtBrl(b.costPerCupBrl, 2), bCols[3], ry, { align: 'right' });
    doc.text(fmtBrl(b.suggestedPriceBrl, 2), bCols[4], ry, { align: 'right' });
    doc.text(fmtBrl(b.netProfitPerCupBrl, 2), bCols[5], ry, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...RGB.burgundy);
    doc.text(fmtPct(b.marginPct), bCols[6], ry, { align: 'right' });

    doc.setTextColor(...RGB.green);
    doc.text(fmtBrl(b.monthlyProfitBrl), bCols[7], ry, { align: 'right' });

    const share = b.profitSharePct ?? (b.monthlyProfitBrl / totBlendProfit) * 100;
    doc.setTextColor(...RGB.muted);
    doc.text(fmtPct(share), bCols[8], ry, { align: 'right' });
  });

  const bTotY = y + 13.5 + blendRows.length * bRowH + 1;
  doc.setDrawColor(...RGB.gold);
  doc.setLineWidth(0.38);
  doc.line(16, bTotY - 4.4, 194, bTotY - 4.4);

  const avgBlendMargin =
    blendProfiles.reduce((s, b) => s + b.marginPct, 0) / Math.max(1, blendProfiles.length);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...RGB.ink);
  doc.text(lang === 'en' ? 'PORTFOLIO TOTAL' : 'TOTAL DO MIX', bCols[1], bTotY);
  doc.text(totBlendCups.toLocaleString('pt-BR'), bCols[2], bTotY, { align: 'right' });
  doc.setTextColor(...RGB.burgundy);
  doc.text(fmtPct(avgBlendMargin), bCols[6], bTotY, { align: 'right' });
  doc.setTextColor(...RGB.green);
  doc.text(fmtBrl(totBlendProfit), bCols[7], bTotY, { align: 'right' });
  doc.setTextColor(...RGB.muted);
  doc.text('100,0%', bCols[8], bTotY, { align: 'right' });

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGE 4 — Annual Savings vs Conventional + Active Cartas & Commercial Action Plan
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage();
  drawPageChrome(doc, {
    pageNum: 4,
    sectionTag:
      lang === 'en'
        ? '12-Month Savings & Commercial Roadmap'
        : lang === 'es'
          ? 'Ahorro Anual y Hoja de Ruta Comercial'
          : 'Economia Anual & Plano Comercial B2B',
    venueName,
    issuedDate,
    reportCode,
    clientLogo,
    talchaLogo: logoBlack,
    lang,
  });

  y = 30;
  y = drawSectionHeader(
    doc,
    14,
    y,
    lang === 'en'
      ? '04 · Menu Conversion & Growth'
      : lang === 'es'
        ? '04 · Conversión y Crecimiento'
        : '04 · Economia Anual & Plano de Ação',
    lang === 'en'
      ? 'Annual Cost Savings vs. Conventional Tea Formats'
      : lang === 'es'
        ? 'Ahorro Anual Frente a Formatos Convencionales'
        : 'Comparativo de Economia Anual & Gestão de Cartas',
    lang === 'en'
      ? `Baseline comparison against ${benchmarkLabel} including 2g precision dosing and waste elimination.`
      : lang === 'es'
        ? `Comparación contra ${benchmarkLabel} considerando dosificación precisa de 2g y reducción de merma.`
        : `Comparativo contra ${benchmarkLabel} considerando redução de desperdício e lata hermética Talchá B2B.`
  );

  // Chart 4: Cumulative Savings Curve
  drawAnnualSavingsComparisonChart(doc, 14, y, 182, 76, annualSavingsSeries, benchmarkLabel, lang);
  y += 81;

  // Two summary callout tiles under chart 4
  doc.setFillColor(...RGB.greenSoft);
  doc.roundedRect(14, y, 89, 20, 2, 2, 'F');
  doc.setDrawColor(...RGB.green);
  doc.setLineWidth(0.32);
  doc.roundedRect(14, y, 89, 20, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.4);
  doc.setTextColor(...RGB.green);
  doc.text(
    lang === 'en'
      ? '12-MONTH COGS & WASTE SAVINGS'
      : lang === 'es'
        ? 'AHORRO ANUAL EN INSUMO Y MERMA'
        : 'ECONOMIA ANUAL DIRETA EM INSUMO (12M)',
    18,
    y + 6.2
  );
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.text(fmtBrl(annualSavingsBrl), 18, y + 13.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.muted);
  doc.text(
    lang === 'en' ? `vs. ${benchmarkLabel}` : `vs. ${benchmarkLabel}`,
    18,
    y + 17.8
  );

  doc.setFillColor(...RGB.burgundySoft);
  doc.roundedRect(107, y, 89, 20, 2, 2, 'F');
  doc.setDrawColor(...RGB.burgundy);
  doc.setLineWidth(0.32);
  doc.roundedRect(107, y, 89, 20, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.4);
  doc.setTextColor(...RGB.burgundy);
  doc.text(
    lang === 'en'
      ? 'ANNUAL EXTRA GROSS PROFIT UPLIFT'
      : lang === 'es'
        ? 'GANANCIA BRUTA ADICIONAL (12M)'
        : 'GANHO ADICIONAL DE LUCRO BRUTO (12M)',
    111,
    y + 6.2
  );
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.text(fmtBrl(annualExtraProfitBrl), 111, y + 13.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.muted);
  doc.text(
    lang === 'en'
      ? `Ticket uplift to ${fmtBrl(ticketPrice, 2)}/cup`
      : `Conversão para tíquete de ${fmtBrl(ticketPrice, 2)}/xícara`,
    111,
    y + 17.8
  );
  y += 25;

  // Cartas & Proposals Status Card
  const cartasList = (opts.cartas || []).slice(0, 5);
  const proposalsList = (opts.proposals || []).slice(0, 4);
  const blockH = 52;
  doc.setFillColor(...RGB.white);
  doc.roundedRect(14, y, 182, blockH, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.32);
  doc.roundedRect(14, y, 182, blockH, 2.4, 2.4, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...RGB.burgundy);
  doc.text(
    lang === 'en'
      ? 'CURATED TEA MENUS & COMMERCIAL PROPOSALS'
      : lang === 'es'
        ? 'CARTAS DE TÉ & PROPUESTAS COMERCIALES'
        : 'CARTAS DE CHÁ & PROPOSTAS COMERCIAIS VINCULADAS',
    19,
    y + 6.8
  );

  if (cartasList.length > 0) {
    cartasList.forEach((c, idx) => {
      const cy = y + 13 + idx * 7.2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...RGB.ink);
      doc.text(sanitizePdfText(c.name).slice(0, 38), 19, cy);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
      doc.setTextColor(...RGB.muted);
      doc.text(
        `${sanitizePdfText(c.businessType, 'Restaurante')} · ${c.itemCount ?? 4} blends`,
        112,
        cy
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...RGB.green);
      doc.text(sanitizePdfText(c.statusLabel, 'Ativa'), 191, cy, { align: 'right' });
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...RGB.muted);
    doc.text(
      lang === 'en'
        ? `Portfolio configured with ${opts.totalBlends ?? blendProfiles.length} specialty blends across active hospitality service.`
        : `Portfólio configurado com ${opts.totalBlends ?? blendProfiles.length} blends especiais prontos para operação de salão e eventos.`,
      19,
      y + 15,
      { maxWidth: 172 }
    );
    if (proposalsList.length > 0) {
      proposalsList.slice(0, 3).forEach((p, idx) => {
        const py = y + 25 + idx * 7;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...RGB.ink);
        doc.text(sanitizePdfText(p.company), 19, py);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...RGB.muted);
        doc.text(sanitizePdfText(p.interestLabel || 'Proposta B2B'), 112, py);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...RGB.burgundy);
        doc.text(sanitizePdfText(p.statusLabel), 191, py, { align: 'right' });
      });
    }
  }
  y += blockH + 5;

  // Strategic Recommendations Footer Card
  doc.setFillColor(...RGB.goldSoft);
  doc.roundedRect(14, y, 182, 34, 2.4, 2.4, 'F');
  doc.setDrawColor(...RGB.gold);
  doc.setLineWidth(0.32);
  doc.roundedRect(14, y, 182, 34, 2.4, 2.4, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...RGB.goldDark);
  doc.text(
    lang === 'en'
      ? 'RECOMMENDED ACTIONS TO MAXIMIZE VENUE MARGIN'
      : lang === 'es'
        ? 'RECOMENDACIONES ESTRATÉGICAS DE RENTABILIDAD'
        : 'RECOMENDAÇÕES ESTRATÉGICAS PARA MAXIMIZAR MARGEM NO SALÃO',
    19,
    y + 6.5
  );

  const recs =
    lang === 'en'
      ? [
          '1. Position Top 3 high-margin blends (85%+ net margin) inside dessert & after-dinner pairing suggestions.',
          '2. Standardize 2g whole-leaf dosing spoons and pre-heated glass teapots to preserve flavor & minimize waste.',
          '3. Schedule 250g tin replenishment every 21–30 days to secure B2B tier volume discounts.',
        ]
      : lang === 'es'
        ? [
            '1. Destacar los 3 blends de mayor margen (>85%) en sugerencias de sobremesa y maridaje de sala.',
            '2. Estandarizar cucharilla dosificadora de 2g para garantizar aroma y margen constante.',
            '3. Programar reposición preventiva cada 21–30 días para aprovechar descuentos por volumen B2B.',
          ]
        : [
            '1. Destacar os 3 blends de maior margem (>85%) na carta de sobremesas e sugestões do garçom pós-refeição.',
            '2. Padronizar dosador calibrado de 2g e infusão com temperatura controlada para zerar desperdícios.',
            '3. Programar reposição preventiva de latas B2B 250g a cada 21–30 dias garantindo estoque e margem máxima.',
          ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...RGB.ink);
  recs.forEach((line, idx) => {
    doc.text(sanitizePdfText(line), 19, y + 12.8 + idx * 6.2, { maxWidth: 172 });
  });

  drawAllPageFooters(doc, venueName, reportCode, lang);

  const slug = venueName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `relatorio-rentabilidade-talcha-${slug || 'estabelecimento'}-${dateStamp}.pdf`;

  if (!opts.skipDownload) {
    doc.save(fileName);
  }

  return {
    fileName,
    reportCode,
    pageCount: doc.getNumberOfPages(),
    doc,
  };
}

// Register globally so both modular TSX components and Analytics tab can share the exact same PDF engine
try {
  (globalThis as any).__TALCHA_FINANCIAL_PDF__ = {
    downloadRelatorioFinanceiroEstabelecimentoPdf,
  };
} catch {
  // Ignore non-browser restrictions
}
