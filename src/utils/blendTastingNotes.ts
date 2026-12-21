export type TastingLanguage = 'pt' | 'en' | 'es';

export interface BlendTastingNoteProfile {
  acidityScore: number; // 1..5
  acidityLabel: string;
  acidityNote: string;
  bodyScore: number; // 1..5
  bodyLabel: string;
  bodyNote: string;
  aftertasteScore: number; // 1..5
  aftertasteLabel: string;
  aftertasteNote: string;
  isCustomized?: boolean;
}

export interface CustomBlendTastingPatch {
  acidityScore?: number;
  acidityNote?: string;
  bodyScore?: number;
  bodyNote?: string;
  aftertasteScore?: number;
  aftertasteNote?: string;
}

export const ADVANCED_TASTING_STORAGE_KEY = 'talcha_advanced_tasting_notes_v1';

interface LocalizedPreset {
  acidityScore: number;
  bodyScore: number;
  aftertasteScore: number;
  pt: { acidity: string; body: string; aftertaste: string };
  en: { acidity: string; body: string; aftertaste: string };
  es: { acidity: string; body: string; aftertaste: string };
}

const PRESETS: Record<string, LocalizedPreset> = {
  'earl-grey': {
    acidityScore: 3,
    bodyScore: 4,
    aftertasteScore: 4,
    pt: {
      acidity: 'Cítrica brilhante de bergamota prensada a frio, limpa sem agredir o palato.',
      body: 'Estruturado e encorpado, com taninos elegantes de chá preto de alta altitude.',
      aftertaste: 'Longo, seco e refrescante, com eco aromático cítrico ideal para cortar gorduras.',
    },
    en: {
      acidity: 'Bright cold-pressed bergamot citrus acidity that lifts without sharpness.',
      body: 'Full-bodied and structured, anchored by smooth high-grown Ceylon black tea tannins.',
      aftertaste: 'Long, dry and crisp finish with lingering citrus zest that cleanses the palate.',
    },
    es: {
      acidity: 'Acidez cítrica brillante de bergamota prensada en frío, nítida y equilibrada.',
      body: 'Estructurado y con buen cuerpo, con taninos suaves de té negro de altura.',
      aftertaste: 'Final largo, seco y aromático con eco cítrico persistente.',
    },
  },
  'cherry-rose': {
    acidityScore: 2,
    bodyScore: 2,
    aftertasteScore: 3,
    pt: {
      acidity: 'Acidez sutil de cereja fresca que traz vivacidade sem amargor.',
      body: 'Leve e sedoso, com textura delicada de folhas jovens de chá verde.',
      aftertaste: 'Limpo e floral prolongado, deixando doçura suave de pétalas de rosa.',
    },
    en: {
      acidity: 'Gentle cherry-berry lift with crisp balance and zero harsh astringency.',
      body: 'Light and silky mouthfeel derived from delicate steamed green tea leaves.',
      aftertaste: 'Clean, perfumy floral finish with a soft lingering rose-petal sweetness.',
    },
    es: {
      acidity: 'Acidez sutil de cereza fresca que aporta frescura sin amargor.',
      body: 'Ligero y sedoso, de textura delicada propia del té verde joven.',
      aftertaste: 'Final limpio y floral con un recuerdo suave a pétalos de rosa.',
    },
  },
  'doce-amendoa': {
    acidityScore: 1,
    bodyScore: 3,
    aftertasteScore: 4,
    pt: {
      acidity: 'Baixa acidez com leve frescor de maçã assada apenas no ataque inicial.',
      body: 'Médio e aveludado, com sensação cremosa natural de amêndoas caramelizadas.',
      aftertaste: 'Persistente e adocicado, lembrando canela quente e confeitaria artesanal.',
    },
    en: {
      acidity: 'Low acidity with only a gentle baked-apple brightness on entry.',
      body: 'Medium, velvety mouthfeel enriched by toasted almond warmth.',
      aftertaste: 'Lingering sweet finish evoking warm cinnamon pastry and caramel.',
    },
    es: {
      acidity: 'Baja acidez con un sutil frescor inicial a manzana horneada.',
      body: 'Cuerpo medio y aterciopelado, con sensación cremosa de almendras tostadas.',
      aftertaste: 'Final largo y goloso con notas cálidas a canela y repostería.',
    },
  },
  'gengibre-fresh': {
    acidityScore: 3,
    bodyScore: 2,
    aftertasteScore: 4,
    pt: {
      acidity: 'Acidez cítrica viva de capim-limão em harmonia com a picância fresca.',
      body: 'Ágil e cristalino, trazendo leveza imediata após refeições intensas.',
      aftertaste: 'Longo, picante e mentolado, com sensação digestiva limpa no final.',
    },
    en: {
      acidity: 'Lively lemongrass citrus brightness balanced by fresh ginger zest.',
      body: 'Light, brisk and crystalline texture built for effortless palate refreshment.',
      aftertaste: 'Extended, crisp finish with warming spice and cooling spearmint lift.',
    },
    es: {
      acidity: 'Acidez cítrica viva de hierba limón en equilibrio con jengibre fresco.',
      body: 'Ligero y cristalino, aportando frescura inmediata tras las comidas.',
      aftertaste: 'Final largo, especiado y mentolado con sensación digestiva limpia.',
    },
  },
  'rooibos-equilibrio': {
    acidityScore: 1,
    bodyScore: 3,
    aftertasteScore: 3,
    pt: {
      acidity: 'Acidez mínima, extremamente macia e isenta de taninos adstringentes.',
      body: 'Médio-aveludado e mineral, envolvente tanto quente quanto em extração longa.',
      aftertaste: 'Suave e melado, com notas finais de baunilha, madeira nobre e ervas doces.',
    },
    en: {
      acidity: 'Minimal, ultra-round acidity with zero astringency at any steep time.',
      body: 'Medium-plush mineral body with soothing natural roundness.',
      aftertaste: 'Smooth honeyed finish leaving subtle notes of vanilla and warm woods.',
    },
    es: {
      acidity: 'Acidez mínima y muy suave, totalmente libre de taninos astringentes.',
      body: 'Cuerpo medio aterciopelado y mineral, muy agradable en boca.',
      aftertaste: 'Final suave y meloso con sutiles recuerdos de vainilla y madera noble.',
    },
  },
  'vermelho-intenso': {
    acidityScore: 4,
    bodyScore: 3,
    aftertasteScore: 4,
    pt: {
      acidity: 'Acidez frutada vibrante de hibisco e frutas vermelhas silvestres.',
      body: 'Médio, suculento e rubi denso, sustentando bem gelo ou harmonizações doces.',
      aftertaste: 'Prolongado e acidulado na medida certa, despertando salivação refrescante.',
    },
    en: {
      acidity: 'Vibrant tart acidity from hibiscus petals and wild red berries.',
      body: 'Medium, juicy ruby body that holds structure well over ice or desserts.',
      aftertaste: 'Lingering bright berry finish with a mouthwatering crisp edge.',
    },
    es: {
      acidity: 'Acidez frutal vibrante de hibisco y frutos rojos silvestres.',
      body: 'Cuerpo medio y jugoso de tono rubí intenso, ideal caliente o con hielo.',
      aftertaste: 'Final prolongado y refrescante con eco cítrico-frutal limpio.',
    },
  },
  'long-foco': {
    acidityScore: 2,
    bodyScore: 3,
    aftertasteScore: 4,
    pt: {
      acidity: 'Acidez cítrica delicada de casca de limão combinada ao frescor vegetal.',
      body: 'Médio e estruturado, com umami suave de folha chinesa tradicional e alecrim.',
      aftertaste: 'Longo, herbáceo e nítido, mantendo o paladar seco e desperto.',
    },
    en: {
      acidity: 'Measured lemon-peel brightness complementing fresh green tea leaf.',
      body: 'Balanced medium body with subtle savory umami and aromatic rosemary.',
      aftertaste: 'Clean, focused herbal finish leaving crisp clarity on the palate.',
    },
    es: {
      acidity: 'Acidez cítrica delicada de piel de limón junto al frescor vegetal.',
      body: 'Cuerpo medio estructurado con suave umami de hoja china y romero.',
      aftertaste: 'Final largo, herbáceo y nítido que mantiene el paladar fresco.',
    },
  },
};

