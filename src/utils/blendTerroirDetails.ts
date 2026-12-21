/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { resolveBlendOriginLeaf, type OriginBlendLike } from './blendOriginLeaf';

export interface BlendTerroirDetails {
  exactOrigin: string;
  harvestAltitude: string;
  cultivarAndProcess: string;
  topNose: string;
  heartPalate: string;
  baseFinish: string;
  aromaticSummary: string;
}

interface LocalizedTerroirEntry {
  pt: BlendTerroirDetails;
  en: BlendTerroirDetails;
  es: BlendTerroirDetails;
}

const TERROIR_BY_ID: Record<string, LocalizedTerroirEntry> = {
  'earl-grey': {
    pt: {
      exactOrigin:
        'Montanhas de Nuwara Eliya e Dimbula, Província Central do Sri Lanka (antigo Ceilão), aromatizado com óleo essencial prensado a frio de bergamota da Calábria, Itália.',
      harvestAltitude: '1.450m – 1.900m (High-Grown Ceylon)',
      cultivarAndProcess:
        'Camellia sinensis var. assamica · Colheita manual seleta (Orange Pekoe — OP) com oxidação completa controlada para preservar brilho cítrico e estrutura de taninos.',
      topNose: 'Casca de bergamota fresca, flor de laranjeira (néroli) e raspas de limão siciliano.',
      heartPalate: 'Malte tostado, mel de eucalipto, madeira nobre polida e especiaria sutil.',
      baseFinish: 'Finalização seca, longa e luminosa, com taninos sedosos e persistência cítrica.',
      aromaticSummary:
        'Buquê clássico de alta altitude onde o perfume volátil da bergamota italiana equilibra o corpo maltado do chá preto do Ceilão.',
    },
    en: {
      exactOrigin:
        'Nuwara Eliya & Dimbula highlands, Central Province of Sri Lanka (Ceylon), scented with cold-pressed Calabria bergamot essential oil.',
      harvestAltitude: '1,450m – 1,900m (High-Grown Ceylon)',
      cultivarAndProcess:
        'Camellia sinensis var. assamica · Hand-plucked Orange Pekoe (OP) full-leaf grade with controlled full oxidation for clarity and crisp tannins.',
      topNose: 'Fresh bergamot zest, orange blossom (neroli), and Amalfi lemon oil.',
      heartPalate: 'Toasted malt, eucalyptus honey, seasoned cedar, and warm black tea depth.',
      baseFinish: 'Dry, lingering, citrus-laced finish with velvety, non-astringent tannins.',
      aromaticSummary:
        'High-elevation Sri Lankan black tea lifted by volatile Calabrian citrus oils and refined malt structure.',
    },
    es: {
      exactOrigin:
        'Tierras altas de Nuwara Eliya y Dimbula, Provincia Central de Sri Lanka (Ceilán), aromatizado con aceite esencial prensado en frío de bergamota de Calabria.',
      harvestAltitude: '1.450m – 1.900m (High-Grown Ceilán)',
      cultivarAndProcess:
        'Camellia sinensis var. assamica · Cosecha manual Orange Pekoe (OP) de hoja entera con oxidación completa controlada.',
      topNose: 'Piel de bergamota fresca, azahar y ralladura de limón.',
      heartPalate: 'Malta tostada, miel de eucalipto, madera noble y profundidad especiada.',
      baseFinish: 'Final seco, elegante y cítrico con taninos sedosos.',
      aromaticSummary:
        'Té negro de gran altitud donde el frescor cítrico italiano equilibra la estructura maltosa de la hoja.',
    },
  },
  'cherry-rose': {
    pt: {
      exactOrigin:
        'Encostas de Shizuoka e Uji (Kyoto), Japão — folhas jovens de primavera sombreadas com pétalas inteiras de Rosa damascena e essência natural de cereja.',
      harvestAltitude: '600m – 950m (Encostas vulcânicas)',
      cultivarAndProcess:
        'Cultivar Yabukita · Colheita Ichibancha com vaporização rápida japonesa (Asamushi) para fixar clorofila, L-teanina e doçura vegetal sem amargor.',
      topNose: 'Pétalas frescas de rosa damascena, flor de cerejeira (sakura) e orvalho matinal.',
      heartPalate: 'Cereja madura delicada, folha verde adocicada, pêssego branco e umami leve.',
      baseFinish: 'Retrogosto floral aveludado, limpo e refrescante sem adstringência agressiva.',
      aromaticSummary:
        'Perfil etéreo e convidativo que combina o frescor herbáceo do Sencha japonês à delicadeza de flores e frutas de caroço.',
    },
    en: {
      exactOrigin:
        'Shizuoka & Uji hillsides, Japan — spring-harvested Sencha green tea blended with whole Rosa damascena petals and natural cherry aromatics.',
      harvestAltitude: '600m – 950m (Volcanic slopes)',
      cultivarAndProcess:
        'Yabukita cultivar · First-flush Ichibancha gently steamed (Asamushi) to lock in natural sweetness, chlorophyll, and L-theanine.',
      topNose: 'Fresh damask rose petals, cherry blossom, and crisp spring leaf.',
      heartPalate: 'Sweet ripe cherry, tender steamed greens, white peach, and subtle umami.',
      baseFinish: 'Silky, cooling floral finish free of sharp bitterness.',
      aromaticSummary:
        'A lifted Japanese green tea signature where orchard cherry sweetness softens delicate rose aromatics.',
    },
    es: {
      exactOrigin:
        'Laderas de Shizuoka y Uji, Japón — té verde Sencha de primavera unido a pétalos enteros de Rosa damascena y aroma natural de cereza.',
      harvestAltitude: '600m – 950m (Laderas volcánicas)',
      cultivarAndProcess:
        'Cultivar Yabukita · Primera cosecha vaporizada suavemente (Asamushi) para preservar dulzor vegetal y L-teanina.',
      topNose: 'Pétalos de rosa fresca, flor de cerezo y hoja verde tierna.',
      heartPalate: 'Cereza dulce, durazno blanco y sutil nota umami.',
      baseFinish: 'Retrogusto floral sedoso, limpio y refrescante.',
      aromaticSummary:
        'Té verde japonés equilibrado donde la rosa y la cereza suavizan cualquier astringencia.',
    },
  },
  'doce-amendoa': {
    pt: {
      exactOrigin:
        'Pomares da Europa Central (maçãs desidratadas lentamente), canela verdadeira do Sri Lanka (Cinnamomum verum), amêndoas laminadas do Mediterrâneo e beterraba.',
      harvestAltitude: '400m – 850m (Cultivo temperado e zonas de especiarias)',
      cultivarAndProcess:
        'Corte artesanal botânico sem Camellia sinensis · Secagem lenta em baixa temperatura para concentrar frutose natural da maçã e óleos essenciais das amêndoas.',
      topNose: 'Maçã assada, canela em rama recém-quebrada e amêndoa torrada.',
      heartPalate: 'Massa folhada amanteigada, açúcar mascavo caramelizado e toque terroso suave.',
      baseFinish: 'Aconchegante, doce naturalmente na xícara e sem necessidade de açúcar.',
      aromaticSummary:
        'Infusão de perfil gastronômico acolhedor que reproduz notas de confeitaria artesanal com zero cafeína.',
    },
    en: {
      exactOrigin:
        'Central European orchards (slow-dried apples), true Ceylon cinnamon (Cinnamomum verum), sliced Mediterranean almonds, and ruby beetroot.',
      harvestAltitude: '400m – 850m (Temperate orchard & spice belts)',
      cultivarAndProcess:
        '100% caffeine-free botanical cut · Gentle low-heat dehydration preserving natural orchard sugars and roasted nut aromatics.',
      topNose: 'Baked orchard apple, warm Ceylon cinnamon bark, and toasted marzipan.',
      heartPalate: 'Caramelized pastry crust, roasted almond butter, and soft spiced fruit.',
      baseFinish: 'Plush, naturally sweet finish evoking warm patisserie without added sugar.',
      aromaticSummary:
        'Dessert-inspired botanical blend layering orchard fruit sweetness with warm cinnamon and toasted almond.',
    },
    es: {
      exactOrigin:
        'Huertos de Europa Central (manzana deshidratada), canela verdadera de Ceilán (Cinnamomum verum), almendras laminadas del Mediterráneo y remolacha.',
      harvestAltitude: '400m – 850m (Valles templados y zonas de especias)',
      cultivarAndProcess:
        'Corte botánico sin cafeína · Deshidratación lenta para concentrar azúcares naturales de fruta y aceites de almendra.',
      topNose: 'Manzana horneada, canela en rama y almendra tostada.',
      heartPalate: 'Caramelo suave, pastelería artesanal y fruta especiada.',
      baseFinish: 'Cierre cálido, dulce naturalmente y libre de cafeína.',
      aromaticSummary:
        'Infusión reconfortante con perfil de repostería fina y dulzor natural en taza.',
    },
  },
  'gengibre-fresh': {
    pt: {
      exactOrigin:
        'Rizomas de gengibre do Sudeste Asiático & Mata Atlântica, capim-limão fresco de altitude subtropical, folhas de hortelã-pimenta, cascas cítricas e pimenta-do-reino.',
      harvestAltitude: '500m – 1.100m (Serras tropicais e subtropicais)',
      cultivarAndProcess:
        'Zingiber officinale & Cymbopogon citratus · Corte grosso (leaf & root cut) para liberação gradual de gingeróis picantes equilibrados pelo mentol volátil.',
      topNose: 'Capim-limão recém-colhido, raspas de limão verde e brisa intensa de hortelã.',
      heartPalate: 'Calor progressivo de gengibre fresco com pimenta-do-reino vibrante e ervas verdes.',
      baseFinish: 'Sensação térmico-refrescante dupla que limpa e revigora o paladar.',
      aromaticSummary:
        'Arquitetura aromática contrastante que une frescor herbal cítrico ao calor picante e digestivo do gengibre.',
    },
    en: {
      exactOrigin:
        'High-aroma ginger rhizomes, subtropical lemongrass blades, peppermint leaves, sun-dried lemon peel, and cracked black pepper.',
      harvestAltitude: '500m – 1,100m (Tropical & subtropical highlands)',
      cultivarAndProcess:
        'Zingiber officinale & Cymbopogon citratus · Coarse botanical cut balancing volatile menthol brightness with spicy gingerol warmth.',
      topNose: 'Crushed lemongrass stalks, zesty lime oil, and crisp garden peppermint.',
      heartPalate: 'Warming fresh ginger root underscored by bright citrus and delicate peppercorn spice.',
      baseFinish: 'Clean, tingling, palate-resetting finish both steaming hot and over ice.',
      aromaticSummary:
        'Crisp citrus-herbal lift balanced against natural ginger heat for effortless palate cleansing.',
    },
    es: {
      exactOrigin:
        'Rizomas de jengibre aromático, hierba limón subtropical, hojas de menta piperita, piel de limón y pimienta negra.',
      harvestAltitude: '500m – 1.100m (Sierras tropicales y subtropicales)',
      cultivarAndProcess:
        'Zingiber officinale & Cymbopogon citratus · Corte grueso botánico para equilibrar frescor mentolado y calidez especiada.',
      topNose: 'Hierba limón fresca, ralladura cítrica y menta intensa.',
      heartPalate: 'Jengibre cálido progresivo con toque vivo de pimienta.',
      baseFinish: 'Final limpio, refrescante y revitalizante en caliente o frío.',
      aromaticSummary:
        'Contraste equilibrado entre notas cítricas herbales y la calidez digestiva del jengibre.',
    },
  },
  'rooibos-equilibrio': {
    pt: {
      exactOrigin:
        'Montanhas Cederberg, província do Cabo Ocidental, África do Sul (terroir endêmico único do Aspalathus linearis), com erva-doce, menta e pétalas de calêndula.',
      harvestAltitude: '450m – 900m (Solo arenítico Fynbos)',
      cultivarAndProcess:
        'Aspalathus linearis · Colheita de verão sul-africano, corte fino e fermentação natural ao sol até alcançar cor âmbar-rubi e doçura livre de taninos.',
      topNose: 'Erva-doce adocicada, folhas de menta fresca e mel silvestre suave.',
      heartPalate: 'Notas amadeiradas de baunilha natural do rooibos, feno doce e calêndula floral.',
      baseFinish: 'Licoroso, aveludado, digestivo e completamente sem amargor nem cafeína.',
      aromaticSummary:
        'Terroir exclusivo sul-africano de corpo macio e naturalmente adocicado, elevado por botânicos digestivos refrescantes.',
    },
    en: {
      exactOrigin:
        'Cederberg Mountains, Western Cape, South Africa (the sole native terroir of Aspalathus linearis), paired with sweet fennel, mint, and calendula petals.',
      harvestAltitude: '450m – 900m (Fynbos sandstone soils)',
      cultivarAndProcess:
        'Aspalathus linearis · Sun-cured and naturally fermented to develop copper-ruby depth with zero caffeine and virtually zero astringent tannins.',
      topNose: 'Sweet aromatic fennel seed, cool garden mint, and warm wildflowers.',
      heartPalate: 'Signature red bush vanilla-woodiness layered with golden calendula and soft herbs.',
      baseFinish: 'Velvety, rounded, soothing digestive finish that never turns bitter.',
      aromaticSummary:
        'Single-origin South African red bush delivering natural honeyed warmth alongside cooling fennel and mint.',
    },
    es: {
      exactOrigin:
        'Montañas Cederberg, Cabo Occidental, Sudáfrica (único terroir nativo de Aspalathus linearis), combinado con hinojo, menta y pétalos de caléndula.',
      harvestAltitude: '450m – 900m (Suelos areniscos Fynbos)',
      cultivarAndProcess:
        'Aspalathus linearis · Fermentación natural al sol sudafricano hasta lograr tono rubí ámbar sin cafeína ni taninos astringentes.',
      topNose: 'Hinojo dulce, hojas frescas de menta y miel floral suave.',
      heartPalate: 'Matices amaderados de vainilla natural del rooibos y caléndula.',
      baseFinish: 'Textura aterciopelada, digestiva y sin amargor.',
      aromaticSummary:
        'Terroir exclusivo sudafricano de cuerpo suave y notas herbales refrescantes.',
    },
  },
  'vermelho-intenso': {
    pt: {
      exactOrigin:
        'Flores inteiras de Hibiscus sabdariffa de regiões tropicais secas de alta insolação combinadas a morango, amora, framboesa liofilizados e maçã.',
      harvestAltitude: '300m – 800m (Alta insolação tropical)',
      cultivarAndProcess:
        'Hibiscus sabdariffa & Berries liofilizados · Liofilização a frio das frutas vermelhas para preservar antocianinas, aroma vivo de fruta fresca e cor rubi profunda.',
      topNose: 'Framboesa fresca, morango silvestre e acidez floral vibrante de hibisco.',
      heartPalate: 'Compota leve de amora, cranberry suculento e base adocicada de maçã.',
      baseFinish: 'Brilhante, ácido na medida certa e refrescante, com persistência de frutas vermelhas.',
      aromaticSummary:
        'Intensidade cromática natural em rubi vivo e acidez frutada comparável a um rosé jovem ou espumante de frutas.',
    },
    en: {
      exactOrigin:
        'Sun-drenched whole Hibiscus sabdariffa calyces blended with freeze-dried strawberries, blackberries, raspberries, and orchard apple.',
      harvestAltitude: '300m – 800m (High-sunshine tropical belts)',
      cultivarAndProcess:
        'Hibiscus sabdariffa & Freeze-Dried Berries · Cold freeze-drying locks in true berry aromatics, natural ruby pigments, and crisp tartness.',
      topNose: 'Bright raspberry, wild strawberry, and lively floral hibiscus.',
      heartPalate: 'Juicy blackberry compote, cranberry snap, and soft orchard apple balance.',
      baseFinish: 'Crisp, mouth-watering tart-fruity finish ideal iced or in zero-proof cocktails.',
      aromaticSummary:
        'Vibrant natural ruby infusion mirroring the crisp acidity and berry perfume of a dry fruit rosé.',
    },
    es: {
      exactOrigin:
        'Flores enteras de Hibiscus sabdariffa de alta insolación tropical junto a fresa, mora, frambuesa liofilizadas y manzana.',
      harvestAltitude: '300m – 800m (Zonas tropicales soleadas)',
      cultivarAndProcess:
        'Hibiscus sabdariffa y frutos rojos liofilizados · Liofilización en frío para conservar color rubí intenso y aroma frutal intacto.',
      topNose: 'Frambuesa fresca, fresa silvestre y flor de hibisco.',
      heartPalate: 'Mora jugosa, arándano rojo y fondo suave de manzana.',
      baseFinish: 'Final ácido vibrante, limpio y altamente refrescante.',
      aromaticSummary:
        'Infusión rubí de gran expresión aromática y acidez frutal elegante.',
    },
  },
  'rtd-vermelho-intenso': {
    pt: {
      exactOrigin:
        'Infusão real em água quente de flores de Hibiscus sabdariffa e frutas vermelhas selecionadas, microfiltrada e gaseificada na origem em lote artesanal.',
      harvestAltitude: '300m – 800m (Botânicos de alta insolação)',
      cultivarAndProcess:
        'Extração integral sem pós nem extratos sintéticos · Carbonatação fina estilo espumante em lata sleek 269ml com estabilidade de 12 meses.',
      topNose: 'Efervescência cítrica de frutas vermelhas recém-maceradas e hibisco floral.',
      heartPalate: 'Morango e framboesa leves equilibrados por perlage fina e baixa caloria.',
      baseFinish: 'Seco, crocante e refrescante no palato como um spritz sem álcool.',
      aromaticSummary:
        'A mesma alma botânica do Vermelho Intenso a granel traduzida em bebida pronta gaseificada de alta precisão.',
    },
    en: {
      exactOrigin:
        'Real hot-steeped infusion of whole Hibiscus sabdariffa flowers and red berries, micro-filtered and finely carbonated into 269ml sleek cans.',
      harvestAltitude: '300m – 800m (Sun-grown hibiscus & berries)',
      cultivarAndProcess:
        'True leaf & flower brew (zero powdered extracts) · Fine sparkling carbonation preserving low-calorie clean clarity.',
      topNose: 'Sparkling crushed berries and lifted hibiscus aromatics.',
      heartPalate: 'Crisp strawberry-raspberry lift buoyed by delicate, dry effervescence.',
      baseFinish: 'Clean, zero-proof spritz finish served chilled at 3°C–6°C.',
      aromaticSummary:
        'Full botanical depth from real loose-leaf brewing translated into crisp sparkling ready-to-drink hospitality format.',
    },
    es: {
      exactOrigin:
        'Infusión real en agua caliente de flores de Hibiscus sabdariffa y frutos rojos, microfiltrada y gasificada en lata sleek 269ml.',
      harvestAltitude: '300m – 800m (Botánicos de alta insolación)',
      cultivarAndProcess:
        'Infusión auténtica sin polvos ni extractos artificiales · Burbuja fina y fórmula limpia baja en calorías.',
      topNose: 'Frutos rojos efervescentes e hibisco floral.',
      heartPalate: 'Fresa y frambuesa frescas con burbuja seca.',
      baseFinish: 'Final limpio estilo spritz sin alcohol.',
      aromaticSummary:
        'Toda la autenticidad de la infusión a granel en formato listo para beber.',
    },
  },
  'rtd-rose': {
    pt: {
      exactOrigin:
        'Infusão natural de cascas aromáticas de laranja doce e tangerina mediterrânea com capim-limão fresco, suavemente gaseificada.',
      harvestAltitude: '250m – 750m (Pomares cítricos e cultivo tropical)',
      cultivarAndProcess:
        'Citrus sinensis, Citrus reticulata & Cymbopogon · Maceração aromática a quente seguida de resfriamento rápido e gaseificação fina.',
      topNose: 'Óleos essenciais de tangerina fresca, flor de laranjeira e capim-limão.',
      heartPalate: 'Cítrico frutado elegante, acidez macia de aperitivo e leve dulzor natural.',
      baseFinish: 'Final leve, seco e luminoso que lembra um aperitivo rosé botânico.',
      aromaticSummary:
        'Cítricos maduros e capim-limão com perlage delicada, ideal para welcome drinks e serviço de piscina ou brunch.',
    },
    en: {
      exactOrigin:
        'Real hot-steeped infusion of sweet orange peel, aromatic mandarin zest, and fresh lemongrass with fine sparkling carbonation.',
      harvestAltitude: '250m – 750m (Citrus groves & tropical herbs)',
      cultivarAndProcess:
        'Citrus sinensis, Citrus reticulata & Lemongrass · Flash-chilled real infusion with crisp, dry sparkling texture.',
      topNose: 'Fresh tangerine oil, orange blossom, and bright crushed lemongrass.',
      heartPalate: 'Delicate aperitif-style citrus fruitiness with balanced acidity.',
      baseFinish: 'Crisp, champagne-like zero-proof lift for sunlit brunches and events.',
      aromaticSummary:
        'Aperitif-inspired sparkling botanical infusion highlighting fragrant mandarin and vibrant lemongrass.',
    },
    es: {
      exactOrigin:
        'Infusión natural de piel de naranja dulce, mandarina aromática y hierba limón fresca con gasificación fina.',
      harvestAltitude: '250m – 750m (Huertos cítricos y cultivo tropical)',
      cultivarAndProcess:
        'Infusión real enfriada en origen con burbuja fina elegante de baja caloría.',
      topNose: 'Aceite de mandarina fresca, azahar y hierba limón.',
      heartPalate: 'Fruta cítrica delicada con perfil de aperitivo seco.',
      baseFinish: 'Final luminoso y burbujeante sin alcohol.',
      aromaticSummary:
        'Perfil sofisticado de aperitivo botánico ideal para welcome drinks.',
    },
  },
  'rtd-cha-verde-detox': {
    pt: {
      exactOrigin:
        'Folhas inteiras de chá verde japonês/asiático infusionadas em temperatura controlada com gengibre fresco e limão, com gás suave.',
      harvestAltitude: '550m – 1.000m (Encostas subtropicais e serras asiáticas)',
      cultivarAndProcess:
        'Camellia sinensis (Chá Verde) + Zingiber officinale · Infusão protegida para preservar catequinas antioxidantes (EGCG) sem extrair amargor.',
      topNose: 'Limão fresco espremido, folha verde tostada suave e gengibre aromático.',
      heartPalate: 'Herbáceo limpo de chá verde com efervescência leve e picância gentil.',
      baseFinish: 'Extremamente refrescante, seco e revigorante para almoços e pausas ativas.',
      aromaticSummary:
        'Energia moderada e antioxidantes reais de folha inteira combinados ao corte cítrico do limão e gengibre.',
    },
    en: {
      exactOrigin:
        'Whole-leaf Asian green tea steeped at controlled temperature with fresh ginger root, crisp lemon peel, and gentle carbonation.',
      harvestAltitude: '550m – 1,000m (Highland green tea gardens)',
      cultivarAndProcess:
        'Camellia sinensis (Green Tea) + Ginger · Temperature-controlled brew preserving natural catechins and crisp aromatics.',
      topNose: 'Freshly zested lemon, bright green tea leaf, and lively ginger snap.',
      heartPalate: 'Crisp vegetal green tea clarity lifted by subtle fizz and warming spice.',
      baseFinish: 'Ultra-clean, refreshing, low-sugar daytime functional finish.',
      aromaticSummary:
        'Real whole-leaf green tea antioxidants brightened by sparkling lemon and warming ginger.',
    },
    es: {
      exactOrigin:
        'Té verde de hoja entera infusionado a temperatura controlada con jengibre fresco, limón y burbuja suave.',
      harvestAltitude: '550m – 1.000m (Jardines de montaña)',
      cultivarAndProcess:
        'Camellia sinensis + Jengibre · Extracción precisa que preserva catequinas antioxidantes sin amargor.',
      topNose: 'Limón fresco, hoja verde y jengibre vivo.',
      heartPalate: 'Té verde limpio con efervescencia delicada y toque picante.',
      baseFinish: 'Final seco, hidratante y revitalizante.',
      aromaticSummary:
        'Funcionalidad antioxidante real de hoja entera con frescor cítrico.',
    },
  },
  'long-sono': {
    pt: {
      exactOrigin:
        'Capítulos inteiros de camomila (Matricaria chamomilla), melissa oficial, capim-limão e flores azuis de lavanda de cultivo de altitude amena.',
      harvestAltitude: '600m – 1.200m (Valles florais e altitude amena)',
      cultivarAndProcess:
        'Flores integrais secas à sombra · Preservação dos óleos essenciais de bisabolol, citral e linalol para máxima potência calmante noturna.',
      topNose: 'Lavanda provençal suave, maçã doce da camomila e frescor citral da melissa.',
      heartPalate: 'Infusão macia, floral-melada e envolvente sem qualquer traço de cafeína.',
      baseFinish: 'Relaxamento aromático prolongado ideal para serviço noturno (turn-down).',
      aromaticSummary:
        'Arquitetura floral calmante com óleos essenciais intactos de camomila integral, melissa e lavanda.',
    },
    en: {
      exactOrigin:
        'Whole chamomile blossoms (Matricaria chamomilla), lemon balm (Melissa officinalis), lemongrass, and aromatic lavender buds.',
      harvestAltitude: '600m – 1,200m (Temperate botanical valleys)',
      cultivarAndProcess:
        'Shade-dried whole blossoms · Preserves delicate bisabolol, citral, and linalool aromatics for late-evening serenity.',
      topNose: 'Soft Provençal lavender, sweet apple-like chamomile, and crisp lemon balm.',
      heartPalate: 'Silky, honeyed floral infusion with soothing herbal warmth.',
      baseFinish: 'Gentle, lingering nighttime serenity crafted for luxury turn-down service.',
      aromaticSummary:
        'Pure whole-flower nocturnal infusion uniting honeyed chamomile with calming lavender and melissa.',
    },
    es: {
      exactOrigin:
        'Flores enteras de manzanilla, melisa, hierba limón y brotes aromáticos de lavanda de cultivo de altitud.',
      harvestAltitude: '600m – 1.200m (Valles florales templados)',
      cultivarAndProcess:
        'Secado a la sombra de flores enteras · Conserva aceites esenciales calmantes intactos.',
      topNose: 'Lavanda suave, manzanilla dulce y melisa cítrica.',
      heartPalate: 'Infusión floral sedosa y envolvente sin cafeína.',
      baseFinish: 'Cierre sereno ideal para descanso nocturno.',
      aromaticSummary:
        'Sinergia floral nocturna de manzanilla integral, melisa y lavanda.',
    },
  },
  'long-relaxa': {
    pt: {
      exactOrigin:
        'Menta doce selecionada (Mentha spicata), sementes aromáticas de erva-doce mediterrânea e pétalas douradas de calêndula.',
      harvestAltitude: '450m – 950m (Campos herbais ensolarados)',
      cultivarAndProcess:
        'Corte de folhas e sementes inteiras · Secagem ventilada sem moagem fina para manter o perfume limpo de hortelã doce e anis natural.',
      topNose: 'Menta doce cristalina e toque anisado delicado de erva-doce.',
      heartPalate: 'Corpo leve, macio e equilibrado com floral gentil de calêndula.',
      baseFinish: 'Hálito fresco e sensação de pausa e leveza respiratória.',
      aromaticSummary:
        'Equilíbrio herbal puro que desacelera sem sonolência, perfeito para intervalos conscientes durante o dia.',
    },
    en: {
      exactOrigin:
        'Selected sweet spearmint leaves, aromatic Mediterranean fennel seeds, and golden calendula petals.',
      harvestAltitude: '450m – 950m (Sun-warmed herb fields)',
      cultivarAndProcess:
        'Whole-leaf & whole-seed botanical cut · Air-cured cleanly to retain natural anise sweetness and cooling spearmint oils.',
      topNose: 'Crystal-clean sweet mint and delicate anise-like fennel.',
      heartPalate: 'Airy, soothing herbal balance softened by golden calendula.',
      baseFinish: 'Refreshing palate lift encouraging calm daytime pause without drowsiness.',
      aromaticSummary:
        'Gentle daytime botanical blend pairing cooling spearmint clarity with naturally sweet fennel.',
    },
    es: {
      exactOrigin:
        'Hojas seleccionadas de menta dulce, semillas aromáticas de hinojo mediterráneo y pétalos dorados de caléndula.',
      harvestAltitude: '450m – 950m (Campos herbales soleados)',
      cultivarAndProcess:
        'Corte de hoja y semilla entera para preservar el frescor mentolado y dulzor anisado.',
      topNose: 'Menta dulce limpia y toque sutil de hinojo.',
      heartPalate: 'Cuerpo ligero y equilibrado con caléndula floral.',
      baseFinish: 'Sensación fresca y serena durante la jornada.',
      aromaticSummary:
        'Infusión de pausa consciente con menta dulce y hinojo natural.',
    },
  },
  'long-foco': {
    pt: {
      exactOrigin:
        'Chá verde chinês de folha tradicional (regiões de Zhejiang / Fujian) harmonizado com alecrim mediterrâneo, ginkgo biloba e casca de limão.',
      harvestAltitude: '700m – 1.250m (Montanhas chinesas e colinas calcárias)',
      cultivarAndProcess:
        'Camellia sinensis + Rosmarinus officinalis · Secagem em tambor (pan-firing) para acentuar frescor herbáceo e liberar cafeína associada à L-teanina.',
      topNose: 'Alecrim fresco resinado, casca de limão e nota vegetal limpa de chá verde.',
      heartPalate: 'Corpo médio estruturado com frescor balsâmico e mineralidade suave.',
      baseFinish: 'Finalização nítida e estimulante, com foco sustentado sem picos de agitação.',
      aromaticSummary:
        'Chá verde chinês de montanha com alecrim aromático para lucidez mental e clareza sensorial.',
    },
    en: {
      exactOrigin:
        'Chinese mountain green tea (Zhejiang / Fujian leaf tradition) paired with Mediterranean rosemary, ginkgo biloba, and lemon peel.',
      harvestAltitude: '700m – 1,250m (Mountain green tea estates)',
      cultivarAndProcess:
        'Camellia sinensis + Rosemary · Traditional pan-fired green leaf delivering steady caffeine buffered by natural L-theanine.',
      topNose: 'Aromatic piney rosemary needles, bright lemon peel, and crisp green leaf.',
      heartPalate: 'Focused, clean herbal-mineral body with invigorating freshness.',
      baseFinish: 'Crisp, clear finish sustaining mental sharpness without coffee jitters.',
      aromaticSummary:
        'Highland Chinese green tea infused with crisp rosemary and ginkgo for clear, sustained focus.',
    },
    es: {
      exactOrigin:
        'Té verde chino de montaña (tradición Zhejiang / Fujian) junto a romero mediterráneo, ginkgo biloba y piel de limón.',
      harvestAltitude: '700m – 1.250m (Montañas de té verde)',
      cultivarAndProcess:
        'Camellia sinensis + Romero · Tostado tradicional ligero para preservar frescor herbáceo y L-teanina.',
      topNose: 'Romero aromático, limón fresco y hoja verde limpia.',
      heartPalate: 'Cuerpo medio herbáceo-mineral muy nítido.',
      baseFinish: 'Final despejado y estimulante de claridad prolongada.',
      aromaticSummary:
        'Té verde chino de altura con romero para concentración limpia.',
    },
  },
  'long-energia': {
    pt: {
      exactOrigin:
        'Chá preto encorpado do Ceilão (Sri Lanka) combinado com canela em casca, gengibre seco, especiarias e toque amazônico de guaraná.',
      harvestAltitude: '1.100m – 1.700m (Plantações de média-alta altitude)',
      cultivarAndProcess:
        'Camellia sinensis var. assamica & Paullinia cupana · Oxidação completa de folha quebrada nobre associada a especiarias termogênicas.',
      topNose: 'Canela doce quente, especiaria cítrica de gengibre e chá preto maltado.',
      heartPalate: 'Corpo vigoroso, amadeirado-especiado com calor contínuo na boca.',
      baseFinish: 'Retrogosto estimulante, limpo e duradouro para manhãs de alta performance.',
      aromaticSummary:
        'Vigor natural do chá preto do Ceilão unido a especiarias aromáticas e guaraná de liberação progressiva.',
    },
    en: {
      exactOrigin:
        'Full-bodied Ceylon black tea layered with warm cinnamon bark, dried ginger root, aromatic spices, and Amazonian guaraná.',
      harvestAltitude: '1,100m – 1,700m (Mid-to-high grown Ceylon estates)',
      cultivarAndProcess:
        'Camellia sinensis + Guaraná & Spices · Full-oxidized black tea blended with thermogenic roots for sustained natural vitality.',
      topNose: 'Warm cinnamon spice, zesty dried ginger, and rich malted black tea.',
      heartPalate: 'Bold, structured spice-and-amber body with comforting heat.',
      baseFinish: 'Clean, invigorating finish offering steady vitality without sudden crash.',
      aromaticSummary:
        'High-character Ceylon black tea energized by warming kitchen spices and Amazonian guaraná.',
    },
    es: {
      exactOrigin:
        'Té negro con cuerpo de Ceilán (Sri Lanka) junto a canela, jengibre seco, especias y un toque amazónico de guaraná.',
      harvestAltitude: '1.100m – 1.700m (Plantaciones de altitud)',
      cultivarAndProcess:
        'Camellia sinensis + Guaraná y especias · Oxidación completa con especias termogénicas naturales.',
      topNose: 'Canela cálida, jengibre especiado y té negro maltoso.',
      heartPalate: 'Cuerpo intenso, especiado y envolvente.',
      baseFinish: 'Retrogusto vigorizante, limpio y sostenido.',
      aromaticSummary:
        'Té negro de Ceilán potenciado con especias nobles y guaraná amazónico.',
    },
  },
  'long-imunidade': {
    pt: {
      exactOrigin:
        'Flores inteiras de hibisco, frutos de sabugueiro (Sambucus nigra), raiz de equinácea purpúrea e frutas vermelhas selecionadas.',
      harvestAltitude: '500m – 1.150m (Cultivo temperado e tropical de berries)',
      cultivarAndProcess:
        'Botânicos funcionais ricos em flavonoides · Secagem rápida com preservação dos pigmentos antociânicos e fitoquímicos da equinácea.',
      topNose: 'Frutas silvestres escuras, sabugueiro maduro e hibisco floral.',
      heartPalate: 'Textura suculenta de compota rústica com acidez equilibrada e nota herbal discreta.',
      baseFinish: 'Acolhedor, vibrante e livre de cafeína para reforço diário em qualquer hora.',
      aromaticSummary:
        'Densidade botânica de sabugueiro e equinácea suavizada pela expressividade frutada das berries.',
    },
    en: {
      exactOrigin:
        'Whole hibiscus blossoms, European elderberries (Sambucus nigra), purple echinacea, and freeze-dried orchard berries.',
      harvestAltitude: '500m – 1,150m (Temperate botanical & berry zones)',
      cultivarAndProcess:
        'Flavonoid-rich functional cut · Gentle drying retains elderberry anthocyanins and whole echinacea botanicals.',
      topNose: 'Dark wild berries, ripe elderberry jam, and crimson hibiscus.',
      heartPalate: 'Lush compote-like fruit texture tempered by subtle herbal depth.',
      baseFinish: 'Bright, comforting, caffeine-free cup crafted for year-round resilience.',
      aromaticSummary:
        'Rich elderberry and echinacea botanicals harmonized with vibrant hibiscus berry brightness.',
    },
    es: {
      exactOrigin:
        'Flores de hibisco, bayas de saúco (Sambucus nigra), equinácea y frutos rojos seleccionados.',
      harvestAltitude: '500m – 1.150m (Valles templados y cultivo frutal)',
      cultivarAndProcess:
        'Corte funcional rico en flavonoides con secado suave para preservar antocianinas.',
      topNose: 'Frutos oscuros del bosque, saúco maduro e hibisco.',
      heartPalate: 'Textura jugosa de compota frutal y fondo herbal equilibrado.',
      baseFinish: 'Final cálido, vivo y sin cafeína.',
      aromaticSummary:
        'Complejidad botánica de saúco y equinácea con perfil frutal brillante.',
    },
  },
  'long-desinflama': {
    pt: {
      exactOrigin:
        'Rizomas de cúrcuma dourada pura, gengibre picante, capim-santo aromático e grãos de pimenta-preta para biodisponibilidade da curcumina.',
      harvestAltitude: '400m – 950m (Solos tropicais ricos em minerais)',
      cultivarAndProcess:
        'Curcuma longa + Piper nigrum · Corte de raízes desidratadas que libera coloração dourada intensa e sinergia ativa entre piperina e curcumina.',
      topNose: 'Cúrcuma terrosa vibrante, limão-erva do capim-santo e gengibre fresco.',
      heartPalate: 'Especiaria dourada macia, quente e levemente apimentada sem agressividade.',
      baseFinish: 'Calor digestivo reconfortante e persistência terrosa-cítrica limpa.',
      aromaticSummary:
        'Formulação dourada ancestral onde o frescor do capim-santo ilumina o perfil terroso da cúrcuma pura.',
    },
    en: {
      exactOrigin:
        'Pure golden turmeric rhizomes, warming ginger, aromatic lemongrass, and whole black peppercorn to enhance curcumin bioavailability.',
      harvestAltitude: '400m – 950m (Mineral-rich tropical belts)',
      cultivarAndProcess:
        'Curcuma longa + Piper nigrum · Dried root blend engineered for luminous golden extraction and natural piperine synergy.',
      topNose: 'Earthy golden turmeric, fragrant lemongrass, and brisk ginger.',
      heartPalate: 'Warming golden spice balanced by gentle citrus-grass brightness and mild pepper warmth.',
      baseFinish: 'Soothing, golden-toned comfort ideal post-meal or in spa wellness rituals.',
      aromaticSummary:
        'Vibrant golden turmeric root elevated by crisp lemongrass and warming black pepper.',
    },
    es: {
      exactOrigin:
        'Rizomas de cúrcuma dorada pura, jengibre, hierba santa aromática y pimienta negra para potenciar la absorción de curcumina.',
      harvestAltitude: '400m – 950m (Suelos tropicales minerales)',
      cultivarAndProcess:
        'Curcuma longa + Piper nigrum · Raíces deshidratadas en corte grueso de extracción dorada intensa.',
      topNose: 'Cúrcuma terrosa vibrante, hierba limón y jengibre.',
      heartPalate: 'Especia cálida y dorada suavizada por notas cítricas.',
      baseFinish: 'Final reconfortante y digestivo sin cafeína.',
      aromaticSummary:
        'Sinergia funcional de cúrcuma dorada, jengibre y pimienta negra.',
    },
  },
  'long-spice-detox': {
    pt: {
      exactOrigin:
        'Vagens aromáticas de cardamomo verde, sementes de erva-doce, cascas de canela e cravo-da-índia em corte nobre inspirada na rota das especiarias.',
      harvestAltitude: '600m – 1.300m (Ghats ocidentais e zonas de especiarias)',
      cultivarAndProcess:
        'Elettaria cardamomum & Especiarias Inteiras · Fragmentação controlada pré-envase para reter o óleo essencial perfumado dentro das vagens de cardamomo.',
      topNose: 'Cardamomo verde mentolado-balsâmico, cravo quente e canela perfumada.',
      heartPalate: 'Doçura natural da erva-doce que arredonda as especiarias orientais sem adstringência.',
      baseFinish: 'Perfume exótico marcante, limpo e sem cafeína para pós-jantar ou chá da tarde.',
      aromaticSummary:
        'Chai botânico sem cafeína focado na elegância aromática do cardamomo verde e da erva-doce.',
    },
    en: {
      exactOrigin:
        'Aromatic green cardamom pods, sweet fennel seeds, Ceylon cinnamon bark, and whole cloves inspired by classic spice-route infusions.',
      harvestAltitude: '600m – 1,300m (Western Ghats & spice highlands)',
      cultivarAndProcess:
        'Elettaria cardamomum & Whole Spices · Coarse pre-pack cracking preserves volatile green cardamom oils and clove warmth.',
      topNose: 'Eucalyptus-bright green cardamom, aromatic clove bud, and warm cinnamon.',
      heartPalate: 'Naturally sweet fennel rounds out bold eastern spices with graceful lightness.',
      baseFinish: 'Exotic, clean, caffeine-free aromatic trail lingering on the palate.',
      aromaticSummary:
        'Caffeine-free botanical masala balancing luminous green cardamom with sweet fennel.',
    },
    es: {
      exactOrigin:
        'Vainas de cardamomo verde, semillas de hinojo, canela y clavo de olor de tradición oriental.',
      harvestAltitude: '600m – 1.300m (Zonas montañosas de especias)',
      cultivarAndProcess:
        'Elettaria cardamomum y especias enteras · Molienda gruesa controlada para proteger los aceites volátiles.',
      topNose: 'Cardamomo verde balsámico, clavo y canela perfumada.',
      heartPalate: 'Hinojo dulce que suaviza la complejidad de las especias.',
      baseFinish: 'Estela exótica, fresca y libre de cafeína.',
      aromaticSummary:
        'Chai botánico sin cafeína centrado en el cardamomo verde e hinojo.',
    },
  },
};

