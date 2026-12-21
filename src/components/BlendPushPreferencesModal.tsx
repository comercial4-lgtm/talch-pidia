/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  LogIn,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  dispatchScheduledSeasonalPush,
  enableFcmPushAlerts,
  ensureFcmForegroundListener,
  loadFcmSubscription,
  updateFcmTopicPreferences,
  type FcmSubscriptionState,
} from '../services/talchaFcm';
import {
  MESES_SAZONALIDADE_PT,
  registerBlendPushReminderTrigger,
  removeBlendLembretePush,
  resolveBlendSeasonalityMonth,
  subscribeLembretesPush,
  type LembretePushRecord,
  type MesSazonalidadePt,
} from '../services/lembretesPushService';
import {
  subscribeSeasonalCatalog,
  type SeasonalBlendWindow,
} from '../services/seasonalRemindersService';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export interface BlendPushCatalogSeed {
  id: string;
  name: string;
  category?: string;
  categoryLabel?: string;
  type?: string;
  headline?: string;
  profileHeadline?: string;
  image?: string;
  imageUrl?: string;
}

export interface BlendPushPreferencesModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  variant?: 'modal' | 'panel';
  blends?: BlendPushCatalogSeed[];
  initialBlendId?: string | null;
  establishmentName?: string;
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

const DEFAULT_CORE_BLENDS: BlendPushCatalogSeed[] = [
  {
    id: 'earl-grey',
    name: 'Earl Grey Especial',
    categoryLabel: 'Chá Preto · Carnes & Brunch',
    headline: 'Encorpado com óleo natural de bergamota prensada a frio',
    image: '/assets/creamearlgrey-yC8DmIAI.jpg',
  },
  {
    id: 'cherry-rose',
    name: 'Cherry Rose',
    categoryLabel: 'Chá Verde · Pescados & Primavera',
    headline: 'Frescor vegetal japonês com pétalas de rosas e flor de cerejeira',
    image: '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
  },
  {
    id: 'doce-amendoa',
    name: 'Doce Amêndoa',
    categoryLabel: 'Infusão · Sobremesas & Outono/Inverno',
    headline: 'Maçã assada, amêndoas caramelizadas, canela e beterraba',
    image: '/assets/doceamendoa-BlMYaqBT.jpg',
  },
  {
    id: 'gengibre-fresh',
    name: 'Gengibre Fresh',
    categoryLabel: 'Infusão Digestiva · Verão & Pós-Refeição',
    headline: 'Gengibre aromático, capim-limão, hortelã e pimenta-rosa',
    image: '/assets/infusaofrescor-DEKs3cbB.jpg',
  },
];

