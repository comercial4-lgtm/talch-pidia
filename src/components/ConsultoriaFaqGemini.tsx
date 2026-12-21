/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';

export interface ConsultoriaFaqGeminiProps {
  onOpenLeadModal?: (interestType?: string, note?: string) => void;
  className?: string;
}

type FaqTopicCategory = 'all' | 'mercado' | 'solucoes' | 'operacao';

interface PresetQuestion {
  id: string;
  category: Exclude<FaqTopicCategory, 'all'>;
  question: { pt: string; en: string; es: string };
}

interface GeminiFaqAnswer {
  answer: string;
  keyTakeaway?: string;
  practicalTip?: string;
  relatedQuestions?: string[];
  model?: string;
  fetchedAt?: string;
}

const PRESET_QUESTIONS: PresetQuestion[] = [
  {
    id: 'faq-mercado-crescimento',
    category: 'mercado',
    question: {
      pt: 'Por que o mercado de chás especiais está crescendo tanto em restaurantes e hotéis?',
      en: 'Why is the specialty tea market growing so fast across restaurants and hotels?',
      es: '¿Por qué crece tanto el mercado de tés especiales en restaurantes y hoteles?',
    },
  },
  {
    id: 'faq-folha-inteira-vs-sache',
    category: 'mercado',
    question: {
      pt: 'Qual a diferença prática entre folhas inteiras Talchá e chás em sachê convencional?',
      en: 'What is the practical difference between Talchá whole-leaf teas and conventional tea bags?',
      es: '¿Cuál es la diferencia práctica entre hojas enteras Talchá y saquitos convencionales?',
    },
  },
  {
    id: 'faq-solucao-vapt-vupt',
    category: 'solucoes',
    question: {
      pt: 'Como funciona o ritual Vapt Vupt à mesa e a disponibilização em comodato?',
      en: 'How does the Vapt Vupt tableside ritual work and how is equipment loaned?',
      es: '¿Cómo funciona el ritual Vapt Vupt en mesa y el comodato de utensilios?',
    },
  },
  {
    id: 'faq-solucao-brigada',
    category: 'solucoes',
    question: {
      pt: 'Como a consultoria Talchá treina a brigada para aumentar o ticket médio no salão?',
      en: 'How does Talchá consulting train staff to increase average guest check?',
      es: '¿Cómo capacita la consultoría Talchá al equipo para elevar el ticket promedio?',
    },
  },
  {
    id: 'faq-operacao-roi-reinfusao',
    category: 'operacao',
    question: {
      pt: 'Como uma carta de chás Talchá atinge margem acima de 700% e permite re-infusão?',
      en: 'How does a Talchá tea menu achieve +700% margin and support re-steeping?',
      es: '¿Cómo logra una carta Talchá más del 700% de margen y permite re-infusión?',
    },
  },
  {
    id: 'faq-operacao-moq-logistica',
    category: 'operacao',
    question: {
      pt: 'Qual é o pedido mínimo (MOQ), validade das latas e prazo de reposição B2B?',
      en: 'What is the minimum order quantity (MOQ), tin shelf life, and B2B restock lead time?',
      es: '¿Cuál es el pedido mínimo (MOQ), vida útil de las latas y plazo de reposición?',
    },
  },
];

const CACHE_STORAGE_KEY = 'talcha_consultoria_faq_gemini_v1';

function readCachedAnswers(): Record<string, GeminiFaqAnswer> {
  try {
    if (typeof sessionStorage === 'undefined') return {};
    const raw = sessionStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCachedAnswers(cache: Record<string, GeminiFaqAnswer>) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // ignore quota errors
  }
}

