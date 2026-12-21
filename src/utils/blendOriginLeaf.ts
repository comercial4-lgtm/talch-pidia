/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type OriginLeafFilterId = 'ceilao' | 'japao' | 'china' | 'infusao_herbal';

export type CountryOriginFilterId =
  | 'ceilao'
  | 'japao'
  | 'china'
  | 'africa_do_sul'
  | 'origem_botanica';

export type LeafTypeFilterId =
  | 'cha_preto'
  | 'cha_verde'
  | 'rooibos'
  | 'flores_frutas'
  | 'ervas_raizes';

export interface OriginLeafInfo {
  originId: OriginLeafFilterId;
  countryId: CountryOriginFilterId;
  leafTypeId: LeafTypeFilterId;
  countryLabel: string;
  leafLabel: string;
  leafTypeLabel: string;
  compactLabel: string;
  searchKeywords: string;
}

export const ORIGIN_LEAF_FILTER_OPTIONS: ReadonlyArray<{
  id: OriginLeafFilterId;
  pt: string;
  en: string;
  es: string;
  leafHintPt: string;
  leafHintEn: string;
  leafHintEs: string;
}> = [
  {
    id: 'ceilao',
    pt: 'Ceilão',
    en: 'Ceylon',
    es: 'Ceilán',
    leafHintPt: 'Chá Preto',
    leafHintEn: 'Black Tea Leaf',
    leafHintEs: 'Té Negro',
  },
  {
    id: 'japao',
    pt: 'Japão',
    en: 'Japan',
    es: 'Japón',
    leafHintPt: 'Chá Verde Sencha',
    leafHintEn: 'Japanese Green Tea',
    leafHintEs: 'Té Verde Japonés',
  },
  {
    id: 'china',
    pt: 'China',
    en: 'China',
    es: 'China',
    leafHintPt: 'Chá Verde / Oolong / Branco',
    leafHintEn: 'Chinese Green / Oolong / White',
    leafHintEs: 'Té Verde / Oolong / Blanco',
  },
  {
    id: 'infusao_herbal',
    pt: 'Infusão Herbal',
    en: 'Herbal Infusion',
    es: 'Infusión Herbal',
    leafHintPt: 'Ervas, Flores & Rooibos',
    leafHintEn: 'Botanicals, Flowers & Rooibos',
    leafHintEs: 'Hierbas, Flores y Rooibos',
  },
];

export const COUNTRY_ORIGIN_FILTER_OPTIONS: ReadonlyArray<{
  id: CountryOriginFilterId;
  pt: string;
  en: string;
  es: string;
  hintPt: string;
  hintEn: string;
  hintEs: string;
}> = [
  {
    id: 'ceilao',
    pt: 'Ceilão (Sri Lanka)',
    en: 'Ceylon (Sri Lanka)',
    es: 'Ceilán (Sri Lanka)',
    hintPt: 'Jardins de altitude do Sri Lanka (antigo Ceilão)',
    hintEn: 'High-altitude gardens of Sri Lanka (Ceylon)',
    hintEs: 'Jardines de altura de Sri Lanka (Ceilán)',
  },
  {
    id: 'japao',
    pt: 'Japão',
    en: 'Japan',
    es: 'Japón',
    hintPt: 'Cultivares japoneses vaporizados de Shizuoka e Uji',
    hintEn: 'Steamed Japanese cultivars from Shizuoka and Uji',
    hintEs: 'Cultivares japoneses al vapor de Shizuoka y Uji',
  },
  {
    id: 'china',
    pt: 'China',
    en: 'China',
    es: 'China',
    hintPt: 'Jardins tradicionais de Fujian, Zhejiang e Yunnan',
    hintEn: 'Traditional tea gardens of Fujian, Zhejiang and Yunnan',
    hintEs: 'Jardines tradicionales de Fujian, Zhejiang y Yunnan',
  },
  {
    id: 'africa_do_sul',
    pt: 'África do Sul',
    en: 'South Africa',
    es: 'Sudáfrica',
    hintPt: 'Rooibos orgânico das montanhas de Cederberg',
    hintEn: 'Organic Rooibos from the Cederberg Mountains',
    hintEs: 'Rooibos orgánico de las montañas de Cederberg',
  },
  {
    id: 'origem_botanica',
    pt: 'Pomares & Botânicos',
    en: 'Orchards & Botanicals',
    es: 'Huertos y Botánicos',
    hintPt: 'Infusões puras de frutas, flores, ervas e raízes',
    hintEn: 'Pure infusions of fruits, flowers, herbs and roots',
    hintEs: 'Infusiones puras de frutas, flores, hierbas y raíces',
  },
];

