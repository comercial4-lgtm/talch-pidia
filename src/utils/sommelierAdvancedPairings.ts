/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SommelierLanguage = 'pt' | 'en' | 'es';
export type PairingPrincipleId = 'contraste' | 'semelhanca' | 'limpeza_palato';

export interface SommelierAdvancedPairingProfile {
  blendKey: string;
  principleId: PairingPrincipleId;
  principleLabel: string;
  principleRationale: string;
  courseStarter: string;
  courseMain: string;
  courseDessertOrFinish: string;
  glasswareAndTemp: string;
  coldBrewOrMocktail: string;
  tablesideScript: string;
  quickApplyTip: string;
}

export interface SommelierBlendInput {
  id?: string;
  name?: string;
  category?: string;
  type?: string;
  caffeine?: string;
  intensity?: number;
  foodPairings?: string[];
  ingredients?: string[];
}

interface LocalizedPairingContent {
  principleId: PairingPrincipleId;
  pt: Omit<SommelierAdvancedPairingProfile, 'blendKey' | 'principleId'>;
  en: Omit<SommelierAdvancedPairingProfile, 'blendKey' | 'principleId'>;
  es: Omit<SommelierAdvancedPairingProfile, 'blendKey' | 'principleId'>;
}

const SOMMELIER_PAIRINGS: Record<string, LocalizedPairingContent> = {
  'earl-grey': {
    principleId: 'contraste',
    pt: {
      principleLabel: 'Harmonização por Contraste & Tanino Cítrico',
      principleRationale:
        'Taninos estruturados do Ceilão e óleos essenciais de bergamota cortam gordura saturada e realçam notas tostadas e de umami.',
      courseStarter: 'Carpaccio de beterraba assada com queijo de cabra e raspas de laranja',
      courseMain: 'Magret de pato grelhado, risoto de funghi secchi ou cortes bovinos curados',
      courseDessertOrFinish: 'Tartelette de chocolate amargo 70% com flor de sal e laranja confitada',
      glasswareAndTemp: 'Taça Bordeaux ou porcelana fina · 95°C por 3min30s (2g / 200ml)',
      coldBrewOrMocktail: 'Cold brew 6h (8g/L) servido em taça flûte com twist de siciliano como pairing zero-álcool.',
      tablesideScript:
        'Sugira após entradas untuosas ou carnes para limpar o paladar com elegância cítrica sem pesar como um espresso.',
      quickApplyTip:
        'Sommelier: Harmoniza por contraste com magret de pato, risoto de funghi ou tartelette 70% cacau (Taça Bordeaux · 95°C).',
    },
    en: {
      principleLabel: 'Contrast Pairing & Citrus Tannin Cut',
      principleRationale:
        'Structured Ceylon black tea tannins and cold-pressed bergamot oils slice cleanly through rich fats while lifting roasted umami.',
      courseStarter: 'Roasted beet carpaccio with aged goat cheese and orange zest',
      courseMain: 'Seared duck magret, wild mushroom risotto, or dry-aged beef',
      courseDessertOrFinish: '70% dark chocolate tartlet with flaky sea salt and candied citrus',
      glasswareAndTemp: 'Bordeaux stemware or fine porcelain · 95°C for 3m30s (2g / 200ml)',
      coldBrewOrMocktail: '6-hour cold brew (8g/L) poured in a flute glass with lemon twist as a zero-proof wine pairing.',
      tablesideScript:
        'Recommend alongside rich entrées or dark pastry to refresh the palate with crisp bergamot lift.',
      quickApplyTip:
        'Sommelier: Contrast pairing for duck magret, porcini risotto, or 70% cocoa tart (95°C · zero-proof flute cold brew).',
    },
    es: {
      principleLabel: 'Maridaje por Contraste y Tanino Cítrico',
      principleRationale:
        'Los taninos del té negro de Ceilán y la bergamota cortan la untuosidad y realzan notas tostadas y umami.',
      courseStarter: 'Carpaccio de remolacha asada con queso de cabra y piel de naranja',
      courseMain: 'Magret de pato, risotto de setas o cortes curados a la brasa',
      courseDessertOrFinish: 'Tarta de cacao 70% con flor de sal y naranja confitada',
      glasswareAndTemp: 'Copa Burdeos o porcelana fina · 95°C por 3min30s (2g / 200ml)',
      coldBrewOrMocktail: 'Cold brew de 6h en copa flauta con twist de limón como maridaje sin alcohol.',
      tablesideScript:
        'Recomendar tras platos untuosos o con repostería intensa para limpiar el paladar con frescor cítrico.',
      quickApplyTip:
        'Sumiller: Contraste ideal con magret de pato, risotto de setas o cacao 70% (Copa Burdeos · 95°C).',
    },
  },
  'cherry-rose': {
    principleId: 'limpeza_palato',
    pt: {
      principleLabel: 'Afinidade Delicada & Limpeza Floral',
      principleRationale:
        'Umami vegetal suave do chá verde vaporizado abraça pescados crus sem mascarar proteínas delicadas, enquanto a cereja equilibra salinidade.',
      courseStarter: 'Ostras frescas, sashimi de salmão ou tiradito cítrico de peixe branco',
      courseMain: 'Robalo em crosta de ervas, vieiras seladas ou salada niçoise contemporânea',
      courseDessertOrFinish: 'Financier de amêndoas, pavlova de lichia ou frutas brancas pochê',
      glasswareAndTemp: 'Taça Borgonha ou copo duplo de vidro · 78°C por 2min30s (evitar fervura)',
      coldBrewOrMocktail: 'Extração a frio em água gaseificada natural (4h) servido como aperitivo botânico de boas-vindas.',
      tablesideScript:
        'Apresente em taça de vidro transparente a 78°C para o cliente acompanhar a abertura floral sem amargor.',
      quickApplyTip:
        'Sommelier: Extração delicada a 78°C ideal para sashimi de salmão, vieiras ou financier de amêndoas.',
    },
    en: {
      principleLabel: 'Delicate Affinity & Floral Palate Lift',
      principleRationale:
        'Gentle steamed green tea umami frames raw seafood without overpowering delicate proteins, while cherry aroma bridges sea-salt notes.',
      courseStarter: 'Fresh oysters, salmon sashimi, or white-fish citrus tiradito',
      courseMain: 'Herb-crusted sea bass, seared scallops, or contemporary salads',
      courseDessertOrFinish: 'Almond financier, lychee pavlova, or poached stone fruits',
      glasswareAndTemp: 'Burgundy stemware or double-wall glass · 78°C for 2m30s (no boiling water)',
      coldBrewOrMocktail: 'Sparkling cold infusion (4h) served chilled as an aromatic alcohol-free welcome aperitif.',
      tablesideScript:
        'Serve tableside at 78°C in clear glassware so guests experience zero bitterness and vivid rose perfume.',
      quickApplyTip:
        'Sommelier: Delicate 78°C infusion crafted for salmon sashimi, seared scallops, and almond financier.',
    },
    es: {
      principleLabel: 'Afinidad Delicada y Limpieza Floral',
      principleRationale:
        'El suave umami del té verde al vapor envuelve pescados crudos sin opacar proteínas delicadas, mientras la cereza equilibra la salinidad.',
      courseStarter: 'Ostras frescas, sashimi de salmón o tiradito cítrico de corvina',
      courseMain: 'Lubina a la plancha, vieiras selladas o ensaladas de brotes tiernos',
      courseDessertOrFinish: 'Financier de almendras, pavlova o frutas blancas pochadas',
      glasswareAndTemp: 'Copa Borgoña o vaso doble de cristal · 78°C por 2min30s',
      coldBrewOrMocktail: 'Infusión fría con agua con gas natural como aperitivo botánico sin alcohol.',
      tablesideScript:
        'Servir a 78°C en cristal transparente para mostrar la apertura floral sin astringencia.',
      quickApplyTip:
        'Sumiller: Extracción delicada a 78°C perfecta con sashimi, vieiras y repostería ligera.',
    },
  },
  'doce-amendoa': {
    principleId: 'semelhanca',
    pt: {
      principleLabel: 'Harmonização por Semelhança & Notas Tostadas',
      principleRationale:
        'Notas caramelizadas de amêndoa tostada, maçã assada e canela criam ponte aromática direta com manteiga dourada, massas folhadas e confeitaria.',
      courseStarter: 'Pain perdu salgado, tábua de queijos brie/camembert mornos e mel trufado',
      courseMain: 'Aves ao forno com manteiga de sálvia ou nhoque de mandioquinha tostado',
      courseDessertOrFinish: 'Mil-folhas de baunilha, torta tatin de maçã ou crème brûlée clássico',
      glasswareAndTemp: 'Bule de vidro com taça coupé larga · 98°C por 5 a 6 min (permite 2ª infusão)',
      coldBrewOrMocktail: 'Base quente ou gelada com espuma de aveia e raspas de noz-moscada como sobremesa líquida.',
      tablesideScript:
        'Ofereça junto à carta de sobremesas: dispensa açúcar adicionado graças à doçura natural da maçã e canela.',
      quickApplyTip:
        'Sommelier: Ponte aromática por semelhança com brie quente, mil-folhas, tarte tatin e crème brûlée (0% açúcar).',
    },
    en: {
      principleLabel: 'Affinity Pairing & Toasted Praline Notes',
      principleRationale:
        'Toasted almond, baked apple, and warm cinnamon mirror browned butter, laminated pastry, and caramelized custards.',
      courseStarter: 'Warm brie or camembert board with honeycomb and toasted brioche',
      courseMain: 'Sage brown-butter roasted poultry or charred root-vegetable pasta',
      courseDessertOrFinish: 'Vanilla mille-feuille, apple tarte tatin, or classic crème brûlée',
      glasswareAndTemp: 'Glass teapot & wide coupé · 98°C for 5–6m (supports 2nd tableside steep)',
      coldBrewOrMocktail: 'Served over a large ice sphere or topped with velvety oat foam as a zero-sugar dessert course.',
      tablesideScript:
        'Pair with the dessert menu—its natural fruit and almond sweetness elevates pastries with zero added sugar.',
      quickApplyTip:
        'Sommelier: Aromatic affinity for warm brie, apple tarte tatin, and crème brûlée with zero added sugar.',
    },
    es: {
      principleLabel: 'Maridaje por Semejanza y Notas Tostadas',
      principleRationale:
        'Almendras tostadas, manzana asada y canela reflejan la mantequilla tostada, el hojaldre y los postres caramelizados.',
      courseStarter: 'Queso brie tibio con miel y brioche artesanal tostado',
      courseMain: 'Ave horneada con mantequilla de salvia o pasta artesanal tostada',
      courseDessertOrFinish: 'Milhojas de vainilla, tarte tatin de manzana o crème brûlée',
      glasswareAndTemp: 'Tetera de cristal y taza amplia · 98°C por 5 a 6 min',
      coldBrewOrMocktail: 'En frío sobre hielo cristalino o con espuma de avena como postre líquido sin azúcar.',
      tablesideScript:
        'Ofrecer con la carta de postres: su dulzor natural de manzana y canela acompaña sin necesidad de azúcar.',
      quickApplyTip:
        'Sumiller: Afinidad tostada ideal con queso brie, milhojas, tarte tatin y crème brûlée.',
    },
  },
  'gengibre-fresh': {
    principleId: 'limpeza_palato',
    pt: {
      principleLabel: 'Corte Digestivo & Acidez Cítrica Herbácea',
      principleRationale:
        'O gingerol fresco e o citral do capim-limão aceleram a percepção de leveza após pratos picantes, frituras nobres ou menus degustação extensos.',
      courseStarter: 'Ceviche clássico de peixe branco, spring rolls ou tartar de atum com yuzu',
      courseMain: 'Pad Thai, moqueca leve de robalo ou curry aromático de leite de coco',
      courseDessertOrFinish: 'Sorbet de limão-siciliano, abacaxi braseado ou serviço digestivo pós-jantar',
      glasswareAndTemp: 'Copo térmico alto ou taça tumbler · 98°C por 5 min (excelente quente ou sobre gelo)',
      coldBrewOrMocktail: 'Gengibre Fresh Tonic: infusão concentrada (4g/100ml) batida com tônica artesanal e hortelã.',
      tablesideScript:
        'Excelente entre pratos de menu degustação ou como alternativa digestiva leve ao licor tradicional.',
      quickApplyTip:
        'Sommelier: Limpa o palato com precisão após ceviche, pratos thai ou menu degustação (ótimo como Tônica Zero Álcool).',
    },
    en: {
      principleLabel: 'Digestive Reset & Zesty Lemongrass Lift',
      principleRationale:
        'Fresh gingerol heat and crisp lemongrass citral restore palate brightness after spice, fried courses, or multi-course tasting menus.',
      courseStarter: 'Classic sea-bass ceviche, fresh spring rolls, or yuzu tuna tartare',
      courseMain: 'Aromatic Thai noodles, coconut-milk seafood stew, or herb-grilled fish',
      courseDessertOrFinish: 'Lemon sorbet, charred pineapple, or post-dinner digestive finish',
      glasswareAndTemp: 'Tall double-wall tumbler · 98°C for 5m (vibrant hot or flash-chilled)',
      coldBrewOrMocktail: 'Ginger Fresh Tonic: double-strength steep over crystal ice, tonic water, and slapped mint.',
      tablesideScript:
        'Pitch as an intermezzo palate cleanser during tasting menus or a brisk digestive alternative to amari.',
      quickApplyTip:
        'Sommelier: Digestive reset between tasting courses or with ceviche & Thai dishes (try as Ginger Tea Tonic).',
    },
    es: {
      principleLabel: 'Corte Digestivo y Acidez Cítrica Herbácea',
      principleRationale:
        'El jengibre fresco y la hierba limón devuelven ligereza al paladar tras platos especiados o menús degustación largos.',
      courseStarter: 'Ceviche clásico de pescado blanco o tartar de atún con cítricos',
      courseMain: 'Cocina tailandesa aromática, pescados al curry suave o salteados asiáticos',
      courseDessertOrFinish: 'Sorbete de limón, piña asada o infusión digestiva final',
      glasswareAndTemp: 'Vaso térmico alto o tumbler · 98°C por 5 min (caliente o con hielo)',
      coldBrewOrMocktail: 'Ginger Fresh Tonic: extracción doble con hielo cristalino, tónica y menta fresca.',
      tablesideScript:
        'Proponer como limpia-paladar entre pases del menú o digestivo sin cafeína al cierre.',
      quickApplyTip:
        'Sumiller: Limpia-paladar preciso para ceviches, cocina thai y cierre digestivo (excelente con tónica).',
    },
  },
  'rooibos-equilibrio': {
    principleId: 'semelhanca',
    pt: {
      principleLabel: 'Corpo Aveludado Sem Taninos · Pós-Jantar',
      principleRationale:
        'Naturalmente sem cafeína e quase isento de acidez, envolve queijos de massa mole, cogumelos e chocolate ao leite sem gerar amargor mesmo em infusão longa.',
      courseStarter: 'Burrata com tomates confit, focaccia de alecrim ou terrines suaves',
      courseMain: 'Gnocchi ao molho de queijo mascarpone, aves braseadas ou risoto de abóbora',
      courseDessertOrFinish: 'Banoffee artesanal, brownie de nozes ou tábuas noturnas de queijos',
      glasswareAndTemp: 'Taça tulipa ou bule Vapt Vupt · 98°C por 5 a 7 min (zero amargor, aceita re-infusão)',
      coldBrewOrMocktail: 'Rooibos Old Fashioned Zero: redução com casca de laranja Bahia e fava de baunilha sobre gelo.',
      tablesideScript:
        'Opção segura e sofisticada para o serviço noturno ou hóspedes sensíveis à cafeína, sem perder densidade.',
      quickApplyTip:
        'Sommelier: Zero cafeína e zero amargor mesmo em infusão longa — ideal para serviço noturno, queijos moles e banoffee.',
    },
    en: {
      principleLabel: 'Tannin-Free Plush Body · Late-Evening Pairing',
      principleRationale:
        'Naturally caffeine-free with minimal acidity, cradling creamy cheeses, squash, and milk-chocolate desserts with zero over-steeping bitterness.',
      courseStarter: 'Burrata with confit tomatoes, rosemary focaccia, or country terrines',
      courseMain: 'Roasted squash risotto, braised poultry, or creamy mascarpone pasta',
      courseDessertOrFinish: 'Artisan banoffee pie, walnut brownie, or late-night cheese service',
      glasswareAndTemp: 'Tulip glass or Vapt Vupt infuser · 98°C for 5–7m (never turns bitter)',
      coldBrewOrMocktail: 'Zero-Proof Rooibos Old Fashioned: steeped double-strength over ice with burnt orange peel.',
      tablesideScript:
        'Offer for evening dining and caffeine-sensitive guests who still want wine-like body and dessert versatility.',
      quickApplyTip:
        'Sommelier: 100% caffeine-free velvety body ideal for late-night service, burrata, squash risotto, and banoffee.',
    },
    es: {
      principleLabel: 'Cuerpo Aterciopelado sin Taninos · Noche',
      principleRationale:
        'Naturalmente libre de cafeína y casi sin acidez, acompaña quesos cremosos y postres sin amargor aunque se infusione de más.',
      courseStarter: 'Burrata con tomates confitados o focaccia tibia de romero',
      courseMain: 'Risotto de calabaza, ave braseada o pastas cremosas',
      courseDessertOrFinish: 'Banoffee artesanal, brownie de nueces o tabla nocturna de quesos',
      glasswareAndTemp: 'Copa tulipán o infusor Vapt Vupt · 98°C por 5 a 7 min',
      coldBrewOrMocktail: 'Zero-Proof Old Fashioned con cáscara de naranja y vainilla sobre hielo.',
      tablesideScript:
        'Elección ideal para cenas tardías y comensales que evitan la cafeína sin renunciar al cuerpo en boca.',
      quickApplyTip:
        'Sumiller: Sin cafeína ni amargor — perfecto para cenas tardías, burrata, risotto y postres de caramelo.',
    },
  },
  'vermelho-intenso': {
    principleId: 'contraste',
    pt: {
      principleLabel: 'Acidez Rubi Vibrante · Corte de Doçura',
      principleRationale:
        'Ácidos naturais do hibisco e frutas vermelhas geram salivação imediata e cortam preparos açucarados, cremosos ou à base de chocolate branco e chantilly.',
      courseStarter: 'Queijo brie folhado com geleia de pimenta ou bruschetta de figo e Parma',
      courseMain: 'Saladas mornas de pato desfiado, vitela ao molho de vinho tinto ou brunch doce',
      courseDessertOrFinish: 'Cheesecake de frutas vermelhas, torta de chocolate branco ou panna cotta',
      glasswareAndTemp: 'Taça de vinho branco ou copo alto com gelo · 96°C por 5 a 6 min',
      coldBrewOrMocktail: 'Sangria Botânica Talchá: infusão fria rubi com morangos frescos, alecrim e água com gás.',
      tablesideScript:
        'Visual rubi marcante à mesa — funciona perfeitamente como substitutivo de vinho rosé em almoços e brunches.',
      quickApplyTip:
        'Sommelier: Acidez rubi corta a cremosidade de cheesecake e panna cotta; visual de rosé perfeito em taça fria.',
    },
    en: {
      principleLabel: 'Vibrant Ruby Acidity · Sweetness Counterpoint',
      principleRationale:
        'Crisp hibiscus tartness triggers palate refreshment, slicing effortlessly through cream-heavy cheesecakes, white chocolate, and cured meats.',
      courseStarter: 'Baked brie puff pastry or fig and prosciutto bruschetta',
      courseMain: 'Confit duck salad, braised veal, or sweet-savory weekend brunch',
      courseDessertOrFinish: 'Berry cheesecake, white-chocolate tart, or vanilla panna cotta',
      glasswareAndTemp: 'White-wine stemware or crystal rocks · 96°C for 5–6m',
      coldBrewOrMocktail: 'Ruby Botanical Sangria: chilled hibiscus infusion over ice with rosemary sprig and sparkling water.',
      tablesideScript:
        'Striking ruby pour in stemware—position as a celebratory rosé alternative for brunch and dessert tables.',
      quickApplyTip:
        'Sommelier: Bright hibiscus acidity balances cheesecake and panna cotta; striking zero-proof rosé alternative.',
    },
    es: {
      principleLabel: 'Acidez Rubí Vibrante · Corte de Dulzor',
      principleRationale:
        'La acidez natural del hibisco y frutos rojos equilibra postres cremosos, chocolate blanco y quesos grasos.',
      courseStarter: 'Brie hojaldrado o bruschetta de higos y jamón curado',
      courseMain: 'Ensalada tibia de pato o platos dulces-salados de brunch',
      courseDessertOrFinish: 'Cheesecake de frutos rojos, chocolate blanco o panna cotta',
      glasswareAndTemp: 'Copa de vino blanco o vaso con hielo · 96°C por 5 a 6 min',
      coldBrewOrMocktail: 'Sangría Botánica sin alcohol con frutos frescos, romero y agua con gas.',
      tablesideScript:
        'Color rubí impactante en mesa: perfecto sustituto de vino rosado para brunch y postres.',
      quickApplyTip:
        'Sumiller: Acidez viva ideal para equilibrar cheesecake y panna cotta; brillante opción fría estilo rosado.',
    },
  },
};

