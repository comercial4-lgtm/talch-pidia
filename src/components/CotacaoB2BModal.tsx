import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Minus,
  Package,
  Percent,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ATTACHED_PDF_DOCS,
  BAG30G_PRICING_TIERS,
  BAG30G_SKUS,
  BAG30G_SUGGESTED_RESALE,
  CotacaoLineId,
  formatBrl,
  getBag30gTierInfo,
  GRANEL_SKUS,
  PORTFOLIO_B2B_SKUS,
  SACHES_SKUS,
  TALCHA_WHATSAPP_DISPLAY,
  TALCHA_WHATSAPP_NUMBER,
} from '../data/cotacaoCatalogData';
import {
  exportCotacaoB2BSpreadsheet,
  type SpreadsheetFormat,
} from '../utils/talchaSpreadsheetExport';

export type GranelWeight = '100g' | '500g' | '1kg';
export type SachePackaging = 'padrao' | 'mini_pouch';

export interface QuoteCartItem {
  key: string;
  line: CotacaoLineId;
  skuId: string;
  name: string;
  family: string;
  variantLabel: string;
  qty: number;
  granelWeight?: GranelWeight;
  sachePackaging?: SachePackaging;
  portfolioVariant?: string;
}

interface ClientFormState {
  name: string;
  company: string;
  city: string;
  notes: string;
}

export interface CotacaoB2BProps {
  variant?: 'modal' | 'inline';
  isOpen?: boolean;
  onClose?: () => void;
  initialLine?: CotacaoLineId;
}

const STORAGE_KEY_ITEMS = 'talcha_b2b_cotacao_items_v1';
const STORAGE_KEY_CLIENT = 'talcha_b2b_cotacao_client_v1';

const LINE_TABS: Array<{ id: CotacaoLineId; label: string; shortDesc: string }> = [
  { id: 'granel', label: 'Chás a Granel', shortDesc: '100g · 500g · 1kg' },
  { id: 'saches', label: 'Sachês B2B', shortDesc: 'Até 200 · >200 · Mini Pouch' },
  { id: 'bags30g', label: 'Bags 30g Revenda', shortDesc: 'Sortidos · R$ 22 a R$ 26' },
  { id: 'b2b_portfolio', label: 'Equipamentos & Linhas', shortDesc: 'Vapt Vupt · RTD · Longevidade' },
];

function loadSavedItems(): QuoteCartItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ITEMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.key && Number(x.qty) > 0) : [];
  } catch {
    return [];
  }
}

function loadSavedClient(): ClientFormState {
  if (typeof localStorage === 'undefined') {
    return { name: '', company: '', city: '', notes: '' };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CLIENT);
    if (!raw) return { name: '', company: '', city: '', notes: '' };
    const p = JSON.parse(raw);
    return {
      name: String(p?.name || ''),
      company: String(p?.company || ''),
      city: String(p?.city || ''),
      notes: String(p?.notes || ''),
    };
  } catch {
    return { name: '', company: '', city: '', notes: '' };
  }
}

export function getSavedCotacaoCount(): number {
  return loadSavedItems().reduce((sum, item) => sum + Math.max(0, Number(item.qty) || 0), 0);
}