export const LEAF_TYPE_FILTER_OPTIONS: ReadonlyArray<{
  id: LeafTypeFilterId;
  pt: string;
  en: string;
  es: string;
  hintPt: string;
  hintEn: string;
  hintEs: string;
}> = [
  {
    id: 'cha_preto',
    pt: 'Chá Preto',
    en: 'Black Tea',
    es: 'Té Negro',
    hintPt: 'Folha integral oxidada de Camellia sinensis',
    hintEn: 'Full-leaf oxidized Camellia sinensis',
    hintEs: 'Hoja entera oxidada de Camellia sinensis',
  },
  {
    id: 'cha_verde',
    pt: 'Chá Verde',
    en: 'Green Tea',
    es: 'Té Verde',
    hintPt: 'Folha fresca sem oxidação (Sencha & folhas clássicas)',
    hintEn: 'Non-oxidized fresh tea leaves (Sencha & classic green)',
    hintEs: 'Hoja fresca sin oxidación (Sencha y té verde clásico)',
  },
  {
    id: 'rooibos',
    pt: 'Rooibos',
    en: 'Rooibos',
    es: 'Rooibos',
    hintPt: 'Folha acicular sul-africana naturalmente sem cafeína',
    hintEn: 'South African needle leaf naturally caffeine-free',
    hintEs: 'Hoja acicular sudafricana naturalmente sin cafeína',
  },
  {
    id: 'flores_frutas',
    pt: 'Flores & Frutas',
    en: 'Flowers & Fruits',
    es: 'Flores y Frutas',
    hintPt: 'Pétalas, hibisco, frutas vermelhas, maçã e amêndoas',
    hintEn: 'Petals, hibiscus, berries, apple and almonds',
    hintEs: 'Pétalos, hibisco, frutos rojos, manzana y almendras',
  },
  {
    id: 'ervas_raizes',
    pt: 'Ervas & Raízes',
    en: 'Herbs & Roots',
    es: 'Hierbas y Raíces',
    hintPt: 'Gengibre, cúrcuma, menta, capim-limão e especiarias',
    hintEn: 'Ginger, turmeric, mint, lemongrass and spices',
    hintEs: 'Jengibre, cúrcuma, menta, hierba limón y especias',
  },
];

