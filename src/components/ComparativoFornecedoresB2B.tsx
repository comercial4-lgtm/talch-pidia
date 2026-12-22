/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Minus,
  X,
} from 'lucide-react';

export interface ComparativoFornecedoresB2BProps {
  onOpenLeadModal?: (interestType?: string, note?: string) => void;
  onNavigateToCarta?: () => void;
  className?: string;
}

type CategoryId = 'all' | 'qualidade' | 'operacao' | 'consultoria' | 'comercial';
type SupplierLevel = 'full' | 'partial' | 'none';
type MobileCompetitorId = 'distribuidor' | 'importadora';

interface LocalizedText {
  pt: string;
  en: string;
  es: string;
}

interface SupplierCell {
  level: SupplierLevel;
  label: LocalizedText;
  detail: LocalizedText;
}

interface ComparisonCriterion {
  id: string;
  category: Exclude<CategoryId, 'all'>;
  title: LocalizedText;
  buyerImpact: LocalizedText;
  talcha: SupplierCell;
  distribuidor: SupplierCell;
  importadora: SupplierCell;
}

const CATEGORIES: { id: CategoryId; label: LocalizedText }[] = [
  { id: 'all', label: { pt: 'Todos os critérios', en: 'All criteria', es: 'Todos los criterios' } },
  { id: 'qualidade', label: { pt: 'Qualidade & Ritual', en: 'Quality & Ritual', es: 'Calidad y Ritual' } },
  { id: 'operacao', label: { pt: 'Operação & Logística', en: 'Operations & Logistics', es: 'Operación y Logística' } },
  { id: 'consultoria', label: { pt: 'Consultoria & Carta', en: 'Consulting & Menu', es: 'Consultoría y Carta' } },
  { id: 'comercial', label: { pt: 'Comercial & Margem', en: 'Commercial & Margin', es: 'Comercial y Margen' } },
];

