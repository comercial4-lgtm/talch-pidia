/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Thermometer,
  PackagePlus,
  Sparkles,
  ExternalLink,
  Check,
  Search,
  X,
  Plus,
  Mic,
  MicOff,
  WifiOff,
  RefreshCw,
  BellRing,
  Calendar,
  Columns2,
} from 'lucide-react';
import BlendImageOptimized from './BlendImageOptimized';
import ComparadorBlendsModal from './ComparadorBlendsModal';
import SommelierBlendNotesPanel from './SommelierBlendNotesPanel';
import { recordStockReplenishmentOrder } from './HistoricoPedidosDashboard';
import {
  subscribeSeasonalCatalog,
  type SeasonalBlendWindow,
} from '../services/seasonalRemindersService';
import {
  registerBlendPushReminderTrigger,
  resolveBlendSeasonalityMonth,
  subscribeLembretesPush,
  type LembretePushRecord,
  type ResolvedBlendSeasonality,
} from '../services/lembretesPushService';
import {
  inspectOfflineCacheStatus,
  loadOfflineCatalogData,
  saveOfflineCatalogData,
  syncCatalogAndImagesToServiceWorker,
  useOnlineStatus,
  type OfflineCacheStatus,
} from '../utils/offlineCatalogService';
import {
  createVoiceSearchController,
  isVoiceSearchSupported,
  type VoiceRecognitionController,
} from '../utils/voiceCatalogSearch';
import {
  COUNTRY_ORIGIN_FILTER_OPTIONS,
  LEAF_TYPE_FILTER_OPTIONS,
  matchesCountryOriginFilter,
  matchesLeafTypeFilter,
  matchesOriginLeafFilter,
  resolveBlendOriginLeaf,
  type CountryOriginFilterId,
  type LeafTypeFilterId,
  type OriginLeafFilterId,
} from '../utils/blendOriginLeaf';
import {
  CAFFEINE_INTENSITY_FILTER_OPTIONS,
  CAFFEINE_LEVEL_FILTER_OPTIONS,
  matchesCaffeineIntensityFilter,
  matchesCaffeineLevelFilter,
  resolveBlendCaffeineIntensity,
  type CaffeineIntensityFilterId,
  type CaffeineLevelFilterId,
} from '../utils/blendCaffeineIntensity';

export interface CatalogBlendItem {
  id: string;
  name: string;
  name_en?: string;
  name_es?: string;
  category: string;
  caffeine?: string;
  profileHeadline?: string;
  profileHeadline_en?: string;
  profileHeadline_es?: string;
  keyIngredient?: string;
  keyIngredient_en?: string;
  keyIngredient_es?: string;
  ingredients?: string[];
  foodPairings?: string[];
  occasions?: string[];
  factHighlights?: string[];
  sommelierTastingNote?: string;
  benefits?: string[];
  suitableAudience?: string[];
  temperature?: string[];
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
    servingNote?: string;
  };
  isCoreBlends?: boolean;
  sensoryProfile?: {
    intensity?: number;
  };
  imageUrl?: string;
  image?: string;
}

export type CatalogBenefitFilterId =
  | 'all'
  | 'digestivo'
  | 'calmante'
  | 'foco_energia'
  | 'imunidade'
  | 'detox'
  | 'sem_cafeina';

export interface BlendBenefitProfile {
  matchedIds: CatalogBenefitFilterId[];
  labels: string[];
  searchKeywords: string;
}

export interface BlendAvailabilityMeta {
  status: 'available' | 'limited' | 'seasonal_quota';
  label: string;
  textClass: string;
  dotColorClass: string;
}

export const CATALOG_BENEFIT_OPTIONS: ReadonlyArray<{
  id: CatalogBenefitFilterId;
  pt: string;
  en: string;
  es: string;
}> = [
  { id: 'all', pt: 'Todos os Benefícios', en: 'All Benefits', es: 'Todos los Beneficios' },
  { id: 'digestivo', pt: 'Digestivo & Pós-refeição', en: 'Digestive', es: 'Digestivo' },
  { id: 'calmante', pt: 'Calmante & Sono', en: 'Calming & Sleep', es: 'Calmante y Sueño' },
  { id: 'foco_energia', pt: 'Foco & Energia', en: 'Focus & Energy', es: 'Enfoque y Energía' },
  { id: 'imunidade', pt: 'Imunidade & Antioxidantes', en: 'Immunity & Antioxidants', es: 'Inmunidad y Antioxidantes' },
  { id: 'detox', pt: 'Detox & Anti-inflamatório', en: 'Detox & Anti-inflammatory', es: 'Detox y Antiinflamatorio' },
  { id: 'sem_cafeina', pt: '100% Sem Cafeína', en: 'Caffeine-Free', es: 'Sin Cafeína' },
];

