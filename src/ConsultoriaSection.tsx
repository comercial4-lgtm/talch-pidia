/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Award, Coffee, ShieldCheck, ArrowRight } from 'lucide-react';
import ComparadorCustosConsultoria from './components/ComparadorCustosConsultoria';
import ComparativoFornecedoresB2B from './components/ComparativoFornecedoresB2B';
import ConsultoriaFaqGemini from './components/ConsultoriaFaqGemini';

export interface ConsultoriaSectionProps {
  onOpenLeadModal?: (interestType?: string, recommendedTeaName?: string) => void;
  onNavigateToCarta?: () => void;
}

export default function ConsultoriaSection({
  onOpenLeadModal,
  onNavigateToCarta,
}: ConsultoriaSectionProps) {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  const langCtx = bridge?.useLang?.() || {
    language: 'pt' as const,
    localize: (pt: string) => pt,
  };
  const localize: (pt: string, en?: string, es?: string) => string =
    langCtx.localize || ((pt: string) => pt);

  const pillars = [
    {
      icon: Award,
      iconBg: 'bg-[#8B2635]/10 text-[#8B2635] dark:bg-[#8B2635]/25 dark:text-[#E88E9B]',
      title: localize(
        'Treinamento de Brigada',
        'Service & Barista Training',
        'Capacitación de Brigada'
      ),
      desc: localize(
        'Capacitação prática presencial ou remota para garçons, sommeliers e baristas. Como apresentar a carta, despertar a curiosidade olfativa e elevar o ticket médio.',
        'Practical on-site or remote training for servers, sommeliers and baristas. How to present the tea menu, highlight aromatic tubes and raise average check.',
        'Capacitación práctica para camareros, sommeliers y baristas sobre presentación olfativa y venta sugerida en sala.'
      ),
    },
    {
      icon: Coffee,
      iconBg: 'bg-[#C68A36]/15 text-[#9E6B22] dark:bg-[#C68A36]/20 dark:text-[#F3D78E]',
      title: localize(
        'Ritual de Infusão à Mesa',
        'Tableside Infusion Ritual',
        'Ritual de Infusión en Mesa'
      ),
      desc: localize(
        'Padrão operacional com o infusor Vapt Vupt patenteado e copos térmicos de parede dupla. Infusão perfeita, sem pingar e com altíssimo apelo visual.',
        'Standardized steeping with the patented Vapt Vupt brewer and double-wall glasses. Clean, drip-free service with memorable guest appeal.',
        'Estándar operativo con el infusor Vapt Vupt y vasos de doble pared. Extracción limpia y de alto impacto visual.'
      ),
    },
    {
      icon: ShieldCheck,
      iconBg: 'bg-[#2E6B34]/12 text-[#2E6B34] dark:bg-[#2E6B34]/25 dark:text-[#6FD47B]',
      title: localize(
        'Logística Ágil & MOQ Acessível',
        'Agile Logistics & Accessible MOQ',
        'Logística Ágil y MOQ Accesible'
      ),
      desc: localize(
        'Pedido mínimo flexível para não imobilizar capital. Embalagens especiais de 250g e 500g para salão com reposição rápida e suporte direto via WhatsApp.',
        'Flexible minimum order quantities so working capital stays free. Dedicated 250g and 500g hospitality tins with rapid replenishment.',
        'Pedido mínimo flexible para proteger tu capital. Latas de 250g y 500g con reposición rápida y soporte directo.'
      ),
    },
  ];

  const steps = [
    {
      num: '01',
      title: localize('Diagnóstico de Cardápio', 'Menu Diagnosis', 'Diagnóstico de Carta'),
      desc: localize(
        'Avaliamos o perfil gastronômico, estilo de serviço e público do seu estabelecimento.',
        'We assess your culinary style, tableside workflow, and guest profile.',
        'Evaluamos tu perfil gastronómico, servicio y público objetivo.'
      ),
    },
    {
      num: '02',
      title: localize('Degustação & Amostras', 'Tasting & Samples', 'Degustación y Muestras'),
      desc: localize(
        'Envio de display olfativo com tubos de vidro para escolha dos blends pela equipe.',
        'Olfactory glass-tube sample kit shipped for your culinary and bar team to taste.',
        'Envío de display olfativo con tubos de vidrio para cata del equipo.'
      ),
    },
    {
      num: '03',
      title: localize('Diagramação da Carta', 'Menu Architecture', 'Diagramación de Carta'),
      desc: localize(
        'Criação de carta física ou selo digital pronto para inserção no menu do salão.',
        'Print-ready tea menu or digital insert customized around your brand identity.',
        'Creación de carta física o inserto digital listo para el salón.'
      ),
    },
    {
      num: '04',
      title: localize('Ativação & Vendas', 'Launch & Profit', 'Activación y Ventas'),
      desc: localize(
        'Treinamento da brigada e início imediato das vendas com margens acima de 700%.',
        'Team certification and immediate rollout with +700% gross margin.',
        'Capacitación de brigada e inicio de ventas con márgenes superiores al 700%.'
      ),
    },
  ];

  return (
    <div
      id="talcha-consultoria-scope"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500"
    >
      {/* Editorial Header */}
      <div className="max-w-3xl space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B]">
          {localize(
            'Consultoria B2B · Implantação & Rentabilidade',
            'B2B Consulting · Rollout & Profitability',
            'Consultoría B2B · Implementación y Rentabilidad'
          )}
        </div>
        <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight">
          {localize(
            'Consultoria de Salão · Granel vs. Sachês Comerciais',
            'Hospitality Consulting · Loose-Leaf vs. Commercial Tea Bags',
            'Consultoría de Salón · Granel vs. Saquitos Comerciales'
          )}
        </h1>
        <p className="text-sm sm:text-base text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
          {localize(
            'Estruturamos sua operação de chás especiais com curadoria sob medida, ritual Vapt Vupt e provas matemáticas de que folhas inteiras reduzem o CMV proporcional, elevam o ticket médio e superam qualquer sachê comercial na margem líquida.',
            'We structure your specialty tea program with custom curation, Vapt Vupt brewing precision, and mathematical proof that whole-leaf tea cuts relative COGS %, lifts average check, and beats commercial tea bags on net profit.',
            'Estructuramos tu programa de tés especiales con curaduría a medida, ritual Vapt Vupt y prueba matemática de que las hojas enteras reducen el costo sobre venta, elevan el ticket promedio y superan al saquito comercial.'
          )}
        </p>
      </div>

      {/* Visual Conventional vs Talchá Cost & Profitability Comparator */}
      <ComparadorCustosConsultoria
        onOpenLeadModal={onOpenLeadModal}
        onNavigateToCarta={onNavigateToCarta}
      />

      {/* B2B Supplier Competitive Comparison Matrix */}
      <ComparativoFornecedoresB2B
        onOpenLeadModal={onOpenLeadModal}
        onNavigateToCarta={onNavigateToCarta}
      />

      {/* 3 Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="bg-white dark:bg-[#171411] p-6 rounded-3xl border border-[#E5DACB] dark:border-[#332B24] shadow-xs space-y-3"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${pillar.iconBg}`}>
                <Icon className="w-6 h-6" />
              </div>
              <h2 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                {pillar.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#635B4E] dark:text-[#C2B8AA] leading-relaxed">
                {pillar.desc}
              </p>
            </div>
          );
        })}
      </div>

      {/* 4-Step Implementation Roadmap */}
      <div className="bg-[#FAF5EE] dark:bg-[#1A1613] p-6 sm:p-8 rounded-3xl border border-[#E5DACB] dark:border-[#332B24]">
        <h2 className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] mb-6">
          {localize(
            'Como Funciona a Consultoria Talchá B2B',
            'How Talchá B2B Consulting Works',
            'Cómo Funciona la Consultoría Talchá B2B'
          )}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step) => (
            <div key={step.num} className="space-y-2">
              <div className="text-2xl font-serif-editorial font-bold text-[#8B2635] dark:text-[#F3D78E] tabular-nums">
                {step.num}
              </div>
              <strong className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF7F2] block">
                {step.title}
              </strong>
              <p className="text-xs text-[#635B4E] dark:text-[#C2B8AA] leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-6 border-t border-[#E5DACB] dark:border-[#2C241E] flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs text-[#635B4E] dark:text-[#C2B8AA]">
            {localize(
              'Quer agendar uma reunião comercial com nossa equipe de consultoria?',
              'Ready to schedule a B2B consulting session with our specialists?',
              '¿Quieres agendar una reunión comercial con nuestro equipo de consultoría?'
            )}
          </span>
          <button
            type="button"
            onClick={() => onOpenLeadModal?.('especialista', 'Consultoria B2B Talchá')}
            className="px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <span>
              {localize(
                'Agendar Consultoria B2B',
                'Schedule B2B Consulting',
                'Agendar Consultoría B2B'
              )}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Gemini FAQ: Mercado de Chás & Soluções Talchá */}
      <ConsultoriaFaqGemini onOpenLeadModal={onOpenLeadModal} />
    </div>
  );
}
