/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Thermometer,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import { resolveBlendOriginLeaf } from '../utils/blendOriginLeaf';
import { resolveBlendTerroirDetails } from '../utils/blendTerroirDetails';
import { resolveBlendCaffeineIntensity } from '../utils/blendCaffeineIntensity';
import { resolveBlendDishPairings } from '../utils/blendDishPairing';
import {
  loadSavedAdvancedTastingNotes,
  resolveAdvancedTastingNotes,
  type CustomBlendTastingPatch,
} from '../utils/blendTastingNotes';
import { resolveSommelierAdvancedPairing } from '../utils/sommelierAdvancedPairings';
import {
  formatTimerMMSS,
  parseInfusionDurationSeconds,
  resolveExtractionPhaseCue,
  resolveRealTimeSommelierGuidance,
  SOMMELIER_COURSES,
  SOMMELIER_GUEST_PROFILES,
  SOMMELIER_SERVICE_STYLES,
  type SommelierCourseId,
  type SommelierGuestProfileId,
  type SommelierServiceStyleId,
} from '../utils/sommelierGuidedEngine';
import {
  ensureSharedSommelierRegistry,
  resolveSommelierNoteForBlend,
  saveSommelierBlendNote,
  subscribeSharedSommelierRegistry,
  type SommelierBlendNotesMap,
} from '../services/sommelierNotesService';

export interface SalaoBlendInput {
  id: string;
  name: string;
  name_en?: string;
  name_es?: string;
  category?: string;
  categoryLabel?: string;
  type?: string;
  caffeine?: string;
  intensity?: number;
  profileHeadline?: string;
  profileHeadline_en?: string;
  profileHeadline_es?: string;
  headline?: string;
  keyIngredient?: string;
  keyIngredient_en?: string;
  keyIngredient_es?: string;
  ingredients?: string[];
  foodPairings?: string[];
  foodPairings_en?: string[];
  foodPairings_es?: string[];
  pairings?: string;
  occasions?: string[];
  occasions_en?: string[];
  occasions_es?: string[];
  brewGuide?: {
    tempC?: string;
    infusionTime?: string;
    servingNote?: string;
    servingNote_en?: string;
    servingNote_es?: string;
  };
  ritual?: string;
  sommelierTastingNote?: string;
  sommelierTastingNote_en?: string;
  sommelierTastingNote_es?: string;
  sensoryProfile?: {
    intensity?: number;
    body?: number;
    acidity?: number;
    sweetness?: number;
    freshness?: number;
  };
  benefits?: string[];
  imageUrl?: string;
  image?: string;
}

export interface ApresentacaoSalaoFullscreenModalProps {
  isOpen: boolean;
  onClose: () => void;
  blends: SalaoBlendInput[];
  initialBlendId?: string | null;
  initialLanguage?: 'pt' | 'en' | 'es';
  initialTheme?: 'light' | 'dark';
  initialSommelierMode?: boolean;
  establishmentName?: string;
  dicasMap?: Record<string, string>;
}

const KNOWN_BREW_DEFAULTS: Record<string, { tempC: string; time: string }> = {
  'earl-grey': { tempC: '95°C', time: '3 a 4 min' },
  'cherry-rose': { tempC: '78°C', time: '2 a 3 min' },
  'doce-amendoa': { tempC: '98°C', time: '5 a 7 min' },
  'gengibre-fresh': { tempC: '98°C', time: '5 a 6 min' },
  'rooibos-equilibrio': { tempC: '98°C', time: '5 a 7 min' },
  'vermelho-intenso': { tempC: '96°C', time: '5 a 6 min' },
  'long-foco': { tempC: '80°C', time: '3 min' },
  'long-sono': { tempC: '98°C', time: '5 min' },
  'long-imunidade': { tempC: '98°C', time: '5 min' },
  'long-energia': { tempC: '95°C', time: '3 a 4 min' },
  'long-relaxa': { tempC: '95°C', time: '5 min' },
};

function readClientLogoFromStorage(): string | null {
  try {
    return localStorage.getItem('talcha_carta_client_logo') || null;
  } catch {
    return null;
  }
}

function readVenueNameFromStorage(fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim();
  try {
    const active = (globalThis as any).__TALCHA_ACTIVE_CARTA__;
    if (active?.establishmentName && String(active.establishmentName).trim()) {
      return String(active.establishmentName).trim();
    }
  } catch {
    // ignore
  }
  return '';
}