function slugifyId(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function BlendPushPreferencesModal({
  isOpen = true,
  onClose,
  variant = 'modal',
  blends,
  initialBlendId = null,
  establishmentName = '',
  uid: propUid,
  emailVerified: propEmailVerified,
  isAdmin = false,
  language = 'pt',
  onStatusFeedback,
}: BlendPushPreferencesModalProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const authInstance = useMemo(() => {
    try {
      const bridgedAuth = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__?.firebase?.auth;
      return bridgedAuth || getAuth(app);
    } catch {
      return null;
    }
  }, []);

  const [authUser, setAuthUser] = useState<{
    uid: string;
    emailVerified: boolean;
    email?: string | null;
  } | null>(() => {
    const cur = authInstance?.currentUser;
    if (cur) {
      return {
        uid: cur.uid,
        emailVerified: Boolean(cur.emailVerified),
        email: cur.email,
      };
    }
    return null;
  });

  useEffect(() => {
    if (!authInstance) return;
    const unsub = onAuthStateChanged(authInstance, (u) => {
      setAuthUser(
        u
          ? {
              uid: u.uid,
              emailVerified: Boolean(u.emailVerified),
              email: u.email,
            }
          : null
      );
    });
    return () => {
      try {
        unsub();
      } catch {}
    };
  }, [authInstance]);

  const effectiveUid = authUser?.uid || propUid || null;
  const effectiveVerified =
    authUser ? authUser.emailVerified : Boolean(propEmailVerified);

  const [fcmState, setFcmState] = useState<FcmSubscriptionState | null>(null);
  const [fcmBusy, setFcmBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [lembretes, setLembretes] = useState<LembretePushRecord[]>([]);
  const [seasonalWindows, setSeasonalWindows] = useState<SeasonalBlendWindow[]>([]);
  const [blendFilter, setBlendFilter] = useState('');
  const [showOnlyActive, setShowOnlyActive] = useState(false);
  const [savingBlendId, setSavingBlendId] = useState<string | null>(null);
  const [testingBlendId, setTestingBlendId] = useState<string | null>(null);
  const [draftMonths, setDraftMonths] = useState<Record<string, MesSazonalidadePt>>({});
  const [draftTopics, setDraftTopics] = useState<
    Record<string, 'seasonal_stock_restock' | 'new_blend_launches'>
  >({});
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      setFeedbackBanner({ type, text });
      onStatusFeedback?.(type, text);
      setTimeout(() => {
        setFeedbackBanner((curr) => (curr?.text === text ? null : curr));
      }, 4500);
    },
    [onStatusFeedback]
  );

  const refreshFcm = useCallback(async () => {
    await ensureFcmForegroundListener().catch(() => {});
    const loaded = await loadFcmSubscription(effectiveUid);
    setFcmState(loaded);
  }, [effectiveUid]);

  useEffect(() => {
    if (!isOpen && variant === 'modal') return;
    if (initialBlendId) {
      setBlendFilter('');
      setShowOnlyActive(false);
    }
  }, [isOpen, variant, initialBlendId]);

  useEffect(() => {
    if (!isOpen && variant === 'modal') return;
    refreshFcm();
    const onFcmSync = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmSubscriptionState>)?.detail;
      if (detail) setFcmState(detail);
    };
    window.addEventListener('talcha_fcm_updated', onFcmSync);
    return () => window.removeEventListener('talcha_fcm_updated', onFcmSync);
  }, [isOpen, variant, refreshFcm]);

  useEffect(() => {
    if (!isOpen && variant === 'modal') return;
    const unsubCat = subscribeSeasonalCatalog(
      (blends && blends.length > 0 ? blends : DEFAULT_CORE_BLENDS) as Array<{
        id?: string;
        name?: string;
        [k: string]: any;
      }>,
      (rows) => setSeasonalWindows(rows)
    );
    const unsubLembretes = subscribeLembretesPush({
      uid: effectiveUid,
      isAdmin,
      onUpdate: (rows) => setLembretes(rows),
    });
    return () => {
      try {
        unsubCat?.();
        unsubLembretes?.();
      } catch {}
    };
  }, [isOpen, variant, effectiveUid, isAdmin, blends]);

  const catalogBlends = useMemo(() => {
    const source = blends && blends.length > 0 ? blends : DEFAULT_CORE_BLENDS;
    const seen = new Set<string>();
    const out: BlendPushCatalogSeed[] = [];
    for (const b of source) {
      const id = slugifyId(b.id || b.name);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push({ ...b, id });
    }
    if (initialBlendId) {
      const targetKey = slugifyId(initialBlendId);
      out.sort((a, b) => (a.id === targetKey ? -1 : b.id === targetKey ? 1 : 0));
    }
    return out;
  }, [blends, initialBlendId]);

  const activeByBlendId = useMemo(() => {
    const map = new Map<string, LembretePushRecord>();
    for (const r of lembretes) {
      if (r.status !== 'cancelado') {
        map.set(slugifyId(r.blendId), r);
        map.set(slugifyId(r.blendName), r);
      }
    }
    return map;
  }, [lembretes]);

  const filteredBlends = useMemo(() => {
    const q = blendFilter
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    return catalogBlends.filter((b) => {
      const activeRec =
        activeByBlendId.get(slugifyId(b.id)) ||
        activeByBlendId.get(slugifyId(b.name));
      if (showOnlyActive && !activeRec) return false;
      if (!q) return true;
      const hay = `${b.name} ${b.categoryLabel || b.category || ''} ${
        b.headline || b.profileHeadline || ''
      }`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [catalogBlends, blendFilter, showOnlyActive, activeByBlendId]);

  const handleGoogleSignIn = async () => {
    if (!authInstance || signingIn) return;
    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(authInstance, provider);
      showToast(
        'success',
        localize(
          'Conta Google autenticada. Seus alertas por blend serão sincronizados no Firestore.',
          'Google account signed in. Per-blend push alerts now sync to Firestore.'
        )
      );
    } catch (err: any) {
      showToast(
        'error',
        err?.message ||
          localize(
            'Não foi possível autenticar agora. Tente novamente.',
            'Sign-in failed. Please try again.'
          )
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleToggleGlobalPush = async () => {
    if (fcmBusy || !fcmState) return;
    setFcmBusy(true);
    try {
      if (!fcmState.enabled || fcmState.permissionStatus !== 'granted') {
        const next = await enableFcmPushAlerts({
          uid: effectiveUid,
          seasonalStockAlerts: fcmState.seasonalStockAlerts,
          newBlendLaunches: fcmState.newBlendLaunches,
          monthlyReorder: fcmState.monthlyReorder,
        });
        setFcmState(next);
        if (next.permissionStatus === 'granted') {
          showToast(
            'success',
            localize(
              'Firebase Cloud Messaging ativado neste dispositivo.',
              'Firebase Cloud Messaging activated on this device.'
            )
          );
        } else {
          showToast(
            'error',
            next.statusMessage ||
              localize(
                'Permita notificações no navegador para concluir a ativação do Firebase Messaging.',
                'Allow browser notifications to finish enabling Firebase Messaging.'
              )
          );
        }
      } else {
        const next = await updateFcmTopicPreferences(
          { enabled: false },
          effectiveUid
        );
        setFcmState(next);
        showToast(
          'success',
          localize(
            'Alertas globais pausados. Suas regras por blend continuam salvas.',
            'Global alerts paused. Your per-blend rules remain saved.'
          )
        );
      }
    } finally {
      setFcmBusy(false);
    }
  };

  const handleToggleGlobalTopic = async (
    field: 'seasonalStockAlerts' | 'newBlendLaunches' | 'monthlyReorder'
  ) => {
    if (fcmBusy || !fcmState) return;
    setFcmBusy(true);
    try {
      const nextVal = !fcmState[field];
      const next = await updateFcmTopicPreferences(
        {
          [field]: nextVal,
          enabled: nextVal ? true : fcmState.enabled,
        },
        effectiveUid
      );
      setFcmState(next);
    } finally {
      setFcmBusy(false);
    }
  };

  const handleActivateOrUpdateBlendPush = async (
    blend: BlendPushCatalogSeed,
    overrideMonth?: MesSazonalidadePt,
    overrideTopic?: 'seasonal_stock_restock' | 'new_blend_launches'
  ) => {
    if (savingBlendId) return;
    if (!effectiveUid || !effectiveVerified) {
      showToast(
        'error',
        localize(
          'Entre com sua conta Google verificada abaixo para ativar e salvar alertas personalizados por blend no Firestore.',
          'Sign in with a verified Google account below to save per-blend push alerts in Firestore.'
        )
      );
      return;
    }

    setSavingBlendId(blend.id);
    try {
      const win = seasonalWindows.find(
        (w) =>
          slugifyId(w.blendId) === slugifyId(blend.id) ||
          slugifyId(w.blendName) === slugifyId(blend.name)
      );
      const resolved = resolveBlendSeasonalityMonth(
        { id: blend.id, name: blend.name, category: blend.categoryLabel || blend.category },
        seasonalWindows
      );
      const chosenMonth =
        overrideMonth || draftMonths[blend.id] || resolved.mesSazonalidade;
      const chosenTopic =
        overrideTopic || draftTopics[blend.id] || resolved.fcmTopic;

      const record = await registerBlendPushReminderTrigger(
        {
          blendId: blend.id,
          blendName: blend.name,
          mesSazonalidade: chosenMonth,
          mesSazonalidadeNumero: MESES_SAZONALIDADE_PT.indexOf(chosenMonth) + 1 || resolved.mesSazonalidadeNumero,
          periodoSazonal: resolved.periodoSazonal,
          fcmTopic: chosenTopic,
          triggerSource: 'calendario_sazonal',
          establishmentName,
          seasonalWindows,
          blendMeta: {
            category: blend.categoryLabel || blend.category,
            profileHeadline: blend.headline || blend.profileHeadline,
          },
        },
        {
          uid: effectiveUid,
          emailVerified: effectiveVerified,
          isAdmin,
          establishmentName,
        }
      );

      showToast(
        'success',
        localize(
          `Notificação push ativada para "${record.blendName}" (${record.mesSazonalidade}) via Firebase Messaging.`,
          `Push notifications enabled for "${record.blendName}" (${record.mesSazonalidade}) via Firebase Messaging.`
        )
      );
    } catch (err: any) {
      showToast(
        'error',
        err?.message ||
          localize(
            'Falha ao salvar configuração do blend no Firestore.',
            'Failed to save blend push settings.'
          )
      );
    } finally {
      setSavingBlendId(null);
    }
  };

  const handleDeactivateBlendPush = async (
    blend: BlendPushCatalogSeed,
    record: LembretePushRecord
  ) => {
    if (savingBlendId) return;
    setSavingBlendId(blend.id);
    try {
      await removeBlendLembretePush(record.id);
      showToast(
        'success',
        localize(
          `Notificações personalizadas de "${blend.name}" desativadas.`,
          `Per-blend notifications disabled for "${blend.name}".`
        )
      );
    } catch (err: any) {
      showToast(
        'error',
        err?.message ||
          localize(
            'Não foi possível remover este alerta do Firestore.',
            'Could not remove this alert from Firestore.'
          )
      );
    } finally {
      setSavingBlendId(null);
    }
  };

  const handleSendBlendPreviewPush = async (
    blend: BlendPushCatalogSeed,
    monthLabel: MesSazonalidadePt,
    topic: 'seasonal_stock_restock' | 'new_blend_launches'
  ) => {
    if (testingBlendId) return;
    setTestingBlendId(blend.id);
    try {
      if (fcmState?.permissionStatus !== 'granted') {
        const next = await enableFcmPushAlerts({
          uid: effectiveUid,
          seasonalStockAlerts: true,
          newBlendLaunches: true,
          monthlyReorder: fcmState?.monthlyReorder ?? true,
        });
        setFcmState(next);
        if (next.permissionStatus !== 'granted') {
          showToast(
            'error',
            localize(
              'Conceda permissão de notificações no navegador para visualizar a prévia push.',
              'Allow browser notifications to preview push alerts.'
            )
          );
          return;
        }
      }

      await dispatchScheduledSeasonalPush({
        reminderId: `preview_${blend.id}`,
        title: `Talchá Sazonal · ${blend.name}`,
        body: localize(
          `Destaque recomendado para ${monthLabel}: priorize ${blend.name} na sua carta B2B e garanta reposição no salão.`,
          `Seasonal spotlight for ${monthLabel}: prioritize ${blend.name} in your tea menu.`
        ),
        blendId: blend.id,
        blendName: blend.name,
        topic,
        actionUrl: '/?mode=curadoria',
        forceDisplay: true,
      });

      showToast(
        'success',
        localize(
          `Prévia push de "${blend.name}" enviada via Firebase Messaging.`,
          `Test push sent for "${blend.name}".`
        )
      );
    } finally {
      setTestingBlendId(null);
    }
  };

  if (variant === 'modal' && !isOpen) return null;

  const isGlobalGranted = fcmState?.permissionStatus === 'granted';
  const isGlobalEnabled = Boolean(fcmState?.enabled && isGlobalGranted);
  const activeCount = lembretes.filter((r) => r.status !== 'cancelado').length;

  const content = (
    <div
      id="blend-push-preferences-panel"
      className="space-y-5 text-[#1E1B18] dark:text-[#FAF8F5]"
    >
      {/* Global Firebase Messaging Connection Card */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
          isGlobalEnabled
            ? 'bg-[#F2F8F0] dark:bg-[#172117] border-[#BCD7B0] dark:border-[#2C472A]'
            : 'bg-[#FAF7F2] dark:bg-[#1B1814] border-[#E5DACB] dark:border-[#332D26]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isGlobalEnabled
                  ? 'bg-[#2E6B34]/15 text-[#2E6B34] dark:text-[#76DB83]'
                  : 'bg-[#8B2635]/12 text-[#8B2635] dark:text-[#E88E9B]'
              }`}
            >
              {isGlobalEnabled ? (
                <BellRing className="w-5 h-5" />
              ) : (
                <Bell className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
                <span className="text-[#8B2635] dark:text-[#E88E9B]">
                  Firebase Cloud Messaging
                </span>
                <span aria-hidden="true" className="text-[#C68A36]">·</span>
                <span
                  className={
                    isGlobalEnabled
                      ? 'text-[#2E6B34] dark:text-[#76DB83]'
                      : 'text-[#70675A] dark:text-[#A8A095]'
                  }
                >
                  {isGlobalEnabled
                    ? localize('Dispositivo Ativo', 'Device Active')
                    : fcmState?.permissionStatus === 'denied'
                    ? localize('Bloqueado no Navegador', 'Blocked in Browser')
                    : localize('Aguardando Ativação', 'Pending Activation')}
                </span>
                {fcmState?.syncedToCloud && (
                  <>
                    <span aria-hidden="true" className="text-[#C68A36]">·</span>
                    <span className="inline-flex items-center gap-1 text-[#2E6B34] dark:text-[#76DB83]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Cloud Sync</span>
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-[#554D41] dark:text-[#C5BAAC] mt-1 leading-relaxed">
                {isGlobalEnabled
                  ? localize(
                      'Seu navegador recebe notificações push em segundo plano sobre entradas sazonais, colheitas especiais e reposição de blends.',
                      'Your browser receives background push alerts for seasonal peaks and blend restocks.'
                    )
                  : localize(
                      'Ative o Firebase Messaging para ser notificado quando os blends escolhidos abaixo entrarem no mês prioritário da carta.',
                      'Enable Firebase Messaging to be alerted when your selected blends enter their priority month.'
                    )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={fcmBusy}
            onClick={handleToggleGlobalPush}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-2 disabled:opacity-60 ${
              isGlobalEnabled
                ? 'bg-white dark:bg-[#231E18] border border-[#DDD5C7] dark:border-[#3A3229] text-[#8B2635] dark:text-[#E88E9B] hover:border-[#8B2635]'
                : 'bg-[#8B2635] hover:bg-[#721F2B] text-white shadow-xs'
            }`}
          >
            {fcmBusy ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : isGlobalEnabled ? (
              <BellOff className="w-3.5 h-3.5" />
            ) : (
              <Bell className="w-3.5 h-3.5" />
            )}
            <span>
              {isGlobalEnabled
                ? localize('Pausar Push Global', 'Pause Global Push')
                : localize('Ativar Notificações Push', 'Enable Push Notifications')}
            </span>
          </button>
        </div>

        {/* Global FCM Topic Toggles */}
        {fcmState && (
          <div className="mt-4 pt-3.5 border-t border-[#E5DACB] dark:border-[#2E2822] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  key: 'seasonalStockAlerts' as const,
                  title: localize('Sazonalidade & Estoque', 'Seasonality & Stock'),
                  desc: 'Tópico seasonal_stock_restock',
                },
                {
                  key: 'newBlendLaunches' as const,
                  title: localize('Novos Blends & Safras', 'New Blends & Harvests'),
                  desc: 'Tópico new_blend_launches',
                },
                {
                  key: 'monthlyReorder' as const,
                  title: localize('Virada Mensal da Carta', 'Monthly Menu Shift'),
                  desc: 'Tópico monthly_reorder',
                },
              ] as const
            ).map((topic) => {
              const active = Boolean(fcmState[topic.key]);
              return (
                <button
                  key={topic.key}
                  type="button"
                  disabled={fcmBusy}
                  onClick={() => handleToggleGlobalTopic(topic.key)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                    active
                      ? 'bg-white dark:bg-[#201C18] border-[#C68A36] text-[#1E1B18] dark:text-[#FAF8F5]'
                      : 'bg-white/60 dark:bg-[#141210] border-[#E5DDD0] dark:border-[#2A2520] opacity-70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{topic.title}</div>
                    <div className="text-[10px] font-mono text-[#70675A] dark:text-[#9E9589] truncate mt-0.5">
                      {topic.desc}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                      active
                        ? 'bg-[#8B2635] border-[#8B2635] text-white'
                        : 'border-[#BDB2A1] dark:border-[#4A4238]'
                    }`}
                  >
                    {active && <Check className="w-2.5 h-2.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Auth Gate Banner if not authenticated for Firestore persistence */}
      {(!effectiveUid || !effectiveVerified) && (
        <div className="rounded-xl border border-[#C68A36]/60 bg-[#FAF5EB] dark:bg-[#231C14] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#4F4639] dark:text-[#E5D7C3]">
            <strong className="text-[#8B2635] dark:text-[#F3D78E] block mb-0.5">
              {localize(
                'Autentique sua conta para salvar notificações personalizadas por blend',
                'Sign in to save per-blend push notifications in Firestore'
              )}
            </strong>
            <span>
              {localize(
                'As preferências individuais são gravadas na coleção lembretes_push vinculadas à sua conta.',
                'Per-blend alerts are stored securely in Firestore linked to your partner account.'
              )}
            </span>
          </div>
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>
              {signingIn
                ? localize('Conectando...', 'Signing in...')
                : localize('Entrar com Google', 'Sign in with Google')}
            </span>
          </button>
        </div>
      )}

      {/* Status Feedback */}
      {feedbackBanner && (
        <div
          role="status"
          aria-live="polite"
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            feedbackBanner.type === 'success'
              ? 'bg-[#EAF4EA] dark:bg-[#19281A] border-[#B8D7B9] dark:border-[#2E4F2F] text-[#235428] dark:text-[#7FE08A]'
              : 'bg-[#FDF1F2] dark:bg-[#28191B] border-[#E8B8BE] dark:border-[#4F282C] text-[#8B2635] dark:text-[#E88E9B]'
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-[11px] underline cursor-pointer shrink-0"
          >
            {localize('Fechar', 'Dismiss')}
          </button>
        </div>
      )}

      {/* Per-Blend Search & Summary */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h4 className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Notificações Personalizadas por Blend',
                'Personalized Push Alerts per Blend'
              )}
            </h4>
            <p className="text-xs text-[#666056] dark:text-[#A8A095] tabular-nums">
              {localize(
                `${activeCount} blends configurados com gatilho ativo no Firebase Messaging.`,
                `${activeCount} blends configured with active Firebase Messaging triggers.`
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOnlyActive((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showOnlyActive
                  ? 'bg-[#8B2635] border-[#8B2635] text-white'
                  : 'bg-[#FAF7F2] dark:bg-[#1E1A16] border-[#DDD5C7] dark:border-[#383229] text-[#5C554B] dark:text-[#C2B8AA]'
              }`}
            >
              {showOnlyActive
                ? localize(`Ativos (${activeCount})`, `Active (${activeCount})`)
                : localize('Filtrar Ativos', 'Active Only')}
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={blendFilter}
            onChange={(e) => setBlendFilter(e.target.value)}
            placeholder={localize(
              'Buscar blend para configurar alertas push (ex: Cherry Rose, Earl Grey)...',
              'Search blend to configure push alerts...'
            )}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#13110E] text-xs text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
          />
        </div>

        {/* Per-Blend Interactive Rows */}
        <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
          {filteredBlends.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-[#E5DACB] dark:border-[#322C25] bg-[#FAF8F5] dark:bg-[#181512] text-xs text-[#70675A] dark:text-[#A8A095]">
              {localize(
                'Nenhum blend encontrado com esse filtro.',
                'No blends match that filter.'
              )}
            </div>
          ) : (
            filteredBlends.map((blend) => {
              const win = seasonalWindows.find(
                (w) =>
                  slugifyId(w.blendId) === slugifyId(blend.id) ||
                  slugifyId(w.blendName) === slugifyId(blend.name)
              );
              const resolved = resolveBlendSeasonalityMonth(
                {
                  id: blend.id,
                  name: blend.name,
                  category: blend.categoryLabel || blend.category,
                },
                seasonalWindows
              );
              const existingRecord =
                activeByBlendId.get(slugifyId(blend.id)) ||
                activeByBlendId.get(slugifyId(blend.name));
              const selectedMonth =
                draftMonths[blend.id] ||
                existingRecord?.mesSazonalidade ||
                resolved.mesSazonalidade;
              const selectedTopic =
                draftTopics[blend.id] ||
                existingRecord?.fcmTopic ||
                resolved.fcmTopic;
              const isBusy = savingBlendId === blend.id;
              const isTesting = testingBlendId === blend.id;
              const isPreselected =
                Boolean(initialBlendId) &&
                slugifyId(initialBlendId) === slugifyId(blend.id);

              return (
                <div
                  key={blend.id}
                  id={`blend-push-row-${blend.id}`}
                  data-preselected={isPreselected ? 'true' : undefined}
                  className={`rounded-xl border p-3.5 transition-all flex flex-col gap-3 ${
                    existingRecord
                      ? 'bg-[#F8FBF7] dark:bg-[#161F16] border-[#B7D4B6] dark:border-[#2B462B]'
                      : 'bg-white dark:bg-[#181512] border-[#E5DDD0] dark:border-[#322C25]'
                  } ${
                    isPreselected
                      ? 'ring-2 ring-[#8B2635]/45 dark:ring-[#E88E9B]/45'
                      : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={
                          blend.image ||
                          blend.imageUrl ||
                          win?.imageUrl ||
                          '/assets/creamearlgrey-yC8DmIAI.jpg'
                        }
                        alt={blend.name}
                        loading="lazy"
                        className="w-11 h-11 rounded-lg object-cover border border-[#E5DACB] dark:border-[#383229] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                            {blend.name}
                          </span>
                          {isPreselected && (
                            <span className="px-2 py-0.5 rounded-md bg-[#8B2635] text-white text-[10px] font-bold uppercase tracking-wider">
                              {localize('Selecionado', 'Selected')}
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider ${
                              existingRecord
                                ? 'text-[#2E6B34] dark:text-[#76DB83]'
                                : 'text-[#8B2635] dark:text-[#E88E9B]'
                            }`}
                          >
                            ·{' '}
                            {existingRecord
                              ? localize('Push Ativo', 'Push Active')
                              : localize('Inativo', 'Inactive')}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#666056] dark:text-[#A8A095] truncate">
                          {blend.categoryLabel || blend.category || resolved.periodoSazonal}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isTesting}
                        onClick={() =>
                          handleSendBlendPreviewPush(
                            blend,
                            selectedMonth,
                            selectedTopic
                          )
                        }
                        title={localize(
                          'Enviar notificação push de teste para este blend',
                          'Send test push notification for this blend'
                        )}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#221E19] hover:border-[#8B2635] text-[#5C554B] dark:text-[#D4CCC0] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                      >
                        <Send className="w-3 h-3 text-[#8B2635] dark:text-[#E88E9B]" />
                        <span>
                          {isTesting
                            ? localize('Enviando...', 'Sending...')
                            : localize('Testar Push', 'Test Push')}
                        </span>
                      </button>

                      {existingRecord ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleDeactivateBlendPush(blend, existingRecord)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#E5B7BE] dark:border-[#4F292E] bg-[#FDF1F2] dark:bg-[#2A191B] text-[#8B2635] dark:text-[#E88E9B] hover:bg-[#8B2635] hover:text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{localize('Desativar', 'Disable')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleActivateOrUpdateBlendPush(
                              blend,
                              selectedMonth,
                              selectedTopic
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
                        >
                          <BellRing className="w-3 h-3" />
                          <span>
                            {isBusy
                              ? localize('Salvando...', 'Saving...')
                              : localize('Ativar Alerta', 'Enable Alert')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Per-Blend Month & Topic Customization Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#EFE7DA] dark:border-[#2A241E]">
                    <label className="flex items-center gap-2 text-[11px] text-[#5C554B] dark:text-[#C2B8AA]">
                      <Calendar className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0" />
                      <span className="shrink-0 font-semibold">
                        {localize('Mês Prioritário:', 'Priority Month:')}
                      </span>
                      <select
                        value={selectedMonth}
                        disabled={isBusy}
                        onChange={(e) => {
                          const nextMonth = e.target.value as MesSazonalidadePt;
                          setDraftMonths((prev) => ({
                            ...prev,
                            [blend.id]: nextMonth,
                          }));
                          if (existingRecord) {
                            handleActivateOrUpdateBlendPush(
                              blend,
                              nextMonth,
                              selectedTopic
                            );
                          }
                        }}
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#13110E] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      >
                        {MESES_SAZONALIDADE_PT.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center gap-2 text-[11px] text-[#5C554B] dark:text-[#C2B8AA]">
                      <Sparkles className="w-3.5 h-3.5 text-[#C68A36] shrink-0" />
                      <span className="shrink-0 font-semibold">
                        {localize('Gatilho FCM:', 'FCM Trigger:')}
                      </span>
                      <select
                        value={selectedTopic}
                        disabled={isBusy}
                        onChange={(e) => {
                          const nextTopic = e.target.value as
                            | 'seasonal_stock_restock'
                            | 'new_blend_launches';
                          setDraftTopics((prev) => ({
                            ...prev,
                            [blend.id]: nextTopic,
                          }));
                          if (existingRecord) {
                            handleActivateOrUpdateBlendPush(
                              blend,
                              selectedMonth,
                              nextTopic
                            );
                          }
                        }}
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#13110E] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]"
                      >
                        <option value="seasonal_stock_restock">
                          {localize('Reposição & Sazonalidade', 'Seasonal Restock')}
                        </option>
                        <option value="new_blend_launches">
                          {localize('Destaque / Nova Safra', 'Featured / Launch')}
                        </option>
                      </select>
                    </label>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  if (variant === 'panel') {
    return content;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="blend-push-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-3xl bg-[#FAF7F2] dark:bg-[#15120F] rounded-3xl border border-[#DFD2BF] dark:border-[#382F26] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-4 sm:px-6 border-b border-[#E6DBC9] dark:border-[#2E261F] bg-white dark:bg-[#1A1613] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#8B2635] text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B] block">
                {localize(
                  'Firebase Cloud Messaging · Curadoria B2B',
                  'Firebase Cloud Messaging · B2B Curation'
                )}
              </span>
              <h3
                id="blend-push-modal-title"
                className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate"
              >
                {localize(
                  'Gerenciar Notificações Push por Blend',
                  'Manage Per-Blend Push Notifications'
                )}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={localize('Fechar painel de notificações', 'Close notifications panel')}
            className="p-2 rounded-lg text-[#70675A] dark:text-[#A8A095] hover:bg-[#FAF7F2] dark:hover:bg-[#27211B] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">{content}</div>

        <div className="px-5 py-3.5 sm:px-6 border-t border-[#E6DBC9] dark:border-[#2E261F] bg-white dark:bg-[#1A1613] flex flex-wrap items-center justify-between gap-2 text-xs text-[#666056] dark:text-[#A8A095]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2E6B34] dark:text-[#76DB83]" />
            <span>
              {localize(
                'Integrado ao Firebase Messaging & Firestore (lembretes_push)',
                'Integrated with Firebase Messaging & Firestore (lembretes_push)'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF8F5] dark:bg-[#221E19] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold hover:border-[#8B2635] cursor-pointer"
          >
            {localize('Concluir', 'Done')}
          </button>
        </div>
      </div>
    </div>
  );
}