function normOriginText(val: unknown): string {
  return String(val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface OriginBlendLike {
  id?: string;
  name?: string;
  category?: string;
  type?: string;
  keyIngredient?: string;
  profileHeadline?: string;
  headline?: string;
  ingredients?: string[];
  factHighlights?: string[];
  originCountry?: string;
  leafType?: string;
}

export function resolveBlendOriginLeaf(
  blend: OriginBlendLike,
  language: 'pt' | 'en' | 'es' = 'pt'
): OriginLeafInfo {
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const id = normOriginText(blend.id);
  const hay = normOriginText(
    [
      blend.id,
      blend.name,
      blend.category,
      blend.type,
      blend.keyIngredient,
      blend.profileHeadline,
      blend.headline,
      blend.originCountry,
      blend.leafType,
      ...(Array.isArray(blend.ingredients) ? blend.ingredients : []),
      ...(Array.isArray(blend.factHighlights) ? blend.factHighlights : []),
    ].join(' ')
  );

  // Explicit China origin: Chinese leaf blends (Foco green tea + ginkgo, Jasmim, Hyson, Oolong, White Tea, Yunnan)
  if (
    id === 'long-foco' ||
    id === 'jasmim-de-maio' ||
    hay.includes('china') ||
    hay.includes('chines') ||
    hay.includes('ginkgo') ||
    hay.includes('fujian') ||
    hay.includes('hyson') ||
    hay.includes('jasmim') ||
    hay.includes('oolong') ||
    hay.includes('cha branco') ||
    hay.includes('silver needle') ||
    hay.includes('lapsang') ||
    hay.includes('yunnan')
  ) {
    return {
      originId: 'china',
      countryId: 'china',
      leafTypeId: 'cha_verde',
      countryLabel: tr('China', 'China', 'China'),
      leafLabel: tr('Chá Verde & Folha Tradicional', 'Chinese Green & Leaf Tea', 'Té Verde Tradicional'),
      leafTypeLabel: tr('Chá Verde', 'Green Tea', 'Té Verde'),
      compactLabel: tr('China · Chá Verde', 'China · Green Tea', 'China · Té Verde'),
      searchKeywords: 'china chines chinesa cha verde oolong branco ginkgo jasmim folha inteira',
    };
  }

  // Explicit Japan origin: Cherry Rose (Japanese green tea / Sencha) & RTD Chá Verde Detox
  if (
    id === 'cherry-rose' ||
    id === 'rtd-cha-verde-detox' ||
    hay.includes('japao') ||
    hay.includes('japan') ||
    hay.includes('japon') ||
    hay.includes('sencha') ||
    hay.includes('bancha') ||
    hay.includes('matcha') ||
    (hay.includes('cha verde') && !hay.includes('ginkgo'))
  ) {
    return {
      originId: 'japao',
      countryId: 'japao',
      leafTypeId: 'cha_verde',
      countryLabel: tr('Japão', 'Japan', 'Japón'),
      leafLabel: tr('Chá Verde Japonês (Sencha)', 'Japanese Green Tea (Sencha)', 'Té Verde Japonés (Sencha)'),
      leafTypeLabel: tr('Chá Verde', 'Green Tea', 'Té Verde'),
      compactLabel: tr('Japão · Chá Verde', 'Japan · Green Tea', 'Japón · Té Verde'),
      searchKeywords: 'japao japan japones japonesa cha verde sencha bancha matcha folha verde',
    };
  }

  // Explicit Ceylon / Sri Lanka origin: Earl Grey, Energia (black tea), and black tea blends
  if (
    id === 'earl-grey' ||
    id === 'long-energia' ||
    hay.includes('ceilao') ||
    hay.includes('ceylon') ||
    hay.includes('sri lanka') ||
    hay.includes('earl grey') ||
    hay.includes('english breakfast') ||
    hay.includes('cha preto') ||
    hay.includes('black tea') ||
    hay.includes('te negro')
  ) {
    return {
      originId: 'ceilao',
      countryId: 'ceilao',
      leafTypeId: 'cha_preto',
      countryLabel: tr('Ceilão (Sri Lanka)', 'Ceylon (Sri Lanka)', 'Ceilán (Sri Lanka)'),
      leafLabel: tr('Chá Preto do Ceilão', 'Ceylon Black Tea Leaf', 'Té Negro de Ceilán'),
      leafTypeLabel: tr('Chá Preto', 'Black Tea', 'Té Negro'),
      compactLabel: tr('Ceilão · Chá Preto', 'Ceylon · Black Tea', 'Ceilán · Té Negro'),
      searchKeywords: 'ceilao ceilan ceylon sri lanka cha preto black tea folha preta bergamota',
    };
  }

  // South African Rooibos (Cederberg region)
  const isRooibos = id === 'rooibos-equilibrio' || hay.includes('rooibos');
  if (isRooibos) {
    return {
      originId: 'infusao_herbal',
      countryId: 'africa_do_sul',
      leafTypeId: 'rooibos',
      countryLabel: tr('África do Sul', 'South Africa', 'Sudáfrica'),
      leafLabel: tr('Rooibos Sul-Africano & Ervas', 'South African Rooibos & Herbs', 'Rooibos y Hierbas'),
      leafTypeLabel: tr('Rooibos', 'Rooibos', 'Rooibos'),
      compactLabel: tr('África do Sul · Rooibos', 'South Africa · Rooibos', 'Sudáfrica · Rooibos'),
      searchKeywords:
        'africa do sul south africa sudafrica cederberg rooibos infusao herbal menta erva doce calendula sem cafeina',
    };
  }

  // Flowers & Fruits vs Herbs & Roots botanical infusions
  const isFloresFrutas =
    id === 'doce-amendoa' ||
    id === 'vermelho-intenso' ||
    id === 'rtd-vermelho-intenso' ||
    id === 'rtd-rose' ||
    id === 'long-sono' ||
    id === 'long-imunidade' ||
    hay.includes('hibisco') ||
    hay.includes('frutas vermelhas') ||
    hay.includes('amendoa') ||
    hay.includes('lavanda') ||
    hay.includes('tangerina');

  return {
    originId: 'infusao_herbal',
    countryId: 'origem_botanica',
    leafTypeId: isFloresFrutas ? 'flores_frutas' : 'ervas_raizes',
    countryLabel: tr('Pomares & Botânicos', 'Orchards & Botanicals', 'Huertos y Botánicos'),
    leafLabel: isFloresFrutas
      ? tr('Flores, Frutas & Botânicos', 'Flowers, Fruits & Botanicals', 'Flores, Frutas y Botánicos')
      : tr('Ervas, Raízes & Especiarias', 'Herbs, Roots & Spices', 'Hierbas, Raíces y Especias'),
    leafTypeLabel: isFloresFrutas
      ? tr('Flores & Frutas', 'Flowers & Fruits', 'Flores y Frutas')
      : tr('Ervas & Raízes', 'Herbs & Roots', 'Hierbas y Raíces'),
    compactLabel: isFloresFrutas
      ? tr('Pomares & Botânicos · Flores & Frutas', 'Botanicals · Flowers & Fruits', 'Botánicos · Flores y Frutas')
      : tr('Pomares & Botânicos · Ervas & Raízes', 'Botanicals · Herbs & Roots', 'Botánicos · Hierbas y Raíces'),
    searchKeywords: isFloresFrutas
      ? 'pomares botanicos flores frutas hibisco maca amendoa frutas vermelhas lavanda camomila infusao sem cafeina'
      : 'pomares botanicos ervas raizes gengibre curcuma menta hortela capim limao cardamomo especiarias infusao sem cafeina',
  };
}

export function matchesOriginLeafFilter(
  blend: OriginBlendLike,
  filter: 'all' | 'todos' | OriginLeafFilterId
): boolean {
  if (!filter || filter === 'all' || filter === 'todos') return true;
  return resolveBlendOriginLeaf(blend, 'pt').originId === filter;
}

export function matchesCountryOriginFilter(
  blend: OriginBlendLike,
  filter: 'all' | 'todos' | CountryOriginFilterId
): boolean {
  if (!filter || filter === 'all' || filter === 'todos') return true;
  return resolveBlendOriginLeaf(blend, 'pt').countryId === filter;
}

export function matchesLeafTypeFilter(
  blend: OriginBlendLike,
  filter: 'all' | 'todos' | LeafTypeFilterId
): boolean {
  if (!filter || filter === 'all' || filter === 'todos') return true;
  return resolveBlendOriginLeaf(blend, 'pt').leafTypeId === filter;
}
