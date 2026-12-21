/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  resolveSommelierAdvancedPairing,
  type PairingPrincipleId,
  type SommelierBlendInput,
  type SommelierLanguage,
} from './sommelierAdvancedPairings';

export type SommelierCourseId =
  | 'aperitivo'
  | 'entrada'
  | 'principal'
  | 'queijos_transicao'
  | 'sobremesa_digestivo';

export type SommelierServiceStyleId =
  | 'quente_vapt_vupt'
  | 'cold_brew_taca'
  | 'mocktail_botanico'
  | 'intermezzo';

export type SommelierGuestProfileId =
  | 'gastronomico'
  | 'classico'
  | 'zero_cafeina'
  | 'explorador';

export interface SommelierOptionItem<T extends string> {
  id: T;
  labelPt: string;
  labelEn: string;
  labelEs: string;
}

export const SOMMELIER_COURSES: SommelierOptionItem<SommelierCourseId>[] = [
  { id: 'aperitivo', labelPt: 'Boas-vindas', labelEn: 'Welcome', labelEs: 'Aperitivo' },
  { id: 'entrada', labelPt: 'Entrada / Crudo', labelEn: 'Starter / Crudo', labelEs: 'Entrada / Crudo' },
  { id: 'principal', labelPt: 'Prato Principal', labelEn: 'Main Course', labelEs: 'Plato Principal' },
  { id: 'queijos_transicao', labelPt: 'Queijos & Pausa', labelEn: 'Cheese & Pause', labelEs: 'Quesos y Pausa' },
  { id: 'sobremesa_digestivo', labelPt: 'Sobremesa & Digestivo', labelEn: 'Dessert & Digestif', labelEs: 'Postre y Digestivo' },
];

export const SOMMELIER_SERVICE_STYLES: SommelierOptionItem<SommelierServiceStyleId>[] = [
  { id: 'quente_vapt_vupt', labelPt: 'Quente · Vapt Vupt', labelEn: 'Hot · Vapt Vupt', labelEs: 'Caliente · Vapt Vupt' },
  { id: 'cold_brew_taca', labelPt: 'Cold Brew · Taça', labelEn: 'Cold Brew · Stemware', labelEs: 'Cold Brew · Copa' },
  { id: 'mocktail_botanico', labelPt: 'Drink Zero-Álcool', labelEn: 'Zero-Proof Pairing', labelEs: 'Cóctel Sin Alcohol' },
  { id: 'intermezzo', labelPt: 'Intermezzo Degustação', labelEn: 'Tasting Intermezzo', labelEs: 'Intermezzo Cata' },
];

export const SOMMELIER_GUEST_PROFILES: SommelierOptionItem<SommelierGuestProfileId>[] = [
  { id: 'gastronomico', labelPt: 'Foco Gastronômico', labelEn: 'Culinary Pairing', labelEs: 'Enfoque Gastronómico' },
  { id: 'classico', labelPt: 'Paladar Clássico', labelEn: 'Classic Palate', labelEs: 'Paladar Clásico' },
  { id: 'zero_cafeina', labelPt: 'Sensível à Cafeína', labelEn: 'Caffeine-Mindful', labelEs: 'Sin Cafeína' },
  { id: 'explorador', labelPt: 'Explorador Sensorial', labelEn: 'Sensory Explorer', labelEs: 'Explorador Sensorial' },
];

export interface GuidedPresentationStep {
  stepNumber: number;
  id: 'olfato' | 'extracao' | 'harmonizacao' | 'fechamento';
  shortLabel: string;
  title: string;
  instruction: string;
  spokenCue: string;
}

export interface RealTimeSommelierGuidance {
  synergyLabel: string;
  synergyTone: 'ideal' | 'versatil' | 'cuidado';
  principleId: PairingPrincipleId;
  principleLabel: string;
  liveRationale: string;
  targetDishText: string;
  calibratedService: string;
  stemwareLabel: string;
  dosageRatio: string;
  caffeineAlert: string | null;
  quickDishes: string[];
  steps: GuidedPresentationStep[];
  conciseSummaryForNotebook: string;
}

