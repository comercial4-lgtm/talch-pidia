/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CaffeineIntensityFilterId =
  | 'suave'
  | 'moderado'
  | 'intenso'
  | 'descafeinado';

export type CaffeineLevelFilterId =
  | 'com_cafeina'
  | 'cafeina_moderada'
  | 'sem_cafeina';

export type BlendFlavorIntensityLevel = 'suave' | 'moderado' | 'intenso';

export interface BlendCaffeineIntensityMeta {
  intensityId: BlendFlavorIntensityLevel;
  intensityLabel: string;
  caffeineId: CaffeineLevelFilterId;
  caffeineLabel: string;
  isDecaf: boolean;
  compactLabel: string;
  searchKeywords: string;
}

export const CAFFEINE_LEVEL_FILTER_OPTIONS: ReadonlyArray<{
  id: CaffeineLevelFilterId;
  pt: string;
  en: string;
  es: string;
  hintPt: string;
  hintEn: string;
  hintEs: string;
}> = [
  {
    id: 'com_cafeina',
    pt: 'Com Cafeína',
    en: 'Caffeinated',
    es: 'Con Cafeína',
    hintPt: 'Chás pretos e verdes tradicionais com cafeína natural estimulante',
    hintEn: 'Black and stimulating green teas with natural caffeine',
    hintEs: 'Tés negros y verdes estimulantes con cafeína natural',
  },
  {
    id: 'cafeina_moderada',
    pt: 'Cafeína Moderada',
    en: 'Moderate Caffeine',
    es: 'Cafeína Moderada',
    hintPt: 'Chás verdes suaves equilibrados naturalmente com L-teanina',
    hintEn: 'Gentle green teas naturally balanced with L-theanine',
    hintEs: 'Tés verdes suaves equilibrados con L-teanina',
  },
  {
    id: 'sem_cafeina',
    pt: 'Sem Cafeína (Infusões)',
    en: 'Caffeine-Free (Infusions)',
    es: 'Sin Cafeína (Infusiones)',
    hintPt: 'Infusões botânicas, frutadas e Rooibos 100% livres de cafeína',
    hintEn: '100% caffeine-free herbal, fruit infusions and Rooibos',
    hintEs: 'Infusiones botánicas, frutales y Rooibos 100% sin cafeína',
  },
];

export const CAFFEINE_INTENSITY_FILTER_OPTIONS: ReadonlyArray<{
  id: CaffeineIntensityFilterId;
  pt: string;
  en: string;
  es: string;
  hintPt: string;
  hintEn: string;
  hintEs: string;
}> = [
  {
    id: 'suave',
    pt: 'Suave',
    en: 'Mild',
    es: 'Suave',
    hintPt: 'Perfil delicado, leve e gentil ao paladar',
    hintEn: 'Light, delicate and gentle flavor profile',
    hintEs: 'Perfil delicado, ligero y suave al paladar',
  },
  {
    id: 'moderado',
    pt: 'Moderado',
    en: 'Moderate',
    es: 'Moderado',
    hintPt: 'Corpo equilibrado, aromático e versátil na harmonização',
    hintEn: 'Balanced body, aromatic and versatile pairing',
    hintEs: 'Cuerpo equilibrado, aromático y versátil',
  },
  {
    id: 'intenso',
    pt: 'Intenso',
    en: 'Intense',
    es: 'Intenso',
    hintPt: 'Encorpado, marcante e de alta presença sensorial',
    hintEn: 'Full-bodied, bold and vibrant flavor intensity',
    hintEs: 'Con cuerpo, intenso y de alta presencia sensorial',
  },
  {
    id: 'descafeinado',
    pt: 'Descafeinado',
    en: 'Caffeine-Free',
    es: 'Descafeinado',
    hintPt: '100% sem cafeína (infusões herbais, frutadas e rooibos)',
    hintEn: '100% naturally caffeine-free (herbals & rooibos)',
    hintEs: '100% libre de cafeína (infusiones y rooibos)',
  },
];

function normText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface BlendCaffeineIntensityInput {
  id?: string;
  name?: string;
  category?: string;
  categoryLabel?: string;
  type?: string;
  caffeine?: string;
  profileHeadline?: string;
  headline?: string;
  keyIngredient?: string;
  intensity?: number;
  sensoryProfile?: {
    intensity?: number;
  };
  ingredients?: string[];
  factHighlights?: string[];
}