function clampScore(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(5, Math.round(n)));
}

export function getSensoryLevelLabel(score: number, language: TastingLanguage): string {
  const s = clampScore(score, 3);
  if (language === 'en') {
    if (s <= 1) return 'Very Low';
    if (s === 2) return 'Low';
    if (s === 3) return 'Moderate';
    if (s === 4) return 'Pronounced';
    return 'High';
  }
  if (language === 'es') {
    if (s <= 1) return 'Muy Baja';
    if (s === 2) return 'Baja';
    if (s === 3) return 'Moderada';
    if (s === 4) return 'Marcada';
    return 'Alta';
  }
  if (s <= 1) return 'Muito Baixa';
  if (s === 2) return 'Suave';
  if (s === 3) return 'Equilibrada';
  if (s === 4) return 'Marcante';
  return 'Intensa';
}

export function getAftertasteLevelLabel(score: number, language: TastingLanguage): string {
  const s = clampScore(score, 3);
  if (language === 'en') {
    if (s <= 2) return 'Short & Clean';
    if (s === 3) return 'Medium';
    if (s === 4) return 'Long & Crisp';
    return 'Very Persistent';
  }
  if (language === 'es') {
    if (s <= 2) return 'Corto y Limpio';
    if (s === 3) return 'Medio';
    if (s === 4) return 'Largo y Nítido';
    return 'Muy Persistente';
  }
  if (s <= 2) return 'Curto e Limpo';
  if (s === 3) return 'Persistência Média';
  if (s === 4) return 'Longo e Nítido';
  return 'Muito Persistente';
}