export default function CotacaoB2BModal({
  variant = 'modal',
  isOpen = true,
  onClose,
  initialLine = 'granel',
}: CotacaoB2BProps) {
  const [activeLine, setActiveLine] = useState<CotacaoLineId>(initialLine);
  const [familyFilter, setFamilyFilter] = useState<string>('Todas');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [granelWeightBySku, setGranelWeightBySku] = useState<Record<string, GranelWeight>>({});
  const [globalGranelWeight, setGlobalGranelWeight] = useState<GranelWeight>('500g');
  const [sachePackBySku, setSachePackBySku] = useState<Record<string, SachePackaging>>({});
  const [portfolioVariantBySku, setPortfolioVariantBySku] = useState<Record<string, string>>({});

  const [cartItems, setCartItems] = useState<QuoteCartItem[]>(() => loadSavedItems());
  const [client, setClient] = useState<ClientFormState>(() => loadSavedClient());
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [showPreviewMsg, setShowPreviewMsg] = useState<boolean>(false);
  const [mobileCartTab, setMobileCartTab] = useState<'catalog' | 'summary'>('catalog');
  const [exportedQuoteFormat, setExportedQuoteFormat] = useState<SpreadsheetFormat | null>(null);

  useEffect(() => {
    if (initialLine) setActiveLine(initialLine);
  }, [initialLine]);

  useEffect(() => {
    setFamilyFilter('Todas');
    setSearchQuery('');
  }, [activeLine]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(cartItems));
      window.dispatchEvent(
        new CustomEvent('talcha_cotacao_updated', {
          detail: {
            lineCount: cartItems.length,
            totalUnits: cartItems.reduce((acc, it) => acc + it.qty, 0),
          },
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CLIENT, JSON.stringify(client));
    } catch {
      // ignore storage errors
    }
  }, [client]);

  useEffect(() => {
    if (variant !== 'modal' || !isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variant, isOpen, onClose]);

  const totalBag30gUnits = useMemo(
    () =>
      cartItems
        .filter((it) => it.line === 'bags30g')
        .reduce((sum, it) => sum + it.qty, 0),
    [cartItems]
  );

  const bagTierInfo = useMemo(() => getBag30gTierInfo(totalBag30gUnits), [totalBag30gUnits]);

  const totalStandardSaches = useMemo(
    () =>
      cartItems
        .filter((it) => it.line === 'saches' && it.sachePackaging !== 'mini_pouch')
        .reduce((sum, it) => sum + it.qty, 0),
    [cartItems]
  );

  const sacheBulkTierApplied = totalStandardSaches > 200;

  const granelFamilies: string[] = useMemo(
    () => ['Todas', ...Array.from(new Set(GRANEL_SKUS.map((s) => s.family)))],
    []
  );
  const sacheFamilies: string[] = useMemo(
    () => ['Todas', ...Array.from(new Set(SACHES_SKUS.map((s) => s.family)))],
    []
  );
  const bagFamilies: string[] = useMemo(
    () => ['Todas', ...Array.from(new Set(BAG30G_SKUS.map((s) => s.family)))],
    []
  );
  const portfolioFamilies: string[] = useMemo(
    () => ['Todas', ...Array.from(new Set(PORTFOLIO_B2B_SKUS.map((s) => s.family)))],
    []
  );

  const activeFamilies = useMemo(() => {
    if (activeLine === 'granel') return granelFamilies;
    if (activeLine === 'saches') return sacheFamilies;
    if (activeLine === 'bags30g') return bagFamilies;
    return portfolioFamilies;
  }, [activeLine, granelFamilies, sacheFamilies, bagFamilies, portfolioFamilies]);

  const norm = (str: string) =>
    str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const filteredGranel = useMemo(() => {
    const q = norm(searchQuery.trim());
    return GRANEL_SKUS.filter((item) => {
      if (familyFilter !== 'Todas' && item.family !== familyFilter) return false;
      if (!q) return true;
      return norm(`${item.name} ${item.family}`).includes(q);
    });
  }, [familyFilter, searchQuery]);

  const filteredSaches = useMemo(() => {
    const q = norm(searchQuery.trim());
    return SACHES_SKUS.filter((item) => {
      if (familyFilter !== 'Todas' && item.family !== familyFilter) return false;
      if (!q) return true;
      return norm(`${item.name} ${item.family}`).includes(q);
    });
  }, [familyFilter, searchQuery]);

  const filteredBags = useMemo(() => {
    const q = norm(searchQuery.trim());
    return BAG30G_SKUS.filter((item) => {
      if (familyFilter !== 'Todas' && item.family !== familyFilter) return false;
      if (!q) return true;
      return norm(`${item.name} ${item.family} ${item.caffeine}`).includes(q);
    });
  }, [familyFilter, searchQuery]);

  const filteredPortfolio = useMemo(() => {
    const q = norm(searchQuery.trim());
    return PORTFOLIO_B2B_SKUS.filter((item) => {
      if (familyFilter !== 'Todas' && item.family !== familyFilter) return false;
      if (!q) return true;
      return norm(`${item.name} ${item.family} ${item.subtitle}`).includes(q);
    });
  }, [familyFilter, searchQuery]);

  const upsertItem = (newItem: Omit<QuoteCartItem, 'qty'>, delta: number) => {
    setCartItems((prev) => {
      const idx = prev.findIndex((x) => x.key === newItem.key);
      if (idx === -1) {
        if (delta <= 0) return prev;
        return [...prev, { ...newItem, qty: delta }];
      }
      const nextQty = prev[idx].qty + delta;
      if (nextQty <= 0) {
        return prev.filter((x) => x.key !== newItem.key);
      }
      return prev.map((x, i) => (i === idx ? { ...x, qty: nextQty } : x));
    });
  };

  const setExactQty = (key: string, qty: number) => {
    setCartItems((prev) => {
      if (qty <= 0 || !Number.isFinite(qty)) {
        return prev.filter((x) => x.key !== key);
      }
      return prev.map((x) => (x.key === key ? { ...x, qty: Math.min(9999, Math.round(qty)) } : x));
    });
  };

  const getGranelDiscountRate = (weight?: GranelWeight): number => {
    if (weight === '1kg') return 0.45;
    if (weight === '100g') return 0.30;
    return 0.35;
  };

  const getItemPricingMetrics = (item: QuoteCartItem) => {
    if (item.line === 'granel') {
      const sku = GRANEL_SKUS.find((s) => s.id === item.skuId);
      if (!sku) return null;
      const w = item.granelWeight || '500g';
      const unitPrice = w === '100g' ? sku.price100g : w === '1kg' ? sku.price1kg : sku.price500g;
      const discountRate = getGranelDiscountRate(w);
      const listUnitPrice = unitPrice / (1 - discountRate);
      const unitSavings = Math.max(0, listUnitPrice - unitPrice);
      const unitUpgradeTo1kg =
        w !== '1kg' ? Math.max(0, (w === '100g' ? sku.price100g * 10 : sku.price500g * 2) - sku.price1kg) : 0;
      return {
        unitPrice,
        listUnitPrice,
        unitSavings,
        discountPct: Math.round(discountRate * 100),
        tagLabel: `${Math.round(discountRate * 100)}% Off na tabela`,
        unitUpgradeTo1kg,
      };
    }

    if (item.line === 'saches') {
      const sku = SACHES_SKUS.find((s) => s.id === item.skuId);
      if (!sku) return null;
      if (item.sachePackaging === 'mini_pouch') {
        return {
          unitPrice: sku.priceMiniPouch,
          listUnitPrice: sku.priceMiniPouch,
          unitSavings: 0,
          discountPct: 0,
          tagLabel: 'Mini Pouch',
          unitUpgradeTo1kg: 0,
        };
      }
      const unitPrice = sacheBulkTierApplied ? sku.priceAcima200 : sku.priceAte200;
      const listUnitPrice = sku.priceAte200;
      const unitSavings = sacheBulkTierApplied ? Math.max(0, listUnitPrice - unitPrice) : 0;
      const discountPct =
        listUnitPrice > 0 && unitSavings > 0 ? Math.round((unitSavings / listUnitPrice) * 100) : 0;
      return {
        unitPrice,
        listUnitPrice,
        unitSavings,
        discountPct,
        tagLabel: sacheBulkTierApplied && unitSavings > 0 ? `Faixa >200 un. (${discountPct}% Off)` : 'Tabela até 200 un.',
        unitUpgradeTo1kg: 0,
      };
    }

    if (item.line === 'bags30g') {
      const unitPrice = bagTierInfo.unitPrice;
      const listUnitPrice = 26;
      const unitSavings = Math.max(0, listUnitPrice - unitPrice);
      const discountPct = Math.round((unitSavings / listUnitPrice) * 100);
      return {
        unitPrice,
        listUnitPrice,
        unitSavings,
        discountPct,
        tagLabel:
          unitSavings > 0
            ? `Escala ${totalBag30gUnits} un. (-${formatBrl(unitSavings)}/un.)`
            : 'Faixa 1–23 un.',
        unitUpgradeTo1kg: 0,
      };
    }

    return null;
  };

  const getItemUnitPrice = (item: QuoteCartItem): number | null => {
    const metrics = getItemPricingMetrics(item);
    return metrics ? metrics.unitPrice : null;
  };

  const wholesaleSummary = useMemo(() => {
    let pricedSubtotal = 0;
    let referenceTotal = 0;
    let granelSubtotal = 0;
    let granelSavings = 0;
    let sacheSubtotal = 0;
    let sacheSavings = 0;
    let sachePotentialNextTierSavings = 0;
    let bagsSubtotal = 0;
    let bagsVolumeSavings = 0;
    let bagsResaleProfit = 0;
    let totalUnits = 0;
    let granelUnits = 0;
    let sacheUnits = 0;
    let bagUnits = 0;
    let portfolioUnits = 0;

    cartItems.forEach((item) => {
      totalUnits += item.qty;
      const metrics = getItemPricingMetrics(item);

      if (item.line === 'b2b_portfolio') {
        portfolioUnits += item.qty;
        return;
      }

      if (!metrics) return;
      const lineTotal = metrics.unitPrice * item.qty;
      const lineRef = metrics.listUnitPrice * item.qty;
      const lineSav = metrics.unitSavings * item.qty;

      pricedSubtotal += lineTotal;
      referenceTotal += lineRef;

      if (item.line === 'granel') {
        granelUnits += item.qty;
        granelSubtotal += lineTotal;
        granelSavings += lineSav;
      } else if (item.line === 'saches') {
        sacheUnits += item.qty;
        sacheSubtotal += lineTotal;
        sacheSavings += lineSav;
        if (item.sachePackaging !== 'mini_pouch' && !sacheBulkTierApplied) {
          const sku = SACHES_SKUS.find((s) => s.id === item.skuId);
          if (sku) {
            sachePotentialNextTierSavings += Math.max(0, sku.priceAte200 - sku.priceAcima200) * item.qty;
          }
        }
      } else if (item.line === 'bags30g') {
        bagUnits += item.qty;
        bagsSubtotal += lineTotal;
        bagsVolumeSavings += lineSav;
        bagsResaleProfit += Math.max(0, BAG30G_SUGGESTED_RESALE - metrics.unitPrice) * item.qty;
      }
    });

    const totalSavings = Math.max(0, referenceTotal - pricedSubtotal);
    const effectiveDiscountPct = referenceTotal > 0 ? (totalSavings / referenceTotal) * 100 : 0;

    let nextTierHint: {
      title: string;
      missingUnits: number;
      progressPct: number;
      extraSavingsLabel: string;
    } | null = null;

    if (totalStandardSaches > 0 && totalStandardSaches <= 200) {
      const missing = 201 - totalStandardSaches;
      nextTierHint = {
        title: `Sachês B2B (>200 un.)`,
        missingUnits: missing,
        progressPct: Math.min(100, Math.round((totalStandardSaches / 201) * 100)),
        extraSavingsLabel:
          sachePotentialNextTierSavings > 0
            ? `libera ~${formatBrl(sachePotentialNextTierSavings)} de economia extra nos sachês já escolhidos`
            : 'desbloqueia a tabela de atacado acima de 200 unidades',
      };
    } else if (totalBag30gUnits > 0 && bagTierInfo.nextThreshold !== null && bagTierInfo.nextPrice !== null) {
      const missing = bagTierInfo.nextThreshold - totalBag30gUnits;
      const diffPerUnit = bagTierInfo.unitPrice - bagTierInfo.nextPrice;
      const baseFloor = bagTierInfo.nextThreshold === 24 ? 0 : 24;
      const span = bagTierInfo.nextThreshold - baseFloor;
      const pct = span > 0 ? Math.round(((totalBag30gUnits - baseFloor) / span) * 100) : 0;
      nextTierHint = {
        title: `Bags 30g (${formatBrl(bagTierInfo.nextPrice)}/un.)`,
        missingUnits: missing,
        progressPct: Math.max(6, Math.min(100, pct)),
        extraSavingsLabel: `economiza +${formatBrl(diffPerUnit)}/un. (${formatBrl(diffPerUnit * bagTierInfo.nextThreshold)} na faixa)`,
      };
    }

    return {
      pricedSubtotal,
      referenceTotal,
      totalSavings,
      effectiveDiscountPct,
      totalUnits,
      nextTierHint,
      bagsResaleProfit,
      byLine: [
        {
          id: 'granel' as const,
          label: 'Chás a Granel',
          units: granelUnits,
          subtotal: granelSubtotal,
          savings: granelSavings,
          unitText: 'pacotes',
        },
        {
          id: 'saches' as const,
          label: 'Sachês B2B',
          units: sacheUnits,
          subtotal: sacheSubtotal,
          savings: sacheSavings,
          unitText: 'un.',
        },
        {
          id: 'bags30g' as const,
          label: 'Bags 30g',
          units: bagUnits,
          subtotal: bagsSubtotal,
          savings: bagsVolumeSavings,
          unitText: 'un.',
        },
        {
          id: 'b2b_portfolio' as const,
          label: 'Equipamentos & Linhas',
          units: portfolioUnits,
          subtotal: 0,
          savings: 0,
          unitText: 'itens sob consulta',
        },
      ].filter((row) => row.units > 0),
    };
  }, [cartItems, bagTierInfo.unitPrice, bagTierInfo.nextThreshold, bagTierInfo.nextPrice, sacheBulkTierApplied, totalStandardSaches, totalBag30gUnits]);

  const pricedItemsSubtotal = wholesaleSummary.pricedSubtotal;

  const consultaItemsCount = useMemo(
    () => cartItems.filter((it) => it.line === 'b2b_portfolio').length,
    [cartItems]
  );

  const whatsappMessage = useMemo(() => {
    if (cartItems.length === 0) {
      return 'Olá Talchá B2B! Gostaria de receber atendimento para montar uma cotação comercial com as tabelas B2B.';
    }

    const lines: string[] = [
      '*SOLICITAÇÃO DE COTAÇÃO B2B — TALCHÁ*',
      '',
    ];

    if (client.company.trim() || client.name.trim() || client.city.trim()) {
      lines.push('*Dados do Estabelecimento:*');
      if (client.company.trim()) lines.push(`• Empresa: ${client.company.trim()}`);
      if (client.name.trim()) lines.push(`• Responsável: ${client.name.trim()}`);
      if (client.city.trim()) lines.push(`• Cidade/UF: ${client.city.trim()}`);
      lines.push('');
    }

    const granelItems = cartItems.filter((i) => i.line === 'granel');
    if (granelItems.length > 0) {
      lines.push('*CHÁS A GRANEL (Tabela Comercial):*');
      granelItems.forEach((it) => {
        const unit = getItemUnitPrice(it) || 0;
        lines.push(`• ${it.qty}x ${it.name} (${it.variantLabel}) — ${formatBrl(unit * it.qty)}`);
      });
      lines.push('');
    }

    const sacheItems = cartItems.filter((i) => i.line === 'saches');
    if (sacheItems.length > 0) {
      lines.push(
        `*SACHÊS B2B (${sacheBulkTierApplied ? 'Faixa >200 un.' : 'Tabela B2B'}):*`
      );
      sacheItems.forEach((it) => {
        const unit = getItemUnitPrice(it) || 0;
        lines.push(
          `• ${it.qty} un. ${it.name} [${it.variantLabel}] (${formatBrl(unit)}/un.) — ${formatBrl(unit * it.qty)}`
        );
      });
      lines.push('');
    }

    const bagItems = cartItems.filter((i) => i.line === 'bags30g');
    if (bagItems.length > 0) {
      lines.push(`*BAGS 30G REVENDA (${totalBag30gUnits} un. sortidas — ${formatBrl(bagTierInfo.unitPrice)}/un.):*`);
      bagItems.forEach((it) => {
        lines.push(`• ${it.qty}x ${it.name} (${it.family}) — ${formatBrl(bagTierInfo.unitPrice * it.qty)}`);
      });
      lines.push('');
    }

    const portItems = cartItems.filter((i) => i.line === 'b2b_portfolio');
    if (portItems.length > 0) {
      lines.push('*EQUIPAMENTOS & LINHAS B2B (Sob Consulta):*');
      portItems.forEach((it) => {
        lines.push(`• ${it.qty}x ${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`);
      });
      lines.push('');
    }

    lines.push(`*Subtotal Estimado (Itens Tabelados):* ${formatBrl(pricedItemsSubtotal)}`);
    if (wholesaleSummary.totalSavings > 0) {
      lines.push(
        `*Economia no Atacado:* ${formatBrl(wholesaleSummary.totalSavings)} (${wholesaleSummary.effectiveDiscountPct.toFixed(1).replace('.', ',')}% off sobre referência)`
      );
    }
    if (consultaItemsCount > 0) {
      lines.push(`+ ${consultaItemsCount} item(ns) de portfólio B2B para orçamento comercial.`);
    }
    if (client.notes.trim()) {
      lines.push('');
      lines.push(`*Observações:* ${client.notes.trim()}`);
    }

    return lines.join('\n');
  }, [
    cartItems,
    client,
    pricedItemsSubtotal,
    wholesaleSummary.totalSavings,
    wholesaleSummary.effectiveDiscountPct,
    consultaItemsCount,
    totalBag30gUnits,
    bagTierInfo.unitPrice,
    sacheBulkTierApplied,
  ]);

  const whatsappUrl = useMemo(
    () => `https://wa.me/${TALCHA_WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage)}`,
    [whatsappMessage]
  );

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 3000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportCotacao = (format: SpreadsheetFormat) => {
    const mappedItems = cartItems.map((it) => ({
      key: it.key,
      line: it.line,
      skuId: it.skuId,
      name: it.name,
      family: it.family,
      variantLabel: it.variantLabel,
      qty: it.qty,
      metrics: getItemPricingMetrics(it),
    }));
    exportCotacaoB2BSpreadsheet({
      format,
      client,
      items: mappedItems,
      pricedItemsSubtotal,
      referenceTotal: wholesaleSummary.referenceTotal,
      totalSavings: wholesaleSummary.totalSavings,
      effectiveDiscountPct: wholesaleSummary.effectiveDiscountPct,
      totalUnits: wholesaleSummary.totalUnits,
      bagsResaleProfit: wholesaleSummary.bagsResaleProfit,
      consultaItemsCount,
      byLine: wholesaleSummary.byLine,
      nextTierHint: wholesaleSummary.nextTierHint,
      activeLine,
      granelSkus: GRANEL_SKUS,
      sachesSkus: SACHES_SKUS,
      bags30gSkus: BAG30G_SKUS,
      portfolioSkus: PORTFOLIO_B2B_SKUS,
      bagTierUnitPrice: bagTierInfo.unitPrice,
      sacheBulkTierApplied,
    });
    setExportedQuoteFormat(format);
    window.setTimeout(() => {
      setExportedQuoteFormat((curr) => (curr === format ? null : curr));
    }, 3000);
  };

  if (variant === 'modal' && !isOpen) return null;

  const content = (
    <div
      className={
        variant === 'modal'
          ? 'bg-[#FAF7F2] dark:bg-[#14110E] text-[#1E1B18] dark:text-[#FAF7F2] rounded-2xl border border-[#DFD2BF] dark:border-[#362E26] shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden'
          : 'bg-[#FAF7F2] dark:bg-[#14110E] text-[#1E1B18] dark:text-[#FAF7F2] rounded-2xl border border-[#DFD2BF] dark:border-[#362E26] shadow-sm flex flex-col overflow-hidden'
      }
    >
      {/* Top Header Bar */}
      <div className="px-4 sm:px-6 py-4 bg-white dark:bg-[#1A1613] border-b border-[#E5DACB] dark:border-[#302821] flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8B2635] dark:text-[#E88E9B]">
            Cotador Comercial B2B · Tabelas Oficiais
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight truncate">
            Montar Cotação de Produtos Talchá
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2E6B34]/40 bg-[#EAF3EA] dark:bg-[#1A2D1C] text-[#235428] dark:text-[#7FE08A] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp {TALCHA_WHATSAPP_DISPLAY}</span>
          </a>
          {variant === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar cotação"
              className="p-2 rounded-lg border border-[#E5DACB] dark:border-[#362E26] text-[#5C564D] dark:text-[#C2B8AA] hover:bg-[#FAF5EE] dark:hover:bg-[#241E1A] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Reference PDFs Bar + Mobile View Switch */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#F5EFE5] dark:bg-[#181411] border-b border-[#E5DACB] dark:border-[#2C241E] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
          <span className="font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A8A095] flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
            Tabelas Anexas:
          </span>
          {ATTACHED_PDF_DOCS.map((doc) => (
            <a
              key={doc.id}
              href={doc.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#8B2635] dark:text-[#F3D78E] hover:underline font-medium"
              title={doc.subtitle}
            >
              <span>{doc.title}</span>
              <ExternalLink className="w-3 h-3 opacity-75" />
            </a>
          ))}
        </div>

        {/* Mobile catalog vs cart toggle */}
        <div className="flex lg:hidden items-center gap-1 bg-white dark:bg-[#221D18] p-1 rounded-lg border border-[#DFD2BF] dark:border-[#362E26] w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setMobileCartTab('catalog')}
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mobileCartTab === 'catalog'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA]'
            }`}
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => setMobileCartTab('summary')}
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 ${
              mobileCartTab === 'summary'
                ? 'bg-[#8B2635] text-white'
                : 'text-[#5C564D] dark:text-[#C2B8AA]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              Resumo ({cartItems.length})
              {wholesaleSummary.totalSavings > 0 ? ` · -${formatBrl(wholesaleSummary.totalSavings)}` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Real-Time Wholesale Metrics Strip (Always live while selecting products) */}
      <div
        id="cotacao-resumo-tempo-real-bar"
        className="px-4 sm:px-6 py-2.5 bg-white dark:bg-[#16120F] border-b border-[#E5DACB] dark:border-[#2C241E] grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0"
      >
        <div className="min-w-0">
          <div className="text-[11px] text-[#706B63] dark:text-[#A8A095]">Itens selecionados</div>
          <div className="text-xs sm:text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums truncate">
            {cartItems.length} {cartItems.length === 1 ? 'SKU' : 'SKUs'} · {wholesaleSummary.totalUnits} un.
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[11px] text-[#706B63] dark:text-[#A8A095]">Valor de referência</div>
          <div className="text-xs sm:text-sm font-semibold text-[#5C564D] dark:text-[#C2B8AA] tabular-nums truncate">
            {wholesaleSummary.referenceTotal > 0 ? formatBrl(wholesaleSummary.referenceTotal) : 'R$ 0,00'}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[11px] text-[#235428] dark:text-[#7FE08A] font-semibold flex items-center gap-1">
            <Percent className="w-3 h-3 shrink-0" />
            <span>Economia no atacado</span>
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums truncate">
            {wholesaleSummary.totalSavings > 0
              ? `${formatBrl(wholesaleSummary.totalSavings)} (${wholesaleSummary.effectiveDiscountPct.toFixed(1).replace('.', ',')}% off)`
              : 'Ativa ao adicionar itens'}
          </div>
        </div>

        <div className="min-w-0 sm:text-right">
          <div className="text-[11px] text-[#706B63] dark:text-[#A8A095]">Subtotal B2B estimado</div>
          <div className="text-xs sm:text-sm font-bold text-[#8B2635] dark:text-[#F3D78E] tabular-nums truncate">
            {formatBrl(pricedItemsSubtotal)}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* LEFT COLUMN (7/12): Line Tabs + Filters + SKU Grid/Table */}
        <div
          className={`lg:col-span-7 flex flex-col min-h-0 border-r border-[#E5DACB] dark:border-[#2E261F] ${
            mobileCartTab === 'summary' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Product Line Tabs */}
          <div className="px-4 sm:px-5 pt-3 pb-2.5 bg-white dark:bg-[#191512] border-b border-[#EDE3D5] dark:border-[#2C241E] space-y-2.5 shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LINE_TABS.map((tab) => {
                const active = activeLine === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveLine(tab.id)}
                    className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#8B2635] border-[#8B2635] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#221D18] border-[#E5DACB] dark:border-[#362E26] text-[#1E1B18] dark:text-[#FAF7F2] hover:border-[#C68A36]'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight truncate">{tab.label}</div>
                    <div
                      className={`text-[10px] mt-0.5 truncate ${
                        active ? 'text-white/85' : 'text-[#706B63] dark:text-[#A8A095]'
                      }`}
                    >
                      {tab.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Search + Family Filter + Line Specific Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar blend ou produto por nome..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8A8275] focus:outline-none focus:border-[#8B2635]"
                />
              </div>

              <select
                value={familyFilter}
                onChange={(e) => setFamilyFilter(e.target.value)}
                aria-label="Filtrar por família de chá"
                className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] focus:outline-none focus:border-[#8B2635]"
              >
                {activeFamilies.map((fam) => (
                  <option key={fam} value={fam}>
                    {fam === 'Todas' ? 'Todas as Famílias' : fam}
                  </option>
                ))}
              </select>

              {activeLine === 'granel' && (
                <div className="inline-flex rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] p-0.5 shrink-0">
                  {(['100g', '500g', '1kg'] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setGlobalGranelWeight(w)}
                      className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer tabular-nums ${
                        globalGranelWeight === w
                          ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                          : 'text-[#5C564D] dark:text-[#A8A095]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Line Rules Banner */}
            {activeLine === 'granel' && (
              <div className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] bg-[#FAF7F2] dark:bg-[#14110E] px-3 py-1.5 rounded-lg border border-[#EDE3D5] dark:border-[#2C241E] flex flex-wrap items-center justify-between gap-2">
                <span>Descontos comerciais aplicados na tabela:</span>
                <span className="font-semibold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                  100g (30% Off) · 500g (35% Off) · 1kg (45% Off)
                </span>
              </div>
            )}

            {activeLine === 'saches' && (
              <div className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] bg-[#FAF7F2] dark:bg-[#14110E] px-3 py-1.5 rounded-lg border border-[#EDE3D5] dark:border-[#2C241E] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Total de sachês padrão na cotação:{' '}
                  <strong className="text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                    {totalStandardSaches} un.
                  </strong>
                </span>
                <span
                  className={`font-semibold ${
                    sacheBulkTierApplied
                      ? 'text-[#2E6B34] dark:text-[#6FD47B]'
                      : 'text-[#8B2635] dark:text-[#F3D78E]'
                  }`}
                >
                  {sacheBulkTierApplied
                    ? 'Faixa >200 un. aplicada automaticamente'
                    : `Faltam ${Math.max(0, 201 - totalStandardSaches)} un. para preço >200 un.`}
                </span>
              </div>
            )}

            {activeLine === 'bags30g' && (
              <div className="text-[11px] bg-[#FAF7F2] dark:bg-[#14110E] px-3 py-2 rounded-lg border border-[#EDE3D5] dark:border-[#2C241E] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#5C564D] dark:text-[#C2B8AA]">
                    Sabores sortidos · Validade 07/2027 · Revenda sugerida{' '}
                    <strong className="text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                      {formatBrl(BAG30G_SUGGESTED_RESALE)}
                    </strong>
                  </span>
                  <span className="font-bold text-[#2E6B34] dark:text-[#6FD47B] tabular-nums">
                    Faixa atual: {bagTierInfo.label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 text-[10px] text-[#706B63] dark:text-[#A8A095] tabular-nums">
                  {BAG30G_PRICING_TIERS.map((tier) => (
                    <span
                      key={tier.label}
                      className={
                        bagTierInfo.unitPrice === tier.price
                          ? 'font-bold text-[#8B2635] dark:text-[#F3D78E]'
                          : ''
                      }
                    >
                      {tier.label}: {formatBrl(tier.price)}/un.
                    </span>
                  ))}
                  {bagTierInfo.nextThreshold !== null && bagTierInfo.nextPrice !== null && (
                    <span className="text-[#2E6B34] dark:text-[#6FD47B] font-semibold">
                      (+{bagTierInfo.nextThreshold - totalBag30gUnits} un. desbloqueia{' '}
                      {formatBrl(bagTierInfo.nextPrice)}/un.)
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Product List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
            {activeLine === 'granel' &&
              filteredGranel.map((sku) => {
                const selectedWeight = granelWeightBySku[sku.id] || globalGranelWeight;
                const price =
                  selectedWeight === '100g'
                    ? sku.price100g
                    : selectedWeight === '1kg'
                    ? sku.price1kg
                    : sku.price500g;
                const cartKey = `granel:${sku.id}:${selectedWeight}`;
                const existing = cartItems.find((it) => it.key === cartKey);

                return (
                  <div
                    key={sku.id}
                    className="p-3 sm:p-3.5 rounded-xl bg-white dark:bg-[#1B1714] border border-[#E6DBC9] dark:border-[#332B24] hover:border-[#C68A36] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                        <span>{sku.family}</span>
                      </div>
                      <div className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] truncate">
                        {sku.name}
                      </div>
                      <div className="text-[11px] text-[#706B63] dark:text-[#A8A095] mt-0.5 tabular-nums">
                        100g: {formatBrl(sku.price100g)} · 500g: {formatBrl(sku.price500g)} · 1kg:{' '}
                        {formatBrl(sku.price1kg)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="inline-flex rounded-lg border border-[#E5DACB] dark:border-[#362E26] bg-[#FAF7F2] dark:bg-[#14110E] p-0.5">
                        {(['100g', '500g', '1kg'] as const).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() =>
                              setGranelWeightBySku((prev) => ({ ...prev, [sku.id]: w }))
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer tabular-nums ${
                              selectedWeight === w
                                ? 'bg-[#8B2635] text-white'
                                : 'text-[#5C564D] dark:text-[#A8A095]'
                            }`}
                          >
                            {w}
                          </button>
                        ))}
                      </div>

                      <div className="w-24 text-right text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                        {formatBrl(price)}
                      </div>

                      {existing ? (
                        <div className="inline-flex items-center rounded-lg border border-[#8B2635] bg-[#FAF7F2] dark:bg-[#14110E]">
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'granel',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: selectedWeight,
                                  granelWeight: selectedWeight,
                                },
                                -1
                              )
                            }
                            aria-label={`Diminuir ${sku.name}`}
                            className="p-1.5 text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-xs font-bold tabular-nums">{existing.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'granel',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: selectedWeight,
                                  granelWeight: selectedWeight,
                                },
                                1
                              )
                            }
                            aria-label={`Aumentar ${sku.name}`}
                            className="p-1.5 text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            upsertItem(
                              {
                                key: cartKey,
                                line: 'granel',
                                skuId: sku.id,
                                name: sku.name,
                                family: sku.family,
                                variantLabel: selectedWeight,
                                granelWeight: selectedWeight,
                              },
                              1
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

            {activeLine === 'saches' &&
              filteredSaches.map((sku) => {
                const pack: SachePackaging = sachePackBySku[sku.id] || 'padrao';
                const unitPrice =
                  pack === 'mini_pouch'
                    ? sku.priceMiniPouch
                    : sacheBulkTierApplied
                    ? sku.priceAcima200
                    : sku.priceAte200;
                const packLabel = pack === 'mini_pouch' ? 'Mini Pouch' : 'Sachê Padrão';
                const cartKey = `saches:${sku.id}:${pack}`;
                const existing = cartItems.find((it) => it.key === cartKey);

                return (
                  <div
                    key={sku.id}
                    className={`p-3 sm:p-3.5 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      sku.outOfStock
                        ? 'bg-[#F3EFE8] dark:bg-[#171412] border-[#E6DBC9]/70 dark:border-[#2C241E] opacity-70'
                        : 'bg-white dark:bg-[#1B1714] border-[#E6DBC9] dark:border-[#332B24] hover:border-[#C68A36]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                        <span>{sku.family}</span>
                        {sku.editionNote && (
                          <span className="text-[#706B63] dark:text-[#A8A095]">
                            · {sku.editionNote}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] truncate">
                        {sku.name}{' '}
                        {sku.outOfStock && (
                          <span className="text-[11px] font-bold uppercase text-[#8B2635] dark:text-[#E88E9B] ml-1">
                            (Esgotado)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#706B63] dark:text-[#A8A095] mt-0.5 tabular-nums">
                        Até 200: {formatBrl(sku.priceAte200)} · &gt;200:{' '}
                        {formatBrl(sku.priceAcima200)} · Mini Pouch: {formatBrl(sku.priceMiniPouch)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="inline-flex rounded-lg border border-[#E5DACB] dark:border-[#362E26] bg-[#FAF7F2] dark:bg-[#14110E] p-0.5">
                        <button
                          type="button"
                          disabled={sku.outOfStock}
                          onClick={() =>
                            setSachePackBySku((prev) => ({ ...prev, [sku.id]: 'padrao' }))
                          }
                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer disabled:cursor-not-allowed ${
                            pack === 'padrao'
                              ? 'bg-[#8B2635] text-white'
                              : 'text-[#5C564D] dark:text-[#A8A095]'
                          }`}
                        >
                          Padrão
                        </button>
                        <button
                          type="button"
                          disabled={sku.outOfStock}
                          onClick={() =>
                            setSachePackBySku((prev) => ({ ...prev, [sku.id]: 'mini_pouch' }))
                          }
                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer disabled:cursor-not-allowed ${
                            pack === 'mini_pouch'
                              ? 'bg-[#8B2635] text-white'
                              : 'text-[#5C564D] dark:text-[#A8A095]'
                          }`}
                        >
                          Mini Pouch
                        </button>
                      </div>

                      <div className="w-20 text-right text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                        {formatBrl(unitPrice)}
                      </div>

                      {sku.outOfStock ? (
                        <span className="px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#362E26] text-[11px] font-semibold text-[#706B63]">
                          Indisponível
                        </span>
                      ) : existing ? (
                        <div className="inline-flex items-center rounded-lg border border-[#8B2635] bg-[#FAF7F2] dark:bg-[#14110E]">
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'saches',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: packLabel,
                                  sachePackaging: pack,
                                },
                                -10
                              )
                            }
                            title="Remover 10 un."
                            className="px-2 py-1.5 text-xs font-bold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            -10
                          </button>
                          <span className="px-2 text-xs font-bold tabular-nums">{existing.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'saches',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: packLabel,
                                  sachePackaging: pack,
                                },
                                10
                              )
                            }
                            title="Adicionar 10 un."
                            className="px-2 py-1.5 text-xs font-bold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            +10
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            upsertItem(
                              {
                                key: cartKey,
                                line: 'saches',
                                skuId: sku.id,
                                name: sku.name,
                                family: sku.family,
                                variantLabel: packLabel,
                                sachePackaging: pack,
                              },
                              20
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+20 un.</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

            {activeLine === 'bags30g' &&
              filteredBags.map((sku) => {
                const cartKey = `bags30g:${sku.id}`;
                const existing = cartItems.find((it) => it.key === cartKey);

                return (
                  <div
                    key={sku.id}
                    className="p-3 sm:p-3.5 rounded-xl bg-white dark:bg-[#1B1714] border border-[#E6DBC9] dark:border-[#332B24] hover:border-[#C68A36] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] uppercase tracking-wider font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                        {sku.family} · {sku.caffeine}
                      </div>
                      <div className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                        Box / Bag 30g — {sku.name}
                      </div>
                      <div className="text-[11px] text-[#706B63] dark:text-[#A8A095] mt-0.5 tabular-nums">
                        30g (até 10 xícaras) · Sugerido revenda: {formatBrl(BAG30G_SUGGESTED_RESALE)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                          {formatBrl(bagTierInfo.unitPrice)}
                        </div>
                        <div className="text-[10px] text-[#706B63] dark:text-[#A8A095]">por un.</div>
                      </div>

                      {existing ? (
                        <div className="inline-flex items-center rounded-lg border border-[#8B2635] bg-[#FAF7F2] dark:bg-[#14110E]">
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'bags30g',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: 'Box 30g',
                                },
                                -6
                              )
                            }
                            className="px-2 py-1.5 text-xs font-bold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            -6
                          </button>
                          <span className="px-2 text-xs font-bold tabular-nums">{existing.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'bags30g',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: 'Box 30g',
                                },
                                6
                              )
                            }
                            className="px-2 py-1.5 text-xs font-bold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            +6
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            upsertItem(
                              {
                                key: cartKey,
                                line: 'bags30g',
                                skuId: sku.id,
                                name: sku.name,
                                family: sku.family,
                                variantLabel: 'Box 30g',
                              },
                              6
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+6 un.</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

            {activeLine === 'b2b_portfolio' &&
              filteredPortfolio.map((sku) => {
                const variantChoice =
                  portfolioVariantBySku[sku.id] || (sku.variants?.[0] ?? '');
                const cartKey = `b2b_portfolio:${sku.id}:${variantChoice}`;
                const existing = cartItems.find((it) => it.key === cartKey);

                return (
                  <div
                    key={sku.id}
                    className="p-3.5 rounded-xl bg-white dark:bg-[#1B1714] border border-[#E6DBC9] dark:border-[#332B24] hover:border-[#C68A36] transition-colors space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] uppercase tracking-wider font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                          {sku.family} · Apresentação B2B
                        </div>
                        <div className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                          {sku.name}
                        </div>
                        <p className="text-xs text-[#666056] dark:text-[#A8A095] mt-0.5 leading-relaxed">
                          {sku.subtitle}
                        </p>
                      </div>
                      <div className="text-xs font-semibold text-[#7A5B2E] dark:text-[#E0BC75] whitespace-nowrap shrink-0">
                        Sob consulta
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0EAE1] dark:border-[#2C241E]">
                      {sku.variants && sku.variants.length > 0 ? (
                        <select
                          value={variantChoice}
                          onChange={(e) =>
                            setPortfolioVariantBySku((prev) => ({
                              ...prev,
                              [sku.id]: e.target.value,
                            }))
                          }
                          aria-label={`Modelo de ${sku.name}`}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs font-medium text-[#1E1B18] dark:text-[#FAF7F2]"
                        >
                          {sku.variants.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-[#706B63]">Composição sob medida</span>
                      )}

                      {existing ? (
                        <div className="inline-flex items-center rounded-lg border border-[#8B2635] bg-[#FAF7F2] dark:bg-[#14110E]">
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'b2b_portfolio',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: variantChoice,
                                  portfolioVariant: variantChoice,
                                },
                                -1
                              )
                            }
                            className="p-1.5 text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-xs font-bold tabular-nums">{existing.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              upsertItem(
                                {
                                  key: cartKey,
                                  line: 'b2b_portfolio',
                                  skuId: sku.id,
                                  name: sku.name,
                                  family: sku.family,
                                  variantLabel: variantChoice,
                                  portfolioVariant: variantChoice,
                                },
                                1
                              )
                            }
                            className="p-1.5 text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            upsertItem(
                              {
                                key: cartKey,
                                line: 'b2b_portfolio',
                                skuId: sku.id,
                                name: sku.name,
                                family: sku.family,
                                variantLabel: variantChoice,
                                portfolioVariant: variantChoice,
                              },
                              1
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Incluir ({sku.unitLabel})</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* RIGHT COLUMN (5/12): Real-Time Summary + Wholesale Savings + Quote Cart + WhatsApp */}
        <div
          className={`lg:col-span-5 flex flex-col min-h-0 bg-white dark:bg-[#191512] ${
            mobileCartTab === 'catalog' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-4 sm:px-5 py-3 border-b border-[#EDE3D5] dark:border-[#2C241E] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#1E1B18] dark:text-[#FAF7F2] truncate">
                Resumo em Tempo Real ({cartItems.length})
              </span>
            </div>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={() => setCartItems([])}
                className="text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Limpar lista
              </button>
            )}
          </div>

          {/* Cart Items + Real-Time Wholesale Summary + Form Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Real-Time Wholesale Breakdown & Tier Progress */}
            {cartItems.length > 0 && (
              <div
                id="cotacao-economia-atacado-card"
                className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#302821] space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DACB] dark:border-[#2C241E]">
                  <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                    Resumo por Linha B2B
                  </span>
                  <span className="text-[11px] text-[#706B63] dark:text-[#A8A095] tabular-nums">
                    {wholesaleSummary.totalUnits} un. totais
                  </span>
                </div>

                <div className="space-y-1.5">
                  {wholesaleSummary.byLine.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-2 text-xs tabular-nums"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLine(row.id);
                          setMobileCartTab('catalog');
                        }}
                        className="text-left text-[#4A453E] dark:text-[#D4CCC0] hover:text-[#8B2635] dark:hover:text-[#F3D78E] font-medium truncate cursor-pointer"
                      >
                        {row.label} ({row.units} {row.unitText})
                      </button>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                          {row.id === 'b2b_portfolio' ? 'Sob consulta' : formatBrl(row.subtotal)}
                        </span>
                        {row.savings > 0 && (
                          <span className="ml-1.5 text-[11px] font-semibold text-[#235428] dark:text-[#7FE08A]">
                            (-{formatBrl(row.savings)})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {wholesaleSummary.bagsResaleProfit > 0 && (
                  <div className="pt-2 border-t border-[#E5DACB] dark:border-[#2C241E] flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-[#5C564D] dark:text-[#C2B8AA] flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-[#235428] dark:text-[#7FE08A] shrink-0" />
                      Lucro bruto est. revenda (Bags 30g a R$ 43)
                    </span>
                    <span className="font-bold text-[#235428] dark:text-[#7FE08A] shrink-0">
                      +{formatBrl(wholesaleSummary.bagsResaleProfit)}
                    </span>
                  </div>
                )}

                {wholesaleSummary.nextTierHint && (
                  <div className="pt-2 border-t border-[#E5DACB] dark:border-[#2C241E] space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#8B2635] dark:text-[#F3D78E]">
                        Próxima faixa: {wholesaleSummary.nextTierHint.title}
                      </span>
                      <span className="font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                        Faltam {wholesaleSummary.nextTierHint.missingUnits} un.
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E5DACB] dark:bg-[#2C241E] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2E6B34] dark:bg-[#6FD47B] transition-all duration-300"
                        style={{ width: `${wholesaleSummary.nextTierHint.progressPct}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#5C564D] dark:text-[#A8A095]">
                      Adicionar +{wholesaleSummary.nextTierHint.missingUnits} un.{' '}
                      {wholesaleSummary.nextTierHint.extraSavingsLabel}.
                    </div>
                  </div>
                )}
              </div>
            )}

            {cartItems.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-[#DDD5C7] dark:border-[#362E26] bg-[#FAF7F2] dark:bg-[#14110E] text-center space-y-2">
                <Package className="w-7 h-7 mx-auto text-[#C68A36]" />
                <p className="text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2]">
                  Nenhum produto adicionado ainda
                </p>
                <p className="text-[11px] text-[#706B63] dark:text-[#A8A095] leading-relaxed">
                  Selecione chás a granel, sachês B2B, bags 30g ou equipamentos ao lado para visualizar o resumo em tempo real e a economia no atacado.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {cartItems.map((item) => {
                  const metrics = getItemPricingMetrics(item);
                  const unitPrice = metrics ? metrics.unitPrice : null;
                  const lineTotal = unitPrice !== null ? unitPrice * item.qty : null;
                  const lineSavings = metrics && metrics.unitSavings > 0 ? metrics.unitSavings * item.qty : 0;
                  const step = item.line === 'saches' ? 10 : item.line === 'bags30g' ? 6 : 1;

                  return (
                    <div
                      key={item.key}
                      className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#14110E] border border-[#E6DBC9] dark:border-[#302821] flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF7F2] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#706B63] dark:text-[#A8A095] truncate tabular-nums">
                          {item.variantLabel} ·{' '}
                          {unitPrice !== null ? `${formatBrl(unitPrice)}/un.` : 'Sob consulta'}
                        </div>
                        {lineSavings > 0 && (
                          <div className="text-[11px] font-semibold text-[#235428] dark:text-[#7FE08A] tabular-nums mt-0.5">
                            Economia: {formatBrl(lineSavings)} ({metrics?.tagLabel})
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center rounded-md border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1B1714]">
                          <button
                            type="button"
                            onClick={() => setExactQty(item.key, item.qty - step)}
                            aria-label={`Diminuir ${item.name}`}
                            className="px-1.5 py-1 text-[#8B2635] dark:text-[#E88E9B] hover:bg-[#FAF5EE] dark:hover:bg-[#241E1A] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={9999}
                            value={item.qty}
                            onChange={(e) => setExactQty(item.key, Number(e.target.value))}
                            aria-label={`Quantidade de ${item.name}`}
                            className="w-11 py-1 bg-transparent text-xs font-bold text-center tabular-nums text-[#1E1B18] dark:text-[#FAF7F2] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setExactQty(item.key, item.qty + step)}
                            aria-label={`Aumentar ${item.name}`}
                            className="px-1.5 py-1 text-[#8B2635] dark:text-[#E88E9B] hover:bg-[#FAF5EE] dark:hover:bg-[#241E1A] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="w-20 text-right text-xs font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                          {lineTotal !== null ? formatBrl(lineTotal) : 'Consultar'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setExactQty(item.key, 0)}
                          aria-label={`Remover ${item.name}`}
                          className="p-1 text-[#706B63] hover:text-[#8B2635] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Client Identification Form */}
            <div className="pt-3 border-t border-[#EDE3D5] dark:border-[#2C241E] space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A8A095]">
                Identificação Comercial (Opcional)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={client.company}
                  onChange={(e) => setClient((prev) => ({ ...prev, company: e.target.value }))}
                  placeholder="Empresa / Restaurante / Hotel"
                  className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8A8275]"
                />
                <input
                  type="text"
                  value={client.name}
                  onChange={(e) => setClient((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Seu Nome"
                  className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8A8275]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={client.city}
                  onChange={(e) => setClient((prev) => ({ ...prev, city: e.target.value }))}
                  placeholder="Cidade / UF"
                  className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8A8275]"
                />
                <input
                  type="text"
                  value={client.notes}
                  onChange={(e) => setClient((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Observações (prazo, frete, dúvidas)"
                  className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#14110E] text-xs text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8A8275]"
                />
              </div>
            </div>

            {showPreviewMsg && (
              <pre className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#302821] text-[11px] font-mono text-[#4A453E] dark:text-[#D4CCC0] whitespace-pre-wrap max-h-40 overflow-y-auto">
                {whatsappMessage}
              </pre>
            )}
          </div>

          {/* Sticky Quote Footer & WhatsApp Send CTA */}
          <div className="p-4 sm:p-5 bg-[#FAF7F2] dark:bg-[#14110E] border-t border-[#E5DACB] dark:border-[#2E261F] space-y-3 shrink-0">
            {wholesaleSummary.totalSavings > 0 && (
              <div className="px-3 py-2 rounded-lg bg-[#EAF3EA] dark:bg-[#1A2D1C] border border-[#2E6B34]/25 flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="font-semibold text-[#235428] dark:text-[#7FE08A] flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Economia no atacado ({wholesaleSummary.effectiveDiscountPct.toFixed(1).replace('.', ',')}% off)
                  </span>
                </span>
                <span className="font-bold text-[#235428] dark:text-[#7FE08A]">
                  - {formatBrl(wholesaleSummary.totalSavings)}
                </span>
              </div>
            )}

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E6659] dark:text-[#A8A095]">
                  Total Estimado (Tabelas)
                </div>
                {wholesaleSummary.totalSavings > 0 && (
                  <div className="text-[11px] text-[#706B63] dark:text-[#A8A095] line-through tabular-nums">
                    Referência sem desconto: {formatBrl(wholesaleSummary.referenceTotal)}
                  </div>
                )}
                {consultaItemsCount > 0 && (
                  <div className="text-[11px] text-[#7A5B2E] dark:text-[#E0BC75]">
                    + {consultaItemsCount} item(ns) sob consulta no orçamento
                  </div>
                )}
              </div>
              <div className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                {formatBrl(pricedItemsSubtotal)}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <a
                id="btn-enviar-cotacao-whatsapp"
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#2E6B34] hover:bg-[#235428] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Enviar Cotação no WhatsApp · {TALCHA_WHATSAPP_DISPLAY}</span>
              </a>

              <button
                id="btn-cotacao-criar-proposta"
                type="button"
                onClick={() => {
                  const blendNames = cartItems
                    .map((it) => `${it.name} (${it.qty}x ${it.variantLabel})`)
                    .slice(0, 20);
                  const summaryLines = [
                    cartItems.length > 0
                      ? `Cotação B2B: ${cartItems.length} linha(s), subtotal estimado ${formatBrl(pricedItemsSubtotal)}`
                      : '',
                    wholesaleSummary.totalSavings > 0
                      ? `Economia atacado: ${formatBrl(wholesaleSummary.totalSavings)} (${wholesaleSummary.effectiveDiscountPct.toFixed(1)}% off)`
                      : '',
                    client.city ? `Cidade: ${client.city}` : '',
                    client.name ? `Contato: ${client.name}` : '',
                    client.notes ? client.notes : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const draft = {
                    titulo: client.company
                      ? `Proposta · ${client.company}`
                      : 'Proposta Comercial · Cotação B2B',
                    estabelecimento: client.company || '',
                    segmento: 'Restaurante',
                    blends: blendNames,
                    investimentoInicial: Math.round(pricedItemsSubtotal || 0),
                    observacoes: summaryLines.slice(0, 500),
                  };
                  onClose?.();
                  (globalThis as any).__TALCHA_OPEN_NEW_PROPOSTA__?.(draft);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#173322] hover:bg-[#1E442D] text-[#FAF7F2] text-xs sm:text-sm font-bold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#F3D78E] shrink-0" />
                <span>Criar Proposta B2B com esta Cotação</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1B1714] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] hover:border-[#8B2635] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedText ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                      <span>Resumo Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#8B2635]" />
                      <span>Copiar Mensagem</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreviewMsg((prev) => !prev)}
                  className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1B1714] text-xs font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C68A36]" />
                  <span>{showPreviewMsg ? 'Ocultar Prévia' : 'Ver Prévia'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="btn-cotacao-exportar-csv"
                  type="button"
                  onClick={() => handleExportCotacao('csv')}
                  title={
                    cartItems.length > 0
                      ? 'Baixar esta cotação B2B em planilha CSV'
                      : 'Baixar tabela oficial da aba ativa em CSV'
                  }
                  className="px-3 py-2 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1B1714] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] hover:border-[#8B2635] hover:bg-[#FAF5EE] dark:hover:bg-[#241E1A] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {exportedQuoteFormat === 'csv' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
                      <span>CSV Baixado</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                      <span>{cartItems.length > 0 ? 'Exportar CSV' : 'Tabela CSV'}</span>
                    </>
                  )}
                </button>

                <button
                  id="btn-cotacao-exportar-xlsx"
                  type="button"
                  onClick={() => handleExportCotacao('xlsx')}
                  title={
                    cartItems.length > 0
                      ? 'Baixar esta cotação B2B completa em Excel (.xlsx) com resumo financeiro e tabelas oficiais'
                      : 'Baixar todas as tabelas oficiais B2B em Excel (.xlsx)'
                  }
                  className="px-3 py-2 rounded-lg border border-[#2E6B34]/40 bg-[#EAF3EA] dark:bg-[#1A2D1C] text-xs font-semibold text-[#235428] dark:text-[#7FE08A] hover:bg-[#2E6B34] hover:text-white dark:hover:bg-[#2E6B34] dark:hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {exportedQuoteFormat === 'xlsx' ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>XLSX Baixado</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                      <span>{cartItems.length > 0 ? 'Exportar XLSX' : 'Tabelas XLSX'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (variant === 'inline') {
    return (
      <div id="talcha-cotacao-scope">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          {content}
        </section>
      </div>
    );
  }

  return (
    <div id="talcha-cotacao-scope">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Montar Cotação B2B Talchá"
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        {content}
      </div>
    </div>
  );
}
