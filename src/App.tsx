/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import {
  Menu,
  X,
  Phone,
  MessageCircle,
  Calculator,
  Compass,
  Award,
  Sparkles,
  ChevronRight,
  ChevronDown,
  TrendingUp,
  Clock,
  Thermometer,
  Coffee,
  CheckCircle2,
  Calendar,
  Send,
  Building2,
  ExternalLink,
  ShieldCheck,
  Percent,
  Search,
  ArrowRight,
  Upload,
  Trash2,
  Image as ImageIcon,
  Download,
  FileText,
  BookOpen,
  Network,
  User,
  Bell,
  Sun,
  Moon,
  Monitor,
  Volume2,
  VolumeX,
  Globe,
  Share2,
  Copy,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShoppingBag,
  Columns2,
  Maximize2,
  BarChart3,
  LayoutGrid,
  Layers,
  FileSpreadsheet,
  Snowflake,
  Leaf,
  Wine
} from 'lucide-react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import FlavorMap from './FlavorMap';
import DashboardEstabelecimento, {
  auth as firebaseAuth,
  CARTA_CHA_CONSTRAINTS,
  db,
  handleFirestoreError,
  OperationType,
  type HydratedCartaChaPayload,
} from './components/DashboardEstabelecimento';
import ComparadorCustosConsultoria from './components/ComparadorCustosConsultoria';
import ComparativoFornecedoresB2B from './components/ComparativoFornecedoresB2B';
import ConsultoriaFaqGemini from './components/ConsultoriaFaqGemini';
import FaqInterativoGemini from './components/FaqInterativoGemini';
import SharedCartaViewer from './components/SharedCartaViewer';
import SommelierBlendNotesPanel from './components/SommelierBlendNotesPanel';
import {
  clearShareIdFromUrl,
  copyShareUrlToClipboard,
  getShareIdFromUrl,
  publishSharedCarta,
} from './utils/sharedCartaService';
import {
  COUNTRY_ORIGIN_FILTER_OPTIONS,
  LEAF_TYPE_FILTER_OPTIONS,
  matchesCountryOriginFilter,
  matchesLeafTypeFilter,
  resolveBlendOriginLeaf,
  type CountryOriginFilterId,
  type LeafTypeFilterId,
} from './utils/blendOriginLeaf';
import {
  CAFFEINE_INTENSITY_FILTER_OPTIONS,
  CAFFEINE_LEVEL_FILTER_OPTIONS,
  matchesCaffeineIntensityFilter,
  matchesCaffeineLevelFilter,
  resolveBlendCaffeineIntensity,
  type CaffeineIntensityFilterId,
  type CaffeineLevelFilterId,
} from './utils/blendCaffeineIntensity';
import {
  loadSavedAdvancedTastingNotes,
  persistAdvancedTastingNotes,
  resolveAdvancedTastingNotes,
  type CustomBlendTastingPatch,
} from './utils/blendTastingNotes';
import {
  DISH_PAIRING_FILTER_OPTIONS,
  matchesDishPairingFilter,
  resolveBlendDishPairings,
  type DishPairingFilterId,
} from './utils/blendDishPairing';
import { resolveBlendTerroirDetails } from './utils/blendTerroirDetails';
import {
  exportCuradoriaSpreadsheet,
  type SpreadsheetFormat,
} from './utils/talchaSpreadsheetExport';
import { exportFinancialSummaryAndCartaPdf } from './utils/financialCartaPdfExport';
import FcmPushAlertsCard from './components/FcmPushAlertsCard';
import TourGuiadoCuradoria from './components/TourGuiadoCuradoria';
import BlendImageOptimized from './components/BlendImageOptimized';
import CatalogoBlendsDashboardSection from './components/CatalogoBlendsDashboardSection';
import CalendarioSazonalCuradoriaBanner, {
  CURADORIA_SEASONS,
  getSeasonForMonth,
  matchesBlendSeasonalPeriod,
  resolveBlendCurationSeason,
  type CuradoriaSeasonId,
} from './components/CalendarioSazonalCuradoriaBanner';
import PainelConsumoPedidosPopularesCuradoria from './components/PainelConsumoPedidosPopularesCuradoria';
import BlendPushPreferencesModal from './components/BlendPushPreferencesModal';
import CotacaoB2BModal from './components/CotacaoB2BModal';
import ComparadorBlendsModal from './components/ComparadorBlendsModal';
import ApresentacaoSalaoFullscreenModal from './components/ApresentacaoSalaoFullscreenModal';
import SimuladorFaturamento12MesesChart from './components/SimuladorFaturamento12MesesChart';
import type { CotacaoLineId } from './data/cotacaoCatalogData';
import { ensureFcmForegroundListener } from './services/talchaFcm';
import {
  subscribeSeasonalCatalog,
  type SeasonalBlendWindow,
} from './services/seasonalRemindersService';

// Contact & Lead Information Types
interface LeadForm {
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
  segment: string;
  interest: string;
  notes: string;
  contactPreference: 'whatsapp' | 'email';
  logoUrl?: string | null;
}