export function loadSavedAdvancedTastingNotes(): Record<string, CustomBlendTastingPatch> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ADVANCED_TASTING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, CustomBlendTastingPatch> = {};
    for (const [k, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      const patch: CustomBlendTastingPatch = {};
      if (typeof rec.acidityScore === 'number' && Number.isFinite(rec.acidityScore)) {
        patch.acidityScore = clampScore(rec.acidityScore, 3);
      }
      if (typeof rec.acidityNote === 'string' && rec.acidityNote.trim()) {
        patch.acidityNote = rec.acidityNote.trim().slice(0, 180);
      }
      if (typeof rec.bodyScore === 'number' && Number.isFinite(rec.bodyScore)) {
        patch.bodyScore = clampScore(rec.bodyScore, 3);
      }
      if (typeof rec.bodyNote === 'string' && rec.bodyNote.trim()) {
        patch.bodyNote = rec.bodyNote.trim().slice(0, 180);
      }
      if (typeof rec.aftertasteScore === 'number' && Number.isFinite(rec.aftertasteScore)) {
        patch.aftertasteScore = clampScore(rec.aftertasteScore, 3);
      }
      if (typeof rec.aftertasteNote === 'string' && rec.aftertasteNote.trim()) {
        patch.aftertasteNote = rec.aftertasteNote.trim().slice(0, 180);
      }
      if (Object.keys(patch).length > 0) {
        out[k] = patch;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function persistAdvancedTastingNotes(
  map: Record<string, CustomBlendTastingPatch>
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (!map || Object.keys(map).length === 0) {
      localStorage.removeItem(ADVANCED_TASTING_STORAGE_KEY);
    } else {
      localStorage.setItem(ADVANCED_TASTING_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage quota errors
  }
}

export interface BlendLikeInput {
  id?: string;
  name?: string;
  category?: string;
  type?: string;
  intensity?: number;
  sensoryProfile?: {
    intensity?: number;
    acidity?: number;
    body?: number;
    sweetness?: number;
    freshness?: number;
  };
}

export function resolveAdvancedTastingNotes(
  blend: BlendLikeInput,
  language: TastingLanguage = 'pt',
  customMap?: Record<string, CustomBlendTastingPatch>
): BlendTastingNoteProfile {
  const lang: TastingLanguage = language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt';
  const id = String(blend?.id || '').trim().toLowerCase();
  const preset = PRESETS[id];

  const baseAcidity = clampScore(
    preset?.acidityScore ?? blend?.sensoryProfile?.acidity,
    2
  );
  const baseBody = clampScore(
    preset?.bodyScore ?? blend?.sensoryProfile?.body ?? blend?.intensity,
    3
  );
  const baseAftertaste = clampScore(
    preset?.aftertasteScore ??
      Math.round(
        ((blend?.sensoryProfile?.intensity ?? blend?.intensity ?? 3) +
          (blend?.sensoryProfile?.freshness ?? 3)) /
          2
      ),
    3
  );

  const fallbackNotes = {
    pt: {
      acidity:
        baseAcidity >= 4
          ? 'Acidez viva e brilhante, trazendo frescor gastronômico marcado no paladar.'
          : baseAcidity <= 1
            ? 'Acidez mínima e arredondada, garantindo maciez do início ao fim da xícara.'
            : 'Acidez equilibrada que sustenta os aromas botânicos sem sobressair.',
      body:
        baseBody >= 4
          ? 'Corpo estruturado e denso, com presença tânica marcante em salão.'
          : baseBody <= 2
            ? 'Corpo leve e cristalino, de textura sedosa e fácil drinkability.'
            : 'Corpo médio e envolvente, equilibrando volume de boca e fluidez.',
      aftertaste:
        baseAftertaste >= 4
          ? 'Retrogosto longo e limpo, preservando as notas principais por vários segundos.'
          : 'Retrogosto macio e limpo, encerrando o gole com leveza aromática.',
    },
    en: {
      acidity:
        baseAcidity >= 4
          ? 'Bright, lively acidity delivering crisp gastronomic lift across the palate.'
          : baseAcidity <= 1
            ? 'Minimal, smooth acidity ensuring soft roundness from entry to finish.'
            : 'Balanced acidity framing the botanical notes cleanly without sharpness.',
      body:
        baseBody >= 4
          ? 'Structured, full-bodied mouthfeel with commanding presence at table service.'
          : baseBody <= 2
            ? 'Light, crystalline texture offering effortless silky drinkability.'
            : 'Medium, rounded body balancing palate weight with crisp fluidity.',
      aftertaste:
        baseAftertaste >= 4
          ? 'Long, clean aftertaste preserving signature aromatics well past the sip.'
          : 'Smooth, clean finish resolving gently with fresh aromatic clarity.',
    },
    es: {
      acidity:
        baseAcidity >= 4
          ? 'Acidez viva y brillante que aporta frescura gastronómica nítida.'
          : baseAcidity <= 1
            ? 'Acidez mínima y redondeada que garantiza suavidad en toda la taza.'
            : 'Acidez equilibrada que sostiene las notas botánicas con elegancia.',
      body:
        baseBody >= 4
          ? 'Cuerpo estructurado e intenso, con presencia tánica definida.'
          : baseBody <= 2
            ? 'Cuerpo ligero y cristalino de textura sedosa y paso fácil.'
            : 'Cuerpo medio envolvente que equilibra volumen y fluidez.',
      aftertaste:
        baseAftertaste >= 4
          ? 'Retrogusto largo y limpio que prolonga los aromas principales.'
          : 'Retrogusto suave y limpio con cierre aromático delicado.',
    },
  };

  const defaultCopy = preset ? preset[lang] : fallbackNotes[lang];
  const patch = (id && customMap?.[id]) || (blend?.name ? customMap?.[blend.name] : undefined);
  const acidityScore = clampScore(patch?.acidityScore, baseAcidity);
  const bodyScore = clampScore(patch?.bodyScore, baseBody);
  const aftertasteScore = clampScore(patch?.aftertasteScore, baseAftertaste);

  return {
    acidityScore,
    acidityLabel: getSensoryLevelLabel(acidityScore, lang),
    acidityNote: patch?.acidityNote || defaultCopy.acidity,
    bodyScore,
    bodyLabel: getSensoryLevelLabel(bodyScore, lang),
    bodyNote: patch?.bodyNote || defaultCopy.body,
    aftertasteScore,
    aftertasteLabel: getAftertasteLevelLabel(aftertasteScore, lang),
    aftertasteNote: patch?.aftertasteNote || defaultCopy.aftertaste,
    isCustomized: Boolean(patch && Object.keys(patch).length > 0),
  };
}
