/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import * as XLSX from 'xlsx';

export type SpreadsheetFormat = 'csv' | 'xlsx';

export interface CuradoriaSpreadsheetRow {
  id: string;
  name: string;
  line: string;
  category: string;
  originCountry: string;
  leafType: string;
  exactOrigin?: string;
  harvestAltitude?: string;
  sensoryProfile: string;
  caffeine: string;
  intensity: string;
  keyIngredient: string;
  ingredients: string;
  benefits: string;
  tempC: string;
  infusionTime: string;
  servingNote: string;
  pairings: string;
  serviceFormats: string;
  certifications: string;
  selectedInCarta: string;
  proTip: string;
}

export interface ExportCuradoriaSpreadsheetOptions {
  rows: CuradoriaSpreadsheetRow[];
  format: SpreadsheetFormat;
  language?: string;
  filterSlug?: string;
  filterLabel?: string;
}

export interface CotacaoExportLineMetric {
  unitPrice: number | null;
  listUnitPrice: number | null;
  unitSavings: number;
  discountPct: number;
  tagLabel: string;
}

export interface CotacaoExportCartItem {
  key: string;
  line: 'granel' | 'saches' | 'bags30g' | 'b2b_portfolio';
  skuId: string;
  name: string;
  family: string;
  variantLabel: string;
  qty: number;
  metrics?: CotacaoExportLineMetric | null;
}

export interface CotacaoExportLineSummary {
  id: string;
  label: string;
  units: number;
  subtotal: number;
  savings: number;
  unitText: string;
}

export interface CotacaoExportOptions {
  format: SpreadsheetFormat;
  client: {
    name: string;
    company: string;
    city: string;
    notes: string;
  };
  items: CotacaoExportCartItem[];
  pricedItemsSubtotal: number;
  referenceTotal: number;
  totalSavings: number;
  effectiveDiscountPct: number;
  totalUnits: number;
  bagsResaleProfit: number;
  consultaItemsCount: number;
  byLine: CotacaoExportLineSummary[];
  nextTierHint?: {
    title: string;
    missingUnits: number;
    extraSavingsLabel: string;
  } | null;
  activeLine: 'granel' | 'saches' | 'bags30g' | 'b2b_portfolio';
  granelSkus: Array<{
    id: string;
    name: string;
    family: string;
    price100g: number;
    price500g: number;
    price1kg: number;
  }>;
  sachesSkus: Array<{
    id: string;
    name: string;
    family: string;
    priceAte200: number;
    priceAcima200: number;
    priceMiniPouch: number;
    editionNote?: string;
  }>;
  bags30gSkus: Array<{
    id: string;
    name: string;
    family: string;
    caffeine: string;
  }>;
  portfolioSkus: Array<{
    id: string;
    name: string;
    family: string;
    subtitle: string;
    unitLabel: string;
    variants?: string[];
  }>;
  bagTierUnitPrice: number;
  sacheBulkTierApplied: boolean;
}