export function normalizeBlendSearch(val: unknown): string {
  return String(val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getBlendBenefitProfile(
  blend: CatalogBlendItem,
  language: 'pt' | 'en' | 'es' = 'pt'
): BlendBenefitProfile {
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const text = normalizeBlendSearch(
    [
      blend.id,
      blend.name,
      blend.category,
      blend.caffeine,
      blend.profileHeadline,
      blend.keyIngredient,
      blend.sommelierTastingNote,
      blend.brewGuide?.servingNote,
      ...(Array.isArray(blend.ingredients) ? blend.ingredients : []),
      ...(Array.isArray(blend.occasions) ? blend.occasions : []),
      ...(Array.isArray(blend.factHighlights) ? blend.factHighlights : []),
      ...(Array.isArray(blend.benefits) ? blend.benefits : []),
    ].join(' ')
  );

  const matchedIds: CatalogBenefitFilterId[] = [];
  const labels: string[] = [];
  const kwParts: string[] = [];

  const isDigestive =
    text.includes('digestiv') ||
    text.includes('pos-refeicao') ||
    text.includes('gengibre') ||
    text.includes('hortela') ||
    text.includes('menta') ||
    text.includes('erva-doce') ||
    text.includes('cardamomo') ||
    text.includes('limpa o paladar') ||
    text.includes('estomago');
  if (isDigestive) {
    matchedIds.push('digestivo');
    labels.push(tr('Digestivo', 'Digestive', 'Digestivo'));
    kwParts.push('digestivo digestivos digestao pos refeicao estomago leveza gastrica');
  }

  const isCalming =
    text.includes('sono') ||
    text.includes('calm') ||
    text.includes('relax') ||
    text.includes('camomila') ||
    text.includes('melissa') ||
    text.includes('lavanda') ||
    text.includes('noturno') ||
    text.includes('conforto') ||
    text.includes('aconcheg') ||
    text.includes('equilibrio');
  if (isCalming) {
    matchedIds.push('calmante');
    labels.push(tr('Calmante & Sono', 'Calming & Sleep', 'Calmante y Sueño'));
    kwParts.push('calmante calmantes sono dormir relaxante relaxantes relaxamento antiestresse noturno conforto');
  }

  const isFocusOrEnergy =
    text.includes('foco') ||
    text.includes('concentra') ||
    text.includes('energia') ||
    text.includes('disposicao') ||
    text.includes('l-teanina') ||
    text.includes('ginkgo') ||
    text.includes('alecrim') ||
    text.includes('guarana') ||
    text.includes('com cafeina') ||
    text.includes('cafeina moderada');
  if (isFocusOrEnergy) {
    matchedIds.push('foco_energia');
    labels.push(tr('Foco & Energia', 'Focus & Energy', 'Enfoque y Energía'));
    kwParts.push('foco concentracao clareza mental energia energetico energeticos disposicao vitalidade estimulante l-teanina');
  }

  const isImmunityOrAntioxidant =
    text.includes('imunidade') ||
    text.includes('equinacea') ||
    text.includes('sabugueiro') ||
    text.includes('antioxidant') ||
    text.includes('hibisco') ||
    text.includes('frutas vermelhas') ||
    text.includes('cha verde');
  if (isImmunityOrAntioxidant) {
    matchedIds.push('imunidade');
    labels.push(tr('Imunidade & Antioxidante', 'Immunity & Antioxidant', 'Inmunidad y Antioxidante'));
    kwParts.push('imunidade antioxidante antioxidantes vitamina protecao imunologico polifenois');
  }

  const isDetoxOrAntiInflam =
    text.includes('detox') ||
    text.includes('desinflama') ||
    text.includes('curcuma') ||
    text.includes('pimenta') ||
    text.includes('especiaria') ||
    text.includes('leveza') ||
    text.includes('baixa caloria');
  if (isDetoxOrAntiInflam) {
    matchedIds.push('detox');
    labels.push(tr('Detox & Anti-inflamatório', 'Detox & Anti-inflammatory', 'Detox y Antiinflamatorio'));
    kwParts.push('detox antiinflamatorio antiinflamatorios anti-inflamatorio termogenico purificante baixa caloria');
  }

  const isCaffeineFree =
    text.includes('sem cafeina') ||
    text.includes('livre de cafeina') ||
    text.includes('zero cafeina');
  if (isCaffeineFree) {
    matchedIds.push('sem_cafeina');
    labels.push(tr('Sem Cafeína', 'Caffeine-Free', 'Sin Cafeína'));
    kwParts.push('sem cafeina zero cafeina descafeinado infusao noturna');
  }

  return {
    matchedIds,
    labels: Array.from(new Set(labels)).slice(0, 3),
    searchKeywords: kwParts.join(' '),
  };
}

export function getBlendAvailabilityMeta(
  blendId: string,
  localize: (pt: string, en?: string, es?: string) => string
): BlendAvailabilityMeta {
  if (blendId === 'doce-amendoa') {
    return {
      status: 'limited',
      label: localize('Safra Limitada', 'Limited Harvest', 'Cosecha Limitada'),
      textClass: 'text-[#8F5F14] dark:text-[#F2C374]',
      dotColorClass: 'bg-[#C68A36]',
    };
  }
  if (blendId === 'cherry-rose') {
    return {
      status: 'limited',
      label: localize('Lote Restrito', 'Restricted Batch', 'Lote Restringido'),
      textClass: 'text-[#8F5F14] dark:text-[#F2C374]',
      dotColorClass: 'bg-[#C68A36]',
    };
  }
  if (blendId === 'vermelho-intenso') {
    return {
      status: 'seasonal_quota',
      label: localize('Alta Demanda B2B', 'High Demand B2B', 'Alta Demanda B2B'),
      textClass: 'text-[#8F5F14] dark:text-[#F2C374]',
      dotColorClass: 'bg-[#C68A36]',
    };
  }
  return {
    status: 'available',
    label: localize('Pronta Entrega', 'In Stock', 'Disponible'),
    textClass: 'text-[#235428] dark:text-[#7FE08A]',
    dotColorClass: 'bg-[#2E6B34]',
  };
}

export function getCatalogLineForBlend(blend: CatalogBlendItem): 'core' | 'rtd' | 'longevidade' {
  const cat = normalizeBlendSearch(blend.category);
  const id = normalizeBlendSearch(blend.id);
  if (id.startsWith('rtd-') || cat.includes('pronto')) return 'rtd';
  if (id.startsWith('long-') || cat.includes('longevidade')) return 'longevidade';
  return 'core';
}

export function resolveLocalizedBlend(
  blend: CatalogBlendItem,
  language: 'pt' | 'en' | 'es'
): CatalogBlendItem {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  if (bridge?.catalog?.localizeProduct) {
    try {
      return bridge.catalog.localizeProduct(blend, language) || blend;
    } catch {
      return blend;
    }
  }
  if (language === 'en') {
    return {
      ...blend,
      name: blend.name_en || blend.name,
      profileHeadline: blend.profileHeadline_en || blend.profileHeadline,
      keyIngredient: blend.keyIngredient_en || blend.keyIngredient,
    };
  }
  if (language === 'es') {
    return {
      ...blend,
      name: blend.name_es || blend.name,
      profileHeadline: blend.profileHeadline_es || blend.profileHeadline,
      keyIngredient: blend.keyIngredient_es || blend.keyIngredient,
    };
  }
  return blend;
}

export function resolveLocalizedCategory(
  rawCategory: string,
  language: 'pt' | 'en' | 'es'
): string {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  if (bridge?.catalog?.localizeCategory) {
    try {
      return bridge.catalog.localizeCategory(rawCategory, language) || rawCategory;
    } catch {
      return rawCategory;
    }
  }
  return rawCategory;
}

export function filterCatalogBlends(
  products: CatalogBlendItem[],
  query: string,
  language: 'pt' | 'en' | 'es' = 'pt',
  lineFilter: 'all' | 'core' | 'rtd' | 'longevidade' = 'all',
  availabilityFilter: 'all' | 'available' | 'limited' = 'all',
  benefitFilter: CatalogBenefitFilterId = 'all',
  originFilter: 'all' | OriginLeafFilterId = 'all',
  caffeineIntensityFilter: 'all' | CaffeineIntensityFilterId = 'all',
  countryFilter: 'all' | CountryOriginFilterId = 'all',
  leafTypeFilter: 'all' | LeafTypeFilterId = 'all',
  caffeineLevelFilter: 'all' | CaffeineLevelFilterId = 'all'
): CatalogBlendItem[] {
  const tokens = normalizeBlendSearch(query).split(/\s+/).filter(Boolean);
  const localize = (pt: string, en?: string, es?: string) =>
    language === 'en' ? en ?? pt : language === 'es' ? es ?? pt : pt;

  return products.filter((raw) => {
    if (lineFilter !== 'all' && getCatalogLineForBlend(raw) !== lineFilter) return false;
    if (!matchesOriginLeafFilter(raw, originFilter)) return false;
    if (!matchesCountryOriginFilter(raw, countryFilter)) return false;
    if (!matchesLeafTypeFilter(raw, leafTypeFilter)) return false;
    if (!matchesCaffeineIntensityFilter(raw, caffeineIntensityFilter)) return false;
    if (!matchesCaffeineLevelFilter(raw, caffeineLevelFilter)) return false;
    const avail = getBlendAvailabilityMeta(raw.id, localize);
    if (availabilityFilter === 'available' && avail.status !== 'available') return false;
    if (availabilityFilter === 'limited' && avail.status === 'available') return false;

    const benefitProfile = getBlendBenefitProfile(raw, language);
    if (benefitFilter !== 'all' && !benefitProfile.matchedIds.includes(benefitFilter)) {
      return false;
    }

    if (tokens.length === 0) return true;
    const loc = resolveLocalizedBlend(raw, language);
    const originMeta = resolveBlendOriginLeaf(raw, language);
    const intensityMeta = resolveBlendCaffeineIntensity(raw, language);
    const haystack = normalizeBlendSearch(
      [
        raw.id,
        raw.name,
        loc.name,
        raw.category,
        resolveLocalizedCategory(raw.category, language),
        raw.caffeine,
        raw.profileHeadline,
        loc.profileHeadline,
        raw.keyIngredient,
        loc.keyIngredient,
        raw.sommelierTastingNote,
        originMeta.countryLabel,
        originMeta.leafLabel,
        originMeta.leafTypeLabel,
        originMeta.searchKeywords,
        intensityMeta.intensityLabel,
        intensityMeta.caffeineLabel,
        intensityMeta.searchKeywords,
        ...(Array.isArray(raw.ingredients) ? raw.ingredients : []),
        ...(Array.isArray(loc.ingredients) ? loc.ingredients : []),
        ...(Array.isArray(raw.foodPairings) ? raw.foodPairings : []),
        ...(Array.isArray(raw.occasions) ? raw.occasions : []),
        ...(Array.isArray(raw.factHighlights) ? raw.factHighlights : []),
        ...(Array.isArray(raw.benefits) ? raw.benefits : []),
        raw.brewGuide?.tempC,
        raw.brewGuide?.infusionTime,
        raw.brewGuide?.servingNote,
        benefitProfile.labels.join(' '),
        benefitProfile.searchKeywords,
        avail.label,
      ].join(' ')
    );

    return tokens.every((tok) => haystack.includes(tok));
  });
}

export const FALLBACK_CATALOG_BLENDS: CatalogBlendItem[] = [
  {
    id: 'earl-grey',
    name: 'Earl Grey',
    category: 'chá preto',
    caffeine: 'com cafeína',
    profileHeadline: 'Encorpado, cítrico e atemporal',
    keyIngredient: 'Óleo natural de bergamota',
    ingredients: ['Chá preto do Ceilão', 'Óleo natural de bergamota'],
    foodPairings: ['Pães artesanais', 'Queijos amarelos e curados', 'Confeitaria clássica'],
    factHighlights: ['Teor de cafeína natural que confere foco matinal e energia'],
    brewGuide: { tempC: '95°C', infusionTime: '3 a 4 min' },
    imageUrl: '/assets/creamearlgrey-yC8DmIAI.jpg',
  },
  {
    id: 'cherry-rose',
    name: 'Cherry Rose',
    category: 'chá verde',
    caffeine: 'cafeína moderada',
    profileHeadline: 'Suave, floral e levemente adocicado',
    keyIngredient: 'Pétalas de rosa e toque de cereja',
    ingredients: ['Chá verde selecionado', 'Pétalas de rosa', 'Aroma natural de cereja'],
    foodPairings: ['Croissants folhados', 'Frutas vermelhas', 'Salmão defumado'],
    factHighlights: ['Rico em antioxidantes e L-teanina para foco suave e equilíbrio'],
    brewGuide: { tempC: '75°C', infusionTime: '2 a 3 min' },
    imageUrl: '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
  },
  {
    id: 'doce-amendoa',
    name: 'Doce Amêndoa',
    category: 'infusão',
    caffeine: 'sem cafeína',
    profileHeadline: 'Aconchegante, frutado e sobremesa na xícara',
    keyIngredient: 'Maçã, amêndoas e canela',
    ingredients: ['Maçã desidratada', 'Amêndoas laminadas', 'Canela', 'Beterraba natural'],
    foodPairings: ['Tortas de maçã', 'Fondues', 'Pudim de leite'],
    factHighlights: ['100% sem cafeína, conforto sensorial e noturno'],
    brewGuide: { tempC: '100°C', infusionTime: '5 a 8 min' },
    imageUrl: '/assets/doceamendoa-BlMYaqBT.jpg',
  },
  {
    id: 'gengibre-fresh',
    name: 'Gengibre Fresh',
    category: 'infusão',
    caffeine: 'sem cafeína',
    profileHeadline: 'Vibrante, digestivo e aromático',
    keyIngredient: 'Gengibre, capim-limão e hortelã',
    ingredients: ['Gengibre aromático', 'Capim-limão', 'Hortelã', 'Pimenta-rosa'],
    foodPairings: ['Culinária asiática', 'Ceviches', 'Pós-refeição'],
    factHighlights: ['Ervas digestivas, ação termogênica suave e refrescante'],
    brewGuide: { tempC: '100°C', infusionTime: '5 a 6 min' },
    imageUrl: '/assets/infusaofrescor-DEKs3cbB.jpg',
  },
  {
    id: 'rooibos-equilibrio',
    name: 'Rooibos Equilíbrio',
    category: 'rooibos',
    caffeine: 'sem cafeína',
    profileHeadline: 'Refrescante, digestivo e equilibrado',
    keyIngredient: 'Rooibos sul-africano orgânico, erva-doce e menta',
    ingredients: ['Rooibos da África do Sul', 'Erva-doce', 'Folhas de menta', 'Calêndula'],
    foodPairings: ['Bolos especiados', 'Massas e risotos (digestivo)', 'Queijos macios'],
    factHighlights: ['Livre de cafeína e taninos, ideal para digestão pós-refeição'],
    brewGuide: { tempC: '95°C', infusionTime: '5 min' },
    imageUrl: '/assets/infusao-calmaria-talcha-DcWxjR94.jpg',
  },
  {
    id: 'vermelho-intenso',
    name: 'Vermelho Intenso',
    category: 'infusão',
    caffeine: 'sem cafeína',
    profileHeadline: 'Rubi brilhante, frutado e rico em antioxidantes',
    keyIngredient: 'Hibisco e frutas vermelhas',
    ingredients: ['Hibisco', 'Maçã', 'Framboesa', 'Morango'],
    foodPairings: ['Iced teas autorais', 'Brunch', 'Confeitaria cítrica'],
    factHighlights: ['Zero cafeína, ação antioxidante e refrescante'],
    brewGuide: { tempC: '100°C', infusionTime: '5 a 7 min' },
    imageUrl: '/assets/vermelho-intenso-talcha-BCZZNWYz.jpg',
  },
  {
    id: 'long-foco',
    name: 'Foco',
    category: 'linha longevidade',
    caffeine: 'com cafeína',
    profileHeadline: 'Clareza e concentração mental',
    keyIngredient: 'Chá verde da China com alecrim e ginkgo',
    ingredients: ['Chá verde', 'Alecrim', 'Ginkgo biloba', 'Casca de limão'],
    foodPairings: ['Castanhas', 'Frutas desidratadas', 'Snacks de foco'],
    factHighlights: ['Com cafeína natural de liberação lenta e L-teanina'],
    brewGuide: { tempC: '80°C', infusionTime: '3 min' },
    isCoreBlends: false,
    imageUrl: '/assets/infusaofrescor-DEKs3cbB.jpg',
  },
];

export interface CatalogoBlendsDashboardSectionProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  searchQuery?: string;
  onClearSearch?: () => void;
  language?: 'pt' | 'en' | 'es';
  establishmentName?: string;
  requesterName?: string;
  compact?: boolean;
  products?: CatalogBlendItem[];
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
  onOpenLeadModal?: (interestType?: string, recommendedTeaName?: string) => void;
  onOpenFullCatalog?: (query?: string, lineTab?: 'core' | 'rtd' | 'longevidade') => void;
  onAddToCarta?: (blend: CatalogBlendItem) => void;
}

export const CatalogoBlendsDashboardSection: React.FC<CatalogoBlendsDashboardSectionProps> = ({
  uid,
  emailVerified = false,
  isAdmin = false,
  searchQuery = '',
  onClearSearch,
  language = 'pt',
  establishmentName,
  requesterName,
  compact = false,
  products: externalProducts,
  onStatusFeedback,
  onOpenLeadModal,
  onOpenFullCatalog,
  onAddToCarta,
}) => {
  const localize = (pt: string, en?: string, es?: string) => {
    if (language === 'en') return en ?? pt;
    if (language === 'es') return es ?? pt;
    return pt;
  };

  const [fetchedProducts, setFetchedProducts] = useState<CatalogBlendItem[]>(() => {
    const cached = loadOfflineCatalogData();
    return Array.isArray(cached?.products) ? cached.products : [];
  });
  const [localSearchQuery, setLocalSearchQuery] = useState<string>(searchQuery);
  const [lineFilter, setLineFilter] = useState<'all' | 'core' | 'rtd' | 'longevidade'>('all');
  const [benefitFilter, setBenefitFilter] = useState<CatalogBenefitFilterId>('all');
  const [countryFilter, setCountryFilter] = useState<'all' | CountryOriginFilterId>('all');
  const [leafTypeFilter, setLeafTypeFilter] = useState<'all' | LeafTypeFilterId>('all');
  const [caffeineIntensityFilter, setCaffeineIntensityFilter] = useState<
    'all' | CaffeineIntensityFilterId
  >('all');
  const [caffeineLevelFilter, setCaffeineLevelFilter] = useState<'all' | CaffeineLevelFilterId>(
    'all'
  );
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'limited'>('all');
  const [orderingBlendId, setOrderingBlendId] = useState<string | null>(null);
  const [orderedBlendId, setOrderedBlendId] = useState<string | null>(null);
  const [addedCartaBlendId, setAddedCartaBlendId] = useState<string | null>(null);
  const [registeringPushBlendId, setRegisteringPushBlendId] = useState<string | null>(null);
  const [justRegisteredPushBlendId, setJustRegisteredPushBlendId] = useState<string | null>(null);
  const [seasonalWindows, setSeasonalWindows] = useState<SeasonalBlendWindow[]>([]);
  const [lembretesPush, setLembretesPush] = useState<LembretePushRecord[]>([]);
  const [pushTriggerNotice, setPushTriggerNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [compareBlendIds, setCompareBlendIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const handleToggleCompareBlend = (blendId: string) => {
    setCompareBlendIds((prev) => {
      if (prev.includes(blendId)) {
        return prev.filter((id) => id !== blendId);
      }
      if (prev.length >= 2) {
        setCompareModalOpen(true);
        return [prev[1], blendId];
      }
      const next = [...prev, blendId];
      if (next.length === 2) {
        setCompareModalOpen(true);
      }
      return next;
    });
  };

  const isOnline = useOnlineStatus();
  const [offlineStatus, setOfflineStatus] = useState<OfflineCacheStatus | null>(null);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const voiceSupported = useMemo(() => isVoiceSearchSupported(), []);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceInterimText, setVoiceInterimText] = useState('');
  const [voiceErrorMsg, setVoiceErrorMsg] = useState('');
  const voiceControllerRef = useRef<VoiceRecognitionController | null>(null);

  useEffect(() => {
    setLocalSearchQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    return () => {
      voiceControllerRef.current?.abort();
      voiceControllerRef.current = null;
    };
  }, []);

  const bridgeProducts: CatalogBlendItem[] | undefined = useMemo(() => {
    const b = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
    return Array.isArray(b?.catalog?.products) && b.catalog.products.length > 0
      ? b.catalog.products
      : undefined;
  }, []);

  useEffect(() => {
    let active = true;
    inspectOfflineCacheStatus()
      .then((status) => {
        if (active) setOfflineStatus(status);
      })
      .catch(() => {});

    const onSwSync = () => {
      inspectOfflineCacheStatus()
        .then((status) => {
          if (active) setOfflineStatus(status);
        })
        .catch(() => {});
    };
    window.addEventListener('talcha_offline_cache_updated', onSwSync);

    if (!externalProducts?.length && !bridgeProducts?.length) {
      fetch('/data/catalog.json')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data || !Array.isArray(data.products)) return;
          setFetchedProducts(data.products);
          saveOfflineCatalogData(data);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      window.removeEventListener('talcha_offline_cache_updated', onSwSync);
    };
  }, [externalProducts, bridgeProducts]);

  const allProducts = useMemo(() => {
    if (externalProducts && externalProducts.length > 0) return externalProducts;
    if (bridgeProducts && bridgeProducts.length > 0) return bridgeProducts;
    if (fetchedProducts.length > 0) return fetchedProducts;
    return FALLBACK_CATALOG_BLENDS;
  }, [externalProducts, bridgeProducts, fetchedProducts]);

  useEffect(() => {
    if (allProducts.length > 0) {
      saveOfflineCatalogData({ products: allProducts });
    }
  }, [allProducts]);

  useEffect(() => {
    return subscribeSeasonalCatalog(allProducts, (windows) => {
      setSeasonalWindows(windows);
    });
  }, [allProducts]);

  useEffect(() => {
    return subscribeLembretesPush({
      uid,
      isAdmin,
      onUpdate: (items) => {
        setLembretesPush(items);
      },
      onError: () => {
        // Error context logged by handleLembreteFirestoreError
      },
    });
  }, [uid, isAdmin]);

  const lembretesByBlendId = useMemo(() => {
    const map = new Map<string, LembretePushRecord>();
    for (const item of lembretesPush) {
      if (item.blendId && !map.has(item.blendId)) {
        map.set(item.blendId, item);
      }
    }
    return map;
  }, [lembretesPush]);

  const activeQuery = localSearchQuery;

  const filteredBlends = useMemo(
    () =>
      filterCatalogBlends(
        allProducts,
        activeQuery,
        language,
        lineFilter,
        availabilityFilter,
        benefitFilter,
        'all',
        caffeineIntensityFilter,
        countryFilter,
        leafTypeFilter,
        caffeineLevelFilter
      ),
    [
      allProducts,
      activeQuery,
      language,
      lineFilter,
      availabilityFilter,
      benefitFilter,
      countryFilter,
      leafTypeFilter,
      caffeineIntensityFilter,
      caffeineLevelFilter,
    ]
  );

  const hasAnyFilter = Boolean(
    activeQuery.trim() ||
      lineFilter !== 'all' ||
      availabilityFilter !== 'all' ||
      benefitFilter !== 'all' ||
      countryFilter !== 'all' ||
      leafTypeFilter !== 'all' ||
      caffeineIntensityFilter !== 'all' ||
      caffeineLevelFilter !== 'all'
  );

  const visibleBlends = useMemo(() => {
    if (compact && !hasAnyFilter) {
      return filteredBlends.slice(0, 6);
    }
    return filteredBlends;
  }, [filteredBlends, compact, hasAnyFilter]);

  const handleResetFilters = () => {
    setLocalSearchQuery('');
    setLineFilter('all');
    setBenefitFilter('all');
    setCountryFilter('all');
    setLeafTypeFilter('all');
    setCaffeineIntensityFilter('all');
    setCaffeineLevelFilter('all');
    setAvailabilityFilter('all');
    setVoiceInterimText('');
    setVoiceErrorMsg('');
    onClearSearch?.();
  };

  const handleSyncOfflineCatalog = async () => {
    if (syncingOffline) return;
    setSyncingOffline(true);
    try {
      const next = await syncCatalogAndImagesToServiceWorker(allProducts);
      setOfflineStatus(next);
      onStatusFeedback?.(
        'success',
        localize(
          `Catálogo e imagens de ${allProducts.length} blends salvos em cache para uso offline.`,
          `Catalog and images for ${allProducts.length} blends cached for offline access.`,
          `Catálogo e imágenes de ${allProducts.length} blends guardados en caché offline.`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize(
          'Não foi possível atualizar o cache offline agora.',
          'Could not refresh offline cache right now.',
          'No se pudo actualizar la caché offline.'
        )
      );
    } finally {
      setSyncingOffline(false);
    }
  };

  const handleToggleVoiceSearch = () => {
    setVoiceErrorMsg('');
    if (!voiceSupported) {
      setVoiceErrorMsg(
        localize(
          'Reconhecimento de voz não suportado neste navegador. Use Chrome, Edge ou Safari recente.',
          'Voice recognition is not supported in this browser. Try recent Chrome, Edge, or Safari.',
          'El reconocimiento de voz no es compatible con este navegador.'
        )
      );
      return;
    }

    if (isListeningVoice) {
      voiceControllerRef.current?.stop();
      setIsListeningVoice(false);
      setVoiceInterimText('');
      return;
    }

    voiceControllerRef.current?.abort();
    const controller = createVoiceSearchController({
      language,
      onStart: () => {
        setIsListeningVoice(true);
        setVoiceInterimText('');
        setVoiceErrorMsg('');
      },
      onInterim: (interim) => {
        setVoiceInterimText(interim);
      },
      onResult: (parsed) => {
        setVoiceInterimText('');
        if (parsed.action === 'clear') {
          handleResetFilters();
          return;
        }
        setLocalSearchQuery(parsed.query);
        if (parsed.detectedBenefit && !parsed.query) {
          setBenefitFilter(parsed.detectedBenefit);
        } else if (parsed.detectedBenefit) {
          setBenefitFilter('all');
        }
        if (parsed.detectedTeaType === 'rtd' || parsed.detectedTeaType === 'longevidade') {
          setLineFilter(parsed.detectedTeaType);
        } else {
          setLineFilter('all');
        }
      },
      onError: (msg) => {
        setVoiceErrorMsg(msg);
      },
      onEnd: () => {
        setIsListeningVoice(false);
      },
    });

    if (controller) {
      voiceControllerRef.current = controller;
      controller.start();
    }
  };

  const handleAddBlendToCarta = (blend: CatalogBlendItem, displayName: string) => {
    try {
      const storageKey = 'talchapidia_carta_pending_add_ids_v1';
      const existingRaw = localStorage.getItem(storageKey);
      const existingIds: string[] = existingRaw ? JSON.parse(existingRaw) : [];
      if (!existingIds.includes(blend.id)) {
        localStorage.setItem(storageKey, JSON.stringify([...existingIds, blend.id]));
      }
      window.dispatchEvent(
        new CustomEvent('talcha_add_blend_to_carta', {
          detail: { blendId: blend.id, blendName: displayName, blend },
        })
      );
    } catch {
      // Ignore storage errors
    }
    if (onAddToCarta) {
      onAddToCarta(blend);
    }
    setAddedCartaBlendId(blend.id);
    setTimeout(() => {
      setAddedCartaBlendId((curr) => (curr === blend.id ? null : curr));
    }, 2500);
    onStatusFeedback?.(
      'success',
      localize(
        `"${displayName}" preparado para inclusão na sua Carta de Chás.`,
        `"${displayName}" queued for your Tea Menu.`,
        `"${displayName}" listo para incluir en tu Carta de Té.`
      )
    );
  };

  const handleQuickReplenish = async (blend: CatalogBlendItem, displayName: string) => {
    if (orderingBlendId) return;
    setOrderingBlendId(blend.id);
    try {
      const created = await recordStockReplenishmentOrder({
        establishmentName: establishmentName || 'Estabelecimento Parceiro',
        requesterName: requesterName || 'Parceiro B2B',
        blendNames: [displayName],
        totalTins: 4,
        priority: 'normal',
        channel: 'dashboard',
        notes: localize(
          `Reposição rápida via Catálogo no Dashboard (${displayName})`,
          `Quick reorder from Dashboard Catalog (${displayName})`,
          `Reposición rápida desde Catálogo del Panel (${displayName})`
        ),
      });
      setOrderedBlendId(blend.id);
      setTimeout(() => {
        setOrderedBlendId((curr) => (curr === blend.id ? null : curr));
      }, 3000);
      onStatusFeedback?.(
        'success',
        localize(
          `Solicitação ${created.orderNumber} para "${displayName}" adicionada ao Histórico de Pedidos.`,
          `Order ${created.orderNumber} for "${displayName}" added to Order History.`,
          `Solicitud ${created.orderNumber} para "${displayName}" agregada al Historial.`
        )
      );
    } catch (err: any) {
      onStatusFeedback?.(
        'error',
        err?.message ||
          localize(
            'Não foi possível registrar a reposição deste blend.',
            'Failed to submit replenishment request.',
            'No se pudo registrar la reposición.'
          )
      );
    } finally {
      setOrderingBlendId(null);
    }
  };

  const handleRegisterLembretePush = async (
    blend: CatalogBlendItem,
    displayName: string,
    seasonality: ResolvedBlendSeasonality
  ) => {
    if (registeringPushBlendId) return;
    setRegisteringPushBlendId(blend.id);
    setPushTriggerNotice(null);
    try {
      const created = await registerBlendPushReminderTrigger(
        {
          blendId: blend.id,
          blendName: displayName,
          mesSazonalidade: seasonality.mesSazonalidade,
          mesSazonalidadeNumero: seasonality.mesSazonalidadeNumero,
          periodoSazonal: seasonality.periodoSazonal,
          fcmTopic: seasonality.fcmTopic,
          triggerSource: 'dashboard_blend_card',
          establishmentName,
          seasonalWindows,
          blendMeta: {
            category: blend.category,
            benefits: blend.benefits,
            factHighlights: blend.factHighlights,
            profileHeadline: blend.profileHeadline,
            keyIngredient: blend.keyIngredient,
          },
        },
        {
          uid,
          emailVerified,
          isAdmin,
          establishmentName,
        }
      );

      setLembretesPush((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setJustRegisteredPushBlendId(blend.id);
      setTimeout(() => {
        setJustRegisteredPushBlendId((curr) => (curr === blend.id ? null : curr));
      }, 3200);

      const okMsg = localize(
        `Gatilho de "${displayName}" registrado em lembretes_push para ${created.mesSazonalidade} no Firebase Messaging.`,
        `FCM trigger for "${displayName}" saved in lembretes_push for ${created.mesSazonalidade}.`,
        `Disparador de "${displayName}" registrado en lembretes_push para ${created.mesSazonalidade}.`
      );
      setPushTriggerNotice({ type: 'success', text: okMsg });
      onStatusFeedback?.('success', okMsg);
    } catch (err: any) {
      const errMsg =
        err?.message && !String(err.message).startsWith('{')
          ? err.message
          : localize(
              'Não foi possível salvar em lembretes_push (verifique sua sessão Google verificada).',
              'Could not register push trigger in lembretes_push.',
              'No se pudo registrar el disparador en lembretes_push.'
            );
      setPushTriggerNotice({ type: 'error', text: errMsg });
      onStatusFeedback?.('error', errMsg);
    } finally {
      setRegisteringPushBlendId(null);
    }
  };

  return (
    <section
      id="dashboard-catalogo-blends-anchor"
      aria-labelledby="heading-catalogo-blends-dashboard"
      className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5"
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#2E6B34] dark:text-[#7FE08A]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {localize(
                'Portfólio Homologado B2B · Pronta Entrega',
                'B2B Approved Portfolio · Ready to Order',
                'Portafolio B2B Homologado'
              )}
            </span>
          </div>
          <h3
            id="heading-catalogo-blends-dashboard"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
          >
            {localize(
              'Catálogo de Blends Disponíveis',
              'Available Blends Catalog',
              'Catálogo de Blends Disponibles'
            )}
          </h3>
          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-0.5 tabular-nums">
            {hasAnyFilter
              ? localize(
                  `${filteredBlends.length} de ${allProducts.length} blends correspondem aos filtros aplicados.`,
                  `${filteredBlends.length} of ${allProducts.length} blends match your filters.`,
                  `${filteredBlends.length} de ${allProducts.length} blends coinciden.`
                )
              : localize(
                  `Explore ${allProducts.length} blends por nome ou benefício específico para montar a sua carta.`,
                  `Search ${allProducts.length} blends by name or specific benefits for your tea menu.`,
                  `Explora ${allProducts.length} blends por nombre o beneficio específico.`
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="dashboard-catalogo-comparar-btn"
            onClick={() => setCompareModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-[#8B2635]/40 bg-[#FAF5EE] dark:bg-[#231B1C] hover:bg-[#8B2635] hover:text-white text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] dark:hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Columns2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {compareBlendIds.length === 2
                ? localize('Comparar (2/2)', 'Compare (2/2)', 'Comparar (2/2)')
                : compareBlendIds.length === 1
                  ? localize('Comparar (1/2)', 'Compare (1/2)', 'Comparar (1/2)')
                  : localize('Comparar 2 Blends', 'Compare Blends', 'Comparar Blends')}
            </span>
          </button>

          <button
            type="button"
            id="dashboard-catalogo-offline-sync-btn"
            onClick={handleSyncOfflineCatalog}
            disabled={syncingOffline}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              !isOnline
                ? 'border-[#C68A36] bg-[#FFF8EB] dark:bg-[#2A2016] text-[#8F5F14] dark:text-[#F2C374]'
                : 'border-[#CFE3D2] dark:border-[#2C492E] bg-[#F4FAF5] dark:bg-[#19281B] text-[#235428] dark:text-[#7FE08A] hover:border-[#2E6B34]'
            }`}
          >
            {!isOnline ? (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncingOffline ? 'animate-spin' : ''}`} />
            )}
            <span>
              {!isOnline
                ? localize('Modo Offline · Cache Ativo', 'Offline Mode · Cached', 'Modo Offline · En Caché')
                : offlineStatus && offlineStatus.cachedImagesCount > 0
                  ? localize(
                      `Offline Pronto (${offlineStatus.cachedImagesCount} imgs)`,
                      `Offline Ready (${offlineStatus.cachedImagesCount} imgs)`,
                      `Offline Listo (${offlineStatus.cachedImagesCount} imgs)`
                    )
                  : localize('Salvar Catálogo Offline', 'Save Offline Cache', 'Guardar Offline')}
            </span>
          </button>

          {onOpenFullCatalog && (
            <button
              type="button"
              onClick={() => onOpenFullCatalog(activeQuery.trim())}
              className="px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
              <span>{localize('Abrir Catálogo Completo', 'Open Full Catalog', 'Abrir Catálogo Completo')}</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Search Input by Name, Benefits or Voice Command + Availability ─────── */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-[#8A8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="dashboard-catalogo-search-input"
              type="search"
              value={localSearchQuery}
              onChange={(e) => setLocalSearchQuery(e.target.value)}
              placeholder={localize(
                'Buscar chá por nome, benefício ou comando de voz (ex.: Cherry Rose, digestivo, sem cafeína)...',
                'Search tea by name, benefit or voice (e.g., Cherry Rose, digestive, sleep)...',
                'Buscar té por nombre, beneficio o comando de voz...'
              )}
              aria-label={localize(
                'Buscar chás no catálogo por nome, benefícios específicos ou comando de voz',
                'Search catalog teas by name, specific benefits or voice command',
                'Buscar tés por nombre, beneficios o voz'
              )}
              className="w-full min-h-[42px] pl-10 pr-28 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] placeholder-[#8A8275] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/40 focus:border-[#8B2635]"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {localSearchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearchQuery('');
                    onClearSearch?.();
                  }}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#6E6659] dark:text-[#C7BFB2] bg-white dark:bg-[#1A1613] border border-[#DFD2BF] dark:border-[#3A3027] hover:text-[#1E1B18] dark:hover:text-white cursor-pointer"
                >
                  {localize('Limpar', 'Clear', 'Limpiar')}
                </button>
              )}
              <button
                type="button"
                id="dashboard-catalogo-voice-btn"
                onClick={handleToggleVoiceSearch}
                aria-pressed={isListeningVoice}
                aria-label={
                  isListeningVoice
                    ? localize('Parar reconhecimento de voz', 'Stop voice recognition', 'Detener voz')
                    : localize('Buscar chás por comando de voz', 'Filter teas by voice command', 'Buscar tés por voz')
                }
                title={
                  isListeningVoice
                    ? localize('Parar escuta de voz', 'Stop listening', 'Detener escucha')
                    : localize('Filtrar por comando de voz (Web Speech)', 'Filter by voice command', 'Filtrar por voz')
                }
                className={`p-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  isListeningVoice
                    ? 'bg-[#8B2635] border-[#8B2635] text-white animate-pulse'
                    : 'bg-white dark:bg-[#1A1613] border-[#DFD2BF] dark:border-[#3A3027] text-[#8B2635] dark:text-[#E88E9B] hover:border-[#8B2635]'
                }`}
              >
                {isListeningVoice ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(
                  (e.target.value as 'all' | 'available' | 'limited') || 'all'
                )
              }
              aria-label={localize('Filtrar por disponibilidade', 'Filter by availability', 'Filtrar disponibilidad')}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
            >
              <option value="all">{localize('Disponibilidade: Todos', 'Availability: All', 'Disponibilidad: Todos')}</option>
              <option value="available">{localize('Pronta Entrega', 'In Stock Only', 'Disponible')}</option>
              <option value="limited">{localize('Safra / Lote Restrito', 'Limited / High Demand', 'Cosecha Limitada')}</option>
            </select>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#FAF7F2] text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>{localize('Limpar filtros', 'Clear filters', 'Limpiar')}</span>
              </button>
            )}
          </div>
        </div>

        {(isListeningVoice || voiceErrorMsg) && (
          <div
            role="status"
            className={`px-3.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 ${
              voiceErrorMsg
                ? 'bg-[#FDF2F4] dark:bg-[#2B161A] border border-[#8B2635]/30 text-[#8B2635] dark:text-[#F4A2AE]'
                : 'bg-[#FAF5EB] dark:bg-[#261E16] border border-[#C68A36]/50 text-[#5C4522] dark:text-[#F3D78E]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {isListeningVoice && (
                <span className="w-2 h-2 rounded-full bg-[#8B2635] animate-ping shrink-0" />
              )}
              <span>
                {voiceErrorMsg
                  ? voiceErrorMsg
                  : voiceInterimText
                    ? localize(`Ouvindo: "${voiceInterimText}"`, `Listening: "${voiceInterimText}"`, `Escuchando: "${voiceInterimText}"`)
                    : localize(
                        'Ouvindo comando de voz... Fale um chá ou benefício (ex.: "chás digestivos", "sem cafeína", "Earl Grey").',
                        'Listening... Say a tea name or benefit (e.g., "digestive teas", "caffeine free", "Earl Grey").',
                        'Escuchando... Di un nombre de té o beneficio.'
                      )}
              </span>
            </span>
            {voiceErrorMsg && (
              <button
                type="button"
                onClick={() => setVoiceErrorMsg('')}
                className="text-[11px] font-semibold underline cursor-pointer shrink-0"
              >
                {localize('Fechar', 'Close', 'Cerrar')}
              </button>
            )}
          </div>
        )}

        {/* ── Specific Benefits Filter Row ─────────────────────────────────── */}
        <div
          role="group"
          aria-label={localize('Filtrar blends por benefício específico', 'Filter blends by specific benefit', 'Filtrar por beneficio específico')}
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90] mr-1">
            {localize('Benefícios:', 'Benefits:', 'Beneficios:')}
          </span>
          {CATALOG_BENEFIT_OPTIONS.map((opt) => {
            const active = benefitFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setBenefitFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
                }`}
              >
                {localize(opt.pt, opt.en, opt.es)}
              </button>
            );
          })}
        </div>

        {/* ── Country of Origin Filter Row ────────────────────────────────── */}
        <div
          id="dashboard-catalogo-pais-origem-filtro"
          role="group"
          aria-label={localize('Filtrar blends por país de origem', 'Filter blends by country of origin', 'Filtrar por país de origen')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90] mr-1">
            {localize('País de Origem:', 'Country of Origin:', 'País de Origen:')}
          </span>
          <button
            type="button"
            aria-pressed={countryFilter === 'all'}
            onClick={() => setCountryFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              countryFilter === 'all'
                ? 'bg-[#8B2635] text-white'
                : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
            }`}
          >
            {localize('Todos', 'All', 'Todos')} · {allProducts.length}
          </button>
          {COUNTRY_ORIGIN_FILTER_OPTIONS.map((opt) => {
            const active = countryFilter === opt.id;
            const optCount = allProducts.filter((b) => matchesCountryOriginFilter(b, opt.id)).length;
            return (
              <button
                key={opt.id}
                id={`dashboard-filtro-pais-${opt.id}`}
                type="button"
                aria-pressed={active}
                title={localize(opt.hintPt, opt.hintEn, opt.hintEs)}
                onClick={() => setCountryFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
                }`}
              >
                {localize(opt.pt, opt.en, opt.es)} · {optCount}
              </button>
            );
          })}
        </div>

        {/* ── Leaf Type Filter Row ─────────────────────────────────────────── */}
        <div
          id="dashboard-catalogo-tipo-folha-filtro"
          role="group"
          aria-label={localize('Filtrar blends por tipo de folha', 'Filter blends by leaf type', 'Filtrar por tipo de hoja')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90] mr-1">
            {localize('Tipo de Folha:', 'Leaf Type:', 'Tipo de Hoja:')}
          </span>
          <button
            type="button"
            aria-pressed={leafTypeFilter === 'all'}
            onClick={() => setLeafTypeFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              leafTypeFilter === 'all'
                ? 'bg-[#8B2635] text-white'
                : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
            }`}
          >
            {localize('Todas', 'All Leaves', 'Todas')} · {allProducts.length}
          </button>
          {LEAF_TYPE_FILTER_OPTIONS.map((opt) => {
            const active = leafTypeFilter === opt.id;
            const optCount = allProducts.filter((b) => matchesLeafTypeFilter(b, opt.id)).length;
            return (
              <button
                key={opt.id}
                id={`dashboard-filtro-folha-${opt.id}`}
                type="button"
                aria-pressed={active}
                title={localize(opt.hintPt, opt.hintEn, opt.hintEs)}
                onClick={() => setLeafTypeFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
                }`}
              >
                {localize(opt.pt, opt.en, opt.es)} · {optCount}
              </button>
            );
          })}
        </div>

        {/* ── Quick Filter: Caffeine Level (Com Cafeína / Moderada / Sem Cafeína) ─ */}
        <div
          id="dashboard-catalogo-cafeina-filtro"
          role="group"
          aria-label={localize(
            'Filtro rápido para separar chás com cafeína, cafeína moderada e opções sem cafeína',
            'Quick filter to separate caffeinated, moderate caffeine and caffeine-free infusions',
            'Filtro rápido para separar tés con cafeína, cafeína moderada y opciones sin cafeína'
          )}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90] mr-1">
            {localize('Teor de Cafeína:', 'Caffeine Level:', 'Nivel de Cafeína:')}
          </span>
          <button
            id="dashboard-filtro-cafeina-todos"
            type="button"
            aria-pressed={caffeineLevelFilter === 'all'}
            onClick={() => setCaffeineLevelFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              caffeineLevelFilter === 'all'
                ? 'bg-[#8B2635] text-white'
                : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
            }`}
          >
            {localize('Todos', 'All', 'Todos')} · {allProducts.length}
          </button>
          {CAFFEINE_LEVEL_FILTER_OPTIONS.map((opt) => {
            const active = caffeineLevelFilter === opt.id;
            const optCount = allProducts.filter((b) =>
              matchesCaffeineLevelFilter(b, opt.id)
            ).length;
            return (
              <button
                key={opt.id}
                id={`dashboard-filtro-cafeina-${opt.id}`}
                type="button"
                aria-pressed={active}
                title={localize(opt.hintPt, opt.hintEn, opt.hintEs)}
                onClick={() => setCaffeineLevelFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
                }`}
              >
                {localize(opt.pt, opt.en, opt.es)} · {optCount}
              </button>
            );
          })}
        </div>

        {/* ── Quick Filter: Caffeine Level & Flavor Intensity ─────────────── */}
        <div
          id="dashboard-catalogo-cafeina-intensidade-filtro"
          role="group"
          aria-label={localize(
            'Filtro rápido por nível de cafeína e intensidade de sabor',
            'Quick filter by caffeine level and flavor intensity',
            'Filtro rápido por nivel de cafeína e intensidad de sabor'
          )}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6659] dark:text-[#A89E90] mr-1">
            {localize('Cafeína & Intensidade:', 'Caffeine & Intensity:', 'Cafeína e Intensidad:')}
          </span>
          <button
            type="button"
            aria-pressed={caffeineIntensityFilter === 'all'}
            onClick={() => setCaffeineIntensityFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              caffeineIntensityFilter === 'all'
                ? 'bg-[#8B2635] text-white'
                : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
            }`}
          >
            {localize('Todos', 'All', 'Todos')}
          </button>
          {CAFFEINE_INTENSITY_FILTER_OPTIONS.map((opt) => {
            const active = caffeineIntensityFilter === opt.id;
            return (
              <button
                key={opt.id}
                id={`dashboard-filtro-cafeina-intensidade-${opt.id}`}
                type="button"
                aria-pressed={active}
                title={localize(opt.hintPt, opt.hintEn, opt.hintEs)}
                onClick={() => setCaffeineIntensityFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221C17] text-[#5C564D] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#352C23] hover:border-[#8B2635]/50'
                }`}
              >
                {localize(opt.pt, opt.en, opt.es)}
              </button>
            );
          })}
        </div>

        {/* ── Line Filters Bar ─────────────────────────────────────────────── */}
        <div
          role="group"
          aria-label={localize('Filtrar blends por linha', 'Filter blends by line', 'Filtrar por línea')}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
        >
          {(
            [
              { id: 'all' as const, label: localize('Todas as Linhas', 'All Lines', 'Todas') },
              { id: 'core' as const, label: localize('Blends Essenciais', 'Core Blends', 'Esenciales') },
              { id: 'rtd' as const, label: localize('Prontos p/ Beber', 'Ready to Drink', 'Listos p/ Beber') },
              { id: 'longevidade' as const, label: localize('Longevidade', 'Longevity', 'Longevidad') },
            ] as const
          ).map((item) => {
            const active = lineFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setLineFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2E6B34] text-white'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Lembretes Push Feedback Banner ──────────────────────────────── */}
      {pushTriggerNotice && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            pushTriggerNotice.type === 'success'
              ? 'border-[#CFE3D2] dark:border-[#2C492E] bg-[#F4FAF5] dark:bg-[#19281B] text-[#235428] dark:text-[#7FE08A]'
              : 'border-[#8B2635]/30 bg-[#FDF2F4] dark:bg-[#2B161A] text-[#8B2635] dark:text-[#F4A2AE]'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            <span>{pushTriggerNotice.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setPushTriggerNotice(null)}
            className="text-[11px] font-semibold underline cursor-pointer shrink-0"
          >
            {localize('Fechar', 'Close', 'Cerrar')}
          </button>
        </div>
      )}

      {compareBlendIds.length > 0 && (
        <div
          id="dashboard-catalogo-comparar-bar"
          role="status"
          className="px-4 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs flex flex-wrap items-center justify-between gap-2.5"
        >
          <span className="inline-flex items-center gap-2 text-[#1E1B18] dark:text-[#FAF8F5] font-medium">
            <Columns2 className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
            <span>
              {compareBlendIds
                .map((id) => {
                  const found = allProducts.find((b) => b.id === id);
                  return found ? resolveLocalizedBlend(found, language).name : id;
                })
                .join(' × ')}
              {compareBlendIds.length === 1
                ? ` · ${localize('Selecione mais 1 blend ou abra o comparador', 'Pick 1 more blend or open comparator', 'Elige 1 más o abre comparador')}`
                : ''}
            </span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {localize('Abrir Comparação Lado a Lado', 'Open Side-by-Side', 'Comparar Lado a Lado')}
            </button>
            <button
              type="button"
              onClick={() => setCompareBlendIds([])}
              className="px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-medium text-[#6E6659] dark:text-[#A89E90] cursor-pointer whitespace-nowrap"
            >
              {localize('Limpar', 'Clear', 'Limpiar')}
            </button>
          </div>
        </div>
      )}

      {/* ── Blends Grid / Empty State ──────────────────────────────────────── */}
      {visibleBlends.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-dashed border-[#DFD2BF] dark:border-[#3A3027] space-y-3 px-4">
          <Search className="w-6 h-6 text-[#8B2635] dark:text-[#E88E9B] mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Nenhum blend disponível encontrado para essa busca',
                'No catalog blends match your search',
                'Ningún blend del catálogo coincide con tu búsqueda'
              )}
            </h4>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
              {localize(
                'Tente buscar pelo nome do chá (ex.: Cherry Rose, Ritual do Sono) ou por benefícios (ex.: digestivo, sono, foco, imunidade, antioxidante).',
                'Try searching by tea name or specific benefit (e.g. digestive, sleep, focus, immunity).',
                'Intenta buscar por nombre del té o beneficio específico.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
          >
            {localize('Mostrar todos os blends', 'Show all blends', 'Mostrar todos')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleBlends.map((raw) => {
            const loc = resolveLocalizedBlend(raw, language);
            const catLabel = resolveLocalizedCategory(raw.category, language);
            const avail = getBlendAvailabilityMeta(raw.id, localize);
            const benefitProfile = getBlendBenefitProfile(raw, language);
            const originMeta = resolveBlendOriginLeaf(raw, language);
            const intensityMeta = resolveBlendCaffeineIntensity(raw, language);
            const imgSrc = raw.imageUrl || raw.image || '/assets/creamearlgrey-yC8DmIAI.jpg';
            const lineTab = getCatalogLineForBlend(raw);
            const seasonality = resolveBlendSeasonalityMonth(raw, seasonalWindows);
            const savedLembrete = lembretesByBlendId.get(raw.id);
            const isOrdering = orderingBlendId === raw.id;
            const isJustOrdered = orderedBlendId === raw.id;
            const isJustAddedCarta = addedCartaBlendId === raw.id;
            const isRegisteringPush = registeringPushBlendId === raw.id;
            const isPushSaved =
              justRegisteredPushBlendId === raw.id || Boolean(savedLembrete);

            return (
              <article
                key={raw.id}
                className="talcha-curadoria-blend-card group rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/60 dark:bg-[#221C17] overflow-hidden flex flex-col justify-between hover:border-[#C68A36]"
              >
                <div>
                  <div className="relative">
                    <BlendImageOptimized
                      src={imgSrc}
                      alt={loc.name}
                      width={480}
                      height={260}
                      sizes="(max-width: 768px) 92vw, (max-width: 1280px) 46vw, 360px"
                      className="w-full h-full object-cover talcha-curadoria-blend-card-img"
                      wrapperClassName="relative w-full aspect-[16/9] overflow-hidden bg-[#EFE7DA] dark:bg-[#191512] border-b border-[#EDE3D5] dark:border-[#2E251D]"
                    />
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B] truncate">
                        {catLabel}
                        {` · ${intensityMeta.caffeineLabel}`}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 shrink-0 ${avail.textClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-sm ${avail.dotColorClass}`} />
                        <span>{avail.label}</span>
                      </span>
                    </div>

                    <div>
                      <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-snug">
                        {loc.name}
                      </h4>
                      <p className="text-[11px] font-medium text-[#6E6659] dark:text-[#A89E90] mt-0.5 truncate">
                        {originMeta.countryLabel} <span aria-hidden="true">·</span> {originMeta.leafTypeLabel}{' '}
                        <span aria-hidden="true">·</span> {localize('Intensidade', 'Intensity', 'Intensidad')}{' '}
                        {intensityMeta.intensityLabel}
                      </p>
                      {loc.profileHeadline && (
                        <p className="text-xs text-[#5C564D] dark:text-[#C7BFB2] mt-0.5 line-clamp-2">
                          {loc.profileHeadline}
                        </p>
                      )}
                    </div>

                    <div className="pt-1 text-[11px] text-[#6E6659] dark:text-[#A89E90] space-y-1">
                      {benefitProfile.labels.length > 0 && (
                        <p className="text-[#235428] dark:text-[#7FE08A] font-medium truncate">
                          <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                            {localize('Benefícios:', 'Benefits:', 'Beneficios:')}
                          </strong>{' '}
                          {benefitProfile.labels.join(' · ')}
                        </p>
                      )}
                      {loc.keyIngredient && (
                        <p className="truncate">
                          <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                            {localize('Destaque:', 'Key note:', 'Destaque:')}
                          </strong>{' '}
                          {loc.keyIngredient}
                        </p>
                      )}
                      <p className="inline-flex items-center gap-1.5 text-[#8F5F14] dark:text-[#F2C374] font-medium truncate">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {localize(
                            `Sazonalidade FCM: ${seasonality.mesSazonalidade}`,
                            `FCM Seasonality: ${seasonality.mesSazonalidade}`,
                            `Estacionalidad FCM: ${seasonality.mesSazonalidade}`
                          )}
                        </span>
                      </p>
                      {raw.brewGuide && (
                        <p className="inline-flex items-center gap-1.5 text-[#5C564D] dark:text-[#C7BFB2] font-medium tabular-nums ml-3">
                          <Thermometer className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {raw.brewGuide.tempC || '90°C'} · {raw.brewGuide.infusionTime || '3 min'}
                          </span>
                        </p>
                      )}
                    </div>

                    <SommelierBlendNotesPanel
                      blendId={raw.id}
                      blendName={loc.name}
                      language={language}
                      variant="dashboard"
                    />
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[#EDE3D5] dark:border-[#2E251D] bg-white/80 dark:bg-[#1A1613]/80 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isOrdering}
                    onClick={() => handleQuickReplenish(raw, loc.name)}
                    className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                      isJustOrdered
                        ? 'bg-[#2E6B34] text-white'
                        : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                    }`}
                  >
                    {isJustOrdered ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{localize('Pedido Criado', 'Requested', 'Pedido Creado')}</span>
                      </>
                    ) : (
                      <>
                        <PackagePlus className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isOrdering
                            ? localize('Enviando...', 'Sending...', 'Enviando...')
                            : localize('Solicitar Reposição', 'Order Restock', 'Solicitar Reposición')}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    id={`dashboard-blend-push-btn-${raw.id}`}
                    disabled={isRegisteringPush}
                    onClick={() =>
                      handleRegisterLembretePush(raw, loc.name, seasonality)
                    }
                    title={localize(
                      `Registrar ${raw.id} (${seasonality.mesSazonalidade}) em lembretes_push no Firestore`,
                      `Save ${raw.id} (${seasonality.mesSazonalidade}) in Firestore lembretes_push`,
                      `Registrar ${raw.id} en lembretes_push`
                    )}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 ${
                      isPushSaved
                        ? 'border-[#2E6B34] bg-[#F4FAF5] dark:bg-[#19281B] text-[#235428] dark:text-[#7FE08A]'
                        : 'border-[#C68A36] bg-[#FFF8EB] dark:bg-[#2A2016] hover:border-[#8B2635] text-[#7A4F10] dark:text-[#F2C374]'
                    }`}
                  >
                    {isPushSaved ? (
                      <Check className="w-3 h-3 shrink-0" />
                    ) : (
                      <BellRing className="w-3 h-3 shrink-0" />
                    )}
                    <span>
                      {isRegisteringPush
                        ? localize('Ativando...', 'Saving...', 'Guardando...')
                        : isPushSaved
                          ? localize(
                              `Push Ativo · ${seasonality.mesAbrev}`,
                              `Push Set · ${seasonality.mesAbrev}`,
                              `Push Activo · ${seasonality.mesAbrev}`
                            )
                          : localize(
                              `Lembrete Push (${seasonality.mesAbrev})`,
                              `Push Alert (${seasonality.mesAbrev})`,
                              `Alerta Push (${seasonality.mesAbrev})`
                            )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlendToCarta(raw, loc.name)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      isJustAddedCarta
                        ? 'border-[#2E6B34] bg-[#2E6B34] text-white'
                        : 'border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5]'
                    }`}
                  >
                    {isJustAddedCarta ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{localize('Na Carta', 'Queued', 'En Carta')}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3 text-[#8B2635] dark:text-[#E88E9B]" />
                        <span>{localize('Carta', 'Menu', 'Carta')}</span>
                      </>
                    )}
                  </button>

                  {onOpenLeadModal && (
                    <button
                      type="button"
                      onClick={() => onOpenLeadModal('experimentar', loc.name)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#C68A36] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3 h-3 text-[#C68A36]" />
                      <span>{localize('Amostra', 'Sample', 'Muestra')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id={`dashboard-blend-compare-btn-${raw.id}`}
                    aria-pressed={compareBlendIds.includes(raw.id)}
                    onClick={() => handleToggleCompareBlend(raw.id)}
                    title={localize(
                      `Selecionar ${loc.name} para comparar lado a lado`,
                      `Select ${loc.name} for side-by-side comparison`,
                      `Seleccionar ${loc.name} para comparar`
                    )}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      compareBlendIds.includes(raw.id)
                        ? 'border-[#8B2635] bg-[#8B2635] text-white'
                        : 'border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5]'
                    }`}
                  >
                    <Columns2 className="w-3 h-3 shrink-0" />
                    <span>
                      {compareBlendIds.includes(raw.id)
                        ? localize('Comparando', 'Selected', 'Comparando')
                        : localize('Comparar', 'Compare', 'Comparar')}
                    </span>
                  </button>

                  {onOpenFullCatalog && (
                    <button
                      type="button"
                      onClick={() => onOpenFullCatalog(loc.name, lineTab)}
                      title={localize('Ver ficha completa no Catálogo', 'View in Full Catalog', 'Ver en Catálogo')}
                      className="p-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:border-[#8B2635] text-[#5C564D] dark:text-[#C7BFB2] cursor-pointer shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {compact && filteredBlends.length > visibleBlends.length && (
        <div className="pt-2 flex items-center justify-between gap-2 text-xs text-[#6E6659] dark:text-[#A89E90]">
          <span className="tabular-nums">
            {localize(
              `Exibindo ${visibleBlends.length} de ${filteredBlends.length} blends disponíveis.`,
              `Showing ${visibleBlends.length} of ${filteredBlends.length} available blends.`,
              `Mostrando ${visibleBlends.length} de ${filteredBlends.length} blends.`
            )}
          </span>
          {onOpenFullCatalog && (
            <button
              type="button"
              onClick={() => onOpenFullCatalog(activeQuery.trim())}
              className="font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline cursor-pointer whitespace-nowrap"
            >
              {localize('Ver todos no catálogo →', 'View full catalog →', 'Ver todos →')}
            </button>
          )}
        </div>
      )}
      <ComparadorBlendsModal
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        blends={allProducts}
        initialBlendAId={compareBlendIds[0] || null}
        initialBlendBId={compareBlendIds[1] || null}
        language={language}
        onAddBlendToCarta={(blend) => handleAddBlendToCarta(blend as CatalogBlendItem, blend.name)}
        onRequestSample={
          onOpenLeadModal
            ? (blend) => onOpenLeadModal('experimentar', blend.name)
            : undefined
        }
      />
    </section>
  );
};

export default CatalogoBlendsDashboardSection;
