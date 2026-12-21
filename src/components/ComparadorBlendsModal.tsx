/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Clock,
  Coffee,
  Columns2,
  Flame,
  Leaf,
  Plus,
  Sparkles,
  Thermometer,
  Utensils,
  X,
} from 'lucide-react';
import { resolveBlendOriginLeaf } from '../utils/blendOriginLeaf';
import { resolveBlendCaffeineIntensity } from '../utils/blendCaffeineIntensity';

export interface SensoryScores {
  intensity: number;
  body: number;
  acidity: number;
  sweetness: number;
  freshness: number;
}

export interface ComparableBlendInput {
  id: string;
  name: string;
  name_en?: string;
  name_es?: string;
  category?: string;
  categoryLabel?: string;
  type?: string;
  caffeine?: string;
  intensity?: number;
  profileHeadline?: string;
  profileHeadline_en?: string;
  profileHeadline_es?: string;
  headline?: string;
  keyIngredient?: string;
  keyIngredient_en?: string;
  keyIngredient_es?: string;
  ingredients?: string[];
  foodPairings?: string[];
  foodPairings_en?: string[];
  foodPairings_es?: string[];
  pairings?: string;
  occasions?: string[];
  occasions_en?: string[];
  occasions_es?: string[];
  suitableAudience?: string[];
  serviceFormats?: string[];
  temperature?: string[];
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
    servingNote?: string;
    servingNote_en?: string;
    servingNote_es?: string;
  };
  ritual?: string;
  sommelierTastingNote?: string;
  sommelierTastingNote_en?: string;
  sommelierTastingNote_es?: string;
  sensoryProfile?: Partial<SensoryScores>;
  benefits?: string[];
  imageUrl?: string;
  image?: string;
}

export interface NormalizedComparableBlend {
  id: string;
  name: string;
  categoryLabel: string;
  imageUrl: string;
  originCountry: string;
  leafLabel: string;
  caffeineLabel: string;
  intensityLabel: string;
  isDecaf: boolean;
  headline: string;
  sensory: SensoryScores;
  keyIngredient: string;
  ingredients: string[];
  tempC: string;
  infusionTime: string;
  servingNote: string;
  temperaturesServed: string[];
  foodPairings: string[];
  occasions: string[];
  suitableAudience: string[];
  serviceFormats: string[];
  sommelierNote: string;
  dicaPro?: string;
  raw: ComparableBlendInput;
}

export interface ComparadorBlendsModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  blends?: ComparableBlendInput[];
  initialBlendAId?: string | null;
  initialBlendBId?: string | null;
  language?: 'pt' | 'en' | 'es';
  cartaBlendIds?: string[];
  onAddBlendToCarta?: (blend: ComparableBlendInput) => void;
  onRequestSample?: (blend: ComparableBlendInput) => void;
}

interface PresetSensoryMeta {
  sensory: SensoryScores;
  tempC: string;
  infusionTime: string;
  servingNotePt: string;
  servingNoteEn: string;
  servingNoteEs: string;
  foodPairings: string[];
  occasions: string[];
  suitableAudience: string[];
  serviceFormats: string[];
  temperature: string[];
  sommelierPt: string;
  sommelierEn: string;
  sommelierEs: string;
}