function normKey(v: unknown): string {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveBlendTerroirDetails(
  blend: OriginBlendLike,
  language: 'pt' | 'en' | 'es' = 'pt'
): BlendTerroirDetails {
  const id = normKey(blend?.id);
  const direct = TERROIR_BY_ID[id];
  if (direct) {
    return direct[language] || direct.pt;
  }

  const nameSlug = normKey(blend?.name).replace(/[^a-z0-9]+/g, '-');
  const byName = TERROIR_BY_ID[nameSlug];
  if (byName) {
    return byName[language] || byName.pt;
  }

  const origin = resolveBlendOriginLeaf(blend, language);
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;
  const ingredientsText =
    Array.isArray(blend?.ingredients) && blend.ingredients.length > 0
      ? blend.ingredients.slice(0, 4).join(', ')
      : origin.leafLabel;

  if (origin.originId === 'ceilao') {
    return {
      exactOrigin: tr(
        `Jardins de altitude do Sri Lanka (antigo Ceilão) — base ${ingredientsText}.`,
        `Highland tea gardens of Sri Lanka (Ceylon) — ${ingredientsText}.`,
        `Jardines de altura de Sri Lanka (Ceilán) — ${ingredientsText}.`
      ),
      harvestAltitude: tr('1.200m – 1.850m (High-Grown)', '1,200m – 1,850m (High-Grown)', '1.200m – 1.850m (High-Grown)'),
      cultivarAndProcess: tr(
        'Camellia sinensis var. assamica · Folha inteira com oxidação controlada e secagem lenta.',
        'Camellia sinensis var. assamica · Full-leaf controlled oxidation and slow firing.',
        'Camellia sinensis var. assamica · Hoja entera con oxidación controlada.'
      ),
      topNose: tr('Notas cítricas sutis, madeira nobre e malte fresco.', 'Subtle citrus lift, seasoned wood, and fresh malt.', 'Cítricos sutiles, madera noble y malta fresca.'),
      heartPalate: tr('Corpo estruturado e adocicado na xícara com taninos elegantes.', 'Structured, rounded amber body with refined tannins.', 'Cuerpo estructurado y elegante en taza.'),
      baseFinish: tr('Persistência limpa, seca e envolvente.', 'Clean, lingering, polished finish.', 'Final limpio y persistente.'),
      aromaticSummary: tr(
        'Expressão clássica do Ceilão com clareza aromática para serviço em sala.',
        'Classic Ceylon character with crisp aromatic clarity for tableside service.',
        'Expresión clásica de Ceilán con claridad aromática.'
      ),
    };
  }

  if (origin.originId === 'japao' || origin.originId === 'china') {
    return {
      exactOrigin: tr(
        `Cultivo tradicional de altitude em ${origin.countryLabel} — ${ingredientsText}.`,
        `Traditional mountain tea cultivation in ${origin.countryLabel} — ${ingredientsText}.`,
        `Cultivo tradicional de altura en ${origin.countryLabel} — ${ingredientsText}.`
      ),
      harvestAltitude: tr('600m – 1.250m (Encostas de montanha)', '600m – 1,250m (Mountain hillsides)', '600m – 1.250m (Laderas de montaña)'),
      cultivarAndProcess: tr(
        'Camellia sinensis · Colheita de primavera de folhas jovens com fixação suave para preservar L-teanina e frescor.',
        'Camellia sinensis · Spring harvest gently fixed to preserve natural sweetness and L-theanine.',
        'Camellia sinensis · Cosecha de primavera fijada suavemente para preservar L-teanina.'
      ),
      topNose: tr('Folha verde fresca, notas florais delicadas e brisa vegetal.', 'Fresh spring leaf, delicate florals, and crisp botanical lift.', 'Hoja verde fresca, notas florales y brisa vegetal.'),
      heartPalate: tr('Umami sutil, doçura natural da folha e frescor equilibrado.', 'Subtle umami, tender leaf sweetness, and balanced freshness.', 'Sutil umami, dulzor vegetal y frescor equilibrado.'),
      baseFinish: tr('Retrogosto sedoso, mineral e sem adstringência excessiva.', 'Silky, mineral finish free from sharp astringency.', 'Retrogusto sedoso y mineral.'),
      aromaticSummary: tr(
        'Pureza vegetal de montanha com acabamento floral elegante.',
        'Clean mountain green leaf clarity paired with poised floral delicacy.',
        'Pureza vegetal de montaña con delicadeza floral.'
      ),
    };
  }

  return {
    exactOrigin: tr(
      `Seleção botânica de origem controlada (${origin.leafLabel}) — ${ingredientsText}.`,
      `Controlled-origin botanical selection (${origin.leafLabel}) — ${ingredientsText}.`,
      `Selección botánica de origen controlado (${origin.leafLabel}) — ${ingredientsText}.`
    ),
    harvestAltitude: tr('400m – 1.100m (Campos solares e vales aromáticos)', '400m – 1,100m (Sunlit valleys & herb fields)', '400m – 1.100m (Valles soleados)'),
    cultivarAndProcess: tr(
      'Botânicos integrais sem Camellia sinensis · Secagem lenta que preserva óleos essenciais voláteis.',
      'Whole-cut caffeine-free botanicals · Slow dehydration protecting volatile essential oils.',
      'Botánicos integrales sin cafeína · Secado lento que protege los aceites esenciales.'
    ),
    topNose: tr('Ervas aromáticas frescas, flores suaves e nuances frutadas.', 'Fresh aromatic herbs, soft blossoms, and bright fruit lift.', 'Hierbas aromáticas frescas, flores y matices frutales.'),
    heartPalate: tr('Infusão macia, equilibrada e livre de amargor ou taninos pesados.', 'Smooth, rounded infusion free of harsh bitterness or tannins.', 'Infusión suave, equilibrada y sin amargor.'),
    baseFinish: tr('Finalização fresca, acolhedora e naturalmente sem cafeína.', 'Clean, soothing, naturally caffeine-free finish.', 'Final limpio, acogedor y sin cafeína.'),
    aromaticSummary: tr(
      'Combinação botânica pura formulada para máxima expressão aromática à mesa.',
      'Pure botanical formulation tuned for full tableside aromatic expression.',
      'Formulación botánica pura de alta expresión aromática.'
    ),
  };
}
