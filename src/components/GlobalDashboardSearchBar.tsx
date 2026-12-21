/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Search, X, ClipboardList, BookOpen, ArrowRight } from 'lucide-react';

export interface GlobalDashboardSearchBarProps {
  query: string;
  onQueryChange: (nextQuery: string) => void;
  matchedOrdersCount: number;
  totalOrdersCount: number;
  matchedBlendsCount: number;
  totalBlendsCount: number;
  language?: 'pt' | 'en' | 'es';
  activeFilterHint?: 'all' | 'orders' | 'catalog';
  onJumpToOrders?: () => void;
  onJumpToCatalog?: () => void;
  compact?: boolean;
}

export const GlobalDashboardSearchBar: React.FC<GlobalDashboardSearchBarProps> = ({
  query,
  onQueryChange,
  matchedOrdersCount,
  totalOrdersCount,
  matchedBlendsCount,
  totalBlendsCount,
  language = 'pt',
  onJumpToOrders,
  onJumpToCatalog,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const localize = (pt: string, en?: string, es?: string) => {
    if (language === 'en') return en ?? pt;
    if (language === 'es') return es ?? pt;
    return pt;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = (target?.tagName || '').toLowerCase();
        const isEditable =
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          Boolean(target?.isContentEditable);
        if (!isEditable && inputRef.current) {
          e.preventDefault();
          inputRef.current.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hasQuery = query.trim().length > 0;

  return (
    <div
      role="search"
      aria-label={localize(
        'Busca global no dashboard: pedidos no histórico e blends no catálogo',
        'Global dashboard search: order history and catalog blends',
        'Búsqueda global del panel: pedidos en el historial y blends del catálogo'
      )}
      className={`rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] ${
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
      } space-y-3`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            id="dashboard-global-search-input"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault();
                onQueryChange('');
              }
            }}
            aria-label={localize(
              'Buscar pedidos no histórico e blends disponíveis no catálogo',
              'Search orders in history and available catalog blends',
              'Buscar pedidos en el historial y blends disponibles en el catálogo'
            )}
            placeholder={localize(
              'Busca global: filtre pedidos no histórico (código REP, status) ou blends disponíveis no catálogo...',
              'Global search: filter order history (REP code, status) or available catalog blends...',
              'Búsqueda global: filtra pedidos en el historial (código REP, estado) o blends del catálogo...'
            )}
            className="w-full pl-10 pr-20 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#7B7265] dark:placeholder:text-[#9E9487] focus:outline-none focus:border-[#8B2635] focus:ring-2 focus:ring-[#8B2635]/15 transition-colors"
          />

          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {hasQuery ? (
              <button
                type="button"
                id="dashboard-global-search-clear"
                onClick={() => {
                  onQueryChange('');
                  inputRef.current?.focus();
                }}
                aria-label={localize('Limpar busca global', 'Clear global search', 'Limpiar búsqueda')}
                className="px-2 py-1 rounded-lg bg-[#EDE3D5] dark:bg-[#322921] hover:bg-[#DFD2BF] dark:hover:bg-[#3F342A] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="w-3 h-3" />
                <span>{localize('Limpar', 'Clear', 'Limpiar')}</span>
              </button>
            ) : (
              <kbd
                title={localize('Pressione / para buscar', 'Press / to search', 'Presiona / para buscar')}
                className="hidden sm:inline-flex items-center justify-center px-2 py-0.5 rounded-md border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] font-mono text-[11px] font-semibold text-[#70675A] dark:text-[#A89E90]"
              >
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Live Count Indicators & Instant Section Jumps */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onJumpToOrders}
            className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
            <span>
              {hasQuery ? matchedOrdersCount : totalOrdersCount}{' '}
              {localize(
                (hasQuery ? matchedOrdersCount : totalOrdersCount) === 1
                  ? 'pedido no histórico'
                  : 'pedidos no histórico',
                (hasQuery ? matchedOrdersCount : totalOrdersCount) === 1
                  ? 'order in history'
                  : 'orders in history',
                'pedidos'
              )}
            </span>
            {onJumpToOrders && <ArrowRight className="w-3 h-3 text-[#8A8072]" />}
          </button>

          <button
            type="button"
            onClick={onJumpToCatalog}
            className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#2E6B34] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A]" />
            <span>
              {hasQuery ? matchedBlendsCount : totalBlendsCount}{' '}
              {localize(
                (hasQuery ? matchedBlendsCount : totalBlendsCount) === 1
                  ? 'blend no catálogo'
                  : 'blends no catálogo',
                (hasQuery ? matchedBlendsCount : totalBlendsCount) === 1
                  ? 'blend in catalog'
                  : 'blends in catalog',
                'blends en catálogo'
              )}
            </span>
            {onJumpToCatalog && <ArrowRight className="w-3 h-3 text-[#8A8072]" />}
          </button>
        </div>
      </div>

      {hasQuery && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDE3D5] dark:border-[#2E251D] text-[11px] text-[#5C564D] dark:text-[#C2B8AA]">
          <span className="tabular-nums">
            {localize(
              `Filtrando instantaneamente para “${query.trim()}”: ${matchedOrdersCount} de ${totalOrdersCount} pedidos e ${matchedBlendsCount} de ${totalBlendsCount} blends disponíveis no catálogo.`,
              `Instantly filtering for “${query.trim()}”: ${matchedOrdersCount} of ${totalOrdersCount} orders and ${matchedBlendsCount} of ${totalBlendsCount} catalog blends.`,
              `Filtrando instantáneamente para “${query.trim()}”: ${matchedOrdersCount} de ${totalOrdersCount} pedidos y ${matchedBlendsCount} de ${totalBlendsCount} blends.`
            )}
          </span>
          <span className="font-mono text-[10px] text-[#8A8072] dark:text-[#8E8477]">
            Esc {localize('para limpar', 'to clear', 'para limpiar')}
          </span>
        </div>
      )}
    </div>
  );
};

export default GlobalDashboardSearchBar;
