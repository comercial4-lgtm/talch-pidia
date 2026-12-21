import { jsPDF } from 'jspdf';

export type PdfLang = 'pt' | 'en' | 'es';

export interface SimulatedBlendInput {
  id?: string;
  blend?: {
    id?: string;
    name?: string;
    category?: string;
    caffeine?: string;
    keyIngredient?: string;
    profileHeadline?: string;
    ingredients?: string[];
    foodPairings?: string[];
    brewGuide?: {
      tempC?: string;
      infusionTime?: string;
      servingNote?: string;
    };
  };
  name?: string;
  type?: string;
  category?: string;
  categoryLabel?: string;
  caffeine?: string;
  headline?: string;
  pairings?: string;
  ritual?: string;
  badge?: string;
  roleInMenu?: string;
  serviceTip?: string;
  customNote?: string;
  pairingTip?: string;
  dicaHarmonizacao?: string;
  customPrice?: number;
  keyIngredient?: string;
  profileHeadline?: string;
  ingredients?: string[];
  foodPairings?: string[];
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
    servingNote?: string;
  };
}

export interface PriceScenarioRow {
  name: string;
  tag: string;
  isCurrent?: boolean;
  price: number;
  custoInsumo: number;
  lucroLiquido: number;
  margem: number;
}

export interface InventorySummaryInput {
  cupsPerDayFromCovers?: number;
  monthlyCupsCalculated?: number;
  baseMonthlyGrams?: number;
  baseMonthlyKg?: number;
  recommendedMonthlyGrams?: number;
  recommendedMonthlyKg?: number;
  tins100g?: number;
  pouches500g?: number;
  gramsPerBlend?: number;
  tinsPerBlend?: number;
  pouchesPerBlend?: number;
  weeklyLeafGrams?: number;
}

export interface EventBanquetSummaryInput {
  guestsCount: number;
  eventType: string;
  totalLiters: number;
  tinsNeeded: number;
}

export interface FinancialCartaPdfOptions {
  establishmentName?: string;
  businessType?: string;
  serviceFormat?: string;
  menuTitle?: string;
  menuSubtitle?: string;
  sommelierIntro?: string;
  showPrices?: boolean;
  salePrice: number;
  costPerCup: number;
  profitPerCup?: number;
  grossMarginPercent?: number;
  markupMultiplier?: number;
  cupsPerDay: number;
  daysPerMonth?: number;
  monthlyCups?: number;
  monthlyRevenue?: number;
  monthlyCost?: number;
  monthlyProfit?: number;
  annualProfit?: number;
  coversPerDay?: number;
  teaAttachRate?: number;
  gramsPerCup?: number;
  bufferPercent?: number;
  growthRatePct?: number;
  inventory?: InventorySummaryInput;
  scenarios?: PriceScenarioRow[];
  eventSummary?: EventBanquetSummaryInput;
  teas?: SimulatedBlendInput[];
  dicasHarmonizacao?: Record<string, string>;
  theme?: 'editorial' | 'clean_print' | 'marfim' | 'noir' | 'botanico';
  language?: PdfLang;
  clientLogoDataUrl?: string | null;
  talchaLogoBlackDataUrl?: string | null;
  talchaLogoWhiteDataUrl?: string | null;
  watermarkText?: string;
  watermarkOpacity?: number;
  commercialPhone?: string;
  commercialEmail?: string;
  jsPDFCtor?: typeof jsPDF;
  localizeBlend?: (blend: any, lang: PdfLang) => any;
  localizeCategory?: (cat: string, lang: PdfLang) => string;
  localizeCaffeine?: (caf: string, lang: PdfLang) => string;
}

interface NormalizedTea {
  id: string;
  name: string;
  category: string;
  caffeine: string;
  keyIngredient: string;
  headline: string;
  ingredients: string[];
  foodPairings: string[];
  tempC: string;
  infusionTime: string;
  servingNote: string;
  roleInMenu: string;
  serviceTip: string;
  customTip: string;
  menuPrice: number;
}

