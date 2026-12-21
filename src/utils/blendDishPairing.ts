/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DishPairingFilterId =
  | 'carnes_massas'
  | 'pescados_asiatica'
  | 'brunch_paes'
  | 'sobremesas_confeitaria'
  | 'digestivo_pos';

export interface DishPairingBlendLike {
  id?: string;
  name?: string;
  category?: string;
  categoryLabel?: string;
  pairings?: string;
  foodPairings?: string[];
  occasions?: string[];
  profileHeadline?: string;
  headline?: string;
  sommelierTastingNote?: string;
}

export interface DishPairingInfo {
  pairingIds: DishPairingFilterId[];
  pairingLabels: string[];
  dishSummary: string;
  searchKeywords: string;
}

export const DISH_PAIRING_FILTER_OPTIONS: ReadonlyArray<{
  id: DishPairingFilterId;
  pt: string;
  en: string;
  es: string;
  hintPt: string;
  hintEn: string;
  hintEs: string;
}> = [
  {
    id: 'carnes_massas',
    pt: 'Carnes, Massas & Queijos',
    en: 'Meats, Pasta & Aged Cheese',
    es: 'Carnes, Pastas y Quesos',
    hintPt: 'Carnes grelhadas, massas, risotos e queijos de média ou longa cura',
    hintEn: 'Grilled meats, pasta, risotto and aged cheeses',
    hintEs: 'Carnes a la parrilla, pastas, risottos y quesos curados',
  },
  {
    id: 'pescados_asiatica',
    pt: 'Pescados, Sushi & Saladas',
    en: 'Seafood, Sushi & Salads',
    es: 'Pescados, Sushi y Ensaladas',
    hintPt: 'Salmão, ostras, ceviches, sushi, pokes e pratos leves',
    hintEn: 'Salmon, oysters, ceviche, sushi, poke and crisp salads',
    hintEs: 'Salmón, ostras, ceviches, sushi y ensaladas frescas',
  },
  {
    id: 'brunch_paes',
    pt: 'Brunch, Pães & Queijos Brancos',
    en: 'Brunch, Bakery & Soft Cheese',
    es: 'Brunch, Panes y Quesos Suaves',
    hintPt: 'Croissants, pães artesanais, quiches, canapés e queijo brie',
    hintEn: 'Croissants, artisan breads, quiches, canapés and brie',
    hintEs: 'Croissants, panes artesanales, quiches y queso brie',
  },
  {
    id: 'sobremesas_confeitaria',
    pt: 'Sobremesas & Confeitaria',
    en: 'Desserts & Pastry',
    es: 'Postres y Repostería',
    hintPt: 'Tortas, bolos, chocolate meio amargo, cheesecakes e frutas',
    hintEn: 'Tarts, cakes, dark chocolate, cheesecakes and fruit',
    hintEs: 'Tartas, pasteles, chocolate amargo, cheesecakes y frutas',
  },
  {
    id: 'digestivo_pos',
    pt: 'Digestivo Pós-Refeição',
    en: 'Digestif & Post-Meal',
    es: 'Digestivo Sobremesa',
    hintPt: 'Finalização de refeições, conforto digestivo e menu degustação',
    hintEn: 'Post-meal service, digestive finish and tasting menus',
    hintEs: 'Cierre de comidas, confort digestivo y menú degustación',
  },
];