export function resolveBlendCaffeineIntensity(
  blend: BlendCaffeineIntensityInput | null | undefined,
  language: 'pt' | 'en' | 'es' = 'pt'
): BlendCaffeineIntensityMeta {
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const id = normText(blend?.id);
  const caff = normText(blend?.caffeine);
  const parts: Array<string | undefined> = [
    blend?.id,
    blend?.name,
    blend?.category,
    blend?.categoryLabel,
    blend?.type,
    blend?.caffeine,
    blend?.profileHeadline,
    blend?.headline,
    blend?.keyIngredient,
  ];
  if (Array.isArray(blend?.ingredients)) parts.push(...blend.ingredients);
  if (Array.isArray(blend?.factHighlights)) parts.push(...blend.factHighlights);
  const haystack = normText(parts.join(' '));

  const explicitDecaf =
    caff.includes('sem cafein') ||
    caff.includes('caffeine-free') ||
    caff.includes('caffeine free') ||
    caff.includes('sin cafein') ||
    caff.includes('descafein') ||
    id === 'doce-amendoa' ||
    id === 'gengibre-fresh' ||
    id === 'rooibos-equilibrio' ||
    id === 'vermelho-intenso' ||
    id === 'rtd-vermelho-intenso' ||
    id === 'rtd-rose' ||
    id === 'long-sono' ||
    id === 'long-relaxa' ||
    id === 'long-imunidade' ||
    id === 'long-desinflama' ||
    id === 'long-spice-detox';

  const inferredInfusionDecaf =
    !caff &&
    (haystack.includes('sem cafein') ||
      haystack.includes('descafein') ||
      ((haystack.includes('infus') || haystack.includes('rooibos')) &&
        !haystack.includes('cha preto') &&
        !haystack.includes('cha verde') &&
        id !== 'long-foco' &&
        id !== 'long-energia'));

  const isDecaf = explicitDecaf || inferredInfusionDecaf;

  const moderateCaff =
    !isDecaf &&
    (caff.includes('moderad') ||
      id === 'cherry-rose' ||
      id === 'rtd-cha-verde-detox');

  const caffeineId: CaffeineLevelFilterId = isDecaf
    ? 'sem_cafeina'
    : moderateCaff
      ? 'cafeina_moderada'
      : 'com_cafeina';

  const caffeineLabel = isDecaf
    ? tr('Sem cafeína', 'Caffeine-free', 'Sin cafeína')
    : moderateCaff
      ? tr('Cafeína moderada', 'Moderate caffeine', 'Cafeína moderada')
      : tr('Com cafeína', 'Caffeinated', 'Con cafeína');

  const numericIntensity =
    typeof blend?.sensoryProfile?.intensity === 'number' &&
    Number.isFinite(blend.sensoryProfile.intensity)
      ? blend.sensoryProfile.intensity
      : typeof blend?.intensity === 'number' && Number.isFinite(blend.intensity)
        ? blend.intensity
        : null;

  let intensityId: BlendFlavorIntensityLevel;
  if (numericIntensity !== null) {
    intensityId =
      numericIntensity <= 2
        ? 'suave'
        : numericIntensity >= 4
          ? 'intenso'
          : 'moderado';
  } else if (
    id === 'cherry-rose' ||
    id === 'rooibos-equilibrio' ||
    id === 'long-sono' ||
    id === 'long-relaxa' ||
    haystack.includes('suave') ||
    haystack.includes('delicad') ||
    haystack.includes('sono') ||
    haystack.includes('calmari')
  ) {
    intensityId = 'suave';
  } else if (
    id === 'earl-grey' ||
    id === 'vermelho-intenso' ||
    id === 'rtd-vermelho-intenso' ||
    id === 'long-energia' ||
    id === 'long-imunidade' ||
    haystack.includes('encorpad') ||
    haystack.includes('intenso') ||
    haystack.includes('cha preto') ||
    haystack.includes('hibisco')
  ) {
    intensityId = 'intenso';
  } else {
    intensityId = 'moderado';
  }

  const intensityLabel =
    intensityId === 'suave'
      ? tr('Suave', 'Mild', 'Suave')
      : intensityId === 'intenso'
        ? tr('Intenso', 'Intense', 'Intenso')
        : tr('Moderado', 'Moderate', 'Moderado');

  const compactLabel = `${tr('Intensidade', 'Intensity', 'Intensidad')} ${intensityLabel} · ${caffeineLabel}`;

  const searchKeywords = [
    intensityId,
    intensityLabel,
    caffeineId,
    intensityId === 'suave'
      ? 'suave leve delicado gentil mild'
      : intensityId === 'intenso'
        ? 'intenso intensa encorpado forte vibrante bold intense'
        : 'moderado moderada equilibrado balanceado moderate',
    isDecaf
      ? 'descafeinado sem cafeina zero cafeina infusao infusoes caffeine free decaf'
      : moderateCaff
        ? 'cafeina moderada moderate caffeine'
        : 'com cafeina cafeinado energizante caffeinated',
  ].join(' ');

  return {
    intensityId,
    intensityLabel,
    caffeineId,
    caffeineLabel,
    isDecaf,
    compactLabel,
    searchKeywords,
  };
}

export function matchesCaffeineIntensityFilter(
  blend: BlendCaffeineIntensityInput | null | undefined,
  filter: string | null | undefined
): boolean {
  if (!filter || filter === 'all' || filter === 'todos') return true;
  const meta = resolveBlendCaffeineIntensity(blend, 'pt');
  if (filter === 'descafeinado') return meta.isDecaf;
  return meta.intensityId === filter;
}

export function matchesCaffeineLevelFilter(
  blend: BlendCaffeineIntensityInput | null | undefined,
  filter: string | null | undefined
): boolean {
  if (!filter || filter === 'all' || filter === 'todos') return true;
  const normalized = normText(filter).replace(/[\s-]+/g, '_');
  const meta = resolveBlendCaffeineIntensity(blend, 'pt');
  if (normalized === 'com_cafeina' || normalized === 'caffeinated') {
    return meta.caffeineId === 'com_cafeina';
  }
  if (normalized === 'cafeina_moderada' || normalized === 'moderate_caffeine') {
    return meta.caffeineId === 'cafeina_moderada';
  }
  if (
    normalized === 'sem_cafeina' ||
    normalized === 'caffeine_free' ||
    normalized === 'descafeinado'
  ) {
    return meta.caffeineId === 'sem_cafeina';
  }
  return true;
}
