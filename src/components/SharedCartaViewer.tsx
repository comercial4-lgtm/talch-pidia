/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  buildShareUrl,
  copyShareUrlToClipboard,
  fetchSharedCarta,
  publishSharedCarta,
  type SharedCartaSnapshot,
} from '../utils/sharedCartaService';

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_SHARED_CARTA__ = {
    publishSharedCarta,
    fetchSharedCarta,
    buildShareUrl,
    copyShareUrlToClipboard,
  };
}

export interface SharedViewerBlendProduct {
  id: string;
  name: string;
  category?: string;
  caffeine?: string;
  keyIngredient?: string;
  profileHeadline?: string;
  ingredients?: string[];
  foodPairings?: string[];
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
    servingNote?: string;
  };
  imageUrl?: string;
}

export interface SharedCartaViewerProps {
  shareId: string;
  catalogProducts?: SharedViewerBlendProduct[];
  onClose: () => void;
}

const FALLBACK_CATALOG: SharedViewerBlendProduct[] = [
  {
    id: 'earl-grey',
    name: 'Earl Grey Especial',
    category: 'Chá Preto do Ceilão',
    caffeine: 'Com cafeína',
    keyIngredient: 'Bergamota prensada a frio',
    profileHeadline: 'Encorpado e cítrico, com óleo natural de bergamota da Calábria',
    ingredients: ['Folhas selecionadas de chá preto', 'Óleo essencial natural de bergamota', 'Pétalas de centáurea'],
    foodPairings: ['Carnes grelhadas', 'Risotos densos', 'Sobremesas de cacau 70%'],
    brewGuide: { tempC: '95°C', infusionTime: '3-4 min', servingNote: 'Infusor Vapt Vupt' },
  },
  {
    id: 'cherry-rose',
    name: 'Cherry Rose',
    category: 'Chá Verde Japonês',
    caffeine: 'Cafeína moderada',
    keyIngredient: 'Flor de Cerejeira & Rosas',
    profileHeadline: 'Frescor vegetal de alta altitude com pétalas de rosas silvestres',
    ingredients: ['Chá verde Bancha', 'Flor de cerejeira Sakura', 'Botões de rosa'],
    foodPairings: ['Sushi', 'Salmão grelhado', 'Ceviches e frutas frescas'],
    brewGuide: { tempC: '75°C', infusionTime: '2-3 min', servingNote: 'Copo de vidro duplo' },
  },
  {
    id: 'doce-amendoa',
    name: 'Doce Amêndoa',
    category: 'Infusão sem Cafeína',
    caffeine: 'Sem cafeína',
    keyIngredient: 'Amêndoas Caramelizadas & Canela',
    profileHeadline: 'Maçã assada, amêndoas laminadas, canela e beterraba natural',
    ingredients: ['Maçã', 'Amêndoas doces', 'Canela em casca', 'Beterraba'],
    foodPairings: ['Tortas quentes de maçã', 'Fondues', 'Pudim e waffles'],
    brewGuide: { tempC: '100°C', infusionTime: '5-8 min', servingNote: 'Xícara transparente' },
  },
  {
    id: 'gengibre-fresh',
    name: 'Gengibre Fresh',
    category: 'Infusão Herbal Digestiva',
    caffeine: 'Sem cafeína',
    keyIngredient: 'Gengibre & Capim-Limão',
    profileHeadline: 'Gengibre aromático, capim-limão, hortelã fresca e pimenta-rosa',
    ingredients: ['Gengibre', 'Capim-limão', 'Hortelã', 'Pimenta-rosa'],
    foodPairings: ['Pós-refeição', 'Culinária asiática', 'Mocktails sem álcool'],
    brewGuide: { tempC: '100°C', infusionTime: '5-6 min', servingNote: 'Quente ou com gelo' },
  },
];

function resolveDica(
  dicas: Record<string, string> | undefined,
  blendId: string,
  blendName: string
): string {
  if (!dicas || typeof dicas !== 'object') return '';
  if (blendId && typeof dicas[blendId] === 'string' && dicas[blendId].trim()) {
    return dicas[blendId].trim();
  }
  if (blendName && typeof dicas[blendName] === 'string' && dicas[blendName].trim()) {
    return dicas[blendName].trim();
  }
  const idLower = blendId.trim().toLowerCase();
  const nameLower = blendName.trim().toLowerCase();
  for (const [k, v] of Object.entries(dicas)) {
    if (!v || typeof v !== 'string' || !v.trim()) continue;
    const kl = k.trim().toLowerCase();
    if ((idLower && kl === idLower) || (nameLower && kl === nameLower)) {
      return v.trim();
    }
  }
  return '';
}