function sanitizePdfText(value: unknown, fallback = ''): string {
  const cleaned = String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[^\u0020-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function formatBrlFull(value: number): string {
  return `R$ ${Number(value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatBrlRounded(value: number): string {
  return `R$ ${Math.round(Number(value || 0)).toLocaleString('pt-BR')}`;
}

function resolveClientLogo(explicit?: string | null): string | null {
  let lg = explicit || null;
  if (!lg && typeof localStorage !== 'undefined') {
    try {
      lg = localStorage.getItem('talcha_carta_client_logo');
    } catch {}
  }
  return typeof lg === 'string' && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(lg.trim())
    ? lg.trim()
    : null;
}

function resolveWatermarkConfig(
  explicitText?: string,
  explicitOpacity?: number
): { text: string; opacity: number } {
  let rawText = explicitText;
  if (rawText === undefined && typeof localStorage !== 'undefined') {
    try {
      const stored = localStorage.getItem('talcha_carta_watermark_text');
      if (stored !== null) rawText = stored;
    } catch {}
  }
  const text =
    rawText === undefined || rawText === null ? 'Talchá B2B Oficial' : String(rawText).trim();

  let rawOp = explicitOpacity;
  if (rawOp === undefined && typeof localStorage !== 'undefined') {
    try {
      const storedOp = localStorage.getItem('talcha_carta_watermark_opacity');
      if (storedOp !== null && storedOp !== '') {
        const parsed = parseFloat(storedOp);
        if (Number.isFinite(parsed)) rawOp = parsed;
      }
    } catch {}
  }
  const parsedOp = Number(rawOp);
  const opacity = Number.isFinite(parsedOp) ? Math.max(0, Math.min(0.3, parsedOp)) : 0.055;
  return { text, opacity };
}

function drawAspectLogo(
  doc: jsPDF,
  imgData: string,
  fmt: string,
  x: number,
  y: number,
  boxW: number,
  boxH: number
): boolean {
  try {
    let natW = 300;
    let natH = 150;
    if (typeof (doc as any).getImageProperties === 'function') {
      const props = (doc as any).getImageProperties(imgData);
      if (props && props.width > 0 && props.height > 0) {
        natW = props.width;
        natH = props.height;
      }
    }
    const scale = Math.min(boxW / natW, boxH / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const drawX = x + (boxW - drawW) / 2;
    const drawY = y + (boxH - drawH) / 2;
    doc.addImage(imgData, fmt, drawX, drawY, drawW, drawH, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
}

function drawClientCrest(
  doc: jsPDF,
  clientLogo: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  try {
    const fmt = clientLogo.includes('image/png')
      ? 'PNG'
      : clientLogo.includes('image/webp')
        ? 'WEBP'
        : 'JPEG';
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, w, h, 1.8, 1.8, 'F');
    doc.setDrawColor(198, 138, 54);
    doc.setLineWidth(0.32);
    doc.roundedRect(x, y, w, h, 1.8, 1.8, 'S');
    drawAspectLogo(doc, clientLogo, fmt, x + 2, y + 1.2, w - 4, h - 2.4);
  } catch {}
}

function drawCheckDot(
  doc: jsPDF,
  cx: number,
  cy: number,
  radius: number,
  bgCol: [number, number, number]
): void {
  doc.setFillColor(bgCol[0], bgCol[1], bgCol[2]);
  doc.circle(cx, cy, radius, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.35);
  doc.line(cx - radius * 0.42, cy + radius * 0.05, cx - radius * 0.1, cy + radius * 0.36);
  doc.line(cx - radius * 0.1, cy + radius * 0.36, cx + radius * 0.45, cy - radius * 0.32);
}

function drawWatermark(doc: jsPDF, text?: string, opacity?: number): void {
  try {
    const cfg = resolveWatermarkConfig(text, opacity);
    if (!cfg.text || cfg.opacity <= 0.001) return;
    const pageWidth = doc.internal?.pageSize?.getWidth?.() || 210;
    const pageHeight = doc.internal?.pageSize?.getHeight?.() || 297;
    const hasGState =
      typeof (doc as any).GState === 'function' && typeof (doc as any).setGState === 'function';

    if (typeof (doc as any).saveGraphicsState === 'function') {
      (doc as any).saveGraphicsState();
    }
    if (hasGState) {
      (doc as any).setGState(new (doc as any).GState({ opacity: cfg.opacity }));
      doc.setTextColor(139, 38, 53);
    } else {
      const blend = Math.max(0.02, Math.min(0.38, cfg.opacity * 1.4));
      doc.setTextColor(
        Math.round(250 + (139 - 250) * blend),
        Math.round(247 + (38 - 247) * blend),
        Math.round(242 + (53 - 242) * blend)
      );
    }

    const label = sanitizePdfText(cfg.text).slice(0, 48);
    if (!label) return;
    const len = label.length;
    const fontSize = len <= 18 ? 22 : Math.max(11, Math.min(21, Math.round((22 * 18) / len)));
    doc.setFont('times', 'bold');
    doc.setFontSize(fontSize);

    const stepX = len <= 18 ? 76 : Math.min(118, Math.max(78, Math.round(len * 3.9)));
    const stepY = 58;
    for (let row = 0, wy = 24; wy < pageHeight + 25; row += 1, wy += stepY) {
      const xShift = row % 2 === 0 ? 0 : stepX * 0.5;
      for (let wx = -15 + xShift; wx < pageWidth + 35; wx += stepX) {
        doc.text(label, wx, wy, { angle: 35, align: 'center' });
      }
    }

    if (typeof (doc as any).restoreGraphicsState === 'function') {
      (doc as any).restoreGraphicsState();
    }
  } catch {}
}

async function tryLoadLogoAsset(url: string): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 900);
    const resp = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function resolveDicaTip(
  item: SimulatedBlendInput,
  normName: string,
  normId: string,
  explicitMap?: Record<string, string>
): string {
  const direct =
    (typeof item.pairingTip === 'string' && item.pairingTip.trim()) ||
    (typeof item.dicaHarmonizacao === 'string' && item.dicaHarmonizacao.trim());
  if (direct) return sanitizePdfText(direct);

  let draftMap: Record<string, string> = {};
  try {
    const storedRaw =
      typeof localStorage !== 'undefined' ? localStorage.getItem('talcha_curator_dicas_v1') : null;
    const storedObj = storedRaw ? JSON.parse(storedRaw) : null;
    const globalObj = (globalThis as any).__TALCHA_CURATOR_DRAFT__?.dicasHarmonizacao;
    draftMap = {
      ...(storedObj && typeof storedObj === 'object' ? storedObj : {}),
      ...(globalObj && typeof globalObj === 'object' ? globalObj : {}),
    };
  } catch {}

  const map: Record<string, string> = {
    ...draftMap,
    ...(explicitMap && typeof explicitMap === 'object' ? explicitMap : {}),
  };

  if (!Object.keys(map).length) return '';

  const candidates = [item.blend?.id, item.id, normId, item.blend?.name, item.name, normName].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  for (const key of candidates) {
    if (typeof map[key] === 'string' && map[key].trim()) {
      return sanitizePdfText(map[key]);
    }
  }

  const normKey = (v: string) =>
    v
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split('(')[0]
      .trim()
      .toLowerCase();
  const toSlug = (v: string) =>
    normKey(v)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const normSet = new Set(candidates.map(normKey).filter(Boolean));
  const slugSet = new Set(candidates.map(toSlug).filter(Boolean));
  for (const [k, v] of Object.entries(map)) {
    if (typeof v !== 'string' || !v.trim()) continue;
    if (normSet.has(normKey(k)) || slugSet.has(toSlug(k))) {
      return sanitizePdfText(v);
    }
  }
  return '';
}

function parseRitualParts(ritual?: string): { tempC: string; infusionTime: string; note: string } {
  const raw = sanitizePdfText(ritual || '');
  if (!raw) return { tempC: '90°C', infusionTime: '3-4 min', note: 'Infusor Vapt Vupt (2g)' };
  const parts = raw
    .split('·')
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    tempC: parts[0] || '90°C',
    infusionTime: parts[1] || '3-4 min',
    note: parts.slice(2).join(' · ') || 'Infusor Vapt Vupt (2g)',
  };
}

function normalizeTeasList(opts: FinancialCartaPdfOptions, lang: PdfLang): NormalizedTea[] {
  const list = Array.isArray(opts.teas) ? opts.teas : [];
  return list
    .map((item, idx) => {
      const rawBlend = item.blend || item;
      const loc =
        typeof opts.localizeBlend === 'function' ? opts.localizeBlend(rawBlend, lang) || rawBlend : rawBlend;
      const id = sanitizePdfText(loc.id || rawBlend.id || item.id, `blend-${idx + 1}`);
      const name = sanitizePdfText(loc.name || rawBlend.name || item.name, `Blend Talchá ${idx + 1}`);
      const rawCat = loc.category || rawBlend.category || item.type || item.categoryLabel || 'Chá Especial';
      const category =
        typeof opts.localizeCategory === 'function'
          ? sanitizePdfText(opts.localizeCategory(rawCat, lang), rawCat)
          : sanitizePdfText(rawCat, 'Chá Especial');
      const rawCaf = loc.caffeine || rawBlend.caffeine || item.caffeine || 'Com Cafeína';
      const caffeine =
        typeof opts.localizeCaffeine === 'function'
          ? sanitizePdfText(opts.localizeCaffeine(rawCaf, lang), rawCaf)
          : sanitizePdfText(rawCaf, 'Com Cafeína');

      const ritualParsed = parseRitualParts(item.ritual);
      const guide = loc.brewGuide || rawBlend.brewGuide || {};
      const tempC = sanitizePdfText(guide.tempC, ritualParsed.tempC);
      const infusionTime = sanitizePdfText(guide.infusionTime, ritualParsed.infusionTime);
      const servingNote = sanitizePdfText(guide.servingNote, ritualParsed.note);

      const pairingsArr = Array.isArray(loc.foodPairings || rawBlend.foodPairings)
        ? (loc.foodPairings || rawBlend.foodPairings)
            .map((p: unknown) => sanitizePdfText(p))
            .filter(Boolean)
        : item.pairings
          ? item.pairings
              .split(',')
              .map((p) => sanitizePdfText(p))
              .filter(Boolean)
          : [];

      const ingredientsArr = Array.isArray(loc.ingredients || rawBlend.ingredients)
        ? (loc.ingredients || rawBlend.ingredients)
            .map((ing: unknown) => sanitizePdfText(ing))
            .filter(Boolean)
        : [];

      const customTip = resolveDicaTip(item, name, id, opts.dicasHarmonizacao);

      return {
        id,
        name,
        category,
        caffeine,
        keyIngredient: sanitizePdfText(loc.keyIngredient || rawBlend.keyIngredient || ''),
        headline: sanitizePdfText(loc.profileHeadline || rawBlend.profileHeadline || item.headline || ''),
        ingredients: ingredientsArr,
        foodPairings: pairingsArr,
        tempC,
        infusionTime,
        servingNote,
        roleInMenu: sanitizePdfText(item.roleInMenu || item.categoryLabel || item.badge || ''),
        serviceTip: sanitizePdfText(item.serviceTip || item.customNote || servingNote),
        customTip,
        menuPrice:
          typeof item.customPrice === 'number' && Number.isFinite(item.customPrice) && item.customPrice > 0
            ? item.customPrice
            : opts.salePrice,
      };
    })
    .filter((t) => Boolean(t.name));
}

function getFamilyGroupKey(category: string, lang: PdfLang): { key: string; title: string } {
  const raw = category.toLowerCase();
  if (raw.includes('preto') || raw.includes('black') || raw.includes('negro') || raw.includes('chai')) {
    return {
      key: 'preto',
      title:
        lang === 'en'
          ? 'Black Teas & Structured Spices'
          : lang === 'es'
            ? 'Tés Negros & Especias Estructuradas'
            : 'Chás Pretos & Especiarias Estruturadas',
    };
  }
  if (raw.includes('verde') || raw.includes('green') || raw.includes('matcha')) {
    return {
      key: 'verde',
      title:
        lang === 'en'
          ? 'Green Teas, Matcha & Botanical Freshness'
          : lang === 'es'
            ? 'Tés Verdes, Matcha & Frescor Botánico'
            : 'Chás Verdes, Matcha & Frescor Botânico',
    };
  }
  if (raw.includes('branco') || raw.includes('white') || raw.includes('blanco') || raw.includes('oolong')) {
    return {
      key: 'branco',
      title:
        lang === 'en'
          ? 'White Teas & Aromatic Oolongs'
          : lang === 'es'
            ? 'Tés Blancos & Oolongs Aromáticos'
            : 'Chás Brancos & Oolongs Aromáticos',
    };
  }
  if (raw.includes('hibisc') || raw.includes('fruta') || raw.includes('fruit')) {
    return {
      key: 'hibisco',
      title:
        lang === 'en'
          ? 'Hibiscus, Orchard Fruits & Iced Botanicals'
          : lang === 'es'
            ? 'Hibisco, Frutas & Botánicos Refrescantes'
            : 'Hibisco, Frutas & Infusões Refrescantes',
    };
  }
  return {
    key: 'infusao',
    title:
      lang === 'en'
        ? 'Caffeine-Free Herbal Infusions & Rooibos'
        : lang === 'es'
          ? 'Infusiones Herbales & Rooibos Sin Cafeína'
          : 'Rooibos & Infusões Botânicas Sem Cafeína',
  };
}

function getCategoryAccent(category: string): [number, number, number] {
  const raw = category.toLowerCase();
  if (raw.includes('verde') || raw.includes('green') || raw.includes('branco') || raw.includes('white') || raw.includes('oolong')) {
    return [46, 107, 52];
  }
  if (raw.includes('hibisc') || raw.includes('misto') || raw.includes('matcha') || raw.includes('preto') || raw.includes('black') || raw.includes('negro')) {
    return [139, 38, 53];
  }
  if (raw.includes('rooibos') || raw.includes('infus') || raw.includes('herbal')) {
    return [160, 92, 44];
  }
  return [148, 98, 28];
}

function getCopy(lang: PdfLang) {
  if (lang === 'en') {
    return {
      mastheadSub: 'SPECIALTY TEAS & FINE HOSPITALITY',
      mastheadBadge: 'FINANCIAL & MENU DOSSIER',
      issuedLabel: 'Issued',
      heroTitle: 'EXECUTIVE FINANCIAL SUMMARY & SIMULATED TEA MENU',
      heroSubPrefix: 'Partner Venue',
      heroSubMid: 'Wholesale ROI Architecture, 12-Month Projection & Tableside Menu',
      kpiPrice: 'SIMULATED MENU PRICE',
      kpiCostSub: 'Botanical Dose Cost',
      kpiMarkup: 'Markup',
      kpiMargin: 'NET GROSS MARGIN',
      kpiProfitCup: 'Profit/Cup',
      kpiMonthlyProfit: 'PROJECTED MONTHLY PROFIT',
      kpiRevenue: 'Revenue',
      kpiCupsMo: 'cups/mo',
      kpiAnnualProfit: 'BASE ANNUAL PROFIT (12M)',
      kpiCostMo: 'Leaf Cost/mo',
      kpiHighYield: 'High Yield',
      opsTitle: 'OPERATIONAL PARAMETERS & MONTHLY INVENTORY PLAN',
      opsCovers: 'Covers / Day',
      opsAttach: 'Tea Attach Rate',
      opsVolume: 'Simulated Volume',
      opsLeafKg: 'Recommended Leaf Stock',
      opsTins: '100g Gourmet Tins',
      opsRefills: '500g Food Service Refills',
      opsBuffer: 'Safety Buffer',
      opsPerCup: 'Dosage / Serving',
      eventTitle: 'EVENTS & BANQUETING SIMULATION',
      eventGuests: 'Guests',
      eventService: 'Service Format',
      eventVolume: 'Estimated Volume',
      chartSensitivityTitle: 'PROFITABILITY & PRICE SENSITIVITY SIMULATION',
      chartLegendCost: 'Monthly Leaf Cost',
      chartLegendProfit: 'Monthly Net Profit',
      chartLegendCurrent: 'Active Price',
      benchTitle: 'BEVERAGE MARGIN BENCHMARKING & EXECUTIVE ASSESSMENT',
      benchItems: [
        { label: 'Talchá Specialty Tea', note: 'Lowest unit cost', highlight: true },
        { label: 'Espresso Coffee', margin: '~65%', note: 'Higher equipment CAPEX', highlight: false },
        { label: 'Wine by the Glass', margin: '~55%', note: 'Oxidation & spoilage risk', highlight: false },
        { label: 'Craft Beer', margin: '~50%', note: 'Compressed margin', highlight: false },
      ],
      parecerTitle: 'TALCHÁ COMMERCIAL CONSULTING ASSESSMENT:',
      parecerBody: (price: string, cost: string, margin: string, moProfit: string, yrProfit: string) =>
        `At a simulated menu price of ${price} and serving cost of ${cost}, the venue retains ${margin}% direct gross margin on every cup poured. The tea program generates +${moProfit}/month in net contribution (+${yrProfit}/year base), with zero botanical waste thanks to calibrated 2g scoops and Vapt Vupt gravity brewers supplied on free loan.`,
      p2Sub: '12-MONTH REVENUE PROJECTION & PRICE SENSITIVITY MATRIX',
      p2Title: '12-MONTH COMPOUND GROWTH & FINANCIAL SCHEDULE',
      p2GrowthSub: (rate: number) =>
        `Realistic hospitality adoption curve (+${rate.toFixed(1).replace('.', ',')}% monthly compounding across recurring tableside & after-dinner service).`,
      p2M1: 'Month 1 Revenue',
      p2M12: 'Month 12 Revenue',
      p2Total12Rev: '12M Cumulative Revenue',
      p2Total12Profit: '12M Cumulative Net Profit',
      p2ColMonth: 'MONTH',
      p2ColCups: 'CUPS',
      p2ColRev: 'REVENUE',
      p2ColCost: 'LEAF COST',
      p2ColProfit: 'NET PROFIT',
      p2ColCumProfit: 'CUMULATIVE PROFIT',
      p2SensitivityTitle: 'PRICE SENSITIVITY SCENARIOS MATRIX',
      p2SenSeg: 'SEGMENT TIER',
      p2SenPrice: 'MENU PRICE',
      p2SenUnit: 'PROFIT / CUP',
      p2SenCostMo: 'COST / MO',
      p2SenProfitMo: 'NET PROFIT / MO',
      p2SenMargin: 'MARGIN',
      p2DiffTitle: 'OPERATIONAL B2B PARTNERSHIP BENEFITS INCLUDED:',
      p2Diffs: [
        { title: 'Vapt Vupt Brewers on Loan', desc: 'Patented gravity brewers supplied free for tableside extraction.' },
        { title: 'Certified Staff Training', desc: 'On-site or live training for captains, servers, sommeliers & baristas.' },
        { title: 'Aroma Vials & Printed Menus', desc: 'Dry-leaf olfactory display tubes and co-branded A4 tea menus.' },
        { title: 'Dedicated B2B Tea Consultant', desc: 'Monthly turnover review, priority restocking & seasonal drops.' },
      ],
      p2ApprovalTitle: 'EXECUTIVE HOMOLOGATION & IMPLEMENTATION APPROVAL',
      p2ApprovalBody: (venue: string) =>
        `We hereby approve the implementation parameters for the Talchá Specialty Tea Program & Simulated Menu at ${venue}.`,
      p2SigVenue: 'Executive / F&B Management',
      p2SigTalcha: 'TALCHÁ SPECIALTY TEAS — B2B Advisory',
      p3Sub: 'SIMULATED SPECIALTY TEA MENU · COMPLETE TABLESIDE EDITION',
      p3DefaultMenuTitle: 'Specialty Tea & Botanical Infusion Menu',
      p3DefaultMenuSub: 'Curated whole-leaf blends with tableside olfactory ritual & calibrated Vapt Vupt service.',
      p3ConceptLabel: 'GASTRONOMIC CONCEPT & SERVICE RITUAL',
      p3BlendsHeading: 'SIMULATED MENU BLENDS & SENSORY CARDS',
      p3BlendsCount: 'curated blends',
      p3PricesShown: 'Menu prices shown',
      p3PricesHidden: 'Sensory edition (prices internal)',
      p3ExtractionLabel: 'EXTRACTION & COST',
      p3CostShort: 'Dose cost',
      p3PriceShort: 'Menu',
      p3MarginShort: 'Margin',
      p3PairingsLabel: 'Pairs with:',
      p3IngredientsLabel: 'Botanicals:',
      p3ProTipLabel: 'PRO PAIRING TIP',
      p3ContSub: 'SIMULATED TEA MENU (CONTINUATION)',
      p3EmptyFallback: 'No blends currently selected in the simulated menu.',
      footerText: 'Talchá Chás Especiais · www.talcha.com.br',
      pageLabel: 'Page',
      ofLabel: 'of',
      marginSuffix: 'margin',
      cupsUnit: 'cups',
      filePrefix: 'Talcha_Financial_Summary_and_Tea_Menu',
    };
  }
  if (lang === 'es') {
    return {
      mastheadSub: 'TÉS ESPECIALES & ALTA GASTRONOMÍA',
      mastheadBadge: 'RESUMEN FINANCIERO & CARTA',
      issuedLabel: 'Emisión',
      heroTitle: 'RESUMEN FINANCIERO EJECUTIVO & CARTA DE TÉS SIMULADA',
      heroSubPrefix: 'Establecimiento',
      heroSubMid: 'Arquitectura de ROI, Proyección 12 Meses y Carta Simulada de Sala',
      kpiPrice: 'PRECIO SIMULADO',
      kpiCostSub: 'Costo por Dosis',
      kpiMarkup: 'Markup',
      kpiMargin: 'MARGEN BRUTO NETO',
      kpiProfitCup: 'Lucro/Taza',
      kpiMonthlyProfit: 'BENEFICIO MENSUAL PROY.',
      kpiRevenue: 'Facturación',
      kpiCupsMo: 'tazas/mes',
      kpiAnnualProfit: 'BENEFICIO ANUAL BASE (12M)',
      kpiCostMo: 'Costo Hojas/mes',
      kpiHighYield: 'Alto Retorno',
      opsTitle: 'PARÁMETROS OPERATIVOS & PLAN DE INVENTARIO MENSUAL',
      opsCovers: 'Covers / Día',
      opsAttach: 'Tasa de Conversión',
      opsVolume: 'Volumen Simulado',
      opsLeafKg: 'Consumo Mensual Recomendado',
      opsTins: 'Latas Servicio 100g',
      opsRefills: 'Refiles Food Service 500g',
      opsBuffer: 'Margen de Seguridad',
      opsPerCup: 'Dosis / Taza',
      eventTitle: 'SIMULACIÓN PARA EVENTOS & BANQUETES',
      eventGuests: 'Invitados',
      eventService: 'Formato de Servicio',
      eventVolume: 'Volumen Estimado',
      chartSensitivityTitle: 'SIMULACIÓN DE RENTABILIDAD & SENSIBILIDAD POR PRECIO',
      chartLegendCost: 'Costo Mensual Insumo',
      chartLegendProfit: 'Beneficio Neto Mensual',
      chartLegendCurrent: 'Precio Actual',
      benchTitle: 'BENCHMARKING DE BEBIDAS & ANÁLISIS EJECUTIVO',
      benchItems: [
        { label: 'Té Especial Talchá', note: 'Menor costo unitario', highlight: true },
        { label: 'Café Espresso', margin: '~65%', note: 'Mayor inversión en equipo', highlight: false },
        { label: 'Vino por Copa', margin: '~55%', note: 'Riesgo de oxidación', highlight: false },
        { label: 'Cerveza Artesanal', margin: '~50%', note: 'Margen comprimido', highlight: false },
      ],
      parecerTitle: 'PARECER DE LA CONSULTORÍA COMERCIAL TALCHÁ:',
      parecerBody: (price: string, cost: string, margin: string, moProfit: string, yrProfit: string) =>
        `Con un precio de venta simulado de ${price} y costo de dosis de ${cost}, el establecimiento retiene ${margin}% de margen bruto directo en cada taza servida. La operación genera +${moProfit}/mes de contribución neta (+${yrProfit}/año base), sin desperdicio mediante cucharas calibradas de 2g e infusores Vapt Vupt en comodato.`,
      p2Sub: 'PROYECCIÓN DE CRECIMIENTO 12 MESES & MATRIZ DE SENSIBILIDAD',
      p2Title: 'CRECIMIENTO COMPUESTO 12 MESES & CRONOGRAMA FINANCIERO',
      p2GrowthSub: (rate: number) =>
        `Curva realista de adopción en sala (+${rate.toFixed(1).replace('.', ',')}% compuesto mensual con ritual de sobremesa y tarde).`,
      p2M1: 'Facturación Mes 1',
      p2M12: 'Facturación Mes 12',
      p2Total12Rev: 'Facturación Acumulada 12M',
      p2Total12Profit: 'Beneficio Neto Acumulado 12M',
      p2ColMonth: 'MES',
      p2ColCups: 'TAZAS',
      p2ColRev: 'FACTURACIÓN',
      p2ColCost: 'COSTO TÉ',
      p2ColProfit: 'BENEFICIO NETO',
      p2ColCumProfit: 'ACUMULADO',
      p2SensitivityTitle: 'MATRIZ DE ESCENARIOS POR PRECIO DE VENTA',
      p2SenSeg: 'SEGMENTO',
      p2SenPrice: 'PRECIO CARTA',
      p2SenUnit: 'LUCRO / TAZA',
      p2SenCostMo: 'COSTO / MES',
      p2SenProfitMo: 'BENEFICIO / MES',
      p2SenMargin: 'MARGEN',
      p2DiffTitle: 'DIFERENCIALES OPERATIVOS INCLUIDOS EN LA ALIANZA B2B:',
      p2Diffs: [
        { title: 'Infusores Vapt Vupt en Comodato', desc: 'Equipos patentados sin costo para servicio elegante en mesa.' },
        { title: 'Capacitación de Brigada', desc: 'Formación presencial u online para camareros, sommeliers y baristas.' },
        { title: 'Muestrario Olfativo & Cartas', desc: 'Tubos de cata en seco y carta de sala maquetada en A4.' },
        { title: 'Asesor B2B Dedicado', desc: 'Seguimiento mensual de rotación, reposición ágil y lanzamientos.' },
      ],
      p2ApprovalTitle: 'TÉRMINO DE HOMOLOGACIÓN & APROBACIÓN DE DIRECCIÓN',
      p2ApprovalBody: (venue: string) =>
        `Declaramos aprobada la implantación de la Carta de Tés Especiales Talchá para ${venue} según los parámetros simulados.`,
      p2SigVenue: 'Dirección / Gerencia A&B',
      p2SigTalcha: 'TALCHÁ TÉS ESPECIALES — Consultoría B2B',
      p3Sub: 'CARTA DE TÉS SIMULADA · EDICIÓN COMPLETA PARA SALA',
      p3DefaultMenuTitle: 'Carta de Tés & Infusiones Especiales',
      p3DefaultMenuSub: 'Blends de hebras enteras con ritual olfativo y servicio calibrado en Vapt Vupt.',
      p3ConceptLabel: 'CONCEPTO GASTRONÓMICO & RITUAL DE SERVICIO',
      p3BlendsHeading: 'BLENDS DE LA CARTA SIMULADA & FICHAS SENSORIALES',
      p3BlendsCount: 'blends seleccionados',
      p3PricesShown: 'Precios visibles en carta',
      p3PricesHidden: 'Edición sensorial (precios internos)',
      p3ExtractionLabel: 'EXTRACCIÓN & COSTO',
      p3CostShort: 'Costo dosis',
      p3PriceShort: 'Carta',
      p3MarginShort: 'Margen',
      p3PairingsLabel: 'Marida con:',
      p3IngredientsLabel: 'Botánicos:',
      p3ProTipLabel: 'TIP PRO · MARIDAJE',
      p3ContSub: 'CARTA DE TÉS SIMULADA (CONTINUACIÓN)',
      p3EmptyFallback: 'Ningún blend seleccionado en la carta simulada.',
      footerText: 'Talchá Tés Especiales · www.talcha.com.br',
      pageLabel: 'Página',
      ofLabel: 'de',
      marginSuffix: 'margen',
      cupsUnit: 'tazas',
      filePrefix: 'Talcha_Resumen_Financiero_y_Carta_Simulada',
    };
  }
  return {
    mastheadSub: 'CHÁS ESPECIAIS & ALTA GASTRONOMIA',
    mastheadBadge: 'RESUMO FINANCEIRO & CARTA',
    issuedLabel: 'Emissão',
    heroTitle: 'RESUMO FINANCEIRO EXECUTIVO & CARTA DE CHÁS SIMULADA',
    heroSubPrefix: 'Estabelecimento',
    heroSubMid: 'Estudo de Viabilidade, Projeção 12 Meses e Cardápio Simulado de Salão',
    kpiPrice: 'PREÇO SIMULADO',
    kpiCostSub: 'Custo da Dose',
    kpiMarkup: 'Markup',
    kpiMargin: 'MARGEM BRUTA LÍQUIDA',
    kpiProfitCup: 'Lucro/Dose',
    kpiMonthlyProfit: 'LUCRO LÍQUIDO MENSAL',
    kpiRevenue: 'Faturamento',
    kpiCupsMo: 'doses/mês',
    kpiAnnualProfit: 'LUCRO ANUAL BASE (12M)',
    kpiCostMo: 'Custo Folhas/mês',
    kpiHighYield: 'Alto Retorno',
    opsTitle: 'PARÂMETROS OPERACIONAIS & PLANO DE ESTOQUE MENSAL',
    opsCovers: 'Covers / Dia',
    opsAttach: 'Taxa de Conversão',
    opsVolume: 'Volume Simulado',
    opsLeafKg: 'Consumo Mensal Recomendado',
    opsTins: 'Latas Serviço 100g',
    opsRefills: 'Refis Food Service 500g',
    opsBuffer: 'Buffer de Segurança',
    opsPerCup: 'Dosagem / Xícara',
    eventTitle: 'SIMULAÇÃO PARA EVENTOS & BANQUETES',
    eventGuests: 'Convidados',
    eventService: 'Formato de Serviço',
    eventVolume: 'Volume Estimado',
    chartSensitivityTitle: 'SIMULAÇÃO DE LUCRATIVIDADE & SENSIBILIDADE POR PREÇO',
    chartLegendCost: 'Custo Mensal Insumo',
    chartLegendProfit: 'Lucro Líquido Mensal',
    chartLegendCurrent: 'Preço Simulado',
    benchTitle: 'BENCHMARKING DE BEBIDAS & PARECER EXECUTIVO',
    benchItems: [
      { label: 'Chá Especial Talchá', note: 'Menor custo unitário', highlight: true },
      { label: 'Café Espresso', margin: '~65%', note: 'Maior CAPEX de máquina', highlight: false },
      { label: 'Vinho em Taça', margin: '~55%', note: 'Risco de oxidação', highlight: false },
      { label: 'Cerveja Artesanal', margin: '~50%', note: 'Margem comprimida', highlight: false },
    ],
    parecerTitle: 'PARECER DA CONSULTORIA COMERCIAL TALCHÁ:',
    parecerBody: (price: string, cost: string, margin: string, moProfit: string, yrProfit: string) =>
      `Com preço de venda simulado de ${price} e custo por dose de ${cost}, o estabelecimento retém ${margin}% de margem bruta direta sobre cada xícara servida. A operação gera +${moProfit}/mês de contribuição líquida (+${yrProfit}/ano em base linear), com desperdício zero através de dosadores de 2g e infusores Vapt Vupt em comodato.`,
    p2Sub: 'PROJEÇÃO DE CRESCIMENTO 12 MESES & MATRIZ DE SENSIBILIDADE',
    p2Title: 'CRESCIMENTO COMPOSTO EM 12 MESES & CRONOGRAMA FINANCEIRO',
    p2GrowthSub: (rate: number) =>
      `Curva realista de adesão no salão (+${rate.toFixed(1).replace('.', ',')}% ao mês com ritual olfativo à mesa e pós-refeição).`,
    p2M1: 'Faturamento Mês 1',
    p2M12: 'Faturamento Mês 12',
    p2Total12Rev: 'Faturamento Acumulado 12M',
    p2Total12Profit: 'Lucro Líquido Acumulado 12M',
    p2ColMonth: 'MÊS',
    p2ColCups: 'DOSES',
    p2ColRev: 'FATURAMENTO',
    p2ColCost: 'CUSTO FOLHAS',
    p2ColProfit: 'LUCRO LÍQUIDO',
    p2ColCumProfit: 'LUCRO ACUMULADO',
    p2SensitivityTitle: 'MATRIZ DE SENSIBILIDADE POR PREÇO DE VENDA',
    p2SenSeg: 'SEGMENTO',
    p2SenPrice: 'PREÇO CARTA',
    p2SenUnit: 'LUCRO / DOSE',
    p2SenCostMo: 'CUSTO / MÊS',
    p2SenProfitMo: 'LUCRO LÍQUIDO / MÊS',
    p2SenMargin: 'MARGEM',
    p2DiffTitle: 'DIFERENCIAIS OPERACIONAIS INCLUSOS NA PARCERIA B2B:',
    p2Diffs: [
      { title: 'Infusores Vapt Vupt em Comodato', desc: 'Equipamentos patenteados fornecidos sem custo para serviço à mesa.' },
      { title: 'Treinamento de Brigada Homologado', desc: 'Capacitação presencial ou online de garçons, maîtres e baristas.' },
      { title: 'Cardápios & Mostruário Olfativo', desc: 'Tubos aromáticos de prova e carta de salão diagramada em A4.' },
      { title: 'Consultor B2B Dedicado', desc: 'Acompanhamento mensal de giro, reposição ágil e lançamentos.' },
    ],
    p2ApprovalTitle: 'TERMO DE HOMOLOGAÇÃO & APROVAÇÃO DA DIRETORIA / GERÊNCIA',
    p2ApprovalBody: (venue: string) =>
      `Declaro aprovada a implantação do Programa de Chás Especiais Talchá e Carta Simulada para ${venue} conforme condições abaixo.`,
    p2SigVenue: 'Diretoria / Gerência de A&B',
    p2SigTalcha: 'TALCHÁ CHÁS ESPECIAIS — Consultoria B2B',
    p3Sub: 'CARTA DE CHÁS SIMULADA · EDIÇÃO COMPLETA PARA SALÃO',
    p3DefaultMenuTitle: 'Carta de Chás & Infusões Especiais',
    p3DefaultMenuSub: 'Blends de folhas inteiras com amostra olfativa e serviço calibrado no infusor Vapt Vupt.',
    p3ConceptLabel: 'CONCEITO GASTRONÔMICO & RITUAL DE SERVIÇO',
    p3BlendsHeading: 'BLENDS DA CARTA SIMULADA & FICHAS SENSORIAIS',
    p3BlendsCount: 'blends selecionados',
    p3PricesShown: 'Preços exibidos na carta',
    p3PricesHidden: 'Edição sensorial (preços internos)',
    p3ExtractionLabel: 'EXTRAÇÃO & CUSTO',
    p3CostShort: 'Custo dose',
    p3PriceShort: 'Carta',
    p3MarginShort: 'Margem',
    p3PairingsLabel: 'Harmoniza com:',
    p3IngredientsLabel: 'Botânicos:',
    p3ProTipLabel: 'DICA PRO · HARMONIZAÇÃO',
    p3ContSub: 'CARTA DE CHÁS SIMULADA (CONTINUAÇÃO)',
    p3EmptyFallback: 'Nenhum blend selecionado na carta simulada.',
    footerText: 'Talchá Chás Especiais · www.talcha.com.br',
    pageLabel: 'Página',
    ofLabel: 'de',
    marginSuffix: 'margem',
    cupsUnit: 'doses',
    filePrefix: 'Talcha_Resumo_Financeiro_e_Carta_Simulada',
  };
}

export async function exportFinancialSummaryAndCartaPdf(
  opts: FinancialCartaPdfOptions
): Promise<{ filename: string; pageCount: number }> {
  const lang: PdfLang = opts.language === 'en' ? 'en' : opts.language === 'es' ? 'es' : 'pt';
  const copy = getCopy(lang);
  const isCleanPrint = opts.theme === 'clean_print';

  const loadJsPdf = (globalThis as any).__TALCHA_LOAD_JSPDF__;
  const PdfCtor =
    opts.jsPDFCtor ||
    (globalThis as any).__TALCHA_JSPDF__ ||
    (typeof loadJsPdf === 'function' ? await loadJsPdf() : null) ||
    jsPDF;
  const doc = new PdfCtor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const venueName = sanitizePdfText(
    opts.establishmentName,
    lang === 'en'
      ? 'Partner Establishment'
      : lang === 'es'
        ? 'Establecimiento Asociado'
        : 'Estabelecimento Parceiro'
  );
  const businessType = sanitizePdfText(opts.businessType, 'Restaurante / Hotel');
  const serviceFormat = sanitizePdfText(
    opts.serviceFormat,
    lang === 'en'
      ? 'Vapt Vupt Tableside Ritual'
      : lang === 'es'
        ? 'Ritual Vapt Vupt en Mesa'
        : 'Ritual Vapt Vupt à Mesa'
  );
  const clientLogo = resolveClientLogo(opts.clientLogoDataUrl);

  let logoBlack = opts.talchaLogoBlackDataUrl || null;
  if (!logoBlack) {
    logoBlack = await tryLoadLogoAsset('/assets/logo_talcha_preto.png');
  }

  const localeStr = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  const issuedDate = new Date().toLocaleDateString(localeStr, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Financial normalization
  const salePrice = Number.isFinite(opts.salePrice) && opts.salePrice > 0 ? opts.salePrice : 16;
  const costPerCup = Number.isFinite(opts.costPerCup) && opts.costPerCup >= 0 ? opts.costPerCup : 1.45;
  const profitPerCup =
    typeof opts.profitPerCup === 'number' && Number.isFinite(opts.profitPerCup)
      ? opts.profitPerCup
      : Math.max(0, salePrice - costPerCup);
  const grossMargin =
    typeof opts.grossMarginPercent === 'number' && Number.isFinite(opts.grossMarginPercent)
      ? opts.grossMarginPercent
      : salePrice > 0
        ? (profitPerCup / salePrice) * 100
        : 0;
  const markup =
    typeof opts.markupMultiplier === 'number' && Number.isFinite(opts.markupMultiplier)
      ? opts.markupMultiplier
      : costPerCup > 0
        ? salePrice / costPerCup
        : 0;
  const cupsPerDay = Math.max(1, Number(opts.cupsPerDay) || 15);
  const daysPerMonth = Math.max(1, Math.min(31, Number(opts.daysPerMonth) || 26));
  const monthlyCups =
    typeof opts.monthlyCups === 'number' && opts.monthlyCups > 0
      ? opts.monthlyCups
      : cupsPerDay * daysPerMonth;
  const monthlyRevenue =
    typeof opts.monthlyRevenue === 'number' && opts.monthlyRevenue > 0
      ? opts.monthlyRevenue
      : monthlyCups * salePrice;
  const monthlyCost =
    typeof opts.monthlyCost === 'number' && opts.monthlyCost >= 0
      ? opts.monthlyCost
      : monthlyCups * costPerCup;
  const monthlyProfit =
    typeof opts.monthlyProfit === 'number'
      ? opts.monthlyProfit
      : Math.max(0, monthlyRevenue - monthlyCost);
  const annualProfit =
    typeof opts.annualProfit === 'number' ? opts.annualProfit : monthlyProfit * 12;

  const gramsPerCup = Math.max(1, Number(opts.gramsPerCup) || 2);
  const bufferPercent = Math.max(0, Number(opts.bufferPercent ?? 20));
  const coversPerDay = Math.max(
    cupsPerDay,
    Number(opts.coversPerDay) || Math.round(cupsPerDay / 0.15)
  );
  const teaAttachRate =
    typeof opts.teaAttachRate === 'number' && opts.teaAttachRate > 0
      ? opts.teaAttachRate
      : Math.min(100, Number(((cupsPerDay / coversPerDay) * 100).toFixed(1)));
  const inv = opts.inventory || {};
  const recommendedGrams =
    inv.recommendedMonthlyGrams || Math.round(monthlyCups * gramsPerCup * (1 + bufferPercent / 100));
  const recommendedKg = inv.recommendedMonthlyKg || recommendedGrams / 1000;
  const tins100g = inv.tins100g || Math.ceil(recommendedGrams / 100);
  const pouches500g = inv.pouches500g || Math.ceil(recommendedGrams / 500);

  const teas = normalizeTeasList(opts, lang);

  // Price scenarios
  const scenarios: PriceScenarioRow[] =
    Array.isArray(opts.scenarios) && opts.scenarios.length > 0
      ? opts.scenarios
      : [
          { label: 'R$ 12,00', price: 12, tag: lang === 'en' ? 'Basic' : 'Básico', isCurrent: false },
          { label: 'R$ 14,00', price: 14, tag: lang === 'en' ? 'Café' : lang === 'es' ? 'Cafetería' : 'Cafeteria', isCurrent: false },
          {
            label: formatBrlFull(salePrice),
            price: salePrice,
            tag: lang === 'en' ? 'Your Price' : lang === 'es' ? 'Su Precio' : 'Seu Preço',
            isCurrent: true,
          },
          { label: 'R$ 18,00', price: 18, tag: 'Restaurante', isCurrent: false },
          { label: 'R$ 22,00', price: 22, tag: 'Hotel / Spa', isCurrent: false },
        ]
          .filter((s) => s.isCurrent || Math.abs(s.price - salePrice) >= 0.75)
          .sort((a, b) => a.price - b.price)
          .map((s) => {
            const unit = Math.max(0, s.price - costPerCup);
            return {
              name: s.label,
              tag: s.tag,
              isCurrent: s.isCurrent,
              price: s.price,
              custoInsumo: Math.round(monthlyCups * costPerCup),
              lucroLiquido: Math.round(monthlyCups * unit),
              margem: Number((s.price > 0 ? (unit / s.price) * 100 : 0).toFixed(1)),
            };
          });

  // 12-Month compound growth series
  const growthRatePct =
    typeof opts.growthRatePct === 'number' && Number.isFinite(opts.growthRatePct)
      ? Math.max(0, opts.growthRatePct)
      : 7.5;
  const monthNames =
    lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : lang === 'es'
        ? ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
        : ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const now = new Date();
  let accRev12 = 0;
  let accProfit12 = 0;
  const series12m = Array.from({ length: 12 }, (_, idx) => {
    const dt = new Date(now.getFullYear(), now.getMonth() + idx, 1);
    const cal = `${monthNames[dt.getMonth()]}/${String(dt.getFullYear()).slice(-2)}`;
    const factor = Math.pow(1 + growthRatePct / 100, idx);
    const cups = Math.round(monthlyCups * factor);
    const rev = Math.round(cups * salePrice);
    const cost = Math.round(cups * costPerCup);
    const profit = Math.max(0, rev - cost);
    accRev12 += rev;
    accProfit12 += profit;
    return {
      label: `M${idx + 1} · ${cal}`,
      shortLabel: `M${idx + 1}`,
      cups,
      rev,
      cost,
      profit,
      accRev: accRev12,
      accProfit: accProfit12,
    };
  });

  // Palette
  const palette = {
    bg: (isCleanPrint ? [255, 255, 255] : [250, 247, 242]) as [number, number, number],
    card: [255, 255, 255] as [number, number, number],
    soft: (isCleanPrint ? [247, 247, 247] : [245, 239, 228]) as [number, number, number],
    border: (isCleanPrint ? [214, 210, 204] : [229, 218, 203]) as [number, number, number],
    wine: [139, 38, 53] as [number, number, number],
    wineDark: [106, 27, 39] as [number, number, number],
    wineLight: [250, 238, 240] as [number, number, number],
    gold: [198, 138, 54] as [number, number, number],
    goldDeep: [148, 98, 28] as [number, number, number],
    green: [23, 51, 34] as [number, number, number],
    greenBright: [46, 107, 52] as [number, number, number],
    greenLight: [238, 245, 240] as [number, number, number],
    amber: [196, 125, 59] as [number, number, number],
    ink: [30, 27, 24] as [number, number, number],
    charcoal: [48, 43, 38] as [number, number, number],
    muted: [105, 98, 86] as [number, number, number],
  };

  const paintBg = () => {
    doc.setFillColor(...palette.bg);
    doc.rect(0, 0, 210, 297, 'F');
  };

  const drawEditorialMasthead = (badgeText: string, subText: string): number => {
    if (!isCleanPrint) {
      doc.setFillColor(...palette.wine);
      doc.rect(0, 0, 210, 3.6, 'F');
      doc.setFillColor(...palette.gold);
      doc.rect(0, 3.6, 210, 0.7, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 4.3, 210, 25.5, 'F');
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.35);
      doc.line(0, 29.8, 210, 29.8);
    } else {
      doc.setFillColor(...palette.wine);
      doc.rect(0, 0, 210, 1.8, 'F');
      doc.setDrawColor(...palette.wine);
      doc.setLineWidth(0.32);
      doc.line(14, 26.5, 196, 26.5);
    }

    if (!logoBlack || !drawAspectLogo(doc, logoBlack, 'PNG', 14, 8.2, 32, 16)) {
      doc.setFillColor(...palette.wine);
      doc.circle(19, 16.2, 4.5, 'F');
      doc.setFont('times', 'bold');
      doc.setFontSize(17);
      doc.setTextColor(...palette.ink);
      doc.text('talchá', 25.5, 18);
    }

    doc.setDrawColor(...palette.gold);
    doc.setLineWidth(0.32);
    doc.line(49, 9.2, 49, 23.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...palette.wine);
    doc.text(subText, 53, 13.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(...palette.muted);
    doc.text(sanitizePdfText(`${venueName} · www.talcha.com.br`), 53, 18.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.1);
    doc.setTextColor(...palette.goldDeep);
    doc.text('www.talcha.com.br  ·  Alta Gastronomia & Hotelaria', 53, 22.9);

    if (clientLogo) {
      drawClientCrest(doc, clientLogo, 154, 6.6, 42, 16.4);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(...palette.goldDeep);
      doc.text(`CO-BRANDING  ·  ${issuedDate}`, 196, 26.8, { align: 'right' });
    } else {
      doc.setFillColor(...palette.wine);
      doc.roundedRect(144, 8.8, 52, 6.8, 1.4, 1.4, 'F');
      doc.setDrawColor(...palette.gold);
      doc.setLineWidth(0.25);
      doc.roundedRect(144, 8.8, 52, 6.8, 1.4, 1.4, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.1);
      doc.setTextColor(255, 255, 255);
      doc.text(badgeText, 170, 13.1, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(...palette.muted);
      doc.text(`${copy.issuedLabel}: ${issuedDate}`, 196, 21.6, { align: 'right' });
    }
    return 35.5;
  };

  const drawContMasthead = (subTitle: string): number => {
    if (!isCleanPrint) {
      doc.setFillColor(...palette.wine);
      doc.rect(0, 0, 210, 2.2, 'F');
      doc.setFillColor(...palette.gold);
      doc.rect(0, 2.2, 210, 0.5, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 2.7, 210, 13.8, 'F');
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.3);
      doc.line(0, 16.5, 210, 16.5);
    } else {
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.3);
      doc.line(14, 16, 196, 16);
    }

    if (!logoBlack || !drawAspectLogo(doc, logoBlack, 'PNG', 14, 4.6, 20, 10)) {
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...palette.wine);
      doc.text('talchá', 14, 11);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...palette.wine);
    doc.text(sanitizePdfText(`·  ${subTitle}`).slice(0, 72), 36.5, 11);

    if (clientLogo) {
      drawClientCrest(doc, clientLogo, 168, 3.8, 28, 11);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...palette.muted);
      doc.text(venueName.toUpperCase(), 196, 11, { align: 'right' });
    }
    return 22.5;
  };

  // =========================================================================
  // PAGE 1 — EXECUTIVE FINANCIAL SUMMARY & INVENTORY PLAN
  // =========================================================================
  paintBg();
  let y = drawEditorialMasthead(copy.mastheadBadge, copy.mastheadSub);

  doc.setFont('times', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...palette.ink);
  const hTitle = doc.splitTextToSize(copy.heroTitle, 182).slice(0, 2);
  doc.text(hTitle, 14, y);
  y += hTitle.length * 4.8 + 0.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...palette.muted);
  const subLine = doc.splitTextToSize(
    `${copy.heroSubPrefix}: ${venueName.toUpperCase()} (${businessType})  ·  ${copy.heroSubMid}`,
    182
  ).slice(0, 2);
  doc.text(subLine, 14, y);
  y += subLine.length * 3.8 + 2.5;

  // 4 Executive KPI Cards
  const kpiW = 173 / 4;
  const kpiGap = 3;
  const roiPct = costPerCup > 0 ? Math.round((profitPerCup / costPerCup) * 100) : 0;
  const kpis = [
    {
      title: copy.kpiPrice,
      main: formatBrlFull(salePrice),
      sub: `${copy.kpiCostSub}: ${formatBrlFull(costPerCup)}`,
      badge: `${markup.toFixed(1)}x ${copy.kpiMarkup}`,
      mainCol: palette.ink,
      bg: palette.card,
    },
    {
      title: copy.kpiMargin,
      main: `${grossMargin.toFixed(1)}%`,
      sub: `${copy.kpiProfitCup}: +${formatBrlFull(profitPerCup)}`,
      badge: `+${roiPct}% ROI`,
      mainCol: palette.greenBright,
      bg: palette.card,
    },
    {
      title: copy.kpiMonthlyProfit,
      main: formatBrlRounded(monthlyProfit),
      sub: `${copy.kpiRevenue}: ${formatBrlRounded(monthlyRevenue)}`,
      badge: `${monthlyCups} ${copy.kpiCupsMo}`,
      mainCol: palette.greenBright,
      bg: palette.greenLight,
    },
    {
      title: copy.kpiAnnualProfit,
      main: formatBrlRounded(annualProfit),
      sub: `${copy.kpiCostMo}: ${formatBrlRounded(monthlyCost)}`,
      badge: copy.kpiHighYield,
      mainCol: palette.wine,
      bg: palette.wineLight,
    },
  ];
  kpis.forEach((k, idx) => {
    const x = 14 + idx * (kpiW + kpiGap);
    doc.setFillColor(...k.bg);
    doc.roundedRect(x, y, kpiW, 24.5, 1.5, 1.5, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, kpiW, 24.5, 1.5, 1.5, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(...palette.muted);
    doc.text(k.title, x + 2.5, y + 4.4);

    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...k.mainCol);
    doc.text(k.main, x + 2.5, y + 11.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.1);
    doc.setTextColor(...palette.muted);
    doc.text(k.sub, x + 2.5, y + 16.0);

    doc.setFillColor(...palette.wine);
    doc.roundedRect(x + 2.5, y + 18.2, kpiW - 5, 4.2, 0.8, 0.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(255, 255, 255);
    doc.text(k.badge, x + kpiW / 2, y + 21.1, { align: 'center' });
  });
  y += 29;

  // Operational Parameters & Inventory Strip
  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.ink);
  doc.text(copy.opsTitle, 14, y);
  y += 3.5;

  const opsH = opts.eventSummary ? 31 : 22;
  doc.setFillColor(...palette.card);
  doc.roundedRect(14, y, 182, opsH, 1.5, 1.5, 'F');
  doc.setDrawColor(...palette.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, 182, opsH, 1.5, 1.5, 'S');
  doc.setFillColor(...palette.gold);
  doc.rect(14, y, 1.5, opsH, 'F');

  const opsCols = [
    { label: copy.opsCovers, val: `${coversPerDay}/dia · ${teaAttachRate.toFixed(1)}%` },
    { label: copy.opsVolume, val: `${cupsPerDay}/dia × ${daysPerMonth}d = ${monthlyCups}` },
    { label: copy.opsLeafKg, val: `${recommendedKg.toFixed(2).replace('.', ',')} kg (+${bufferPercent}%)` },
    { label: `${copy.opsTins} / ${copy.opsRefills}`, val: `${tins100g} latas · ${pouches500g} refis` },
  ];
  const opsW = 174 / 4;
  opsCols.forEach((oc, idx) => {
    const ox = 18 + idx * opsW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(...palette.muted);
    doc.text(oc.label.toUpperCase(), ox, y + 5.5);
    doc.setFont('times', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...palette.ink);
    doc.text(doc.splitTextToSize(oc.val, opsW - 3)[0] || oc.val, ox, y + 11.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.7);
    doc.setTextColor(...palette.goldDeep);
    if (idx === 0) doc.text(`${copy.opsAttach}`, ox, y + 16);
    if (idx === 1) doc.text(`${copy.opsPerCup}: ${gramsPerCup}g`, ox, y + 16);
    if (idx === 2) doc.text(`${recommendedGrams.toLocaleString('pt-BR')} g/mês`, ox, y + 16);
    if (idx === 3) doc.text(`${teas.length || 6} blends`, ox, y + 16);
  });

  if (opts.eventSummary) {
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.22);
    doc.line(18, y + 19.5, 192, y + 19.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...palette.wine);
    doc.text(
      `${copy.eventTitle}: ${opts.eventSummary.guestsCount} ${copy.eventGuests} · ${sanitizePdfText(
        opts.eventSummary.eventType
      )} · ${opts.eventSummary.totalLiters} L (${opts.eventSummary.tinsNeeded} × 100g)`,
      18,
      y + 26.2
    );
  }
  y += opsH + 6;

  // Vector Price Sensitivity Chart
  doc.setFont('times', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...palette.ink);
  doc.text(copy.chartSensitivityTitle, 14, y);
  y += 3.5;

  const chartBoxH = 66;
  doc.setFillColor(...palette.card);
  doc.roundedRect(14, y, 182, chartBoxH, 1.5, 1.5, 'F');
  doc.setDrawColor(...palette.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, 182, chartBoxH, 1.5, 1.5, 'S');

  // Legend
  doc.setFillColor(...palette.amber);
  doc.rect(20, y + 4.5, 3, 3, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...palette.muted);
  doc.text(copy.chartLegendCost, 24.5, y + 7);

  doc.setFillColor(...palette.greenBright);
  doc.rect(68, y + 4.5, 3, 3, 'F');
  doc.text(copy.chartLegendProfit, 72.5, y + 7);

  doc.setFillColor(...palette.wine);
  doc.rect(126, y + 4.5, 3, 3, 'F');
  doc.text(copy.chartLegendCurrent, 130.5, y + 7);

  const plotX = 32;
  const plotW = 158;
  const plotTop = y + 12;
  const plotH = 40;
  const maxSenVal = Math.max(100, ...scenarios.map((s) => Math.max(s.lucroLiquido, s.custoInsumo) * 1.15));

  for (let g = 0; g <= 4; g += 1) {
    const gy = plotTop + (plotH * g) / 4;
    doc.setDrawColor(238, 233, 224);
    doc.setLineWidth(0.2);
    doc.line(plotX, gy, plotX + plotW, gy);
    const val = Math.round(maxSenVal * (1 - g / 4));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(...palette.muted);
    doc.text(formatBrlRounded(val), plotX - 2, gy + 1.5, { align: 'right' });
  }

  const slotW = plotW / Math.max(1, scenarios.length);
  scenarios.forEach((sc, idx) => {
    const sx = plotX + idx * slotW;
    const barW = Math.min(11, slotW * 0.28);
    const costH = Math.max(1, (sc.custoInsumo / maxSenVal) * plotH);
    const profH = Math.max(1, (sc.lucroLiquido / maxSenVal) * plotH);
    const groupCenter = sx + slotW / 2;

    if (sc.isCurrent) {
      doc.setFillColor(250, 240, 242);
      doc.roundedRect(sx + 2, plotTop - 1, slotW - 4, plotH + 11, 1.2, 1.2, 'F');
    }

    doc.setFillColor(...palette.amber);
    doc.rect(groupCenter - barW - 1, plotTop + plotH - costH, barW, costH, 'F');

    doc.setFillColor(...(sc.isCurrent ? palette.wine : palette.greenBright));
    doc.rect(groupCenter + 1, plotTop + plotH - profH, barW, profH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    doc.setTextColor(...(sc.isCurrent ? palette.wine : palette.green));
    doc.text(formatBrlRounded(sc.lucroLiquido), groupCenter + 1 + barW / 2, plotTop + plotH - profH - 1.5, {
      align: 'center',
    });

    doc.setFont('helvetica', sc.isCurrent ? 'bold' : 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(...(sc.isCurrent ? palette.wine : palette.ink));
    doc.text(sc.name, groupCenter, plotTop + plotH + 4.2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.4);
    doc.setTextColor(...palette.muted);
    doc.text(`${sc.margem}% ${copy.marginSuffix}`, groupCenter, plotTop + plotH + 7.8, {
      align: 'center',
    });
  });
  y += chartBoxH + 6;

  // Benchmarking & Executive Assessment
  doc.setFont('times', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...palette.ink);
  doc.text(copy.benchTitle, 14, y);
  y += 3.8;

  const bmW = 44;
  copy.benchItems.forEach((bm, idx) => {
    const bx = 14 + idx * 46;
    doc.setFillColor(...(bm.highlight ? palette.greenLight : palette.card));
    doc.roundedRect(bx, y, bmW, 14.5, 1.2, 1.2, 'F');
    const bmBorderColor: [number, number, number] = bm.highlight ? [175, 210, 180] : palette.border;
    doc.setDrawColor(...bmBorderColor);
    doc.setLineWidth(0.3);
    doc.roundedRect(bx, y, bmW, 14.5, 1.2, 1.2, 'S');

    doc.setFont('helvetica', bm.highlight ? 'bold' : 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...palette.muted);
    doc.text(bm.label, bx + 2.5, y + 4.4);

    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...(bm.highlight ? palette.green : palette.ink));
    doc.text(bm.highlight ? `${grossMargin.toFixed(0)}%` : bm.margin || '', bx + 2.5, y + 9.5);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(5.4);
    doc.setTextColor(...palette.muted);
    doc.text(bm.note, bx + 2.5, y + 12.8);
  });
  y += 18;

  const parecerStr = copy.parecerBody(
    formatBrlFull(salePrice),
    formatBrlFull(costPerCup),
    grossMargin.toFixed(1),
    formatBrlRounded(monthlyProfit),
    formatBrlRounded(annualProfit)
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  const parecerLines = doc.splitTextToSize(parecerStr, 174).slice(0, 4);
  const parecerH = Math.max(16, 8 + parecerLines.length * 3.4);
  doc.setFillColor(...palette.wineLight);
  doc.roundedRect(14, y, 182, parecerH, 1.5, 1.5, 'F');
  doc.setDrawColor(...palette.wine);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, 182, parecerH, 1.5, 1.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...palette.wine);
  doc.text(copy.parecerTitle, 18, y + 4.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...palette.ink);
  doc.text(parecerLines, 18, y + 9);

  // =========================================================================
  // PAGE 2 — 12-MONTH COMPOUND PROJECTION, SENSITIVITY TABLE & HOMOLOGATION
  // =========================================================================
  doc.addPage();
  paintBg();
  y = drawContMasthead(copy.p2Sub);

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...palette.ink);
  doc.text(copy.p2Title, 14, y);
  y += 4.3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...palette.muted);
  doc.text(copy.p2GrowthSub(growthRatePct), 14, y);
  y += 4.5;

  // 12M KPI Strip
  const m1Point = series12m[0];
  const m12Point = series12m[11];
  const expPct = m1Point.rev > 0 ? Math.round(((m12Point.rev - m1Point.rev) / m1Point.rev) * 100) : 0;
  const kpi12W = 173 / 4;
  [
    { t: copy.p2M1, v: formatBrlRounded(m1Point.rev), s: `${m1Point.cups} ${copy.cupsUnit}`, hi: false },
    { t: copy.p2M12, v: formatBrlRounded(m12Point.rev), s: `+${expPct}% vs M1`, hi: false },
    { t: copy.p2Total12Rev, v: formatBrlRounded(m12Point.accRev), s: '12M Total', hi: false },
    { t: copy.p2Total12Profit, v: formatBrlRounded(m12Point.accProfit), s: `${grossMargin.toFixed(1)}% ${copy.marginSuffix}`, hi: true },
  ].forEach((item, idx) => {
    const x = 14 + idx * (kpi12W + 3);
    doc.setFillColor(...(item.hi ? palette.green : palette.card));
    doc.roundedRect(x, y, kpi12W, 17, 1.4, 1.4, 'F');
    doc.setDrawColor(...(item.hi ? palette.green : palette.border));
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, kpi12W, 17, 1.4, 1.4, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    doc.setTextColor(...(item.hi ? ([222, 185, 118] as [number, number, number]) : palette.muted));
    doc.text(item.t.toUpperCase(), x + 2.5, y + 4.3);
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...(item.hi ? ([255, 255, 255] as [number, number, number]) : palette.ink));
    doc.text(item.v, x + 2.5, y + 10.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.7);
    doc.setTextColor(...(item.hi ? ([214, 232, 218] as [number, number, number]) : palette.muted));
    doc.text(item.s, x + 2.5, y + 14.2);
  });
  y += 21;

  // 12-Month Vector Trajectory Chart
  const trajH = 44;
  doc.setFillColor(...palette.card);
  doc.roundedRect(14, y, 182, trajH, 1.5, 1.5, 'F');
  doc.setDrawColor(...palette.border);
  doc.setLineWidth(0.28);
  doc.roundedRect(14, y, 182, trajH, 1.5, 1.5, 'S');

  const tPlotX = 30;
  const tPlotW = 160;
  const tPlotTop = y + 6;
  const tPlotH = 29;
  const max12mRev = Math.max(100, ...series12m.map((pt) => pt.rev * 1.15));

  for (let g = 0; g <= 3; g += 1) {
    const gy = tPlotTop + (tPlotH * g) / 3;
    doc.setDrawColor(238, 233, 224);
    doc.setLineWidth(0.18);
    doc.line(tPlotX, gy, tPlotX + tPlotW, gy);
    const val = Math.round(max12mRev * (1 - g / 3));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.2);
    doc.setTextColor(...palette.muted);
    doc.text(formatBrlRounded(val), tPlotX - 2, gy + 1.3, { align: 'right' });
  }

  const mSlot = tPlotW / 12;
  series12m.forEach((pt, idx) => {
    const cx = tPlotX + idx * mSlot + mSlot / 2;
    const barW = Math.min(7.5, mSlot * 0.56);
    const revH = Math.max(1, (pt.rev / max12mRev) * tPlotH);
    const costH = Math.max(0.6, (pt.cost / max12mRev) * tPlotH);
    const profH = Math.max(0.6, revH - costH);

    doc.setFillColor(...palette.greenBright);
    doc.rect(cx - barW / 2, tPlotTop + tPlotH - revH, barW, profH, 'F');
    doc.setFillColor(...palette.amber);
    doc.rect(cx - barW / 2, tPlotTop + tPlotH - costH, barW, costH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.2);
    doc.setTextColor(...palette.muted);
    doc.text(pt.shortLabel, cx, tPlotTop + tPlotH + 4, { align: 'center' });
  });
  y += trajH + 4.5;

  // 12-Month Compact Schedule Table
  const cols12 = [34, 24, 31, 29, 31, 33];
  doc.setFillColor(...palette.wineDark);
  doc.rect(14, y, 182, 5.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(255, 255, 255);
  let cx12 = 16.5;
  [copy.p2ColMonth, copy.p2ColCups, copy.p2ColRev, copy.p2ColCost, copy.p2ColProfit, copy.p2ColCumProfit].forEach(
    (hdr, i) => {
      doc.text(hdr, cx12, y + 4);
      cx12 += cols12[i];
    }
  );
  y += 5.8;

  series12m.forEach((pt, idx) => {
    const rowH = 4.6;
    doc.setFillColor(...(idx % 2 === 0 ? palette.card : palette.bg));
    doc.rect(14, y, 182, rowH, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.16);
    doc.line(14, y + rowH, 196, y + rowH);

    let x = 16.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...palette.ink);
    doc.text(pt.label, x, y + 3.2);
    x += cols12[0];

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...palette.muted);
    doc.text(pt.cups.toLocaleString('pt-BR'), x, y + 3.2);
    x += cols12[1];

    doc.setTextColor(...palette.ink);
    doc.text(formatBrlRounded(pt.rev), x, y + 3.2);
    x += cols12[2];

    doc.setTextColor(...palette.muted);
    doc.text(formatBrlRounded(pt.cost), x, y + 3.2);
    x += cols12[3];

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.greenBright);
    doc.text(`+${formatBrlRounded(pt.profit)}`, x, y + 3.2);
    x += cols12[4];

    doc.setTextColor(...palette.wine);
    doc.text(formatBrlRounded(pt.accProfit), x, y + 3.2);
    y += rowH;
  });
  y += 5.5;

  // Sensitivity Table
  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.ink);
  doc.text(copy.p2SensitivityTitle, 14, y);
  y += 3.2;

  const senCols = [38, 28, 28, 28, 36, 24];
  doc.setFillColor(...palette.green);
  doc.rect(14, y, 182, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(255, 255, 255);
  let sx = 16.5;
  [copy.p2SenSeg, copy.p2SenPrice, copy.p2SenUnit, copy.p2SenCostMo, copy.p2SenProfitMo, copy.p2SenMargin].forEach(
    (h, i) => {
      doc.text(h, sx, y + 3.8);
      sx += senCols[i];
    }
  );
  y += 5.5;

  scenarios.slice(0, 5).forEach((sc, idx) => {
    const rowH = 5;
    doc.setFillColor(...(sc.isCurrent ? palette.wineLight : idx % 2 === 0 ? palette.card : palette.bg));
    doc.rect(14, y, 182, rowH, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.16);
    doc.line(14, y + rowH, 196, y + rowH);

    let rx = 16.5;
    doc.setFont('helvetica', sc.isCurrent ? 'bold' : 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...(sc.isCurrent ? palette.wine : palette.ink));
    doc.text(sanitizePdfText(sc.tag), rx, y + 3.5);
    rx += senCols[0];
    doc.text(sc.name, rx, y + 3.5);
    rx += senCols[1];
    doc.setTextColor(...palette.greenBright);
    doc.text(`+${formatBrlFull(Math.max(0, sc.price - costPerCup))}`, rx, y + 3.5);
    rx += senCols[2];
    doc.setTextColor(...palette.muted);
    doc.text(formatBrlRounded(sc.custoInsumo), rx, y + 3.5);
    rx += senCols[3];
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.green);
    doc.text(`+${formatBrlRounded(sc.lucroLiquido)}`, rx, y + 3.5);
    rx += senCols[4];
    doc.setTextColor(...(sc.isCurrent ? palette.wine : palette.ink));
    doc.text(`${sc.margem}%`, rx, y + 3.5);
    y += rowH;
  });
  y += 6;

  // B2B Partnership Differentials & Approval Block
  doc.setFont('times', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...palette.ink);
  doc.text(copy.p2DiffTitle, 14, y);
  y += 3.5;

  copy.p2Diffs.forEach((d, idx) => {
    const dx = 14 + (idx % 2) * 93;
    const dy = y + Math.floor(idx / 2) * 10.5;
    doc.setFillColor(...palette.card);
    doc.roundedRect(dx, dy, 89, 9.2, 1, 1, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.2);
    doc.roundedRect(dx, dy, 89, 9.2, 1, 1, 'S');
    drawCheckDot(doc, dx + 4, dy + 3.2, 1.3, palette.greenBright);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...palette.wine);
    doc.text(d.title, dx + 7, dy + 3.7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.7);
    doc.setTextColor(...palette.muted);
    doc.text(doc.splitTextToSize(d.desc, 81)[0] || d.desc, dx + 2.5, dy + 7.2);
  });
  y += 23;

  doc.setFillColor(...palette.wineLight);
  doc.roundedRect(14, y, 182, 24, 1.8, 1.8, 'F');
  doc.setDrawColor(...palette.border);
  doc.setLineWidth(0.28);
  doc.roundedRect(14, y, 182, 24, 1.8, 1.8, 'S');
  doc.setFont('times', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...palette.wine);
  doc.text(copy.p2ApprovalTitle, 18, y + 4.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.3);
  doc.setTextColor(...palette.ink);
  doc.text(doc.splitTextToSize(copy.p2ApprovalBody(venueName.toUpperCase()), 174).slice(0, 2), 18, y + 8.8);
  const sigY = y + 18.2;
  doc.setDrawColor(...palette.ink);
  doc.setLineWidth(0.28);
  doc.line(20, sigY, 100, sigY);
  doc.line(110, sigY, 190, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.9);
  doc.text(doc.splitTextToSize(`${venueName.toUpperCase()} — ${copy.p2SigVenue}`, 78)[0], 20, sigY + 3.3);
  doc.text(copy.p2SigTalcha, 110, sigY + 3.3);

  // =========================================================================
  // PAGE 3+ — COMPLETE SIMULATED TEA MENU (CARTA DE CHÁS SIMULADA)
  // =========================================================================
  doc.addPage();
  paintBg();
  y = drawContMasthead(copy.p3Sub);

  const menuTitle = sanitizePdfText(opts.menuTitle, copy.p3DefaultMenuTitle);
  const menuSub = sanitizePdfText(opts.menuSubtitle, copy.p3DefaultMenuSub);
  const showMenuPrices = opts.showPrices !== false;

  doc.setFont('times', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(...palette.ink);
  const mTitleLines = doc.splitTextToSize(menuTitle, 182).slice(0, 2);
  doc.text(mTitleLines, 14, y);
  y += mTitleLines.length * 5.8 + 0.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...palette.muted);
  const mSubLines = doc.splitTextToSize(`${venueName}  ·  ${menuSub}`, 182).slice(0, 2);
  doc.text(mSubLines, 14, y);
  y += mSubLines.length * 4 + 2.5;

  if (opts.sommelierIntro) {
    doc.setFont('times', 'italic');
    doc.setFontSize(8);
    const introLines = doc.splitTextToSize(sanitizePdfText(opts.sommelierIntro), 170).slice(0, 3);
    const introH = Math.max(12.5, 7 + introLines.length * 3.7);
    doc.setFillColor(...palette.soft);
    doc.roundedRect(14, y, 182, introH, 1.5, 1.5, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.28);
    doc.roundedRect(14, y, 182, introH, 1.5, 1.5, 'S');
    doc.setFillColor(...palette.gold);
    doc.rect(14, y, 1.6, introH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(...palette.goldDeep);
    doc.text(copy.p3ConceptLabel, 19.5, y + 4.4);
    doc.setFont('times', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(...palette.charcoal);
    doc.text(introLines, 19.5, y + 8.6);
    y += introH + 4.5;
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...palette.wine);
  doc.text(copy.p3BlendsHeading, 14, y);
  const hW = doc.getTextWidth(copy.p3BlendsHeading);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...palette.muted);
  doc.text(
    `(${teas.length} ${copy.p3BlendsCount}  ·  ${showMenuPrices ? copy.p3PricesShown : copy.p3PricesHidden}  ·  ${serviceFormat})`,
    14 + hW + 3,
    y
  );
  y += 2.8;
  doc.setDrawColor(...palette.wine);
  doc.setLineWidth(0.35);
  doc.line(14, y, 196, y);
  y += 4.5;

  if (teas.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(...palette.muted);
    doc.text(copy.p3EmptyFallback, 14, y + 6);
  } else {
    // Group by botanical family when multiple distinct families exist
    const familyOrder = ['preto', 'verde', 'branco', 'infusao', 'hibisco'];
    const groupMap = new Map<string, { title: string; items: NormalizedTea[] }>();
    teas.forEach((tea) => {
      const grp = getFamilyGroupKey(tea.category, lang);
      if (!groupMap.has(grp.key)) {
        groupMap.set(grp.key, { title: grp.title, items: [] });
      }
      groupMap.get(grp.key)!.items.push(tea);
    });

    const orderedGroups = Array.from(groupMap.entries()).sort(
      (a, b) => familyOrder.indexOf(a[0]) - familyOrder.indexOf(b[0])
    );

    let globalIdx = 0;
    const ensurePageSpace = (neededH: number) => {
      if (y + neededH > 276) {
        doc.addPage();
        paintBg();
        y = drawContMasthead(copy.p3ContSub);
      }
    };

    orderedGroups.forEach(([, group]) => {
      if (orderedGroups.length > 1) {
        ensurePageSpace(36);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...palette.goldDeep);
        doc.text(group.title.toUpperCase(), 14, y + 2);
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.22);
        doc.line(14, y + 3.6, 196, y + 3.6);
        y += 6.5;
      }

      group.items.forEach((tea) => {
        globalIdx += 1;
        const catCol = getCategoryAccent(tea.category);
        const catLabel = tea.category.toUpperCase();
        const roleMeta = `${tea.roleInMenu ? `${tea.roleInMenu}  ·  ` : ''}${tea.caffeine}${
          tea.keyIngredient ? `  ·  ${tea.keyIngredient}` : ''
        }`;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.9);
        const roleLines = doc.splitTextToSize(roleMeta, 108).slice(0, 2);

        const descParts: string[] = [];
        if (tea.headline) descParts.push(tea.headline);
        if (tea.ingredients.length > 0) descParts.push(`${copy.p3IngredientsLabel} ${tea.ingredients.slice(0, 4).join(', ')}`);
        if (tea.foodPairings.length > 0) descParts.push(`${copy.p3PairingsLabel} ${tea.foodPairings.slice(0, 3).join(', ')}`);

        doc.setFont('times', 'italic');
        doc.setFontSize(7.7);
        const descLines = doc.splitTextToSize(descParts.join('  ·  '), 108).slice(0, 3);

        const boxX = 141;
        const boxW = 52.5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        const tipLines = doc.splitTextToSize(tea.serviceTip, boxW - 5).slice(0, tea.customTip ? 1 : 2);
        doc.setFontSize(6.1);
        const customTipLines = tea.customTip
          ? doc.splitTextToSize(tea.customTip, boxW - 5).slice(0, 3)
          : [];

        const leftH = 11.5 + roleLines.length * 3.4 + descLines.length * 3.5 + 2.5;
        const rightH = 17.5 + tipLines.length * 3 + (customTipLines.length > 0 ? 5.8 + customTipLines.length * 3 : 0);
        const cardH = Math.max(26, leftH, rightH);

        ensurePageSpace(cardH + 3.5);

        doc.setFillColor(...palette.card);
        doc.roundedRect(14, y, 182, cardH, 1.5, 1.5, 'F');
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.28);
        doc.roundedRect(14, y, 182, cardH, 1.5, 1.5, 'S');
        doc.setFillColor(...catCol);
        doc.rect(14, y + 1.4, 1.6, cardH - 2.8, 'F');

        doc.setFillColor(...palette.wine);
        doc.circle(20.5, y + 6.2, 3, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(255, 255, 255);
        doc.text(globalIdx < 10 ? `0${globalIdx}` : `${globalIdx}`, 20.5, y + 7.2, { align: 'center' });

        doc.setFont('times', 'bold');
        doc.setFontSize(10.8);
        doc.setTextColor(...palette.ink);
        const fittedName = doc.splitTextToSize(tea.name, 76)[0] || tea.name;
        doc.text(fittedName, 26.5, y + 6.3);
        const nameW = doc.getTextWidth(fittedName);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.5);
        const pillW = Math.min(34, doc.getTextWidth(catLabel) + 4.5);
        const pillX = Math.min(26.5 + nameW + 3, 138 - pillW);
        doc.setFillColor(...palette.soft);
        doc.roundedRect(pillX, y + 2.8, pillW, 4.3, 1, 1, 'F');
        doc.setDrawColor(...catCol);
        doc.setLineWidth(0.22);
        doc.roundedRect(pillX, y + 2.8, pillW, 4.3, 1, 1, 'S');
        doc.setTextColor(...catCol);
        doc.text(doc.splitTextToSize(catLabel, pillW - 2)[0] || catLabel, pillX + pillW / 2, y + 5.7, {
          align: 'center',
        });

        let cy = y + 11.2;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.9);
        doc.setTextColor(...catCol);
        doc.text(roleLines, 26.5, cy);
        cy += roleLines.length * 3.4 + 0.6;

        doc.setFont('times', 'italic');
        doc.setFontSize(7.7);
        doc.setTextColor(...palette.charcoal);
        doc.text(descLines, 26.5, cy);

        // Right-side extraction, unit cost/margin & pro tip box
        const boxY = y + 2.2;
        const boxH = cardH - 4.4;
        doc.setFillColor(...palette.soft);
        doc.roundedRect(boxX, boxY, boxW, boxH, 1.2, 1.2, 'F');
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.22);
        doc.roundedRect(boxX, boxY, boxW, boxH, 1.2, 1.2, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(...palette.wine);
        doc.text(copy.p3ExtractionLabel, boxX + 2.4, boxY + 3.9);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.9);
        doc.setTextColor(...palette.ink);
        doc.text(`${tea.tempC}  ·  ${tea.infusionTime}`, boxX + 2.4, boxY + 7.7);

        const unitM = tea.menuPrice > 0 ? ((tea.menuPrice - costPerCup) / tea.menuPrice) * 100 : grossMargin;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.9);
        doc.setTextColor(...palette.greenBright);
        const financeBadge = showMenuPrices
          ? `${copy.p3PriceShort}: ${formatBrlFull(tea.menuPrice)} · ${unitM.toFixed(0)}%`
          : `${copy.p3CostShort}: ${formatBrlFull(costPerCup)} · ${unitM.toFixed(0)}%`;
        doc.text(financeBadge, boxX + 2.4, boxY + 11.4);

        let bCurY = boxY + 14.8;
        if (tipLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(5.9);
          doc.setTextColor(...palette.muted);
          doc.text(tipLines, boxX + 2.4, bCurY);
          bCurY += tipLines.length * 2.9 + 0.6;
        }

        if (customTipLines.length > 0) {
          doc.setDrawColor(...palette.gold);
          doc.setLineWidth(0.22);
          doc.line(boxX + 2.4, bCurY, boxX + boxW - 2.4, bCurY);
          bCurY += 2.9;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(5.5);
          doc.setTextColor(...palette.goldDeep);
          doc.text(copy.p3ProTipLabel, boxX + 2.4, bCurY);
          bCurY += 2.9;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6);
          doc.setTextColor(...palette.ink);
          doc.text(customTipLines, boxX + 2.4, bCurY);
        }

        y += cardH + 3.2;
      });
    });
  }

  // Apply Footers & Watermark across all pages
  const totalPages =
    typeof (doc as any).getNumberOfPages === 'function'
      ? (doc as any).getNumberOfPages()
      : (doc.internal as any).getNumberOfPages();
  const phoneStr = opts.commercialPhone || '(11) 92596-3961';
  const emailStr = opts.commercialEmail || 'comercial4@talcha.com.br';
  const footerLine = `${copy.footerText} · ${emailStr} · ${phoneStr}`;

  for (let pg = 1; pg <= totalPages; pg += 1) {
    doc.setPage(pg);
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.28);
    doc.line(14, 284, 196, 284);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(...palette.muted);
    doc.text(footerLine, 14, 289);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.wine);
    doc.text(`${copy.pageLabel} ${pg} ${copy.ofLabel} ${totalPages}`, 196, 289, { align: 'right' });

    drawWatermark(doc, opts.watermarkText, opts.watermarkOpacity);
  }

  const safeSlug = venueName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const filename = `${copy.filePrefix}_${safeSlug || 'Talcha'}.pdf`;
  doc.save(filename);

  return { filename, pageCount: totalPages };
}