function normText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveSommelierAdvancedPairing(
  blend: SommelierBlendInput,
  language: SommelierLanguage = 'pt'
): SommelierAdvancedPairingProfile {
  const lang: SommelierLanguage =
    language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt';
  const id = normText(blend?.id);
  const name = normText(blend?.name);
  const cat = normText(blend?.category || blend?.type);
  const caff = normText(blend?.caffeine);

  let matched = SOMMELIER_PAIRINGS[id];
  if (!matched) {
    if (name.includes('earl') || cat.includes('preto') || cat.includes('black')) {
      matched = SOMMELIER_PAIRINGS['earl-grey'];
    } else if (name.includes('cherry') || name.includes('rose') || name.includes('foco') || cat.includes('verde') || cat.includes('green')) {
      matched = SOMMELIER_PAIRINGS['cherry-rose'];
    } else if (name.includes('amendoa') || name.includes('relaxa')) {
      matched = SOMMELIER_PAIRINGS['doce-amendoa'];
    } else if (name.includes('gengibre') || name.includes('detox') || name.includes('desinflama') || name.includes('imunidade')) {
      matched = SOMMELIER_PAIRINGS['gengibre-fresh'];
    } else if (name.includes('vermelho') || name.includes('hibisco')) {
      matched = SOMMELIER_PAIRINGS['vermelho-intenso'];
    } else if (name.includes('rooibos') || name.includes('sono') || caff.includes('sem')) {
      matched = SOMMELIER_PAIRINGS['rooibos-equilibrio'];
    }
  }

  if (matched) {
    const content = matched[lang];
    return {
      blendKey: id || name || 'custom',
      principleId: matched.principleId,
      ...content,
    };
  }

  // Fallback structured dossier for any custom or future catalog blend
  const pairingsText =
    Array.isArray(blend?.foodPairings) && blend.foodPairings.length > 0
      ? blend.foodPairings.slice(0, 3).join(', ')
      : lang === 'en'
        ? 'artisan pastries, grilled seafood, and delicate cheeses'
        : lang === 'es'
          ? 'repostería artesanal, pescados y quesos suaves'
          : 'pães artesanais, entradas leves e sobremesas equilibradas';

  if (lang === 'en') {
    return {
      blendKey: id || name || 'custom',
      principleId: 'limpeza_palato',
      principleLabel: 'Botanical Balance & Palate Refreshment',
      principleRationale:
        'Calibrated whole-leaf infusion preserves delicate essential oils for clean gastronomic harmony.',
      courseStarter: 'Artisanal sourdough breads, light salads, or fresh cheeses',
      courseMain: `Highlighted house pairings: ${pairingsText}`,
      courseDessertOrFinish: 'Fruit tarts, nut financiers, or mindful post-meal service',
      glasswareAndTemp: 'Vapt Vupt brewer or crystal stemware · follow temperature chart',
      coldBrewOrMocktail: '4-hour cold brew over crystal ice with fresh citrus peel.',
      tablesideScript:
        'Present aroma profile tableside before steeping to encourage dessert and pairing add-ons.',
      quickApplyTip: `Sommelier: Balanced botanical pairing for ${pairingsText}.`,
    };
  }

  if (lang === 'es') {
    return {
      blendKey: id || name || 'custom',
      principleId: 'limpeza_palato',
      principleLabel: 'Equilibrio Botánico y Limpieza de Paladar',
      principleRationale:
        'La infusión de hoja entera preserva los aceites esenciales para armonizar sin saturar el paladar.',
      courseStarter: 'Panes artesanales, ensaladas frescas o quesos de pasta blanda',
      courseMain: `Maridajes destacados: ${pairingsText}`,
      courseDessertOrFinish: 'Tartas de fruta o cierre digestivo de sobremesa',
      glasswareAndTemp: 'Infusor Vapt Vupt o copa de cristal · respetar temperatura de guía',
      coldBrewOrMocktail: 'Cold brew de 4 horas sobre hielo con twist cítrico natural.',
      tablesideScript:
        'Presentar el perfil aromático en mesa antes de servir para impulsar maridajes con postres.',
      quickApplyTip: `Sumiller: Maridaje botánico equilibrado para ${pairingsText}.`,
    };
  }

  return {
    blendKey: id || name || 'custom',
    principleId: 'limpeza_palato',
    principleLabel: 'Equilíbrio Botânico & Limpeza de Palato',
    principleRationale:
      'A extração de folhas inteiras preserva óleos aromáticos voláteis, elevando pratos sem sobrepor sabores delicados.',
    courseStarter: 'Pães de fermentação natural, queijos suaves ou entradas frescas',
    courseMain: `Harmonizações indicadas da casa: ${pairingsText}`,
    courseDessertOrFinish: 'Tortas de frutas, financiers ou finalização aromática pós-refeição',
    glasswareAndTemp: 'Infusor Vapt Vupt ou taça de cristal · respeitar curva de temperatura da ficha',
    coldBrewOrMocktail: 'Extração a frio por 4h servida sobre gelo cristalino com twist cítrico natural.',
    tablesideScript:
      'Apresente o tubo olfativo à mesa antes da extração para estimular o pedido conjunto de entradas ou sobremesas.',
    quickApplyTip: `Sommelier: Harmonização botânica equilibrada para ${pairingsText}.`,
  };
}