function formatDatePtBr(iso?: string): string {
  if (!iso) return 'Recente';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Recente';
  return dt.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function SharedCartaViewer({
  shareId,
  catalogProducts,
  onClose,
}: SharedCartaViewerProps) {
  const [loading, setLoading] = useState(true);
  const [carta, setCarta] = useState<SharedCartaSnapshot | null>(null);
  const [copied, setCopied] = useState(false);

  const activeCatalog = useMemo<SharedViewerBlendProduct[]>(() => {
    const bridgeProducts = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__?.catalog?.products;
    if (Array.isArray(catalogProducts) && catalogProducts.length > 0) return catalogProducts;
    if (Array.isArray(bridgeProducts) && bridgeProducts.length > 0) return bridgeProducts;
    return FALLBACK_CATALOG;
  }, [catalogProducts]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSharedCarta(shareId)
      .then((res) => {
        if (!active) return;
        setCarta(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareId]);

  const resolvedBlends = useMemo(() => {
    if (!carta) return [];
    const tokens = Array.isArray(carta.blends) ? carta.blends : [];
    return tokens.map((token, idx) => {
      const q = String(token || '').trim().toLowerCase();
      const matched =
        activeCatalog.find((p) => {
          if (!p) return false;
          if (String(p.id || '').toLowerCase() === q) return true;
          if (String(p.name || '').toLowerCase() === q) return true;
          return String(p.name || '').toLowerCase().includes(q) && q.length >= 3;
        }) || null;

      const displayId = matched?.id || token;
      const displayName = matched?.name || token;
      const customDica = resolveDica(carta.dicasHarmonizacao, displayId, displayName);
      return {
        index: idx + 1,
        token,
        product: matched,
        name: displayName,
        category: matched?.category || 'Blend Especial Talchá',
        caffeine: matched?.caffeine || '',
        headline:
          matched?.profileHeadline ||
          'Folhas nobres de origem única selecionadas para serviço de salão.',
        ingredients: matched?.ingredients || [],
        pairings: matched?.foodPairings || [],
        brewGuide: matched?.brewGuide || { tempC: '90°C', infusionTime: '3-4 min' },
        customDica,
      };
    });
  }, [carta, activeCatalog]);

  const shareUrl = useMemo(() => buildShareUrl(shareId), [shareId]);

  const handleCopy = async () => {
    const ok = await copyShareUrlToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div
      id="talcha-shared-carta-scope"
      className="min-h-screen bg-[#FAF7F2] dark:bg-[#12100E] text-[#1E1B18] dark:text-[#FAF7F2] font-sans antialiased"
    >
      {/* Top Action Bar (hidden when printing) */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 dark:bg-[#12100E]/95 backdrop-blur-md border-b border-[#E5DACB] dark:border-[#2E2620] print:hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/logo_talcha_preto.png"
              alt="Talchá"
              className="h-7 w-auto object-contain dark:brightness-0 dark:invert shrink-0"
            />
            <span className="hidden sm:inline-block h-5 w-px bg-[#C68A36]" aria-hidden="true" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8B2635] dark:text-[#F3D78E] block truncate">
                Visualização Compartilhada da Carta
              </span>
              <span className="text-xs text-[#6E6659] dark:text-[#A89E90] truncate block">
                Somente leitura · Equipe &amp; Salão
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="shared-carta-copy-btn"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg border border-[#C68A36] bg-white dark:bg-[#1D1916] hover:bg-[#FAF5EE] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 shrink-0">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
              </svg>
              <span>{copied ? 'Link Copiado!' : 'Copiar Link'}</span>
            </button>

            <button
              type="button"
              onClick={() => typeof window !== 'undefined' && window.print()}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1D1916] hover:bg-[#F5EFE4] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 shrink-0">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect width="12" height="8" x="6" y="14" />
              </svg>
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              id="shared-carta-close-btn"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
            >
              Abrir Talchápidia
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {loading ? (
          <div className="bg-white dark:bg-[#191613] rounded-2xl border border-[#E5DACB] dark:border-[#322921] p-8 space-y-6 animate-pulse">
            <div className="h-4 w-40 bg-[#EFE9DF] dark:bg-[#2A231D] rounded" />
            <div className="h-9 w-2/3 bg-[#EFE9DF] dark:bg-[#2A231D] rounded" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
              <div className="h-36 bg-[#FAF7F2] dark:bg-[#221C17] rounded-xl" />
              <div className="h-36 bg-[#FAF7F2] dark:bg-[#221C17] rounded-xl" />
            </div>
          </div>
        ) : !carta ? (
          <div className="bg-white dark:bg-[#191613] rounded-2xl border border-[#DFD2BF] dark:border-[#352C23] p-8 sm:p-12 text-center space-y-4 shadow-xs">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#8B2635]/10 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4" />
                <path d="M12 16h.01" />
              </svg>
            </div>
            <h1 className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
              Carta compartilhada não encontrada
            </h1>
            <p className="text-sm text-[#6E6659] dark:text-[#A89E90] max-w-md mx-auto leading-relaxed">
              O link informado pode estar incompleto ou ainda não ter sido publicado na nuvem. Solicite um novo link de compartilhamento ou explore o catálogo completo Talchá.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Voltar à Plataforma B2B
              </button>
            </div>
          </div>
        ) : (
          <article className="space-y-8">
            {/* Editorial Carta Header Card */}
            <section className="bg-white dark:bg-[#191613] rounded-2xl border border-[#DFD2BF] dark:border-[#352C23] border-t-4 border-t-[#8B2635] p-6 sm:p-8 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-[#FAF5EB] dark:bg-[#251E16] border border-[#C68A36]/50 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E]">
                    Carta Oficial de Salão
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-[#FAF7F2] dark:bg-[#221D18] border border-[#E5DACB] dark:border-[#352C23] text-[11px] font-semibold text-[#5C564D] dark:text-[#C7BFB2]">
                    {carta.segmento}
                  </span>
                </div>

                <span className="text-xs text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                  Atualizada em {formatDatePtBr(carta.updatedAt || carta.createdAt)} ·{' '}
                  <strong className="text-[#1E1B18] dark:text-[#FAF7F2]">
                    {resolvedBlends.length} blends
                  </strong>
                </span>
              </div>

              <div className="space-y-1.5">
                {carta.estabelecimento && (
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#C68A36]">
                    {carta.estabelecimento}
                  </p>
                )}
                <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] leading-tight">
                  {carta.nome}
                </h1>
              </div>

              {(carta.formatoServico || carta.operatingHours || carta.audienceProfile) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#EDE3D5] dark:border-[#2E2620] text-xs">
                  {carta.formatoServico && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block mb-0.5">
                        Ritual de Serviço à Mesa
                      </span>
                      <span className="font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                        {carta.formatoServico}
                      </span>
                    </div>
                  )}
                  {carta.operatingHours && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block mb-0.5">
                        Turnos de Serviço
                      </span>
                      <span className="font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                        {carta.operatingHours}
                      </span>
                    </div>
                  )}
                  {carta.audienceProfile && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] block mb-0.5">
                        Perfil da Experiência
                      </span>
                      <span className="font-medium text-[#1E1B18] dark:text-[#FAF7F2]">
                        {carta.audienceProfile}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {carta.menuHighlights && (
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#221D18] border border-[#E5DACB] dark:border-[#322921]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block mb-1">
                    Notas de Curadoria &amp; Harmonização Geral
                  </span>
                  <p className="text-xs sm:text-sm text-[#453F36] dark:text-[#D4CCC0] leading-relaxed">
                    {carta.menuHighlights}
                  </p>
                </div>
              )}
            </section>

            {/* Blends & Custom Harmonization Tips */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                  Blends Selecionados &amp; Guia de Serviço
                </h2>
                <span className="text-xs font-semibold text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                  {resolvedBlends.length} {resolvedBlends.length === 1 ? 'blend' : 'blends'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {resolvedBlends.map((item) => (
                  <div
                    key={`${item.index}-${item.name}`}
                    className="bg-white dark:bg-[#191613] rounded-2xl border border-[#E5DACB] dark:border-[#322921] p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-start justify-between gap-5"
                  >
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="w-7 h-7 rounded-md bg-[#8B2635] text-white text-xs font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
                          {String(item.index).padStart(2, '0')}
                        </span>
                        <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF7F2]">
                          {item.name}
                        </h3>
                        <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#251E18] border border-[#E5DACB] dark:border-[#3A3027] text-[#8B2635] dark:text-[#F3D78E]">
                          {item.category}
                        </span>
                        {item.caffeine && (
                          <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                            · {item.caffeine}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[#3E372F] dark:text-[#DCD4C8] leading-relaxed">
                        {item.headline}
                      </p>

                      {item.ingredients.length > 0 && (
                        <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                          <strong className="text-[#1E1B18] dark:text-[#FAF7F2]">
                            Ingredientes:
                          </strong>{' '}
                          {item.ingredients.join(', ')}.
                        </p>
                      )}

                      {item.pairings.length > 0 && (
                        <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
                          <strong className="text-[#8B2635] dark:text-[#E88E9B]">
                            Sugestão de Pratos:
                          </strong>{' '}
                          {item.pairings.slice(0, 4).join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="lg:w-72 shrink-0 space-y-2.5">
                      <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23] space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#7FE08A] block">
                          Parâmetros de Infusão
                        </span>
                        <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF7F2] tabular-nums">
                          {item.brewGuide?.tempC || '90°C'} ·{' '}
                          {item.brewGuide?.infusionTime || '3-4 min'}
                        </div>
                        {item.brewGuide?.servingNote && (
                          <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                            {item.brewGuide.servingNote}
                          </div>
                        )}
                      </div>

                      {item.customDica && (
                        <div className="p-3.5 rounded-xl bg-[#FAF5EB] dark:bg-[#261E14] border border-[#C68A36]/60 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block">
                            Dica de Harmonização da Casa
                          </span>
                          <p className="text-xs font-medium text-[#1E1B18] dark:text-[#FAF7F2] leading-snug">
                            {item.customDica}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Footer */}
            <footer className="pt-6 border-t border-[#E5DACB] dark:border-[#2E2620] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6E6659] dark:text-[#A89E90]">
              <span>Talchá Chás Especiais B2B · Curadoria Oficial de Salão</span>
              <span className="font-mono text-[11px]">ID: {carta.id}</span>
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}
