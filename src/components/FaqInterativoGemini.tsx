/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Coffee,
  Flame,
  Leaf,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Thermometer,
} from 'lucide-react';

export interface CatalogTeaInput {
  id?: string;
  name: string;
  category?: string;
  type?: string;
  caffeine?: string;
  profileHeadline?: string;
  headline?: string;
  ingredients?: string[];
  temperature?: string[];
  occasions?: string[];
  foodPairings?: string[];
  pairings?: string;
  ritual?: string;
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
    servingNote?: string;
  };
  sommelierTastingNote?: string;
}

export interface FaqInterativoGeminiProps {
  catalogProducts?: CatalogTeaInput[];
  onOpenLeadModal?: (interestType?: string, recommendedTeaName?: string) => void;
  className?: string;
}

type TeaFaqCategory = 'all' | 'preparo' | 'cafeina' | 'harmonizacao' | 'linhas';

interface TeaPresetQuestion {
  id: string;
  category: Exclude<TeaFaqCategory, 'all'>;
  question: { pt: string; en: string; es: string };
}

interface RecommendedCatalogBlend {
  id: string;
  name: string;
  category: string;
  caffeine: string;
  prepGuide: string;
  pairingNote: string;
}

interface TeaFaqGeminiResponse {
  answer: string;
  highlightSummary?: string;
  recommendedBlends: RecommendedCatalogBlend[];
  followUpQuestions: string[];
  catalogCount?: number;
  model?: string;
}

const PRESET_TEA_FAQS: TeaPresetQuestion[] = [
  {
    id: 'tea-faq-preparo-temperaturas',
    category: 'preparo',
    question: {
      pt: 'Qual a temperatura e o tempo de infusão ideais para os chás pretos, verdes e infusões do catálogo?',
      en: 'What are the ideal water temperatures and steeping times for the black teas, greens, and infusions in the catalog?',
      es: '¿Cuál es la temperatura y el tiempo de infusión ideal para los tés negros, verdes e infusiones del catálogo?',
    },
  },
  {
    id: 'tea-faq-sem-cafeina',
    category: 'cafeina',
    question: {
      pt: 'Quais chás especiais do catálogo são 100% sem cafeína para servir à noite ou no pós-refeição?',
      en: 'Which specialty blends in the catalog are 100% caffeine-free for evening or post-dinner service?',
      es: '¿Qué tés especiales del catálogo son 100% sin cafeína para servir de noche o en sobremesa?',
    },
  },
  {
    id: 'tea-faq-harmonizacao-salao',
    category: 'harmonizacao',
    question: {
      pt: 'Como harmonizar os blends da Talchá com carnes, pescados, brunch e sobremesas?',
      en: 'How should I pair Talchá blends with meats, seafood, brunch dishes, and desserts?',
      es: '¿Cómo maridar los blends de Talchá con carnes, pescados, brunch y postres?',
    },
  },
  {
    id: 'tea-faq-gelado-drinks',
    category: 'harmonizacao',
    question: {
      pt: 'Quais chás funcionam melhor gelados, em suqueiras ou como base para drinks sem álcool?',
      en: 'Which blends perform best iced, in dispensers, or as a base for alcohol-free mocktails?',
      es: '¿Qué blends funcionan mejor helados, en dispensadores o en cócteles sin alcohol?',
    },
  },
  {
    id: 'tea-faq-linhas-core-longevidade-rtd',
    category: 'linhas',
    question: {
      pt: 'Qual a diferença entre os blends Core a granel, a Linha Longevidade e os chás gaseificados RTD?',
      en: 'What is the difference between the Core loose-leaf blends, the Longevity line, and sparkling RTD cans?',
      es: '¿Cuál es la diferencia entre los blends Core, la Línea Longevidad y los tés gasificados RTD?',
    },
  },
  {
    id: 'tea-faq-vapt-vupt-folha-inteira',
    category: 'preparo',
    question: {
      pt: 'Como usar o Preparador Vapt Vupt e o Display Olfativo para servir folhas inteiras sem amargor?',
      en: 'How do the Vapt Vupt gravity brewer and aroma display vials work for serving whole-leaf teas without bitterness?',
      es: '¿Cómo usar el preparador Vapt Vupt y el display olfativo para servir hojas enteras sin amargor?',
    },
  },
];