function sanitizeFormulaCell(value: unknown): string {
  const raw = String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (/^[=+\-@\t]/.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

function escapeCsvCell(value: unknown): string {
  const safe = sanitizeFormulaCell(value);
  return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toSlug(value: string, maxLen = 30): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function computeColWidths(aoa: unknown[][], minWidth = 10, maxWidth = 48): XLSX.ColInfo[] {
  const widths: number[] = [];
  for (const row of aoa) {
    if (!Array.isArray(row)) continue;
    row.forEach((cell, idx) => {
      const len = String(cell ?? '').length;
      if (!widths[idx] || len > widths[idx]) {
        widths[idx] = len;
      }
    });
  }
  return widths.map((w) => ({
    wch: Math.max(minWidth, Math.min(maxWidth, w + 3)),
  }));
}

function buildCsvAndDownload(aoa: unknown[][], fileName: string): void {
  const lines = aoa.map((cols) => cols.map(escapeCsvCell).join(','));
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, fileName);
}

function writeWorkbookAndDownload(wb: XLSX.WorkBook, fileName: string): void {
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, fileName);
}

export function exportCuradoriaSpreadsheet(
  options: ExportCuradoriaSpreadsheetOptions
): { fileName: string; count: number } {
  const rows = Array.isArray(options.rows) ? options.rows : [];
  if (rows.length === 0) {
    return { fileName: '', count: 0 };
  }

  const lang = options.language === 'en' ? 'en' : options.language === 'es' ? 'es' : 'pt';
  const tr = (pt: string, en: string, es: string) =>
    lang === 'en' ? en : lang === 'es' ? es : pt;

  const dateIso = new Date().toISOString().slice(0, 10);
  const dateStamp = dateIso.replace(/-/g, '');
  const filterSlug = toSlug(options.filterSlug || '', 28);
  const ext = options.format === 'xlsx' ? 'xlsx' : 'csv';
  const fileName = filterSlug
    ? `talcha_selecao_blends_${filterSlug}_${dateStamp}.${ext}`
    : `talcha_selecao_blends_${dateStamp}.${ext}`;

  const headers = [
    'ID',
    tr('Nome do Blend', 'Blend Name', 'Nombre del Blend'),
    tr('Linha', 'Line', 'Línea'),
    tr('Categoria', 'Category', 'Categoría'),
    tr('País de Origem', 'Origin Country', 'País de Origen'),
    tr('Tipo de Folha', 'Leaf Type', 'Tipo de Hoja'),
    tr('Origem Exata / Terroir', 'Exact Origin / Terroir', 'Origen Exacto / Terroir'),
    tr('Altitude de Colheita', 'Harvest Altitude', 'Altitud de Cosecha'),
    tr('Perfil Sensorial', 'Sensory Profile', 'Perfil Sensorial'),
    tr('Cafeína', 'Caffeine', 'Cafeína'),
    tr('Intensidade', 'Intensity', 'Intensidad'),
    tr('Ingrediente-Chave', 'Key Ingredient', 'Ingrediente Clave'),
    tr('Ingredientes', 'Ingredients', 'Ingredientes'),
    tr('Benefícios', 'Benefits', 'Beneficios'),
    tr('Temperatura (°C)', 'Temperature (°C)', 'Temperatura (°C)'),
    tr('Tempo de Infusão', 'Infusion Time', 'Tiempo de Infusión'),
    tr('Nota de Serviço', 'Serving Note', 'Nota de Servicio'),
    tr('Harmonizações', 'Food Pairings', 'Maridajes'),
    tr('Formatos de Serviço', 'Service Formats', 'Formatos de Servicio'),
    tr('Certificações ESG', 'ESG Certifications', 'Certificaciones ESG'),
    tr('Selecionado na Carta', 'Selected in Menu', 'Seleccionado en Carta'),
    tr('Dica Pro (Curadoria)', 'Pro Tip (Curator)', 'Tip Pro (Curaduría)'),
  ];

  const dataRows = rows.map((r) => [
    r.id || '',
    r.name || '',
    r.line || '',
    r.category || '',
    r.originCountry || '',
    r.leafType || '',
    r.exactOrigin || '',
    r.harvestAltitude || '',
    r.sensoryProfile || '',
    r.caffeine || '',
    r.intensity || '',
    r.keyIngredient || '',
    r.ingredients || '',
    r.benefits || '',
    r.tempC || '',
    r.infusionTime || '',
    r.servingNote || '',
    r.pairings || '',
    r.serviceFormats || '',
    r.certifications || '',
    r.selectedInCarta || '',
    r.proTip || '',
  ]);

  if (options.format === 'csv') {
    buildCsvAndDownload([headers, ...dataRows], fileName);
    return { fileName, count: rows.length };
  }

  const metaAoa: unknown[][] = [
    [
      tr(
        'Talchá B2B — Planilha de Curadoria de Blends Especiais',
        'Talchá B2B — Specialty Tea Curation Spreadsheet',
        'Talchá B2B — Planilla de Curaduría de Blends Especiales'
      ),
    ],
    [
      tr('Data de Exportação', 'Export Date', 'Fecha de Exportación'),
      new Date().toLocaleString(lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR'),
      tr('Total de Blends', 'Total Blends', 'Total de Blends'),
      rows.length,
      tr('Filtro Aplicado', 'Active Filter', 'Filtro Activo'),
      options.filterLabel || tr('Catálogo Completo', 'Full Catalog', 'Catálogo Completo'),
    ],
    [],
    headers,
    ...dataRows,
  ];

  const wsMain = XLSX.utils.aoa_to_sheet(metaAoa);
  wsMain['!cols'] = computeColWidths([headers, ...dataRows], 12, 46);
  wsMain['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 3, c: 0 },
      e: { r: 3 + dataRows.length, c: headers.length - 1 },
    }),
  };

  // Summary worksheet grouped by Category, Origin Country, and Caffeine level
  const countBy = (getter: (r: CuradoriaSpreadsheetRow) => string) => {
    const map = new Map<string, number>();
    for (const row of rows) {
      const key = getter(row) || tr('Não informado', 'Unspecified', 'No especificado');
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  };

  const catBreakdown = countBy((r) => r.category);
  const originBreakdown = countBy((r) => r.originCountry);
  const caffeineBreakdown = countBy((r) => r.caffeine);

  const summaryAoa: unknown[][] = [
    [
      tr(
        'Resumo Executivo da Curadoria B2B',
        'B2B Curation Executive Summary',
        'Resumen Ejecutivo de Curaduría B2B'
      ),
    ],
    [tr('Total de Blends na Seleção', 'Total Selected Blends', 'Total de Blends'), rows.length],
    [],
    [tr('Distribuição por Categoria', 'Breakdown by Category', 'Distribución por Categoría'), tr('Quantidade', 'Count', 'Cantidad')],
    ...catBreakdown.map(([k, v]) => [k, v]),
    [],
    [tr('Distribuição por País de Origem', 'Breakdown by Origin Country', 'Distribución por Origen'), tr('Quantidade', 'Count', 'Cantidad')],
    ...originBreakdown.map(([k, v]) => [k, v]),
    [],
    [tr('Distribuição por Teor de Cafeína', 'Breakdown by Caffeine Level', 'Distribución por Cafeína'), tr('Quantidade', 'Count', 'Cantidad')],
    ...caffeineBreakdown.map(([k, v]) => [k, v]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 16 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    wsMain,
    tr('Curadoria de Blends', 'Blend Curation', 'Curaduría de Blends')
  );
  XLSX.utils.book_append_sheet(
    wb,
    wsSummary,
    tr('Resumo Analítico', 'Summary', 'Resumen Analítico')
  );

  writeWorkbookAndDownload(wb, fileName);
  return { fileName, count: rows.length };
}

const LINE_LABEL_MAP: Record<CotacaoExportOptions['activeLine'], string> = {
  granel: 'Chás a Granel',
  saches: 'Sachês B2B',
  bags30g: 'Bags 30g Revenda',
  b2b_portfolio: 'Equipamentos & Linhas B2B',
};

export function exportCotacaoB2BSpreadsheet(
  options: CotacaoExportOptions
): { fileName: string; count: number } {
  const dateIso = new Date().toISOString().slice(0, 10);
  const dateStamp = dateIso.replace(/-/g, '');
  const companySlug = toSlug(options.client.company || options.client.name || '', 24);
  const ext = options.format === 'xlsx' ? 'xlsx' : 'csv';
  const items = Array.isArray(options.items) ? options.items : [];
  const hasQuoteItems = items.length > 0;

  const fileName = hasQuoteItems
    ? companySlug
      ? `talcha_cotacao_b2b_${companySlug}_${dateStamp}.${ext}`
      : `talcha_cotacao_b2b_${dateStamp}.${ext}`
    : `talcha_tabela_precos_b2b_${options.activeLine}_${dateStamp}.${ext}`;

  const quoteHeaders = [
    'Linha B2B',
    'SKU',
    'Produto / Blend',
    'Família',
    'Apresentação / Variante',
    'Qtd',
    'Preço Ref. Unit. (R$)',
    'Preço B2B Unit. (R$)',
    'Desconto (%)',
    'Economia Linha (R$)',
    'Subtotal Linha (R$)',
    'Condição / Faixa Aplicada',
  ];

  const quoteDataRows: unknown[][] = hasQuoteItems
    ? items.map((it) => {
        const metrics = it.metrics;
        const unitPrice = metrics?.unitPrice ?? null;
        const listUnitPrice = metrics?.listUnitPrice ?? null;
        const unitSav = metrics?.unitSavings ?? 0;
        const lineSavings = unitSav > 0 ? Number((unitSav * it.qty).toFixed(2)) : 0;
        const lineTotal = unitPrice !== null ? Number((unitPrice * it.qty).toFixed(2)) : 'Sob consulta';
        return [
          LINE_LABEL_MAP[it.line] || it.line,
          it.skuId,
          it.name,
          it.family,
          it.variantLabel,
          it.qty,
          listUnitPrice !== null ? Number(listUnitPrice.toFixed(2)) : 'Sob consulta',
          unitPrice !== null ? Number(unitPrice.toFixed(2)) : 'Sob consulta',
          metrics ? `${metrics.discountPct}%` : 'Sob consulta',
          lineSavings,
          lineTotal,
          metrics?.tagLabel || 'Orçamento comercial sob consulta',
        ];
      })
    : [];

  // Reference sheets data (also used as primary sheet in CSV when cart is empty)
  const granelHeaders = [
    'SKU',
    'Blend',
    'Família',
    '100g B2B (30% Off) R$',
    '500g Food Service (35% Off) R$',
    '1kg Food Service (45% Off) R$',
  ];
  const granelRows = options.granelSkus.map((s) => [
    s.id,
    s.name,
    s.family,
    Number(s.price100g.toFixed(2)),
    Number(s.price500g.toFixed(2)),
    Number(s.price1kg.toFixed(2)),
  ]);

  const sacheHeaders = [
    'SKU',
    'Blend',
    'Família',
    'Até 200 un. (R$/un.)',
    'Acima de 200 un. (R$/un.)',
    'Mini Pouch (R$/un.)',
    'Observação',
  ];
  const sacheRows = options.sachesSkus.map((s) => [
    s.id,
    s.name,
    s.family,
    Number(s.priceAte200.toFixed(2)),
    Number(s.priceAcima200.toFixed(2)),
    Number(s.priceMiniPouch.toFixed(2)),
    s.editionNote || '',
  ]);

  const bagsHeaders = [
    'SKU',
    'Blend (Box / Bag 30g)',
    'Família',
    'Cafeína',
    '1–23 un. (R$)',
    '24–47 un. (R$)',
    '48+ un. (R$)',
    'Revenda Sugerida (R$)',
  ];
  const bagsRows = options.bags30gSkus.map((s) => [
    s.id,
    s.name,
    s.family,
    s.caffeine,
    26.0,
    24.0,
    22.0,
    43.0,
  ]);

  const portfolioHeaders = ['SKU', 'Item / Linha B2B', 'Categoria', 'Especificação', 'Unidade', 'Variantes'];
  const portfolioRows = options.portfolioSkus.map((s) => [
    s.id,
    s.name,
    s.family,
    s.subtitle,
    s.unitLabel,
    Array.isArray(s.variants) ? s.variants.join(' / ') : 'Padrão',
  ]);

  if (options.format === 'csv') {
    if (hasQuoteItems) {
      const csvRows: unknown[][] = [
        ['SOLICITAÇÃO DE COTAÇÃO B2B — TALCHÁ'],
        ['Data', dateIso],
        ['Empresa / Estabelecimento', options.client.company || 'Não informado'],
        ['Responsável', options.client.name || 'Não informado'],
        ['Cidade / UF', options.client.city || 'Não informado'],
        ['Observações', options.client.notes || '-'],
        [],
        quoteHeaders,
        ...quoteDataRows,
        [],
        ['Valor de Referência Total (R$)', Number(options.referenceTotal.toFixed(2))],
        ['Economia Total no Atacado (R$)', Number(options.totalSavings.toFixed(2))],
        ['Desconto Médio Efetivo (%)', Number(options.effectiveDiscountPct.toFixed(1))],
        ['Subtotal B2B Estimado (R$)', Number(options.pricedItemsSubtotal.toFixed(2))],
      ];
      if (options.bagsResaleProfit > 0) {
        csvRows.push(['Lucro Bruto Estimado Revenda Bags 30g (R$)', Number(options.bagsResaleProfit.toFixed(2))]);
      }
      if (options.consultaItemsCount > 0) {
        csvRows.push(['Itens sob consulta no orçamento', options.consultaItemsCount]);
      }
      buildCsvAndDownload(csvRows, fileName);
      return { fileName, count: items.length };
    }

    if (options.activeLine === 'saches') {
      buildCsvAndDownload([sacheHeaders, ...sacheRows], fileName);
      return { fileName, count: sacheRows.length };
    }
    if (options.activeLine === 'bags30g') {
      buildCsvAndDownload([bagsHeaders, ...bagsRows], fileName);
      return { fileName, count: bagsRows.length };
    }
    if (options.activeLine === 'b2b_portfolio') {
      buildCsvAndDownload([portfolioHeaders, ...portfolioRows], fileName);
      return { fileName, count: portfolioRows.length };
    }
    buildCsvAndDownload([granelHeaders, ...granelRows], fileName);
    return { fileName, count: granelRows.length };
  }

  // XLSX multi-sheet workbook
  const wb = XLSX.utils.book_new();

  if (hasQuoteItems) {
    const quoteSheetAoa: unknown[][] = [
      ['TALCHÁ B2B — PLANILHA DE COTAÇÃO COMERCIAL'],
      [
        'Data de Emissão',
        new Date().toLocaleString('pt-BR'),
        'Canal Comercial',
        'WhatsApp (11) 92596-3961 · comercial@talcha.com.br',
      ],
      [
        'Empresa / Estabelecimento',
        options.client.company || 'Não informado',
        'Responsável',
        options.client.name || 'Não informado',
      ],
      [
        'Cidade / UF',
        options.client.city || 'Não informado',
        'Observações',
        options.client.notes || '-',
      ],
      [],
      quoteHeaders,
      ...quoteDataRows,
      [],
      [
        'RESUMO FINANCEIRO',
        '',
        '',
        '',
        '',
        options.totalUnits,
        Number(options.referenceTotal.toFixed(2)),
        '',
        `${options.effectiveDiscountPct.toFixed(1)}%`,
        Number(options.totalSavings.toFixed(2)),
        Number(options.pricedItemsSubtotal.toFixed(2)),
        options.consultaItemsCount > 0
          ? `+ ${options.consultaItemsCount} item(ns) sob consulta`
          : 'Itens tabelados fechados',
      ],
    ];

    const wsQuote = XLSX.utils.aoa_to_sheet(quoteSheetAoa);
    wsQuote['!cols'] = computeColWidths([quoteHeaders, ...quoteDataRows], 12, 38);
    wsQuote['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: 5, c: 0 },
        e: { r: 5 + quoteDataRows.length, c: quoteHeaders.length - 1 },
      }),
    };
    XLSX.utils.book_append_sheet(wb, wsQuote, 'Cotação B2B');

    const lineSummaryHeaders = [
      'Linha B2B',
      'Quantidade',
      'Unidade',
      'Economia Atacado (R$)',
      'Subtotal Estimado (R$)',
    ];
    const lineSummaryRows = options.byLine.map((row) => [
      row.label,
      row.units,
      row.unitText,
      Number(row.savings.toFixed(2)),
      row.id === 'b2b_portfolio' ? 'Sob consulta' : Number(row.subtotal.toFixed(2)),
    ]);
    const summaryAoa: unknown[][] = [
      ['Resumo por Linha de Produto B2B'],
      [],
      lineSummaryHeaders,
      ...lineSummaryRows,
      [],
      ['Subtotal Estimado (Itens Tabelados) R$', Number(options.pricedItemsSubtotal.toFixed(2))],
      ['Valor de Referência sem Desconto R$', Number(options.referenceTotal.toFixed(2))],
      ['Economia Total no Atacado R$', Number(options.totalSavings.toFixed(2))],
      ['Desconto Efetivo (%)', Number(options.effectiveDiscountPct.toFixed(1))],
      ...(options.bagsResaleProfit > 0
        ? [['Lucro Bruto Estimado Revenda Bags 30g (a R$ 43/un.) R$', Number(options.bagsResaleProfit.toFixed(2))]]
        : []),
      ...(options.nextTierHint
        ? [
            [
              'Oportunidade Próxima Faixa',
              `${options.nextTierHint.title}: faltam ${options.nextTierHint.missingUnits} un. (${options.nextTierHint.extraSavingsLabel})`,
            ],
          ]
        : []),
      ['Faixa Bags 30g Atual (R$/un.)', Number(options.bagTierUnitPrice.toFixed(2))],
      ['Faixa Sachês >200 un. Ativa', options.sacheBulkTierApplied ? 'Sim' : 'Não'],
    ];
    const wsResumo = XLSX.utils.aoa_to_sheet(summaryAoa);
    wsResumo['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 18 }, { wch: 22 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo Financeiro');
  }

  const wsGranel = XLSX.utils.aoa_to_sheet([
    ['Tabela Oficial B2B — Chás a Granel (100g · 500g · 1kg)'],
    [],
    granelHeaders,
    ...granelRows,
  ]);
  wsGranel['!cols'] = computeColWidths([granelHeaders, ...granelRows], 14, 34);
  XLSX.utils.book_append_sheet(wb, wsGranel, 'Tabela Granel');

  const wsSaches = XLSX.utils.aoa_to_sheet([
    ['Tabela Oficial B2B — Sachês Piramidais (Até 200 · >200 · Mini Pouch)'],
    [],
    sacheHeaders,
    ...sacheRows,
  ]);
  wsSaches['!cols'] = computeColWidths([sacheHeaders, ...sacheRows], 14, 32);
  XLSX.utils.book_append_sheet(wb, wsSaches, 'Tabela Sachês B2B');

  const wsBagsAndPortfolio = XLSX.utils.aoa_to_sheet([
    ['Tabela Oficial B2B — Box / Bag 30g Revenda & Equipamentos'],
    [],
    bagsHeaders,
    ...bagsRows,
    [],
    ['Portfólio B2B — Equipamentos & Linhas Especiais (Sob Consulta)'],
    portfolioHeaders,
    ...portfolioRows,
  ]);
  wsBagsAndPortfolio['!cols'] = computeColWidths(
    [bagsHeaders, ...bagsRows, portfolioHeaders, ...portfolioRows],
    14,
    38
  );
  XLSX.utils.book_append_sheet(wb, wsBagsAndPortfolio, 'Bags 30g & Portfólio');

  writeWorkbookAndDownload(wb, fileName);
  return { fileName, count: hasQuoteItems ? items.length : granelRows.length + sacheRows.length + bagsRows.length };
}

// Expose globally so patched runtime bundles can call the shared SheetJS exporter without duplicate bundling
try {
  (globalThis as Record<string, unknown>).__TALCHA_SPREADSHEET_EXPORT__ = {
    exportCuradoriaSpreadsheet,
    exportCotacaoB2BSpreadsheet,
  };
} catch {
  // ignore non-writable global environments
}