export default function ConsultoriaFaqGemini({
  onOpenLeadModal,
  className = '',
}: ConsultoriaFaqGeminiProps) {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  const langCtx = bridge?.useLang?.() || {
    language: 'pt' as const,
    localize: (pt: string) => pt,
  };
  const language: 'pt' | 'en' | 'es' = langCtx.language || 'pt';
  const localize: (pt: string, en?: string, es?: string) => string =
    langCtx.localize || ((pt: string) => pt);

  const [activeCategory, setActiveCategory] = useState<FaqTopicCategory>('all');
  const [openId, setOpenId] = useState<string | null>(PRESET_QUESTIONS[0].id);
  const [answersByKey, setAnswersByKey] = useState<Record<string, GeminiFaqAnswer>>(
    () => readCachedAnswers()
  );
  const [loadingByKey, setLoadingByKey] = useState<Record<string, boolean>>({});
  const [errorByKey, setErrorByKey] = useState<Record<string, string>>({});

  // Custom question prompt state
  const [customInput, setCustomInput] = useState('');
  const [customResult, setCustomResult] = useState<{
    question: string;
    data?: GeminiFaqAnswer;
    loading: boolean;
    error?: string;
  } | null>(null);

  const filteredQuestions = useMemo(() => {
    if (activeCategory === 'all') return PRESET_QUESTIONS;
    return PRESET_QUESTIONS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const categoryLabels: Record<Exclude<FaqTopicCategory, 'all'>, string> = {
    mercado: localize('Mercado de Chás', 'Tea Market', 'Mercado de Tés'),
    solucoes: localize('Soluções Talchá', 'Talchá Solutions', 'Soluciones Talchá'),
    operacao: localize('Operação & ROI', 'Operations & ROI', 'Operación y ROI'),
  };

  const queryGeminiFaq = useCallback(
    async (
      cacheKey: string,
      questionText: string,
      category: string,
      forceRefresh = false
    ) => {
      if (!forceRefresh && answersByKey[cacheKey]) {
        return;
      }

      setLoadingByKey((prev) => ({ ...prev, [cacheKey]: true }));
      setErrorByKey((prev) => {
        const next = { ...prev };
        delete next[cacheKey];
        return next;
      });

      try {
        const res = await fetch('/api/gemini/consultoria-faq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: questionText,
            category,
            language,
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            payload?.error ||
              localize(
                'Não foi possível obter resposta da API do Gemini.',
                'Unable to get a response from the Gemini API.',
                'No se pudo obtener respuesta de la API de Gemini.'
              )
          );
        }

        const formatted: GeminiFaqAnswer = {
          answer: String(payload?.answer || '').trim(),
          keyTakeaway: String(payload?.keyTakeaway || '').trim(),
          practicalTip: String(payload?.practicalTip || '').trim(),
          relatedQuestions: Array.isArray(payload?.relatedQuestions)
            ? payload.relatedQuestions
            : [],
          model: payload?.model || 'gemini-4-hydrogen',
          fetchedAt: new Date().toISOString(),
        };

        setAnswersByKey((prev) => {
          const next = { ...prev, [cacheKey]: formatted };
          writeCachedAnswers(next);
          return next;
        });
      } catch (err: any) {
        const msg =
          err?.message ||
          localize(
            'Erro ao consultar a API do Gemini. Tente novamente.',
            'Error calling Gemini API. Please try again.',
            'Error al consultar la API de Gemini. Inténtalo de nuevo.'
          );
        setErrorByKey((prev) => ({ ...prev, [cacheKey]: msg }));
      } finally {
        setLoadingByKey((prev) => ({ ...prev, [cacheKey]: false }));
      }
    },
    [answersByKey, language, localize]
  );

  // Auto-load the first open FAQ item when mounted or language switches
  useEffect(() => {
    if (!openId) return;
    const found = PRESET_QUESTIONS.find((q) => q.id === openId);
    if (!found) return;
    const key = `${found.id}:${language}`;
    if (!answersByKey[key] && !loadingByKey[key] && !errorByKey[key]) {
      queryGeminiFaq(key, found.question[language] || found.question.pt, found.category);
    }
  }, [openId, language, answersByKey, loadingByKey, errorByKey, queryGeminiFaq]);

  const handleToggleItem = (item: PresetQuestion) => {
    if (openId === item.id) {
      setOpenId(null);
      return;
    }
    setOpenId(item.id);
    const key = `${item.id}:${language}`;
    if (!answersByKey[key] && !loadingByKey[key]) {
      queryGeminiFaq(key, item.question[language] || item.question.pt, item.category);
    }
  };

  const askCustomQuestion = async (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean) return;
    setCustomInput(clean);
    setCustomResult({
      question: clean,
      loading: true,
    });

    try {
      const res = await fetch('/api/gemini/consultoria-faq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          category: 'consultoria_custom',
          language,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          payload?.error ||
            localize(
              'Não foi possível consultar a API do Gemini no momento.',
              'Could not reach Gemini API right now.',
              'No fue posible consultar la API de Gemini.'
            )
        );
      }

      setCustomResult({
        question: clean,
        loading: false,
        data: {
          answer: String(payload?.answer || '').trim(),
          keyTakeaway: String(payload?.keyTakeaway || '').trim(),
          practicalTip: String(payload?.practicalTip || '').trim(),
          relatedQuestions: Array.isArray(payload?.relatedQuestions)
            ? payload.relatedQuestions
            : [],
          model: payload?.model || 'gemini-4-hydrogen',
        },
      });
    } catch (err: any) {
      setCustomResult({
        question: clean,
        loading: false,
        error:
          err?.message ||
          localize(
            'Erro ao consultar a API do Gemini.',
            'Error consulting Gemini API.',
            'Error al consultar la API de Gemini.'
          ),
      });
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askCustomQuestion(customInput);
  };

  const quickSuggestions = [
    localize(
      'Quais blends funcionam melhor no café da manhã de hotéis?',
      'Which blends work best for hotel breakfast service?',
      '¿Qué blends funcionan mejor en desayunos de hotel?'
    ),
    localize(
      'Qual o potencial de chás sem cafeína no jantar?',
      'What is the dinner potential for caffeine-free infusions?',
      '¿Cuál es el potencial de infusiones sin cafeína en la cena?'
    ),
    localize(
      'Como conservar folhas inteiras para manter o aroma por 24 meses?',
      'How do airtight tins preserve whole-leaf aroma for 24 months?',
      '¿Cómo conservar hojas enteras para mantener el aroma 24 meses?'
    ),
  ];

  return (
    <section
      aria-labelledby="consultoria-faq-gemini-heading"
      className={`rounded-3xl bg-white dark:bg-[#171411] border border-[#E5DACB] dark:border-[#332B24] shadow-xs overflow-hidden ${className}`}
    >
      {/* Header + Category Filter */}
      <div className="p-6 sm:p-8 border-b border-[#EFE7DA] dark:border-[#2C241E] bg-[#FAF7F2]/70 dark:bg-[#1D1915]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B]">
              <HelpCircle className="w-3.5 h-3.5 text-[#C68A36]" />
              <span>
                {localize(
                  'FAQ Interativo · Consultoria & Inteligência Gemini',
                  'Interactive FAQ · Talchá Consulting & Gemini',
                  'FAQ Interactivo · Consultoría y Gemini'
                )}
              </span>
            </div>
            <h2
              id="consultoria-faq-gemini-heading"
              className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight"
            >
              {localize(
                'Dúvidas sobre o Mercado de Chás & Soluções Talchá',
                'Questions on the Specialty Tea Market & Talchá Solutions',
                'Preguntas sobre el Mercado de Tés y Soluciones Talchá'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
              {localize(
                'Explore perguntas frequentes ou envie sua própria dúvida para receber respostas consultivas em tempo real via Gemini.',
                'Explore curated questions or ask your own question for real-time consulting answers powered by Gemini.',
                'Explora preguntas frecuentes o envía tu propia consulta para recibir respuestas en tiempo real vía Gemini.'
              )}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={localize('Categorias do FAQ', 'FAQ Categories', 'Categorías FAQ')}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] self-start lg:self-auto shrink-0"
          >
            {(
              [
                ['all', localize('Todas', 'All', 'Todas')],
                ['mercado', categoryLabels.mercado],
                ['solucoes', categoryLabels.solucoes],
                ['operacao', categoryLabels.operacao],
              ] as const
            ).map(([cat, label]) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveCategory(cat);
                    const first =
                      cat === 'all'
                        ? PRESET_QUESTIONS[0]
                        : PRESET_QUESTIONS.find((q) => q.category === cat);
                    if (first) setOpenId(first.id);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                    active
                      ? 'bg-[#8B2635] text-white'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Body: Custom Question Prompt + Curated Accordion */}
      <div className="p-6 sm:p-8 space-y-7">
        {/* Interactive Gemini Ask Box */}
        <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#1D1915] border border-[#E5DACB] dark:border-[#352C23] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E]">
              <Sparkles className="w-4 h-4 text-[#C68A36]" />
              <span>
                {localize(
                  'Pergunte ao Especialista Talchá (Gemini)',
                  'Ask the Talchá Specialist (Gemini)',
                  'Pregunta al Especialista Talchá (Gemini)'
                )}
              </span>
            </div>
          </div>

          <form onSubmit={handleCustomSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={localize(
                'Ex.: Como funciona o treinamento da brigada e o giro de estoque para cafeterias?',
                'e.g., How does staff training and tin inventory rotation work for cafés?',
                'Ej.: ¿Cómo funciona la capacitación del equipo y rotación de stock?'
              )}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#3A3128] text-sm text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8E867B] focus:outline-none focus:ring-2 focus:ring-[#8B2635]"
            />
            <button
              type="submit"
              disabled={!customInput.trim() || Boolean(customResult?.loading)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              {customResult?.loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{localize('Consultando...', 'Consulting...', 'Consultando...')}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{localize('Responder com Gemini', 'Ask Gemini', 'Responder con Gemini')}</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Suggestion Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A8A095]">
              {localize('Sugestões:', 'Suggestions:', 'Sugerencias:')}
            </span>
            {quickSuggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => askCustomQuestion(sug)}
                className="text-left text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#352C23] text-[#4F4840] dark:text-[#C2B8AA] hover:border-[#8B2635] hover:text-[#8B2635] dark:hover:text-[#F3D78E] transition-colors cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>

          {/* Custom Gemini Answer Box */}
          {customResult && (
            <div className="mt-3 rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                  {customResult.question}
                </div>
                {customResult.data && (
                  <button
                    type="button"
                    onClick={() => setCustomResult(null)}
                    className="text-[11px] font-semibold text-[#70675A] hover:text-[#8B2635] cursor-pointer shrink-0"
                  >
                    {localize('Fechar', 'Close', 'Cerrar')}
                  </button>
                )}
              </div>

              {customResult.loading && (
                <div className="space-y-2 animate-pulse" aria-busy="true">
                  <div className="h-3.5 w-11/12 rounded bg-[#EBE4D8] dark:bg-[#2C241E]" />
                  <div className="h-3.5 w-9/12 rounded bg-[#EBE4D8] dark:bg-[#2C241E]" />
                  <div className="h-3.5 w-4/6 rounded bg-[#EBE4D8] dark:bg-[#2C241E]" />
                </div>
              )}

              {customResult.error && (
                <div className="rounded-xl bg-[#8B2635]/8 dark:bg-[#8B2635]/20 border border-[#8B2635]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#8B2635] dark:text-[#F4A5B0]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1.5 flex-1">
                    <p className="leading-relaxed">{customResult.error}</p>
                    <button
                      type="button"
                      onClick={() => askCustomQuestion(customResult.question)}
                      className="text-xs font-bold underline cursor-pointer"
                    >
                      {localize('Tentar novamente', 'Try again', 'Reintentar')}
                    </button>
                  </div>
                </div>
              )}

              {customResult.data && (
                <div className="space-y-3">
                  <div className="text-sm text-[#3F3A34] dark:text-[#D5CEC3] leading-relaxed whitespace-pre-line">
                    {customResult.data.answer}
                  </div>
                  {customResult.data.keyTakeaway && (
                    <div className="rounded-xl bg-[#2E6B34]/8 dark:bg-[#2E6B34]/20 border border-[#2E6B34]/25 px-3.5 py-2.5 text-xs font-semibold text-[#173322] dark:text-[#9BE3A5]">
                      {customResult.data.keyTakeaway}
                    </div>
                  )}
                  {customResult.data.practicalTip && (
                    <div className="flex items-start gap-2 text-xs text-[#5C564D] dark:text-[#C2B8AA]">
                      <Lightbulb className="w-4 h-4 text-[#C68A36] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#1E1B18] dark:text-[#FAF7F2]">
                          {localize('Dica prática: ', 'Practical tip: ', 'Consejo práctico: ')}
                        </strong>
                        {customResult.data.practicalTip}
                      </span>
                    </div>
                  )}
                  {customResult.data.relatedQuestions &&
                    customResult.data.relatedQuestions.length > 0 && (
                      <div className="pt-2 border-t border-[#EFE7DA] dark:border-[#2C241E] flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-[#70675A] dark:text-[#A8A095]">
                          {localize('Aprofundar:', 'Explore further:', 'Profundizar:')}
                        </span>
                        {customResult.data.relatedQuestions.map((rq) => (
                          <button
                            key={rq}
                            type="button"
                            onClick={() => askCustomQuestion(rq)}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-[#1D1915] border border-[#E5DACB] dark:border-[#352C23] text-[#8B2635] dark:text-[#F3D78E] hover:border-[#8B2635] cursor-pointer"
                          >
                            {rq}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Curated Gemini-Answered FAQ Accordion */}
        <div className="rounded-2xl border border-[#DFD2BF] dark:border-[#332C24] divide-y divide-[#EDE5D8] dark:divide-[#2A231C] overflow-hidden">
          {filteredQuestions.map((item, idx) => {
            const isExpanded = openId === item.id;
            const cacheKey = `${item.id}:${language}`;
            const cached = answersByKey[cacheKey];
            const isLoading = Boolean(loadingByKey[cacheKey]);
            const errorMsg = errorByKey[cacheKey];
            const qText = item.question[language] || item.question.pt;
            const numeral = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;

            return (
              <div key={item.id} className="bg-white dark:bg-[#171411]">
                <h3 className="m-0">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => handleToggleItem(item)}
                    className={`w-full text-left px-5 sm:px-6 py-4.5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                      isExpanded
                        ? 'bg-[#FAF7F2]/80 dark:bg-[#1D1915]'
                        : 'hover:bg-[#FAF7F2]/50 dark:hover:bg-[#1B1714]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`text-xs font-bold tabular-nums pt-1 shrink-0 ${
                          isExpanded
                            ? 'text-[#8B2635] dark:text-[#F3D78E]'
                            : 'text-[#9A9083] dark:text-[#787066]'
                        }`}
                      >
                        {numeral}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#94621C] dark:text-[#C68A36]">
                          {categoryLabels[item.category]}
                        </span>
                        <span className="block text-[15px] sm:text-base font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-snug">
                          {qText}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-all duration-200 ${
                        isExpanded
                          ? 'bg-[#8B2635] border-[#8B2635] text-white rotate-180'
                          : 'bg-[#FAF7F2] dark:bg-[#231E19] border-[#E5DACB] dark:border-[#3A3229] text-[#5C564D] dark:text-[#C2B8AA]'
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>
                </h3>

                {isExpanded && (
                  <div className="px-5 sm:px-6 pb-5 pt-2 pl-[3rem] sm:pl-[3.5rem] bg-[#FAF7F2]/80 dark:bg-[#1D1915] space-y-3.5">
                    {isLoading && (
                      <div className="space-y-2 animate-pulse" aria-busy="true">
                        <div className="text-[11px] font-medium text-[#8B2635] dark:text-[#F3D78E] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {localize(
                              'Gerando resposta consultiva com Gemini...',
                              'Generating consulting answer with Gemini...',
                              'Generando respuesta con Gemini...'
                            )}
                          </span>
                        </div>
                        <div className="h-3.5 w-11/12 rounded bg-[#EBE4D8] dark:bg-[#2C241E]" />
                        <div className="h-3.5 w-10/12 rounded bg-[#EBE4D8] dark:bg-[#2C241E]" />
                        <div className="h-3.5 w-3/4 rounded bg-[#EBE4D8] dark:bg-[#2C241E]" />
                      </div>
                    )}

                    {!isLoading && errorMsg && (
                      <div className="rounded-xl bg-[#8B2635]/8 dark:bg-[#8B2635]/20 border border-[#8B2635]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#8B2635] dark:text-[#F4A5B0]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="space-y-1.5 flex-1">
                          <p className="leading-relaxed">{errorMsg}</p>
                          <button
                            type="button"
                            onClick={() => queryGeminiFaq(cacheKey, qText, item.category, true)}
                            className="inline-flex items-center gap-1.5 font-bold underline cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{localize('Tentar novamente', 'Try again', 'Reintentar')}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {!isLoading && cached && (
                      <div className="space-y-3">
                        <div className="text-sm text-[#3F3A34] dark:text-[#D5CEC3] leading-relaxed whitespace-pre-line">
                          {cached.answer}
                        </div>

                        {cached.keyTakeaway && (
                          <div className="rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] px-3.5 py-2.5 text-xs font-semibold text-[#173322] dark:text-[#9BE3A5]">
                            {cached.keyTakeaway}
                          </div>
                        )}

                        {cached.practicalTip && (
                          <div className="flex items-start gap-2 text-xs text-[#5C564D] dark:text-[#C2B8AA]">
                            <Lightbulb className="w-4 h-4 text-[#C68A36] shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-[#1E1B18] dark:text-[#FAF7F2]">
                                {localize('Aplicação B2B: ', 'B2B application: ', 'Aplicación B2B: ')}
                              </strong>
                              {cached.practicalTip}
                            </span>
                          </div>
                        )}

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {cached.relatedQuestions?.map((rq) => (
                              <button
                                key={rq}
                                type="button"
                                onClick={() => askCustomQuestion(rq)}
                                className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#352C23] text-[#8B2635] dark:text-[#F3D78E] hover:border-[#8B2635] cursor-pointer"
                              >
                                {rq}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => queryGeminiFaq(cacheKey, qText, item.category, true)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#70675A] dark:text-[#A8A095] hover:text-[#8B2635] cursor-pointer"
                            title={localize(
                              'Atualizar resposta via Gemini',
                              'Refresh answer with Gemini',
                              'Actualizar respuesta con Gemini'
                            )}
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom CTA Strip */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#EFE7DA] dark:border-[#2C241E]">
          <div className="text-xs text-[#5C564D] dark:text-[#C2B8AA]">
            {localize(
              'Quer validar um projeto específico ou solicitar kit de amostras olfativas para sua equipe?',
              'Want to validate a specific project or request a tasting sample kit for your team?',
              '¿Quieres validar un proyecto o solicitar un kit de muestras para tu equipo?'
            )}
          </div>
          {onOpenLeadModal && (
            <button
              type="button"
              onClick={() =>
                onOpenLeadModal(
                  'especialista',
                  customResult?.question
                    ? `Consultoria FAQ: ${customResult.question}`
                    : 'FAQ Consultoria Talchá'
                )
              }
              className="px-4 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#F3D78E]" />
              <span>
                {localize(
                  'Falar com Consultor B2B',
                  'Speak with B2B Consultant',
                  'Hablar con Consultor B2B'
                )}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