const KNOWN_BLEND_PRESETS: Record<string, PresetSensoryMeta> = {
  'earl-grey': {
    sensory: { intensity: 4, body: 4, acidity: 3, sweetness: 1, freshness: 3 },
    tempC: '95°C',
    infusionTime: '3 a 4 min',
    servingNotePt:
      'Excelente servido puro pela manhã, com carnes grelhadas ou com uma lâmina de limão siciliano.',
    servingNoteEn:
      'Ideal neat for morning service, grilled meats or with a delicate twist of Sicilian lemon peel.',
    servingNoteEs:
      'Excelente servido solo por la mañana, con carnes a la parrilla o con ralladura de limón.',
    foodPairings: [
      'Pães artesanais',
      'Carnes grelhadas e risotos densos',
      'Queijos amarelos e curados',
      'Confeitaria clássica inglesa e cacau 70%',
    ],
    occasions: ['café da manhã', 'almoço e jantar', 'room service', 'evento'],
    suitableAudience: ['público sofisticado', 'executivos', 'alta gastronomia'],
    serviceFormats: ['granel', 'sachê piramidal', 'vapt vupt', 'amostra olfativa'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Tanino elegante de Ceilão equilibrado pela bergamota natural prensada a frio; limpa o paladar entre pratos ricos.',
    sommelierEn:
      'Structured Ceylon black tea balanced by cold-pressed bergamot citrus; resets the palate between rich dishes.',
    sommelierEs:
      'Tanino elegante de Ceilán equilibrado con bergamota natural prensada en frío.',
  },
  'cherry-rose': {
    sensory: { intensity: 2, body: 2, acidity: 2, sweetness: 2, freshness: 5 },
    tempC: '75°C a 80°C',
    infusionTime: '2 a 3 min',
    servingNotePt:
      'Respeitar água abaixo da fervura (máx. 80°C) para preservar a doçura vegetal sem amargor.',
    servingNoteEn:
      'Keep water below boiling (max 80°C) to protect floral aromatics and prevent astringency.',
    servingNoteEs:
      'Mantener el agua por debajo del hervor (máx. 80°C) para preservar su dulzor floral.',
    foodPairings: [
      'Sushi, sashimi e robata de salmão',
      'Ceviches e ostras frescas',
      'Saladas com molho cítrico',
      'Frutas frescas e panacotta leve',
    ],
    occasions: ['brunch', 'almoço', 'chá da tarde', 'evento'],
    suitableAudience: ['gastronomia japonesa', 'público feminino', 'welcome drinks'],
    serviceFormats: ['granel', 'sachê piramidal', 'vapt vupt', 'copo duplo'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Chá verde Sencha de colheita delicada com aroma envolvente de flor de cerejeira e rosas silvestres.',
    sommelierEn:
      'Delicate Japanese Sencha base lifted by cherry blossom and fragrant wild rose petals.',
    sommelierEs:
      'Té verde Sencha delicado con aroma envolvente de flor de cerezo y pétalos de rosa.',
  },
  'doce-amendoa': {
    sensory: { intensity: 3, body: 3, acidity: 2, sweetness: 5, freshness: 2 },
    tempC: '100°C',
    infusionTime: '5 a 8 min',
    servingNotePt:
      'Em xícara ou bule transparente revela tom rubi profundo; ótimo como substituto de sobremesa leve à noite.',
    servingNoteEn:
      'Transparent glassware showcases its ruby liquor; works wonderfully alongside pastry or as a nighttime pour.',
    servingNoteEs:
      'En copa transparente revela su tono rubí natural; ideal para sobremesas sin cafeína.',
    foodPairings: [
      'Tortas quentes de maçã',
      'Waffles, crepes e petit gâteau',
      'Pudim de leite e crème brûlée',
      'Sobremesas com sorvete de baunilha',
    ],
    occasions: ['chá da tarde', 'pós-refeição', 'jantar', 'room service'],
    suitableAudience: ['famílias e crianças', 'público sem cafeína', 'confeitarias'],
    serviceFormats: ['granel', 'vapt vupt', 'bule de vidro'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Notas reconfortantes de maçã caramelizada, amêndoas tostadas e canela doce, com ZERO cafeína.',
    sommelierEn:
      'Comforting baked apple, caramelized almonds and warm cinnamon spice — naturally caffeine-free.',
    sommelierEs:
      'Notas reconfortantes de manzana horneada, almendras caramelizadas y canela dulce.',
  },
  'gengibre-fresh': {
    sensory: { intensity: 3, body: 2, acidity: 3, sweetness: 1, freshness: 5 },
    tempC: '100°C',
    infusionTime: '5 a 6 min',
    servingNotePt:
      'Versátil quente na carta de sobremesas ou gelado com rodela de limão-taiti como mocktail digestivo.',
    servingNoteEn:
      'Versatile hot as an after-dinner digestive or iced with lime as a zero-proof salon spritz.',
    servingNoteEs:
      'Versátil caliente como digestivo de mesa o frío con limón como mocktail refrescante.',
    foodPairings: [
      'Culinária asiática e tailandesa',
      'Grelhados leves e ceviche',
      'Finalização pós-jantar',
      'Brunch saudável e bowls',
    ],
    occasions: ['pós-refeição', 'brunch', 'almoço', 'spa / wellness'],
    suitableAudience: ['clientes pós-refeição', 'público wellness', 'bares sem álcool'],
    serviceFormats: ['granel', 'sachê piramidal', 'vapt vupt', 'mocktail base'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Ataque picante equilibrado do gengibre, frescor vibrante do capim-limão e final herbal de hortelã.',
    sommelierEn:
      'Lively ginger warmth lifted by crisp lemongrass, peppermint and pink peppercorn.',
    sommelierEs:
      'Calidez especiada de jengibre equilibrada con hierba limón y menta fresca.',
  },
  'rooibos-equilibrio': {
    sensory: { intensity: 2, body: 3, acidity: 1, sweetness: 3, freshness: 3 },
    tempC: '95°C a 100°C',
    infusionTime: '5 a 7 min',
    servingNotePt:
      'Sem adstringência mesmo em infusões longas; seguro para serviço noturno em quartos e spas.',
    servingNoteEn:
      'Zero bitterness even on extended steeping; ideal for late-night room service and spa lounges.',
    servingNoteEs:
      'Sin astringencia incluso en infusiones prolongadas; seguro para servicio nocturno.',
    foodPairings: [
      'Bolos de especiarias e mel',
      'Queijos suaves e brie',
      'Frutas secas e castanhas',
      'Biscoitos amanteigados',
    ],
    occasions: ['chá da tarde', 'room service', 'spa', 'fim de noite'],
    suitableAudience: ['hóspedes à noite', 'gestantes e público zen', 'spas'],
    serviceFormats: ['granel', 'sachê piramidal', 'vapt vupt'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Corpo aveludado de Rooibos sul-africano com toque natural adocicado de laranja, coco e jasmim.',
    sommelierEn:
      'Velvety South African Rooibos layered with gentle citrus peel, coconut and calming blossoms.',
    sommelierEs:
      'Cuerpo aterciopelado de Rooibos sudafricano con sutil dulzor cítrico y floral.',
  },
  'vermelho-intenso': {
    sensory: { intensity: 4, body: 3, acidity: 5, sweetness: 2, freshness: 4 },
    tempC: '100°C',
    infusionTime: '5 a 8 min',
    servingNotePt:
      'Brilha no serviço gelado sobre gelo translúcido com casca de laranja-bahia ou frutas vermelhas.',
    servingNoteEn:
      'Shines over clear ice with orange zest or fresh berries for high-margin cold tea service.',
    servingNoteEs:
      'Destaca en servicio frío sobre hielo cristalino con piel de naranja o frutos rojos.',
    foodPairings: [
      'Cheesecake de frutas vermelhas',
      'Tortas cítricas e merengues',
      'Saladas tropicais',
      'Coquetelaria autoral (gin tônica de hibisco)',
    ],
    occasions: ['brunch', 'pool bar', 'chá da tarde', 'coquetelaria'],
    suitableAudience: ['bares de hotel', 'brunch de fim de semana', 'confeitaria'],
    serviceFormats: ['granel', 'rtd', 'vapt vupt', 'coquetelaria'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Acidez viva de hibisco e rosa mosqueta arredondada por maçã, morango e amora.',
    sommelierEn:
      'Vibrant ruby acidity from hibiscus and rosehip rounded by orchard apple and forest berries.',
    sommelierEs:
      'Acidez vibrante de hibisco y escaramujo equilibrada con manzana y frutos del bosque.',
  },
  'long-foco': {
    sensory: { intensity: 3, body: 3, acidity: 2, sweetness: 2, freshness: 4 },
    tempC: '80°C',
    infusionTime: '3 min',
    servingNotePt:
      'Infusão controlada a 80°C mantém a L-teanina equilibrada e frescor herbal de alecrim.',
    servingNoteEn:
      'Controlled 80°C brew preserves clean umami clarity and crisp rosemary top notes.',
    servingNoteEs:
      'Infusión controlada a 80°C para mantener su perfil herbáceo limpio y estimulante.',
    foodPairings: [
      'Tataki de atum e grelhados leves',
      'Sanduíches artesanais no café executivo',
      'Frutas cítricas e castanhas',
      'Pausa para reuniões corporativas',
    ],
    occasions: ['menu executivo', 'salas de reunião', 'café da manhã', 'brunch'],
    suitableAudience: ['clientes corporativos', 'coworking', 'gastronomia leve'],
    serviceFormats: ['granel', 'vapt vupt', 'sachê piramidal'],
    temperature: ['quente', 'gelado'],
    sommelierPt:
      'Chá verde chinês nítido com alecrim aromático, ginkgo biloba e toque refrescante de limão.',
    sommelierEn:
      'Crisp Chinese green tea accented with garden rosemary, ginkgo biloba and lemon zest.',
    sommelierEs:
      'Té verde chino nítido con romero fresco, ginkgo biloba y toque cítrico de limón.',
  },
};

function clampScore(v: unknown, fallback = 3): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(5, Math.round(n)));
}

function normId(v: unknown): string {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseBrewRitual(ritual?: string): { tempC?: string; infusionTime?: string } {
  if (!ritual) return {};
  const tempMatch = ritual.match(/\d{2,3}\s*°\s*C(?:\s*a\s*\d{2,3}\s*°\s*C)?/i);
  const timeMatch = ritual.match(/\d+(?:\s*[-a–]\s*\d+)?\s*min/i);
  return {
    tempC: tempMatch ? tempMatch[0].replace(/\s+/g, ' ').trim() : undefined,
    infusionTime: timeMatch ? timeMatch[0].replace(/\s+/g, ' ').trim() : undefined,
  };
}

function resolveDicaProFromStorage(id: string, name: string): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    const raw = localStorage.getItem('talcha_curator_dicas_v1');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (!parsed || typeof parsed !== 'object') return '';
    if (parsed[id]) return String(parsed[id]).trim();
    if (parsed[name]) return String(parsed[name]).trim();
    const nid = normId(id);
    const nname = normId(name);
    for (const [k, val] of Object.entries(parsed)) {
      const nk = normId(k);
      if (nk === nid || nk === nname) return String(val || '').trim();
    }
    return '';
  } catch {
    return '';
  }
}

export function normalizeComparableBlend(
  raw: ComparableBlendInput,
  language: 'pt' | 'en' | 'es' = 'pt'
): NormalizedComparableBlend {
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const idKey = normId(raw.id);
  const preset =
    KNOWN_BLEND_PRESETS[idKey] ||
    (idKey.includes('earl') ? KNOWN_BLEND_PRESETS['earl-grey'] : undefined) ||
    (idKey.includes('cherry') ? KNOWN_BLEND_PRESETS['cherry-rose'] : undefined) ||
    (idKey.includes('amendoa') ? KNOWN_BLEND_PRESETS['doce-amendoa'] : undefined) ||
    (idKey.includes('gengibre') ? KNOWN_BLEND_PRESETS['gengibre-fresh'] : undefined) ||
    (idKey.includes('rooibos') ? KNOWN_BLEND_PRESETS['rooibos-equilibrio'] : undefined) ||
    (idKey.includes('vermelho') ? KNOWN_BLEND_PRESETS['vermelho-intenso'] : undefined) ||
    (idKey.includes('foco') ? KNOWN_BLEND_PRESETS['long-foco'] : undefined);

  const originMeta = resolveBlendOriginLeaf(raw, language);
  const intensityMeta = resolveBlendCaffeineIntensity(raw, language);
  const parsedRitual = parseBrewRitual(raw.ritual);

  const baseIntensity =
    typeof raw.sensoryProfile?.intensity === 'number'
      ? clampScore(raw.sensoryProfile.intensity)
      : typeof raw.intensity === 'number'
        ? clampScore(raw.intensity)
        : preset
          ? preset.sensory.intensity
          : intensityMeta.intensityId === 'suave'
            ? 2
            : intensityMeta.intensityId === 'intenso'
              ? 4
              : 3;

  const isGreen = originMeta.originId === 'japao' || originMeta.originId === 'china';
  const isBlack = originMeta.originId === 'ceilao';

  const sensory: SensoryScores = {
    intensity: baseIntensity,
    body: clampScore(
      raw.sensoryProfile?.body,
      preset?.sensory.body ?? (isBlack ? 4 : isGreen ? 2 : 3)
    ),
    acidity: clampScore(
      raw.sensoryProfile?.acidity,
      preset?.sensory.acidity ?? (normId(raw.id).includes('hibisc') || normId(raw.id).includes('vermelho') ? 4 : 2)
    ),
    sweetness: clampScore(
      raw.sensoryProfile?.sweetness,
      preset?.sensory.sweetness ?? (intensityMeta.isDecaf && !isBlack ? 3 : 2)
    ),
    freshness: clampScore(
      raw.sensoryProfile?.freshness,
      preset?.sensory.freshness ?? (isGreen ? 4 : 3)
    ),
  };

  const localizedName =
    language === 'en'
      ? raw.name_en || raw.name
      : language === 'es'
        ? raw.name_es || raw.name
        : raw.name;

  const localizedCategory =
    raw.categoryLabel ||
    raw.category ||
    (isBlack
      ? tr('Chá Preto', 'Black Tea', 'Té Negro')
      : isGreen
        ? tr('Chá Verde', 'Green Tea', 'Té Verde')
        : tr('Infusão Herbal', 'Herbal Infusion', 'Infusión Herbal'));

  const headline =
    (language === 'en'
      ? raw.profileHeadline_en || raw.profileHeadline
      : language === 'es'
        ? raw.profileHeadline_es || raw.profileHeadline
        : raw.profileHeadline) ||
    raw.headline ||
    originMeta.leafLabel;

  const tempC =
    raw.brewGuide?.tempC ||
    parsedRitual.tempC ||
    preset?.tempC ||
    (isGreen ? '75°C a 80°C' : isBlack ? '95°C' : '100°C');

  const infusionTime =
    raw.brewGuide?.infusionTime ||
    parsedRitual.infusionTime ||
    preset?.infusionTime ||
    (isGreen ? '2 a 3 min' : isBlack ? '3 a 4 min' : '5 a 6 min');

  const servingNote =
    (language === 'en'
      ? raw.brewGuide?.servingNote_en || raw.brewGuide?.servingNote
      : language === 'es'
        ? raw.brewGuide?.servingNote_es || raw.brewGuide?.servingNote
        : raw.brewGuide?.servingNote) ||
    (preset
      ? tr(preset.servingNotePt, preset.servingNoteEn, preset.servingNoteEs)
      : raw.ritual ||
        tr(
          `Extrair a ${tempC} por ${infusionTime} em água filtrada mineralizada para preservar os óleos essenciais.`,
          `Steep at ${tempC} for ${infusionTime} using filtered water to preserve essential botanical oils.`,
          `Infundir a ${tempC} durante ${infusionTime} en agua filtrada para preservar los aromas.`
        ));

  const rawPairingsArray =
    language === 'en' && Array.isArray(raw.foodPairings_en) && raw.foodPairings_en.length > 0
      ? raw.foodPairings_en
      : language === 'es' && Array.isArray(raw.foodPairings_es) && raw.foodPairings_es.length > 0
        ? raw.foodPairings_es
        : Array.isArray(raw.foodPairings) && raw.foodPairings.length > 0
          ? raw.foodPairings
          : [];

  const parsedPairings =
    rawPairingsArray.length > 0
      ? rawPairingsArray
      : raw.pairings
        ? raw.pairings
            .split(/[,;]+|\s+e\s+/i)
            .map((s) => s.replace(/\.$/, '').trim())
            .filter(Boolean)
        : preset?.foodPairings || [
            tr('Confeitaria artesanal', 'Artisan pastries', 'Pastelería artesanal'),
            tr('Menus de degustação', 'Tasting menus', 'Menús de degustación'),
          ];

  const occasions =
    language === 'en' && Array.isArray(raw.occasions_en) && raw.occasions_en.length > 0
      ? raw.occasions_en
      : language === 'es' && Array.isArray(raw.occasions_es) && raw.occasions_es.length > 0
        ? raw.occasions_es
        : Array.isArray(raw.occasions) && raw.occasions.length > 0
          ? raw.occasions
          : preset?.occasions || [
              tr('café da manhã', 'breakfast', 'desayuno'),
              tr('chá da tarde', 'afternoon tea', 'tarde'),
              tr('pós-refeição', 'after dinner', 'sobremesa'),
            ];

  const suitableAudience =
    Array.isArray(raw.suitableAudience) && raw.suitableAudience.length > 0
      ? raw.suitableAudience
      : preset?.suitableAudience || [
          tr('Restaurantes e Bistrôs', 'Restaurants & Bistros', 'Restaurantes y Bistros'),
          tr('Hotéis e Room Service', 'Hotels & Room Service', 'Hoteles y Room Service'),
        ];

  const serviceFormats =
    Array.isArray(raw.serviceFormats) && raw.serviceFormats.length > 0
      ? raw.serviceFormats
      : preset?.serviceFormats || ['granel', 'sachê piramidal', 'vapt vupt'];

  const temperaturesServed =
    Array.isArray(raw.temperature) && raw.temperature.length > 0
      ? raw.temperature
      : preset?.temperature || [
          tr('quente', 'hot', 'caliente'),
          tr('gelado', 'iced', 'frío'),
        ];

  const sommelierNote =
    (language === 'en'
      ? raw.sommelierTastingNote_en || raw.sommelierTastingNote
      : language === 'es'
        ? raw.sommelierTastingNote_es || raw.sommelierTastingNote
        : raw.sommelierTastingNote) ||
    (preset
      ? tr(preset.sommelierPt, preset.sommelierEn, preset.sommelierEs)
      : headline);

  const keyIngredient =
    (language === 'en'
      ? raw.keyIngredient_en || raw.keyIngredient
      : language === 'es'
        ? raw.keyIngredient_es || raw.keyIngredient
        : raw.keyIngredient) ||
    raw.ingredients?.[0] ||
    originMeta.leafLabel;

  const ingredients =
    Array.isArray(raw.ingredients) && raw.ingredients.length > 0
      ? raw.ingredients
      : [raw.type || originMeta.leafLabel, keyIngredient].filter(Boolean);

  return {
    id: raw.id || normId(raw.name),
    name: localizedName,
    categoryLabel: localizedCategory,
    imageUrl: raw.imageUrl || raw.image || '/assets/creamearlgrey-yC8DmIAI.jpg',
    originCountry: originMeta.countryLabel,
    leafLabel: originMeta.leafLabel,
    caffeineLabel: intensityMeta.caffeineLabel,
    intensityLabel: intensityMeta.intensityLabel,
    isDecaf: intensityMeta.isDecaf,
    headline,
    sensory,
    keyIngredient,
    ingredients,
    tempC,
    infusionTime,
    servingNote,
    temperaturesServed,
    foodPairings: parsedPairings,
    occasions,
    suitableAudience,
    serviceFormats,
    sommelierNote,
    dicaPro: resolveDicaProFromStorage(raw.id, localizedName),
    raw,
  };
}

export default function ComparadorBlendsModal({
  isOpen = false,
  onClose,
  blends = [],
  initialBlendAId = null,
  initialBlendBId = null,
  language = 'pt',
  cartaBlendIds = [],
  onAddBlendToCarta,
  onRequestSample,
}: ComparadorBlendsModalProps) {
  const localize = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const [fetchedProducts, setFetchedProducts] = useState<ComparableBlendInput[]>([]);
  const [selectedAId, setSelectedAId] = useState<string>('');
  const [selectedBId, setSelectedBId] = useState<string>('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  // Pull full catalog products if passed list has limited items or omit sensoryProfile
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const bridgeCatalog = (globalThis as any)?.__TALCHA_DASHBOARD_BRIDGE__?.catalog?.products;
    if (Array.isArray(bridgeCatalog) && bridgeCatalog.length > 0) {
      setFetchedProducts(bridgeCatalog);
      return;
    }
    fetch('/data/catalog.json', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.products) && data.products.length > 0) {
          setFetchedProducts(data.products);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Merge prop blends with full catalog enrichment so sensoryProfile & brewGuide are always rich
  const catalogList = useMemo<NormalizedComparableBlend[]>(() => {
    const mergedMap = new Map<string, ComparableBlendInput>();

    for (const p of fetchedProducts) {
      if (p?.id) mergedMap.set(normId(p.id), { ...p });
    }
    for (const b of blends) {
      if (!b) continue;
      const k = normId(b.id || b.name);
      const existing = mergedMap.get(k);
      if (existing) {
        mergedMap.set(k, {
          ...existing,
          ...b,
          sensoryProfile: {
            ...(existing.sensoryProfile || {}),
            ...(b.sensoryProfile || {}),
          },
          brewGuide: {
            ...(existing.brewGuide || {}),
            ...(b.brewGuide || {}),
          },
          foodPairings:
            Array.isArray(b.foodPairings) && b.foodPairings.length > 0
              ? b.foodPairings
              : existing.foodPairings,
          occasions:
            Array.isArray(b.occasions) && b.occasions.length > 0
              ? b.occasions
              : existing.occasions,
          serviceFormats:
            Array.isArray((b as any).serviceFormats) && (b as any).serviceFormats.length > 0
              ? (b as any).serviceFormats
              : existing.serviceFormats,
          imageUrl: b.imageUrl || b.image || existing.imageUrl,
        });
      } else {
        mergedMap.set(k, b);
      }
    }

    return Array.from(mergedMap.values()).map((item) =>
      normalizeComparableBlend(item, language)
    );
  }, [blends, fetchedProducts, language]);

  // Initialize / sync chosen IDs when modal opens
  useEffect(() => {
    if (!isOpen || catalogList.length < 2) return;

    const findMatchId = (candidate?: string | null): string => {
      if (!candidate) return '';
      const nc = normId(candidate);
      const found = catalogList.find(
        (b) => normId(b.id) === nc || normId(b.name) === nc
      );
      return found?.id || '';
    };

    const resolvedA = findMatchId(initialBlendAId) || catalogList[0].id;
    let resolvedB = findMatchId(initialBlendBId);
    if (!resolvedB || resolvedB === resolvedA) {
      const alt = catalogList.find((b) => b.id !== resolvedA);
      resolvedB = alt ? alt.id : catalogList[1].id;
    }

    setSelectedAId(resolvedA);
    setSelectedBId(resolvedB);
  }, [isOpen, initialBlendAId, initialBlendBId, catalogList]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const blendA = catalogList.find((b) => b.id === selectedAId) || catalogList[0];
  const blendB =
    catalogList.find((b) => b.id === selectedBId && b.id !== blendA?.id) ||
    catalogList.find((b) => b.id !== blendA?.id) ||
    catalogList[1];

  const handleSelectA = (nextId: string) => {
    if (nextId === blendB?.id && blendA) {
      setSelectedBId(blendA.id);
    }
    setSelectedAId(nextId);
  };

  const handleSelectB = (nextId: string) => {
    if (nextId === blendA?.id && blendB) {
      setSelectedAId(blendB.id);
    }
    setSelectedBId(nextId);
  };

  const handleSwapSides = () => {
    if (!blendA || !blendB) return;
    setSelectedAId(blendB.id);
    setSelectedBId(blendA.id);
  };

  const handleQuickAddCarta = (blend: NormalizedComparableBlend) => {
    onAddBlendToCarta?.(blend.raw);
    setJustAddedId(blend.id);
    setTimeout(() => {
      setJustAddedId((cur) => (cur === blend.id ? null : cur));
    }, 2400);
  };

  const sensoryRows: Array<{
    key: keyof SensoryScores;
    label: string;
    hint: string;
  }> = [
    {
      key: 'intensity',
      label: localize('Intensidade Geral', 'Overall Intensity', 'Intensidad General'),
      hint: localize('Presença aromática no salão', 'Aromatic presence', 'Presencia aromática'),
    },
    {
      key: 'body',
      label: localize('Corpo na Xícara', 'Cup Body', 'Cuerpo en Taza'),
      hint: localize('Estrutura tânica e textura', 'Tannic structure', 'Estructura en boca'),
    },
    {
      key: 'acidity',
      label: localize('Acidez & Vivacidade', 'Acidity & Brightness', 'Acidez & Vivacidad'),
      hint: localize('Notas cítricas ou frutadas', 'Citrus / fruit lift', 'Notas cítricas / frutales'),
    },
    {
      key: 'sweetness',
      label: localize('Doçura Natural', 'Natural Sweetness', 'Dulzor Natural'),
      hint: localize('Percepção doce sem açúcar', 'Perceived sweetness', 'Dulzor percibido'),
    },
    {
      key: 'freshness',
      label: localize('Frescor & Limpeza', 'Freshness & Finish', 'Frescor & Limpieza'),
      hint: localize('Capacidade de limpar o paladar', 'Palate-cleansing finish', 'Limpieza en boca'),
    },
  ];

  const renderSensoryDelta = (aVal: number, bVal: number) => {
    const diff = aVal - bVal;
    if (diff === 0) {
      return (
        <span className="text-[11px] font-medium text-[#70675A] dark:text-[#9E9589]">
          {localize('Equivalente', 'Equal', 'Equivalente')}
        </span>
      );
    }
    const leaderName = diff > 0 ? blendA?.name : blendB?.name;
    const absDiff = Math.abs(diff);
    return (
      <span
        className={`text-[11px] font-semibold tabular-nums ${
          diff > 0
            ? 'text-[#8B2635] dark:text-[#E88E9B]'
            : 'text-[#2E6B34] dark:text-[#76DB83]'
        }`}
      >
        {leaderName} +{absDiff}
      </span>
    );
  };

  return (
    <div
      id="comparador-blends-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparador-blends-title"
      className="fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-black/65 backdrop-blur-xs animate-fadeIn"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-5xl bg-[#FAF7F2] dark:bg-[#15120F] rounded-2xl border border-[#DFD2BF] dark:border-[#382F26] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[#E5DACB] dark:border-[#2E261F] bg-white dark:bg-[#1A1613] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#8B2635] text-white flex items-center justify-center shrink-0">
              <Columns2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B] block">
                {localize(
                  'Curadoria B2B · Comparação Técnica de Salão',
                  'B2B Curation · Side-by-Side Technical Comparison',
                  'Curaduría B2B · Comparación Técnica de Salón'
                )}
              </span>
              <h3
                id="comparador-blends-title"
                className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate"
              >
                {localize(
                  'Comparar Dois Blends Lado a Lado',
                  'Compare Two Blends Side by Side',
                  'Comparar Dos Blends Lado a Lado'
                )}
              </h3>
            </div>
          </div>

          <button
            id="btn-fechar-comparador-blends"
            type="button"
            onClick={onClose}
            aria-label={localize('Fechar comparador de blends', 'Close blend comparison', 'Cerrar comparador')}
            className="p-2 rounded-xl text-[#70675A] dark:text-[#A8A095] hover:bg-[#FAF7F2] dark:hover:bg-[#27211B] hover:text-[#1E1B18] dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky Selection Header Bar: Blend A vs Swap vs Blend B */}
        {blendA && blendB && (
          <div className="px-5 py-3.5 sm:px-6 border-b border-[#E5DACB] dark:border-[#2E261F] bg-[#FAF7F2] dark:bg-[#191512] shrink-0">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3">
              {/* Selector Blend A */}
              <div className="flex items-center gap-3 bg-white dark:bg-[#1E1A16] p-2.5 rounded-xl border border-[#8B2635]/35 dark:border-[#E88E9B]/35 min-w-0">
                <img
                  src={blendA.imageUrl}
                  alt={blendA.name}
                  className="w-12 h-12 rounded-lg object-cover border border-[#E5DACB] dark:border-[#352C23] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="comparador-select-blend-a"
                    className="block text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]"
                  >
                    {localize('Blend A · Referência', 'Blend A · First Pick', 'Blend A · Referencia')}
                  </label>
                  <select
                    id="comparador-select-blend-a"
                    value={blendA.id}
                    onChange={(ev) => handleSelectA(ev.target.value)}
                    className="w-full mt-0.5 bg-transparent font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none cursor-pointer truncate"
                  >
                    {catalogList.map((b) => (
                      <option key={`opt-a-${b.id}`} value={b.id} className="bg-white dark:bg-[#1E1A16] text-[#1E1B18] dark:text-[#FAF8F5]">
                        {b.name} ({b.originCountry})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Swap Button */}
              <div className="flex items-center justify-center">
                <button
                  id="btn-comparador-trocar-lados"
                  type="button"
                  onClick={handleSwapSides}
                  title={localize('Inverter lados A e B', 'Swap Blend A and B', 'Intercambiar lados')}
                  className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#382F26] bg-white dark:bg-[#221D18] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                  <span>{localize('Inverter', 'Swap', 'Invertir')}</span>
                </button>
              </div>

              {/* Selector Blend B */}
              <div className="flex items-center gap-3 bg-white dark:bg-[#1E1A16] p-2.5 rounded-xl border border-[#2E6B34]/40 dark:border-[#76DB83]/40 min-w-0">
                <img
                  src={blendB.imageUrl}
                  alt={blendB.name}
                  className="w-12 h-12 rounded-lg object-cover border border-[#E5DACB] dark:border-[#352C23] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="comparador-select-blend-b"
                    className="block text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#76DB83]"
                  >
                    {localize('Blend B · Comparado', 'Blend B · Second Pick', 'Blend B · Comparado')}
                  </label>
                  <select
                    id="comparador-select-blend-b"
                    value={blendB.id}
                    onChange={(ev) => handleSelectB(ev.target.value)}
                    className="w-full mt-0.5 bg-transparent font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none cursor-pointer truncate"
                  >
                    {catalogList.map((b) => (
                      <option key={`opt-b-${b.id}`} value={b.id} className="bg-white dark:bg-[#1E1A16] text-[#1E1B18] dark:text-[#FAF8F5]">
                        {b.name} ({b.originCountry})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Comparison Body */}
        {blendA && blendB ? (
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
            {/* Overview Column Headers + Metadata */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { item: blendA, side: 'A' as const, accent: '#8B2635', textCls: 'text-[#8B2635] dark:text-[#E88E9B]' },
                { item: blendB, side: 'B' as const, accent: '#2E6B34', textCls: 'text-[#2E6B34] dark:text-[#76DB83]' },
              ].map(({ item, side, textCls }) => {
                const inCarta = cartaBlendIds.some(
                  (cid) => normId(cid) === normId(item.id) || normId(cid) === normId(item.name)
                );
                const addedNow = justAddedId === item.id;
                return (
                  <div
                    key={`overview-${side}-${item.id}`}
                    className="rounded-xl border border-[#E5DACB] dark:border-[#322B23] bg-white dark:bg-[#1A1613] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className={`text-[10.5px] font-bold uppercase tracking-wider ${textCls}`}>
                          {localize(`Opção ${side}`, `Option ${side}`, `Opción ${side}`)} · {item.categoryLabel}
                        </span>
                        <h4 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 truncate">
                          {item.name}
                        </h4>
                        <p className="text-xs font-medium text-[#666056] dark:text-[#A8A095] mt-0.5">
                          {item.originCountry} · {item.leafLabel}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] whitespace-nowrap shrink-0 tabular-nums">
                        {localize('Intensidade', 'Intensity', 'Intensidad')} {item.sensory.intensity}/5
                      </span>
                    </div>

                    <p className="text-xs text-[#453F36] dark:text-[#CFC6B8] leading-relaxed">
                      {item.headline}
                    </p>

                    <p className="text-[11px] font-semibold text-[#5C554B] dark:text-[#B5AC9E]">
                      {item.caffeineLabel} · {localize('Ingrediente-chave:', 'Key note:', 'Ingrediente clave:')} {item.keyIngredient}
                    </p>

                    <div className="pt-2 border-t border-[#EFE7DA] dark:border-[#2C251E] flex flex-wrap items-center gap-2">
                      {onAddBlendToCarta && (
                        <button
                          type="button"
                          onClick={() => handleQuickAddCarta(item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            inCarta || addedNow
                              ? 'bg-[#2E6B34] text-white'
                              : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                          }`}
                        >
                          {inCarta || addedNow ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{localize('Na Carta', 'Added to Menu', 'En Carta')}</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>{localize('+ Incluir na Carta', '+ Add to Menu', '+ Incluir en Carta')}</span>
                            </>
                          )}
                        </button>
                      )}
                      {onRequestSample && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose?.();
                            onRequestSample(item.raw);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#221D18] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {localize('Solicitar Amostra', 'Request Sample', 'Pedir Muestra')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 1. PERFIL SENSORIAL */}
            <section
              aria-labelledby="cmp-heading-sensorial"
              className="rounded-xl border border-[#E5DACB] dark:border-[#322B23] bg-white dark:bg-[#1A1613] overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#EFE7DA] dark:border-[#2C251E] bg-[#FAF7F2] dark:bg-[#1E1A16] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                  <h5
                    id="cmp-heading-sensorial"
                    className="font-serif-editorial text-base sm:text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
                  >
                    {localize('1. Perfil Sensorial (Escala 1–5)', '1. Sensory Profile (1–5 Scale)', '1. Perfil Sensorial (Escala 1–5)')}
                  </h5>
                </div>
                <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A8A095] hidden sm:inline">
                  {blendA.name} vs {blendB.name}
                </span>
              </div>

              <div className="divide-y divide-[#EFE7DA] dark:divide-[#2C251E]">
                {sensoryRows.map((row) => {
                  const valA = blendA.sensory[row.key];
                  const valB = blendB.sensory[row.key];
                  return (
                    <div
                      key={row.key}
                      className="px-4 py-3 grid grid-cols-1 md:grid-cols-[200px_1fr_110px_1fr] items-center gap-2.5 md:gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                          {row.label}
                        </div>
                        <div className="text-[11px] text-[#70675A] dark:text-[#9E9589]">
                          {row.hint}
                        </div>
                      </div>

                      {/* Bar A */}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] w-8 tabular-nums shrink-0">
                          {valA}/5
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#EFE7DA] dark:bg-[#2A241E] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#8B2635] transition-all duration-300"
                            style={{ width: `${(valA / 5) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Delta Indicator */}
                      <div className="text-left md:text-center">
                        {renderSensoryDelta(valA, valB)}
                      </div>

                      {/* Bar B */}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11px] font-semibold text-[#2E6B34] dark:text-[#76DB83] w-8 tabular-nums shrink-0">
                          {valB}/5
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#EFE7DA] dark:bg-[#2A241E] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2E6B34] transition-all duration-300"
                            style={{ width: `${(valB / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Sommelier Notes & Botanical Composition Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#EFE7DA] dark:divide-[#2C251E]">
                  {[blendA, blendB].map((b, idx) => (
                    <div key={`sensory-text-${idx}-${b.id}`} className="p-4 space-y-2 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        <Leaf
                          className={`w-3.5 h-3.5 shrink-0 ${
                            idx === 0 ? 'text-[#8B2635] dark:text-[#E88E9B]' : 'text-[#2E6B34] dark:text-[#76DB83]'
                          }`}
                        />
                        <span>{localize('Notas do Sommelier & Botânicos', 'Sommelier Notes & Botanicals', 'Notas del Sommelier')}</span>
                      </div>
                      <p className="text-[#453F36] dark:text-[#CFC6B8] leading-relaxed">
                        {b.sommelierNote}
                      </p>
                      <p className="text-[11px] text-[#666056] dark:text-[#A8A095]">
                        <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize('Composição:', 'Composition:', 'Composición:')}
                        </strong>{' '}
                        {b.ingredients.join(' · ')}
                      </p>
                      <p className="text-[11px] text-[#666056] dark:text-[#A8A095]">
                        <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize('Cafeína & Origem:', 'Caffeine & Origin:', 'Cafeína y Origen:')}
                        </strong>{' '}
                        {b.caffeineLabel} · {b.originCountry} ({b.leafLabel})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 2. TEMPO DE INFUSÃO & RITUAL DE BANCADA */}
            <section
              aria-labelledby="cmp-heading-infusao"
              className="rounded-xl border border-[#E5DACB] dark:border-[#322B23] bg-white dark:bg-[#1A1613] overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#EFE7DA] dark:border-[#2C251E] bg-[#FAF7F2] dark:bg-[#1E1A16] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                <h5
                  id="cmp-heading-infusao"
                  className="font-serif-editorial text-base sm:text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
                >
                  {localize('2. Tempo de Infusão & Protocolo de Bancada', '2. Steeping Time & Barista Protocol', '2. Tiempo de Infusión y Protocolo')}
                </h5>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#EFE7DA] dark:divide-[#2C251E]">
                {[blendA, blendB].map((b, idx) => (
                  <div key={`brew-${idx}-${b.id}`} className="p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#F2ECE2] dark:border-[#2A241E]">
                      <div>
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#9E9589] flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#8B2635] dark:text-[#E88E9B]" />
                          {localize('Tempo de Infusão', 'Steeping Time', 'Tiempo de Infusión')}
                        </span>
                        <p className="text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 tabular-nums">
                          {b.infusionTime}
                        </p>
                      </div>

                      <div>
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#9E9589] flex items-center gap-1">
                          <Thermometer className="w-3 h-3 text-[#C68A36]" />
                          {localize('Temperatura da Água', 'Water Temperature', 'Temperatura del Agua')}
                        </span>
                        <p className="text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 tabular-nums">
                          {b.tempC}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <p className="text-[#453F36] dark:text-[#CFC6B8] leading-relaxed">
                        <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize('Conduta no preparo:', 'Prep guidance:', 'Guía de servicio:')}
                        </strong>{' '}
                        {b.servingNote}
                      </p>

                      <p className="text-[11px] text-[#666056] dark:text-[#A8A095] flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#C68A36] shrink-0" />
                        <span>
                          <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                            {localize('Temperaturas de serviço:', 'Serving temps:', 'Temperaturas:')}
                          </strong>{' '}
                          {b.temperaturesServed.join(' · ')}
                        </span>
                      </p>

                      <p className="text-[11px] text-[#666056] dark:text-[#A8A095] flex items-center gap-1.5">
                        <Coffee className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                        <span>
                          <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                            {localize('Formatos B2B:', 'B2B Formats:', 'Formatos B2B:')}
                          </strong>{' '}
                          {b.serviceFormats.join(' · ')}
                        </span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. HARMONIZAÇÃO NO SALÃO */}
            <section
              aria-labelledby="cmp-heading-harmonizacao"
              className="rounded-xl border border-[#E5DACB] dark:border-[#322B23] bg-white dark:bg-[#1A1613] overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#EFE7DA] dark:border-[#2C251E] bg-[#FAF7F2] dark:bg-[#1E1A16] flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#2E6B34] dark:text-[#76DB83] shrink-0" />
                <h5
                  id="cmp-heading-harmonizacao"
                  className="font-serif-editorial text-base sm:text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]"
                >
                  {localize('3. Harmonização no Salão & Momentos de Serviço', '3. Dining Room Pairing & Service Moments', '3. Maridaje en Salón y Momentos de Servicio')}
                </h5>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#EFE7DA] dark:divide-[#2C251E]">
                {[blendA, blendB].map((b, idx) => (
                  <div key={`pairing-${idx}-${b.id}`} className="p-4 space-y-3 text-xs">
                    <div>
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#9E9589] block mb-1.5">
                        {localize('Pratos & Confeitaria Recomendados', 'Recommended Food Pairings', 'Maridajes Recomendados')}
                      </span>
                      <ul className="space-y-1 text-[#1E1B18] dark:text-[#FAF8F5]">
                        {b.foodPairings.slice(0, 5).map((pairing) => (
                          <li key={pairing} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                                idx === 0 ? 'bg-[#8B2635]' : 'bg-[#2E6B34]'
                              }`}
                            />
                            <span>{pairing}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-2.5 border-t border-[#F2ECE2] dark:border-[#2A241E] space-y-1.5 text-[11px] text-[#5C554B] dark:text-[#C2B8AA]">
                      <p>
                        <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize('Ocasiões no salão:', 'Salon occasions:', 'Ocasiones en salón:')}
                        </strong>{' '}
                        <span className="capitalize">{b.occasions.join(' · ')}</span>
                      </p>
                      <p>
                        <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                          {localize('Perfil de hóspede/cliente:', 'Target guests:', 'Público ideal:')}
                        </strong>{' '}
                        <span>{b.suitableAudience.slice(0, 4).join(' · ')}</span>
                      </p>
                      {b.dicaPro && (
                        <p className="text-[#8B2635] dark:text-[#F3D78E] font-medium pt-1">
                          <strong>{localize('Dica Pro salva:', 'Saved Pro Tip:', 'Tip Pro:')}</strong>{' '}
                          {b.dicaPro}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-[#666056] dark:text-[#A8A095]">
            {localize(
              'Selecione ao menos dois blends disponíveis para comparar lado a lado.',
              'Select at least two blends to compare side by side.',
              'Selecciona al menos dos blends para comparar.'
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 sm:px-6 border-t border-[#E5DACB] dark:border-[#2E261F] bg-white dark:bg-[#1A1613] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-[#666056] dark:text-[#A8A095]">
            {localize(
              'Use a comparação lado a lado para equilibrar níveis de cafeína, tempo de extração e harmonização em toda a carta.',
              'Use side-by-side comparison to balance caffeine levels, steep speed and table pairings across your tea menu.',
              'Usa la comparación para equilibrar cafeína, tiempos de infusión y maridajes.'
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#221E19] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {localize('Fechar Comparação', 'Close Comparison', 'Cerrar Comparación')}
          </button>
        </div>
      </div>
    </div>
  );
}