function readCuratorDicasFromStorage(): Record<string, string> {
  try {
    const raw = localStorage.getItem('talcha_curator_dicas_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function resolveBlendImageSrc(rawUrl?: string): { primary: string; fallback: string } {
  const clean = String(rawUrl || '').trim();
  if (!clean) {
    return {
      primary: '/assets/blends/earl-grey.png',
      fallback: '/assets/blends/earl-grey.png',
    };
  }
  const match = clean.match(/^((?:https?:\/\/[^?#]+)?\/assets\/[^?#]+?)\.(png|jpe?g)([?#].*)?$/i);
  if (match) {
    return {
      primary: `${match[1]}-640w.webp${match[3] || ''}`,
      fallback: clean,
    };
  }
  return { primary: clean, fallback: clean };
}

function localizeCategoryText(rawCategory: string | undefined, lang: 'pt' | 'en' | 'es'): string {
  const c = String(rawCategory || 'Curadoria Especial').trim();
  const norm = c.toLowerCase();
  if (lang === 'en') {
    if (norm.includes('preto') || norm.includes('black')) return 'Black Tea';
    if (norm.includes('verde') || norm.includes('green')) return 'Green Tea';
    if (norm.includes('infus') || norm.includes('herbal')) return 'Herbal Infusion';
    if (norm.includes('rooibos')) return 'South African Rooibos';
    if (norm.includes('funcional') || norm.includes('longev')) return 'Functional Blend';
  }
  if (lang === 'es') {
    if (norm.includes('preto') || norm.includes('negro')) return 'Té Negro';
    if (norm.includes('verde')) return 'Té Verde';
    if (norm.includes('infus') || norm.includes('herbal')) return 'Infusión Herbal';
    if (norm.includes('rooibos')) return 'Rooibos Sudafricano';
    if (norm.includes('funcional') || norm.includes('longev')) return 'Blend Funcional';
  }
  return c;
}

export const ApresentacaoSalaoFullscreenModal: React.FC<ApresentacaoSalaoFullscreenModalProps> = ({
  isOpen,
  onClose,
  blends,
  initialBlendId = null,
  initialLanguage = 'pt',
  initialTheme = 'light',
  initialSommelierMode = false,
  establishmentName,
  dicasMap,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [lang, setLang] = useState<'pt' | 'en' | 'es'>(initialLanguage);
  const [theme, setTheme] = useState<'light' | 'dark'>(initialTheme);
  const [sommelierMode, setSommelierMode] = useState<boolean>(initialSommelierMode);
  const [viewMode, setViewMode] = useState<'focus' | 'grid'>('focus');
  const [activeIndex, setActiveIndex] = useState(0);
  const [tablePicks, setTablePicks] = useState<string[]>([]);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [clientLogo, setClientLogo] = useState<string | null>(() => readClientLogoFromStorage());
  const [customTastingMap, setCustomTastingMap] = useState<Record<string, CustomBlendTastingPatch>>(
    () => loadSavedAdvancedTastingNotes()
  );
  const [storedDicas, setStoredDicas] = useState<Record<string, string>>(() =>
    readCuratorDicasFromStorage()
  );
  const [sommelierNotesMap, setSommelierNotesMap] = useState<SommelierBlendNotesMap>(() =>
    ensureSharedSommelierRegistry()
  );
  const [imgFallbackIds, setImgFallbackIds] = useState<Record<string, boolean>>({});
  const [expandedTerroirIds, setExpandedTerroirIds] = useState<Record<string, boolean>>({});

  // Guided Sommelier Presentation & Real-Time Pairing State
  const [guidedStepIndex, setGuidedStepIndex] = useState<number>(0);
  const [sommelierCourse, setSommelierCourse] = useState<SommelierCourseId>('principal');
  const [sommelierServiceStyle, setSommelierServiceStyle] =
    useState<SommelierServiceStyleId>('quente_vapt_vupt');
  const [sommelierGuestProfile, setSommelierGuestProfile] =
    useState<SommelierGuestProfileId>('gastronomico');
  const [liveDishInput, setLiveDishInput] = useState<string>('');
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerElapsedSec, setTimerElapsedSec] = useState<number>(0);
  const [liveAiStreaming, setLiveAiStreaming] = useState<boolean>(false);
  const [liveAiText, setLiveAiText] = useState<string>('');
  const [liveAiError, setLiveAiError] = useState<string | null>(null);
  const [liveAiAutoSync, setLiveAiAutoSync] = useState<boolean>(false);
  const [liveAiLastContextKey, setLiveAiLastContextKey] = useState<string>('');
  const [notebookSaveStatus, setNotebookSaveStatus] = useState<string | null>(null);
  const liveAiAbortRef = useRef<AbortController | null>(null);

  const safeBlends = useMemo(() => (Array.isArray(blends) ? blends.filter(Boolean) : []), [blends]);

  useEffect(() => {
    return subscribeSharedSommelierRegistry((next) => setSommelierNotesMap(next));
  }, []);

  useEffect(() => {
    setLang(initialLanguage);
  }, [initialLanguage]);

  useEffect(() => {
    setTheme(initialTheme);
  }, [initialTheme]);

  useEffect(() => {
    setSommelierMode(Boolean(initialSommelierMode));
  }, [initialSommelierMode]);

  useEffect(() => {
    if (!isOpen) return;
    setClientLogo(readClientLogoFromStorage());
    setCustomTastingMap(loadSavedAdvancedTastingNotes());
    setStoredDicas(readCuratorDicasFromStorage());
    setExpandedTerroirIds({});
    setViewMode('focus');
    setGuidedStepIndex(0);
    setTimerRunning(false);
    setTimerElapsedSec(0);
    setLiveAiText('');
    setLiveAiError(null);
    setNotebookSaveStatus(null);

    if (initialBlendId && safeBlends.length > 0) {
      const idx = safeBlends.findIndex(
        (b) => b.id === initialBlendId || b.name.toLowerCase() === initialBlendId.toLowerCase()
      );
      setActiveIndex(idx >= 0 ? idx : 0);
    } else {
      setActiveIndex(0);
    }
  }, [isOpen, initialBlendId, safeBlends]);

  useEffect(() => {
    if (activeIndex >= safeBlends.length && safeBlends.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, safeBlends.length]);

  useEffect(() => {
    setTimerRunning(false);
    setTimerElapsedSec(0);
    setNotebookSaveStatus(null);
  }, [activeIndex]);

  useEffect(() => {
    if (!isOpen || !timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerElapsedSec((cur) => cur + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, timerRunning]);

  useEffect(() => {
    if (!isOpen && liveAiAbortRef.current) {
      liveAiAbortRef.current.abort();
      liveAiAbortRef.current = null;
      setLiveAiStreaming(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (liveAiAbortRef.current) {
        liveAiAbortRef.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onFullscreenChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (ev.key === 'Escape') {
        ev.preventDefault();
        handleExitPresentation();
      } else if (!isTyping && ev.key === 'ArrowRight' && safeBlends.length > 1) {
        ev.preventDefault();
        setActiveIndex((cur) => (cur + 1) % safeBlends.length);
      } else if (!isTyping && ev.key === 'ArrowLeft' && safeBlends.length > 1) {
        ev.preventDefault();
        setActiveIndex((cur) => (cur - 1 + safeBlends.length) % safeBlends.length);
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, safeBlends.length]);

  const handleToggleNativeFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsNativeFullscreen(false);
        return;
      }
      const target = rootRef.current || document.documentElement;
      if (target && typeof target.requestFullscreen === 'function') {
        await target.requestFullscreen();
        setIsNativeFullscreen(true);
      }
    } catch {
      // Blocked in restricted iframes — CSS viewport-fill overlay already handles fullscreen UX
    }
  };

  const handleExitPresentation = () => {
    try {
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
    onClose();
  };

  if (!isOpen) return null;

  const isDark = theme === 'dark';
  const venueLabel = readVenueNameFromStorage(establishmentName);
  const tr = (pt: string, en: string, es: string) =>
    lang === 'en' ? en : lang === 'es' ? es : pt;

  const activeBlend = safeBlends[activeIndex] || safeBlends[0] || null;
  const mergedDicas = { ...storedDicas, ...(dicasMap || {}) };

  const formatBlendDisplay = (blend: SalaoBlendInput) => {
    const origin = resolveBlendOriginLeaf(blend, lang);
    const terroir = resolveBlendTerroirDetails(blend, lang);
    const caffInt = resolveBlendCaffeineIntensity(blend, lang);
    const dishInfo = resolveBlendDishPairings(blend, lang);
    const tasting = resolveAdvancedTastingNotes(blend, lang, customTastingMap);

    const name =
      lang === 'en' && blend.name_en
        ? blend.name_en
        : lang === 'es' && blend.name_es
          ? blend.name_es
          : blend.name;

    const headline =
      lang === 'en' && blend.profileHeadline_en
        ? blend.profileHeadline_en
        : lang === 'es' && blend.profileHeadline_es
          ? blend.profileHeadline_es
          : blend.profileHeadline || blend.headline || tasting.bodyNote;

    const keyIngredient =
      lang === 'en' && blend.keyIngredient_en
        ? blend.keyIngredient_en
        : lang === 'es' && blend.keyIngredient_es
          ? blend.keyIngredient_es
          : blend.keyIngredient || (Array.isArray(blend.ingredients) ? blend.ingredients[0] : '') || '';

    const rawRitual = String(blend.ritual || '');
    const ritualParts = rawRitual.split('·').map((s) => s.trim());
    const fallbackBrew = KNOWN_BREW_DEFAULTS[blend.id] || { tempC: '92°C', time: '3 a 5 min' };
    const tempC = blend.brewGuide?.tempC || ritualParts[0] || fallbackBrew.tempC;
    const infusionTime = blend.brewGuide?.infusionTime || ritualParts[1] || fallbackBrew.time;
    const servingNote =
      lang === 'en' && blend.brewGuide?.servingNote_en
        ? blend.brewGuide.servingNote_en
        : lang === 'es' && blend.brewGuide?.servingNote_es
          ? blend.brewGuide.servingNote_es
          : blend.brewGuide?.servingNote ||
            (lang === 'en' && blend.sommelierTastingNote_en
              ? blend.sommelierTastingNote_en
              : lang === 'es' && blend.sommelierTastingNote_es
                ? blend.sommelierTastingNote_es
                : blend.sommelierTastingNote) ||
            '';

    const pairingList =
      lang === 'en' && Array.isArray(blend.foodPairings_en) && blend.foodPairings_en.length > 0
        ? blend.foodPairings_en
        : lang === 'es' && Array.isArray(blend.foodPairings_es) && blend.foodPairings_es.length > 0
          ? blend.foodPairings_es
          : Array.isArray(blend.foodPairings) && blend.foodPairings.length > 0
            ? blend.foodPairings
            : [];

    const pairingText =
      pairingList.length > 0
        ? pairingList.slice(0, 4).join(' · ')
        : blend.pairings || dishInfo.dishSummary;

    const sommelierEntry =
      resolveSommelierNoteForBlend(sommelierNotesMap, blend.id) ||
      resolveSommelierNoteForBlend(sommelierNotesMap, blend.name);
    const customNote = mergedDicas[blend.id] || mergedDicas[blend.name] || '';
    const ingredients = Array.isArray(blend.ingredients) ? blend.ingredients : [];
    const categoryText = localizeCategoryText(blend.categoryLabel || blend.category || blend.type, lang);
    const imgSrc = resolveBlendImageSrc(blend.imageUrl || blend.image);
    const sommelierAdvanced = resolveSommelierAdvancedPairing(blend, lang);

    return {
      origin,
      terroir,
      caffInt,
      tasting,
      name,
      headline,
      keyIngredient,
      tempC,
      infusionTime,
      servingNote,
      pairingText,
      customNote,
      sommelierEntry,
      sommelierAdvanced,
      ingredients,
      categoryText,
      imgSrc,
    };
  };

  const toggleTablePick = (blendId: string) => {
    setTablePicks((prev) =>
      prev.includes(blendId) ? prev.filter((id) => id !== blendId) : [...prev, blendId]
    );
  };

  const renderSensoryBars = (score: number) => (
    <div className="flex items-center gap-1" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          className={`h-1.5 flex-1 rounded-full transition-colors ${
            step <= score
              ? isDark
                ? 'bg-[#E3B469]'
                : 'bg-[#8B2635]'
              : isDark
                ? 'bg-[#2E2922]'
                : 'bg-[#E5DACB]'
          }`}
        />
      ))}
    </div>
  );

  const activeInfo = activeBlend ? formatBlendDisplay(activeBlend) : null;
  const isPicked = activeBlend ? tablePicks.includes(activeBlend.id) : false;

  const activeGuidance = useMemo(() => {
    if (!activeBlend || !activeInfo) return null;
    return resolveRealTimeSommelierGuidance({
      blend: activeBlend,
      course: sommelierCourse,
      serviceStyle: sommelierServiceStyle,
      guestProfile: sommelierGuestProfile,
      dishQuery: liveDishInput,
      language: lang,
      tempC: activeInfo.tempC,
      infusionTime: activeInfo.infusionTime,
    });
  }, [
    activeBlend,
    activeInfo,
    sommelierCourse,
    sommelierServiceStyle,
    sommelierGuestProfile,
    liveDishInput,
    lang,
  ]);

  const targetSeconds = activeInfo ? parseInfusionDurationSeconds(activeInfo.infusionTime) : 210;
  const extractionPhase = activeInfo
    ? resolveExtractionPhaseCue(timerElapsedSec, targetSeconds, activeInfo.tempC, lang)
    : null;

  const requestLiveSommelierPairing = async (customDishOverride?: string) => {
    if (!activeBlend || !activeInfo) return;
    if (liveAiAbortRef.current) {
      liveAiAbortRef.current.abort();
    }
    const controller = new AbortController();
    liveAiAbortRef.current = controller;

    const dishToUse = typeof customDishOverride === 'string' ? customDishOverride : liveDishInput;
    const contextKey = `${activeBlend.id}|${sommelierCourse}|${sommelierServiceStyle}|${sommelierGuestProfile}|${dishToUse.trim()}|${lang}`;
    setLiveAiLastContextKey(contextKey);
    setLiveAiStreaming(true);
    setLiveAiError(null);
    setLiveAiText('');

    try {
      const response = await fetch('/api/gemini/sommelier-live-pairing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          blend: {
            id: activeBlend.id,
            name: activeInfo.name,
            category: activeInfo.categoryText,
            caffeine: activeInfo.caffInt.caffeineLabel,
            intensity: activeBlend.intensity,
            profileHeadline: activeInfo.headline,
            ingredients: activeInfo.ingredients,
            foodPairings: activeBlend.foodPairings || [],
            brewTemp: activeInfo.tempC,
            brewTime: activeInfo.infusionTime,
            sommelierNote: activeInfo.servingNote,
          },
          course: sommelierCourse,
          serviceStyle: sommelierServiceStyle,
          guestProfile: sommelierGuestProfile,
          dishQuery: dishToUse.trim(),
          venueName: venueLabel,
          language: lang,
          stream: true,
        }),
      });

      const ctype = response.headers.get('content-type') || '';
      if (!response.ok || !ctype.includes('text/event-stream') || !response.body) {
        let errMsg = tr(
          'Não foi possível obter orientação ao vivo do sommelier.',
          'Unable to fetch live sommelier pairing advice.',
          'No fue posible obtener la guía de maridaje en vivo.'
        );
        try {
          const errJson = await response.json();
          if (errJson?.error) errMsg = String(errJson.error);
        } catch {
          // ignore
        }
        setLiveAiError(errMsg);
        setLiveAiStreaming(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const rawEvent of events) {
          const lines = rawEvent
            .split('\n')
            .filter((ln) => ln.startsWith('data:'))
            .map((ln) => ln.slice(5).trim());
          for (const jsonLine of lines) {
            if (!jsonLine) continue;
            try {
              const evt = JSON.parse(jsonLine);
              if (evt.type === 'delta' && typeof evt.text === 'string') {
                setLiveAiText((prev) => prev + evt.text);
              } else if (evt.type === 'done' && typeof evt.text === 'string' && evt.text.trim()) {
                setLiveAiText(evt.text);
              } else if (evt.type === 'error' && evt.error) {
                setLiveAiError(String(evt.error));
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setLiveAiError(
          err?.message ||
            tr(
              'Falha de conexão durante o streaming ao vivo.',
              'Connection interrupted during live pairing stream.',
              'Conexión interrumpida durante la transmisión en vivo.'
            )
        );
      }
    } finally {
      if (liveAiAbortRef.current === controller) {
        liveAiAbortRef.current = null;
      }
      setLiveAiStreaming(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !sommelierMode || viewMode !== 'focus' || !liveAiAutoSync || !activeBlend) {
      return;
    }
    const nextKey = `${activeBlend.id}|${sommelierCourse}|${sommelierServiceStyle}|${sommelierGuestProfile}|${liveDishInput.trim()}|${lang}`;
    if (nextKey === liveAiLastContextKey) return;
    const debounce = window.setTimeout(() => {
      requestLiveSommelierPairing();
    }, 450);
    return () => window.clearTimeout(debounce);
  }, [
    isOpen,
    sommelierMode,
    viewMode,
    liveAiAutoSync,
    activeBlend?.id,
    sommelierCourse,
    sommelierServiceStyle,
    sommelierGuestProfile,
    liveDishInput,
    lang,
  ]);

  const handleApplyGuidanceToHouseNotes = async () => {
    if (!activeBlend || !activeInfo || !activeGuidance) return;
    const cleanText = liveAiText.trim()
      ? liveAiText.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 580)
      : activeGuidance.conciseSummaryForNotebook;
    try {
      const res = await saveSommelierBlendNote({
        blendId: activeBlend.id,
        blendName: activeInfo.name,
        notasDegustacao: activeInfo.sommelierEntry?.notasDegustacao || activeInfo.tasting.bodyNote,
        harmonizacaoRestaurante: cleanText,
        sommelierNome: activeInfo.sommelierEntry?.sommelierNome || 'Sommelier de Salão',
        restauranteNome: venueLabel || activeInfo.sommelierEntry?.restauranteNome || '',
      });
      setNotebookSaveStatus(
        res.syncedToCloud
          ? tr('Salvo na ficha do restaurante e na nuvem.', 'Saved to house sheet & cloud.', 'Guardado en ficha y nube.')
          : tr('Aplicado ao Caderno do Sommelier da casa.', 'Saved to House Sommelier Registry.', 'Aplicado al Cuaderno del Sumiller.')
      );
      window.setTimeout(() => setNotebookSaveStatus(null), 3500);
    } catch {
      setNotebookSaveStatus(
        tr('Não foi possível salvar agora.', 'Could not save right now.', 'No se pudo guardar ahora.')
      );
    }
  };

  const renderInlineBoldSegments = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={i} className={isDark ? 'text-[#FAF8F5] font-semibold' : 'text-[#1E1B18] font-semibold'}>
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div
      id="talcha-salao-fullscreen-scope"
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="salao-presentation-title"
      data-salao-theme={theme}
      className={`fixed inset-0 z-[120] flex flex-col overflow-hidden transition-colors duration-200 ${
        isDark ? 'bg-[#12100E] text-[#FAF8F5]' : 'bg-[#FAF7F2] text-[#1E1B18]'
      }`}
    >
      {/* Top Bar Contract: Zone 1 Brand — Zone 2 View Switcher — Zone 3 Controls */}
      <header
        className={`shrink-0 border-b px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 sm:gap-8 transition-colors ${
          isDark
            ? 'bg-[#171411] border-[#2E2922] text-[#FAF8F5]'
            : 'bg-white border-[#E5DACB] text-[#1E1B18]'
        }`}
      >
        {/* Zone 1: Brand Lockup */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <img
            src={isDark ? '/assets/logo_talcha_branco.png' : '/assets/logo_talcha_preto.png'}
            alt="Talchá"
            className="h-7 w-auto object-contain shrink-0"
          />
          {clientLogo && (
            <>
              <span
                className={`h-5 w-px shrink-0 ${isDark ? 'bg-[#383229]' : 'bg-[#DDD5C7]'}`}
                aria-hidden="true"
              />
              <img
                src={clientLogo}
                alt={venueLabel || 'Parceiro Talchá'}
                className={`h-7 max-w-[96px] object-contain rounded-md px-1.5 py-0.5 border shrink-0 ${
                  isDark ? 'bg-[#FAF8F5] border-[#383229]' : 'bg-[#FAF7F2] border-[#E5DACB]'
                }`}
              />
            </>
          )}
          <span
            className={`hidden md:inline h-5 w-px shrink-0 ${
              isDark ? 'bg-[#383229]' : 'bg-[#DDD5C7]'
            }`}
            aria-hidden="true"
          />
          <h1
            id="salao-presentation-title"
            className={`font-serif-editorial text-base sm:text-lg font-bold tracking-tight whitespace-nowrap truncate max-w-[240px] sm:max-w-[320px] ${
              isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
            }`}
          >
            {venueLabel || tr('Carta de Chás · Salão', 'Specialty Tea Menu', 'Carta de Tés · Sala')}
          </h1>
        </div>

        {/* Zone 2: Presentation View Mode & Sommelier Mode */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={tr('Modo de visualização', 'Presentation layout', 'Vista de presentación')}
            className={`inline-flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
              isDark
                ? 'bg-[#12100E] border-[#332D26]'
                : 'bg-[#FAF7F2] border-[#E5DACB]'
            }`}
          >
            <button
              id="btn-salao-view-focus"
              type="button"
              aria-pressed={viewMode === 'focus'}
              onClick={() => setViewMode('focus')}
              className={`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'focus'
                  ? 'bg-[#8B2635] text-white shadow-xs'
                  : isDark
                    ? 'text-[#B8AFA2] hover:text-[#FAF8F5]'
                    : 'text-[#635B4E] hover:text-[#1E1B18]'
              }`}
            >
              <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{tr('Degustação Guiada', 'Guided Focus', 'Degustación Guiada')}</span>
            </button>
            <button
              id="btn-salao-view-grid"
              type="button"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'bg-[#8B2635] text-white shadow-xs'
                  : isDark
                    ? 'text-[#B8AFA2] hover:text-[#FAF8F5]'
                    : 'text-[#635B4E] hover:text-[#1E1B18]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{tr('Menu Completo', 'Full Menu Grid', 'Carta Completa')}</span>
            </button>
          </div>

          <button
            id="btn-salao-modo-sommelier"
            type="button"
            aria-pressed={sommelierMode}
            onClick={() => setSommelierMode((cur) => !cur)}
            className={`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              sommelierMode
                ? 'bg-[#2E6B34] border-[#2E6B34] text-white shadow-xs'
                : isDark
                  ? 'bg-[#1F1B17] border-[#383229] hover:border-[#E3B469] text-[#E3B469]'
                  : 'bg-[#FAF5EE] border-[#DFD2BF] hover:border-[#8B2635] text-[#8B2635]'
            }`}
          >
            <Wine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{tr('Modo Sommelier', 'Sommelier Mode', 'Modo Sumiller')}</span>
          </button>
        </div>

        {/* Zone 3: Language, Theme, Fullscreen Toggle & Exit */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Guest Language Switch */}
          <div
            role="group"
            aria-label={tr('Idioma da apresentação', 'Presentation language', 'Idioma')}
            className={`inline-flex items-center p-0.5 rounded-xl border ${
              isDark
                ? 'bg-[#12100E] border-[#332D26]'
                : 'bg-[#FAF7F2] border-[#E5DACB]'
            }`}
          >
            {(['pt', 'en', 'es'] as const).map((code) => (
              <button
                key={code}
                id={`btn-salao-lang-${code}`}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lang === code
                    ? 'bg-[#8B2635] text-white'
                    : isDark
                      ? 'text-[#B8AFA2] hover:text-[#FAF8F5]'
                      : 'text-[#635B4E] hover:text-[#1E1B18]'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Table Ambiance Theme Toggle */}
          <div
            role="group"
            aria-label={tr('Tema da tela de salão', 'Presentation theme', 'Tema de presentación')}
            className={`inline-flex items-center p-0.5 rounded-xl border ${
              isDark
                ? 'bg-[#12100E] border-[#332D26]'
                : 'bg-[#FAF7F2] border-[#E5DACB]'
            }`}
          >
            <button
              id="btn-salao-theme-light"
              type="button"
              aria-pressed={!isDark}
              onClick={() => setTheme('light')}
              title={tr('Modo Pergaminho (Claro)', 'Light Paper Mode', 'Modo Claro')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !isDark
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#B8AFA2] hover:text-[#FAF8F5]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{tr('Claro', 'Light', 'Claro')}</span>
            </button>
            <button
              id="btn-salao-theme-dark"
              type="button"
              aria-pressed={isDark}
              onClick={() => setTheme('dark')}
              title={tr('Modo Noturno (Escuro)', 'Dark Evening Mode', 'Modo Oscuro')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-[#8B2635] text-white'
                  : 'text-[#635B4E] hover:text-[#1E1B18]'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{tr('Escuro', 'Dark', 'Oscuro')}</span>
            </button>
          </div>

          {/* Native Browser Fullscreen Toggle */}
          <button
            id="btn-salao-native-fullscreen"
            type="button"
            onClick={handleToggleNativeFullscreen}
            title={
              isNativeFullscreen
                ? tr('Restaurar janela', 'Restore window', 'Restaurar ventana')
                : tr('Expandir tela inteira do dispositivo', 'Expand device fullscreen', 'Pantalla completa')
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-[#383229] bg-[#201D19] hover:border-[#E3B469] text-[#FAF8F5]'
                : 'border-[#DDD5C7] bg-white hover:border-[#8B2635] text-[#1E1B18]'
            }`}
          >
            {isNativeFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {isNativeFullscreen
                ? tr('Restaurar', 'Restore', 'Restaurar')
                : tr('Tela Inteira', 'Fullscreen', 'Pantalla Completa')}
            </span>
          </button>

          {/* Exit Button */}
          <button
            id="btn-sair-apresentacao-salao"
            type="button"
            onClick={handleExitPresentation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{tr('Sair', 'Exit', 'Salir')}</span>
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-8">
        {safeBlends.length === 0 ? (
          <div className="max-w-xl mx-auto my-12 rounded-2xl border p-8 text-center space-y-3 border-[#E5DACB] bg-white text-[#1E1B18]">
            <h2 className="font-serif-editorial text-2xl font-bold">
              {tr(
                'Nenhum blend ativo no filtro atual',
                'No blends active in the current filter',
                'No hay blends activos en el filtro actual'
              )}
            </h2>
            <p className="text-sm text-[#635B4E]">
              {tr(
                'Feche a apresentação e ajuste os filtros da curadoria para exibir os chás desejados.',
                'Close presentation mode and adjust the catalog filters to display your selected teas.',
                'Cierre la presentación y ajuste los filtros para mostrar los tés deseados.'
              )}
            </p>
            <button
              type="button"
              onClick={handleExitPresentation}
              className="px-4 py-2 rounded-xl bg-[#8B2635] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {tr('Voltar à Curadoria', 'Back to Curation', 'Volver a la Curaduría')}
            </button>
          </div>
        ) : viewMode === 'focus' && activeBlend && activeInfo ? (
          <div className="max-w-6xl mx-auto h-full flex flex-col justify-center space-y-6">
            {/* Table Picks Banner when customer selected blends */}
            {tablePicks.length > 0 && (
              <div
                id="salao-table-picks-bar"
                className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                  isDark
                    ? 'bg-[#181512] border-[#332D26] text-[#FAF8F5]'
                    : 'bg-white border-[#E5DACB] text-[#1E1B18]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-bold text-[#8B2635] dark:text-[#E88E9B] whitespace-nowrap">
                    {tr('Escolhas da Mesa', 'Table Selections', 'Elecciones de Mesa')} ({tablePicks.length}):
                  </span>
                  <span className={isDark ? 'text-[#C2B8AA]' : 'text-[#5C554B]'}>
                    {tablePicks
                      .map((id) => safeBlends.find((b) => b.id === id)?.name || id)
                      .join(' · ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTablePicks([])}
                  className={`font-semibold underline cursor-pointer whitespace-nowrap shrink-0 ${
                    isDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'
                  }`}
                >
                  {tr('Limpar escolhas', 'Clear picks', 'Limpiar')}
                </button>
              </div>
            )}

            {/* Split Presentation Card */}
            <article
              key={`${activeBlend.id}-${sommelierMode ? 'som' : 'std'}`}
              id={`salao-blend-spotlight-${activeBlend.id}`}
              className={`talcha-curadoria-card-enter rounded-3xl border overflow-hidden transition-colors grid grid-cols-1 lg:grid-cols-12 items-stretch ${
                isDark
                  ? 'bg-[#181512] border-[#332D26]'
                  : 'bg-white border-[#E5DACB]'
              }`}
            >
              {/* Left Column: High-Resolution Editorial Photography */}
              <div
                className={`talcha-curadoria-blend-media lg:col-span-6 relative min-h-[280px] sm:min-h-[380px] lg:min-h-[520px] flex flex-col justify-end overflow-hidden border-b lg:border-b-0 lg:border-r ${
                  isDark
                    ? 'bg-[#1E1B18] border-[#332D26]'
                    : 'bg-[#F3EDE2] border-[#E5DACB]'
                }`}
              >
                <img
                  src={
                    imgFallbackIds[activeBlend.id]
                      ? activeInfo.imgSrc.fallback
                      : activeInfo.imgSrc.primary
                  }
                  alt={activeInfo.name}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (!imgFallbackIds[activeBlend.id]) {
                      setImgFallbackIds((prev) => ({ ...prev, [activeBlend.id]: true }));
                    }
                  }}
                  className="talcha-curadoria-blend-card-img absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none"
                  aria-hidden="true"
                />
                <div className="relative z-10 p-6 sm:p-8 text-white space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-white/90">
                    <Globe className="w-3.5 h-3.5 text-[#E3B469] shrink-0" aria-hidden="true" />
                    <span>{activeInfo.origin.countryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeInfo.origin.leafLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/80 tabular-nums">
                    <Mountain className="w-3.5 h-3.5 text-[#E3B469] shrink-0" aria-hidden="true" />
                    <span>{activeInfo.terroir.harvestAltitude}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-white/80">
                      {tr('Ritual recomendado:', 'Recommended steep:', 'Preparación:')} {activeInfo.tempC}{' '}
                      · {activeInfo.infusionTime}
                    </span>
                    <span className="text-xs font-bold tabular-nums text-[#F3D78E]">
                      {String(activeIndex + 1).padStart(2, '0')} /{' '}
                      {String(safeBlends.length).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Sensory Dossier for the End Customer */}
              <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  {/* Quiet Unboxed Metadata Line */}
                  <div
                    className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium ${
                      isDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'
                    }`}
                  >
                    <span className={`font-bold uppercase tracking-wider ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                      {activeInfo.categoryText}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeInfo.caffInt.caffeineLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {tr('Intensidade', 'Intensity', 'Intensidad')} {activeInfo.caffInt.intensityLabel}
                    </span>
                  </div>

                  {/* Serif Title & Aromatic Lead */}
                  <div>
                    <h2
                      className={`font-serif-editorial text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-tight text-balance ${
                        isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                      }`}
                    >
                      {activeInfo.name}
                    </h2>
                    <p
                      className={`mt-2.5 text-base sm:text-lg leading-relaxed ${
                        isDark ? 'text-[#E5DDD0]' : 'text-[#3A3128]'
                      }`}
                    >
                      {activeInfo.headline}
                    </p>
                  </div>

                  {/* Botanical Composition */}
                  {activeInfo.ingredients.length > 0 && (
                    <div
                      className={`pt-4 border-t space-y-1 text-sm ${
                        isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                      }`}
                    >
                      <span
                        className={`text-xs font-bold uppercase tracking-wider block ${
                          isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                        }`}
                      >
                        {tr('Notas & Botânicos', 'Botanicals & Ingredients', 'Notas y Botánicos')}
                      </span>
                      <p className={isDark ? 'text-[#D6CEC2]' : 'text-[#453F36]'}>
                        {activeInfo.ingredients.join(' · ')}
                      </p>
                    </div>
                  )}

                  {/* Expandable Terroir, Altitude & Extended Aromatics */}
                  {(() => {
                    const isTerroirExpanded = Boolean(expandedTerroirIds[activeBlend.id]);
                    const panelId = `salao-terroir-detalhes-${activeBlend.id}`;
                    return (
                      <div
                        className={`pt-4 border-t space-y-3 ${
                          isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                        }`}
                      >
                        <button
                          id="btn-salao-expandir-origem"
                          type="button"
                          aria-expanded={isTerroirExpanded}
                          aria-controls={panelId}
                          onClick={() =>
                            setExpandedTerroirIds((prev) => ({
                              ...prev,
                              [activeBlend.id]: !prev[activeBlend.id],
                            }))
                          }
                          className={`talcha-curadoria-btn w-full min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isTerroirExpanded
                              ? isDark
                                ? 'bg-[#26211B] border-[#E3B469]/45 text-[#E3B469]'
                                : 'bg-[#F3ECE0] border-[#8B2635]/45 text-[#8B2635]'
                              : isDark
                                ? 'bg-[#1B1814] border-[#332D26] hover:bg-[#24201A] text-[#FAF8F5]'
                                : 'bg-[#FAF7F2] border-[#E5DACB] hover:bg-[#F3ECE0] text-[#1E1B18]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <Mountain
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {isTerroirExpanded
                                ? tr(
                                    'Recolher origem & notas aromáticas',
                                    'Hide origin & aromatic notes',
                                    'Ocultar origen y notas aromáticas'
                                  )
                                : tr(
                                    'Explorar origem da folha, altitude & notas estendidas',
                                    'Explore leaf origin, altitude & extended aromatics',
                                    'Explorar origen, altitud y notas aromáticas'
                                  )}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform duration-300 ${
                              isTerroirExpanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        {isTerroirExpanded && (
                          <div
                            id={panelId}
                            className={`talcha-sommelier-panel-enter rounded-2xl border p-4 space-y-3 text-xs leading-relaxed ${
                              isDark
                                ? 'bg-[#14120F] border-[#332D26] text-[#D6CEC2]'
                                : 'bg-[#FAF7F2] border-[#E5DACB] text-[#453F36]'
                            }`}
                          >
                            <div className="space-y-1">
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider block ${
                                  isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                                }`}
                              >
                                {tr(
                                  `Origem Exata da Folha · ${activeInfo.origin.countryLabel}`,
                                  `Exact Leaf Origin · ${activeInfo.origin.countryLabel}`,
                                  `Origen Exacto de la Hoja · ${activeInfo.origin.countryLabel}`
                                )}
                              </span>
                              <p className={isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'}>
                                {activeInfo.terroir.exactOrigin}
                              </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-black/5 dark:border-white/10">
                              <div>
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider block ${
                                    isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                                  }`}
                                >
                                  {tr('Altitude de Colheita', 'Harvest Altitude', 'Altitud de Cosecha')}
                                </span>
                                <span
                                  className={`font-semibold tabular-nums ${
                                    isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                                  }`}
                                >
                                  {activeInfo.terroir.harvestAltitude}
                                </span>
                              </div>
                              <div>
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider block ${
                                    isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                                  }`}
                                >
                                  {tr('Cultivar & Processo', 'Cultivar & Craft', 'Cultivar y Proceso')}
                                </span>
                                <span className="font-medium">
                                  {activeInfo.terroir.cultivarAndProcess}
                                </span>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-black/5 dark:border-white/10 space-y-2">
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider block ${
                                  isDark ? 'text-[#8EE097]' : 'text-[#2E6B34]'
                                }`}
                              >
                                {tr(
                                  'Notas Aromáticas Estendidas',
                                  'Extended Aromatic Notes',
                                  'Notas Aromáticas Extendidas'
                                )}
                              </span>
                              <p className="italic">{activeInfo.terroir.aromaticSummary}</p>
                              <div className="space-y-1">
                                <p>
                                  <span className="font-semibold">
                                    {tr('Notas de Saída:', 'Top Nose:', 'Notas de Salida:')}{' '}
                                  </span>
                                  {activeInfo.terroir.topNose}
                                </p>
                                <p>
                                  <span className="font-semibold">
                                    {tr('Coração Aromático:', 'Heart Palate:', 'Corazón Aromático:')}{' '}
                                  </span>
                                  {activeInfo.terroir.heartPalate}
                                </p>
                                <p>
                                  <span className="font-semibold">
                                    {tr('Finalização:', 'Base Finish:', 'Finalización:')}{' '}
                                  </span>
                                  {activeInfo.terroir.baseFinish}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Sensory Tasting Profile */}
                  <div
                    className={`pt-4 border-t space-y-3 ${
                      isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold uppercase tracking-wider block ${
                        isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                      }`}
                    >
                      {tr('Perfil Sensorial na Xícara', 'Sensory Cup Profile', 'Perfil Sensorial en Taza')}
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-1 text-xs">
                          <span className="font-semibold">{tr('Acidez', 'Acidity', 'Acidez')}</span>
                          <span className={`tabular-nums font-medium ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {activeInfo.tasting.acidityScore}/5
                          </span>
                        </div>
                        {renderSensoryBars(activeInfo.tasting.acidityScore)}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-1 text-xs">
                          <span className="font-semibold">{tr('Corpo', 'Body', 'Cuerpo')}</span>
                          <span className={`tabular-nums font-medium ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {activeInfo.tasting.bodyScore}/5
                          </span>
                        </div>
                        {renderSensoryBars(activeInfo.tasting.bodyScore)}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-1 text-xs">
                          <span className="font-semibold">{tr('Retrogosto', 'Aftertaste', 'Retrogusto')}</span>
                          <span className={`tabular-nums font-medium ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {activeInfo.tasting.aftertasteScore}/5
                          </span>
                        </div>
                        {renderSensoryBars(activeInfo.tasting.aftertasteScore)}
                      </div>
                    </div>

                    <p className={`text-xs leading-relaxed ${isDark ? 'text-[#B8AFA2]' : 'text-[#5C554B]'}`}>
                      {activeInfo.tasting.bodyNote} {activeInfo.tasting.aftertasteNote}
                    </p>
                  </div>

                  {/* Pairing & Preparation Strip */}
                  <div
                    className={`pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs ${
                      isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                    }`}
                  >
                    <div className="space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider ${
                          isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                        }`}
                      >
                        <Utensils className={`w-3.5 h-3.5 ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`} aria-hidden="true" />
                        <span>{tr('Harmonização à Mesa', 'Culinary Pairing', 'Maridaje en Mesa')}</span>
                      </span>
                      <p className={`leading-relaxed ${isDark ? 'text-[#C2B8AA]' : 'text-[#4E463B]'}`}>
                        {activeInfo.pairingText}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider ${
                          isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                        }`}
                      >
                        <Thermometer className={`w-3.5 h-3.5 ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`} aria-hidden="true" />
                        <span>{tr('Serviço & Infusão', 'Service & Steep', 'Servicio e Infusión')}</span>
                      </span>
                      <p className={`leading-relaxed tabular-nums ${isDark ? 'text-[#C2B8AA]' : 'text-[#4E463B]'}`}>
                        {activeInfo.tempC} · {activeInfo.infusionTime}
                        {activeInfo.customNote ? ` — ${activeInfo.customNote}` : ''}
                      </p>
                    </div>
                  </div>

                  {sommelierMode && activeGuidance && (
                    <div
                      id={`salao-sommelier-avancado-${activeBlend.id}`}
                      className={`talcha-sommelier-panel-enter pt-4 border-t space-y-4 text-xs leading-relaxed ${
                        isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                      }`}
                    >
                      {/* Header Row & Live Synergy Status */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider ${
                            isDark ? 'text-[#7FE08A]' : 'text-[#2E6B34]'
                          }`}
                        >
                          <Wine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {tr(
                              'Apresentação Guiada · Sommelier ao Vivo',
                              'Guided Presentation · Live Sommelier',
                              'Presentación Guiada · Sumiller en Vivo'
                            )}
                          </span>
                        </span>
                        <span
                          className={`font-semibold inline-flex items-center gap-1 ${
                            activeGuidance.synergyTone === 'cuidado'
                              ? isDark
                                ? 'text-[#F3D78E]'
                                : 'text-[#9A631A]'
                              : isDark
                                ? 'text-[#7FE08A]'
                                : 'text-[#2E6B34]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{activeGuidance.synergyLabel}</span>
                        </span>
                      </div>

                      {/* 4-Step Tableside Choreography + Live Extraction Timer */}
                      <div
                        id="salao-sommelier-roteiro-guiado"
                        className={`rounded-2xl border p-3.5 space-y-3 ${
                          isDark ? 'bg-[#12100E] border-[#332D26]' : 'bg-[#FAF7F2] border-[#E5DACB]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            role="tablist"
                            aria-label={tr(
                              'Etapas da apresentação guiada à mesa',
                              'Guided tableside presentation steps',
                              'Pasos de presentación guiada en mesa'
                            )}
                            className="flex flex-wrap items-center gap-1"
                          >
                            {activeGuidance.steps.map((step, sIdx) => {
                              const activeStep = guidedStepIndex === sIdx;
                              return (
                                <button
                                  key={step.id}
                                  id={`btn-sommelier-passo-${step.id}`}
                                  type="button"
                                  role="tab"
                                  aria-selected={activeStep}
                                  onClick={() => setGuidedStepIndex(sIdx)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                    activeStep
                                      ? 'bg-[#8B2635] text-white'
                                      : isDark
                                        ? 'bg-[#1B1814] text-[#B8AFA2] hover:text-[#FAF8F5] border border-[#2E2922]'
                                        : 'bg-white text-[#5C554B] hover:text-[#1E1B18] border border-[#DDD5C7]'
                                  }`}
                                >
                                  {step.shortLabel}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              id="btn-sommelier-passo-anterior"
                              type="button"
                              disabled={guidedStepIndex <= 0}
                              onClick={() => setGuidedStepIndex((c) => Math.max(0, c - 1))}
                              aria-label={tr('Passo anterior', 'Previous step', 'Paso anterior')}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-35 ${
                                isDark
                                  ? 'border-[#332D26] bg-[#1B1814] text-[#FAF8F5]'
                                  : 'border-[#DDD5C7] bg-white text-[#1E1B18]'
                              }`}
                            >
                              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              id="btn-sommelier-passo-proximo"
                              type="button"
                              disabled={guidedStepIndex >= activeGuidance.steps.length - 1}
                              onClick={() =>
                                setGuidedStepIndex((c) =>
                                  Math.min(activeGuidance.steps.length - 1, c + 1)
                                )
                              }
                              aria-label={tr('Próximo passo', 'Next step', 'Siguiente paso')}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-35 ${
                                isDark
                                  ? 'border-[#332D26] bg-[#1B1814] text-[#FAF8F5]'
                                  : 'border-[#DDD5C7] bg-white text-[#1E1B18]'
                              }`}
                            >
                              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {activeGuidance.steps[guidedStepIndex] && (
                          <div className="space-y-1.5">
                            <p className={`font-bold text-xs ${isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'}`}>
                              {activeGuidance.steps[guidedStepIndex].title}
                            </p>
                            <p className={isDark ? 'text-[#D6CEC2]' : 'text-[#453F36]'}>
                              {activeGuidance.steps[guidedStepIndex].instruction}
                            </p>
                            <p
                              className={`pt-1.5 border-t italic ${
                                isDark
                                  ? 'border-[#26211B] text-[#E3B469]'
                                  : 'border-[#E7DEC9] text-[#6B4A14]'
                              }`}
                            >
                              <strong className="not-italic">
                                {tr('Fala sugerida: ', 'Tableside Cue: ', 'Guión en mesa: ')}
                              </strong>
                              {activeGuidance.steps[guidedStepIndex].spokenCue}
                            </p>
                          </div>
                        )}

                        {/* Live Extraction Timer */}
                        {extractionPhase && (
                          <div
                            id="salao-sommelier-cronometro"
                            className={`pt-2.5 border-t flex flex-wrap items-center justify-between gap-3 ${
                              isDark ? 'border-[#26211B]' : 'border-[#E7DEC9]'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <Clock
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    extractionPhase.ready
                                      ? isDark
                                        ? 'text-[#7FE08A]'
                                        : 'text-[#2E6B34]'
                                      : isDark
                                        ? 'text-[#E3B469]'
                                        : 'text-[#8B2635]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span
                                  className={`font-bold tabular-nums ${
                                    isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                  }`}
                                >
                                  {formatTimerMMSS(timerElapsedSec)} / {formatTimerMMSS(targetSeconds)}
                                </span>
                                <span
                                  className={`font-semibold ${
                                    extractionPhase.ready
                                      ? isDark
                                        ? 'text-[#7FE08A]'
                                        : 'text-[#2E6B34]'
                                      : isDark
                                        ? 'text-[#E3B469]'
                                        : 'text-[#8B2635]'
                                  }`}
                                >
                                  · {extractionPhase.phaseLabel}
                                </span>
                              </div>
                              <p className={`text-[11px] ${isDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'}`}>
                                {extractionPhase.sensoryCue}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                id="btn-sommelier-timer-toggle"
                                type="button"
                                onClick={() => setTimerRunning((r) => !r)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                  timerRunning
                                    ? 'bg-[#8B2635] text-white'
                                    : 'bg-[#2E6B34] text-white hover:bg-[#245629]'
                                }`}
                              >
                                {timerRunning ? (
                                  <Pause className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Play className="w-3 h-3 shrink-0" aria-hidden="true" />
                                )}
                                <span>
                                  {timerRunning
                                    ? tr('Pausar', 'Pause', 'Pausar')
                                    : timerElapsedSec > 0
                                      ? tr('Retomar', 'Resume', 'Reanudar')
                                      : tr('Iniciar Infusão', 'Start Steep', 'Iniciar Infusión')}
                                </span>
                              </button>
                              <button
                                id="btn-sommelier-timer-reset"
                                type="button"
                                onClick={() => {
                                  setTimerRunning(false);
                                  setTimerElapsedSec(0);
                                }}
                                aria-label={tr('Zerar cronômetro', 'Reset timer', 'Reiniciar reloj')}
                                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                  isDark
                                    ? 'border-[#332D26] bg-[#1B1814] text-[#B8AFA2] hover:text-[#FAF8F5]'
                                    : 'border-[#DDD5C7] bg-white text-[#635B4E] hover:text-[#1E1B18]'
                                }`}
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Real-Time Context Controls (Course, Service Style, Guest Profile, Live Dish) */}
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <span
                            className={`text-[10.5px] font-bold uppercase tracking-wider block ${
                              isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                            }`}
                          >
                            {tr('Momento do Serviço em Tempo Real', 'Live Service Course', 'Momento del Servicio')}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {SOMMELIER_COURSES.map((cItem) => {
                              const activeC = sommelierCourse === cItem.id;
                              return (
                                <button
                                  key={cItem.id}
                                  id={`btn-sommelier-curso-${cItem.id}`}
                                  type="button"
                                  aria-pressed={activeC}
                                  onClick={() => setSommelierCourse(cItem.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                    activeC
                                      ? 'bg-[#8B2635] text-white'
                                      : isDark
                                        ? 'bg-[#1F1B17] text-[#C2B8AA] border border-[#332D26] hover:border-[#E3B469]'
                                        : 'bg-[#FAF7F2] text-[#5C554B] border border-[#DDD5C7] hover:border-[#8B2635]'
                                  }`}
                                >
                                  {tr(cItem.labelPt, cItem.labelEn, cItem.labelEs)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <span
                              className={`text-[10.5px] font-bold uppercase tracking-wider block ${
                                isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                              }`}
                            >
                              {tr('Formato de Serviço', 'Serving Format', 'Formato de Servicio')}
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                              {SOMMELIER_SERVICE_STYLES.map((stItem) => {
                                const activeS = sommelierServiceStyle === stItem.id;
                                return (
                                  <button
                                    key={stItem.id}
                                    id={`btn-sommelier-servico-${stItem.id}`}
                                    type="button"
                                    aria-pressed={activeS}
                                    onClick={() => setSommelierServiceStyle(stItem.id)}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                      activeS
                                        ? 'bg-[#2E6B34] text-white'
                                        : isDark
                                          ? 'bg-[#1F1B17] text-[#C2B8AA] border border-[#332D26]'
                                          : 'bg-[#FAF7F2] text-[#5C554B] border border-[#DDD5C7]'
                                    }`}
                                  >
                                    {tr(stItem.labelPt, stItem.labelEn, stItem.labelEs)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span
                              className={`text-[10.5px] font-bold uppercase tracking-wider block ${
                                isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                              }`}
                            >
                              {tr('Perfil do Comensal', 'Guest Palate Profile', 'Perfil del Comensal')}
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                              {SOMMELIER_GUEST_PROFILES.map((gpItem) => {
                                const activeG = sommelierGuestProfile === gpItem.id;
                                return (
                                  <button
                                    key={gpItem.id}
                                    id={`btn-sommelier-perfil-${gpItem.id}`}
                                    type="button"
                                    aria-pressed={activeG}
                                    onClick={() => setSommelierGuestProfile(gpItem.id)}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                      activeG
                                        ? isDark
                                          ? 'bg-[#E3B469] text-[#181512]'
                                          : 'bg-[#1E1B18] text-white'
                                        : isDark
                                          ? 'bg-[#1F1B17] text-[#C2B8AA] border border-[#332D26]'
                                          : 'bg-[#FAF7F2] text-[#5C554B] border border-[#DDD5C7]'
                                    }`}
                                  >
                                    {tr(gpItem.labelPt, gpItem.labelEn, gpItem.labelEs)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Live Table Dish Input + Quick Dish Suggestions */}
                        <div className="space-y-1.5">
                          <label
                            htmlFor="input-sommelier-prato-tempo-real"
                            className={`text-[10.5px] font-bold uppercase tracking-wider block ${
                              isDark ? 'text-[#A8A095]' : 'text-[#70685D]'
                            }`}
                          >
                            {tr(
                              'Prato ou Ingrediente Pedido na Mesa (Harmonização Instantânea)',
                              'Dish or Ingredient at the Table (Real-Time Calibration)',
                              'Plato o Ingrediente en Mesa (Calibración en Vivo)'
                            )}
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              id="input-sommelier-prato-tempo-real"
                              type="text"
                              maxLength={140}
                              value={liveDishInput}
                              onChange={(ev) => setLiveDishInput(ev.target.value)}
                              placeholder={tr(
                                'Ex.: Magret de pato, sashimi de salmão, burrata, torta 70% cacau...',
                                'Ex.: Duck magret, salmon sashimi, burrata, 70% dark chocolate tart...',
                                'Ej.: Magret de pato, sashimi de salmón, burrata, tarta cacao 70%...'
                              )}
                              className={`flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                                isDark
                                  ? 'bg-[#12100E] border-[#383229] text-[#FAF8F5] placeholder:text-[#7A7367]'
                                  : 'bg-white border-[#DDD5C7] text-[#1E1B18] placeholder:text-[#8A8275]'
                              }`}
                            />
                            {liveDishInput && (
                              <button
                                type="button"
                                onClick={() => setLiveDishInput('')}
                                className={`text-[11px] font-semibold underline cursor-pointer ${
                                  isDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'
                                }`}
                              >
                                {tr('Limpar', 'Clear', 'Limpiar')}
                              </button>
                            )}
                          </div>
                          {activeGuidance.quickDishes.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className={`text-[10.5px] ${isDark ? 'text-[#A8A095]' : 'text-[#70685D]'}`}>
                                {tr('Sugestões rápidas:', 'Quick dishes:', 'Sugerencias:')}
                              </span>
                              {activeGuidance.quickDishes.map((qd) => (
                                <button
                                  key={qd}
                                  type="button"
                                  onClick={() => setLiveDishInput(qd)}
                                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium border transition-colors cursor-pointer ${
                                    liveDishInput === qd
                                      ? 'bg-[#8B2635] border-[#8B2635] text-white'
                                      : isDark
                                        ? 'border-[#332D26] bg-[#181512] text-[#D6CEC2] hover:border-[#E3B469]'
                                        : 'border-[#E5DACB] bg-[#FAF7F2] text-[#4E463B] hover:border-[#8B2635]'
                                  }`}
                                >
                                  {qd}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Instant Calibrated Verdict */}
                      <div
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          isDark ? 'bg-[#14120F] border-[#332D26]' : 'bg-[#FAF7F2] border-[#E5DACB]'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className={`font-bold ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {activeGuidance.principleLabel}
                          </span>
                          <span className={`text-[11px] tabular-nums font-medium ${isDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'}`}>
                            {activeGuidance.stemwareLabel} · {activeGuidance.dosageRatio}
                          </span>
                        </div>
                        <p className={isDark ? 'text-[#E5DDD0]' : 'text-[#3A3128]'}>
                          {activeGuidance.liveRationale}
                        </p>
                        {activeGuidance.caffeineAlert && (
                          <p
                            className={`text-[11px] font-medium pt-1.5 border-t ${
                              isDark
                                ? 'border-[#2E2922] text-[#F3D78E]'
                                : 'border-[#E7DEC9] text-[#9A631A]'
                            }`}
                          >
                            {activeGuidance.caffeineAlert}
                          </p>
                        )}
                      </div>

                      {/* Real-Time Streaming AI Sommelier Advisor */}
                      <div
                        id="salao-sommelier-ia-ao-vivo"
                        className={`p-3.5 rounded-2xl border space-y-2.5 ${
                          isDark
                            ? 'bg-[#141715] border-[#2E4632]'
                            : 'bg-[#F5FAF6] border-[#C5DEC8]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span
                              className={`font-bold uppercase tracking-wider text-[10.5px] block ${
                                isDark ? 'text-[#7FE08A]' : 'text-[#235428]'
                              }`}
                            >
                              {tr(
                                'Consultor Master Sommelier · Dica Avançada em Tempo Real',
                                'Master Sommelier Advisor · Live Streaming Pairing',
                                'Consultor Sumiller · Maridaje en Tiempo Real'
                              )}
                            </span>
                            <label className="inline-flex items-center gap-1.5 text-[11px] mt-0.5 cursor-pointer">
                              <input
                                id="toggle-sommelier-auto-ia"
                                type="checkbox"
                                checked={liveAiAutoSync}
                                onChange={(ev) => setLiveAiAutoSync(ev.target.checked)}
                                className="accent-[#2E6B34] cursor-pointer"
                              />
                              <span className={isDark ? 'text-[#C2B8AA]' : 'text-[#4E463B]'}>
                                {tr(
                                  'Sincronizar automaticamente ao trocar blend, curso ou prato',
                                  'Auto-stream on blend, course, or dish change',
                                  'Sincronizar automáticamente al cambiar blend o plato'
                                )}
                              </span>
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              id="btn-salao-gerar-dica-tempo-real"
                              type="button"
                              disabled={liveAiStreaming}
                              onClick={() => requestLiveSommelierPairing()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2E6B34] hover:bg-[#245629] text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap"
                            >
                              {liveAiStreaming ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>
                                {liveAiStreaming
                                  ? tr('Transmitindo dica...', 'Streaming advice...', 'Transmitiendo...')
                                  : tr('Gerar Dica ao Vivo', 'Stream Live Tip', 'Generar Guía en Vivo')}
                              </span>
                            </button>

                            <button
                              id="btn-salao-aplicar-caderno"
                              type="button"
                              onClick={handleApplyGuidanceToHouseNotes}
                              title={tr(
                                'Salvar harmonização atual no Caderno do Sommelier da casa',
                                'Save current pairing insight to the House Sommelier Registry',
                                'Guardar maridaje actual en el Cuaderno del Sumiller'
                              )}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                isDark
                                  ? 'border-[#334D37] bg-[#1A211C] text-[#FAF8F5] hover:border-[#7FE08A]'
                                  : 'border-[#B8D4BC] bg-white text-[#235428] hover:border-[#2E6B34]'
                              }`}
                            >
                              <BookmarkPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{tr('Salvar no Caderno', 'Save to Sheet', 'Guardar en Ficha')}</span>
                            </button>
                          </div>
                        </div>

                        {notebookSaveStatus && (
                          <div
                            role="status"
                            className={`text-[11px] font-medium ${
                              isDark ? 'text-[#7FE08A]' : 'text-[#235428]'
                            }`}
                          >
                            {notebookSaveStatus}
                          </div>
                        )}

                        {liveAiError && (
                          <div
                            role="alert"
                            className={`p-2.5 rounded-xl border text-[11px] ${
                              isDark
                                ? 'bg-[#2C181B] border-[#8B2635]/60 text-[#F4B4BD]'
                                : 'bg-[#FDF2F3] border-[#8B2635]/30 text-[#8B2635]'
                            }`}
                          >
                            {liveAiError}
                          </div>
                        )}

                        {liveAiText ? (
                          <div
                            className={`space-y-1.5 text-xs leading-relaxed ${
                              isDark ? 'text-[#E5DDD0]' : 'text-[#2B2620]'
                            }`}
                          >
                            {liveAiText
                              .split('\n')
                              .filter((ln) => ln.trim().length > 0)
                              .map((line, idx) => (
                                <p key={idx}>{renderInlineBoldSegments(line)}</p>
                              ))}
                          </div>
                        ) : !liveAiStreaming && !liveAiError ? (
                          <p className={`text-[11px] ${isDark ? 'text-[#A8A095]' : 'text-[#5C554B]'}`}>
                            {tr(
                              'Clique em "Gerar Dica ao Vivo" para receber uma leitura enogastronômica em tempo real para o prato, temperatura e taça atuais.',
                              'Click "Stream Live Tip" to generate a real-time sommelier pairing brief for the active dish, course, and glassware.',
                              'Haz clic en "Generar Guía en Vivo" para recibir un maridaje en tiempo real adaptado al plato y servicio.'
                            )}
                          </p>
                        ) : null}
                      </div>

                      {/* 3-Course Reference Grid */}
                      <div
                        className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-2.5 ${
                          isDark ? 'bg-[#12100E] border-[#332D26]' : 'bg-[#FAF7F2] border-[#E5DACB]'
                        }`}
                      >
                        <div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {tr('Entrada', 'Starter', 'Entrada')}
                          </span>
                          <span className={isDark ? 'text-[#D6CEC2]' : 'text-[#453F36]'}>
                            {activeInfo.sommelierAdvanced.courseStarter}
                          </span>
                        </div>
                        <div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-[#7FE08A]' : 'text-[#2E6B34]'}`}>
                            {tr('Prato Principal', 'Main Course', 'Plato Principal')}
                          </span>
                          <span className={isDark ? 'text-[#D6CEC2]' : 'text-[#453F36]'}>
                            {activeInfo.sommelierAdvanced.courseMain}
                          </span>
                        </div>
                        <div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {tr('Sobremesa / Final', 'Dessert / Finish', 'Postre / Cierre')}
                          </span>
                          <span className={isDark ? 'text-[#D6CEC2]' : 'text-[#453F36]'}>
                            {activeInfo.sommelierAdvanced.courseDessertOrFinish}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className={`font-semibold block ${isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'}`}>
                            {tr('Taça & Extração:', 'Stemware & Brew:', 'Copa y Extracción:')}
                          </span>
                          <span className={isDark ? 'text-[#B8AFA2]' : 'text-[#5C554B]'}>
                            {activeGuidance.calibratedService}
                          </span>
                        </div>
                        <div>
                          <span className={`font-semibold block ${isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'}`}>
                            {tr('Cold Brew & Pairing Zero-Álcool:', 'Cold Brew & Zero-Proof:', 'Cold Brew y Sin Alcohol:')}
                          </span>
                          <span className={isDark ? 'text-[#B8AFA2]' : 'text-[#5C554B]'}>
                            {activeInfo.sommelierAdvanced.coldBrewOrMocktail}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeInfo.sommelierEntry && (
                    <div
                      id={`salao-sommelier-nota-${activeBlend.id}`}
                      className={`pt-4 border-t space-y-1.5 text-xs leading-relaxed ${
                        isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                      }`}
                    >
                      <span
                        className={`font-bold uppercase tracking-wider block ${
                          isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                        }`}
                      >
                        {tr(
                          'Seleção & Notas do Sommelier da Casa',
                          'House Sommelier Tasting & Pairing Notes',
                          'Selección y Notas del Sumiller de la Casa'
                        )}
                      </span>
                      {activeInfo.sommelierEntry.notasDegustacao && (
                        <p className={isDark ? 'text-[#E5DDD0]' : 'text-[#3A3128]'}>
                          {activeInfo.sommelierEntry.notasDegustacao}
                        </p>
                      )}
                      {activeInfo.sommelierEntry.harmonizacaoRestaurante && (
                        <p className={isDark ? 'text-[#7FE08A]' : 'text-[#235428]'}>
                          <strong className={isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'}>
                            {tr('Harmonização exclusiva da casa:', 'Exclusive venue pairing:', 'Maridaje exclusivo:')}{' '}
                          </strong>
                          {activeInfo.sommelierEntry.harmonizacaoRestaurante}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Row for Guest Choice */}
                <div
                  className={`pt-5 border-t flex flex-wrap items-center justify-between gap-3 ${
                    isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                  }`}
                >
                  <button
                    id="btn-salao-escolher-blend"
                    type="button"
                    aria-pressed={isPicked}
                    onClick={() => toggleTablePick(activeBlend.id)}
                    className={`talcha-curadoria-btn min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                      isPicked
                        ? 'bg-[#2E6B34] hover:bg-[#245629] text-white'
                        : 'bg-[#8B2635] hover:bg-[#721F2B] text-white'
                    }`}
                  >
                    {isPicked ? (
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {isPicked
                        ? tr('Escolhido para a Mesa', 'Selected for Table', 'Elegido para la Mesa')
                        : tr('Escolher este Blend', 'Select This Blend', 'Elegir este Blend')}
                    </span>
                  </button>

                  {activeInfo.servingNote && (
                    <span
                      className={`text-xs max-w-sm leading-snug ${
                        isDark ? 'text-[#A8A095]' : 'text-[#6E6659]'
                      }`}
                    >
                      {activeInfo.servingNote}
                    </span>
                  )}
                </div>
              </div>
            </article>
          </div>
        ) : (
          /* Grid Overview for Guest Browsing */
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2
                  className={`font-serif-editorial text-2xl sm:text-3xl font-bold text-balance ${
                    isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                  }`}
                >
                  {tr('Seleção Curada de Chás Especiais', 'Curated Specialty Tea Selection', 'Selección Curada de Tés Especiales')}
                </h2>
                <p className={`text-sm mt-1 ${isDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'}`}>
                  {tr(
                    'Toque em qualquer blend para abrir os detalhes de degustação e harmonização.',
                    'Tap any blend to open full tasting notes and tableside pairing guidance.',
                    'Toque cualquier blend para abrir los detalles de cata y maridaje.'
                  )}
                </p>
              </div>
              <span className={`text-xs font-semibold tabular-nums ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                {safeBlends.length} {tr('blends na carta', 'blends curated', 'blends en carta')}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {safeBlends.map((blend, idx) => {
                const info = formatBlendDisplay(blend);
                const picked = tablePicks.includes(blend.id);
                return (
                  <button
                    key={blend.id}
                    type="button"
                    style={{ ['--talcha-stagger-idx' as any]: idx }}
                    onClick={() => {
                      setActiveIndex(idx);
                      setViewMode('focus');
                    }}
                    className={`talcha-curadoria-blend-card talcha-curadoria-card-enter group text-left rounded-2xl border overflow-hidden flex flex-col justify-between cursor-pointer ${
                      isDark
                        ? 'bg-[#181512] border-[#332D26] hover:border-[#E3B469]/60'
                        : 'bg-white border-[#E5DACB] hover:border-[#8B2635]/60'
                    }`}
                  >
                    <div>
                      <div
                        className={`relative w-full aspect-[4/3] overflow-hidden border-b ${
                          isDark ? 'bg-[#1E1B18] border-[#2C2620]' : 'bg-[#F3EDE2] border-[#E8E1D5]'
                        }`}
                      >
                        <img
                          src={imgFallbackIds[blend.id] ? info.imgSrc.fallback : info.imgSrc.primary}
                          alt={info.name}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (!imgFallbackIds[blend.id]) {
                              setImgFallbackIds((prev) => ({ ...prev, [blend.id]: true }));
                            }
                          }}
                          className="talcha-curadoria-blend-card-img w-full h-full object-cover"
                        />
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div
                          className={`flex items-center justify-between gap-2 text-[11px] font-medium ${
                            isDark ? 'text-[#B8AFA2]' : 'text-[#70685D]'
                          }`}
                        >
                          <span className={`font-bold uppercase tracking-wider ${isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}`}>
                            {info.origin.countryLabel} · {info.categoryText}
                          </span>
                          <span className="tabular-nums">
                            {info.tempC} · {info.infusionTime}
                          </span>
                        </div>

                        <h3
                          className={`font-serif-editorial text-2xl font-bold leading-snug ${
                            isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                          }`}
                        >
                          {info.name}
                        </h3>

                        <p className={`text-xs leading-relaxed ${isDark ? 'text-[#C2B8AA]' : 'text-[#4E463B]'}`}>
                          {info.headline}
                        </p>

                        {info.pairingText && (
                          <p
                            className={`text-xs pt-2 border-t ${
                              isDark ? 'border-[#2E2922] text-[#A8A095]' : 'border-[#EDE5D8] text-[#635B4E]'
                            }`}
                          >
                            <strong className={isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'}>
                              {tr('Harmonização:', 'Pairing:', 'Maridaje:')}{' '}
                            </strong>
                            {info.pairingText}
                          </p>
                        )}
                        {sommelierMode && (
                          <div
                            className={`talcha-sommelier-panel-enter text-[11px] pt-2 border-t space-y-1 ${
                              isDark ? 'border-[#2E2922] text-[#D6CEC2]' : 'border-[#EDE5D8] text-[#453F36]'
                            }`}
                          >
                            <span className={`font-bold block ${isDark ? 'text-[#7FE08A]' : 'text-[#2E6B34]'}`}>
                              {info.sommelierAdvanced.principleLabel}
                            </span>
                            <p className="line-clamp-2">{info.sommelierAdvanced.glasswareAndTemp}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className={`px-5 py-3 border-t flex items-center justify-between gap-2 text-xs font-semibold ${
                        isDark ? 'border-[#2E2922]' : 'border-[#EDE5D8]'
                      }`}
                    >
                      <span className={picked ? 'text-[#2E6B34] dark:text-[#7FE08A]' : isDark ? 'text-[#E3B469]' : 'text-[#8B2635]'}>
                        {picked
                          ? tr('Escolhido para a mesa', 'Selected for table', 'Elegido para mesa')
                          : tr('Ver perfil completo', 'Inspect tasting profile', 'Ver perfil completo')}
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Carousel Rail in Focus Mode */}
      {safeBlends.length > 0 && viewMode === 'focus' && (
        <footer
          className={`shrink-0 border-t px-4 sm:px-8 py-3 flex items-center justify-between gap-3 ${
            isDark
              ? 'bg-[#171411] border-[#2E2922] text-[#FAF8F5]'
              : 'bg-white border-[#E5DACB] text-[#1E1B18]'
          }`}
        >
          <button
            id="btn-salao-prev-blend"
            type="button"
            disabled={safeBlends.length <= 1}
            onClick={() =>
              setActiveIndex((cur) => (cur - 1 + safeBlends.length) % safeBlends.length)
            }
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-[#383229] bg-[#201D19] hover:border-[#E3B469] text-[#FAF8F5]'
                : 'border-[#DDD5C7] bg-[#FAF7F2] hover:border-[#8B2635] text-[#1E1B18]'
            }`}
          >
            <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{tr('Anterior', 'Previous', 'Anterior')}</span>
          </button>

          <div
            role="tablist"
            aria-label={tr('Navegar pelos blends', 'Browse blends', 'Navegar por los blends')}
            className="flex items-center gap-1.5 overflow-x-auto py-1 max-w-full"
          >
            {safeBlends.map((b, idx) => {
              const isAct = idx === activeIndex;
              const nm = lang === 'en' && b.name_en ? b.name_en : lang === 'es' && b.name_es ? b.name_es : b.name;
              const picked = tablePicks.includes(b.id);
              return (
                <button
                  key={b.id}
                  id={`btn-salao-tab-${b.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isAct}
                  onClick={() => setActiveIndex(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    isAct
                      ? 'bg-[#8B2635] text-white'
                      : isDark
                        ? 'bg-[#1F1C18] text-[#B8AFA2] hover:text-[#FAF8F5] border border-[#332D26]'
                        : 'bg-[#FAF7F2] text-[#635B4E] hover:text-[#1E1B18] border border-[#E5DACB]'
                  }`}
                >
                  {picked && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  <span className="truncate max-w-[140px]">{nm}</span>
                </button>
              );
            })}
          </div>

          <button
            id="btn-salao-next-blend"
            type="button"
            disabled={safeBlends.length <= 1}
            onClick={() => setActiveIndex((cur) => (cur + 1) % safeBlends.length)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-[#383229] bg-[#201D19] hover:border-[#E3B469] text-[#FAF8F5]'
                : 'border-[#DDD5C7] bg-[#FAF7F2] hover:border-[#8B2635] text-[#1E1B18]'
            }`}
          >
            <span>{tr('Próximo', 'Next', 'Siguiente')}</span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </footer>
      )}
    </div>
  );
};

export default ApresentacaoSalaoFullscreenModal;