export function FileUploader({
  label = 'Logotipo do Estabelecimento (PNG/JPG)',
  description = 'Carregue seu logo em PNG ou JPG para pré-visualização instantânea na Carta Oficial e na proposta comercial.',
  onFileChange,
}: {
  label?: string;
  description?: string;
  onFileChange?: (dataUrl: string | null, file?: File) => void;
}) {
  const [logoPreview, setLogoPreview] = useState<string | null>(() => {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('talcha_carta_client_logo');
    }
    return null;
  });
  const [fileName, setFileName] = useState<string>(() => {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('talcha_carta_client_logo_name') || '';
    }
    return '';
  });
  const [fileSize, setFileSize] = useState<string>(() => {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('talcha_carta_client_logo_size') || '';
    }
    return '';
  });
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem('talcha_carta_client_logo');
        setLogoPreview(stored);
        setFileName(localStorage.getItem('talcha_carta_client_logo_name') || '');
        setFileSize(localStorage.getItem('talcha_carta_client_logo_size') || '');
      } catch (e) {}
    };
    window.addEventListener('talcha_logo_updated', handleSync);
    return () => window.removeEventListener('talcha_logo_updated', handleSync);
  }, []);

  const handleProcessFile = (file: File) => {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type) && !file.name.match(/\.(png|jpe?g|webp|svg)$/i)) {
      console.warn('Formato de arquivo inválido. Selecione uma imagem PNG ou JPG.');
      return;
    }
    const sizeKb = Math.round(file.size / 1024);
    const sizeStr = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setLogoPreview(result);
      setFileName(file.name);
      setFileSize(sizeStr);
      try {
        localStorage.setItem('talcha_carta_client_logo', result);
        localStorage.setItem('talcha_carta_client_logo_name', file.name);
        localStorage.setItem('talcha_carta_client_logo_size', sizeStr);
        window.dispatchEvent(new Event('talcha_logo_updated'));
      } catch (err) {}
      onFileChange?.(result, file);
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLogoPreview(null);
    setFileName('');
    setFileSize('');
    try {
      localStorage.removeItem('talcha_carta_client_logo');
      localStorage.removeItem('talcha_carta_client_logo_name');
      localStorage.removeItem('talcha_carta_client_logo_size');
      window.dispatchEvent(new Event('talcha_logo_updated'));
    } catch (err) {}
    if (fileInputRef.current) fileInputRef.current.value = '';
    onFileChange?.(null);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleProcessFile(file);
      }}
      className={`rounded-2xl border p-4 transition-all duration-200 ${
        logoPreview
          ? 'border-[#C68A36]/60 bg-[#FAF7F2]'
          : isDragging
          ? 'border-[#8B2635] bg-[#8B2635]/5 ring-2 ring-[#8B2635]'
          : 'border-dashed border-[#DDD5C7] hover:border-[#8B2635] bg-white'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleProcessFile(file);
        }}
        className="hidden"
      />

      {logoPreview ? (
        <div className="flex flex-col sm:flex-row items-center gap-3.5 justify-between">
          <div className="flex items-center gap-3.5 min-w-0 w-full sm:w-auto">
            <div className="w-14 h-14 rounded-xl bg-white p-1 border border-[#DDD5C7] shadow-xs flex items-center justify-center shrink-0 overflow-hidden">
              <img src={logoPreview} alt="Logo Estabelecimento" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#2E6B34] flex items-center gap-1">
                  ✓ Logo carregado
                </span>
                {fileSize && (
                  <span className="text-[10px] font-semibold text-[#8A8275] bg-[#EFE9DF] px-1.5 py-0.5 rounded">
                    {fileSize}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-[#1E1B18] truncate mt-0.5">
                {fileName || 'logo-estabelecimento.png'}
              </p>
              <p className="text-[11px] text-[#706B63] mt-0.5">
                Pré-visualização ativa para carta oficial e proposta comercial.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E5DACB]">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-[#DDD5C7] text-[#1E1B18] hover:bg-[#FAF7F2] transition-colors cursor-pointer"
            >
              Trocar
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg text-[#8B2635] hover:bg-[#8B2635]/10 transition-colors cursor-pointer"
            >
              Remover
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer group"
        >
          <div className="flex items-center gap-3 text-left w-full sm:w-auto">
            <div className="w-10 h-10 rounded-xl bg-[#8B2635]/10 group-hover:bg-[#8B2635]/20 text-[#8B2635] flex items-center justify-center shrink-0 transition-colors">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#1E1B18] group-hover:text-[#8B2635] transition-colors">
                {label}
              </p>
              <p className="text-[11px] text-[#706B63] mt-0.5">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="w-full sm:w-auto px-4 py-2 text-xs font-bold rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Selecionar Logo</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<'curador' | 'curadoria' | 'carta' | 'infusao' | 'catalogo' | 'mapa_sabores' | 'calculadora' | 'consultoria' | 'dashboard'>('curador');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [maisOpen, setMaisOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [language, setLanguage] = useState<'pt' | 'en' | 'es'>('pt');
  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>('system');
  const [audioMuted, setAudioMuted] = useState(true);

  // Firebase Auth & Auth Modal State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => firebaseAuth.currentUser);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pushBannerOpen, setPushBannerOpen] = useState(false);
  const [contactModalTab, setContactModalTab] = useState<'proposta' | 'notificacoes'>('proposta');
  const [blendPushModalOpen, setBlendPushModalOpen] = useState(false);
  const [blendPushInitialId, setBlendPushInitialId] = useState<string | null>(null);
  const [cotacaoModalOpen, setCotacaoModalOpen] = useState(false);
  const [cotacaoInitialLine, setCotacaoInitialLine] = useState<CotacaoLineId>('granel');
  const [compareBlendIds, setCompareBlendIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [salaoModalOpen, setSalaoModalOpen] = useState(false);
  const [salaoInitialBlendId, setSalaoInitialBlendId] = useState<string | null>(null);
  const [salaoStartSommelierMode, setSalaoStartSommelierMode] = useState(false);
  const handleOpenSalaoFullscreen = (
    blendId: string | null = null,
    forceSommelierMode = false
  ) => {
    setSalaoInitialBlendId(blendId);
    setSalaoStartSommelierMode(forceSommelierMode);
    setSalaoModalOpen(true);
    try {
      if (
        typeof document !== 'undefined' &&
        !document.fullscreenElement &&
        typeof document.documentElement?.requestFullscreen === 'function'
      ) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // fallback to viewport-fill presentation mode when browser fullscreen is restricted
    }
  };
  const [curadoriaCardsTheme, setCuradoriaCardsTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('talcha_curadoria_cards_theme_v1');
      if (saved === 'light' || saved === 'dark') return saved;
      if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
        return 'dark';
      }
    } catch {
      // ignore storage errors
    }
    return 'light';
  });
  const isCuradoriaCardsDark = curadoriaCardsTheme === 'dark';
  const handleChangeCuradoriaCardsTheme = (nextTheme: 'light' | 'dark') => {
    setCuradoriaCardsTheme(nextTheme);
    try {
      localStorage.setItem('talcha_curadoria_cards_theme_v1', nextTheme);
    } catch {
      // ignore storage errors
    }
  };
  const [customTastingNotes, setCustomTastingNotes] = useState<
    Record<string, CustomBlendTastingPatch>
  >(() => loadSavedAdvancedTastingNotes());
  const [editingTastingTeaId, setEditingTastingTeaId] = useState<string | null>(null);
  const [tastingDraftForm, setTastingDraftForm] = useState<{
    acidityScore: number;
    acidityNote: string;
    bodyScore: number;
    bodyNote: string;
    aftertasteScore: number;
    aftertasteNote: string;
  }>({
    acidityScore: 3,
    acidityNote: '',
    bodyScore: 3,
    bodyNote: '',
    aftertasteScore: 3,
    aftertasteNote: '',
  });
  const [savedTastingTeaId, setSavedTastingTeaId] = useState<string | null>(null);

  const handleStartEditTasting = (teaItem: any) => {
    const resolved = resolveAdvancedTastingNotes(teaItem, 'pt', customTastingNotes);
    setTastingDraftForm({
      acidityScore: resolved.acidityScore,
      acidityNote: resolved.acidityNote,
      bodyScore: resolved.bodyScore,
      bodyNote: resolved.bodyNote,
      aftertasteScore: resolved.aftertasteScore,
      aftertasteNote: resolved.aftertasteNote,
    });
    setEditingTastingTeaId(teaItem.id);
  };

  const handleSaveTastingNotes = (teaId: string) => {
    setCustomTastingNotes((prev) => {
      const next: Record<string, CustomBlendTastingPatch> = {
        ...prev,
        [teaId]: {
          acidityScore: tastingDraftForm.acidityScore,
          acidityNote: tastingDraftForm.acidityNote.trim().slice(0, 180),
          bodyScore: tastingDraftForm.bodyScore,
          bodyNote: tastingDraftForm.bodyNote.trim().slice(0, 180),
          aftertasteScore: tastingDraftForm.aftertasteScore,
          aftertasteNote: tastingDraftForm.aftertasteNote.trim().slice(0, 180),
        },
      };
      persistAdvancedTastingNotes(next);
      return next;
    });
    setEditingTastingTeaId(null);
    setSavedTastingTeaId(teaId);
    window.setTimeout(() => {
      setSavedTastingTeaId((cur) => (cur === teaId ? null : cur));
    }, 2600);
  };

  const handleResetTastingNotes = (teaId: string) => {
    setCustomTastingNotes((prev) => {
      const next = { ...prev };
      delete next[teaId];
      persistAdvancedTastingNotes(next);
      return next;
    });
    setEditingTastingTeaId(null);
  };

  const handleToggleCompareBlend = (blendId: string) => {
    setCompareBlendIds((prev) => {
      if (prev.includes(blendId)) {
        return prev.filter((id) => id !== blendId);
      }
      if (prev.length >= 2) {
        setCompareModalOpen(true);
        return [prev[1], blendId];
      }
      const next = [...prev, blendId];
      if (next.length === 2) {
        setCompareModalOpen(true);
      }
      return next;
    });
  };
  const isMasterAdmin = Boolean(
    firebaseUser?.email &&
      firebaseUser.email.toLowerCase() === 'comercial4@talcha.com.br' &&
      firebaseUser.emailVerified
  );
  const [sharedCartaId, setSharedCartaId] = useState<string | null>(() => getShareIdFromUrl());
  const [sharingCuratorLink, setSharingCuratorLink] = useState(false);
  const [sharingWhatsAppCarta, setSharingWhatsAppCarta] = useState(false);
  const [whatsAppCartaShareState, setWhatsAppCartaShareState] = useState<{
    shareUrl: string;
    whatsappUrl: string;
    copied: boolean;
    syncedToCloud: boolean;
    error?: string;
  } | null>(null);
  const [curatorShareResult, setCuratorShareResult] = useState<{
    shareId: string;
    shareUrl: string;
    syncedToCloud: boolean;
  } | null>(null);
  const [copiedCuratorShare, setCopiedCuratorShare] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setFirebaseUser(user);
    });
    ensureFcmForegroundListener().catch(() => {});
    const onPopState = () => setSharedCartaId(getShareIdFromUrl());
    const onOpenCotacao = (ev: Event) => {
      const detail = (ev as CustomEvent<{ line?: CotacaoLineId }>)?.detail;
      if (detail?.line) setCotacaoInitialLine(detail.line);
      setCotacaoModalOpen(true);
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('talcha_open_cotacao', onOpenCotacao);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('talcha_open_cotacao', onOpenCotacao);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(firebaseAuth, provider);
    } catch (err: any) {
      setAuthError(err?.message || 'Não foi possível concluir o login com Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFirebaseSignOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(firebaseAuth);
      if (activeTab === 'dashboard') {
        setActiveTab('curador');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Erro ao encerrar sessão.');
    } finally {
      setAuthBusy(false);
    }
  };

  // Profit Simulator State
  const [cupSalePrice, setCupSalePrice] = useState(16);
  const [dailyCups, setDailyCups] = useState(25);
  const costPerCup = 1.45;

  // Event Calculator State
  const [guestsCount, setGuestsCount] = useState(120);
  const [eventType, setEventType] = useState<'quente' | 'gelado' | 'ambos'>('ambos');

  // Sommelier Harmonizer State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'todos' | 'carnes' | 'pescados' | 'sobremesas' | 'digestivos'>('todos');
  const [selectedCountryFilter, setSelectedCountryFilter] = useState<'todos' | CountryOriginFilterId>('todos');
  const [selectedLeafTypeFilter, setSelectedLeafTypeFilter] = useState<'todos' | LeafTypeFilterId>('todos');
  const [selectedCaffeineIntensityFilter, setSelectedCaffeineIntensityFilter] = useState<
    'todos' | CaffeineIntensityFilterId
  >('todos');
  const [selectedCaffeineLevelFilter, setSelectedCaffeineLevelFilter] = useState<
    'todos' | CaffeineLevelFilterId
  >('todos');
  const [curadoriaCardAnimKind, setCuradoriaCardAnimKind] = useState<'caffeine' | 'pairing' | 'view' | 'seasonal' | null>(null);
  const [caffeineTransitionTick, setCaffeineTransitionTick] = useState(0);
  const handleSelectCaffeineLevelFilter = (next: 'todos' | CaffeineLevelFilterId) => {
    setSelectedCaffeineLevelFilter(next);
    setCaffeineTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('caffeine');
  };
  const handleSelectCaffeineIntensityFilter = (next: 'todos' | CaffeineIntensityFilterId) => {
    setSelectedCaffeineIntensityFilter(next);
    setCaffeineTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('caffeine');
  };
  const [selectedDishPairingFilter, setSelectedDishPairingFilter] = useState<
    'todos' | DishPairingFilterId
  >('todos');
  const [pairingTransitionTick, setPairingTransitionTick] = useState(0);
  const handleSelectDishPairingFilter = (next: 'todos' | DishPairingFilterId) => {
    setSelectedDishPairingFilter(next);
    setPairingTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('pairing');
  };
  const handleSelectCategory = (next: 'todos' | 'carnes' | 'pescados' | 'sobremesas' | 'digestivos') => {
    setSelectedCategory(next);
    setPairingTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('pairing');
  };
  const [curadoriaViewMode, setCuradoriaViewMode] = useState<'all' | 'charts' | 'cards'>('all');
  const [curadoriaViewTick, setCuradoriaViewTick] = useState(0);
  const handleSwitchCuradoriaViewMode = (nextMode: 'all' | 'charts' | 'cards') => {
    if (nextMode === curadoriaViewMode) return;
    setCuradoriaViewMode(nextMode);
    setCuradoriaViewTick((c) => c + 1);
    setCuradoriaCardAnimKind('view');
  };
  const initialMonthIdx = new Date().getMonth();
  const [seasonalSelectionMode, setSeasonalSelectionMode] = useState<'current' | 'season' | 'month'>('current');
  const [selectedSeasonalSeason, setSelectedSeasonalSeason] = useState<CuradoriaSeasonId>(() =>
    getSeasonForMonth(initialMonthIdx)
  );
  const [selectedSeasonalMonth, setSelectedSeasonalMonth] = useState<number>(initialMonthIdx);
  const [onlySeasonalRecommended, setOnlySeasonalRecommended] = useState<boolean>(false);
  const [seasonalTransitionTick, setSeasonalTransitionTick] = useState(0);
  const handleSelectSeasonalSeason = (seasonId: CuradoriaSeasonId) => {
    const seasonObj = CURADORIA_SEASONS.find((s) => s.id === seasonId) || CURADORIA_SEASONS[0];
    setSeasonalSelectionMode('season');
    setSelectedSeasonalSeason(seasonId);
    setSelectedSeasonalMonth((prev) =>
      seasonObj.months.includes(prev) ? prev : seasonObj.centerMonth
    );
    setSeasonalTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('seasonal');
    if (curadoriaViewMode === 'charts') {
      setCuradoriaViewMode('cards');
      setCuradoriaViewTick((c) => c + 1);
    }
  };
  const handleSelectSeasonalMonth = (monthIdx: number) => {
    const safeMonth = ((monthIdx % 12) + 12) % 12;
    setSeasonalSelectionMode('month');
    setSelectedSeasonalMonth(safeMonth);
    setSelectedSeasonalSeason(getSeasonForMonth(safeMonth));
    setSeasonalTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('seasonal');
    if (curadoriaViewMode === 'charts') {
      setCuradoriaViewMode('cards');
      setCuradoriaViewTick((c) => c + 1);
    }
  };
  const handleResetSeasonalPeriod = () => {
    const curM = new Date().getMonth();
    setSeasonalSelectionMode('current');
    setSelectedSeasonalMonth(curM);
    setSelectedSeasonalSeason(getSeasonForMonth(curM));
    setOnlySeasonalRecommended(false);
    setSeasonalTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('seasonal');
  };
  const handleToggleOnlySeasonalRecommended = () => {
    setOnlySeasonalRecommended((prev) => !prev);
    setSeasonalTransitionTick((c) => c + 1);
    setCuradoriaCardAnimKind('seasonal');
    if (curadoriaViewMode === 'charts') {
      setCuradoriaViewMode('cards');
      setCuradoriaViewTick((c) => c + 1);
    }
  };

  // Interactive 3D tilt & light sheen for catalog blend cards (respects reduced motion & fine pointers)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia?.('(pointer: fine)');
    if (reducedMotionQuery?.matches || (finePointerQuery && !finePointerQuery.matches)) return;

    let activeCard: HTMLElement | null = null;
    let rafId = 0;
    let pendingEvent: PointerEvent | null = null;

    const resetCard = (card: HTMLElement | null) => {
      if (!card) return;
      card.classList.remove('talcha-card-tilting');
      card.style.removeProperty('--talcha-tilt-x');
      card.style.removeProperty('--talcha-tilt-y');
      card.style.removeProperty('--talcha-glow-x');
      card.style.removeProperty('--talcha-glow-y');
      card.style.removeProperty('--talcha-pan-x');
    };

    const applyTilt = () => {
      rafId = 0;
      const ev = pendingEvent;
      pendingEvent = null;
      if (!ev || reducedMotionQuery?.matches) return;
      const target = ev.target instanceof Element ? ev.target : null;
      const card = target?.closest('.talcha-curadoria-blend-card') as HTMLElement | null;
      if (!card) {
        if (activeCard) {
          resetCard(activeCard);
          activeCard = null;
        }
        return;
      }
      if (activeCard && activeCard !== card) {
        resetCard(activeCard);
      }
      activeCard = card;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      const tiltX = ((0.5 - py) * 6.4).toFixed(2);
      const tiltY = ((px - 0.5) * 6.8).toFixed(2);
      const panX = ((0.5 - px) * 5.0).toFixed(2);
      card.classList.add('talcha-card-tilting');
      card.style.setProperty('--talcha-tilt-x', `${tiltX}deg`);
      card.style.setProperty('--talcha-tilt-y', `${tiltY}deg`);
      card.style.setProperty('--talcha-glow-x', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--talcha-glow-y', `${(py * 100).toFixed(1)}%`);
      card.style.setProperty('--talcha-pan-x', `${panX}px`);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') return;
      const target = ev.target instanceof Element ? ev.target : null;
      if (!target?.closest('.talcha-curadoria-blend-card')) {
        if (activeCard) {
          resetCard(activeCard);
          activeCard = null;
        }
        return;
      }
      pendingEvent = ev;
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyTilt);
      }
    };

    const onPointerOut = (ev: PointerEvent) => {
      if (!activeCard) return;
      const related = ev.relatedTarget instanceof Node ? ev.relatedTarget : null;
      if (!related || !activeCard.contains(related)) {
        resetCard(activeCard);
        activeCard = null;
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resetCard(activeCard);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', onPointerOut);
    };
  }, []);

  // Contact Form State
  const [leadForm, setLeadForm] = useState<LeadForm>({
    name: '',
    company: '',
    email: '',
    phone: '',
    city: 'São Paulo',
    segment: 'restaurante',
    interest: 'carta_completa',
    notes: '',
    contactPreference: 'whatsapp',
  });

  // Curator Editing State (Hydrated from Firestore cartas_cha + local Dica Pro persistence)
  const loadSavedCuratorDicas = (): Record<string, string> => {
    try {
      const raw = localStorage.getItem('talcha_curator_dicas_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (Object.keys(clean).length >= 20) break;
        const ck = String(k).trim().slice(0, 80);
        const cv = String(v ?? '').trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
        if (ck && cv) clean[ck] = cv;
      }
      return clean;
    } catch {
      return {};
    }
  };

  const persistCuratorDicasDraft = (dicas: Record<string, string>) => {
    try {
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(dicas || {})) {
        if (Object.keys(clean).length >= 20) break;
        const ck = String(k).trim().slice(0, 80);
        const cv = String(v ?? '').trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
        if (ck && cv) clean[ck] = cv;
      }
      localStorage.setItem('talcha_curator_dicas_v1', JSON.stringify(clean));
      (globalThis as Record<string, unknown>).__TALCHA_CURATOR_DRAFT__ = {
        dicasHarmonizacao: clean,
      };
      window.dispatchEvent(new CustomEvent('talcha_curator_dicas_updated', { detail: clean }));
    } catch {
      // Ignore storage quota errors
    }
  };

  const [editingCarta, setEditingCarta] = useState<HydratedCartaChaPayload | null>(null);
  const [curatorDraft, setCuratorDraft] = useState(() => ({
    nome: '',
    estabelecimento: '',
    segmento: 'restaurante',
    formatoServico: '',
    blendsText: '',
    observacoes: '',
    dicasHarmonizacao: loadSavedCuratorDicas(),
  }));
  const [savedDicaTeaId, setSavedDicaTeaId] = useState<string | null>(null);
  const [aiDicaLoadingId, setAiDicaLoadingId] = useState<string | null>(null);
  const [aiDicaError, setAiDicaError] = useState<{ id: string; message: string } | null>(null);
  const [savingCuratorEdit, setSavingCuratorEdit] = useState(false);
  const [curatorFeedback, setCuratorFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleUpdateDicaPro = (teaId: string, rawTip: string) => {
    const clipped = rawTip.slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
    setCuratorDraft((prev) => {
      const nextDicas = {
        ...(prev.dicasHarmonizacao || {}),
        [teaId]: clipped,
      };
      persistCuratorDicasDraft(nextDicas);
      return {
        ...prev,
        dicasHarmonizacao: nextDicas,
      };
    });
  };

  const handleSaveDicaProCard = (teaId: string) => {
    setCuratorDraft((prev) => {
      const trimmed = (prev.dicasHarmonizacao?.[teaId] || '')
        .trim()
        .slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
      const nextDicas = { ...(prev.dicasHarmonizacao || {}) };
      if (trimmed) {
        nextDicas[teaId] = trimmed;
      } else {
        delete nextDicas[teaId];
      }
      persistCuratorDicasDraft(nextDicas);
      return {
        ...prev,
        dicasHarmonizacao: nextDicas,
      };
    });
    setSavedDicaTeaId(teaId);
    window.setTimeout(() => {
      setSavedDicaTeaId((curr) => (curr === teaId ? null : curr));
    }, 2600);
  };

  const handleGenerateDicaProAi = async (tea: {
    id: string;
    name: string;
    categoryLabel: string;
    type: string;
    headline: string;
    pairings: string;
    ritual: string;
  }) => {
    if (aiDicaLoadingId === tea.id) return;
    setAiDicaLoadingId(tea.id);
    setAiDicaError((curr) => (curr?.id === tea.id ? null : curr));
    try {
      const response = await fetch('/api/gemini/blend-dica-pro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blendId: tea.id,
          name: tea.name,
          category: tea.categoryLabel,
          teaType: tea.type,
          profileHeadline: tea.headline,
          foodPairings: tea.pairings,
          ritual: tea.ritual,
          language: 'pt',
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.dicaPro) {
        throw new Error(
          typeof data?.error === 'string' && data.error.trim()
            ? data.error
            : 'Não foi possível gerar a Dica Pro com IA.'
        );
      }
      handleUpdateDicaPro(tea.id, String(data.dicaPro));
      setSavedDicaTeaId(tea.id);
      window.setTimeout(() => {
        setSavedDicaTeaId((curr) => (curr === tea.id ? null : curr));
      }, 2800);
    } catch (err: any) {
      setAiDicaError({
        id: tea.id,
        message: String(err?.message || 'Falha ao consultar a API Gemini.'),
      });
    } finally {
      setAiDicaLoadingId((curr) => (curr === tea.id ? null : curr));
    }
  };

  const handleLoadCartaInCurator = (carta?: HydratedCartaChaPayload) => {
    if (!carta) {
      setActiveTab('curadoria');
      document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const blendsList =
      Array.isArray(carta.blends) && carta.blends.length > 0
        ? carta.blends
        : Array.isArray(carta.customBlendIds)
        ? carta.customBlendIds
        : [];

    const nomeCarta = carta.nome || carta.cartaTitle || carta.name || '';
    const estabelecimentoCarta = carta.estabelecimento || carta.establishmentName || '';
    const segmentoCarta = carta.segmento || carta.businessType || 'restaurante';
    const formatoCarta = carta.formatoServico || carta.serviceFormat || '';
    const obsCarta = carta.observacoes || carta.menuHighlights || '';
    const rawDicas =
      carta.dicasHarmonizacao && typeof carta.dicasHarmonizacao === 'object'
        ? Object.fromEntries(
            Object.entries(carta.dicasHarmonizacao)
              .slice(0, 20)
              .map(([k, v]) => [String(k).slice(0, 80), String(v ?? '').slice(0, 180)])
              .filter(([k, v]) => k && v)
          )
        : {};

    setEditingCarta(carta);
    setCuratorDraft((prev) => ({
      nome: nomeCarta,
      estabelecimento: estabelecimentoCarta,
      segmento: segmentoCarta,
      formatoServico: formatoCarta,
      blendsText: blendsList.join(', '),
      observacoes: obsCarta,
      dicasHarmonizacao: {
        ...(prev.dicasHarmonizacao || {}),
        ...rawDicas,
      },
    }));
    setLeadForm((prev) => ({
      ...prev,
      company: estabelecimentoCarta || prev.company,
      segment: segmentoCarta || prev.segment,
      notes: obsCarta || prev.notes,
    }));
    setSearchQuery('');
    setSelectedCategory('todos');
    setCuratorFeedback({
      type: 'success',
      message: `Carta "${nomeCarta || carta.id}" carregada do Firestore para edição no Curador.`,
    });
    setActiveTab('curadoria');
    document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleToggleBlendInCuratorDraft = (blendName: string) => {
    const current = curatorDraft.blendsText
      .split(/[,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    const exists = current.some((b) => b.toLowerCase() === blendName.toLowerCase());
    const next = exists
      ? current.filter((b) => b.toLowerCase() !== blendName.toLowerCase())
      : [...current, blendName].slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLENDS);
    setCuratorDraft((prev) => ({ ...prev, blendsText: next.join(', ') }));
  };

  const handleSaveCuratorEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCarta) return;
    if (!firebaseUser) {
      setCuratorFeedback({
        type: 'error',
        message: 'Faça login com sua conta Google antes de salvar alterações no Firestore.',
      });
      return;
    }

    const nomeSanitized = curatorDraft.nome.trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_NOME_LEN);
    if (!nomeSanitized) {
      setCuratorFeedback({
        type: 'error',
        message: 'Informe o nome da carta de chá.',
      });
      return;
    }

    const isAdminUser = (firebaseUser.email || '').toLowerCase() === 'comercial4@talcha.com.br';
    if (editingCarta.statusProposta === 'aprovada' && !isAdminUser) {
      setCuratorFeedback({
        type: 'error',
        message: 'Propostas com status Aprovada não podem ser editadas diretamente pelo parceiro.',
      });
      return;
    }

    const blendsSanitized = curatorDraft.blendsText
      .split(/[,\n]+/)
      .map((item) => item.trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLEND_NAME_LEN))
      .filter(Boolean)
      .slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLENDS);

    const dicasSanitized: Record<string, string> = {};
    for (const [k, v] of Object.entries(curatorDraft.dicasHarmonizacao || {})) {
      if (Object.keys(dicasSanitized).length >= 20) break;
      const ck = String(k).trim().slice(0, 80);
      const cv = String(v ?? '').trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
      if (ck && cv) dicasSanitized[ck] = cv;
    }

    const payload = {
      nome: nomeSanitized,
      estabelecimento: curatorDraft.estabelecimento
        .trim()
        .slice(0, CARTA_CHA_CONSTRAINTS.MAX_ESTABELECIMENTO_LEN),
      segmento: (curatorDraft.segmento.trim() || 'restaurante').slice(
        0,
        CARTA_CHA_CONSTRAINTS.MAX_SEGMENTO_LEN
      ),
      formatoServico: curatorDraft.formatoServico
        .trim()
        .slice(0, CARTA_CHA_CONSTRAINTS.MAX_FORMATO_LEN),
      itensCount: Math.max(1, blendsSanitized.length || editingCarta.itensCount || 1),
      blends: blendsSanitized,
      dicasHarmonizacao: dicasSanitized,
      observacoes: curatorDraft.observacoes.trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_OBS_LEN),
      updatedAt: serverTimestamp(),
    };

    setSavingCuratorEdit(true);
    setCuratorFeedback(null);
    const docPath = `cartas_cha/${editingCarta.id}`;

    try {
      await updateDoc(doc(db, 'cartas_cha', editingCarta.id), payload);
      setEditingCarta((prev) => (prev ? { ...prev, ...payload, updatedAt: new Date() } : prev));
      setLeadForm((prev) => ({
        ...prev,
        company: payload.estabelecimento || prev.company,
        segment: payload.segmento || prev.segment,
        notes: payload.observacoes || prev.notes,
      }));
      window.dispatchEvent(new Event('talcha_dashboard_refresh'));
      setCuratorFeedback({
        type: 'success',
        message: 'Alterações salvas com sucesso no Firestore (cartas_cha).',
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      } catch (loggedErr: any) {
        setCuratorFeedback({
          type: 'error',
          message:
            loggedErr?.message?.includes('permission') || String(err).includes('permission')
              ? 'Sem permissão para atualizar esta carta no Firestore (verifique seu e-mail verificado ou status da proposta).'
              : 'Não foi possível salvar as alterações no Firestore. Tente novamente.',
        });
      }
    } finally {
      setSavingCuratorEdit(false);
    }
  };

  const handleShareCuratorCarta = async () => {
    if (sharingCuratorLink) return;
    setSharingCuratorLink(true);
    try {
      const blendsList = curatorDraft.blendsText
        .split(/[,\n]+/)
        .map((item) => item.trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLEND_NAME_LEN))
        .filter(Boolean)
        .slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLENDS);

      const dicasClean: Record<string, string> = {};
      for (const [k, v] of Object.entries(curatorDraft.dicasHarmonizacao || {})) {
        if (Object.keys(dicasClean).length >= 20) break;
        const ck = String(k).trim().slice(0, 80);
        const cv = String(v ?? '').trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
        if (ck && cv) dicasClean[ck] = cv;
      }

      const res = await publishSharedCarta({
        sourceCartaId: editingCarta?.id,
        nome:
          curatorDraft.nome.trim() ||
          editingCarta?.nome ||
          'Carta de Chás Especiais Talchá',
        estabelecimento: curatorDraft.estabelecimento.trim() || leadForm.company || '',
        segmento: curatorDraft.segmento.trim() || leadForm.segment || 'Restaurante',
        formatoServico: curatorDraft.formatoServico.trim() || 'Serviço de Salão',
        menuHighlights: curatorDraft.observacoes.trim() || leadForm.notes || '',
        blends: blendsList.length > 0 ? blendsList : ['Earl Grey Especial', 'Cherry Rose', 'Doce Amêndoa', 'Gengibre Fresh'],
        dicasHarmonizacao: dicasClean,
      });

      setCuratorShareResult({
        shareId: res.shareId,
        shareUrl: res.shareUrl,
        syncedToCloud: res.syncedToCloud,
      });

      if (res.copied) {
        setCopiedCuratorShare(true);
        setTimeout(() => setCopiedCuratorShare(false), 3000);
      }

      setCuratorFeedback({
        type: 'success',
        message: res.copied
          ? 'Link exclusivo gerado e copiado para a área de transferência!'
          : 'Link exclusivo gerado para visualização da equipe!',
      });
    } catch (err: any) {
      setCuratorFeedback({
        type: 'error',
        message: err?.message || 'Não foi possível gerar o link compartilhável.',
      });
    } finally {
      setSharingCuratorLink(false);
    }
  };

  const handleShareCatalogCartaWhatsApp = async () => {
    if (sharingWhatsAppCarta) return;
    setSharingWhatsAppCarta(true);
    try {
      const draftBlends = curatorDraft.blendsText
        .split(/[,\n]+/)
        .map((item) => item.trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLEND_NAME_LEN))
        .filter(Boolean);

      const fallbackBlends =
        draftBlends.length > 0
          ? draftBlends
          : filteredTeas.length > 0
          ? filteredTeas.slice(0, 6).map((t) => t.name)
          : ['Earl Grey Especial', 'Cherry Rose', 'Doce Amêndoa', 'Gengibre Fresh'];

      const selectedBlends = fallbackBlends.slice(0, CARTA_CHA_CONSTRAINTS.MAX_BLENDS);

      const dicasClean: Record<string, string> = {};
      for (const [k, v] of Object.entries(curatorDraft.dicasHarmonizacao || {})) {
        if (Object.keys(dicasClean).length >= 20) break;
        const ck = String(k).trim().slice(0, 80);
        const cv = String(v ?? '').trim().slice(0, CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN);
        if (ck && cv) dicasClean[ck] = cv;
      }

      const cartaTitle =
        curatorDraft.nome.trim() ||
        editingCarta?.nome ||
        'Carta de Chás Especiais Talchá';
      const venueName = (curatorDraft.estabelecimento.trim() || leadForm.company || '').trim();

      const res = await publishSharedCarta({
        sourceCartaId: editingCarta?.id,
        nome: cartaTitle,
        estabelecimento: venueName,
        segmento: curatorDraft.segmento.trim() || leadForm.segment || 'Restaurante',
        formatoServico: curatorDraft.formatoServico.trim() || 'Serviço de Salão',
        menuHighlights: curatorDraft.observacoes.trim() || leadForm.notes || '',
        blends: selectedBlends,
        dicasHarmonizacao: dicasClean,
        forceNewShareId: true,
      });

      const waMessage = [
        'Olá! Compartilho nossa Carta de Chás Especiais Talchá:',
        `*${cartaTitle}*${venueName ? ` (${venueName})` : ''}`,
        '',
        `Blends selecionados (${selectedBlends.length}): ${selectedBlends.join(', ')}`,
        '',
        'Acesse o link único da carta com notas sensoriais, ritual de preparo e dicas de harmonização:',
        res.shareUrl,
      ].join('\n');

      const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

      setWhatsAppCartaShareState({
        shareUrl: res.shareUrl,
        whatsappUrl,
        copied: res.copied,
        syncedToCloud: res.syncedToCloud,
      });

      try {
        const tmpAnchor = document.createElement('a');
        tmpAnchor.href = whatsappUrl;
        tmpAnchor.target = '_blank';
        tmpAnchor.rel = 'noopener noreferrer';
        tmpAnchor.style.display = 'none';
        document.body.appendChild(tmpAnchor);
        tmpAnchor.click();
        document.body.removeChild(tmpAnchor);
      } catch {
        // Confirmation banner provides a direct fallback link
      }
    } catch (err: any) {
      setWhatsAppCartaShareState({
        shareUrl: '',
        whatsappUrl: '',
        copied: false,
        syncedToCloud: false,
        error: err?.message || 'Não foi possível gerar o link único da carta.',
      });
    } finally {
      setSharingWhatsAppCarta(false);
    }
  };

  // Track window scroll for elevated navbar shadow
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Theme Sync
  useEffect(() => {
    if (themeMode === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.style.colorScheme = 'dark';
    } else if (themeMode === 'light') {
      document.documentElement.classList.remove('dark');
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.style.colorScheme = 'light';
    } else {
      const hour = new Date().getHours();
      const isNight = hour < 6 || hour >= 18;
      if (isNight) {
        document.documentElement.classList.add('dark');
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.style.colorScheme = 'light';
      }
    }
  }, [themeMode]);

  // Commercial WhatsApp Link Helper
  const getWhatsAppUrl = (message?: string) => {
    const text = message || `Olá! Vim através da Talchápidia B2B e gostaria de conversar sobre a carta de chás para o meu estabelecimento.`;
    return `https://wa.me/5511925963961?text=${encodeURIComponent(text)}`;
  };

  // Handle Lead Form Submission
  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const storedLogo = typeof localStorage !== 'undefined' ? localStorage.getItem('talcha_carta_client_logo') : null;
    try {
      await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...leadForm,
          logoUrl: leadForm.logoUrl || storedLogo,
          source: 'Talchápidia Header Nav',
          createdAt: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.warn('Lead save fallback:', err);
    }
    setContactSubmitted(true);
  };

  // Calculations
  const cupsPerMonth = dailyCups * 30;
  const monthlyRevenue = cupsPerMonth * cupSalePrice;
  const monthlyCost = cupsPerMonth * costPerCup;
  const monthlyProfit = monthlyRevenue - monthlyCost;
  const marginPercentage = Math.round(((cupSalePrice - costPerCup) / cupSalePrice) * 100);

  // Event Calculations (approx 250ml per cup, 2 cups per guest)
  const totalLiters = Math.round((guestsCount * 0.4));
  const gramsNeeded = Math.round(totalLiters * 12);
  const tinsNeeded = Math.ceil(gramsNeeded / 100);

  // Core Teas Data for Curadoria
  const curatedTeas = [
    {
      id: 'earl-grey',
      name: 'Earl Grey Especial',
      category: 'carnes',
      categoryLabel: 'Carnes Nobres & Massas',
      type: 'Chá Preto do Ceilão',
      caffeine: 'com cafeína',
      intensity: 4,
      headline: 'Encorpado com óleo natural de bergamota prensada a frio',
      pairings: 'Carnes grelhadas, risotos densos, cordeiro, queijos curados e sobremesas de cacau 70%.',
      ritual: '95°C · 3-4 min · Infusor Vapt Vupt',
      image: '/assets/creamearlgrey-yC8DmIAI.jpg',
      badge: 'Campeão de Vendas B2B',
    },
    {
      id: 'cherry-rose',
      name: 'Cherry Rose',
      category: 'pescados',
      categoryLabel: 'Pescados & Frutos do Mar',
      type: 'Chá Verde Japonês & Flor de Cerejeira',
      caffeine: 'cafeína moderada',
      intensity: 2,
      headline: 'Frescor vegetal de alta altitude com pétalas de rosas silvestres',
      pairings: 'Sushi, robata de salmão, ceviches peruanos, ostras e saladas com cítricos.',
      ritual: '75°C · 2-3 min · Copo de vidro duplo',
      image: '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
      badge: 'Harmonização de Estrela',
    },
    {
      id: 'doce-amendoa',
      name: 'Doce Amêndoa',
      category: 'sobremesas',
      categoryLabel: 'Sobremesas & Confeitaria',
      type: 'Infusão Nobre sem Cafeína',
      caffeine: 'sem cafeína',
      intensity: 3,
      headline: 'Maçã assada, amêndoas caramelizadas, canela e beterraba natural',
      pairings: 'Tortas quentes de maçã, fondues, pudim de leite, waffles e sobremesas com sorvete.',
      ritual: '100°C · 5-8 min · Xícara transparente',
      image: '/assets/doceamendoa-BlMYaqBT.jpg',
      badge: 'Aroma Inesquecível',
    },
    {
      id: 'gengibre-fresh',
      name: 'Gengibre Fresh',
      category: 'digestivos',
      categoryLabel: 'Digestivos & Refrescantes',
      type: 'Infusão Herbal Digestiva',
      caffeine: 'sem cafeína',
      intensity: 3,
      headline: 'Gengibre aromático, capim-limão, hortelã e pimenta-rosa',
      pairings: 'Pós-refeição, culinária asiática picante, ceviches e drinks contemporâneos sem álcool.',
      ritual: '100°C · 5-6 min · Serviço quente ou com gelo',
      image: '/assets/infusaofrescor-DEKs3cbB.jpg',
      badge: 'Pós-Refeição Essencial',
    },
    {
      id: 'long-foco',
      name: 'Foco · Chá Verde & Ginkgo',
      category: 'pescados',
      categoryLabel: 'Pescados & Menu Executivo',
      type: 'Chá Verde da China & Ginkgo Biloba',
      caffeine: 'com cafeína',
      intensity: 3,
      headline: 'Folha tradicional chinesa com alecrim fresco, ginkgo e toque cítrico de limão',
      pairings: 'Tataki de atum, grelhados leves, salas de reunião, coworking e brunch executivo.',
      ritual: '80°C · 3 min · Extração suave de alta clareza',
      image: '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
      badge: 'Clareza & Foco B2B',
    },
    {
      id: 'rooibos-equilibrio',
      name: 'Rooibos Equilíbrio',
      category: 'digestivos',
      categoryLabel: 'Digestivos & Pós-Refeição',
      type: 'Rooibos da África do Sul, Menta & Erva-Doce',
      caffeine: 'sem cafeína',
      intensity: 2,
      headline: 'Infusão sul-africana aveludada de Cederberg, livre de taninos e amargor',
      pairings: 'Massas, risotos cremosos, queijos de média cura e finalização de menu degustação.',
      ritual: '100°C · 5 min · Copo de vidro duplo',
      image: '/assets/infusao-calmaria-talcha-DcWxjR94.jpg',
      badge: 'Digestivo Sul-Africano',
    },
  ];

  const filteredTeas = curatedTeas.filter((tea) => {
    const matchesCategory = selectedCategory === 'todos' || tea.category === selectedCategory;
    const matchesCountry = matchesCountryOriginFilter(tea, selectedCountryFilter);
    const matchesLeafType = matchesLeafTypeFilter(tea, selectedLeafTypeFilter);
    const matchesIntensity = matchesCaffeineIntensityFilter(tea, selectedCaffeineIntensityFilter);
    const matchesCaffeineLevel = matchesCaffeineLevelFilter(tea, selectedCaffeineLevelFilter);
    const matchesDishPairing = matchesDishPairingFilter(tea, selectedDishPairingFilter);
    const originMeta = resolveBlendOriginLeaf(tea, 'pt');
    const intensityMeta = resolveBlendCaffeineIntensity(tea, 'pt');
    const dishMeta = resolveBlendDishPairings(tea, 'pt');
    const norm = (v: string) =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
    const q = norm(searchQuery);
    const matchesSearch =
      !q ||
      norm(tea.name).includes(q) ||
      norm(tea.pairings).includes(q) ||
      norm(tea.type).includes(q) ||
      norm(tea.headline).includes(q) ||
      norm(tea.categoryLabel).includes(q) ||
      norm(originMeta.countryLabel).includes(q) ||
      norm(originMeta.leafLabel).includes(q) ||
      norm(originMeta.leafTypeLabel).includes(q) ||
      norm(originMeta.searchKeywords).includes(q) ||
      norm(intensityMeta.intensityLabel).includes(q) ||
      norm(intensityMeta.caffeineLabel).includes(q) ||
      norm(intensityMeta.searchKeywords).includes(q) ||
      norm(dishMeta.dishSummary).includes(q) ||
      norm(dishMeta.searchKeywords).includes(q);
    return (
      matchesCategory &&
      matchesCountry &&
      matchesLeafType &&
      matchesIntensity &&
      matchesCaffeineLevel &&
      matchesDishPairing &&
      matchesSearch
    );
  });

  const [exportedSelectionState, setExportedSelectionState] = useState<{
    count: number;
    format: SpreadsheetFormat;
  } | null>(null);
  const [seasonalWindows, setSeasonalWindows] = useState<SeasonalBlendWindow[]>(() =>
    Array.isArray((globalThis as any).__TALCHA_SEASONAL_WINDOWS__)
      ? (globalThis as any).__TALCHA_SEASONAL_WINDOWS__
      : []
  );

  useEffect(() => {
    const unsub = subscribeSeasonalCatalog(curatedTeas, (windows) => {
      setSeasonalWindows(windows);
    });
    return () => {
      try {
        unsub?.();
      } catch {}
    };
  }, []);

  const currentMonthIndex = new Date().getMonth();
  const SEASONAL_MONTH_NAMES_PT = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const SEASONAL_MONTH_SHORT_PT = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const getTeaSeasonalEvaluation = (teaItem: (typeof curatedTeas)[number]) => {
    const slug = (v: string) =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const idSlug = slug(teaItem.id);
    const nameSlug = slug(teaItem.name);
    const win = seasonalWindows.find(
      (w) => slug(w.blendId) === idSlug || slug(w.blendName) === nameSlug
    );
    const selection =
      seasonalSelectionMode === 'season'
        ? ({ mode: 'season', seasonId: selectedSeasonalSeason } as const)
        : ({ mode: seasonalSelectionMode, monthIndex: selectedSeasonalMonth } as const);
    return matchesBlendSeasonalPeriod(
      teaItem,
      win,
      selection,
      language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt'
    );
  };
  const isTeaSeasonalCurrentMonth = (teaItem: (typeof curatedTeas)[number]): boolean =>
    getTeaSeasonalEvaluation(teaItem).isRecommended;

  const isSeasonalHighlightActive = seasonalSelectionMode !== 'current' || onlySeasonalRecommended;
  const activeSeasonOption =
    CURADORIA_SEASONS.find((s) => s.id === selectedSeasonalSeason) || CURADORIA_SEASONS[0];
  const activeSeasonalPeriodFullLabel =
    seasonalSelectionMode === 'season'
      ? `${activeSeasonOption.labelPt} (${activeSeasonOption.rangePt})`
      : `${SEASONAL_MONTH_NAMES_PT[selectedSeasonalMonth]} · ${activeSeasonOption.labelPt}`;
  const activeSeasonalPeriodShortLabel =
    seasonalSelectionMode === 'season'
      ? activeSeasonOption.labelPt
      : SEASONAL_MONTH_SHORT_PT[selectedSeasonalMonth];
  const recommendedSeasonalCount = filteredTeas.filter((t) =>
    getTeaSeasonalEvaluation(t).isRecommended
  ).length;
  const displayedTeas = (() => {
    const base = onlySeasonalRecommended
      ? filteredTeas.filter((t) => getTeaSeasonalEvaluation(t).isRecommended)
      : filteredTeas;
    if (!isSeasonalHighlightActive) return base;
    return [...base].sort((a, b) => {
      const recA = getTeaSeasonalEvaluation(a).isRecommended ? 1 : 0;
      const recB = getTeaSeasonalEvaluation(b).isRecommended ? 1 : 0;
      return recB - recA;
    });
  })();

  const handleExportFilteredSelection = (format: SpreadsheetFormat = 'csv') => {
    if (filteredTeas.length === 0) return;

    const selectedInCartaSet = new Set(
      curatorDraft.blendsText
        .split(/[,\n]+/)
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
    );

    const catSlug =
      selectedCategory !== 'todos'
        ? selectedCategory
        : selectedCountryFilter !== 'todos'
          ? selectedCountryFilter
          : selectedLeafTypeFilter !== 'todos'
            ? selectedLeafTypeFilter
            : selectedCaffeineLevelFilter !== 'todos'
              ? selectedCaffeineLevelFilter
              : selectedCaffeineIntensityFilter !== 'todos'
                ? selectedCaffeineIntensityFilter
                : selectedDishPairingFilter !== 'todos'
                  ? selectedDishPairingFilter
                  : '';

    const rows = filteredTeas.map((tea) => {
      const tip =
        curatorDraft.dicasHarmonizacao?.[tea.id] ||
        curatorDraft.dicasHarmonizacao?.[tea.name] ||
        '';
      const inCarta = selectedInCartaSet.has(tea.name.toLowerCase()) ? 'Sim' : 'Não';
      const originMeta = resolveBlendOriginLeaf(tea, 'pt');
      const intensityMeta = resolveBlendCaffeineIntensity(tea, 'pt');
      const terroirMeta = resolveBlendTerroirDetails(tea, 'pt');
      return {
        id: tea.id,
        name: tea.name,
        line: 'Curadoria Talchá',
        category: tea.categoryLabel,
        originCountry: originMeta.countryLabel,
        leafType: tea.type || originMeta.leafLabel,
        exactOrigin: terroirMeta.exactOrigin,
        harvestAltitude: terroirMeta.harvestAltitude,
        sensoryProfile: tea.headline,
        caffeine: intensityMeta.caffeineLabel,
        intensity: intensityMeta.intensityLabel,
        keyIngredient: tea.badge,
        ingredients: '',
        benefits: '',
        tempC: '',
        infusionTime: '',
        servingNote: tea.ritual,
        pairings: tea.pairings,
        serviceFormats: '',
        certifications: '',
        selectedInCarta: inCarta,
        proTip: tip,
      };
    });

    exportCuradoriaSpreadsheet({
      rows,
      format,
      language: 'pt',
      filterSlug: catSlug,
      filterLabel: catSlug || 'Catálogo Completo',
    });

    const count = filteredTeas.length;
    setExportedSelectionState({ count, format });
    window.setTimeout(() => {
      setExportedSelectionState((curr) =>
        curr && curr.count === count && curr.format === format ? null : curr
      );
    }, 3200);
  };

  const [downloadingCarta, setDownloadingCarta] = useState(false);
  const [exportingFinancialPdf, setExportingFinancialPdf] = useState(false);
  const [exportedFinancialPdfDone, setExportedFinancialPdfDone] = useState(false);
  const [watermarkText, setWatermarkText] = useState<string>(() => {
    if (typeof localStorage === 'undefined') return 'Talchá B2B Oficial';
    try {
      const saved = localStorage.getItem('talcha_carta_watermark_text');
      if (saved !== null) return saved;
    } catch {}
    return 'Talchá B2B Oficial';
  });
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(() => {
    if (typeof localStorage === 'undefined') return 0.06;
    try {
      const savedOp = localStorage.getItem('talcha_carta_watermark_opacity');
      if (savedOp !== null && savedOp !== '') {
        const parsed = parseFloat(savedOp);
        if (Number.isFinite(parsed)) return Math.max(0, Math.min(0.25, parsed));
      }
    } catch {}
    return 0.06;
  });

  const updateCartaWatermark = (nextText: string, nextOpacity: number) => {
    const clamped = Math.max(0, Math.min(0.25, Number.isFinite(nextOpacity) ? nextOpacity : 0.06));
    setWatermarkText(nextText);
    setWatermarkOpacity(clamped);
    try {
      localStorage.setItem('talcha_carta_watermark_text', nextText);
      localStorage.setItem('talcha_carta_watermark_opacity', String(clamped));
      window.dispatchEvent(
        new CustomEvent('talcha_watermark_updated', {
          detail: { text: nextText, opacity: clamped },
        })
      );
    } catch {}
  };

  useEffect(() => {
    const syncWm = (ev?: Event) => {
      const customEv = ev as CustomEvent<{ text?: string; opacity?: number }>;
      if (customEv?.detail && typeof customEv.detail === 'object') {
        if (typeof customEv.detail.text === 'string') setWatermarkText(customEv.detail.text);
        if (typeof customEv.detail.opacity === 'number' && Number.isFinite(customEv.detail.opacity)) {
          setWatermarkOpacity(Math.max(0, Math.min(0.25, customEv.detail.opacity)));
        }
      }
    };
    window.addEventListener('talcha_watermark_updated', syncWm);
    return () => window.removeEventListener('talcha_watermark_updated', syncWm);
  }, []);

  const handleExportCompleteFinancialPdf = async () => {
    if (exportingFinancialPdf) return;
    setExportingFinancialPdf(true);
    try {
      const storedLogo =
        typeof localStorage !== 'undefined' ? localStorage.getItem('talcha_carta_client_logo') : null;
      const venueName =
        leadForm.company.trim() || curatorDraft.estabelecimento.trim() || 'Estabelecimento Parceiro';
      const businessSeg =
        curatorDraft.segmento.trim() || leadForm.segment || editingCarta?.segmento || 'Alta Gastronomia';
      const draftNames = curatorDraft.blendsText
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const selectedTeasForPdf =
        draftNames.length > 0
          ? draftNames.map((name) => {
              const matched = curatedTeas.find(
                (t) => t.name.toLowerCase() === name.toLowerCase() || t.id.toLowerCase() === name.toLowerCase()
              );
              return (
                matched || {
                  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  name,
                  category: 'especiais',
                  categoryLabel: 'Seleção Curada',
                  type: 'Blend Especial Talchá',
                  caffeine: 'natural',
                  headline: 'Blend selecionado sob medida para a carta do estabelecimento.',
                  pairings: 'Harmonização personalizada conforme perfil gastronômico.',
                  ritual: '90-95°C · 3-4 min · Infusor Vapt Vupt',
                }
              );
            })
          : curatedTeas;

      const mergedDicas: Record<string, string> = {
        ...(editingCarta?.dicasHarmonizacao || {}),
        ...(curatorDraft.dicasHarmonizacao || {}),
      };

      await exportFinancialSummaryAndCartaPdf({
        establishmentName: venueName,
        businessType: businessSeg,
        serviceFormat: curatorDraft.formatoServico.trim() || 'Serviço de Salão & Vapt Vupt',
        menuTitle: curatorDraft.nome.trim() || editingCarta?.nome || 'Carta de Chás & Infusões Especiais',
        menuSubtitle: 'Curadoria Gastronômica B2B · Padrão de Serviço Vapt Vupt',
        sommelierIntro:
          curatorDraft.observacoes.trim() ||
          'Seleção autoral de blends em folhas nobres com alto giro de salão, margem bruta superior a 85% e serviço padronizado em até 4 minutos.',
        showPrices: true,
        salePrice: cupSalePrice,
        costPerCup,
        cupsPerDay: dailyCups,
        daysPerMonth: 30,
        monthlyCups: cupsPerMonth,
        monthlyRevenue,
        monthlyCost,
        monthlyProfit,
        annualProfit: monthlyProfit * 12,
        eventSummary: {
          guestsCount,
          eventType:
            eventType === 'ambos'
              ? 'Chá Quente & Gelado'
              : eventType === 'quente'
                ? 'Apenas Chá Quente'
                : 'Chá Gelado / Welcome Drink',
          totalLiters,
          tinsNeeded,
        },
        teas: selectedTeasForPdf,
        dicasHarmonizacao: mergedDicas,
        language,
        clientLogoDataUrl: leadForm.logoUrl || storedLogo || null,
        watermarkText,
        watermarkOpacity,
        jsPDFCtor: jsPDF,
      });

      setExportedFinancialPdfDone(true);
      window.setTimeout(() => setExportedFinancialPdfDone(false), 3200);
    } catch (err) {
      console.error('Erro ao exportar Resumo Financeiro + Carta em PDF:', err);
    } finally {
      setExportingFinancialPdf(false);
    }
  };

  const handleDownloadCartaPdf = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setDownloadingCarta(true);
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const venueName = leadForm.company.trim() || 'Estabelecimento Parceiro';
      const logo = leadForm.logoUrl || (typeof localStorage !== 'undefined' ? localStorage.getItem('talcha_carta_client_logo') : null);

      // Page background: Ivory #FAF8F5
      doc.setFillColor(250, 248, 245);
      doc.rect(0, 0, 210, 297, 'F');

      // Top Ribbon (Burgundy #8B2635 & Gold #C68A36)
      doc.setFillColor(139, 38, 53);
      doc.rect(0, 0, 210, 4.5, 'F');
      doc.setFillColor(198, 138, 54);
      doc.rect(0, 4.5, 210, 0.8, 'F');

      // Header Emblem & Brand
      const startY = 14;
      doc.setFillColor(139, 38, 53);
      doc.circle(18.5, startY + 4.5, 4.5, 'F');
      doc.setDrawColor(198, 138, 54);
      doc.setLineWidth(0.3);
      doc.circle(18.5, startY + 4.5, 5.1, 'S');

      // Talchá Title
      doc.setFont('times', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(139, 38, 53);
      doc.text('talchá', 26, startY + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(198, 138, 54);
      doc.text('·  CHÁS ESPECIAIS & ALTA GASTRONOMIA', 47, startY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(102, 96, 86);
      doc.text('Chás Especiais de Origem · Desde 2010 · Curadoria Oficial B2B', 26, startY + 9);

      // Official Badge
      doc.setFillColor(139, 38, 53);
      doc.roundedRect(144, startY - 1, 52, 6.5, 1.2, 1.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(255, 255, 255);
      doc.text('DOCUMENTO OFICIAL B2B', 170, startY + 3.3, { align: 'center' });

      // Venue Co-branding Card
      let y = startY + 18;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(14, y, 182, 22, 2, 2, 'F');
      doc.setDrawColor(226, 218, 206);
      doc.setLineWidth(0.3);
      doc.roundedRect(14, y, 182, 22, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(139, 38, 53);
      doc.text(
        logo ? 'ESTABELECIMENTO PARCEIRO · CO-BRANDING OFICIAL' : 'ESTABELECIMENTO PARCEIRO',
        18,
        y + 5
      );

      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(30, 27, 24);
      doc.text(venueName.toUpperCase(), 18, y + 10.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(102, 96, 86);
      doc.text('Curadoria Gastronômica Personalizada · Padrão de Serviço Vapt Vupt', 18, y + 16);

      // Client Logo in Co-Branding Box
      if (logo) {
        try {
          doc.setFillColor(255, 255, 255);
          doc.roundedRect(151, y + 2, 42, 18, 1.2, 1.2, 'F');
          doc.setDrawColor(198, 138, 54);
          doc.setLineWidth(0.35);
          doc.roundedRect(151, y + 2, 42, 18, 1.2, 1.2, 'S');

          const format = logo.indexOf('image/png') !== -1 ? 'PNG' : 'JPEG';
          doc.addImage(logo, format, 153, y + 3, 38, 16, undefined, 'FAST');
        } catch (err) {
          console.warn('Could not render logo in PDF:', err);
        }
      }

      // Selected Teas Section
      y += 28;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(139, 38, 53);
      doc.text('BLENDS NOBRES SELECIONADOS PARA A CARTA DE SALÃO', 14, y);

      y += 5;
      const dicasSource = {
        ...(editingCarta?.dicasHarmonizacao || {}),
        ...(curatorDraft.dicasHarmonizacao || {}),
      };
      const resolveTip = (id: string, name: string): string => {
        if (dicasSource[id]?.trim()) return dicasSource[id].trim();
        if (dicasSource[name]?.trim()) return dicasSource[name].trim();
        const idL = id.toLowerCase();
        const nameL = name.toLowerCase();
        for (const [k, v] of Object.entries(dicasSource)) {
          if (!v?.trim()) continue;
          const kl = k.trim().toLowerCase();
          if (kl === idL || kl === nameL) return v.trim();
        }
        return '';
      };

      curatedTeas.forEach((tea) => {
        const customTip = resolveTip(tea.id, tea.name);
        const sideLines = customTip ? doc.splitTextToSize(customTip, 56).slice(0, 3) : [];
        const cardHeight = customTip ? Math.max(30, 17 + sideLines.length * 3.5) : 28;
        if (y + cardHeight > 278) {
          doc.addPage();
          y = 20;
        }

        doc.setFillColor(255, 255, 255);
        doc.roundedRect(14, y, 182, cardHeight, 1.5, 1.5, 'F');
        doc.setDrawColor(226, 218, 206);
        doc.setLineWidth(0.3);
        doc.roundedRect(14, y, 182, cardHeight, 1.5, 1.5, 'S');

        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(139, 38, 53);
        doc.text(tea.name, 18, y + 6);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(102, 96, 86);
        doc.text(tea.type, 18, y + 10.5);

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(30, 27, 24);
        const headlineLines = doc.splitTextToSize(`"${tea.headline}"`, 108);
        doc.text(headlineLines[0] || `"${tea.headline}"`, 18, y + 15.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(198, 138, 54);
        doc.text('Harmonização: ', 18, y + 20.5);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50, 45, 40);
        const splitPairings = doc.splitTextToSize(tea.pairings, 90);
        doc.text(splitPairings[0] || '', 36, y + 20.5);

        // Lateral right-side box beside the blend (Dica de Harmonização + Ritual)
        doc.setFillColor(247, 241, 232);
        doc.roundedRect(130, y + 3, 62, cardHeight - 6, 1.2, 1.2, 'F');
        doc.setDrawColor(229, 218, 203);
        doc.setLineWidth(0.25);
        doc.roundedRect(130, y + 3, 62, cardHeight - 6, 1.2, 1.2, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(46, 107, 52);
        doc.text(`✓ ${tea.ritual}`, 161, y + 7.5, { align: 'center' });

        if (customTip) {
          doc.setDrawColor(198, 138, 54);
          doc.setLineWidth(0.2);
          doc.line(133, y + 9.5, 189, y + 9.5);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.2);
          doc.setTextColor(139, 38, 53);
          doc.text('DICA PRO · HARMONIZAÇÃO', 133, y + 13);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.6);
          doc.setTextColor(30, 27, 24);
          doc.text(sideLines, 133, y + 16.5);
        }

        y += cardHeight + 3;
      });

      // Footer
      doc.setDrawColor(226, 218, 206);
      doc.setLineWidth(0.3);
      doc.line(14, 285, 196, 285);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(102, 96, 86);
      doc.text('Talchá Chás Especiais B2B · comercial4@talcha.com.br · (11) 92596-3961 · www.talcha.com.br', 14, 289.5);
      doc.setFont('helvetica', 'bold');
      doc.text('Página 1 de 1', 196, 289.5, { align: 'right' });

      // Customizable Diagonal Full-Page Watermark
      const drawOfficialWatermark = () => {
        const cleanLabel = watermarkText.trim().slice(0, 48);
        const op = Math.max(0, Math.min(0.3, watermarkOpacity));
        if (!cleanLabel || op <= 0.001) return;

        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const pageCount =
          typeof doc.getNumberOfPages === 'function'
            ? doc.getNumberOfPages()
            : 1;
        const anyDoc = doc as unknown as {
          GState?: new (params: { opacity: number }) => unknown;
          setGState?: (state: unknown) => void;
          saveGraphicsState?: () => void;
          restoreGraphicsState?: () => void;
        };
        const hasGState =
          typeof anyDoc.GState === 'function' && typeof anyDoc.setGState === 'function';

        const len = cleanLabel.length;
        const fontSize = len <= 18 ? 22 : Math.max(11, Math.min(21, Math.round((22 * 18) / len)));
        const stepX = len <= 18 ? 76 : Math.min(118, Math.max(78, Math.round(len * 3.9)));
        const stepY = 58;

        for (let pg = 1; pg <= pageCount; pg += 1) {
          doc.setPage(pg);
          if (typeof anyDoc.saveGraphicsState === 'function') {
            anyDoc.saveGraphicsState();
          }
          if (hasGState && anyDoc.GState && anyDoc.setGState) {
            anyDoc.setGState(new anyDoc.GState({ opacity: op }));
            doc.setTextColor(139, 38, 53);
          } else {
            const blend = Math.max(0.02, Math.min(0.45, op * 1.4));
            doc.setTextColor(
              Math.round(250 + (139 - 250) * blend),
              Math.round(248 + (38 - 248) * blend),
              Math.round(245 + (53 - 245) * blend)
            );
          }

          doc.setFont('times', 'bold');
          doc.setFontSize(fontSize);

          for (let row = 0, wy = 24; wy < pageHeight + 25; row += 1, wy += stepY) {
            const xShift = row % 2 === 0 ? 0 : stepX * 0.5;
            for (let wx = -15 + xShift; wx < pageWidth + 35; wx += stepX) {
              doc.text(cleanLabel, wx, wy, {
                angle: 35,
                align: 'center',
              });
            }
          }

          if (typeof anyDoc.restoreGraphicsState === 'function') {
            anyDoc.restoreGraphicsState();
          }
        }
      };

      drawOfficialWatermark();

      const fileName = `Talcha_Carta_de_Chas_${venueName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      doc.save(fileName);
    } catch (err) {
      console.error('Error downloading carta PDF:', err);
    } finally {
      setDownloadingCarta(false);
    }
  };

  if (sharedCartaId) {
    return (
      <SharedCartaViewer
        shareId={sharedCartaId}
        onClose={() => {
          clearShareIdFromUrl();
          setSharedCartaId(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1E1B18] font-sans antialiased selection:bg-[#EBE4D8] selection:text-[#173322]">
      {/* ─────────────────────────────────────────────────────────────────────────────
          CABEÇALHO OFICIAL TALCHAPIDIA (100% IDENTICAL TO REFERENCE PROJECT)
      ───────────────────────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 w-full bg-[#FAF7F2]/95 dark:bg-[#111A15]/95 backdrop-blur-md border-b border-[#EBE4D8] dark:border-[#243328] transition-colors duration-200 pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6">
          <div className="flex items-center justify-between h-14 sm:h-20 gap-2 lg:gap-3">
            {/* 1. BRAND LOGO (TALCHAPIDIA WITH TEACUP ICON) */}
            <div
              onClick={() => {
                setActiveTab('curador');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group shrink-0 min-h-[44px] py-1 select-none"
              id="brand-home-link"
            >
              {/* Circular Emblem with Teacup SVG */}
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] flex items-center justify-center p-1.5 sm:p-2 shadow-xs transition-transform group-hover:scale-105 shrink-0">
                <svg
                  viewBox="0 0 100 80"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5 stroke-white dark:stroke-[#1E1B18] stroke-[5]"
                >
                  <path
                    d="M 12 18 L 88 18 C 84 55, 66 70, 50 70 C 34 70, 16 55, 12 18 Z"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 50 64 C 40 50, 42 34, 52 26 C 62 38, 58 56, 50 64 Z"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Brand Typography */}
              <div className="shrink-0 text-left">
                <span className="font-serif-editorial text-lg sm:text-xl xl:text-2xl font-bold tracking-tight text-[#1E1B18] dark:text-[#FAF8F5] block leading-none">
                  Talchápidia
                </span>
                <p className="text-[9px] xl:text-[10px] uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] font-medium hidden sm:block mt-0.5 leading-none whitespace-nowrap">
                  Guia Sensorial B2B
                </p>
              </div>
            </div>

            {/* 2. PILL NAVIGATION BAR */}
            <nav className="hidden lg:flex items-center gap-0.5 bg-[#F3ECE1]/70 dark:bg-[#1F1C18]/90 p-1 rounded-full border border-[#E5DDD0] dark:border-[#332D26] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('curador');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-medium transition-all min-h-[34px] flex items-center shrink-0 cursor-pointer ${
                  activeTab === 'curador' || activeTab === 'curadoria'
                    ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-[#FAF8F5] shadow-xs font-semibold'
                    : 'text-[#5C564D] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
                id="nav-curador"
              >
                <span className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 shrink-0 text-[#8B2635] dark:text-[#E88E9B]" />
                  <span className="whitespace-nowrap">Curador</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('carta');
                  setContactSubmitted(false);
                  setContactModalOpen(true);
                }}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-medium transition-all min-h-[34px] flex items-center shrink-0 cursor-pointer ${
                  activeTab === 'carta'
                    ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-[#FAF8F5] shadow-xs font-semibold'
                    : 'text-[#5C564D] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
                id="nav-carta"
              >
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 shrink-0 text-[#2E6B34] dark:text-[#6FD47B]" />
                  <span className="whitespace-nowrap">Carta B2B</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('infusao');
                  document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-medium transition-all min-h-[34px] flex items-center shrink-0 cursor-pointer ${
                  activeTab === 'infusao'
                    ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-[#FAF8F5] shadow-xs font-semibold'
                    : 'text-[#5C564D] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
                id="nav-infusao"
              >
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-[#B87333] dark:text-[#E5A967]" />
                  <span className="whitespace-nowrap">Infusão</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('catalogo');
                  document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-medium transition-all min-h-[34px] flex items-center shrink-0 cursor-pointer ${
                  activeTab === 'catalogo'
                    ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-[#FAF8F5] shadow-xs font-semibold'
                    : 'text-[#5C564D] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
                id="nav-catalogo"
              >
                <span className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#706B63] dark:text-[#C4BCB1]" />
                  <span className="whitespace-nowrap">Catálogo</span>
                </span>
              </button>

              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('dashboard');
                    document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-medium transition-all min-h-[34px] flex items-center shrink-0 cursor-pointer ${
                    activeTab === 'dashboard'
                      ? 'bg-white dark:bg-[#2B2620] text-[#8B2635] dark:text-[#F3D78E] shadow-xs font-semibold'
                      : 'text-[#5C564D] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                  id="nav-dashboard"
                >
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2E6B34] dark:bg-[#6FD47B] shrink-0" />
                    <LayoutDashboard className="w-3.5 h-3.5 shrink-0 text-[#8B2635] dark:text-[#F3D78E]" />
                    <span className="whitespace-nowrap">Dashboard</span>
                  </span>
                </button>
              )}

              {/* 'Mais' Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMaisOpen(!maisOpen)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-all min-h-[34px] flex items-center gap-1 shrink-0 cursor-pointer ${
                    ['mapa_sabores', 'calculadora', 'consultoria'].includes(activeTab)
                      ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-[#FAF8F5] shadow-xs font-semibold'
                      : 'text-[#5C564D] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                  aria-expanded={maisOpen}
                >
                  <span>Mais</span>
                  <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${maisOpen ? 'rotate-180' : ''}`} />
                </button>

                {maisOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#DDD5C7] dark:border-[#383229] shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-[#706B63] dark:text-[#A8A095]">
                      Outras Ferramentas
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('mapa_sabores');
                        setMaisOpen(false);
                        document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                        activeTab === 'mapa_sabores'
                          ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white font-semibold'
                          : 'text-[#1E1B18] dark:text-[#FAF8F5] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <Network className="w-4 h-4 shrink-0 text-[#8B2635] dark:text-[#E88E9B]" />
                      <div className="min-w-0">
                        <span className="block truncate font-medium">Mapa de Sabores B2B</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('calculadora');
                        setMaisOpen(false);
                        document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                        activeTab === 'calculadora'
                          ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white font-semibold'
                          : 'text-[#1E1B18] dark:text-[#FAF8F5] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <Calculator className="w-4 h-4 shrink-0 text-[#2E6B34] dark:text-[#6FD47B]" />
                      <div className="min-w-0">
                        <span className="block truncate font-medium">Simulador de Margem (+700%)</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('consultoria');
                        setMaisOpen(false);
                        document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                        activeTab === 'consultoria'
                          ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white font-semibold'
                          : 'text-[#1E1B18] dark:text-[#FAF8F5] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <Award className="w-4 h-4 shrink-0 text-[#C48021] dark:text-[#F3BA68]" />
                      <div className="min-w-0">
                        <span className="block truncate font-medium">Consultoria & Treinamento</span>
                      </div>
                    </button>

                    <div className="border-t border-[#EBE4D8] dark:border-[#2C2620] my-1" />

                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMaisOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#2E6B34] dark:text-[#6FD47B] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer text-left"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>WhatsApp B2B Oficial</span>
                    </a>

                    {firebaseUser && (
                      <button
                        type="button"
                        onClick={() => {
                          setMaisOpen(false);
                          setActiveTab('dashboard');
                          document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#8B2635] dark:text-[#F3D78E] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer text-left font-semibold"
                      >
                        <LayoutDashboard className="w-4 h-4 shrink-0" />
                        <span>Dashboard do Estabelecimento</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMaisOpen(false);
                        setAuthError(null);
                        setAuthModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#1E1B18] dark:text-[#FAF8F5] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer text-left font-medium"
                    >
                      <User className="w-4 h-4 shrink-0 text-[#2E6B34] dark:text-[#6FD47B]" />
                      <span>{firebaseUser ? `Conta: ${firebaseUser.displayName || firebaseUser.email}` : 'Acesso B2B (Google Auth)'}</span>
                    </button>
                  </div>
                )}
              </div>
            </nav>

            {/* 3. RIGHT SIDE CONTROLS & CTA */}
            <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
              {/* Entrar / Conta Button */}
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-2xs transition-all shrink-0 text-xs font-semibold min-h-[34px] cursor-pointer ${
                  firebaseUser
                    ? 'border-[#2E6B34]/40 bg-[#EAF3EA] dark:bg-[#1A2D1C] text-[#2E6B34] dark:text-[#6FD47B]'
                    : 'border-[#D9C4A2] dark:border-[#4A3B28] bg-[#FAF5EB] dark:bg-[#251E16] text-[#7A5B2E] dark:text-[#E0BC75] hover:bg-[#F4ECE0] dark:hover:bg-[#30261C]'
                }`}
                title={firebaseUser ? `${firebaseUser.email} · Abrir conta e Dashboard` : 'Acesso B2B Seguro (Google Auth)'}
                id="header-auth-btn"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap max-w-[90px] truncate">
                  {firebaseUser ? (firebaseUser.displayName?.split(' ')[0] || 'Minha Conta') : 'Entrar'}
                </span>
              </button>

              {/* Language Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLangMenuOpen(!langMenuOpen)}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#38322A] bg-white/80 dark:bg-[#221E1A] text-xs font-semibold text-[#4A453E] dark:text-[#D4CCC0] hover:bg-white dark:hover:bg-[#2C2722] min-h-[34px] cursor-pointer"
                  title="Selecionar Idioma"
                >
                  <Globe className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                  <span className="uppercase text-[11px] font-bold">{language}</span>
                </button>
                {langMenuOpen && (
                  <div className="absolute right-0 mt-1 w-28 rounded-xl bg-white dark:bg-[#1E1B18] border border-[#DDD5C7] dark:border-[#383229] shadow-lg p-1 z-50 text-xs">
                    {(['pt', 'en', 'es'] as const).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => {
                          setLanguage(l);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                          language === l
                            ? 'bg-[#8B2635] text-white font-bold'
                            : 'hover:bg-black/5 dark:hover:bg-white/5 text-[#1E1B18] dark:text-[#FAF8F5]'
                        }`}
                      >
                        {l === 'pt' ? '🇧🇷 PT-BR' : l === 'en' ? '🇺🇸 English' : '🇪🇸 Español'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Push Notification Bell */}
              <button
                type="button"
                onClick={() => setPushBannerOpen((prev) => !prev)}
                className="hidden sm:flex relative min-w-[34px] min-h-[34px] p-2 rounded-lg border border-[#DDD5C7] dark:border-[#38322A] bg-white/80 dark:bg-[#221E1A] text-[#4A453E] dark:text-[#D4CCC0] hover:text-[#1E1B18] dark:hover:text-white hover:bg-white dark:hover:bg-[#2C2722] shadow-2xs transition-all shrink-0 items-center justify-center cursor-pointer"
                title="Alertas Push de Estoque & Lançamentos"
                id="header-notification-btn"
              >
                <Bell className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#8B2635] text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#12110F] animate-pulse">
                  1
                </span>
              </button>

              {/* Theme Toggle Group */}
              <div className="hidden xl:inline-flex items-center shrink-0 rounded-lg bg-[#FAF8F5] dark:bg-[#201D19] border border-[#DDD5C7] dark:border-[#383229] p-0.5 shadow-2xs select-none">
                <button
                  type="button"
                  onClick={() => setThemeMode('light')}
                  className={`px-1.5 py-1 rounded-md text-xs transition-all cursor-pointer ${
                    themeMode === 'light'
                      ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-white shadow-xs font-semibold'
                      : 'text-[#706B63] dark:text-[#A8A095] hover:text-[#1E1B18]'
                  }`}
                  title="Modo Claro"
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('dark')}
                  className={`px-1.5 py-1 rounded-md text-xs transition-all cursor-pointer ${
                    themeMode === 'dark'
                      ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-white shadow-xs font-semibold'
                      : 'text-[#706B63] dark:text-[#A8A095] hover:text-[#1E1B18]'
                  }`}
                  title="Modo Escuro"
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('system')}
                  className={`px-1.5 py-1 rounded-md text-xs transition-all cursor-pointer ${
                    themeMode === 'system'
                      ? 'bg-white dark:bg-[#2B2620] text-[#1E1B18] dark:text-white shadow-xs font-semibold'
                      : 'text-[#706B63] dark:text-[#A8A095] hover:text-[#1E1B18]'
                  }`}
                  title="Modo Automático / Sistema"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Audio Toggle */}
              <button
                type="button"
                onClick={() => setAudioMuted(!audioMuted)}
                className="hidden sm:flex min-w-[34px] min-h-[34px] p-2 rounded-lg border border-[#DDD5C7] dark:border-[#38322A] bg-white/80 dark:bg-[#221E1A] text-[#4A453E] dark:text-[#D4CCC0] hover:text-[#1E1B18] hover:bg-white transition-all shrink-0 items-center justify-center cursor-pointer"
                title={audioMuted ? 'Ativar Som Ambiente' : 'Desativar Som Ambiente'}
              >
                {audioMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#706B63]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#2E6B34]" />
                )}
              </button>

              {/* Montar Cotação B2B + Monte sua Carta CTA Button + Per-Blend Push Config Trigger */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  id="btn-montar-cotacao"
                  onClick={() => {
                    setCotacaoInitialLine('granel');
                    setCotacaoModalOpen(true);
                  }}
                  className="hidden sm:inline-flex px-3 py-1.5 rounded-full bg-[#2E6B34] hover:bg-[#235428] text-white text-xs font-semibold shadow-xs transition-all shrink-0 items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="whitespace-nowrap">Montar Cotação</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('carta');
                    setContactSubmitted(false);
                    setContactModalTab('proposta');
                    setContactModalOpen(true);
                  }}
                  className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md active:scale-95 transition-all shrink-0 flex items-center gap-1.5 cursor-pointer"
                  id="btn-monte-sua-carta"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="whitespace-nowrap">Monte sua Carta</span>
                </button>
                <button
                  type="button"
                  id="btn-configurar-push-blends"
                  onClick={() => {
                    setBlendPushInitialId(null);
                    setBlendPushModalOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center justify-center min-w-[34px] min-h-[34px] p-2 rounded-lg border border-[#DDD5C7] dark:border-[#38322A] bg-white/85 dark:bg-[#221E1A] text-[#8B2635] dark:text-[#E88E9B] hover:border-[#8B2635] transition-colors cursor-pointer shrink-0"
                  title="Configurar notificações push personalizadas por blend (Firebase Messaging)"
                  aria-label="Configurar notificações push por blend"
                >
                  <Bell className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile Menu Hamburger */}
              <div className="flex items-center lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="p-2 rounded-xl text-[#1E1B18] dark:text-[#FAF8F5] hover:bg-black/5 dark:hover:bg-white/5 transition-colors focus:outline-none"
                  aria-label="Abrir menu de navegação"
                >
                  {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────────────────
            MOBILE DROPDOWN DRAWER
        ───────────────────────────────────────────────────────────────────────── */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[#E5DACB] dark:border-[#2C2620] bg-[#FAF7F2] dark:bg-[#1E1B18] px-4 pt-3 pb-6 space-y-3 shadow-lg animate-fadeIn">
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('curador');
                  setMobileMenuOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                  activeTab === 'curador' || activeTab === 'curadoria'
                    ? 'bg-[#8B2635]/10 text-[#8B2635] font-semibold'
                    : 'bg-white/60 dark:bg-black/20 text-[#1E1B18] dark:text-[#FAF8F5]'
                }`}
              >
                <Compass className="w-5 h-5 text-[#8B2635]" />
                <div>
                  <strong className="block text-sm">Curador</strong>
                  <span className="text-xs text-[#706B63] dark:text-[#A8A095]">Curadoria Sommelier & Blends Nobres</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('mapa_sabores');
                  setMobileMenuOpen(false);
                  document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                  activeTab === 'mapa_sabores'
                    ? 'bg-[#8B2635]/10 text-[#8B2635] font-semibold'
                    : 'bg-white/60 dark:bg-black/20 text-[#1E1B18] dark:text-[#FAF8F5]'
                }`}
              >
                <Network className="w-5 h-5 text-[#8B2635]" />
                <div>
                  <strong className="block text-sm">Mapa de Sabores B2B</strong>
                  <span className="text-xs text-[#706B63] dark:text-[#A8A095]">Rede interativa e sensorial de harmonizações</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('carta');
                  setMobileMenuOpen(false);
                  setContactSubmitted(false);
                  setContactModalOpen(true);
                }}
                className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                  activeTab === 'carta'
                    ? 'bg-[#8B2635]/10 text-[#8B2635] font-semibold'
                    : 'bg-white/60 dark:bg-black/20 text-[#1E1B18] dark:text-[#FAF8F5]'
                }`}
              >
                <FileText className="w-5 h-5 text-[#2E6B34]" />
                <div>
                  <strong className="block text-sm">Carta B2B & Download PDF</strong>
                  <span className="text-xs text-[#706B63] dark:text-[#A8A095]">Monte sua carta personalizada com logo</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('calculadora');
                  setMobileMenuOpen(false);
                  document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                  activeTab === 'calculadora'
                    ? 'bg-[#8B2635]/10 text-[#8B2635] font-semibold'
                    : 'bg-white/60 dark:bg-black/20 text-[#1E1B18] dark:text-[#FAF8F5]'
                }`}
              >
                <Calculator className="w-5 h-5 text-[#2E6B34]" />
                <div>
                  <strong className="block text-sm">Calculadora de Margem</strong>
                  <span className="text-xs text-[#706B63] dark:text-[#A8A095]">Simule +700% de margem e ROI para o salão</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('consultoria');
                  setMobileMenuOpen(false);
                  document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                  activeTab === 'consultoria'
                    ? 'bg-[#8B2635]/10 text-[#8B2635] font-semibold'
                    : 'bg-white/60 dark:bg-black/20 text-[#1E1B18] dark:text-[#FAF8F5]'
                }`}
              >
                <Award className="w-5 h-5 text-[#C48021]" />
                <div>
                  <strong className="block text-sm">Consultoria & Treinamento</strong>
                  <span className="text-xs text-[#706B63] dark:text-[#A8A095]">Rituais Vapt Vupt e capacitação de brigada</span>
                </div>
              </button>
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('dashboard');
                    setMobileMenuOpen(false);
                    document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                    activeTab === 'dashboard'
                      ? 'bg-[#8B2635]/10 text-[#8B2635] font-semibold'
                      : 'bg-white/60 dark:bg-black/20 text-[#1E1B18] dark:text-[#FAF8F5]'
                  }`}
                >
                  <LayoutDashboard className="w-5 h-5 text-[#8B2635]" />
                  <div>
                    <strong className="block text-sm">Dashboard do Estabelecimento</strong>
                    <span className="text-xs text-[#706B63] dark:text-[#A8A095]">Histórico de cartas de chá (cartas_cha) e propostas</span>
                  </div>
                </button>
              )}
            </div>

            {/* Mobile Actions */}
            <div className="pt-2 border-t border-[#E5DACB] dark:border-[#2C2620] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#221E1A] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <User className="w-4 h-4 text-[#2E6B34]" />
                <span>{firebaseUser ? `Conta (${firebaseUser.displayName?.split(' ')[0] || firebaseUser.email})` : 'Entrar com Google B2B'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setContactSubmitted(false);
                  setContactModalOpen(true);
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#8B2635] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Monte sua Carta & Download PDF</span>
              </button>

              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl border border-[#2E6B34] text-[#2E6B34] dark:text-[#6FD47B] text-xs font-semibold flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Comercial Direto</span>
              </a>
            </div>
          </div>
        )}
      </header>

      {/* ─────────────────────────────────────────────────────────────────────────────
          CINEMATIC HERO BANNER
      ───────────────────────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[#140F0D] text-white border-b border-[#2C211B] py-16 lg:py-24">
        {/* Background Cinematic Photography with Drift Animation & Dark Warm Overlay */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          <img
            src="/assets/hero_tea_cinematic_1790696331284-CUI9AcbG.jpg"
            alt="Cerimônia e infusão cinematográfica de chá especial Talchá"
            className="w-full h-full object-cover object-center opacity-40 animate-cinematic-drift scale-105"
          />
          {/* Multi-layered Vignette & Editorial Gradients */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#140F0D] via-[#140F0D]/90 to-[#140F0D]/50" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#140F0D] via-transparent to-[#140F0D]/60" />
          <div className="absolute inset-0 bg-radial-[at_75%_30%] from-amber-600/15 via-transparent to-transparent" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Editorial Headline & Value Propositions */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[#F5C469] text-xs font-bold uppercase tracking-wider shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-[#F5C469] animate-pulse" />
                <span>Pioneira em Chás Especiais desde 2010 · +500 Clientes B2B</span>
              </div>

              <h1 className="font-serif-editorial text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
                A arte e a alta rentabilidade do chá no seu{' '}
                <span className="text-[#F5C469] italic">restaurante ou hotel</span>.
              </h1>

              <p className="text-base sm:text-lg text-[#DDD5C7] leading-relaxed max-w-2xl font-light">
                Cartas de chás autorais, serviço à mesa com o espetacular infusor <strong className="text-white font-semibold">Vapt Vupt</strong> transparente, treinamento completo de brigada e margens líquidas superiores a <strong className="text-[#6FD47B] font-semibold">+700%</strong>.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('curadoria');
                    document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-6 py-3.5 rounded-xl bg-[#8B2635] hover:bg-[#A32F40] text-white font-semibold text-sm shadow-lg hover:shadow-[#8B2635]/30 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <span>Explorar Curadoria de Blends</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('calculadora');
                    document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-6 py-3.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 backdrop-blur-md text-white font-semibold text-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Calculator className="w-4 h-4 text-[#6FD47B]" />
                  <span>Simular Lucro (+700%)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setContactSubmitted(false);
                    setContactModalOpen(true);
                  }}
                  className="px-4 py-3.5 rounded-xl text-xs font-semibold text-[#DDD5C7] hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Falar com o Comercial</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick Trust Highlights */}
              <div className="pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
                <div>
                  <strong className="block text-xl sm:text-2xl font-bold font-serif-editorial text-white">80+</strong>
                  <span className="text-xs text-[#A8A095]">Blends Nobres & Folhas</span>
                </div>
                <div>
                  <strong className="block text-xl sm:text-2xl font-bold font-serif-editorial text-[#6FD47B]">+700%</strong>
                  <span className="text-xs text-[#A8A095]">Margem Média Salão</span>
                </div>
                <div>
                  <strong className="block text-xl sm:text-2xl font-bold font-serif-editorial text-white">R$ 1,45</strong>
                  <span className="text-xs text-[#A8A095]">Custo Médio / Infusão</span>
                </div>
                <div>
                  <strong className="block text-xl sm:text-2xl font-bold font-serif-editorial text-[#F5C469]">Vapt Vupt</strong>
                  <span className="text-xs text-[#A8A095]">Ritual de Mesa Sem Pingar</span>
                </div>
              </div>
            </div>

            {/* Right Column: Hero Cinematic Showcase Card with Glass Badges */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl overflow-hidden border border-white/20 shadow-2xl bg-[#1C1614] group">
                {/* Main Cinematic Image: Pour & Double-Glass Infusion */}
                <img
                  src="/assets/hero_tea_pour_desktop_1790696437398-b0NvJpnD.jpg"
                  alt="Ritual cinematográfico do chá Talchá sendo servido"
                  className="w-full h-[380px] sm:h-[460px] object-cover object-center group-hover:scale-105 transition-transform duration-700"
                />

                {/* Subtle Amber Vignette on Card */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

                {/* Top Floating Glass Badge */}
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
                  <div className="px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs font-semibold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#6FD47B] animate-ping" />
                    <span>Ritual de Serviço à Mesa</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#F5C469] bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
                    Padrão Talchá
                  </span>
                </div>

                {/* Bottom Floating Glass Card with Real Metrics */}
                <div className="absolute bottom-4 left-4 right-4 p-4 rounded-2xl bg-black/70 backdrop-blur-md border border-white/15 text-white space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-[#A8A095] block">
                        Experiência Gastronômica
                      </span>
                      <strong className="font-serif-editorial text-lg text-white">
                        Infusão Cristalina sem Pingar
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[#6FD47B] font-bold uppercase block">Margem Bruta</span>
                      <strong className="text-lg font-bold text-[#6FD47B] font-serif-editorial">728%</strong>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#DDD5C7] leading-relaxed">
                    Apoiado diretamente sobre a xícara ou copo térmico de vidro duplo: liberação imediata e aroma espetacular no salão.
                  </p>
                </div>
              </div>

              {/* Decorative Warm Ambient Glow Behind Card */}
              <div className="absolute -bottom-6 -right-6 w-64 h-64 bg-[#8B2635]/30 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -top-6 -left-6 w-64 h-64 bg-[#C68A36]/20 rounded-full blur-3xl pointer-events-none" />
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────────────────────
          MAIN CONTENT AREA (CONTROLLED BY NAVIGATION HEADER)
      ───────────────────────────────────────────────────────────────────────────── */}
      <main id="secao-conteudo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        {/* Navigation Tab Indicator */}
        {pushBannerOpen && (
          <div className="mb-6 space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPushBannerOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B2635] hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Fechar alertas push</span>
              </button>
            </div>
            <FcmPushAlertsCard uid={firebaseUser?.uid} language={language} compact />
          </div>
        )}

        <div className="flex items-center justify-between border-b border-[#E5DACB] pb-4 mb-10">
          <div>
            <span className="text-xs uppercase font-bold tracking-widest text-[#8B2635]">Seção Ativa</span>
            <h2 className="font-serif-editorial text-3xl font-bold text-[#1E1B18] capitalize">
              {activeTab === 'consultoria' && 'Consultoria & Soluções B2B'}
              {activeTab === 'curadoria' && 'Curadoria & Harmonização Gastronômica'}
              {activeTab === 'calculadora' && 'Calculadora de Margem & Volume'}
              {activeTab === 'dashboard' && 'Dashboard do Estabelecimento'}
              {(activeTab === 'curador' || activeTab === 'carta' || activeTab === 'infusao' || activeTab === 'catalogo') && 'Curadoria & Harmonização Gastronômica'}
              {activeTab === 'mapa_sabores' && 'Mapa de Sabores B2B'}
            </h2>
          </div>

          <div className="hidden sm:flex items-center gap-2 bg-[#EBE4D8]/60 p-1 rounded-xl">
            {(['consultoria', 'curadoria', 'calculadora'] as const).map((tab) => (
              <button
                key={tab}
                id={`btn-nav-${tab}`}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                  activeTab === tab
                    ? 'bg-white text-[#8B2635] shadow-xs'
                    : 'text-[#635B4E] hover:text-[#1E1B18]'
                }`}
              >
                {tab}
              </button>
            ))}
            {firebaseUser && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'dashboard'
                    ? 'bg-white text-[#8B2635] shadow-xs'
                    : 'text-[#635B4E] hover:text-[#1E1B18]'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </button>
            )}
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────────────────
            0A. ABA DASHBOARD DO ESTABELECIMENTO (FIRESTORE cartas_cha)
        ───────────────────────────────────────────────────────────────────────── */}
        {activeTab === 'dashboard' && (
          <div className="animate-fadeIn">
            <DashboardEstabelecimento
              variant="full"
              onOpenCarta={handleLoadCartaInCurator}
              onOpenLeadModal={() => {
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
            />
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────────────────
            0. ABA MAPA DE SABORES B2B
        ───────────────────────────────────────────────────────────────────────── */}
        {activeTab === 'mapa_sabores' && (
          <div className="space-y-6 animate-fadeIn">
            <FlavorMap
              onSelectBlendForCarta={() => {
                setActiveTab('carta');
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
              onOpenLeadModal={() => {
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
            />
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────────────────
            1. ABA CURADORIA / CURADOR
        ───────────────────────────────────────────────────────────────────────── */}
        {(activeTab === 'curadoria' || activeTab === 'curador' || activeTab === 'carta') && (
          <div className="space-y-10 animate-fadeIn">
            <TourGuiadoCuradoria
              mode="app"
              language={language}
              onNavigate={(dest) => setActiveTab(dest as any)}
              onOpenLeadModal={() => {
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
            />

            {/* Active Saved Carta Editor Banner & Form (Hydrated from Firestore) */}
            {editingCarta && (
              <div
                id="curator-edit-carta-panel"
                className="bg-white rounded-3xl border-2 border-[#C68A36]/50 shadow-sm p-5 sm:p-7 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EBE4D8] pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#8B2635]/10 text-[#8B2635] text-[10px] font-bold uppercase tracking-wider">
                        Editando Carta Salva no Firestore
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FAF5EE] border border-[#DDD5C7] text-[#635B4E] text-[10px] font-semibold">
                        Status: {editingCarta.statusProposta === 'aprovada' ? 'Aprovada' : editingCarta.statusProposta === 'em_analise' ? 'Em Análise' : 'Pendente'}
                      </span>
                    </div>
                    <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18]">
                      {curatorDraft.nome || editingCarta.nome || 'Carta de Chá'}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sharingCuratorLink}
                      onClick={handleShareCuratorCarta}
                      className="px-3.5 py-2 rounded-xl border border-[#C68A36] bg-[#FAF4E8] hover:bg-[#F3E9D2] text-xs font-semibold text-[#8B2635] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#C68A36]" />
                      <span>{sharingCuratorLink ? 'Gerando Link...' : 'Compartilhar Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('dashboard')}
                      className="px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs font-semibold text-[#1E1B18] hover:bg-[#FAF7F2] cursor-pointer"
                    >
                      Voltar ao Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCarta(null);
                        setCuratorFeedback(null);
                        setCuratorShareResult(null);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs font-semibold text-[#706B63] hover:bg-[#FAF7F2] cursor-pointer flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Sair da Edição</span>
                    </button>
                  </div>
                </div>

                {curatorShareResult && (
                  <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#C68A36]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] block">
                        {curatorShareResult.syncedToCloud
                          ? 'Link Exclusivo Ativo (Somente Leitura)'
                          : 'Link Exclusivo Gerado (Visualização Local)'}
                      </span>
                      <p className="font-mono text-[11px] text-[#5C564D] truncate">
                        {curatorShareResult.shareUrl}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyShareUrlToClipboard(curatorShareResult.shareUrl);
                          if (ok) {
                            setCopiedCuratorShare(true);
                            setTimeout(() => setCopiedCuratorShare(false), 3000);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl border border-[#DDD5C7] bg-white font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#8B2635]" />
                        <span>{copiedCuratorShare ? 'Copiado!' : 'Copiar Link'}</span>
                      </button>
                      <a
                        href={curatorShareResult.shareUrl}
                        className="px-3 py-1.5 rounded-xl bg-[#8B2635] text-white font-semibold inline-flex items-center gap-1.5 hover:bg-[#721F2B]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Visualizar Carta</span>
                      </a>
                    </div>
                  </div>
                )}

                {curatorFeedback && (
                  <div
                    className={`px-4 py-3 rounded-2xl text-xs font-medium border ${
                      curatorFeedback.type === 'success'
                        ? 'bg-[#2E6B34]/10 border-[#2E6B34]/30 text-[#2E6B34]'
                        : 'bg-[#8B2635]/10 border-[#8B2635]/30 text-[#8B2635]'
                    }`}
                  >
                    {curatorFeedback.message}
                  </div>
                )}

                <form onSubmit={handleSaveCuratorEdit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div>
                      <label className="text-[11px] font-semibold text-[#4F4639] block mb-1">
                        Nome da Carta *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={CARTA_CHA_CONSTRAINTS.MAX_NOME_LEN}
                        value={curatorDraft.nome}
                        onChange={(e) => setCuratorDraft((prev) => ({ ...prev, nome: e.target.value }))}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-[#4F4639] block mb-1">
                        Estabelecimento
                      </label>
                      <input
                        type="text"
                        maxLength={CARTA_CHA_CONSTRAINTS.MAX_ESTABELECIMENTO_LEN}
                        value={curatorDraft.estabelecimento}
                        onChange={(e) =>
                          setCuratorDraft((prev) => ({ ...prev, estabelecimento: e.target.value }))
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-[#4F4639] block mb-1">
                        Segmento
                      </label>
                      <input
                        type="text"
                        maxLength={CARTA_CHA_CONSTRAINTS.MAX_SEGMENTO_LEN}
                        value={curatorDraft.segmento}
                        onChange={(e) => setCuratorDraft((prev) => ({ ...prev, segmento: e.target.value }))}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-[#4F4639] block mb-1">
                        Formato de Serviço
                      </label>
                      <input
                        type="text"
                        maxLength={CARTA_CHA_CONSTRAINTS.MAX_FORMATO_LEN}
                        value={curatorDraft.formatoServico}
                        onChange={(e) =>
                          setCuratorDraft((prev) => ({ ...prev, formatoServico: e.target.value }))
                        }
                        placeholder="Ex: Bule + Infusor Vapt Vupt"
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[11px] font-semibold text-[#4F4639] block mb-1">
                        Blends Selecionados (separados por vírgula ou clique abaixo)
                      </label>
                      <textarea
                        rows={2}
                        value={curatorDraft.blendsText}
                        onChange={(e) =>
                          setCuratorDraft((prev) => ({ ...prev, blendsText: e.target.value }))
                        }
                        placeholder="Ex: Earl Grey Especial, Cherry Rose, Doce Amêndoa"
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-[#4F4639] block mb-1">
                        Observações / Notas de Harmonização
                      </label>
                      <textarea
                        rows={2}
                        maxLength={CARTA_CHA_CONSTRAINTS.MAX_OBS_LEN}
                        value={curatorDraft.observacoes}
                        onChange={(e) =>
                          setCuratorDraft((prev) => ({ ...prev, observacoes: e.target.value }))
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>
                  </div>

                  {(() => {
                    const draftBlendNames = curatorDraft.blendsText
                      .split(/[,\n]+/)
                      .map((item) => item.trim())
                      .filter(Boolean);
                    const blendItemsForDicas =
                      draftBlendNames.length > 0
                        ? draftBlendNames.map((nameOrId) => {
                            const found = curatedTeas.find(
                              (t) =>
                                t.id.toLowerCase() === nameOrId.toLowerCase() ||
                                t.name.toLowerCase() === nameOrId.toLowerCase()
                            );
                            return {
                              key: found ? found.id : nameOrId,
                              label: found ? found.name : nameOrId,
                              fallbackKey: found ? found.name : '',
                            };
                          })
                        : curatedTeas.map((t) => ({
                            key: t.id,
                            label: t.name,
                            fallbackKey: t.name,
                          }));

                    if (blendItemsForDicas.length === 0) return null;
                    return (
                      <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DACB] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635]">
                            Dicas de Harmonização por Blend (exibidas ao lado no PDF)
                          </label>
                          <span className="text-[10px] text-[#6E6659]">
                            Notas curtas (máx. {CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN} caracteres)
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {blendItemsForDicas.slice(0, 12).map((b) => {
                            const val =
                              curatorDraft.dicasHarmonizacao?.[b.key] ??
                              (b.fallbackKey
                                ? curatorDraft.dicasHarmonizacao?.[b.fallbackKey]
                                : '') ??
                              '';
                            return (
                              <label key={b.key} className="block space-y-1">
                                <span className="text-[10.5px] font-semibold text-[#4F4639] block truncate">
                                  {b.label}
                                </span>
                                <input
                                  type="text"
                                  maxLength={CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN}
                                  value={val}
                                  onChange={(ev) =>
                                    setCuratorDraft((prev) => ({
                                      ...prev,
                                      dicasHarmonizacao: {
                                        ...(prev.dicasHarmonizacao || {}),
                                        [b.key]: ev.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Ex: Harmoniza com financier de amêndoas ou brie"
                                  className="w-full px-3 py-1.5 rounded-lg border border-[#DDD5C7] bg-white text-xs text-[#1E1B18] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Controle de Marca d'água & Transparência */}
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635] whitespace-nowrap">
                        Marca d'água no PDF:
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={watermarkText}
                        onChange={(ev) => updateCartaWatermark(ev.target.value, watermarkOpacity)}
                        placeholder="Nome do estabelecimento ou marca"
                        className="flex-1 min-w-[170px] px-3 py-1.5 rounded-lg border border-[#DDD5C7] bg-white text-xs text-[#1E1B18] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                      {curatorDraft.estabelecimento.trim() &&
                        watermarkText.trim() !== curatorDraft.estabelecimento.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              updateCartaWatermark(
                                curatorDraft.estabelecimento.trim(),
                                watermarkOpacity <= 0 ? 0.06 : watermarkOpacity
                              )
                            }
                            className="px-2.5 py-1 rounded-lg border border-[#C68A36] bg-white text-[#8B2635] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Usar estabelecimento
                          </button>
                        )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11px] font-semibold text-[#5C564D] whitespace-nowrap">
                        Transparência
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={25}
                        step={1}
                        value={Math.round(watermarkOpacity * 100)}
                        onChange={(ev) =>
                          updateCartaWatermark(watermarkText, Number(ev.target.value) / 100)
                        }
                        className="w-24 accent-[#8B2635] cursor-pointer"
                      />
                      <span className="w-9 text-right text-xs font-mono font-bold text-[#8B2635] tabular-nums">
                        {Math.round(watermarkOpacity * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[11px] text-[#706B63]">
                      Documento ID: <code className="font-mono">{editingCarta.id}</code>
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={sharingCuratorLink}
                        onClick={handleShareCuratorCarta}
                        className="px-4 py-2.5 rounded-xl border border-[#C68A36] bg-white hover:bg-[#FAF5EE] text-[#8B2635] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#C68A36]" />
                        <span>{sharingCuratorLink ? 'Gerando Link...' : 'Compartilhar Link'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingCarta}
                        onClick={handleDownloadCartaPdf}
                        className="px-4 py-2.5 rounded-xl border border-[#C68A36] bg-[#FAF5EE] hover:bg-[#F3EAD9] text-[#8B2635] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#C68A36]" />
                        <span>{downloadingCarta ? 'Gerando PDF...' : 'Gerar Carta (PDF)'}</span>
                      </button>
                      <button
                        type="submit"
                        disabled={savingCuratorEdit}
                        className="px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{savingCuratorEdit ? 'Salvando...' : 'Salvar Alterações no Firestore'}</span>
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Filter and Search Bar */}
            <div
              id="curadoria-busca-filtro"
              className="flex flex-col gap-3.5 bg-white p-4 rounded-2xl border border-[#E5DACB] shadow-xs"
            >
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8A8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar por prato, origem ou folha (ex: Ceilão, Japão, China, salmão, risoto)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 text-sm bg-transparent border-0 focus:ring-0 text-[#1E1B18] placeholder-[#A8A095]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t sm:border-t-0 sm:border-l border-[#E5DACB] pt-3 sm:pt-0 sm:pl-4">
                  {(['todos', 'carnes', 'pescados', 'sobremesas', 'digestivos'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      className={`talcha-pairing-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer whitespace-nowrap shrink-0 ${
                        selectedCategory === cat
                          ? 'bg-[#8B2635] text-white shadow-xs'
                          : 'bg-[#FAF7F2] text-[#635B4E] hover:bg-[#EBE4D8]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div
                id="curadoria-pais-origem-filtro"
                role="group"
                aria-label="Filtrar por país de origem"
                className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#EFE8DC] dark:border-[#2C2620]"
              >
                <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                  País de Origem:
                </span>
                <button
                  type="button"
                  aria-pressed={selectedCountryFilter === 'todos'}
                  onClick={() => setSelectedCountryFilter('todos')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    selectedCountryFilter === 'todos'
                      ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white'
                      : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                  }`}
                >
                  Todos · {curatedTeas.length}
                </button>
                {COUNTRY_ORIGIN_FILTER_OPTIONS.map((opt) => {
                  const active = selectedCountryFilter === opt.id;
                  const optCount = curatedTeas.filter((t) =>
                    matchesCountryOriginFilter(t, opt.id)
                  ).length;
                  return (
                    <button
                      key={opt.id}
                      id={`btn-curadoria-pais-${opt.id}`}
                      type="button"
                      aria-pressed={active}
                      title={opt.hintPt}
                      onClick={() => setSelectedCountryFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white'
                          : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                      }`}
                    >
                      {opt.pt} · {optCount}
                    </button>
                  );
                })}
              </div>

              <div
                id="curadoria-tipo-folha-filtro"
                role="group"
                aria-label="Filtrar por tipo de folha"
                className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#EFE8DC] dark:border-[#2C2620]"
              >
                <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                  Tipo de Folha:
                </span>
                <button
                  type="button"
                  aria-pressed={selectedLeafTypeFilter === 'todos'}
                  onClick={() => setSelectedLeafTypeFilter('todos')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    selectedLeafTypeFilter === 'todos'
                      ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white'
                      : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                  }`}
                >
                  Todas · {curatedTeas.length}
                </button>
                {LEAF_TYPE_FILTER_OPTIONS.map((opt) => {
                  const active = selectedLeafTypeFilter === opt.id;
                  const optCount = curatedTeas.filter((t) =>
                    matchesLeafTypeFilter(t, opt.id)
                  ).length;
                  return (
                    <button
                      key={opt.id}
                      id={`btn-curadoria-folha-${opt.id}`}
                      type="button"
                      aria-pressed={active}
                      title={opt.hintPt}
                      onClick={() => setSelectedLeafTypeFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white'
                          : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                      }`}
                    >
                      {opt.pt} · {optCount}
                    </button>
                  );
                })}
              </div>

              <div
                id="curadoria-cafeina-intensidade-filtro"
                role="group"
                aria-label="Filtro rápido por nível de cafeína e intensidade de sabor"
                className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#EFE8DC] dark:border-[#2C2620]"
              >
                <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                  Cafeína &amp; Intensidade:
                </span>
                <button
                  type="button"
                  aria-pressed={selectedCaffeineIntensityFilter === 'todos'}
                  onClick={() => handleSelectCaffeineIntensityFilter('todos')}
                  className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    selectedCaffeineIntensityFilter === 'todos'
                      ? 'bg-[#8B2635] text-white shadow-xs'
                      : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                  }`}
                >
                  Todos · {curatedTeas.length}
                </button>
                {CAFFEINE_INTENSITY_FILTER_OPTIONS.map((opt) => {
                  const active = selectedCaffeineIntensityFilter === opt.id;
                  const optCount = curatedTeas.filter((t) =>
                    matchesCaffeineIntensityFilter(t, opt.id)
                  ).length;
                  return (
                    <button
                      key={opt.id}
                      id={`btn-curadoria-intensidade-${opt.id}`}
                      type="button"
                      aria-pressed={active}
                      title={opt.hintPt}
                      onClick={() => handleSelectCaffeineIntensityFilter(opt.id)}
                      className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? opt.id === 'descafeinado'
                            ? 'bg-[#2E6B34] text-white shadow-xs'
                            : opt.id === 'moderado'
                              ? 'bg-[#9A631A] text-white shadow-xs'
                              : 'bg-[#8B2635] text-white shadow-xs'
                          : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                      }`}
                    >
                      {opt.pt} · {optCount}
                    </button>
                  );
                })}
                <div
                  id="curadoria-cafeina-rapido-filtro"
                  role="group"
                  aria-label="Filtro rápido por teor de cafeína"
                  className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#EFE8DC] dark:border-[#2C2620]"
                >
                  <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                    Teor de Cafeína:
                  </span>
                  <button
                    id="btn-curadoria-cafeina-todos"
                    type="button"
                    aria-pressed={selectedCaffeineLevelFilter === 'todos'}
                    onClick={() => handleSelectCaffeineLevelFilter('todos')}
                    className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      selectedCaffeineLevelFilter === 'todos'
                        ? 'bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                    }`}
                  >
                    Todos · {curatedTeas.length}
                  </button>
                  {CAFFEINE_LEVEL_FILTER_OPTIONS.map((opt) => {
                    const active = selectedCaffeineLevelFilter === opt.id;
                    const optCount = curatedTeas.filter((t) =>
                      matchesCaffeineLevelFilter(t, opt.id)
                    ).length;
                    const activeClass =
                      opt.id === 'sem_cafeina'
                        ? 'bg-[#2E6B34] text-white shadow-xs'
                        : opt.id === 'cafeina_moderada'
                          ? 'bg-[#9A631A] text-white shadow-xs'
                          : 'bg-[#8B2635] text-white shadow-xs';
                    return (
                      <button
                        key={opt.id}
                        id={`btn-curadoria-cafeina-${opt.id}`}
                        type="button"
                        aria-pressed={active}
                        title={opt.hintPt}
                        onClick={() => handleSelectCaffeineLevelFilter(opt.id)}
                        className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? activeClass
                            : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                        }`}
                      >
                        {opt.pt} · {optCount}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Top Seasonal Period Selector (Month & Season) for automatic curation highlights */}
            <div
              id="curadoria-seletor-mes-estacao"
              role="region"
              aria-label="Seletor de mês e estação para curadoria sazonal"
              className="rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#151310] p-4 space-y-3 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                      <Calendar className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" aria-hidden="true" />
                      <span>Período do Ano · Destaque Automático na Curadoria</span>
                    </span>
                    <span
                      key={`seasonal-period-status-${seasonalSelectionMode}-${selectedSeasonalMonth}-${selectedSeasonalSeason}-${recommendedSeasonalCount}`}
                      className="talcha-caffeine-banner-enter text-[11px] font-semibold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums"
                    >
                      {activeSeasonalPeriodFullLabel} · {recommendedSeasonalCount}{' '}
                      {recommendedSeasonalCount === 1
                        ? 'blend recomendado'
                        : 'blends recomendados'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#635B4E] dark:text-[#A8A095] mt-0.5">
                    Escolha uma estação ou mês do ano para destacar automaticamente os chás e infusões mais indicados no catálogo abaixo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    id="btn-curadoria-somente-recomendados"
                    type="button"
                    aria-pressed={onlySeasonalRecommended}
                    onClick={handleToggleOnlySeasonalRecommended}
                    className={`talcha-seasonal-period-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                      onlySeasonalRecommended
                        ? 'bg-[#2E6B34] border-[#2E6B34] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#13110E] border-[#DDD5C7] dark:border-[#383229] text-[#4E463B] dark:text-[#C2B8AA] hover:border-[#2E6B34]/60'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Somente recomendados · {recommendedSeasonalCount}</span>
                  </button>

                  {isSeasonalHighlightActive && (
                    <button
                      id="btn-curadoria-periodo-atual"
                      type="button"
                      onClick={handleResetSeasonalPeriod}
                      className="talcha-seasonal-period-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Mês Atual
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5 border-t border-[#EFE8DC] dark:border-[#2C2620]">
                <div
                  role="group"
                  aria-label="Filtrar recomendações por estação do ano"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                    Estação:
                  </span>
                  {CURADORIA_SEASONS.map((seasonOpt) => {
                    const isSeasonActive =
                      seasonalSelectionMode === 'season'
                        ? selectedSeasonalSeason === seasonOpt.id
                        : selectedSeasonalSeason === seasonOpt.id &&
                          seasonalSelectionMode === 'current';
                    const seasonCount = filteredTeas.filter(
                      (t) =>
                        matchesBlendSeasonalPeriod(
                          t,
                          seasonalWindows.find(
                            (w) =>
                              w.blendId === t.id ||
                              w.blendName.toLowerCase() === t.name.toLowerCase()
                          ),
                          { mode: 'season', seasonId: seasonOpt.id },
                          language === 'en' ? 'en' : language === 'es' ? 'es' : 'pt'
                        ).isRecommended
                    ).length;
                    const SeasonIcon =
                      seasonOpt.id === 'verao'
                        ? Sun
                        : seasonOpt.id === 'outono'
                          ? Leaf
                          : seasonOpt.id === 'inverno'
                            ? Snowflake
                            : Sparkles;
                    return (
                      <button
                        key={seasonOpt.id}
                        id={`btn-curadoria-estacao-${seasonOpt.id}`}
                        type="button"
                        aria-pressed={isSeasonActive}
                        title={`${seasonOpt.labelPt} (${seasonOpt.rangePt})`}
                        onClick={() => handleSelectSeasonalSeason(seasonOpt.id)}
                        className={`talcha-seasonal-period-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                          isSeasonActive
                            ? 'bg-[#8B2635] text-white shadow-xs'
                            : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                        }`}
                      >
                        <SeasonIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {seasonOpt.labelPt} ({seasonOpt.rangePt}) · {seasonCount}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="select-curadoria-mes-sazonal"
                    className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] whitespace-nowrap"
                  >
                    Mês específico:
                  </label>
                  <select
                    id="select-curadoria-mes-sazonal"
                    value={selectedSeasonalMonth}
                    onChange={(e) => handleSelectSeasonalMonth(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#13110E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635] cursor-pointer"
                  >
                    {SEASONAL_MONTH_NAMES_PT.map((mName, mIdx) => (
                      <option key={mName} value={mIdx}>
                        {mName}
                        {mIdx === currentMonthIndex ? ' (Atual)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* View Switcher: Alternate smoothly between Statistical Charts and Curation Cards */}
            <div
              id="curadoria-view-switcher"
              className="talcha-view-switcher-shell rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#151310] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
            >
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight">
                  Alternar Visualização da Curadoria
                </span>
                <span
                  key={curadoriaViewMode}
                  className="talcha-view-tab-status-enter text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight"
                >
                  {curadoriaViewMode === 'charts'
                    ? 'Foco nos gráficos estatísticos de consumo e pedidos B2B'
                    : curadoriaViewMode === 'cards'
                      ? 'Foco nos cards de curadoria e fichas técnicas de blends'
                      : 'Exibindo estatísticas de consumo e cards de curadoria'}
                </span>
              </div>
              <div
                role="group"
                aria-label="Alternar entre gráficos estatísticos e cards de curadoria"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#13110E] border border-[#DDD5C7] dark:border-[#383229]"
              >
                <button
                  id="btn-curadoria-view-all"
                  type="button"
                  aria-pressed={curadoriaViewMode === 'all'}
                  onClick={() => handleSwitchCuradoriaViewMode('all')}
                  style={{ '--talcha-cascade-idx': 0 } as React.CSSProperties}
                  className={`talcha-view-switch-btn talcha-view-tab-cascade inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    curadoriaViewMode === 'all'
                      ? 'talcha-view-tab-active bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] shadow-xs'
                      : 'text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Visão Completa</span>
                </button>
                <button
                  id="btn-curadoria-view-charts"
                  type="button"
                  aria-pressed={curadoriaViewMode === 'charts'}
                  onClick={() => handleSwitchCuradoriaViewMode('charts')}
                  style={{ '--talcha-cascade-idx': 1 } as React.CSSProperties}
                  className={`talcha-view-switch-btn talcha-view-tab-cascade inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    curadoriaViewMode === 'charts'
                      ? 'talcha-view-tab-active bg-[#8B2635] text-white shadow-xs'
                      : 'text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Gráficos Estatísticos</span>
                </button>
                <button
                  id="btn-curadoria-view-cards"
                  type="button"
                  aria-pressed={curadoriaViewMode === 'cards'}
                  onClick={() => handleSwitchCuradoriaViewMode('cards')}
                  style={{ '--talcha-cascade-idx': 2 } as React.CSSProperties}
                  className={`talcha-view-switch-btn talcha-view-tab-cascade inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    curadoriaViewMode === 'cards'
                      ? 'talcha-view-tab-active bg-[#8B2635] text-white shadow-xs'
                      : 'text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Cards de Curadoria</span>
                </button>
              </div>
            </div>

            {/* B2B Consumption & Popular Orders Analytics Panel */}
            {curadoriaViewMode !== 'cards' && (
              <div
                key={`curadoria-stats-pane-${curadoriaViewMode}-${curadoriaViewTick}`}
                className={curadoriaViewTick > 0 ? 'talcha-view-switch-enter' : ''}
              >
                <PainelConsumoPedidosPopularesCuradoria
                  blends={curatedTeas}
                  language={language}
                  activeBlendFilter={searchQuery}
                  selectedBlendNamesInCarta={curatorDraft.blendsText
                    .split(/[,\n]+/)
                    .map((item) => item.trim())
                    .filter(Boolean)}
                  onFilterBlendInCatalog={(blend) => {
                    setSelectedCategory('todos');
                    setSelectedCountryFilter('todos');
                    setSelectedLeafTypeFilter('todos');
                    setSelectedCaffeineIntensityFilter('todos');
                    setSelectedCaffeineLevelFilter('todos');
                    setSelectedDishPairingFilter('todos');
                    setSearchQuery((prev) =>
                      prev.trim().toLowerCase() === blend.name.trim().toLowerCase() ? '' : blend.name
                    );
                    if (curadoriaViewMode === 'charts') {
                      handleSwitchCuradoriaViewMode('cards');
                    }
                  }}
                  onAddBlendToCarta={(blend) => {
                    handleToggleBlendInCuratorDraft(blend.name);
                  }}
                />
              </div>
            )}

            {curadoriaViewMode !== 'charts' && (
              <div
                key={`curadoria-cards-pane-${curadoriaViewMode}-${curadoriaViewTick}`}
                className={curadoriaViewTick > 0 ? 'talcha-view-switch-enter space-y-6' : 'space-y-6'}
              >

            {/* Seasonal Calendar Curation Component Above Blends Grid */}
            <div
              style={{ '--talcha-cascade-idx': 0 } as React.CSSProperties}
              className={curadoriaViewTick > 0 ? 'talcha-view-cascade-item' : ''}
            >
            <CalendarioSazonalCuradoriaBanner
              blends={curatedTeas}
              activeBlendFilter={searchQuery}
              selectedBlendNamesInCarta={curatorDraft.blendsText
                .split(/[,\n]+/)
                .map((item) => item.trim())
                .filter(Boolean)}
              language={language}
              selectedMonth={selectedSeasonalMonth}
              onSelectMonthChange={(monthIdx) => handleSelectSeasonalMonth(monthIdx)}
              onFilterBlendInCatalog={(blend) => {
                setSelectedCategory('todos');
                setSelectedCountryFilter('todos');
                setSelectedLeafTypeFilter('todos');
                setSelectedCaffeineIntensityFilter('todos');
                setSelectedCaffeineLevelFilter('todos');
                setSelectedDishPairingFilter('todos');
                setPairingTransitionTick((c) => c + 1);
                setCuradoriaCardAnimKind('pairing');
                setSearchQuery((prev) =>
                  prev.trim().toLowerCase() === blend.name.trim().toLowerCase() ? '' : blend.name
                );
              }}
              onClearFilter={() => {
                setSelectedCategory('todos');
                setSelectedCountryFilter('todos');
                setSelectedLeafTypeFilter('todos');
                setSelectedCaffeineIntensityFilter('todos');
                setSelectedCaffeineLevelFilter('todos');
                setSelectedDishPairingFilter('todos');
                setPairingTransitionTick((c) => c + 1);
                setCuradoriaCardAnimKind('pairing');
                setSearchQuery('');
              }}
              onAddBlendToCarta={(blend) => {
                handleToggleBlendInCuratorDraft(blend.name);
              }}
              onOpenPushConfig={(blend) => {
                setBlendPushInitialId(blend?.id || null);
                setBlendPushModalOpen(true);
              }}
            />
            </div>

            {/* Commercial Selection Bar above Blends Grid */}
            <div
              style={{ '--talcha-cascade-idx': 1 } as React.CSSProperties}
              className={`${curadoriaViewTick > 0 ? 'talcha-view-cascade-item ' : ''}flex flex-wrap items-center justify-between gap-3 pt-1`}
            >
              <p className="text-xs text-[#635B4E] tabular-nums">
                {exportedSelectionState !== null ? (
                  <span className="font-semibold text-[#2E6B34]">
                    {exportedSelectionState.count}{' '}
                    {exportedSelectionState.count === 1
                      ? `blend exportado em ${exportedSelectionState.format.toUpperCase()} com sucesso.`
                      : `blends exportados em ${exportedSelectionState.format.toUpperCase()} com sucesso.`}
                  </span>
                ) : (
                  <>
                    <span className="font-semibold text-[#1E1B18]">{filteredTeas.length}</span>{' '}
                    {filteredTeas.length === 1
                      ? 'blend na seleção atual'
                      : 'blends na seleção atual'}
                    {(selectedCategory !== 'todos' ||
                      selectedCountryFilter !== 'todos' ||
                      selectedLeafTypeFilter !== 'todos' ||
                      selectedCaffeineIntensityFilter !== 'todos' ||
                      selectedCaffeineLevelFilter !== 'todos' ||
                      selectedDishPairingFilter !== 'todos' ||
                      searchQuery.trim()) && (
                      <>
                        {' · '}
                        <span>Filtro aplicado</span>
                      </>
                    )}
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="btn-curadoria-comparar-blends"
                  type="button"
                  onClick={() => setCompareModalOpen(true)}
                  title="Comparar dois blends lado a lado (perfil sensorial, tempo de infusão e harmonização no salão)"
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#8B2635]/40 bg-[#FAF5EE] hover:bg-[#8B2635] hover:text-white text-[#8B2635] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Columns2 className="w-4 h-4 shrink-0" />
                  <span>
                    {compareBlendIds.length === 2
                      ? 'Comparar (2/2)'
                      : compareBlendIds.length === 1
                        ? 'Comparar (1/2)'
                        : 'Comparar Blends'}
                  </span>
                </button>

                <button
                  id="btn-curadoria-calendario-anual"
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('talcha_open_calendario_anual_modal'));
                  }}
                  title="Visualizar matriz anual de sazonalidade, picos de demanda e planejar a carta dos 12 meses"
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#8B2635]/40 bg-[#FAF5EE] hover:bg-[#8B2635] hover:text-white text-[#8B2635] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Calendário Anual</span>
                </button>

                <button
                  id="btn-compartilhar-carta-whatsapp"
                  type="button"
                  onClick={handleShareCatalogCartaWhatsApp}
                  disabled={sharingWhatsAppCarta}
                  title="Gerar link único da carta montada e abrir o chat do WhatsApp com a mensagem pré-formatada"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2E6B34] hover:bg-[#235428] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {sharingWhatsAppCarta ? (
                    <span
                      className="inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <MessageCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {sharingWhatsAppCarta
                      ? 'Gerando link...'
                      : 'Compartilhar Carta via WhatsApp'}
                  </span>
                </button>

                <button
                  id="btn-exportar-selecao"
                  type="button"
                  onClick={() => handleExportFilteredSelection('csv')}
                  disabled={filteredTeas.length === 0}
                  title="Baixar a lista atual de blends filtrados como planilha CSV para conferência comercial"
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD5C7] bg-white hover:border-[#8B2635] hover:bg-[#FAF5EE] text-[#1E1B18] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4 text-[#8B2635] shrink-0" />
                  <span>
                    {exportedSelectionState?.format === 'csv'
                      ? 'Planilha CSV Baixada'
                      : 'Exportar CSV'}
                  </span>
                </button>

                <button
                  id="btn-exportar-selecao-xlsx"
                  type="button"
                  onClick={() => handleExportFilteredSelection('xlsx')}
                  disabled={filteredTeas.length === 0}
                  title="Baixar a lista atual de blends filtrados como pasta de trabalho Excel (.xlsx) com resumo analítico"
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#2E6B34]/40 bg-[#F4FAF5] hover:bg-[#2E6B34] hover:text-white text-[#235428] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>
                    {exportedSelectionState?.format === 'xlsx'
                      ? 'Planilha XLSX Baixada'
                      : 'Exportar XLSX'}
                  </span>
                </button>
              </div>
            </div>

            {whatsAppCartaShareState && (
              <div
                id="curadoria-whatsapp-share-banner"
                role="status"
                aria-live="polite"
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                  whatsAppCartaShareState.error
                    ? 'bg-[#8B2635]/10 border-[#8B2635]/30 text-[#8B2635]'
                    : 'bg-[#F4FAF5] border-[#2E6B34]/40 text-[#1E1B18]'
                }`}
              >
                {whatsAppCartaShareState.error ? (
                  <p className="font-medium">{whatsAppCartaShareState.error}</p>
                ) : (
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] block">
                      {whatsAppCartaShareState.syncedToCloud
                        ? 'Link único da carta salvo na nuvem e pronto para WhatsApp'
                        : 'Link único da carta gerado e pronto para WhatsApp'}
                    </span>
                    <p className="font-mono text-[11px] text-[#5C564D] truncate">
                      {whatsAppCartaShareState.shareUrl}
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!whatsAppCartaShareState.error && whatsAppCartaShareState.shareUrl && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyShareUrlToClipboard(
                            whatsAppCartaShareState.shareUrl
                          );
                          if (ok) {
                            setWhatsAppCartaShareState((curr) =>
                              curr ? { ...curr, copied: true } : curr
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#CDE5D2] bg-white font-semibold text-[#1E1B18] cursor-pointer whitespace-nowrap"
                      >
                        {whatsAppCartaShareState.copied ? 'Link Copiado!' : 'Copiar Link'}
                      </button>
                      <a
                        id="curadoria-whatsapp-open-chat-link"
                        href={whatsAppCartaShareState.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#2E6B34] hover:bg-[#235428] text-white font-semibold whitespace-nowrap inline-flex items-center gap-1.5"
                      >
                        Abrir WhatsApp
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setWhatsAppCartaShareState(null)}
                    aria-label="Fechar aviso"
                    className="px-2 py-1 rounded-lg text-[#666056] hover:text-[#1E1B18] font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {compareBlendIds.length > 0 && (
              <div
                id="curadoria-comparar-bar"
                role="status"
                className="p-3 rounded-xl border border-[#E5DACB] bg-white flex flex-wrap items-center justify-between gap-2.5 text-xs"
              >
                <span className="inline-flex items-center gap-2 font-medium text-[#1E1B18]">
                  <Columns2 className="w-4 h-4 text-[#8B2635] shrink-0" />
                  <span>
                    {compareBlendIds
                      .map((id) => curatedTeas.find((t) => t.id === id)?.name || id)
                      .join(' × ')}
                    {compareBlendIds.length === 1 ? ' · Selecione o 2º blend para comparar' : ''}
                  </span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCompareModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Comparar Lado a Lado
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareBlendIds([])}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] text-[#635B4E] text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Limpar
                  </button>
                </div>
              </div>
            )}

            {/* Curated Tea Cards Section with Dedicated Theme Selector */}
            <section
              id="curadoria-catalogo-blends"
              data-card-theme={curadoriaCardsTheme}
              className="space-y-5"
            >
              <div
                style={{ '--talcha-cascade-idx': 2 } as React.CSSProperties}
                className={`${curadoriaViewTick > 0 ? 'talcha-view-cascade-item ' : ''}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${
                      isCuradoriaCardsDark
                        ? 'bg-[#C68A36] ring-2 ring-[#C68A36]/25'
                        : 'bg-[#8B2635] ring-2 ring-[#8B2635]/20'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight">
                      Paleta dos Cards de Chás
                    </span>
                    <span className="text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight">
                      {isCuradoriaCardsDark
                        ? 'Tema Escuro ativo nos cards · Contraste noturno'
                        : 'Tema Claro ativo nos cards · Fundo pergaminho'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div
                    id="curadoria-cards-theme-selector"
                    role="group"
                    aria-label="Selecionar tema dos cards de chás"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#13110E] border border-[#DDD5C7] dark:border-[#383229]"
                  >
                    <button
                      id="btn-cards-theme-light"
                      type="button"
                      aria-pressed={!isCuradoriaCardsDark}
                      onClick={() => handleChangeCuradoriaCardsTheme('light')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        !isCuradoriaCardsDark
                          ? 'bg-[#8B2635] text-white shadow-xs'
                          : 'text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Claro</span>
                    </button>
                    <button
                      id="btn-cards-theme-dark"
                      type="button"
                      aria-pressed={isCuradoriaCardsDark}
                      onClick={() => handleChangeCuradoriaCardsTheme('dark')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        isCuradoriaCardsDark
                          ? 'bg-[#8B2635] text-white shadow-xs'
                          : 'text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Escuro</span>
                    </button>
                  </div>

                  <button
                    id="btn-apresentacao-guiada-sommelier"
                    type="button"
                    onClick={() => handleOpenSalaoFullscreen(null, true)}
                    title="Abrir apresentação guiada para sommeliers com roteiro de mesa, cronômetro e harmonizações em tempo real"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2E6B34] bg-[#2E6B34] hover:bg-[#245629] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Wine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Apresentação Guiada · Sommelier</span>
                  </button>

                  <button
                    id="btn-apresentacao-salao"
                    type="button"
                    onClick={() => handleOpenSalaoFullscreen(null, false)}
                    title="Abrir apresentação da curadoria em tela cheia para mostrar ao cliente no salão"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Modo Salão · Tela Cheia</span>
                  </button>
                </div>
              </div>

              <div
                id="curadoria-blends-origem-folha-filtro"
                role="group"
                aria-label="Filtros por país de origem e tipo de folha"
                style={{ '--talcha-cascade-idx': 3 } as React.CSSProperties}
                className={`${curadoriaViewTick > 0 ? 'talcha-view-cascade-item ' : ''}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-3 shadow-2xs`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight">
                      Filtro por País de Origem &amp; Tipo de Folha
                    </span>
                    <span className="text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight">
                      Combine terroir de origem e cultivar botânico para montar a carta ideal
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="text-[#635B4E] dark:text-[#A8A095]">
                      <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                        {filteredTeas.length}
                      </strong>{' '}
                      de {curatedTeas.length} blends
                    </span>
                    {(selectedCountryFilter !== 'todos' || selectedLeafTypeFilter !== 'todos') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCountryFilter('todos');
                          setSelectedLeafTypeFilter('todos');
                        }}
                        className="text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                      País de Origem:
                    </span>
                    <button
                      id="btn-curadoria-blends-pais-todos"
                      type="button"
                      aria-pressed={selectedCountryFilter === 'todos'}
                      onClick={() => setSelectedCountryFilter('todos')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        selectedCountryFilter === 'todos'
                          ? 'bg-[#8B2635] text-white'
                          : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                      }`}
                    >
                      Todos · {curatedTeas.length}
                    </button>
                    {COUNTRY_ORIGIN_FILTER_OPTIONS.map((opt) => {
                      const active = selectedCountryFilter === opt.id;
                      const optCount = curatedTeas.filter((t) =>
                        matchesCountryOriginFilter(t, opt.id)
                      ).length;
                      return (
                        <button
                          key={opt.id}
                          id={`btn-curadoria-blends-pais-${opt.id}`}
                          type="button"
                          aria-pressed={active}
                          title={opt.hintPt}
                          onClick={() => setSelectedCountryFilter(opt.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                            active
                              ? 'bg-[#8B2635] text-white'
                              : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                          }`}
                        >
                          {opt.pt} · {optCount}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1">
                      Tipo de Folha:
                    </span>
                    <button
                      id="btn-curadoria-blends-folha-todos"
                      type="button"
                      aria-pressed={selectedLeafTypeFilter === 'todos'}
                      onClick={() => setSelectedLeafTypeFilter('todos')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        selectedLeafTypeFilter === 'todos'
                          ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white'
                          : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                      }`}
                    >
                      Todas · {curatedTeas.length}
                    </button>
                    {LEAF_TYPE_FILTER_OPTIONS.map((opt) => {
                      const active = selectedLeafTypeFilter === opt.id;
                      const optCount = curatedTeas.filter((t) =>
                        matchesLeafTypeFilter(t, opt.id)
                      ).length;
                      return (
                        <button
                          key={opt.id}
                          id={`btn-curadoria-blends-folha-${opt.id}`}
                          type="button"
                          aria-pressed={active}
                          title={opt.hintPt}
                          onClick={() => setSelectedLeafTypeFilter(opt.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                            active
                              ? 'bg-[#1E1B18] dark:bg-[#8B2635] text-white'
                              : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                          }`}
                        >
                          {opt.pt} · {optCount}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div
                id="curadoria-blends-cafeina-intensidade-filtro"
                role="group"
                aria-label="Filtro rápido por nível de cafeína e intensidade de sabor"
                style={{ '--talcha-cascade-idx': 4 } as React.CSSProperties}
                className={`${curadoriaViewTick > 0 ? 'talcha-view-cascade-item ' : ''}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-2.5 shadow-2xs`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight">
                      Filtro Rápido · Nível de Cafeína &amp; Intensidade de Sabor
                    </span>
                    <span className="text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight">
                      Alterne instantaneamente entre perfis suaves, moderados, intensos ou sem cafeína
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="text-[#635B4E] dark:text-[#A8A095]">
                      <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                        {filteredTeas.length}
                      </strong>{' '}
                      de {curatedTeas.length} blends
                    </span>
                    {selectedCaffeineIntensityFilter !== 'todos' && (
                      <button
                        type="button"
                        onClick={() => handleSelectCaffeineIntensityFilter('todos')}
                        className="text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]">
                  <button
                    id="btn-curadoria-blends-intensidade-todos"
                    type="button"
                    aria-pressed={selectedCaffeineIntensityFilter === 'todos'}
                    onClick={() => handleSelectCaffeineIntensityFilter('todos')}
                    className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      selectedCaffeineIntensityFilter === 'todos'
                        ? 'bg-[#8B2635] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                    }`}
                  >
                    Todos · {curatedTeas.length}
                  </button>
                  {CAFFEINE_INTENSITY_FILTER_OPTIONS.map((opt) => {
                    const active = selectedCaffeineIntensityFilter === opt.id;
                    const optCount = curatedTeas.filter((t) =>
                      matchesCaffeineIntensityFilter(t, opt.id)
                    ).length;
                    return (
                      <button
                        key={opt.id}
                        id={`btn-curadoria-blends-intensidade-${opt.id}`}
                        type="button"
                        aria-pressed={active}
                        title={opt.hintPt}
                        onClick={() => handleSelectCaffeineIntensityFilter(opt.id)}
                        className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? opt.id === 'descafeinado'
                              ? 'bg-[#2E6B34] text-white shadow-xs'
                              : opt.id === 'moderado'
                                ? 'bg-[#9A631A] text-white shadow-xs'
                                : 'bg-[#8B2635] text-white shadow-xs'
                            : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                        }`}
                      >
                        {opt.pt} · {optCount}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                id="curadoria-blends-cafeina-rapido-filtro"
                role="group"
                aria-label="Filtro rápido para separar chás com cafeína, cafeína moderada e opções sem cafeína"
                style={{ '--talcha-cascade-idx': 5 } as React.CSSProperties}
                className={`${curadoriaViewTick > 0 ? 'talcha-view-cascade-item ' : ''}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-2.5 shadow-2xs`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight">
                      Filtro Rápido · Cafeína &amp; Infusões
                    </span>
                    <span className="text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight">
                      Separe instantaneamente chás com cafeína, cafeína moderada e infusões sem cafeína
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="text-[#635B4E] dark:text-[#A8A095]">
                      <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                        {filteredTeas.length}
                      </strong>{' '}
                      de {curatedTeas.length} blends
                    </span>
                    {selectedCaffeineLevelFilter !== 'todos' && (
                      <button
                        type="button"
                        onClick={() => handleSelectCaffeineLevelFilter('todos')}
                        className="text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]">
                  <button
                    id="btn-curadoria-blends-cafeina-todos"
                    type="button"
                    aria-pressed={selectedCaffeineLevelFilter === 'todos'}
                    onClick={() => handleSelectCaffeineLevelFilter('todos')}
                    className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      selectedCaffeineLevelFilter === 'todos'
                        ? 'bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                    }`}
                  >
                    Todos · {curatedTeas.length}
                  </button>
                  {CAFFEINE_LEVEL_FILTER_OPTIONS.map((opt) => {
                    const active = selectedCaffeineLevelFilter === opt.id;
                    const optCount = curatedTeas.filter((t) =>
                      matchesCaffeineLevelFilter(t, opt.id)
                    ).length;
                    const activeClass =
                      opt.id === 'sem_cafeina'
                        ? 'bg-[#2E6B34] text-white shadow-xs'
                        : opt.id === 'cafeina_moderada'
                          ? 'bg-[#9A631A] text-white shadow-xs'
                          : 'bg-[#8B2635] text-white shadow-xs';
                    return (
                      <button
                        key={opt.id}
                        id={`btn-curadoria-blends-cafeina-${opt.id}`}
                        type="button"
                        aria-pressed={active}
                        title={opt.hintPt}
                        onClick={() => handleSelectCaffeineLevelFilter(opt.id)}
                        className={`talcha-caffeine-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? activeClass
                            : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                        }`}
                      >
                        {opt.pt} · {optCount}
                      </button>
                    );
                  })}
                </div>
                {selectedCaffeineLevelFilter !== 'todos' && (
                  <div
                    key={selectedCaffeineLevelFilter}
                    className={`talcha-caffeine-banner-enter pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620] flex flex-wrap items-center justify-between gap-2 text-xs ${
                      selectedCaffeineLevelFilter === 'sem_cafeina'
                        ? 'text-[#235428] dark:text-[#7FE08A]'
                        : selectedCaffeineLevelFilter === 'cafeina_moderada'
                          ? 'text-[#9A631A] dark:text-[#F3D78E]'
                          : 'text-[#8B2635] dark:text-[#E88E9B]'
                    }`}
                  >
                    <span className="font-medium">
                      {selectedCaffeineLevelFilter === 'sem_cafeina'
                        ? 'Destaque ativo: Infusões 100% livres de cafeína para serviço noturno, spas e público sensível à teína.'
                        : selectedCaffeineLevelFilter === 'cafeina_moderada'
                          ? 'Destaque ativo: Blends de cafeína moderada equilibrados com L-teanina para foco contínuo.'
                          : 'Destaque ativo: Chás pretos e verdes ricos em cafeína natural para energia matinal e digestivos.'}
                    </span>
                    <span className="tabular-nums font-semibold">
                      {filteredTeas.length} em destaque
                    </span>
                  </div>
                )}
              </div>

              <div
                id="curadoria-harmonizacao-filtro"
                role="group"
                aria-label="Filtro rápido por tipo de prato e harmonização"
                style={{ '--talcha-cascade-idx': 6 } as React.CSSProperties}
                className={`${curadoriaViewTick > 0 ? 'talcha-view-cascade-item ' : ''}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-2.5 shadow-2xs`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight">
                      Filtro Rápido por Prato &amp; Harmonização
                    </span>
                    <span className="text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight">
                      Refine instantaneamente os blends exibidos conforme o cardápio do salão
                    </span>
                  </div>
                  <div
                    key={`pairing-status-${selectedDishPairingFilter}-${filteredTeas.length}`}
                    className="talcha-pairing-status-enter flex items-center gap-2 text-xs tabular-nums"
                  >
                    <span className="text-[#635B4E] dark:text-[#A8A095]">
                      <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                        {filteredTeas.length}
                      </strong>{' '}
                      de {curatedTeas.length} blends
                    </span>
                    {selectedDishPairingFilter !== 'todos' && (
                      <button
                        type="button"
                        onClick={() => handleSelectDishPairingFilter('todos')}
                        className="talcha-pairing-filter-btn text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]">
                  <button
                    id="btn-curadoria-harmonizacao-todos"
                    type="button"
                    aria-pressed={selectedDishPairingFilter === 'todos'}
                    onClick={() => handleSelectDishPairingFilter('todos')}
                    className={`talcha-pairing-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedDishPairingFilter === 'todos'
                        ? 'bg-[#8B2635] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                    }`}
                  >
                    Todos os Pratos
                  </button>
                  {DISH_PAIRING_FILTER_OPTIONS.map((opt) => {
                    const active = selectedDishPairingFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        id={`btn-curadoria-harmonizacao-${opt.id}`}
                        type="button"
                        aria-pressed={active}
                        title={opt.hintPt}
                        onClick={() => handleSelectDishPairingFilter(opt.id)}
                        className={`talcha-pairing-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#8B2635] text-white shadow-xs'
                            : 'bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50'
                        }`}
                      >
                        {opt.pt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {displayedTeas.length === 0 ? (
                <div
                  key={`empty-${selectedDishPairingFilter}-${selectedCategory}-${caffeineTransitionTick}-${pairingTransitionTick}-${seasonalTransitionTick}`}
                  className={`${
                    curadoriaCardAnimKind === 'seasonal' && seasonalTransitionTick > 0
                      ? 'talcha-seasonal-card-cascade '
                      : curadoriaCardAnimKind === 'pairing' && pairingTransitionTick > 0
                        ? 'talcha-pairing-card-cascade '
                        : 'talcha-caffeine-banner-enter '
                  }md:col-span-2 rounded-3xl border p-8 text-center space-y-3 transition-colors ${
                    isCuradoriaCardsDark
                      ? 'bg-[#151310] border-[#332D26] text-[#FAF8F5]'
                      : 'bg-white border-[#E5DACB] text-[#1E1B18]'
                  }`}
                >
                  <p
                    className={`font-serif-editorial text-xl font-bold ${
                      isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                    }`}
                  >
                    Nenhum blend encontrado para esta combinação de filtros
                  </p>
                  <p
                    className={`text-xs ${
                      isCuradoriaCardsDark ? 'text-[#B8AFA2]' : 'text-[#635B4E]'
                    }`}
                  >
                    Tente limpar os filtros de período sazonal, categoria, país de origem, tipo de folha, cafeína, intensidade ou prato para visualizar toda a seleção.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('todos');
                      setSelectedCountryFilter('todos');
                      setSelectedLeafTypeFilter('todos');
                      setSelectedCaffeineIntensityFilter('todos');
                      setSelectedCaffeineLevelFilter('todos');
                      setSelectedDishPairingFilter('todos');
                      setOnlySeasonalRecommended(false);
                      setSeasonalSelectionMode('current');
                      setSelectedSeasonalMonth(currentMonthIndex);
                      setSelectedSeasonalSeason(getSeasonForMonth(currentMonthIndex));
                      setPairingTransitionTick((c) => c + 1);
                      setCuradoriaCardAnimKind('pairing');
                      setSearchQuery('');
                    }}
                    className="talcha-pairing-filter-btn px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : displayedTeas.map((tea, teaIndex) => {
                const originMeta = resolveBlendOriginLeaf(tea, 'pt');
                const intensityMeta = resolveBlendCaffeineIntensity(tea, 'pt');
                const isCaffeineHighlightActive =
                  selectedCaffeineLevelFilter !== 'todos' ||
                  selectedCaffeineIntensityFilter !== 'todos';
                const caffeineMeterBars =
                  intensityMeta.caffeineId === 'com_cafeina'
                    ? 3
                    : intensityMeta.caffeineId === 'cafeina_moderada'
                      ? 2
                      : 0;
                const caffeineMeterTone =
                  intensityMeta.caffeineId === 'sem_cafeina'
                    ? isCuradoriaCardsDark
                      ? 'bg-[#7FE08A]'
                      : 'bg-[#2E6B34]'
                    : intensityMeta.caffeineId === 'cafeina_moderada'
                      ? isCuradoriaCardsDark
                        ? 'bg-[#F3D78E]'
                        : 'bg-[#C68A36]'
                      : isCuradoriaCardsDark
                        ? 'bg-[#E88E9B]'
                        : 'bg-[#8B2635]';
                const isSelectedInEdit =
                  Boolean(editingCarta) &&
                  curatorDraft.blendsText
                    .split(/[,\n]+/)
                    .map((item) => item.trim().toLowerCase())
                    .includes(tea.name.toLowerCase());

                const currentDicaPro =
                  curatorDraft.dicasHarmonizacao?.[tea.id] ??
                  curatorDraft.dicasHarmonizacao?.[tea.name] ??
                  '';

                const seasonalEval = getTeaSeasonalEvaluation(tea);
                const isSeasonalCurrentMonth = seasonalEval.isRecommended;

                const originBadgePalette = (() => {
                  switch (originMeta.originId) {
                    case 'ceilao':
                      return isCuradoriaCardsDark
                        ? 'bg-[#1C1814]/95 text-[#FAF8F5] border-[#4A3B28]'
                        : 'bg-[#FAF7F2]/95 text-[#1E1B18] border-[#D8C5A3]';
                    case 'japao':
                      return isCuradoriaCardsDark
                        ? 'bg-[#1C1814]/95 text-[#FAF8F5] border-[#2C492E]'
                        : 'bg-[#FAF7F2]/95 text-[#1E1B18] border-[#BCD4BF]';
                    case 'china':
                      return isCuradoriaCardsDark
                        ? 'bg-[#1C1814]/95 text-[#FAF8F5] border-[#542830]'
                        : 'bg-[#FAF7F2]/95 text-[#1E1B18] border-[#DFC0C4]';
                    default:
                      return isCuradoriaCardsDark
                        ? 'bg-[#1C1814]/95 text-[#FAF8F5] border-[#294A3F]'
                        : 'bg-[#FAF7F2]/95 text-[#1E1B18] border-[#BFD4CC]';
                  }
                })();
                const originIconTone = (() => {
                  switch (originMeta.originId) {
                    case 'ceilao':
                      return isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#9B5B16]';
                    case 'japao':
                      return isCuradoriaCardsDark ? 'text-[#7FE08A]' : 'text-[#235428]';
                    case 'china':
                      return isCuradoriaCardsDark ? 'text-[#E88E9B]' : 'text-[#8B2635]';
                    default:
                      return isCuradoriaCardsDark ? 'text-[#7AD0B0]' : 'text-[#2E5E4E]';
                  }
                })();

                return (
                  <div
                    key={`${tea.id}-${caffeineTransitionTick}-${pairingTransitionTick}-${seasonalTransitionTick}-${selectedCaffeineLevelFilter}-${selectedCaffeineIntensityFilter}-${selectedDishPairingFilter}-${selectedCategory}-${seasonalSelectionMode}-${selectedSeasonalMonth}-${selectedSeasonalSeason}`}
                    data-origin={originMeta.originId}
                    data-seasonal={isSeasonalCurrentMonth ? 'true' : undefined}
                    data-seasonal-recommended={
                      isSeasonalHighlightActive && isSeasonalCurrentMonth ? 'true' : undefined
                    }
                    data-seasonal-dimmed={
                      isSeasonalHighlightActive && !isSeasonalCurrentMonth ? 'true' : undefined
                    }
                    data-caffeine-level={intensityMeta.caffeineId}
                    data-caffeine-highlight={isCaffeineHighlightActive ? 'true' : undefined}
                    style={{ '--talcha-stagger-idx': teaIndex } as React.CSSProperties}
                    className={`talcha-curadoria-blend-card ${
                      curadoriaCardAnimKind === 'seasonal' && seasonalTransitionTick > 0
                        ? 'talcha-seasonal-card-cascade'
                        : curadoriaCardAnimKind === 'pairing' && pairingTransitionTick > 0
                          ? 'talcha-pairing-card-cascade'
                          : curadoriaCardAnimKind === 'caffeine' && caffeineTransitionTick > 0
                            ? 'talcha-caffeine-card-transition'
                            : curadoriaCardAnimKind === 'view' && curadoriaViewTick > 0
                              ? 'talcha-view-card-cascade'
                              : caffeineTransitionTick > 0
                                ? 'talcha-caffeine-card-transition'
                                : pairingTransitionTick > 0
                                  ? 'talcha-pairing-card-cascade'
                                  : seasonalTransitionTick > 0
                                    ? 'talcha-seasonal-card-cascade'
                                    : curadoriaViewTick > 0
                                      ? 'talcha-view-card-cascade'
                                      : 'talcha-curadoria-card-enter'
                    } group relative rounded-3xl border ${
                      isCuradoriaCardsDark
                        ? isSeasonalCurrentMonth
                          ? 'bg-[#151310] border-[#4EA858]/50 hover:border-[#E88E9B]/55'
                          : 'bg-[#151310] border-[#332D26] hover:border-[#E88E9B]/55'
                        : isSeasonalCurrentMonth
                          ? 'bg-white border-[#2E6B34]/40 hover:border-[#8B2635]/50'
                          : 'bg-white border-[#E5DACB] hover:border-[#8B2635]/50'
                    } overflow-hidden flex flex-col justify-between`}
                  >
                    <span
                      id={`badge-origem-${tea.id}`}
                      data-origin={originMeta.originId}
                      title={`${originMeta.countryLabel} · ${originMeta.leafLabel}`}
                      aria-label={`Origem: ${originMeta.countryLabel} (${originMeta.leafLabel})`}
                      className={`absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wider shadow-md backdrop-blur-xs pointer-events-none ${originBadgePalette}`}
                    >
                      <Globe className={`w-3 h-3 shrink-0 ${originIconTone}`} aria-hidden="true" />
                      <span>{originMeta.countryLabel}</span>
                    </span>
                    {isSeasonalCurrentMonth && (
                      <span
                        id={`badge-sazonal-${tea.id}`}
                        data-seasonal="true"
                        data-seasonal-month={String(selectedSeasonalMonth + 1)}
                        title={`Recomendado em ${activeSeasonalPeriodFullLabel} · Priorizar na curadoria`}
                        aria-label={`Recomendado para ${activeSeasonalPeriodFullLabel}`}
                        className={`absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E6B34] text-white border ${
                          isCuradoriaCardsDark ? 'border-[#151310]' : 'border-white/90'
                        } text-[11px] font-bold uppercase tracking-wider shadow-md pointer-events-none`}
                      >
                        <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>
                          {isSeasonalHighlightActive
                            ? `Recomendado · ${activeSeasonalPeriodShortLabel}`
                            : 'Sazonal'}
                        </span>
                      </span>
                    )}
                    {tea.image && (
                      <BlendImageOptimized
                        src={tea.image}
                        alt={tea.name}
                        width={640}
                        height={400}
                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 460px"
                        className="w-full h-full object-cover talcha-curadoria-blend-card-img"
                        wrapperClassName={`relative w-full aspect-[16/10] overflow-hidden border-b ${
                          isCuradoriaCardsDark
                            ? 'bg-[#1E1B18] border-[#332D26]'
                            : 'bg-[#F3EDE2] border-[#E5DACB]'
                        }`}
                      />
                    )}
                    <div className={tea.image ? 'p-6' : 'pt-12 px-6 pb-6'}>
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div>
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider ${
                              isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#9B661C]'
                            }`}
                          >
                            {tea.categoryLabel} · {originMeta.countryLabel} · {originMeta.leafTypeLabel}
                          </span>
                          <h3
                            className={`font-serif-editorial text-2xl font-bold mt-0.5 ${
                              isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                            }`}
                          >
                            {tea.name}
                          </h3>
                          <div
                            className={`text-xs flex flex-wrap items-center gap-1.5 mt-0.5 ${
                              isCuradoriaCardsDark ? 'text-[#B8AFA2]' : 'text-[#706B63]'
                            }`}
                          >
                            <span>{tea.type}</span>
                            <span aria-hidden="true">·</span>
                            <span className="talcha-caffeine-readout inline-flex items-center gap-1.5">
                              <span>{intensityMeta.caffeineLabel}</span>
                              <span
                                className="talcha-caffeine-meter"
                                aria-hidden="true"
                                title={intensityMeta.caffeineLabel}
                              >
                                {[1, 2, 3].map((step) => (
                                  <span
                                    key={step}
                                    className={`talcha-caffeine-meter-bar ${
                                      step <= caffeineMeterBars
                                        ? caffeineMeterTone
                                        : isCuradoriaCardsDark
                                          ? 'bg-[#332D26]'
                                          : 'bg-[#DDD5C7]'
                                    }`}
                                  />
                                ))}
                              </span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Intensidade {intensityMeta.intensityLabel}</span>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isCuradoriaCardsDark
                              ? 'bg-[#2F1D21] text-[#E88E9B]'
                              : 'bg-[#8B2635]/10 text-[#8B2635]'
                          }`}
                        >
                          {tea.badge}
                        </span>
                      </div>

                      <p
                        className={`text-sm font-medium mb-3 leading-relaxed ${
                          isCuradoriaCardsDark ? 'text-[#E8DFD2]' : 'text-[#38271D]'
                        }`}
                      >
                        "{tea.headline}"
                      </p>

                      {isSeasonalHighlightActive && isSeasonalCurrentMonth && (
                        <p
                          className={`text-xs font-medium mb-3 leading-relaxed ${
                            isCuradoriaCardsDark ? 'text-[#7FE08A]' : 'text-[#235428]'
                          }`}
                        >
                          <strong>Destaque {activeSeasonalPeriodShortLabel}:</strong>{' '}
                          {seasonalEval.resolved.curationReason}
                        </p>
                      )}

                      <div
                        className={`space-y-2.5 text-xs p-4 rounded-2xl border ${
                          isCuradoriaCardsDark
                            ? 'text-[#C2B8AA] bg-[#1F1C18] border-[#332D26]'
                            : 'text-[#524B40] bg-[#FAF7F2] border-[#EBE4D8]'
                        }`}
                      >
                        <div>
                          <strong
                            className={`block font-semibold mb-0.5 ${
                              isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                            }`}
                          >
                            Harmonização Recomendada:
                          </strong>
                          <span>{tea.pairings}</span>
                        </div>

                        <div
                          className={`flex items-center gap-2 pt-2 border-t ${
                            isCuradoriaCardsDark
                              ? 'border-[#332D26] text-[#B8AFA2]'
                              : 'border-[#E5DACB] text-[#706B63]'
                          }`}
                        >
                          <Clock
                            className={`w-3.5 h-3.5 ${
                              isCuradoriaCardsDark ? 'text-[#E88E9B]' : 'text-[#8B2635]'
                            }`}
                          />
                          <span>Ritual de Serviço: {tea.ritual}</span>
                        </div>
                      </div>

                      {(() => {
                        const tasting = resolveAdvancedTastingNotes(tea, 'pt', customTastingNotes);
                        const isEditingTasting = editingTastingTeaId === tea.id;
                        const isSavedTasting = savedTastingTeaId === tea.id;
                        const renderMeter = (score: number) => (
                          <div className="flex items-center gap-1" aria-hidden="true">
                            {[1, 2, 3, 4, 5].map((step) => (
                              <span
                                key={step}
                                className={`h-1.5 flex-1 rounded-full transition-colors ${
                                  step <= score
                                    ? isCuradoriaCardsDark
                                      ? 'bg-[#E88E9B]'
                                      : 'bg-[#8B2635]'
                                    : isCuradoriaCardsDark
                                      ? 'bg-[#2E2922]'
                                      : 'bg-[#E2D8C8]'
                                }`}
                              />
                            ))}
                          </div>
                        );

                        return (
                          <div
                            id={`notas-degustacao-${tea.id}`}
                            data-testid="notas-degustacao-avancadas"
                            className={`mt-4 pt-4 border-t space-y-3 ${
                              isCuradoriaCardsDark ? 'border-[#2E2922]' : 'border-[#EBE4D8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <h4
                                  className={`text-[11px] font-bold uppercase tracking-wider ${
                                    isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                                  }`}
                                >
                                  Notas de Degustação Avançadas
                                </h4>
                                <span
                                  className={`text-[11px] ${
                                    isCuradoriaCardsDark ? 'text-[#A8A095]' : 'text-[#6E6659]'
                                  }`}
                                >
                                  {isSavedTasting
                                    ? 'Notas atualizadas na ficha do blend'
                                    : tasting.isCustomized
                                      ? 'Nota personalizada pelo sommelier'
                                      : 'Perfil sensorial · Acidez, corpo e retrogosto'}
                                </span>
                              </div>
                              <button
                                id={`btn-editar-degustacao-${tea.id}`}
                                type="button"
                                onClick={() =>
                                  isEditingTasting
                                    ? setEditingTastingTeaId(null)
                                    : handleStartEditTasting(tea)
                                }
                                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  isCuradoriaCardsDark
                                    ? 'border-[#383229] bg-[#1C1915] hover:border-[#E88E9B] text-[#FAF8F5]'
                                    : 'border-[#DDD5C7] bg-white hover:border-[#8B2635] text-[#1E1B18]'
                                }`}
                              >
                                {isEditingTasting ? 'Fechar' : 'Editar notas'}
                              </button>
                            </div>

                            {isEditingTasting ? (
                              <div
                                className={`p-3.5 rounded-2xl border space-y-3 ${
                                  isCuradoriaCardsDark
                                    ? 'bg-[#1A1713] border-[#332D26]'
                                    : 'bg-[#FAF7F2] border-[#E5DACB]'
                                }`}
                              >
                                {[
                                  {
                                    key: 'acidity' as const,
                                    label: 'Acidez',
                                    score: tastingDraftForm.acidityScore,
                                    note: tastingDraftForm.acidityNote,
                                    onScore: (v: number) =>
                                      setTastingDraftForm((p) => ({ ...p, acidityScore: v })),
                                    onNote: (v: string) =>
                                      setTastingDraftForm((p) => ({ ...p, acidityNote: v })),
                                    inputId: `input-degustacao-acidez-${tea.id}`,
                                  },
                                  {
                                    key: 'body' as const,
                                    label: 'Corpo',
                                    score: tastingDraftForm.bodyScore,
                                    note: tastingDraftForm.bodyNote,
                                    onScore: (v: number) =>
                                      setTastingDraftForm((p) => ({ ...p, bodyScore: v })),
                                    onNote: (v: string) =>
                                      setTastingDraftForm((p) => ({ ...p, bodyNote: v })),
                                    inputId: `input-degustacao-corpo-${tea.id}`,
                                  },
                                  {
                                    key: 'aftertaste' as const,
                                    label: 'Retrogosto',
                                    score: tastingDraftForm.aftertasteScore,
                                    note: tastingDraftForm.aftertasteNote,
                                    onScore: (v: number) =>
                                      setTastingDraftForm((p) => ({ ...p, aftertasteScore: v })),
                                    onNote: (v: string) =>
                                      setTastingDraftForm((p) => ({ ...p, aftertasteNote: v })),
                                    inputId: `input-degustacao-retrogosto-${tea.id}`,
                                  },
                                ].map((row) => (
                                  <div key={row.key} className="space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <label
                                        htmlFor={row.inputId}
                                        className={`text-[11px] font-semibold ${
                                          isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                        }`}
                                      >
                                        {row.label}
                                      </label>
                                      <div className="inline-flex items-center gap-1">
                                        {[1, 2, 3, 4, 5].map((lv) => (
                                          <button
                                            key={lv}
                                            type="button"
                                            onClick={() => row.onScore(lv)}
                                            aria-label={`${row.label} nível ${lv} de 5`}
                                            className={`w-6 h-6 rounded-md text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                                              row.score === lv
                                                ? 'bg-[#8B2635] text-white'
                                                : isCuradoriaCardsDark
                                                  ? 'bg-[#12100E] text-[#A8A095] border border-[#383229]'
                                                  : 'bg-white text-[#635B4E] border border-[#DDD5C7]'
                                            }`}
                                          >
                                            {lv}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    <input
                                      id={row.inputId}
                                      type="text"
                                      maxLength={180}
                                      value={row.note}
                                      onChange={(ev) => row.onNote(ev.target.value)}
                                      className={`w-full px-2.5 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                                        isCuradoriaCardsDark
                                          ? 'border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]'
                                          : 'border-[#DDD5C7] bg-white text-[#1E1B18] placeholder:text-[#8A8275]'
                                      }`}
                                    />
                                  </div>
                                ))}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  {tasting.isCustomized ? (
                                    <button
                                      type="button"
                                      onClick={() => handleResetTastingNotes(tea.id)}
                                      className={`text-[11px] font-semibold underline cursor-pointer ${
                                        isCuradoriaCardsDark ? 'text-[#B8AFA2]' : 'text-[#6E6659]'
                                      }`}
                                    >
                                      Restaurar padrão
                                    </button>
                                  ) : (
                                    <span />
                                  )}
                                  <button
                                    id={`btn-salvar-degustacao-${tea.id}`}
                                    type="button"
                                    onClick={() => handleSaveTastingNotes(tea.id)}
                                    className="px-3 py-1.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    Salvar Notas
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <div className="space-y-1">
                                    <div className="flex items-baseline justify-between gap-1 text-[11px]">
                                      <span
                                        className={`font-semibold ${
                                          isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                        }`}
                                      >
                                        Acidez
                                      </span>
                                      <span
                                        className={`tabular-nums font-medium ${
                                          isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                                        }`}
                                      >
                                        {tasting.acidityScore}/5 · {tasting.acidityLabel}
                                      </span>
                                    </div>
                                    {renderMeter(tasting.acidityScore)}
                                  </div>
                                  <div className="space-y-1">
                                    <div className="flex items-baseline justify-between gap-1 text-[11px]">
                                      <span
                                        className={`font-semibold ${
                                          isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                        }`}
                                      >
                                        Corpo
                                      </span>
                                      <span
                                        className={`tabular-nums font-medium ${
                                          isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                                        }`}
                                      >
                                        {tasting.bodyScore}/5 · {tasting.bodyLabel}
                                      </span>
                                    </div>
                                    {renderMeter(tasting.bodyScore)}
                                  </div>
                                  <div className="space-y-1">
                                    <div className="flex items-baseline justify-between gap-1 text-[11px]">
                                      <span
                                        className={`font-semibold ${
                                          isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                        }`}
                                      >
                                        Retrogosto
                                      </span>
                                      <span
                                        className={`tabular-nums font-medium ${
                                          isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#8B2635]'
                                        }`}
                                      >
                                        {tasting.aftertasteScore}/5 · {tasting.aftertasteLabel}
                                      </span>
                                    </div>
                                    {renderMeter(tasting.aftertasteScore)}
                                  </div>
                                </div>
                                <dl
                                  className={`space-y-1 text-xs leading-relaxed ${
                                    isCuradoriaCardsDark ? 'text-[#C2B8AA]' : 'text-[#4E463B]'
                                  }`}
                                >
                                  <div>
                                    <dt
                                      className={`inline font-semibold ${
                                        isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                      }`}
                                    >
                                      Acidez:{' '}
                                    </dt>
                                    <dd className="inline">{tasting.acidityNote}</dd>
                                  </div>
                                  <div>
                                    <dt
                                      className={`inline font-semibold ${
                                        isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                      }`}
                                    >
                                      Corpo:{' '}
                                    </dt>
                                    <dd className="inline">{tasting.bodyNote}</dd>
                                  </div>
                                  <div>
                                    <dt
                                      className={`inline font-semibold ${
                                        isCuradoriaCardsDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18]'
                                      }`}
                                    >
                                      Retrogosto:{' '}
                                    </dt>
                                    <dd className="inline">{tasting.aftertasteNote}</dd>
                                  </div>
                                </dl>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <div
                        className={`mt-4 p-3.5 rounded-2xl border space-y-2 ${
                          isCuradoriaCardsDark
                            ? 'bg-[#1A1713] border-[#332D26]'
                            : 'bg-[#FAF7F2] border-[#E5DACB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`dica-pro-${tea.id}`}
                            className={`text-[11px] font-bold uppercase tracking-wider ${
                              isCuradoriaCardsDark ? 'text-[#F3D78E]' : 'text-[#8B2635]'
                            }`}
                          >
                            Dica Pro
                          </label>
                          {savedDicaTeaId === tea.id ? (
                            <span
                              className={`text-[10.5px] font-semibold ${
                                isCuradoriaCardsDark ? 'text-[#7FE08A]' : 'text-[#2E6B34]'
                              }`}
                            >
                              Salva na carta &amp; PDF
                            </span>
                          ) : currentDicaPro.trim() ? (
                            <span
                              className={`text-[10.5px] font-medium ${
                                isCuradoriaCardsDark ? 'text-[#A8A095]' : 'text-[#666056]'
                              }`}
                            >
                              Incluída no PDF final
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            id={`dica-pro-${tea.id}`}
                            type="text"
                            maxLength={CARTA_CHA_CONSTRAINTS.MAX_DICA_LEN}
                            value={currentDicaPro}
                            onChange={(ev) => handleUpdateDicaPro(tea.id, ev.target.value)}
                            onKeyDown={(ev) => {
                              if (ev.key === 'Enter') {
                                ev.preventDefault();
                                handleSaveDicaProCard(tea.id);
                              }
                            }}
                            placeholder="Instrução rápida de harmonização para o PDF..."
                            className={`flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                              isCuradoriaCardsDark
                                ? 'border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]'
                                : 'border-[#DDD5C7] bg-white text-[#1E1B18] placeholder:text-[#8A8275]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveDicaProCard(tea.id)}
                            className="px-3 py-1.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Salvar Dica
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            id={`btn-gerar-dica-ia-${tea.id}`}
                            type="button"
                            onClick={() => handleGenerateDicaProAi(tea)}
                            disabled={aiDicaLoadingId === tea.id}
                            title="Gerar sugestão de harmonização personalizada via Gemini com base no perfil deste blend"
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${
                              isCuradoriaCardsDark
                                ? 'border-[#4A3B28] bg-[#231D16] hover:border-[#8B2635] hover:bg-[#2D251C] text-[#F3D78E]'
                                : 'border-[#D8C5A3] bg-white hover:border-[#8B2635] hover:bg-[#FAF1E4] text-[#6B4A14]'
                            }`}
                          >
                            {aiDicaLoadingId === tea.id ? (
                              <span
                                className="inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {aiDicaLoadingId === tea.id ? 'Gerando...' : 'Gerar Dica com IA'}
                            </span>
                          </button>
                        </div>
                        {aiDicaError?.id === tea.id && (
                          <p
                            role="alert"
                            className={`text-[11px] font-medium leading-snug ${
                              isCuradoriaCardsDark ? 'text-[#E88E9B]' : 'text-[#8B2635]'
                            }`}
                          >
                            {aiDicaError.message}
                          </p>
                        )}
                      </div>

                      <SommelierBlendNotesPanel
                        blendId={tea.id}
                        blendName={tea.name}
                        language="pt"
                        isDark={isCuradoriaCardsDark}
                        variant="catalog"
                      />
                    </div>

                    <div
                      className={`p-4 border-t flex flex-wrap items-center justify-between gap-2 ${
                        isCuradoriaCardsDark
                          ? 'bg-[#1A1713] border-[#332D26]'
                          : 'bg-[#FAF7F2] border-[#E5DACB]'
                      }`}
                    >
                      {editingCarta ? (
                        <button
                          type="button"
                          onClick={() => handleToggleBlendInCuratorDraft(tea.name)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                            isSelectedInEdit
                              ? 'bg-[#2E6B34] text-white'
                              : isCuradoriaCardsDark
                                ? 'bg-[#1C1915] border border-[#E88E9B]/40 text-[#E88E9B] hover:bg-[#241E1A]'
                                : 'bg-white border border-[#8B2635]/30 text-[#8B2635] hover:bg-[#8B2635]/5'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isSelectedInEdit ? 'Na Carta em Edição' : 'Adicionar à Carta'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setLeadForm((prev) => ({
                              ...prev,
                              interest: `Amostra olfativa de ${tea.name}`,
                              notes: `Gostaria de conhecer o blend ${tea.name} para harmonização.`,
                            }));
                            setContactSubmitted(false);
                            setContactModalOpen(true);
                          }}
                          className={`text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                            isCuradoriaCardsDark
                              ? 'text-[#E88E9B] hover:text-[#F6B3BE]'
                              : 'text-[#8B2635] hover:text-[#721F2B]'
                          }`}
                        >
                          <span>Solicitar Amostra deste Blend</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          id={`btn-comparar-blend-${tea.id}`}
                          type="button"
                          aria-pressed={compareBlendIds.includes(tea.id)}
                          onClick={() => handleToggleCompareBlend(tea.id)}
                          title={`Comparar ${tea.name} lado a lado`}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            compareBlendIds.includes(tea.id)
                              ? 'border-[#8B2635] bg-[#8B2635] text-white'
                              : isCuradoriaCardsDark
                                ? 'border-[#383229] bg-[#1C1915] hover:bg-[#25201B] hover:border-[#E88E9B] text-[#FAF8F5]'
                                : 'border-[#DDD5C7] bg-white hover:bg-[#FAF5EE] hover:border-[#8B2635] text-[#1E1B18]'
                          }`}
                        >
                          <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{compareBlendIds.includes(tea.id) ? 'Comparando' : 'Comparar'}</span>
                        </button>

                        <button
                          id={`btn-configurar-push-${tea.id}`}
                          type="button"
                          onClick={() => {
                            setBlendPushInitialId(tea.id);
                            setBlendPushModalOpen(true);
                          }}
                          title={`Configurar notificações push para ${tea.name}`}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isCuradoriaCardsDark
                              ? 'border-[#383229] bg-[#1C1915] hover:bg-[#241E1A] hover:border-[#E88E9B] text-[#E88E9B]'
                              : 'border-[#C68A36]/60 bg-white hover:bg-[#FAF5EE] hover:border-[#8B2635] text-[#8B2635]'
                          }`}
                        >
                          <Bell
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isCuradoriaCardsDark ? 'text-[#E3B469]' : 'text-[#C68A36]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>Configurar Push</span>
                        </button>

                        <a
                          href={getWhatsAppUrl(`Olá! Gostaria de consultar a disponibilidade B2B do chá ${tea.name}.`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`p-2 rounded-xl transition-colors ${
                            isCuradoriaCardsDark
                              ? 'text-[#7FE08A] hover:bg-[#201D19]'
                              : 'text-[#2E6B34] hover:bg-white'
                          }`}
                          title="Consultar no WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </section>
              </div>
            )}
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────────────────
            CATÁLOGO DE BLENDS (BUSCA POR NOME OU BENEFÍCIOS ESPECÍFICOS)
        ───────────────────────────────────────────────────────────────────────── */}
        {activeTab === 'catalogo' && (
          <div className="space-y-8 animate-fadeIn">
            <CatalogoBlendsDashboardSection
              language="pt"
              establishmentName={curatorDraft.estabelecimento || undefined}
              requesterName={firebaseUser?.displayName || firebaseUser?.email || undefined}
              onAddToCarta={(blend) => {
                handleToggleBlendInCuratorDraft(blend.name);
                setActiveTab('carta');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenLeadModal={(interestType, recommendedTeaName) => {
                setLeadForm((prev) => ({
                  ...prev,
                  interest: recommendedTeaName
                    ? `${interestType === 'experimentar' ? 'Amostra olfativa de ' : ''}${recommendedTeaName}`
                    : prev.interest,
                  notes: recommendedTeaName
                    ? `Gostaria de conhecer o blend ${recommendedTeaName} para a nossa carta de chás.`
                    : prev.notes,
                }));
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
            />
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────────────────
            2. ABA CONSULTORIA
        ───────────────────────────────────────────────────────────────────────── */}
        {activeTab === 'consultoria' && (
          <div className="space-y-12 animate-fadeIn">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-3xl border border-[#E5DACB] shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#8B2635]/10 flex items-center justify-center text-[#8B2635]">
                  <Award className="w-6 h-6" />
                </div>
                <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18]">
                  Treinamento de Brigada
                </h3>
                <p className="text-xs sm:text-sm text-[#635B4E] leading-relaxed">
                  Capacitação prática presencial ou remota para garçons, sommeliers e baristas. Como apresentar a carta, despertar a curiosidade olfativa e elevar o ticket médio.
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-[#E5DACB] shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#C68A36]/10 flex items-center justify-center text-[#C68A36]">
                  <Coffee className="w-6 h-6" />
                </div>
                <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18]">
                  Ritual de Infusão à Mesa
                </h3>
                <p className="text-xs sm:text-sm text-[#635B4E] leading-relaxed">
                  Padrão operacional com o infusor Vapt Vupt patenteado e copos térmicos de parede dupla. Infusão perfeita, sem pingar e com altíssimo apelo visual.
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-[#E5DACB] shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#2E6B34]/10 flex items-center justify-center text-[#2E6B34]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="font-serif-editorial text-xl font-bold text-[#1E1B18]">
                  Logística Ágil & MOQ Acessível
                </h3>
                <p className="text-xs sm:text-sm text-[#635B4E] leading-relaxed">
                  Pedido mínimo flexível para não imobilizar capital. Embalagens especiais de 250g e 500g para salão com reposição rápida e suporte direto via WhatsApp.
                </p>
              </div>
            </div>

            {/* Comparativo Visual: Chás Convencionais vs. Talchá */}
            <ComparadorCustosConsultoria
              onOpenLeadModal={() => {
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
              onNavigateToCarta={() => setActiveTab('curadoria')}
            />

            {/* Comparativo de Fornecedores B2B vs. Mercado Tradicional */}
            <ComparativoFornecedoresB2B
              onOpenLeadModal={() => {
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
              onNavigateToCarta={() => setActiveTab('curadoria')}
            />

            {/* Passos de Implantação */}
            <div className="bg-[#FAF5EE] p-8 rounded-3xl border border-[#E5DACB]">
              <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18] mb-6">
                Como Funciona a Consultoria Talchá B2B
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
                <div className="space-y-2">
                  <div className="text-2xl font-serif-editorial font-bold text-[#8B2635]">01</div>
                  <strong className="text-sm font-semibold text-[#1E1B18] block">Diagnóstico de Cardápio</strong>
                  <p className="text-xs text-[#635B4E] leading-relaxed">
                    Avaliamos o perfil gastronômico, estilo de serviço e público do seu estabelecimento.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-2xl font-serif-editorial font-bold text-[#8B2635]">02</div>
                  <strong className="text-sm font-semibold text-[#1E1B18] block">Degustação & Amostras</strong>
                  <p className="text-xs text-[#635B4E] leading-relaxed">
                    Envio de display olfativo com tubos de vidro para escolha dos blends pela equipe.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-2xl font-serif-editorial font-bold text-[#8B2635]">03</div>
                  <strong className="text-sm font-semibold text-[#1E1B18] block">Diagramação da Carta</strong>
                  <p className="text-xs text-[#635B4E] leading-relaxed">
                    Criação de carta física ou selo digital pronto para inserção no menu do salão.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-2xl font-serif-editorial font-bold text-[#8B2635]">04</div>
                  <strong className="text-sm font-semibold text-[#1E1B18] block">Ativação & Vendas</strong>
                  <p className="text-xs text-[#635B4E] leading-relaxed">
                    Treinamento da brigada e início imediato das vendas com margens acima de 700%.
                  </p>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-[#E5DACB] flex flex-col sm:flex-row items-center justify-between gap-4">
                <span className="text-xs text-[#635B4E]">
                  Quer agendar uma reunião comercial com nossa equipe de consultoria?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setContactSubmitted(false);
                    setContactModalOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#8B2635] text-white text-xs font-semibold hover:bg-[#721F2B] transition-colors cursor-pointer"
                >
                  Agendar Consultoria B2B
                </button>
              </div>
            </div>

            {/* FAQ Interativo com Gemini sobre Mercado de Chás & Soluções Talchá */}
            <ConsultoriaFaqGemini
              onOpenLeadModal={() => {
                setContactSubmitted(false);
                setContactModalOpen(true);
              }}
            />
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────────────────
            3. ABA CALCULADORA
        ───────────────────────────────────────────────────────────────────────── */}
        {activeTab === 'calculadora' && (
          <div className="space-y-12 animate-fadeIn">
            {/* Profitability Simulator */}
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E5DACB] shadow-xs">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <span className="text-xs uppercase font-bold tracking-wider text-[#2E6B34]">
                    Simulador Financeiro
                  </span>
                  <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18]">
                    Lucratividade da Carta de Chás
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="px-3 py-1 rounded-full bg-[#2E6B34]/10 text-[#2E6B34] text-xs font-bold flex items-center gap-1 tabular-nums">
                    <Percent className="w-3.5 h-3.5" />
                    Margem de {marginPercentage}%
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const unitProfit = cupSalePrice - costPerCup;
                      const rows = [
                        ['Indicador', 'Valor', 'Unidade'],
                        ['Preço de Venda por Xícara', cupSalePrice.toFixed(2), 'BRL'],
                        ['Custo Base Talchá por Xícara', costPerCup.toFixed(2), 'BRL'],
                        ['Lucro Líquido por Xícara', unitProfit.toFixed(2), 'BRL'],
                        ['Xícaras Servidas por Dia', String(dailyCups), 'xícaras/dia'],
                        ['Xícaras Estimadas por Mês (26 dias)', String(cupsPerMonth), 'xícaras/mês'],
                        ['Faturamento Mensal Estimado', monthlyRevenue.toFixed(2), 'BRL'],
                        ['Custo Mensal de Insumo', monthlyCost.toFixed(2), 'BRL'],
                        ['Lucro Líquido Mensal Estimado', monthlyProfit.toFixed(2), 'BRL'],
                        ['Margem Bruta Estimada', String(marginPercentage), '%'],
                      ];
                      const csv = '\uFEFF' + rows.map((r) => r.map((c) => (/[",\r\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n');
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `talcha_simulador_lucro_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#DDD5C7] bg-[#FAF7F2] hover:bg-[#8B2635] hover:text-white hover:border-[#8B2635] text-[#1E1B18] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCompleteFinancialPdf}
                    disabled={exportingFinancialPdf}
                    className="px-3.5 py-1.5 rounded-xl bg-[#8B2635] hover:bg-[#6E1B28] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {exportingFinancialPdf
                        ? 'Gerando PDF...'
                        : exportedFinancialPdfDone
                          ? 'PDF Exportado!'
                          : 'Resumo + Carta (PDF)'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                {/* Sliders */}
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-[#635B4E] font-medium">Preço de Venda no Salão:</span>
                      <strong className="text-[#1E1B18] text-base">R$ {cupSalePrice.toFixed(2)}</strong>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={26}
                      step={1}
                      value={cupSalePrice}
                      onChange={(e) => setCupSalePrice(Number(e.target.value))}
                      className="w-full accent-[#8B2635] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-[#A8A095] mt-1">
                      <span>R$ 10,00</span>
                      <span>Média Brasil: R$ 16,00</span>
                      <span>R$ 26,00</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-[#635B4E] font-medium">Xícaras Servidas por Dia:</span>
                      <strong className="text-[#1E1B18] text-base">{dailyCups} xícaras/dia</strong>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={80}
                      step={5}
                      value={dailyCups}
                      onChange={(e) => setDailyCups(Number(e.target.value))}
                      className="w-full accent-[#8B2635] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-[#A8A095] mt-1">
                      <span>5/dia (pequeno bistrô)</span>
                      <span>25/dia (restaurante padrão)</span>
                      <span>80+/dia (hotel/brunch)</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EBE4D8] text-xs text-[#635B4E] space-y-1">
                    <p>
                      • <strong>Custo médio por infusão:</strong> R$ {costPerCup.toFixed(2)} (base 2g de folha nobre granel).
                    </p>
                    <p>
                      • <strong>Lucro líquido por xícara:</strong> R$ {(cupSalePrice - costPerCup).toFixed(2)}.
                    </p>
                  </div>
                </div>

                {/* Profit Result Cards */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[#FAF5EE] p-5 rounded-2xl border border-[#E5DACB]">
                    <span className="text-xs text-[#706B63] block">Faturamento Mensal</span>
                    <strong className="text-xl sm:text-2xl font-bold text-[#1E1B18] block mt-1">
                      R$ {monthlyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </strong>
                    <span className="text-[11px] text-[#8A8275]">{cupsPerMonth} xícaras/mês</span>
                  </div>

                  <div className="bg-[#FAF5EE] p-5 rounded-2xl border border-[#E5DACB]">
                    <span className="text-xs text-[#706B63] block">Custo de Insumo</span>
                    <strong className="text-xl sm:text-2xl font-bold text-[#8A8275] block mt-1">
                      R$ {monthlyCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </strong>
                    <span className="text-[11px] text-[#8A8275]">Apenas R$ 1,45/xícara</span>
                  </div>

                  <div className="col-span-2 bg-gradient-to-r from-[#8B2635] to-[#721F2B] p-5 rounded-2xl text-white shadow-xs">
                    <span className="text-xs text-white/80 uppercase font-semibold tracking-wider block">
                      Lucro Líquido Estimado para o Salão
                    </span>
                    <strong className="text-3xl sm:text-4xl font-bold block mt-1 font-serif-editorial">
                      R$ {monthlyProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      <span className="text-sm font-sans font-normal text-white/80"> /mês</span>
                    </strong>
                    <p className="text-xs text-white/80 mt-2">
                      Retorno líquido garantido com baixo investimento e operação simplificada.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-[#EAE1D3]">
                <SimuladorFaturamento12MesesChart
                  salePrice={cupSalePrice}
                  costPerCup={costPerCup}
                  cupsPerDay={dailyCups}
                  daysPerMonth={26}
                  language="pt"
                />
              </div>

              {/* Executive PDF Export Banner */}
              <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DACB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635]">
                    Dossiê Executivo Completo em PDF
                  </span>
                  <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18]">
                    Resumo Financeiro + Projeção 12 Meses + Carta de Chás Simulada
                  </h4>
                  <p className="text-xs text-[#635B4E]">
                    Gera um documento A4 completo com KPIs de margem, gráficos vetoriais, cálculo de estoque/eventos e todos os blends curados com dicas de harmonização.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCompleteFinancialPdf}
                  disabled={exportingFinancialPdf}
                  className="px-4 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#6E1B28] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {exportingFinancialPdf
                      ? 'Gerando Dossiê PDF...'
                      : exportedFinancialPdfDone
                        ? 'PDF Gerado com Sucesso!'
                        : 'Exportar Resumo + Carta (PDF)'}
                  </span>
                </button>
              </div>
            </div>

            {/* Event & Banqueting Calculator */}
            <div className="bg-[#FAF5EE] p-6 sm:p-8 rounded-3xl border border-[#E5DACB]">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-5 h-5 text-[#8B2635]" />
                <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18]">
                  Calculadora de Eventos & Banquetes
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[#635B4E] block">
                    Número de Convidados / Participantes:
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={1000}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Math.max(1, Number(e.target.value)))}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#DDD5C7] bg-white text-sm font-semibold"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[#635B4E] block">
                    Formato de Serviço Desejado:
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#DDD5C7] bg-white text-sm font-semibold"
                  >
                    <option value="ambos">Chá Quente & Gelado (Recomendado)</option>
                    <option value="quente">Apenas Chá Quente</option>
                    <option value="gelado">Apenas Chá Gelado / Welcome Drink</option>
                  </select>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E5DACB] space-y-1">
                  <span className="text-xs text-[#706B63] block">Volume Estimado Necessário</span>
                  <div className="flex items-baseline gap-2">
                    <strong className="text-2xl font-bold text-[#8B2635]">{totalLiters} Litros</strong>
                    <span className="text-xs text-[#706B63]">({tinsNeeded} latas de 100g)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <FaqInterativoGemini
        catalogProducts={curatedTeas}
        onOpenLeadModal={(interestType, recommendedTeaName) => {
          setLeadForm((prev) => ({
            ...prev,
            interest: recommendedTeaName
              ? `Amostra olfativa de ${recommendedTeaName}`
              : interestType || 'Amostra e Catálogo Talchá',
          }));
          setContactSubmitted(false);
          setContactModalOpen(true);
        }}
      />

      {/* ─────────────────────────────────────────────────────────────────────────────
          FOOTER WITH BRAND SIGNATURE
      ───────────────────────────────────────────────────────────────────────────── */}
      <footer className="border-t border-[#E5DACB] bg-[#1E1B18] text-[#F3EDE2] pt-12 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2">
                <span className="font-serif-editorial text-2xl font-bold tracking-wider text-white">
                  TALCHÁ
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-[#8B2635] text-white">
                  B2B
                </span>
              </div>
              <p className="text-xs text-[#A8A095] max-w-md leading-relaxed">
                Pioneira no mercado de chás especiais e blends autorais no Brasil desde 2010. Mais de 500 restaurantes, hotéis de luxo, confeitarias e eventos atendidos com excelência e padrão internacional.
              </p>
              <div className="flex items-center gap-4 text-xs text-[#C2B8AA] pt-2">
                <a href="https://www.talcha.com.br" target="_blank" rel="noopener noreferrer" className="hover:text-white underline">
                  talcha.com.br
                </a>
                <span>·</span>
                <a href="https://instagram.com/atalcha" target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  @atalcha
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs uppercase tracking-wider font-bold text-white mb-3">
                Navegação Rápida
              </h4>
              <ul className="space-y-1.5 text-xs text-[#A8A095]">
                <li>
                  <button onClick={() => { setActiveTab('consultoria'); window.scrollTo({ top: 300, behavior: 'smooth' }); }} className="hover:text-white cursor-pointer">
                    Consultoria de Salão
                  </button>
                </li>
                <li>
                  <button onClick={() => { setActiveTab('curadoria'); window.scrollTo({ top: 300, behavior: 'smooth' }); }} className="hover:text-white cursor-pointer">
                    Curadoria de Blends
                  </button>
                </li>
                <li>
                  <button onClick={() => { setActiveTab('calculadora'); window.scrollTo({ top: 300, behavior: 'smooth' }); }} className="hover:text-white cursor-pointer">
                    Calculadora de Lucro (+700%)
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs uppercase tracking-wider font-bold text-white mb-3">
                Contato Comercial
              </h4>
              <ul className="space-y-2 text-xs text-[#A8A095]">
                <li>
                  <a href="tel:5511925963961" className="flex items-center gap-1.5 hover:text-white">
                    <Phone className="w-3.5 h-3.5 text-[#8B2635]" />
                    (11) 92596-3961
                  </a>
                </li>
                <li>
                  <a href={getWhatsAppUrl()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[#6FD47B] hover:text-[#8FE099]">
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Direto B2B
                  </a>
                </li>
                <li>comercial@talcha.com.br</li>
                <li className="text-[11px] text-[#706B63]">Seg a Sex, das 9h às 18h</li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#706B63]">
            <span>© {new Date().getFullYear()} Talchá. Todos os direitos reservados.</span>
            <span>Talchápidia B2B · Consultoria & Carta de Chás</span>
          </div>
        </div>
      </footer>

      {/* ─────────────────────────────────────────────────────────────────────────────
          CONTATO CTA MODAL
      ───────────────────────────────────────────────────────────────────────────── */}
      {contactModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-[#1A1613] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#DDD5C7] dark:border-[#382F26] relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setContactModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-xl text-[#706B63] dark:text-[#A8A095] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              aria-label="Fechar janela"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-5 pr-10 border-b border-[#EFE7DA] dark:border-[#2C251E] pb-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setContactModalTab('proposta')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  contactModalTab === 'proposta'
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221D18] text-[#5C564D] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Montar Carta & Proposta B2B</span>
              </button>
              <button
                type="button"
                id="btn-modal-tab-push-blends"
                onClick={() => setContactModalTab('notificacoes')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  contactModalTab === 'notificacoes'
                    ? 'bg-[#8B2635] text-white'
                    : 'bg-[#FAF7F2] dark:bg-[#221D18] text-[#5C564D] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229]'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Notificações Push por Blend (FCM)</span>
              </button>
            </div>

            {contactModalTab === 'notificacoes' ? (
              <BlendPushPreferencesModal
                variant="panel"
                blends={curatedTeas}
                initialBlendId={blendPushInitialId}
                establishmentName={leadForm.company || curatorDraft.estabelecimento}
                uid={firebaseUser?.uid}
                emailVerified={firebaseUser?.emailVerified}
                isAdmin={isMasterAdmin}
                language={language}
              />
            ) : contactSubmitted ? (
              <div className="text-center py-8 space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2E6B34]/15 flex items-center justify-center text-[#2E6B34]">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18]">
                  Solicitação Enviada com Sucesso!
                </h3>
                <p className="text-xs sm:text-sm text-[#635B4E] leading-relaxed max-w-sm mx-auto">
                  Recebemos seus dados e nossa equipe comercial entrará em contato via{' '}
                  <strong className="text-[#1E1B18]">
                    {leadForm.contactPreference === 'email' ? 'E-mail' : 'WhatsApp'}
                  </strong>{' '}
                  para apresentar a proposta sob medida para o seu estabelecimento.
                </p>
                <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    disabled={downloadingCarta}
                    onClick={handleDownloadCartaPdf}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#C68A36] bg-[#FAF5EE] hover:bg-[#F3EAD9] text-[#8B2635] text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#C68A36]" />
                    <span>{downloadingCarta ? 'Gerando Carta...' : 'Download Carta (PDF)'}</span>
                  </button>
                  <a
                    href={getWhatsAppUrl(`Olá! Acabei de enviar minha solicitação comercial pelo site da Talchápidia. Meu nome é ${leadForm.name} do estabelecimento ${leadForm.company}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E6B34] text-white text-xs font-semibold shadow-xs"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Acelerar no WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setContactModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-[#DDD5C7] text-xs font-semibold text-[#1E1B18] hover:bg-[#FAF7F2]"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-6">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635]">
                    Atendimento Comercial Prioritário
                  </span>
                  <h3 className="font-serif-editorial text-2xl font-bold text-[#1E1B18] mt-0.5">
                    Fale com um Especialista Talchá
                  </h3>
                  <p className="text-xs text-[#706B63] mt-1">
                    Receba catálogo B2B, tabela de preços atacado e proposta para o seu salão.
                  </p>
                </div>

                <form onSubmit={handleLeadSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                        Seu Nome *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Carlos Oliveira"
                        value={leadForm.name}
                        onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                        Estabelecimento / Empresa *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Restaurante Origens"
                        value={leadForm.company}
                        onChange={(e) => setLeadForm({ ...leadForm, company: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                        WhatsApp / Telefone {leadForm.contactPreference === 'whatsapp' ? '*' : ''}
                      </label>
                      <input
                        type="tel"
                        required={leadForm.contactPreference === 'whatsapp'}
                        placeholder="(11) 99999-9999"
                        value={leadForm.phone}
                        onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                        E-mail Corporativo {leadForm.contactPreference === 'email' ? '*' : ''}
                      </label>
                      <input
                        type="email"
                        required={leadForm.contactPreference === 'email'}
                        placeholder="contato@empresa.com.br"
                        value={leadForm.email}
                        onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>
                  </div>

                  <div>
                    <span
                      id="app-lead-contact-pref-label"
                      className="text-xs font-semibold text-[#4F4639] block mb-1.5"
                    >
                      Preferência de Contato para Recebimento da Proposta *
                    </span>
                    <div
                      role="radiogroup"
                      aria-labelledby="app-lead-contact-pref-label"
                      className="grid grid-cols-2 gap-2.5"
                    >
                      {(
                        [
                          {
                            id: 'whatsapp' as const,
                            label: 'WhatsApp',
                            hint: 'Retorno rápido comercial',
                          },
                          {
                            id: 'email' as const,
                            label: 'E-mail',
                            hint: 'Proposta formal em PDF',
                          },
                        ] as const
                      ).map((opt) => {
                        const selected = leadForm.contactPreference === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() =>
                              setLeadForm((prev) => ({ ...prev, contactPreference: opt.id }))
                            }
                            className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                              selected
                                ? 'border-[#8B2635] bg-[#8B2635]/8 text-[#8B2635] shadow-2xs'
                                : 'border-[#DDD5C7] bg-[#FAF7F2] hover:border-[#C68A36] text-[#4F4639]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold leading-tight">{opt.label}</div>
                              <div className="text-[10px] opacity-80 truncate">{opt.hint}</div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                selected ? 'border-[#8B2635]' : 'border-[#BDB2A1]'
                              }`}
                            >
                              {selected && <span className="w-2 h-2 rounded-full bg-[#8B2635]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                        Segmento
                      </label>
                      <select
                        value={leadForm.segment}
                        onChange={(e) => setLeadForm({ ...leadForm, segment: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      >
                        <option value="restaurante">Restaurante / Bistrô</option>
                        <option value="hotel">Hotel / Pousada / Room Service</option>
                        <option value="cafeteria">Cafeteria / Confeitaria</option>
                        <option value="buffet">Buffet / Eventos / Banqueteria</option>
                        <option value="outro">Outro Modelo B2B</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                        Cidade / UF
                      </label>
                      <input
                        type="text"
                        placeholder="São Paulo / SP"
                        value={leadForm.city}
                        onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                      Logotipo do Estabelecimento (PNG/JPG)
                    </label>
                    <FileUploader
                      label="Carregar Logo do Estabelecimento"
                      description="Envie sua logo (PNG ou JPG) para pré-visualização instantânea na Carta Oficial e na proposta comercial."
                      onFileChange={(logoUrl) => setLeadForm((prev) => ({ ...prev, logoUrl }))}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#4F4639] block mb-1">
                      Observações ou Interesse Específico
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ex: Gostaria de receber tabela para montar carta de 6 chás para restaurante japonês..."
                      value={leadForm.notes}
                      onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5C7] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                    />
                  </div>

                  {/* Prévia da Carta Oficial PDF Action Box */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FAF5EE] to-[#F3EDE3] border border-[#C68A36]/40 space-y-3 shadow-xs">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-left w-full sm:w-auto min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#8B2635] text-white flex items-center justify-center shrink-0 shadow-xs">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E1B18]">
                            Prévia da Carta Oficial de Chás (PDF)
                          </p>
                          <p className="text-[11px] text-[#706B63] truncate">
                            Cores Talchá, logo do estabelecimento e blends nobres selecionados.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={downloadingCarta}
                        onClick={handleDownloadCartaPdf}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#C68A36] bg-white hover:bg-[#FAF5EE] text-[#8B2635] text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Download className="w-4 h-4 text-[#C68A36]" />
                        <span>{downloadingCarta ? 'Gerando PDF...' : 'Download Carta'}</span>
                      </button>
                    </div>

                    <div className="pt-2.5 border-t border-[#C68A36]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          maxLength={48}
                          value={watermarkText}
                          onChange={(ev) => updateCartaWatermark(ev.target.value, watermarkOpacity)}
                          placeholder="Marca d'água (ex: Nome do Estabelecimento)"
                          aria-label="Texto da marca d'água no PDF"
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] bg-white text-xs text-[#1E1B18] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                        />
                        {leadForm.company.trim() &&
                          watermarkText.trim() !== leadForm.company.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                updateCartaWatermark(
                                  leadForm.company.trim(),
                                  watermarkOpacity <= 0 ? 0.06 : watermarkOpacity
                                )
                              }
                              className="px-2 py-1 rounded-md border border-[#C68A36] bg-white text-[#8B2635] text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Usar estabelecimento
                            </button>
                          )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold text-[#5C564D] whitespace-nowrap">
                          Transparência
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={25}
                          step={1}
                          value={Math.round(watermarkOpacity * 100)}
                          onChange={(ev) =>
                            updateCartaWatermark(watermarkText, Number(ev.target.value) / 100)
                          }
                          aria-label="Transparência da marca d'água"
                          className="w-20 accent-[#8B2635] cursor-pointer"
                        />
                        <span className="w-8 text-right text-[11px] font-mono font-bold text-[#8B2635] tabular-nums">
                          {Math.round(watermarkOpacity * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                    <button
                      type="button"
                      disabled={downloadingCarta}
                      onClick={handleDownloadCartaPdf}
                      className="w-full sm:w-1/2 py-3 bg-white border-2 border-[#C68A36] hover:bg-[#FAF5EE] text-[#8B2635] font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-60"
                    >
                      <Download className="w-4 h-4 text-[#C68A36]" />
                      <span>{downloadingCarta ? 'Gerando Carta...' : 'Download Carta'}</span>
                    </button>

                    <button
                      type="submit"
                      className="w-full sm:w-1/2 py-3 bg-[#8B2635] hover:bg-[#721F2B] text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar Solicitação Comercial</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      <BlendPushPreferencesModal
        variant="modal"
        isOpen={blendPushModalOpen}
        onClose={() => setBlendPushModalOpen(false)}
        blends={curatedTeas}
        initialBlendId={blendPushInitialId}
        establishmentName={leadForm.company || curatorDraft.estabelecimento}
        uid={firebaseUser?.uid}
        emailVerified={firebaseUser?.emailVerified}
        isAdmin={isMasterAdmin}
        language={language}
      />

      <CotacaoB2BModal
        variant="modal"
        isOpen={cotacaoModalOpen}
        initialLine={cotacaoInitialLine}
        onClose={() => setCotacaoModalOpen(false)}
      />

      <ComparadorBlendsModal
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        blends={curatedTeas}
        initialBlendAId={compareBlendIds[0] || null}
        initialBlendBId={compareBlendIds[1] || null}
        language={language}
        cartaBlendIds={curatorDraft.blendsText
          .split(/[,\n]+/)
          .map((item) => item.trim())
          .filter(Boolean)}
        onAddBlendToCarta={(blend) => handleToggleBlendInCuratorDraft(blend.name)}
        onRequestSample={(blend) => {
          setLeadForm((prev) => ({
            ...prev,
            interest: `Amostra olfativa de ${blend.name}`,
            notes: `Gostaria de conhecer o blend ${blend.name} para harmonização.`,
          }));
          setContactSubmitted(false);
          setContactModalOpen(true);
        }}
      />

      <ApresentacaoSalaoFullscreenModal
        isOpen={salaoModalOpen}
        onClose={() => setSalaoModalOpen(false)}
        blends={filteredTeas.length > 0 ? filteredTeas : curatedTeas}
        initialBlendId={salaoInitialBlendId}
        initialLanguage={language}
        initialTheme={curadoriaCardsTheme}
        initialSommelierMode={salaoStartSommelierMode}
        establishmentName={curatorDraft.estabelecimento}
        dicasMap={curatorDraft.dicasHarmonizacao}
      />

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL DE AUTENTICAÇÃO B2B & ACESSO AO DASHBOARD (FIREBASE AUTH)
      ───────────────────────────────────────────────────────────────────────────── */}
      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-auth-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div className="bg-[#FAF8F5] dark:bg-[#181512] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-[#DDD5C7] dark:border-[#332C24] relative text-[#1E1B18] dark:text-[#FAF8F5] space-y-5">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Fechar modal de autenticação"
              className="absolute top-4 right-4 p-2 rounded-xl text-[#706B63] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <div className="w-11 h-11 rounded-2xl bg-[#8B2635]/10 text-[#8B2635] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 id="app-auth-modal-title" className="font-serif-editorial text-xl font-bold leading-tight">
                  {firebaseUser ? 'Conta & Dashboard B2B' : 'Acesso Parceiro B2B'}
                </h3>
                <p className="text-xs text-[#706B63] dark:text-[#A8A095]">
                  Autenticação Firebase para acessar suas cartas em cartas_cha.
                </p>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
                {authError}
              </div>
            )}

            {firebaseUser ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#221E1A] border border-[#E5DDD0] dark:border-[#332C24] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold truncate">
                      {firebaseUser.displayName || 'Parceiro Autenticado'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#2E6B34]/12 text-[#2E6B34] dark:text-[#6FD47B] text-[10px] font-bold uppercase">
                      Conectado
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#706B63] dark:text-[#A8A095] truncate">
                    {firebaseUser.email || firebaseUser.uid}
                  </p>
                </div>

                <button
                  type="button"
                  id="auth-modal-dashboard-btn"
                  onClick={() => {
                    setAuthModalOpen(false);
                    setActiveTab('dashboard');
                    document.getElementById('secao-conteudo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Exibir Dashboard do Estabelecimento (Cartas & Propostas)</span>
                </button>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleFirebaseSignOut}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#DDD5C7] dark:border-[#383229] text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{authBusy ? 'Saindo...' : 'Encerrar Sessão'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#635B4E] dark:text-[#C2B8AA] leading-relaxed">
                  Faça login com sua conta Google para consultar suas cartas de chá criadas, datas e o andamento das propostas comerciais (Pendente / Em Análise / Aprovada).
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="w-full py-3 px-4 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{authBusy ? 'Autenticando...' : 'Entrar com Google'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