function normDishText(val: unknown): string {
  return String(val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveBlendDishPairings(
  blend: DishPairingBlendLike,
  language: 'pt' | 'en' | 'es' = 'pt'
): DishPairingInfo {
  const l = language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt';
  const id = normDishText(blend?.id);
  const foodList = Array.isArray(blend?.foodPairings) ? blend.foodPairings : [];
  const hay = normDishText(
    [
      blend?.id,
      blend?.name,
      blend?.category,
      blend?.categoryLabel,
      blend?.pairings,
      blend?.profileHeadline,
      blend?.headline,
      blend?.sommelierTastingNote,
      ...foodList,
      ...(Array.isArray(blend?.occasions) ? blend.occasions : []),
    ].join(' ')
  );

  const pairingIds: DishPairingFilterId[] = [];
  const pushId = (pid: DishPairingFilterId) => {
    if (!pairingIds.includes(pid)) pairingIds.push(pid);
  };

  if (
    id === 'earl-grey' ||
    id === 'rooibos-equilibrio' ||
    hay.includes('carne') ||
    hay.includes('cordeiro') ||
    hay.includes('massa') ||
    hay.includes('risoto') ||
    hay.includes('queijo') ||
    hay.includes('curado') ||
    hay.includes('grelhado')
  ) {
    if (
      id !== 'gengibre-fresh' ||
      hay.includes('carne') ||
      hay.includes('cordeiro') ||
      hay.includes('risoto')
    ) {
      pushId('carnes_massas');
    }
  }

  if (
    id === 'cherry-rose' ||
    id === 'gengibre-fresh' ||
    id === 'long-foco' ||
    id === 'rtd-rose' ||
    id === 'rtd-cha-verde-detox' ||
    hay.includes('pescado') ||
    hay.includes('salmao') ||
    hay.includes('peixe') ||
    hay.includes('ostra') ||
    hay.includes('sushi') ||
    hay.includes('ceviche') ||
    hay.includes('tataki') ||
    hay.includes('frutos do mar') ||
    hay.includes('salada') ||
    hay.includes('poke') ||
    hay.includes('asiatica')
  ) {
    pushId('pescados_asiatica');
  }

  if (
    id === 'earl-grey' ||
    id === 'cherry-rose' ||
    id === 'doce-amendoa' ||
    id === 'long-foco' ||
    id === 'long-energia' ||
    id === 'long-imunidade' ||
    id === 'rtd-vermelho-intenso' ||
    hay.includes('brunch') ||
    hay.includes('pao') ||
    hay.includes('paes') ||
    hay.includes('torrada') ||
    hay.includes('croissant') ||
    hay.includes('quiche') ||
    hay.includes('brie') ||
    hay.includes('cafe da manha') ||
    hay.includes('canape') ||
    hay.includes('tapas') ||
    hay.includes('sanduiche') ||
    hay.includes('granola')
  ) {
    pushId('brunch_paes');
  }

  if (
    id === 'doce-amendoa' ||
    id === 'vermelho-intenso' ||
    id === 'rooibos-equilibrio' ||
    hay.includes('sobremesa') ||
    hay.includes('confeitaria') ||
    hay.includes('torta') ||
    hay.includes('bolo') ||
    hay.includes('chocolate') ||
    hay.includes('cacau') ||
    hay.includes('pudim') ||
    hay.includes('fondue') ||
    hay.includes('waffle') ||
    hay.includes('sorvete') ||
    hay.includes('cheesecake') ||
    hay.includes('biscoito')
  ) {
    // Keep cherry-rose focused on seafood & brunch unless sweet dessert focus
    if (id !== 'cherry-rose' || hay.includes('sobremesa')) {
      pushId('sobremesas_confeitaria');
    }
  }

  if (
    id === 'gengibre-fresh' ||
    id === 'rooibos-equilibrio' ||
    id === 'long-desinflama' ||
    id === 'long-spice-detox' ||
    id === 'long-relaxa' ||
    id === 'long-sono' ||
    hay.includes('digestiv') ||
    hay.includes('pos-refeicao') ||
    hay.includes('finalizacao') ||
    hay.includes('menu degustacao')
  ) {
    pushId('digestivo_pos');
  }

  const labelMap = new Map(
    DISH_PAIRING_FILTER_OPTIONS.map((opt) => [opt.id, opt[l]])
  );
  const pairingLabels = pairingIds
    .map((pid) => labelMap.get(pid) || '')
    .filter(Boolean);

  const dishSummary =
    foodList.slice(0, 3).join(' · ') || String(blend?.pairings || '').trim();

  const searchKeywords = DISH_PAIRING_FILTER_OPTIONS.filter((opt) =>
    pairingIds.includes(opt.id)
  )
    .map((opt) => `${opt.pt} ${opt.en} ${opt.hintPt}`)
    .join(' ');

  return {
    pairingIds,
    pairingLabels,
    dishSummary,
    searchKeywords,
  };
}

export function matchesDishPairingFilter(
  blend: DishPairingBlendLike,
  filter: 'all' | 'todos' | DishPairingFilterId
): boolean {
  if (!filter || filter === 'all' || filter === 'todos') return true;
  return resolveBlendDishPairings(blend, 'pt').pairingIds.includes(filter);
}
