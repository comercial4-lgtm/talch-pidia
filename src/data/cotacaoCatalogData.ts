export type CotacaoLineId = 'granel' | 'saches' | 'bags30g' | 'b2b_portfolio';

export type TeaFamily =
  | 'Chá Branco'
  | 'Mate'
  | 'Oolong'
  | 'Chá Preto'
  | 'Chá Verde'
  | 'Rooibos'
  | 'Infusão'
  | 'Equipamentos & Serviço'
  | 'Revenda & Corporativo';

export interface GranelSku {
  id: string;
  name: string;
  family: TeaFamily;
  price100g: number;
  price500g: number;
  price1kg: number;
}

export interface SacheSku {
  id: string;
  name: string;
  family: TeaFamily;
  priceAte200: number;
  priceAcima200: number;
  priceMiniPouch: number;
  outOfStock?: boolean;
  editionNote?: string;
}

export interface Bag30gSku {
  id: string;
  name: string;
  family: TeaFamily;
  caffeine: 'Sem cafeína' | 'Com cafeína';
}

export interface PortfolioB2bSku {
  id: string;
  name: string;
  family: TeaFamily;
  subtitle: string;
  unitLabel: string;
  variants?: string[];
}

export const TALCHA_WHATSAPP_NUMBER = '5511925963961';
export const TALCHA_WHATSAPP_DISPLAY = '(11) 92596-3961';

export const ATTACHED_PDF_DOCS = [
  {
    id: 'granel',
    title: 'Tabela de Preços à Granel B2B',
    subtitle: '100g (30% Off) · 500g (35% Off) · 1kg (45% Off)',
    href: '/assets/aistudio/ATabela_de_prec_os_a__granel_-_comercial_ATUALIZADO_bbec1f79.pdf',
  },
  {
    id: 'saches',
    title: 'Tabela de Preços Sachês B2B AGO26',
    subtitle: 'Até 200 un. · Acima de 200 un. · Mini Pouch',
    href: '/assets/aistudio/ATabela_de_pre_os_Sach_s_B2B_AGO26_-_Copia_9d626e65.pdf',
  },
  {
    id: 'bags30g',
    title: 'Catálogo Box / Bag 30g 2026',
    subtitle: '11 blends sortidos · R$ 26 / R$ 24 / R$ 22 por volume',
    href: '/assets/aistudio/Bag_30grs_Talch__2026_20a8c221.pdf',
  },
  {
    id: 'apresentacao',
    title: 'Apresentação Institucional B2B',
    subtitle: 'Vapt Vupt, Copos Vidro Duplo, RTD 269ml & Longevidade',
    href: '/assets/aistudio/Apresenta__o_B2B_Talcha__1__707b389c.pdf',
  },
] as const;

/**
 * Extraído integralmente de:
 * ATabela de preços à granel - comercial ATUALIZADO.pdf
 * Colunas: 100g (30% Off) | 500g (35% Off) | 1kg (45% Off)
 */