const CRITERIA: ComparisonCriterion[] = [
  {
    id: 'folha-inteira',
    category: 'qualidade',
    title: {
      pt: 'Folhas inteiras, flores e frutas reais',
      en: 'Whole leaves, real blossoms and botanicals',
      es: 'Hojas enteras, flores y frutas reales',
    },
    buyerImpact: {
      pt: 'Eleva a percepção sensorial na xícara e sustenta ticket médio de R$ 16 a R$ 26 no salão sem aditivos artificiais.',
      en: 'Elevates cup aroma and sustains R$ 16–26 menu pricing with zero artificial flavoring.',
      es: 'Eleva la percepción sensorial en taza y sostiene precios de R$ 16 a R$ 26 sin aromas artificiales.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Padrão', en: 'Standard', es: 'Estándar' },
      detail: { pt: '100% granel especial', en: '100% specialty loose-leaf', es: '100% granel especial' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Ausente', en: 'Not offered', es: 'Ausente' },
      detail: { pt: 'Folha triturada (fannings)', en: 'Crushed fannings / dust', es: 'Hoja triturada (fannings)' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Parcial', en: 'Partial', es: 'Parcial' },
      detail: { pt: 'Quebrada p/ sachê piramidal', en: 'Cut for pyramid bags', es: 'Cortada para pirámide' },
    },
  },
  {
    id: 'reinfusao',
    category: 'qualidade',
    title: {
      pt: 'Rendimento de 2ª re-infusão à mesa',
      en: 'Tableside 2nd re-steep yield',
      es: 'Rendimiento de 2ª re-infusión en mesa',
    },
    buyerImpact: {
      pt: 'Com a mesma dose de 2g (400–500ml), o custo efetivo por serviço cai pela metade e encanta o cliente na experiência.',
      en: 'Same 2g dose delivers 400–500ml across two steeps, halving effective serving cost.',
      es: 'Con la misma dosis de 2g (400–500ml), el costo efectivo por servicio cae a la mitad.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Até 2x', en: 'Up to 2x', es: 'Hasta 2x' },
      detail: { pt: 'Custo efetivo ~R$ 0,74/serviço', en: '~R$ 0.74 effective / serve', es: '~R$ 0,74 efectivo / servicio' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Apenas 1x', en: 'Single only', es: 'Solo 1x' },
      detail: { pt: 'Perde corpo na 2ª água', en: 'Flat on 2nd pour', es: 'Pierde cuerpo en 2ª agua' },
    },
    importadora: {
      level: 'none',
      label: { pt: 'Apenas 1x', en: 'Single only', es: 'Solo 1x' },
      detail: { pt: 'Extração única limitada', en: 'Single-steep extraction', es: 'Extracción única limitada' },
    },
  },
  {
    id: 'ritual-vapt-vupt',
    category: 'qualidade',
    title: {
      pt: 'Ritual Vapt Vupt e display olfativo',
      en: 'Vapt Vupt brewer & olfactory tube display',
      es: 'Infusor Vapt Vupt y display olfativo',
    },
    buyerImpact: {
      pt: 'Garçons vendem pela experiência visual e aroma nos tubos de vidro, sem pingar no salão e sem erro de tempo.',
      en: 'Servers sell visually via glass aroma tubes with clean, drip-free tableside pouring.',
      es: 'Camareros venden por el aroma en tubos de vidrio con servicio limpio y sin goteos.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Incluso', en: 'Included', es: 'Incluido' },
      detail: { pt: 'Utensílios + copo duplo', en: 'Brewers + double-wall glass', es: 'Utensilios + doble pared' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Ausente', en: 'Not offered', es: 'Ausente' },
      detail: { pt: 'Xícara comum s/ ritual', en: 'Plain mug, no ritual', es: 'Taza común sin ritual' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Parcial', en: 'Partial', es: 'Parcial' },
      detail: { pt: 'Display pago à parte', en: 'Display sold separately', es: 'Display con costo aparte' },
    },
  },
  {
    id: 'embalagem-uv',
    category: 'operacao',
    title: {
      pt: 'Latas herméticas UV (250g e 500g)',
      en: 'UV-sealed hospitality tins (250g & 500g)',
      es: 'Latas herméticas UV (250g y 500g)',
    },
    buyerImpact: {
      pt: 'Protege óleos essenciais contra luz e umidade de cozinha/bar, preservando aroma constante do primeiro ao último grama.',
      en: 'Shields essential oils from kitchen light and humidity, keeping aroma consistent to the last gram.',
      es: 'Protege aceites esenciales de luz y humedad, conservando aroma constante.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Padrão', en: 'Standard', es: 'Estándar' },
      detail: { pt: '125 doses (lata 250g)', en: '125 doses per 250g tin', es: '125 dosis (lata 250g)' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Papel/caixa', en: 'Carton box', es: 'Caja papel' },
      detail: { pt: 'Sensível à umidade', en: 'Humidity-sensitive packs', es: 'Sensible a la humedad' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Fracionada', en: 'Split boxes', es: 'Fraccionada' },
      detail: { pt: 'Caixas 15 unid c/ descarte', en: '15-bag boxes, high waste', es: 'Cajas 15 u. con descarte' },
    },
  },
  {
    id: 'controle-perda',
    category: 'operacao',
    title: {
      pt: 'Padronização de dose e baixa perda',
      en: 'Dose control & low bar waste',
      es: 'Control de dosis y baja merma',
    },
    buyerImpact: {
      pt: 'Colher dosadora calibrada de 2g elimina variação entre turnos e mantém o desperdício abaixo de 2% (contra até 18% no granel genérico).',
      en: 'Calibrated 2g scoop removes shift variance and keeps waste under 2% vs. up to 18% generic loose leaf.',
      es: 'Cuchara calibrada de 2g elimina variación entre turnos y mantiene merma bajo 2%.',
    },
    talcha: {
      level: 'full',
      label: { pt: '~1,5% perda', en: '~1.5% waste', es: '~1,5% merma' },
      detail: { pt: 'Dosador 2g calibrado', en: 'Calibrated 2g dosing', es: 'Dosificador 2g calibrado' },
    },
    distribuidor: {
      level: 'partial',
      label: { pt: '5%–18%', en: '5%–18%', es: '5%–18%' },
      detail: { pt: 'Rasgos ou sobredose', en: 'Torn bags / over-dosing', es: 'Roturas o sobredosis' },
    },
    importadora: {
      level: 'partial',
      label: { pt: '~4,0% perda', en: '~4.0% waste', es: '~4,0% merma' },
      detail: { pt: 'Caixas abertas no giro', en: 'Open cartons in rotation', es: 'Cajas abiertas en rotación' },
    },
  },
  {
    id: 'moq-reposicao',
    category: 'operacao',
    title: {
      pt: 'MOQ flexível e reposição nacional ágil',
      en: 'Flexible MOQ & rapid domestic restock',
      es: 'MOQ flexible y reposición nacional ágil',
    },
    buyerImpact: {
      pt: 'Evita imobilizar capital em contêiner ou grandes lotes, com envio ágil (referência de 5 dias úteis) sem risco de ruptura cambial.',
      en: 'Protects working capital without bulk lock-in, typical 5-business-day restock without customs delays.',
      es: 'Protege capital de trabajo sin lotes enormes, con reposición típica de 5 días hábiles.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Flexível', en: 'Flexible', es: 'Flexible' },
      detail: { pt: 'Reposição ~5 dias úteis', en: '~5 business-day restock', es: 'Reposición ~5 días hábiles' },
    },
    distribuidor: {
      level: 'partial',
      label: { pt: 'Médio/Alto', en: 'Mid / High', es: 'Medio / Alto' },
      detail: { pt: 'Caixas fechadas grandes', en: 'Large master cases', es: 'Cajas maestras grandes' },
    },
    importadora: {
      level: 'none',
      label: { pt: 'Rígido', en: 'Rigid', es: 'Rígido' },
      detail: { pt: 'Sujeito a estoque/importação', en: 'Import & FX lead-time risk', es: 'Riesgo de aduana / stock' },
    },
  },
  {
    id: 'treinamento-brigada',
    category: 'consultoria',
    title: {
      pt: 'Treinamento prático da brigada e guia de infusão',
      en: 'Hands-on staff training & infusion guide',
      es: 'Capacitación práctica de brigada y guía técnica',
    },
    buyerImpact: {
      pt: 'Garçons, baristas e sommeliers dominam temperatura, tempo, narrativa olfativa e harmonização desde o primeiro dia.',
      en: 'Servers, baristas, and sommeliers master brew temp, steep time, aroma story, and pairings from day one.',
      es: 'Camareros, baristas y sommeliers dominan temperatura, tiempo y maridaje desde el día uno.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Incluso', en: 'Included', es: 'Incluido' },
      detail: { pt: 'Presencial ou remoto + PDF', en: 'On-site/remote + PDF guide', es: 'Presencial/remoto + PDF' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Ausente', en: 'Not offered', es: 'Ausente' },
      detail: { pt: 'Apenas venda transacional', en: 'Order-taking only', es: 'Solo venta transaccional' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Sob taxa', en: 'Extra fee', es: 'Con costo' },
      detail: { pt: 'Restrito a grandes contas', en: 'Enterprise accounts only', es: 'Solo cuentas grandes' },
    },
  },
  {
    id: 'curadoria-carta',
    category: 'consultoria',
    title: {
      pt: 'Curadoria sazonal e diagramação da carta',
      en: 'Seasonal curation & custom menu design',
      es: 'Curaduría estacional y diseño de carta',
    },
    buyerImpact: {
      pt: 'Carta alinhada à identidade do restaurante com logo próprio, pronta para impressão A4 ou versão digital compartilhável.',
      en: 'Co-branded tea menu aligned to your culinary concept, ready for A4 print or digital sharing.',
      es: 'Carta co-brandeada alineada a tu cocina, lista para impresión A4 o versión digital.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Sob medida', en: 'Custom', es: 'A medida' },
      detail: { pt: 'Selo digital + PDF A4', en: 'Digital + A4 PDF menu', es: 'Digital + PDF A4' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Ausente', en: 'Not offered', es: 'Ausente' },
      detail: { pt: 'Catálogo genérico', en: 'Generic catalog sheet', es: 'Catálogo genérico' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Template', en: 'Template', es: 'Plantilla' },
      detail: { pt: 'Cardápio fixo da marca', en: 'Rigid brand menu card', es: 'Carta fija de la marca' },
    },
  },
  {
    id: 'proposta-digital-po',
    category: 'consultoria',
    title: {
      pt: 'Proposta digital com link de aprovação e PO',
      en: 'Digital proposal link with PO approval',
      es: 'Propuesta digital con aprobación y orden (PO)',
    },
    buyerImpact: {
      pt: 'Diretores e compradores aprovam condições, registram número interno de PO ou pedem ajustes em um clique pelo celular.',
      en: 'Buyers review economics, log internal PO numbers, or request revisions from any phone in one click.',
      es: 'Compradores revisan condiciones, registran PO o piden ajustes desde el móvil en un clic.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Incluso', en: 'Included', es: 'Incluido' },
      detail: { pt: 'Link exclusivo + PDF', en: 'Shareable link + PDF', es: 'Enlace exclusivo + PDF' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'Ausente', en: 'Not offered', es: 'Ausente' },
      detail: { pt: 'Planilha/e-mail solto', en: 'Static email/spreadsheet', es: 'Planilla / correo suelto' },
    },
    importadora: {
      level: 'none',
      label: { pt: 'Ausente', en: 'Not offered', es: 'Ausente' },
      detail: { pt: 'Aprovação manual por PDF', en: 'Manual PDF sign-off', es: 'Aprobación manual PDF' },
    },
  },
  {
    id: 'cmv-lucro',
    category: 'comercial',
    title: {
      pt: 'Eficiência de CMV e margem bruta acima de 700%',
      en: 'COGS efficiency & +700% gross markup',
      es: 'Eficiencia de CMV y margen bruto >700%',
    },
    buyerImpact: {
      pt: 'Une dose nominal competitiva (R$ 1,45) com ticket médio elevado, entregando muito mais lucro líquido por xícara.',
      en: 'Pairs competitive R$ 1.45 nominal dose cost with premium pricing for far higher net profit per cup.',
      es: 'Combina dosis nominal competitiva (R$ 1,45) con ticket elevado para mayor ganancia por taza.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Alta margem', en: 'High margin', es: 'Alto margen' },
      detail: { pt: 'R$ 1,45/dose · ticket premium', en: 'R$ 1.45/dose · premium check', es: 'R$ 1,45/dosis · ticket alto' },
    },
    distribuidor: {
      level: 'partial',
      label: { pt: 'Comprimida', en: 'Squeezed', es: 'Comprimido' },
      detail: { pt: 'Ticket baixo (~R$ 8,50)', en: 'Low check (~R$ 8.50)', es: 'Ticket bajo (~R$ 8,50)' },
    },
    importadora: {
      level: 'none',
      label: { pt: 'Custo alto', en: 'High cost', es: 'Costo alto' },
      detail: { pt: 'Dose ~R$ 3,80 (piramidal)', en: '~R$ 3.80/bag (pyramid)', es: '~R$ 3,80/u. (piramidal)' },
    },
  },
  {
    id: 'faturamento-b2b',
    category: 'comercial',
    title: {
      pt: 'Faturamento B2B facilitado (28 dias)',
      en: 'Flexible B2B invoicing (28-day terms)',
      es: 'Facturación B2B facilitada (28 días)',
    },
    buyerImpact: {
      pt: 'Permite girar o estoque no salão e receber das vendas antes do vencimento da fatura comercial.',
      en: 'Lets venues sell through inventory before invoice maturity, easing cash flow.',
      es: 'Permite rotar stock en salón y cobrar ventas antes del vencimiento de la factura.',
    },
    talcha: {
      level: 'full',
      label: { pt: '28 dias', en: '28-day', es: '28 días' },
      detail: { pt: 'Boleto / faturado B2B', en: 'B2B invoice terms', es: 'Facturado B2B' },
    },
    distribuidor: {
      level: 'partial',
      label: { pt: 'Condicional', en: 'Conditional', es: 'Condicional' },
      detail: { pt: 'Exige volume mínimo alto', en: 'High volume required', es: 'Requiere alto volumen' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Restrito', en: 'Restricted', es: 'Restringido' },
      detail: { pt: 'Frequentemente à vista', en: 'Often prepayment', es: 'Frecuentemente contado' },
    },
  },
  {
    id: 'suporte-consultivo',
    category: 'comercial',
    title: {
      pt: 'Acompanhamento direto via WhatsApp B2B',
      en: 'Direct B2B WhatsApp specialist support',
      es: 'Soporte directo por WhatsApp B2B',
    },
    buyerImpact: {
      pt: 'Consultor dedicado para reposição rápida, troca sazonal de blends e dúvidas operacionais sem fila de call center.',
      en: 'Dedicated specialist for quick reorders, seasonal swaps, and bar questions—no call-center queue.',
      es: 'Consultor dedicado para reposición rápida, cambios de estación y dudas operativas.',
    },
    talcha: {
      level: 'full',
      label: { pt: 'Dedicado', en: 'Dedicated', es: 'Dedicado' },
      detail: { pt: 'Consultor + WhatsApp direto', en: 'Specialist + direct chat', es: 'Consultor + WhatsApp directo' },
    },
    distribuidor: {
      level: 'none',
      label: { pt: 'SAC geral', en: 'Call center', es: 'SAC general' },
      detail: { pt: 'Atendimento padronizado', en: 'Scripted support desk', es: 'Atención estandarizada' },
    },
    importadora: {
      level: 'partial',
      label: { pt: 'Comercial', en: 'Account rep', es: 'Comercial' },
      detail: { pt: 'Foco em renovação de lote', en: 'Focused on bulk reorders', es: 'Foco en renovación de lote' },
    },
  },
];

function LevelIndicator({
  cell,
  language,
  highlight = false,
}: {
  cell: SupplierCell;
  language: 'pt' | 'en' | 'es';
  highlight?: boolean;
}) {
  const icon =
    cell.level === 'full' ? (
      <Check
        className={`w-4 h-4 shrink-0 ${
          highlight
            ? 'text-[#2E6B34] dark:text-[#7FE08A]'
            : 'text-[#2E6B34] dark:text-[#6FD47B]'
        }`}
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ) : cell.level === 'partial' ? (
      <Minus
        className="w-4 h-4 shrink-0 text-[#B07A28] dark:text-[#F0C975]"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ) : (
      <X
        className="w-4 h-4 shrink-0 text-[#9B6B6B] dark:text-[#C58C8C]"
        strokeWidth={2.2}
        aria-hidden="true"
      />
    );

  const labelCls =
    cell.level === 'full'
      ? highlight
        ? 'text-[#1E4722] dark:text-[#98EC9F] font-semibold'
        : 'text-[#235428] dark:text-[#7FE08A] font-semibold'
      : cell.level === 'partial'
        ? 'text-[#825614] dark:text-[#F0C975] font-medium'
        : 'text-[#73645B] dark:text-[#B3A49B] font-medium';

  return (
    <div className="space-y-0.5">
      <div className={`inline-flex items-center gap-1.5 text-xs ${labelCls}`}>
        {icon}
        <span className="whitespace-nowrap">{cell.label[language]}</span>
      </div>
      <p className="text-[11px] leading-snug text-[#6E6659] dark:text-[#A89E90]">
        {cell.detail[language]}
      </p>
    </div>
  );
}

export default function ComparativoFornecedoresB2B({
  onOpenLeadModal,
  onNavigateToCarta,
  className = '',
}: ComparativoFornecedoresB2BProps) {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  const langCtx = bridge?.useLang?.() || {
    language: 'pt' as const,
    localize: (pt: string) => pt,
  };
  const language: 'pt' | 'en' | 'es' = langCtx.language || 'pt';
  const localize: (pt: string, en?: string, es?: string) => string =
    langCtx.localize || ((pt: string) => pt);

  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [expandedId, setExpandedId] = useState<string | null>('reinfusao');
  const [mobileCompetitor, setMobileCompetitor] = useState<MobileCompetitorId>('distribuidor');

  const visibleCriteria = useMemo(() => {
    if (activeCategory === 'all') return CRITERIA;
    return CRITERIA.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const counts = useMemo(() => {
    const tally = (key: 'talcha' | 'distribuidor' | 'importadora') =>
      visibleCriteria.filter((c) => c[key].level === 'full').length;
    return {
      total: visibleCriteria.length,
      talcha: tally('talcha'),
      distribuidor: tally('distribuidor'),
      importadora: tally('importadora'),
    };
  }, [visibleCriteria]);

  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="comparativo-fornecedores-b2b"
      aria-labelledby="comparativo-fornecedores-heading"
      className={`rounded-3xl bg-white dark:bg-[#171411] border border-[#E5DACB] dark:border-[#332B24] shadow-xs overflow-hidden ${className}`}
    >
      {/* Editorial Header & Interactive Category Filter */}
      <div className="p-6 sm:p-8 border-b border-[#EFE7DA] dark:border-[#2C241E] bg-[#FAF7F2]/80 dark:bg-[#1D1915] space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8B2635] dark:text-[#F3D78E]">
              {localize(
                'Comparativo de Fornecedores B2B · Visão de Compras & Operação',
                'B2B Supplier Matrix · Procurement & Operations View',
                'Comparativo de Proveedores B2B · Compras y Operación'
              )}
            </div>
            <h2
              id="comparativo-fornecedores-heading"
              className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {localize(
                'O que a Talchá entrega além do chá frente ao mercado tradicional',
                'What Talchá Delivers Beyond the Leaf vs. Traditional Suppliers',
                'Qué entrega Talchá más allá del té frente al mercado tradicional'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
              {localize(
                'Compare ponto a ponto qualidade sensorial, controle de desperdício, treinamento da brigada, logística e ferramentas comerciais. Clique em qualquer critério para ver o impacto direto no salão.',
                'Compare leaf quality, waste control, team training, logistics, and commercial tools side by side. Select any criterion to view its operational impact on your venue.',
                'Compara punto por punto calidad, control de merma, capacitación, logística y herramientas comerciales. Haz clic en cualquier criterio para ver el impacto en sala.'
              )}
            </p>
          </div>

          {/* Grounded Coverage Tally (clean typographic readout, no pills) */}
          <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E5DACB] dark:border-[#2C241E] shrink-0 tabular-nums">
            <div>
              <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] whitespace-nowrap">
                Talchá B2B
              </div>
              <div className="text-xl sm:text-2xl font-serif-editorial font-bold text-[#2E6B34] dark:text-[#7FE08A]">
                {counts.talcha}/{counts.total}
              </div>
              <div className="text-[10.5px] text-[#6E6659] dark:text-[#A89E90]">
                {localize('atendimento pleno', 'full coverage', 'cobertura plena')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] whitespace-nowrap">
                {localize('Distribuidor', 'Distributor', 'Distribuidor')}
              </div>
              <div className="text-xl sm:text-2xl font-serif-editorial font-bold text-[#5C564D] dark:text-[#C2B8AA]">
                {counts.distribuidor}/{counts.total}
              </div>
              <div className="text-[10.5px] text-[#6E6659] dark:text-[#A89E90]">
                {localize('atendimento pleno', 'full coverage', 'cobertura plena')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] whitespace-nowrap">
                {localize('Importadora', 'Importer', 'Importadora')}
              </div>
              <div className="text-xl sm:text-2xl font-serif-editorial font-bold text-[#5C564D] dark:text-[#C2B8AA]">
                {counts.importadora}/{counts.total}
              </div>
              <div className="text-[10.5px] text-[#6E6659] dark:text-[#A89E90]">
                {localize('atendimento pleno', 'full coverage', 'cobertura plena')}
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs (interactive segmented control) */}
        <div
          role="tablist"
          aria-label={localize(
            'Filtrar critérios do comparativo de fornecedores',
            'Filter supplier comparison criteria',
            'Filtrar criterios del comparativo de proveedores'
          )}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] max-w-full"
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] ${
                  active
                    ? 'bg-[#8B2635] text-white'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
                }`}
              >
                {cat.label[language]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Competitor Switcher (< md) */}
      <div className="md:hidden px-6 pt-5 pb-2 flex items-center justify-between gap-3 border-b border-[#EFE7DA] dark:border-[#2C241E]">
        <span className="text-xs font-semibold text-[#5C564D] dark:text-[#C2B8AA]">
          {localize('Comparar Talchá com:', 'Compare Talchá vs.:', 'Comparar Talchá con:')}
        </span>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#FAF7F2] dark:bg-[#1D1915] border border-[#E5DACB] dark:border-[#332B24]">
          <button
            type="button"
            onClick={() => setMobileCompetitor('distribuidor')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[36px] ${
              mobileCompetitor === 'distribuidor'
                ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                : 'text-[#5C564D] dark:text-[#C2B8AA]'
            }`}
          >
            {localize('Distribuidor', 'Distributor', 'Distribuidor')}
          </button>
          <button
            type="button"
            onClick={() => setMobileCompetitor('importadora')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[36px] ${
              mobileCompetitor === 'importadora'
                ? 'bg-[#1E1B18] dark:bg-[#FAF7F2] text-white dark:text-[#1E1B18]'
                : 'text-[#5C564D] dark:text-[#C2B8AA]'
            }`}
          >
            {localize('Importadora', 'Importer', 'Importadora')}
          </button>
        </div>
      </div>

      {/* Desktop Column Headers (md+) */}
      <div className="hidden md:grid md:grid-cols-12 items-end gap-4 px-8 py-4 border-b border-[#E5DACB] dark:border-[#2C241E] bg-white dark:bg-[#171411]">
        <div className="md:col-span-5 text-xs font-semibold text-[#6E6659] dark:text-[#A89E90]">
          {localize('Critério de avaliação B2B', 'B2B evaluation criterion', 'Criterio de evaluación B2B')}
          <span className="ml-1.5 font-normal opacity-75">
            · {counts.total} {localize('itens', 'items', 'ítems')}
          </span>
        </div>
        <div className="md:col-span-3 px-4 py-2.5 rounded-xl bg-[#FAF4F4] dark:bg-[#241618] border border-[#8B2635]/20 dark:border-[#8B2635]/40">
          <div className="font-serif-editorial text-base font-bold text-[#8B2635] dark:text-[#F3D78E] leading-tight">
            Talchá B2B
          </div>
          <div className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA]">
            {localize('Parceiro consultivo completo', 'Full-service tea partner', 'Socio consultivo completo')}
          </div>
        </div>
        <div className="md:col-span-2 px-2 py-2">
          <div className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight">
            {localize('Distribuidor', 'Wholesale', 'Distribuidor')}
          </div>
          <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
            {localize('Atacado tradicional', 'Traditional bulk', 'Mayorista tradicional')}
          </div>
        </div>
        <div className="md:col-span-2 px-2 py-2">
          <div className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight">
            {localize('Importadora', 'Importer', 'Importadora')}
          </div>
          <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
            {localize('Sachê piramidal', 'Pyramid tea bags', 'Saquito piramidal')}
          </div>
        </div>
      </div>

      {/* Comparison Rows */}
      <div className="divide-y divide-[#EFE7DA] dark:divide-[#2A221C]">
        {visibleCriteria.map((item) => {
          const isOpen = expandedId === item.id;
          const compCell =
            mobileCompetitor === 'distribuidor' ? item.distribuidor : item.importadora;
          const compLabel =
            mobileCompetitor === 'distribuidor'
              ? localize('Distribuidor', 'Distributor', 'Distribuidor')
              : localize('Importadora', 'Importer', 'Importadora');

          return (
            <div
              key={item.id}
              className={`transition-colors duration-150 ${
                isOpen
                  ? 'bg-[#FAF7F2]/65 dark:bg-[#1E1914]'
                  : 'bg-white dark:bg-[#171411] hover:bg-[#FAF7F2]/40 dark:hover:bg-[#1C1814]'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleRow(item.id)}
                className="w-full text-left px-6 sm:px-8 py-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8B2635]/40"
              >
                {/* Desktop Row Grid */}
                <div className="hidden md:grid md:grid-cols-12 items-center gap-4">
                  <div className="md:col-span-5 flex items-center gap-2.5 min-w-0">
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#8B2635] dark:text-[#F3D78E] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-snug">
                      {item.title[language]}
                    </span>
                  </div>
                  <div className="md:col-span-3 px-4 py-1.5 rounded-lg bg-[#2E6B34]/[0.05] dark:bg-[#2E6B34]/[0.14]">
                    <LevelIndicator cell={item.talcha} language={language} highlight />
                  </div>
                  <div className="md:col-span-2 px-2">
                    <LevelIndicator cell={item.distribuidor} language={language} />
                  </div>
                  <div className="md:col-span-2 px-2">
                    <LevelIndicator cell={item.importadora} language={language} />
                  </div>
                </div>

                {/* Mobile Stacked Layout */}
                <div className="md:hidden space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-snug">
                      {item.title[language]}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 mt-0.5 shrink-0 text-[#8B2635] dark:text-[#F3D78E] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 rounded-lg bg-[#2E6B34]/[0.06] dark:bg-[#2E6B34]/[0.16]">
                      <div className="text-[10.5px] font-semibold text-[#8B2635] dark:text-[#F3D78E] mb-1">
                        Talchá B2B
                      </div>
                      <LevelIndicator cell={item.talcha} language={language} highlight />
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#211C17]">
                      <div className="text-[10.5px] font-semibold text-[#6E6659] dark:text-[#A89E90] mb-1">
                        {compLabel}
                      </div>
                      <LevelIndicator cell={compCell} language={language} />
                    </div>
                  </div>
                </div>
              </button>

              {/* Expandable Buyer Impact Note */}
              {isOpen && (
                <div className="px-6 sm:px-8 pb-4 md:pl-14">
                  <p className="text-xs sm:text-sm text-[#554E44] dark:text-[#C8BEB0] leading-relaxed max-w-3xl">
                    <strong className="font-semibold text-[#1E1B18] dark:text-[#FAF7F2]">
                      {localize('Impacto no salão: ', 'Venue impact: ', 'Impacto en sala: ')}
                    </strong>
                    {item.buyerImpact[language]}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Editorial Takeaway & CTAs */}
      <div className="px-6 sm:px-8 py-6 bg-[#FAF7F2] dark:bg-[#1D1915] border-t border-[#E5DACB] dark:border-[#2C241E] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF7F2]">
            {localize(
              'Quer validar na prática com a sua equipe antes de migrar de fornecedor?',
              'Want to validate the difference with your team before switching suppliers?',
              '¿Quieres validar la diferencia con tu equipo antes de cambiar de proveedor?'
            )}
          </div>
          <p className="text-xs text-[#6E6659] dark:text-[#A89E90] leading-relaxed">
            {localize(
              'Os parâmetros comparados representam médias de mercado HORECA frente à operação padrão Talchá B2B (latas 250g/500g, colher 2g, ritual Vapt Vupt e faturamento 28 dias).',
              'Benchmarks reflect typical HORECA market averages compared against standard Talchá B2B supply (250g/500g tins, 2g scoop, Vapt Vupt ritual, 28-day terms).',
              'Los parámetros reflejan promedios habituales del mercado HORECA frente al estándar Talchá B2B (latas 250g/500g, dosificador 2g, Vapt Vupt y 28 días).'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          {onNavigateToCarta && (
            <button
              type="button"
              onClick={onNavigateToCarta}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3128] bg-white dark:bg-[#14110E] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF7F2] transition-colors cursor-pointer whitespace-nowrap"
            >
              {localize(
                'Explorar Curadoria',
                'Explore Curation',
                'Explorar Curaduría'
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenLeadModal?.('amostras', 'Comparativo de Fornecedores B2B')
            }
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>
              {localize(
                'Solicitar Amostras & Proposta',
                'Request Samples & Proposal',
                'Solicitar Muestras y Propuesta'
              )}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