const CACHE_KEY = 'talcha_tea_catalog_faq_gemini_v1';

function loadSessionCache(): Record<string, TeaFaqGeminiResponse> {
  try {
    if (typeof sessionStorage === 'undefined') return {};
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSessionCache(next: Record<string, TeaFaqGeminiResponse>) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota limits
  }
}

export default function FaqInterativoGemini({
  catalogProducts,
  onOpenLeadModal,
  className = '',
}: FaqInterativoGeminiProps) {
  const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
  const langCtx = bridge?.useLang?.() || {
    language: 'pt' as const,
    localize: (pt: string) => pt,
  };
  const language: 'pt' | 'en' | 'es' = langCtx.language || 'pt';
  const localize: (pt: string, en?: string, es?: string) => string =
    langCtx.localize || ((pt: string) => pt);

  const [fetchedCatalog, setFetchedCatalog] = useState<CatalogTeaInput[]>([]);
  const [activeCategory, setActiveCategory] = useState<TeaFaqCategory>('all');
  const [openId, setOpenId] = useState<string | null>(PRESET_TEA_FAQS[0].id);
  const [answersByKey, setAnswersByKey] = useState<Record<string, TeaFaqGeminiResponse>>(
    () => loadSessionCache()
  );
  const [loadingByKey, setLoadingByKey] = useState<Record<string, boolean>>({});
  const [errorByKey, setErrorByKey] = useState<Record<string, string>>({});

  const [questionInput, setQuestionInput] = useState('');
  const [customResult, setCustomResult] = useState<{
    question: string;
    loading: boolean;
    data?: TeaFaqGeminiResponse;
    error?: string;
  } | null>(null);

  const customAnswerRef = useRef<HTMLDivElement | null>(null);

  // Hydrate catalog from /data/catalog.json if neither prop nor bridge provided items
  useEffect(() => {
    const bridgeProducts: CatalogTeaInput[] = Array.isArray(bridge?.catalog?.products)
      ? bridge.catalog.products
      : [];
    if ((catalogProducts && catalogProducts.length > 0) || bridgeProducts.length > 0) {
      return;
    }
    let cancelled = false;
    fetch('/data/catalog.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.products)) {
          setFetchedCatalog(data.products);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [catalogProducts, bridge]);

  const activeCatalog = useMemo(() => {
    const bridgeProducts: CatalogTeaInput[] = Array.isArray(bridge?.catalog?.products)
      ? bridge.catalog.products
      : [];
    const base =
      catalogProducts && catalogProducts.length > 0
        ? catalogProducts
        : bridgeProducts.length > 0
        ? bridgeProducts
        : fetchedCatalog;

    const localizeProduct = bridge?.catalog?.localizeProduct;
    if (typeof localizeProduct === 'function') {
      return base.map((item) => {
        try {
          return localizeProduct(item, language) || item;
        } catch {
          return item;
        }
      });
    }
    return base;
  }, [catalogProducts, fetchedCatalog, bridge, language]);

  const catalogSignature = useMemo(() => {
    return `${activeCatalog.length}:${activeCatalog
      .slice(0, 6)
      .map((i) => i.id || i.name)
      .join(',')}`;
  }, [activeCatalog]);

  const compactCatalogPayload = useMemo(() => {
    return activeCatalog.slice(0, 40).map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category || item.type,
      caffeine: item.caffeine,
      profileHeadline: item.profileHeadline || item.headline,
      ingredients: item.ingredients,
      temperature: item.temperature,
      occasions: item.occasions,
      foodPairings: item.foodPairings,
      pairings: item.pairings,
      ritual: item.ritual,
      brewGuide: item.brewGuide,
      sommelierTastingNote: item.sommelierTastingNote,
    }));
  }, [activeCatalog]);

  const filteredQuestions = useMemo(() => {
    if (activeCategory === 'all') return PRESET_TEA_FAQS;
    return PRESET_TEA_FAQS.filter((q) => q.category === activeCategory);
  }, [activeCategory]);

  const categoryMeta: Record<
    Exclude<TeaFaqCategory, 'all'>,
    { label: string; icon: React.ReactNode }
  > = {
    preparo: {
      label: localize('Preparo & Infusão', 'Brewing & Infusion', 'Preparación e Infusión'),
      icon: <Thermometer className="w-3.5 h-3.5" />,
    },
    cafeina: {
      label: localize('Cafeína & Perfis', 'Caffeine & Profiles', 'Cafeína y Perfiles'),
      icon: <Coffee className="w-3.5 h-3.5" />,
    },
    harmonizacao: {
      label: localize('Harmonização & Drinks', 'Pairing & Mocktails', 'Maridaje y Cócteles'),
      icon: <Flame className="w-3.5 h-3.5" />,
    },
    linhas: {
      label: localize('Linhas & Formatos', 'Lines & Formats', 'Líneas y Formatos'),
      icon: <Leaf className="w-3.5 h-3.5" />,
    },
  };

  const queryPresetFaq = useCallback(
    async (
      cacheKey: string,
      questionText: string,
      category: string,
      forceRefresh = false
    ) => {
      if (!forceRefresh && answersByKey[cacheKey]) return;

      setLoadingByKey((prev) => ({ ...prev, [cacheKey]: true }));
      setErrorByKey((prev) => {
        const next = { ...prev };
        delete next[cacheKey];
        return next;
      });

      try {
        const res = await fetch('/api/gemini/tea-faq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: questionText,
            category,
            language,
            catalogItems: compactCatalogPayload,
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            payload?.error ||
              localize(
                'Não foi possível consultar a API do Gemini no momento.',
                'Unable to reach the Gemini API right now.',
                'No fue posible consultar la API de Gemini.'
              )
          );
        }

        const formatted: TeaFaqGeminiResponse = {
          answer: String(payload?.answer || '').trim(),
          highlightSummary: String(payload?.highlightSummary || '').trim(),
          recommendedBlends: Array.isArray(payload?.recommendedBlends)
            ? payload.recommendedBlends
            : [],
          followUpQuestions: Array.isArray(payload?.followUpQuestions)
            ? payload.followUpQuestions
            : [],
          catalogCount: Number(payload?.catalogCount || activeCatalog.length || 0),
          model: payload?.model || 'gemini-4-hydrogen',
        };

        setAnswersByKey((prev) => {
          const next = { ...prev, [cacheKey]: formatted };
          saveSessionCache(next);
          return next;
        });
      } catch (err: any) {
        setErrorByKey((prev) => ({
          ...prev,
          [cacheKey]:
            err?.message ||
            localize(
              'Erro ao consultar o catálogo via Gemini.',
              'Error querying catalog via Gemini.',
              'Error al consultar el catálogo vía Gemini.'
            ),
        }));
      } finally {
        setLoadingByKey((prev) => ({ ...prev, [cacheKey]: false }));
      }
    },
    [answersByKey, compactCatalogPayload, activeCatalog.length, language, localize]
  );

  // Auto-load currently expanded accordion item once catalog is ready
  useEffect(() => {
    if (!openId) return;
    const item = PRESET_TEA_FAQS.find((q) => q.id === openId);
    if (!item) return;
    const key = `${item.id}:${language}:${catalogSignature}`;
    if (!answersByKey[key] && !loadingByKey[key] && !errorByKey[key]) {
      queryPresetFaq(key, item.question[language] || item.question.pt, item.category);
    }
  }, [openId, language, catalogSignature, answersByKey, loadingByKey, errorByKey, queryPresetFaq]);

  const handleToggleItem = (item: TeaPresetQuestion) => {
    if (openId === item.id) {
      setOpenId(null);
      return;
    }
    setOpenId(item.id);
    const key = `${item.id}:${language}:${catalogSignature}`;
    if (!answersByKey[key] && !loadingByKey[key]) {
      queryPresetFaq(key, item.question[language] || item.question.pt, item.category);
    }
  };

  const askCustomQuestion = async (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean) return;
    setQuestionInput(clean);
    setCustomResult({ question: clean, loading: true });

    try {
      const res = await fetch('/api/gemini/tea-faq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          category: activeCategory,
          language,
          catalogItems: compactCatalogPayload,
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

      setCustomResult({
        question: clean,
        loading: false,
        data: {
          answer: String(payload?.answer || '').trim(),
          highlightSummary: String(payload?.highlightSummary || '').trim(),
          recommendedBlends: Array.isArray(payload?.recommendedBlends)
            ? payload.recommendedBlends
            : [],
          followUpQuestions: Array.isArray(payload?.followUpQuestions)
            ? payload.followUpQuestions
            : [],
          catalogCount: Number(payload?.catalogCount || activeCatalog.length || 0),
          model: payload?.model || 'gemini-4-hydrogen',
        },
      });
      setTimeout(() => {
        customAnswerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err: any) {
      setCustomResult({
        question: clean,
        loading: false,
        error:
          err?.message ||
          localize(
            'Falha ao consultar a API do Gemini.',
            'Failed to call Gemini API.',
            'Error al consultar la API de Gemini.'
          ),
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askCustomQuestion(questionInput);
  };

  const quickCatalogPrompts = [
    localize(
      'Quais blends levam hibisco, gengibre ou cúrcuma no catálogo?',
      'Which catalog blends include hibiscus, ginger, or turmeric?',
      '¿Qué blends del catálogo llevan hibisco, jengibre o cúrcuma?'
    ),
    localize(
      'Qual chá verde tem menor adstringência para quem está começando?',
      'Which green tea has the smoothest finish for newcomers?',
      '¿Qué té verde tiene menor astringencia para principiantes?'
    ),
    localize(
      'Qual opção do catálogo harmoniza melhor com chocolates e tortas?',
      'Which catalog option pairs best with chocolate and warm pies?',
      '¿Qué opción del catálogo marida mejor con chocolate y tartas?'
    ),
  ];

  const renderBlendCards = (blends: RecommendedCatalogBlend[]) => {
    if (!blends || blends.length === 0) return null;
    return (
      <div className="space-y-2 pt-1">
        <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#70675A] dark:text-[#A8A095]">
          {localize(
            'Blends do catálogo citados na resposta',
            'Catalog blends referenced',
            'Blends del catálogo citados'
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {blends.map((blend) => (
            <div
              key={`${blend.id}-${blend.name}`}
              className="rounded-xl bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#332C24] p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                  {blend.name}
                </div>
                <div className="text-[11px] font-medium text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                  {[blend.category, blend.caffeine, blend.prepGuide].filter(Boolean).join(' · ')}
                </div>
                {blend.pairingNote && (
                  <p className="text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
                    {blend.pairingNote}
                  </p>
                )}
              </div>
              {onOpenLeadModal && (
                <button
                  type="button"
                  onClick={() => onOpenLeadModal('amostras', blend.name)}
                  className="text-left text-[11px] font-bold text-[#2E6B34] dark:text-[#6FD47B] hover:underline cursor-pointer w-fit"
                >
                  {localize('Solicitar amostra →', 'Request sample →', 'Solicitar muestra →')}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const catalogCountDisplay = activeCatalog.length > 0 ? activeCatalog.length : 16;

  return (
    <section
      id="talcha-faq-catalogo-scope"
      aria-labelledby="faq-interativo-catalogo-heading"
      data-print-hide="true"
      className={`no-print border-t border-[#E5DACB] dark:border-[#2C241E] bg-[#FAF7F2] dark:bg-[#111A15] py-12 sm:py-16 transition-colors duration-200 ${className}`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Category Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-[#C68A36]" />
              <span>
                {localize(
                  `FAQ Interativo Gemini · Catálogo Atual (${catalogCountDisplay} blends)`,
                  `Interactive Gemini FAQ · Live Catalog (${catalogCountDisplay} blends)`,
                  `FAQ Interactivo Gemini · Catálogo Actual (${catalogCountDisplay} blends)`
                )}
              </span>
            </div>
            <h2
              id="faq-interativo-catalogo-heading"
              className="font-serif-editorial text-2xl sm:text-4xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] tracking-tight leading-tight text-balance"
            >
              {localize(
                'Perguntas sobre os Chás Especiais da Talchá',
                'Questions About Talchá Specialty Teas',
                'Preguntas sobre los Tés Especiales Talchá'
              )}
            </h2>
            <p className="text-sm sm:text-[15px] text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
              {localize(
                'Consulte ingredientes, temperaturas de infusão, níveis de cafeína e harmonizações com respostas em tempo real geradas pela API do Gemini a partir do acervo ativo.',
                'Explore ingredients, steeping temperatures, caffeine profiles, and culinary pairings answered in real time by the Gemini API from the active catalog.',
                'Consulta ingredientes, temperaturas de infusión, niveles de cafeína y maridajes con respuestas en tiempo real vía API de Gemini.'
              )}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={localize(
              'Filtrar dúvidas do catálogo por tema',
              'Filter catalog FAQ by topic',
              'Filtrar FAQ del catálogo'
            )}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#181512] border border-[#E5DACB] dark:border-[#332C24] self-start lg:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              onClick={() => setActiveCategory('all')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                activeCategory === 'all'
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
              }`}
            >
              {localize('Todos', 'All', 'Todos')}
            </button>
            {(['preparo', 'cafeina', 'harmonizacao', 'linhas'] as const).map((cat) => {
              const selected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveCategory(cat);
                    const first = PRESET_TEA_FAQS.find((q) => q.category === cat);
                    if (first) setOpenId(first.id);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                    selected
                      ? 'bg-[#8B2635] text-white'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-[#FAF7F2]'
                  }`}
                >
                  {categoryMeta[cat].icon}
                  <span>{categoryMeta[cat].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Question Bar */}
        <div className="rounded-2xl bg-white dark:bg-[#181512] border border-[#DFD2BF] dark:border-[#332C24] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#8B2635] dark:text-[#F3D78E]">
              <BookOpen className="w-4 h-4 text-[#C68A36]" />
              <span>
                {localize(
                  'Pergunte sobre qualquer blend do catálogo',
                  'Ask about any blend in the catalog',
                  'Pregunta sobre cualquier blend del catálogo'
                )}
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#70675A] dark:text-[#A8A095]">
              {localize(
                'Respostas diretas baseadas em folhas, infusões e RTDs ativos',
                'Answers grounded in active loose-leaf teas, infusions, and RTDs',
                'Respuestas basadas en tés, infusiones y RTDs activos'
              )}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="faq-interativo-tea-input"
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder={localize(
                'Ex.: Qual blend combina com salmão defumado ou qual a temperatura do Earl Grey?',
                'E.g., Which blend pairs with smoked salmon or what temp does Earl Grey brew at?',
                'Ej.: ¿Qué blend marida con salmón ahumado o a qué temperatura se prepara Earl Grey?'
              )}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#111A15] border border-[#DFD2BF] dark:border-[#3A3128] text-sm text-[#1E1B18] dark:text-[#FAF7F2] placeholder:text-[#8E867B] focus:outline-none focus:ring-2 focus:ring-[#8B2635]"
            />
            <button
              id="faq-interativo-tea-submit"
              type="submit"
              disabled={!questionInput.trim() || Boolean(customResult?.loading)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] disabled:opacity-55 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {customResult?.loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{localize('Consultando...', 'Consulting...', 'Consultando...')}</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>
                    {localize('Responder com Gemini', 'Ask Gemini', 'Responder con Gemini')}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Quick Catalog Prompts */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-[#70675A] dark:text-[#A8A095]">
              {localize('Perguntas rápidas:', 'Quick prompts:', 'Consultas rápidas:')}
            </span>
            {quickCatalogPrompts.map((promptText) => (
              <button
                key={promptText}
                type="button"
                onClick={() => askCustomQuestion(promptText)}
                className="text-left text-xs font-medium px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#201B16] border border-[#E5DACB] dark:border-[#352C23] text-[#423D37] dark:text-[#D5CEC3] hover:border-[#8B2635] hover:text-[#8B2635] dark:hover:text-[#F3D78E] transition-colors cursor-pointer"
              >
                {promptText}
              </button>
            ))}
          </div>

          {/* Live Answer Panel */}
          {customResult && (
            <div
              ref={customAnswerRef}
              aria-live="polite"
              className="rounded-xl bg-[#FAF7F2] dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#352C23] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                  {customResult.question}
                </div>
                {!customResult.loading && (
                  <button
                    type="button"
                    onClick={() => setCustomResult(null)}
                    className="text-xs font-semibold text-[#70675A] dark:text-[#A8A095] hover:text-[#8B2635] cursor-pointer shrink-0"
                  >
                    {localize('Fechar', 'Close', 'Cerrar')}
                  </button>
                )}
              </div>

              {customResult.loading && (
                <div className="space-y-2.5 animate-pulse" aria-busy="true">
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
                <div className="space-y-4">
                  <div className="text-sm text-[#3F3A34] dark:text-[#D5CEC3] leading-relaxed whitespace-pre-line">
                    {customResult.data.answer}
                  </div>

                  {customResult.data.highlightSummary && (
                    <div className="rounded-xl bg-white dark:bg-[#1B1713] border border-[#E5DACB] dark:border-[#332C24] px-3.5 py-2.5 text-xs font-semibold text-[#173322] dark:text-[#9BE3A5]">
                      {customResult.data.highlightSummary}
                    </div>
                  )}

                  {renderBlendCards(customResult.data.recommendedBlends)}

                  {customResult.data.followUpQuestions.length > 0 && (
                    <div className="pt-3 border-t border-[#E5DACB] dark:border-[#2C241E] flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#70675A] dark:text-[#A8A095]">
                        {localize('Continuar explorando:', 'Explore next:', 'Seguir explorando:')}
                      </span>
                      {customResult.data.followUpQuestions.map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          onClick={() => askCustomQuestion(fq)}
                          className="text-left text-xs font-medium px-3 py-1 rounded-lg bg-white dark:bg-[#181512] border border-[#DFD2BF] dark:border-[#352C23] text-[#8B2635] dark:text-[#F3D78E] hover:border-[#8B2635] transition-colors cursor-pointer"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Curated Specialty Tea Accordion (Grounded in Current Catalog via Gemini) */}
        <div className="bg-white dark:bg-[#181512] rounded-2xl border border-[#DFD2BF] dark:border-[#332C24] divide-y divide-[#EDE5D8] dark:divide-[#2A231C] overflow-hidden">
          {filteredQuestions.map((item, idx) => {
            const isExpanded = openId === item.id;
            const cacheKey = `${item.id}:${language}:${catalogSignature}`;
            const cached = answersByKey[cacheKey];
            const isLoading = Boolean(loadingByKey[cacheKey]);
            const errorMsg = errorByKey[cacheKey];
            const qText = item.question[language] || item.question.pt;
            const numeral = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
            const buttonId = `${item.id}-btn`;
            const panelId = `${item.id}-panel`;
            const meta = categoryMeta[item.category];

            return (
              <div key={item.id}>
                <h3 className="m-0">
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    onClick={() => handleToggleItem(item)}
                    className={`w-full text-left px-5 sm:px-7 py-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                      isExpanded
                        ? 'bg-[#FAF7F2]/80 dark:bg-[#201B16]'
                        : 'hover:bg-[#FAF7F2]/50 dark:hover:bg-[#1D1914]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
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
                        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#94621C] dark:text-[#C68A36]">
                          {meta.icon}
                          <span>{meta.label}</span>
                        </div>
                        <div className="text-[15px] sm:text-[17px] font-semibold text-[#1E1B18] dark:text-[#FAF7F2] leading-snug">
                          {qText}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 mt-1 transition-all duration-200 ${
                        isExpanded
                          ? 'bg-[#8B2635] border-[#8B2635] text-white rotate-180'
                          : 'bg-[#FAF7F2] dark:bg-[#231E19] border-[#E5DACB] dark:border-[#3A3229] text-[#5C564D] dark:text-[#C2B8AA]'
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  hidden={!isExpanded}
                  className={isExpanded ? 'block' : 'hidden'}
                >
                  <div className="px-5 sm:px-7 pb-6 pt-2 pl-[3.15rem] sm:pl-[3.65rem] bg-[#FAF7F2]/80 dark:bg-[#201B16] space-y-4">
                    {isLoading && (
                      <div className="space-y-2.5 animate-pulse" aria-busy="true">
                        <div className="text-xs font-medium text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {localize(
                              'Consultando blends e fichas técnicas do catálogo via Gemini...',
                              'Querying catalog blends and brew guides via Gemini...',
                              'Consultando blends y fichas técnicas vía Gemini...'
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
                            onClick={() => queryPresetFaq(cacheKey, qText, item.category, true)}
                            className="inline-flex items-center gap-1.5 font-bold underline cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{localize('Tentar novamente', 'Try again', 'Reintentar')}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {!isLoading && cached && (
                      <div className="space-y-4">
                        <div className="text-sm text-[#3F3A34] dark:text-[#D5CEC3] leading-relaxed whitespace-pre-line">
                          {cached.answer}
                        </div>

                        {cached.highlightSummary && (
                          <div className="rounded-xl bg-white dark:bg-[#14110E] border border-[#DFD2BF] dark:border-[#332C24] px-3.5 py-2.5 text-xs font-semibold text-[#173322] dark:text-[#9BE3A5]">
                            {cached.highlightSummary}
                          </div>
                        )}

                        {renderBlendCards(cached.recommendedBlends)}

                        <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {cached.followUpQuestions.map((fq) => (
                              <button
                                key={fq}
                                type="button"
                                onClick={() => askCustomQuestion(fq)}
                                className="text-left text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-[#14110E] border border-[#E5DACB] dark:border-[#352C23] text-[#8B2635] dark:text-[#F3D78E] hover:border-[#8B2635] cursor-pointer"
                              >
                                {fq}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => queryPresetFaq(cacheKey, qText, item.category, true)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#70675A] dark:text-[#A8A095] hover:text-[#8B2635] cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Sommelier CTA */}
        {onOpenLeadModal && (
          <div className="rounded-2xl bg-white dark:bg-[#181512] border border-[#DFD2BF] dark:border-[#332C24] px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm sm:text-base font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                {localize(
                  'Quer degustar os blends recomendados com a sua equipe?',
                  'Want to taste the recommended blends with your hospitality team?',
                  '¿Quieres degustar los blends recomendados con tu equipo?'
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#5C564D] dark:text-[#C2B8AA]">
                {localize(
                  'Solicite um kit de amostras olfativas sob medida para testar preparo, aroma e harmonização no salão.',
                  'Request a custom olfactory tasting kit to validate brewing, aroma, and food pairings on-site.',
                  'Solicita un kit de muestras olfativas a medida para probar aromas y maridajes en tu salón.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenLeadModal(
                  'amostras',
                  customResult?.question
                    ? `FAQ Catálogo: ${customResult.question}`
                    : 'Kit de Amostras · Catálogo Talchá'
                )
              }
              className="px-5 py-3 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#F3D78E]" />
              <span>
                {localize('Solicitar Kit de Amostras', 'Request Tasting Kit', 'Solicitar Kit de Muestras')}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