export const GRANEL_SKUS: GranelSku[] = [
  // Chá Branco (3)
  { id: 'granel-harmonia', name: 'Harmonia', family: 'Chá Branco', price100g: 132, price500g: 614, price1kg: 1039 },
  { id: 'granel-neve-de-fujian', name: 'Neve de Fujian', family: 'Chá Branco', price100g: 207, price500g: 963, price1kg: 1631 },
  { id: 'granel-silver-needle', name: 'Silver Needle', family: 'Chá Branco', price100g: 370, price500g: 1719, price1kg: 2909 },

  // Mate (3)
  { id: 'granel-mate-gengibre-citrus', name: 'Mate Gengibre Citrus Org.', family: 'Mate', price100g: 97, price500g: 448, price1kg: 759 },
  { id: 'granel-mate-hibisco-limao', name: 'Mate Hibisco e Limão Org.', family: 'Mate', price100g: 97, price500g: 448, price1kg: 759 },
  { id: 'granel-mate-verde-org', name: 'Mate Verde Org.', family: 'Mate', price100g: 97, price500g: 448, price1kg: 759 },

  // Oolong (3)
  { id: 'granel-oolong-citrico', name: 'Oolong Cítrico', family: 'Oolong', price100g: 135, price500g: 627, price1kg: 1061 },
  { id: 'granel-oolong-dung-ti', name: 'Oolong Dung Ti Premium', family: 'Oolong', price100g: 248, price500g: 1151, price1kg: 1948 },
  { id: 'granel-oolong-milk-dung-ti', name: 'Oolong Milk Dung Ti Premium', family: 'Oolong', price100g: 296, price500g: 1375, price1kg: 2327 },

  // Chá Preto (8)
  { id: 'granel-cha-do-amor', name: 'Chá do Amor', family: 'Chá Preto', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-cream-earl-grey', name: 'Cream Earl Grey', family: 'Chá Preto', price100g: 124, price500g: 578, price1kg: 979 },
  { id: 'granel-darjeeling-org', name: 'Darjeeling Org.', family: 'Chá Preto', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-earl-grey', name: 'Earl Grey', family: 'Chá Preto', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-english-breakfast', name: 'English Breakfast', family: 'Chá Preto', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-lapsang-souchong', name: 'Lapsang Souchong', family: 'Chá Preto', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-masala-chai', name: 'Masala Chai', family: 'Chá Preto', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-tentacao-cranberry', name: 'Tentação de Cranberry', family: 'Chá Preto', price100g: 117, price500g: 546, price1kg: 924 },

  // Chá Verde (12)
  { id: 'granel-cherry-rose', name: 'Cherry Rose', family: 'Chá Verde', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-delicia-gojiberry', name: 'Delícia de Gojiberry', family: 'Chá Verde', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-deep-detox', name: 'Deep Detox', family: 'Chá Verde', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-genmai-chai', name: 'Genmai Chai', family: 'Chá Verde', price100g: 119, price500g: 553, price1kg: 936 },
  { id: 'granel-hyson-org', name: 'Hyson Org.', family: 'Chá Verde', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-jasmim-de-maio', name: 'Jasmim de Maio', family: 'Chá Verde', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-matcha', name: 'Matcha', family: 'Chá Verde', price100g: 330, price500g: 1425, price1kg: 2041 },
  { id: 'granel-detox', name: 'Detox', family: 'Chá Verde', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-touareg', name: 'Touareg', family: 'Chá Verde', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-vigor', name: 'Vigor', family: 'Chá Verde', price100g: 115, price500g: 533, price1kg: 902 },
  { id: 'granel-hojicha', name: 'Hojicha', family: 'Chá Verde', price100g: 166, price500g: 773, price1kg: 1309 },
  { id: 'granel-kin-sencha', name: 'Kin Sencha', family: 'Chá Verde', price100g: 138, price500g: 643, price1kg: 1089 },

  // Rooibos (12)
  { id: 'granel-equilibrio', name: 'Equilíbrio', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-estrela-guia', name: 'Estrela Guia', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-honeybush', name: 'Honeybush', family: 'Rooibos', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-rooibos-baunilha', name: 'Rooibos Baunilha', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-rooibos-blueberry-org', name: 'Rooibos Blueberry Org.', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-rooibos-canela-maca', name: 'Rooibos Canela e Maçã', family: 'Rooibos', price100g: 123, price500g: 572, price1kg: 968 },
  { id: 'granel-rooibos-caramelo', name: 'Rooibos Caramelo', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-rooibos-lavanda', name: 'Rooibos Lavanda', family: 'Rooibos', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-rooibos-limone', name: 'Rooibos Limone', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-rooibos-org', name: 'Rooibos Org.', family: 'Rooibos', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-rooibos-tropical', name: 'Rooibos Tropical', family: 'Rooibos', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-rooibos-menta-laranja', name: 'Rooibos Menta e Laranja', family: 'Rooibos', price100g: 117, price500g: 546, price1kg: 924 },

  // Infusão (29)
  { id: 'granel-azul-mistico', name: 'Azul Místico', family: 'Infusão', price100g: 152, price500g: 708, price1kg: 1199 },
  { id: 'granel-banana-tropical', name: 'Banana Tropical', family: 'Infusão', price100g: 123, price500g: 572, price1kg: 968 },
  { id: 'granel-bazar-oriental', name: 'Bazar Oriental', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-cha-da-nina', name: 'Chá da Nina', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-curcuma-dourado', name: 'Cúrcuma Dourado', family: 'Infusão', price100g: 125, price500g: 581, price1kg: 984 },
  { id: 'granel-doce-amendoa', name: 'Doce Amêndoa', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-gingerella', name: 'Gingerella', family: 'Infusão', price100g: 116, price500g: 539, price1kg: 913 },
  { id: 'granel-golden-kiwi', name: 'Golden Kiwi', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-frescor-capim-limao', name: 'Frescor de Capim Limão', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-pessego-e-lavanda', name: 'Pêssego e Lavanda', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-anna-banana', name: 'Anna Banana', family: 'Infusão', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-acai-tropical', name: 'Açaí Tropical', family: 'Infusão', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-rubi', name: 'Rubi', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-laranja-physalis', name: 'Laranja Physalis', family: 'Infusão', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-gengibre', name: 'Gengibre', family: 'Infusão', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-herbal-sereno', name: 'Herbal Sereno', family: 'Infusão', price100g: 173, price500g: 806, price1kg: 1364 },
  { id: 'granel-hibiscus-puro', name: 'Hibiscus Puro', family: 'Infusão', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-laranja-citrus', name: 'Laranja Citrus', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-menta', name: 'Menta', family: 'Infusão', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-vermelho-intenso', name: 'Vermelho Intenso', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-rose', name: 'Rosé', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-ritual-do-sono', name: 'Ritual do Sono', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-relax', name: 'Relax', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-melancia-e-menta', name: 'Melancia e Menta', family: 'Infusão', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-mousse-coco-maracuja', name: 'Mousse de Coco com Maracujá', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-gengibre-fresh', name: 'Gengibre Fresh', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
  { id: 'granel-brisa-leve', name: 'Brisa Leve', family: 'Infusão', price100g: 117, price500g: 546, price1kg: 924 },
  { id: 'granel-cacau-puro', name: 'Cacau Puro', family: 'Infusão', price100g: 103, price500g: 481, price1kg: 814 },
  { id: 'granel-calmaria', name: 'Calmaria', family: 'Infusão', price100g: 110, price500g: 513, price1kg: 869 },
];

/**
 * Extraído integralmente de:
 * ATabela de preços Sachês B2B AGO26 - Copia.pdf
 * Colunas: até 200 un. | Acima de 200 un. | No Mini Pouch
 */
export const SACHES_SKUS: SacheSku[] = [
  // Infusão (21)
  { id: 'sache-azul-mistico', name: 'Azul Místico', family: 'Infusão', priceAte200: 5.58, priceAcima200: 3.91, priceMiniPouch: 6.18, editionNote: 'Ed. Ltda' },
  { id: 'sache-banana-tropical', name: 'Banana Tropical', family: 'Infusão', priceAte200: 5.19, priceAcima200: 5.04, priceMiniPouch: 5.79 },
  { id: 'sache-bazar-oriental', name: 'Bazar Oriental', family: 'Infusão', priceAte200: 4.87, priceAcima200: 3.70, priceMiniPouch: 5.47 },
  { id: 'sache-cacau-puro', name: 'Cacau Puro', family: 'Infusão', priceAte200: 4.08, priceAcima200: 3.59, priceMiniPouch: 4.68, editionNote: 'Novo' },
  { id: 'sache-calmaria', name: 'Calmaria', family: 'Infusão', priceAte200: 4.13, priceAcima200: 3.64, priceMiniPouch: 4.73, editionNote: 'Ed. Ltda' },
  { id: 'sache-cha-da-nina', name: 'Chá da Nina', family: 'Infusão', priceAte200: 3.84, priceAcima200: 3.53, priceMiniPouch: 4.44 },
  { id: 'sache-curcuma-dourado', name: 'Cúrcuma Dourado', family: 'Infusão', priceAte200: 4.77, priceAcima200: 4.15, priceMiniPouch: 5.37 },
  { id: 'sache-doce-amendoa', name: 'Doce Amêndoa', family: 'Infusão', priceAte200: 3.79, priceAcima200: 3.69, priceMiniPouch: 4.39 },
  { id: 'sache-frescor-capim-limao', name: 'Frescor de Capim Limão', family: 'Infusão', priceAte200: 3.75, priceAcima200: 3.59, priceMiniPouch: 4.35 },
  { id: 'sache-gengibre-fresh', name: 'Gengibre Fresh', family: 'Infusão', priceAte200: 3.85, priceAcima200: 3.53, priceMiniPouch: 4.45 },
  { id: 'sache-gengibre-puro', name: 'Gengibre Puro', family: 'Infusão', priceAte200: 4.16, priceAcima200: 3.65, priceMiniPouch: 4.76 },
  { id: 'sache-gingerella', name: 'Gingerella', family: 'Infusão', priceAte200: 4.70, priceAcima200: 4.10, priceMiniPouch: 5.30, editionNote: 'Ed. Ltda' },
  { id: 'sache-herbal-sereno', name: 'Herbal Sereno', family: 'Infusão', priceAte200: 4.70, priceAcima200: 7.53, priceMiniPouch: 5.30 },
  { id: 'sache-hibiscus-puro', name: 'Hibiscus Puro', family: 'Infusão', priceAte200: 3.43, priceAcima200: 3.07, priceMiniPouch: 4.03 },
  { id: 'sache-laranja-citrus', name: 'Laranja Citrus', family: 'Infusão', priceAte200: 3.94, priceAcima200: 3.48, priceMiniPouch: 4.54 },
  { id: 'sache-menta', name: 'Menta', family: 'Infusão', priceAte200: 4.25, priceAcima200: 3.73, priceMiniPouch: 4.85 },
  { id: 'sache-mousse-coco-maracuja', name: 'Mousse de Coco Maracujá', family: 'Infusão', priceAte200: 4.11, priceAcima200: 3.62, priceMiniPouch: 4.71 },
  { id: 'sache-relax', name: 'Relax', family: 'Infusão', priceAte200: 4.01, priceAcima200: 3.54, priceMiniPouch: 4.61 },
  { id: 'sache-ritual-do-sono', name: 'Ritual do Sono', family: 'Infusão', priceAte200: 4.25, priceAcima200: 3.73, priceMiniPouch: 4.85 },
  { id: 'sache-rose', name: 'Rosé', family: 'Infusão', priceAte200: 3.35, priceAcima200: 3.01, priceMiniPouch: 3.95 },
  { id: 'sache-vermelho-intenso', name: 'Vermelho Intenso', family: 'Infusão', priceAte200: 3.79, priceAcima200: 3.69, priceMiniPouch: 4.39 },

  // Chá Verde (9)
  { id: 'sache-cherry-rose', name: 'Cherry Rose', family: 'Chá Verde', priceAte200: 3.86, priceAcima200: 3.41, priceMiniPouch: 4.46 },
  { id: 'sache-deep-detox', name: 'Deep Detox', family: 'Chá Verde', priceAte200: 3.97, priceAcima200: 3.51, priceMiniPouch: 4.57 },
  { id: 'sache-delicia-gojiberry', name: 'Delícia de Gojiberry', family: 'Chá Verde', priceAte200: 4.09, priceAcima200: 3.60, priceMiniPouch: 4.69 },
  { id: 'sache-detox', name: 'Detox', family: 'Chá Verde', priceAte200: 3.97, priceAcima200: 3.51, priceMiniPouch: 4.57 },
  { id: 'sache-hyson-org', name: 'Hyson Orgânico', family: 'Chá Verde', priceAte200: 3.69, priceAcima200: 3.28, priceMiniPouch: 4.29 },
  { id: 'sache-jasmim-de-maio', name: 'Jasmim de Maio', family: 'Chá Verde', priceAte200: 4.40, priceAcima200: 3.85, priceMiniPouch: 5.00 },
  { id: 'sache-kin-sencha', name: 'Kin Sencha', family: 'Chá Verde', priceAte200: 6.48, priceAcima200: 5.51, priceMiniPouch: 6.11, outOfStock: true },
  { id: 'sache-touareg', name: 'Touareg', family: 'Chá Verde', priceAte200: 3.22, priceAcima200: 2.91, priceMiniPouch: 3.82 },
  { id: 'sache-vigor', name: 'Vigor', family: 'Chá Verde', priceAte200: 4.71, priceAcima200: 4.10, priceMiniPouch: 5.31 },

  // Oolong (1)
  { id: 'sache-oolong-citrico', name: 'Oolong Cítrico', family: 'Oolong', priceAte200: 4.52, priceAcima200: 3.95, priceMiniPouch: 5.12 },

  // Chá Preto (9)
  { id: 'sache-cha-do-amor', name: 'Chá do Amor', family: 'Chá Preto', priceAte200: 4.17, priceAcima200: 3.67, priceMiniPouch: 4.77 },
  { id: 'sache-cream-earl-grey', name: 'Cream Earl Grey', family: 'Chá Preto', priceAte200: 4.10, priceAcima200: 3.61, priceMiniPouch: 4.70 },
  { id: 'sache-darjeeling-org', name: 'Darjeeling Orgânico', family: 'Chá Preto', priceAte200: 5.12, priceAcima200: 4.43, priceMiniPouch: 5.72 },
  { id: 'sache-earl-grey', name: 'Earl Grey', family: 'Chá Preto', priceAte200: 4.76, priceAcima200: 4.14, priceMiniPouch: 5.36 },
  { id: 'sache-english-breakfast', name: 'English Breakfast', family: 'Chá Preto', priceAte200: 3.54, priceAcima200: 3.16, priceMiniPouch: 4.14 },
  { id: 'sache-grand-yunnan', name: 'Grand Yunnan', family: 'Chá Preto', priceAte200: 4.07, priceAcima200: 3.58, priceMiniPouch: 4.67, outOfStock: true },
  { id: 'sache-lapsang-souchong', name: 'Lapsang Souchong', family: 'Chá Preto', priceAte200: 4.67, priceAcima200: 4.06, priceMiniPouch: 5.27 },
  { id: 'sache-masala', name: 'Masala', family: 'Chá Preto', priceAte200: 4.00, priceAcima200: 3.53, priceMiniPouch: 4.60 },
  { id: 'sache-tentacao-cranberry', name: 'Tentação Cranberry', family: 'Chá Preto', priceAte200: 4.25, priceAcima200: 3.73, priceMiniPouch: 4.85 },

  // Chá Branco (3)
  { id: 'sache-harmonia', name: 'Harmonia', family: 'Chá Branco', priceAte200: 5.04, priceAcima200: 4.36, priceMiniPouch: 5.64 },
  { id: 'sache-neve-de-fujian', name: 'Neve de Fujian', family: 'Chá Branco', priceAte200: 9.41, priceAcima200: 8.28, priceMiniPouch: 10.01 },
  { id: 'sache-silver-needle', name: 'Silver Needle Premium', family: 'Chá Branco', priceAte200: 17.40, priceAcima200: 14.25, priceMiniPouch: 18.00 },

  // Mate (4)
  { id: 'sache-mate-cacau', name: 'Mate Cacau', family: 'Mate', priceAte200: 3.56, priceAcima200: 3.19, priceMiniPouch: 4.16, outOfStock: true },
  { id: 'sache-mate-gengibre-citrus', name: 'Mate Gengibre Citrus Org.', family: 'Mate', priceAte200: 3.57, priceAcima200: 3.18, priceMiniPouch: 4.17 },
  { id: 'sache-mate-hibisco-limao', name: 'Mate Hibisco e Limão Org.', family: 'Mate', priceAte200: 3.56, priceAcima200: 2.88, priceMiniPouch: 4.16 },
  { id: 'sache-mate-verde-org', name: 'Mate Verde Orgânico', family: 'Mate', priceAte200: 2.03, priceAcima200: 1.96, priceMiniPouch: 2.63 },

  // Rooibos (12)
  { id: 'sache-equilibrio', name: 'Equilíbrio', family: 'Rooibos', priceAte200: 3.85, priceAcima200: 3.41, priceMiniPouch: 4.45 },
  { id: 'sache-estrela-guia', name: 'Estrela Guia', family: 'Rooibos', priceAte200: 4.83, priceAcima200: 4.19, priceMiniPouch: 5.43 },
  { id: 'sache-honeybush', name: 'Honeybush', family: 'Rooibos', priceAte200: 3.92, priceAcima200: 3.46, priceMiniPouch: 4.52 },
  { id: 'sache-honeybush-mango', name: 'Honeybush Mango', family: 'Rooibos', priceAte200: 4.07, priceAcima200: 3.58, priceMiniPouch: 4.18, outOfStock: true },
  { id: 'sache-rooibos-baunilha', name: 'Rooibos Baunilha', family: 'Rooibos', priceAte200: 4.31, priceAcima200: 3.78, priceMiniPouch: 4.91 },
  { id: 'sache-rooibos-blueberry-org', name: 'Rooibos Blueberry Orgânico', family: 'Rooibos', priceAte200: 4.35, priceAcima200: 3.81, priceMiniPouch: 4.95 },
  { id: 'sache-rooibos-canela-maca', name: 'Rooibos Canela e Maçã', family: 'Rooibos', priceAte200: 5.21, priceAcima200: 4.50, priceMiniPouch: 5.81 },
  { id: 'sache-rooibos-caramelo', name: 'Rooibos Caramelo', family: 'Rooibos', priceAte200: 4.52, priceAcima200: 3.95, priceMiniPouch: 5.12 },
  { id: 'sache-rooibos-lavanda', name: 'Rooibos Lavanda', family: 'Rooibos', priceAte200: 5.83, priceAcima200: 5.00, priceMiniPouch: 6.43 },
  { id: 'sache-rooibos-limone', name: 'Rooibos Limone', family: 'Rooibos', priceAte200: 4.06, priceAcima200: 3.58, priceMiniPouch: 4.66 },
  { id: 'sache-rooibos-org', name: 'Rooibos Orgânico', family: 'Rooibos', priceAte200: 4.09, priceAcima200: 3.60, priceMiniPouch: 4.69 },
  { id: 'sache-rooibos-tropical', name: 'Rooibos Tropical', family: 'Rooibos', priceAte200: 4.63, priceAcima200: 4.04, priceMiniPouch: 5.23 },
];

/**
 * Extraído integralmente de:
 * Bag 30grs Talchá 2026.pdf
 * Validade: 07/2027 · Peso líquido: 30g (até 10 xícaras) · Preço sugerido revenda: R$ 43,00
 */
export const BAG30G_PRICING_TIERS = [
  { min: 1, max: 23, price: 26, label: '1 a 23 unidades' },
  { min: 24, max: 41, price: 24, label: '24 a 41 unidades' },
  { min: 42, max: Infinity, price: 22, label: 'Acima de 42 unidades' },
] as const;

export const BAG30G_SUGGESTED_RESALE = 43;

export const BAG30G_SKUS: Bag30gSku[] = [
  // Rooibos (Sem cafeína)
  { id: 'bag30-equilibrio', name: 'Equilíbrio', family: 'Rooibos', caffeine: 'Sem cafeína' },
  { id: 'bag30-estrela-guia', name: 'Estrela Guia', family: 'Rooibos', caffeine: 'Sem cafeína' },
  { id: 'bag30-caramelo', name: 'Caramelo', family: 'Rooibos', caffeine: 'Sem cafeína' },
  // Chá Verde (Com cafeína)
  { id: 'bag30-touareg', name: 'Touareg', family: 'Chá Verde', caffeine: 'Com cafeína' },
  { id: 'bag30-cherry-rose', name: 'Cherry Rose', family: 'Chá Verde', caffeine: 'Com cafeína' },
  // Infusão (Sem cafeína)
  { id: 'bag30-gengibre-fresh', name: 'Gengibre Fresh', family: 'Infusão', caffeine: 'Sem cafeína' },
  { id: 'bag30-vermelho-intenso', name: 'Vermelho Intenso', family: 'Infusão', caffeine: 'Sem cafeína' },
  { id: 'bag30-doce-amendoa', name: 'Doce Amêndoa', family: 'Infusão', caffeine: 'Sem cafeína' },
  { id: 'bag30-cha-da-nina', name: 'Chá da Nina', family: 'Infusão', caffeine: 'Sem cafeína' },
  { id: 'bag30-ritual-do-sono', name: 'Ritual do Sono', family: 'Infusão', caffeine: 'Sem cafeína' },
  { id: 'bag30-rose', name: 'Rosé', family: 'Infusão', caffeine: 'Sem cafeína' },
];

/**
 * Extraído integralmente de:
 * Apresentação B2B Talcha (1).pdf
 * Itens de serviço de mesa, equipamentos e linhas especiais sob consulta comercial
 */
export const PORTFOLIO_B2B_SKUS: PortfolioB2bSku[] = [
  {
    id: 'port-vapt-vupt',
    name: 'Preparador de Chá Vapt Vupt',
    family: 'Equipamentos & Serviço',
    subtitle: 'Sistema de extração por gravidade sem pingar — modelos Tritan 500ml, Slim 500ml ou Glass 400ml.',
    unitLabel: 'un.',
    variants: ['Tritan 500ml', 'Slim 500ml', 'Glass 400ml'],
  },
  {
    id: 'port-copo-vidro-duplo',
    name: 'Copo de Vidro Duplo Térmico',
    family: 'Equipamentos & Serviço',
    subtitle: 'Parede dupla térmica de borossilicato para valorização visual da infusão no salão.',
    unitLabel: 'un.',
    variants: ['120ml', '280ml', '350ml', '450ml'],
  },
  {
    id: 'port-amostra-olfativa',
    name: 'Display Amostra Olfativa de Mesa',
    family: 'Equipamentos & Serviço',
    subtitle: 'Base em madeira com tubos de vidro e rolha de cortiça para escolha sensorial dos blends à mesa.',
    unitLabel: 'kit',
    variants: ['Display 6 tubos', 'Display 8 tubos', 'Display 12 tubos'],
  },
  {
    id: 'port-latas-revenda',
    name: 'Latas com Chá a Granel (Revenda)',
    family: 'Revenda & Corporativo',
    subtitle: 'Latas metálicas com proteção UV para empórios, cafeterias, spas e hotéis.',
    unitLabel: 'latas',
    variants: ['Lata 50g', 'Lata 100g'],
  },
  {
    id: 'port-rtd-lata',
    name: 'Chá Gaseificado Pronto para Beber (Lata 269ml)',
    family: 'Revenda & Corporativo',
    subtitle: 'Infusão natural gaseificada para minibares, cafeterias, geladeiras grab-and-go e eventos.',
    unitLabel: 'latas 269ml',
    variants: ['Vermelho Intenso', 'Rosé', 'Chá Verde Detox', 'Caixa Mista'],
  },
  {
    id: 'port-linha-longevidade',
    name: 'Linha Longevidade · Caixa 45g',
    family: 'Revenda & Corporativo',
    subtitle: 'Linha funcional desenvolvida para bem-estar diário e varejo especializado.',
    unitLabel: 'caixas 45g',
    variants: ['Sono', 'Relaxa', 'Foco', 'Energia', 'Imunidade', 'Desinflama', 'Spice Detox'],
  },
  {
    id: 'port-kits-corporativos',
    name: 'Kits & Presentes Corporativos Personalizados',
    family: 'Revenda & Corporativo',
    subtitle: 'Composição sob medida com latas, saches, bags 30g ou Vapt Vupt e personalização com marca.',
    unitLabel: 'kits',
    variants: ['Boas-vindas / Onboarding', 'Brinde Executivo', 'Amenities Hotelaria'],
  },
];

export function getBag30gTierInfo(totalBagUnits: number) {
  if (totalBagUnits >= 42) {
    return {
      unitPrice: 22,
      label: '42+ un. (R$ 22,00/un.)',
      nextThreshold: null as number | null,
      nextPrice: null as number | null,
    };
  }
  if (totalBagUnits >= 24) {
    return {
      unitPrice: 24,
      label: '24 a 41 un. (R$ 24,00/un.)',
      nextThreshold: 42,
      nextPrice: 22,
    };
  }
  return {
    unitPrice: 26,
    label: '1 a 23 un. (R$ 26,00/un.)',
    nextThreshold: 24,
    nextPrice: 24,
  };
}

export function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