function normStr(val: unknown): string {
  return String(val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function parseInfusionDurationSeconds(infusionTime?: string): number {
  const raw = normStr(infusionTime);
  if (!raw) return 210;
  const nums = raw.match(/\d+/g)?.map(Number).filter((n) => Number.isFinite(n) && n > 0) || [];
  if (nums.length === 0) return 210;
  if (raw.includes('seg') || raw.includes('sec')) {
    return Math.max(30, Math.min(600, nums[0]));
  }
  const avgMin = nums.length >= 2 ? (nums[0] + nums[1]) / 2 : nums[0];
  return Math.max(60, Math.min(600, Math.round(avgMin * 60)));
}

export function formatTimerMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function resolveExtractionPhaseCue(
  elapsedSeconds: number,
  targetSeconds: number,
  tempC: string,
  lang: SommelierLanguage
): { phaseLabel: string; sensoryCue: string; ready: boolean } {
  const ratio = targetSeconds > 0 ? elapsedSeconds / targetSeconds : 0;
  if (ratio >= 1) {
    return {
      phaseLabel:
        lang === 'en'
          ? 'Optimal Extraction · Ready to Pour'
          : lang === 'es'
            ? 'Extracción Óptima · Listo para Servir'
            : 'Extração Ideal · Pronto para Servir',
      sensoryCue:
        lang === 'en'
          ? 'Rest the Vapt Vupt infuser onto double-wall glassware to stop steeping at peak aroma.'
          : lang === 'es'
            ? 'Apoya el Vapt Vupt sobre el vaso térmico para liberar la infusión sin amargor.'
            : 'Apoie o Vapt Vupt sobre o copo de vidro duplo para liberar o licor no auge aromático sem amargor.',
      ready: true,
    };
  }
  if (ratio >= 0.72) {
    return {
      phaseLabel:
        lang === 'en'
          ? 'Body & Finish Rounding'
          : lang === 'es'
            ? 'Equilibrio de Cuerpo y Final'
            : 'Equilíbrio de Corpo & Taninos',
      sensoryCue:
        lang === 'en'
          ? `Liquor deepens cleanly at ${tempC}. Prepare stemware and pitch the dish pairing now.`
          : lang === 'es'
            ? `El licor gana cuerpo a ${tempC}. Prepara la copa y presenta el maridaje al comensal.`
            : `O licor atinge densidade limpa a ${tempC}. Posicione a taça e introduza a dica de harmonização.`,
      ready: false,
    };
  }
  if (ratio >= 0.3) {
    return {
      phaseLabel:
        lang === 'en'
          ? 'Volatile Oils Blooming'
          : lang === 'es'
            ? 'Liberación de Aceites Aromáticos'
            : 'Expansão dos Óleos Aromáticos',
      sensoryCue:
        lang === 'en'
          ? 'Whole leaves unfurl visually inside the brewer—highlight origin terroir tableside.'
          : lang === 'es'
            ? 'Las hojas enteras se expanden: destaca el terroir de origen frente al cliente.'
            : 'As folhas inteiras se expandem em suspensão — destaque a origem e os botânicos à mesa.',
      ready: false,
    };
  }
  return {
    phaseLabel:
      lang === 'en'
        ? 'Initial Leaf Awakening'
        : lang === 'es'
          ? 'Despertar Inicial de la Hoja'
          : 'Despertar das Folhas & Infusão',
    sensoryCue:
      lang === 'en'
        ? `Water at ${tempC} gently hydrates whole leaves without scorching delicate aromatics.`
        : lang === 'es'
          ? `Agua a ${tempC} hidrata la hoja entera preservando notas volátiles.`
          : `Água a ${tempC} hidrata as folhas inteiras preservando as notas de saída sem queimar.`,
    ready: false,
  };
}

export function resolveRealTimeSommelierGuidance(params: {
  blend: SommelierBlendInput & {
    brewGuide?: { tempC?: string; infusionTime?: string; servingNote?: string };
    ritual?: string;
    keyIngredient?: string;
  };
  course: SommelierCourseId;
  serviceStyle: SommelierServiceStyleId;
  guestProfile: SommelierGuestProfileId;
  dishQuery: string;
  language: SommelierLanguage;
  tempC: string;
  infusionTime: string;
}): RealTimeSommelierGuidance {
  const { blend, course, serviceStyle, guestProfile, dishQuery, language, tempC, infusionTime } = params;
  const lang: SommelierLanguage = language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt';
  const base = resolveSommelierAdvancedPairing(blend, lang);

  const caffNorm = normStr(blend.caffeine);
  const catNorm = normStr(blend.category || blend.type);
  const nameNorm = normStr(blend.name);
  const isZeroCaffeine =
    caffNorm.includes('sem') ||
    caffNorm.includes('zero') ||
    caffNorm.includes('free') ||
    catNorm.includes('infus') ||
    catNorm.includes('rooibos');
  const isHighCaffeine =
    !isZeroCaffeine && (caffNorm.includes('alta') || caffNorm.includes('high') || catNorm.includes('preto') || catNorm.includes('black'));

  const quickDishes = Array.from(
    new Set(
      [
        ...(Array.isArray(blend.foodPairings) ? blend.foodPairings : []),
        base.courseStarter,
        base.courseMain,
        base.courseDessertOrFinish,
      ]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 5);

  const dishTrimmed = dishQuery.trim();
  const dishLower = normStr(dishTrimmed);

  // Course target mapping
  const defaultCourseDish =
    course === 'aperitivo'
      ? base.courseStarter
      : course === 'entrada'
        ? base.courseStarter
        : course === 'queijos_transicao'
          ? base.courseStarter
          : course === 'sobremesa_digestivo'
            ? base.courseDessertOrFinish
            : base.courseMain;

  const targetDishText = dishTrimmed || defaultCourseDish;

  // Dynamic synergy calibration based on dish keywords, course, caffeine & guest profile
  let synergyTone: 'ideal' | 'versatil' | 'cuidado' = 'ideal';
  let caffeineAlert: string | null = null;

  if (guestProfile === 'zero_cafeina' && !isZeroCaffeine) {
    synergyTone = 'cuidado';
    caffeineAlert =
      lang === 'en'
        ? `Attention: this blend contains natural caffeine (${blend.caffeine || 'moderate/high'}). Suggest Rooibos Equilíbrio, Doce Amêndoa, or Gengibre Fresh if late evening.`
        : lang === 'es'
          ? `Atención: este blend contiene teína natural (${blend.caffeine || 'media/alta'}). Considera ofrecer Rooibos Equilibrio o Doce Amêndoa.`
          : `Atenção à cafeína: este blend possui teína natural (${blend.caffeine || 'moderada/alta'}). Para serviço noturno sensível, considere Rooibos Equilíbrio, Doce Amêndoa ou Gengibre Fresh.`;
  } else if (course === 'sobremesa_digestivo' && isHighCaffeine && guestProfile !== 'explorador') {
    synergyTone = 'versatil';
    caffeineAlert =
      lang === 'en'
        ? 'Contains black-tea caffeine — ideal alongside rich dark-chocolate desserts or daytime high tea.'
        : lang === 'es'
          ? 'Contiene teína de té negro — ideal para repostería intensa o servicio de tarde.'
          : 'Contém cafeína natural de chá preto — confirme se o comensal aceita teína na sobremesa ou sugira extração mais curta (2min30).';
  }

  // Detect live dish profile when user types a specific dish
  let liveDishBridge = base.principleRationale;
  let dynamicPrinciple = base.principleLabel;

  if (dishLower) {
    const isRichFatty =
      dishLower.includes('pato') ||
      dishLower.includes('duck') ||
      dishLower.includes('carne') ||
      dishLower.includes('bife') ||
      dishLower.includes('costela') ||
      dishLower.includes('risoto') ||
      dishLower.includes('queijo') ||
      dishLower.includes('cheese') ||
      dishLower.includes('burrata') ||
      dishLower.includes('manteiga');
    const isSeafoodFresh =
      dishLower.includes('peixe') ||
      dishLower.includes('robalo') ||
      dishLower.includes('salmao') ||
      dishLower.includes('salmon') ||
      dishLower.includes('sushi') ||
      dishLower.includes('sashimi') ||
      dishLower.includes('ceviche') ||
      dishLower.includes('ostra') ||
      dishLower.includes('vieira') ||
      dishLower.includes('camarao');
    const isSweetPastry =
      dishLower.includes('chocolat') ||
      dishLower.includes('cacau') ||
      dishLower.includes('torta') ||
      dishLower.includes('tart') ||
      dishLower.includes('mille') ||
      dishLower.includes('mil-folhas') ||
      dishLower.includes('cheesecake') ||
      dishLower.includes('sobremesa') ||
      dishLower.includes('doce') ||
      dishLower.includes('banoffee') ||
      dishLower.includes('creme');

    if (isSeafoodFresh) {
      if (isHighCaffeine && !nameNorm.includes('cherry')) {
        synergyTone = 'versatil';
        dynamicPrinciple =
          lang === 'en'
            ? 'Calibrated Citrus Cut · Light Steep for Seafood'
            : lang === 'es'
              ? 'Corte Cítrico Calibrado para Pescados'
              : 'Corte Cítrico Calibrado · Infusão Breve para Pescados';
        liveDishBridge =
          lang === 'en'
            ? `For "${dishTrimmed}", brew slightly shorter (2m15s) or serve as a chilled cold brew so tannins lift fatty fish without overpowering delicate sea flavors.`
            : lang === 'es'
              ? `Para "${dishTrimmed}", acorta la extracción (2min15s) o sirve en cold brew para equilibrar grasa sin tapar el pescado.`
              : `Para "${dishTrimmed}", reduza o tempo de extração para 2min15s ou sirva em Cold Brew em taça para preservar a delicadeza do pescado sem sobrepor taninos.`;
      } else {
        dynamicPrinciple =
          lang === 'en'
            ? 'Floral & Mineral Umami Lift'
            : lang === 'es'
              ? 'Realce Mineral y Umami Floral'
              : 'Realce Mineral & Limpeza de Palato';
        liveDishBridge =
          lang === 'en'
            ? `Ideal match for "${dishTrimmed}": botanical freshness resets salinity and citrus acidity between every bite.`
            : lang === 'es'
              ? `Afinidad ideal con "${dishTrimmed}": su frescor botánico limpia el paladar y realza notas marinas.`
              : `Sinergia direta com "${dishTrimmed}": a leveza aromática e o frescor botânico limpam a salinidade e elevam a acidez natural do prato.`;
      }
    } else if (isRichFatty) {
      dynamicPrinciple =
        lang === 'en'
          ? 'Tannin & Acidity Structure vs. Richness'
          : lang === 'es'
            ? 'Estructura y Corte frente a Untuosidad'
            : 'Estrutura & Corte Contra Untuosidade';
      liveDishBridge =
        lang === 'en'
          ? `Paired with "${dishTrimmed}", aromatic lift and structured warmth cleanse buttery textures and prolong savory umami.`
          : lang === 'es'
            ? `Junto a "${dishTrimmed}", aporta limpieza en boca frente a salsas mantecosas y prolonga el final sabroso.`
            : `Com "${dishTrimmed}", o perfil do blend quebra a sensação de gordura na boca e valoriza notas tostadas sem gerar peso gástrico.`;
    } else if (isSweetPastry) {
      dynamicPrinciple =
        lang === 'en'
          ? 'Zero-Sugar Aromatic Bridge & Sweet Balance'
          : lang === 'es'
            ? 'Puente Aromático y Equilibrio Dulce'
            : 'Ponte Aromática & Equilíbrio da Doçura';
      liveDishBridge =
        lang === 'en'
          ? `Alongside "${dishTrimmed}", serve unsweetened so natural spice/fruit aromatics contrast creaminess and avoid palate fatigue.`
          : lang === 'es'
            ? `Con "${dishTrimmed}", servir sin azúcar añadido para equilibrar la crema con notas especiadas y frutales.`
            : `Ao lado de "${dishTrimmed}", sirva rigorosamente sem açúcar adicionado: os óleos botânicos modulam a doçura da sobremesa e alongam o retrogosto.`;
    } else {
      liveDishBridge =
        lang === 'en'
          ? `Custom pairing for "${dishTrimmed}": ${base.principleRationale}`
          : lang === 'es'
            ? `Maridaje calibrado para "${dishTrimmed}": ${base.principleRationale}`
            : `Calibração para "${dishTrimmed}": ${base.principleRationale}`;
    }
  }

  // Service Style Calibration
  let calibratedService = base.glasswareAndTemp;
  let stemwareLabel = lang === 'en' ? 'Vapt Vupt + Double Glass' : lang === 'es' ? 'Vapt Vupt + Vaso Doble' : 'Vapt Vupt · Vidro Duplo';
  let dosageRatio = '2g / 200ml';

  if (serviceStyle === 'cold_brew_taca') {
    calibratedService =
      lang === 'en'
        ? `Cold Brew 4–6h filtered (or flash-chilled over crystal sphere) · Serve at 6°C in wine stemware`
        : lang === 'es'
          ? `Cold Brew 4–6h (o flash-chill sobre hielo cristalino) · Servir a 6°C en copa de vino`
          : `Cold Brew 4h a 6h (ou choque térmico no gelo cristalino) · Servir a 6°C em taça de vinho`;
    stemwareLabel = lang === 'en' ? 'White Wine / Flute Stemware' : lang === 'es' ? 'Copa de Vino / Flauta' : 'Taça de Vinho / Flûte';
    dosageRatio = '8g / 1L (Cold)';
  } else if (serviceStyle === 'mocktail_botanico') {
    calibratedService = base.coldBrewOrMocktail;
    stemwareLabel = lang === 'en' ? 'Coupé or Highball + Botanical Garnish' : lang === 'es' ? 'Copa Coupé / Highball + Botánico' : 'Taça Coupé ou Highball + Twist';
    dosageRatio = '4g / 100ml (Concentrado)';
  } else if (serviceStyle === 'intermezzo') {
    calibratedService =
      lang === 'en'
        ? `100ml palate-cleanser pour at ${tempC} (${infusionTime}) between tasting courses`
        : lang === 'es'
          ? `Servicio breve de 100ml a ${tempC} (${infusionTime}) entre pases de degustación`
          : `Dose de limpeza de 100ml a ${tempC} (${infusionTime}) para transição entre etapas do menu`;
    stemwareLabel = lang === 'en' ? 'Degustation Tulip (100ml)' : lang === 'es' ? 'Copa Tulipán (100ml)' : 'Taça Tulipa / Degustação (100ml)';
    dosageRatio = '2g / 120ml';
  } else {
    calibratedService = `${base.glasswareAndTemp} (${tempC} · ${infusionTime})`;
  }

  const synergyLabel =
    synergyTone === 'cuidado'
      ? lang === 'en'
        ? 'Check Caffeine Sensitivity'
        : lang === 'es'
          ? 'Revisar Teína'
          : 'Ajustar Cafeína para o Cliente'
      : synergyTone === 'versatil'
        ? lang === 'en'
          ? 'Calibrated Pairing'
          : lang === 'es'
            ? 'Maridaje Calibrado'
            : 'Harmonização Calibrada'
        : lang === 'en'
          ? 'High Sommelier Synergy'
          : lang === 'es'
            ? 'Alta Sinergia Sumiller'
            : 'Alta Sinergia Gastronômica';

  const steps: GuidedPresentationStep[] =
    lang === 'en'
      ? [
          {
            stepNumber: 1,
            id: 'olfato',
            shortLabel: '01. Aroma Reveal',
            title: 'Present Dry Leaf Terroir & Olfactory Tube',
            instruction: `Invite the guest to smell the dry leaves before water touches them. Highlight ${blend.keyIngredient || 'the botanical core'}.`,
            spokenCue: `"Notice the natural essential oils before infusion — zero artificial flavoring, 100% whole leaf."`,
          },
          {
            stepNumber: 2,
            id: 'extracao',
            shortLabel: '02. Extraction',
            title: `Calibrate Steep (${stemwareLabel})`,
            instruction: `${calibratedService}. Start the extraction timer to showcase leaf expansion tableside.`,
            spokenCue: `"At ${tempC} we preserve delicate aromatic top notes without releasing harsh bitterness."`,
          },
          {
            stepNumber: 3,
            id: 'harmonizacao',
            shortLabel: '03. Dish Bridge',
            title: `Connect to ${targetDishText}`,
            instruction: liveDishBridge,
            spokenCue: base.tablesideScript,
          },
          {
            stepNumber: 4,
            id: 'fechamento',
            shortLabel: '04. Pour & Finale',
            title: 'Serve First Sip & Offer Second Steep',
            instruction: `Pour cleanly into ${stemwareLabel}. Remind the guest that whole leaves allow a fresh second infusion or cold-brew finale.`,
            spokenCue: `"Take the first sip just after a bite of ${dishTrimmed || 'the dish'} to feel the palate lift."`,
          },
        ]
      : lang === 'es'
        ? [
            {
              stepNumber: 1,
              id: 'olfato',
              shortLabel: '01. Olfato',
              title: 'Presentar Hoja Seca y Tubo Olfativo',
              instruction: `Invita al comensal a percibir el aroma seco de la hoja antes de infundir. Destaca ${blend.keyIngredient || 'los botánicos principales'}.`,
              spokenCue: `"Perciba los aceites esenciales naturales de la hoja entera antes de hidratarla."`,
            },
            {
              stepNumber: 2,
              id: 'extracao',
              shortLabel: '02. Extracción',
              title: `Calibrar Servicio (${stemwareLabel})`,
              instruction: `${calibratedService}. Inicia el cronómetro para acompañar la apertura de las hojas en mesa.`,
              spokenCue: `"Trabajamos a ${tempC} para respetar la suavidad y extraer el aroma sin astringencia."`,
            },
            {
              stepNumber: 3,
              id: 'harmonizacao',
              shortLabel: '03. Maridaje',
              title: `Conectar con ${targetDishText}`,
              instruction: liveDishBridge,
              spokenCue: base.tablesideScript,
            },
            {
              stepNumber: 4,
              id: 'fechamento',
              shortLabel: '04. Servicio',
              title: 'Servir en Copa e Indicar Re-infusión',
              instruction: `Sirve en ${stemwareLabel} y recuerda al comensal que la hoja entera permite una segunda extracción en mesa.`,
              spokenCue: `"Pruebe el primer sorbo justo después de ${dishTrimmed || 'este pase'} para sentir la limpieza en boca."`,
            },
          ]
        : [
            {
              stepNumber: 1,
              id: 'olfato',
              shortLabel: '01. Olfato',
              title: 'Apresentar Tubo Olfativo & Folha Seca',
              instruction: `Convide o cliente a sentir o aroma das folhas secas antes da água. Destaque ${blend.keyIngredient || 'os botânicos centrais do blend'}.`,
              spokenCue: `"Sinta os óleos essenciais naturais das folhas inteiras antes da extração — sem essências artificiais."`,
            },
            {
              stepNumber: 2,
              id: 'extracao',
              shortLabel: '02. Extração',
              title: `Calibrar Ritual (${stemwareLabel})`,
              instruction: `${calibratedService}. Acione o cronômetro guiado para mostrar o desabrochar das folhas em tempo real.`,
              spokenCue: `"Extraímos exatamente a ${tempC} para preservar as notas voláteis sem amargor."`,
            },
            {
              stepNumber: 3,
              id: 'harmonizacao',
              shortLabel: '03. Harmonização',
              title: `Ponte com ${targetDishText}`,
              instruction: liveDishBridge,
              spokenCue: base.tablesideScript,
            },
            {
              stepNumber: 4,
              id: 'fechamento',
              shortLabel: '04. Serviço & Re-infusão',
              title: 'Liberar Infusão & Sugerir 2ª Extração',
              instruction: `Sirva em ${stemwareLabel} e sinalize que a mesma dose de 2g aceita uma 2ª infusão aromática sem custo extra de insumo.`,
              spokenCue: `"Experimente o primeiro gole logo após ${dishTrimmed || 'a garfada principal'} para sentir a limpeza de palato."`,
            },
          ];

  const conciseSummaryForNotebook = `${dynamicPrinciple} — ${targetDishText} (${stemwareLabel} · ${dosageRatio}). ${liveDishBridge}`.slice(
    0,
    580
  );

  return {
    synergyLabel,
    synergyTone,
    principleId: base.principleId,
    principleLabel: dynamicPrinciple,
    liveRationale: liveDishBridge,
    targetDishText,
    calibratedService,
    stemwareLabel,
    dosageRatio,
    caffeineAlert,
    quickDishes,
    steps,
    conciseSummaryForNotebook,
  };
}
