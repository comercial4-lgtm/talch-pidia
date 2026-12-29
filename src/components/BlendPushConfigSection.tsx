/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Leaf,
  PackageCheck,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import BlendImageOptimized from './BlendImageOptimized';
import {
  dispatchScheduledSeasonalPush,
  enableFcmPushAlerts,
  loadFcmAutomationConfig,
  loadFcmSubscription,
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
import {
  dispatchBlendAlertWebhook,
  saveBlendPushRule,
  subscribeBlendPushRules,
} from '../services/blendPushRulesService';

export interface BlendPushConfigSectionProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  cartas?: any[];
  catalogProducts?: Array<{ id?: string; name?: string; [k: string]: any }>;
  resolveCartaBlends?: (carta: any) => { tpl?: any; items: any[] };
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  onOpenDedicatedTab?: () => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

type RestockCadence = 'critico' | 'semanal' | 'mensal';
type ScopeFilter = 'selected' | 'all' | 'restock_on' | 'seasonal_on';

interface PerBlendPushRule {
  autoRestockEnabled: boolean;
  thresholdDays: 7 | 14 | 21 | 30;
  suggestedTins: number;
  restockCadence: RestockCadence;
  seasonalAlertEnabled: boolean;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: 0 | 7 | 14;
  fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches';
  webhookAlertEnabled?: boolean;
  lastWebhookAt?: string;
  lastWebhookStatus?: 'delivered' | 'failed' | 'skipped';
  updatedAt: string;
}

interface ResolvedBlendEntry {
  blendId: string;
  blendName: string;
  categoryLabel: string;
  imageUrl?: string;
  isSelectedInCarta: boolean;
  cartaNames: string[];
  defaultSeasonMonth: MesSazonalidadePt;
  defaultSeasonLabel: string;
  defaultTopic: 'seasonal_stock_restock' | 'new_blend_launches';
  rawMeta: {
    category?: string;
    benefits?: string[];
    factHighlights?: string[];
    profileHeadline?: string;
    keyIngredient?: string;
  };
}

const RULES_STORAGE_PREFIX = 'talchapidia_blend_push_rules_v1_';
const THRESHOLD_OPTIONS: Array<7 | 14 | 21 | 30> = [7, 14, 21, 30];
const LEAD_OPTIONS: Array<0 | 7 | 14> = [0, 7, 14];

const FALLBACK_CATALOG_BLENDS: Array<{
  id: string;
  name: string;
  categoryLabel: string;
  image?: string;
}> = [
  {
    id: 'earl-grey',
    name: 'Cream Earl Grey',
    categoryLabel: 'Chá Preto · Carnes & Brunch',
    image: '/assets/creamearlgrey-yC8DmIAI.jpg',
  },
  {
    id: 'cherry-rose',
    name: 'Cherry Rose',
    categoryLabel: 'Chá Verde · Pescados & Primavera',
    image: '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
  },
  {
    id: 'doce-amendoa',
    name: 'Doce Amêndoa',
    categoryLabel: 'Infusão · Sobremesas & Inverno',
    image: '/assets/doceamendoa-BlMYaqBT.jpg',
  },
  {
    id: 'gengibre-fresh',
    name: 'Gengibre Fresh',
    categoryLabel: 'Infusão Digestiva · Verão',
    image: '/assets/infusaofrescor-DEKs3cbB.jpg',
  },
  {
    id: 'calmaria',
    name: 'Calmaria',
    categoryLabel: 'Infusão Sem Cafeína · Ritual Noturno',
    image: '/assets/infusao-calmaria-talcha-DcWxjR94.jpg',
  },
  {
    id: 'vermelho-intenso',
    name: 'Vermelho Intenso',
    categoryLabel: 'Frutas Vermelhas · Iced Tea',
    image: '/assets/vermelho-intenso-talcha-BCZZNWYz.jpg',
  },
];

function sanitizeUid(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

function slugifyBlendId(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeSearch(val: unknown): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function readStoredRules(uid?: string | null): Record<string, PerBlendPushRule> {
  const key = `${RULES_STORAGE_PREFIX}${sanitizeUid(uid) || 'guest'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredRules(
  uid: string | null | undefined,
  rules: Record<string, PerBlendPushRule>
) {
  const key = `${RULES_STORAGE_PREFIX}${sanitizeUid(uid) || 'guest'}`;
  try {
    localStorage.setItem(key, JSON.stringify(rules));
    window.dispatchEvent(
      new CustomEvent('talcha_blend_push_rules_updated', { detail: { uid, rules } })
    );
  } catch {}
}

export default function BlendPushConfigSection({
  uid,
  emailVerified = false,
  isAdmin = false,
  cartas = [],
  catalogProducts = [],
  resolveCartaBlends,
  establishmentName = '',
  language = 'pt',
  compact = false,
  onOpenDedicatedTab,
  onStatusFeedback,
}: BlendPushConfigSectionProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const [fcmState, setFcmState] = useState<FcmSubscriptionState | null>(null);
  const [globalThreshold, setGlobalThreshold] = useState<7 | 14 | 21 | 30>(() =>
    loadFcmAutomationConfig(uid).thresholdDays
  );
  const [seasonalWindows, setSeasonalWindows] = useState<SeasonalBlendWindow[]>([]);
  const [lembretes, setLembretes] = useState<LembretePushRecord[]>([]);
  const [rulesMap, setRulesMap] = useState<Record<string, PerBlendPushRule>>(() =>
    readStoredRules(uid)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('selected');
  const [savingBlendId, setSavingBlendId] = useState<string | null>(null);
  const [testingBlendId, setTestingBlendId] = useState<string | null>(null);
  const [webhookBusyId, setWebhookBusyId] = useState<string | null>(null);
  const [cloudRulesCount, setCloudRulesCount] = useState(0);
  const [rulesSyncedCloud, setRulesSyncedCloud] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [enablingFcm, setEnablingFcm] = useState(false);
  const [inlineBanner, setInlineBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const showMsg = useCallback(
    (type: 'success' | 'error', text: string) => {
      setInlineBanner({ type, text });
      onStatusFeedback?.(type, text);
      setTimeout(() => {
        setInlineBanner((curr) => (curr?.text === text ? null : curr));
      }, 4500);
    },
    [onStatusFeedback]
  );

  // Sync rules when uid changes
  useEffect(() => {
    setRulesMap(readStoredRules(uid));
    setGlobalThreshold(loadFcmAutomationConfig(uid).thresholdDays);
  }, [uid]);

  // Sync FCM subscription & global threshold
  useEffect(() => {
    let active = true;
    loadFcmSubscription(uid)
      .then((st) => {
        if (active) setFcmState(st);
      })
      .catch(() => {});

    const onFcmSync = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmSubscriptionState>)?.detail;
      if (detail) setFcmState(detail);
    };
    const onThresholdSync = (ev: Event) => {
      const days = Number((ev as CustomEvent)?.detail?.days);
      if ([7, 14, 21, 30].includes(days)) {
        setGlobalThreshold(days as 7 | 14 | 21 | 30);
      }
    };
    const onRulesSync = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail?.rules && typeof detail.rules === 'object') {
        setRulesMap(detail.rules);
      }
    };

    window.addEventListener('talcha_fcm_updated', onFcmSync);
    window.addEventListener('talcha_threshold_changed', onThresholdSync);
    window.addEventListener('talcha_blend_push_rules_updated', onRulesSync);
    return () => {
      active = false;
      window.removeEventListener('talcha_fcm_updated', onFcmSync);
      window.removeEventListener('talcha_threshold_changed', onThresholdSync);
      window.removeEventListener('talcha_blend_push_rules_updated', onRulesSync);
    };
  }, [uid]);

  // Subscribe to seasonal catalog, Firestore lembretes_push, and Firestore blend_push_rules
  useEffect(() => {
    const sourceProducts =
      catalogProducts && catalogProducts.length > 0
        ? catalogProducts
        : FALLBACK_CATALOG_BLENDS;
    const unsubCat = subscribeSeasonalCatalog(sourceProducts, (rows) => {
      setSeasonalWindows(rows);
    });
    const unsubLemb = subscribeLembretesPush({
      uid,
      isAdmin,
      onUpdate: (rows) => setLembretes(rows),
    });
    const unsubRules = subscribeBlendPushRules({
      uid,
      isAdmin,
      onUpdate: (rowsByBlend, synced) => {
        setRulesMap((prev) => ({ ...prev, ...(rowsByBlend as Record<string, PerBlendPushRule>) }));
        setCloudRulesCount(Object.keys(rowsByBlend).length);
        if (synced) setRulesSyncedCloud(true);
      },
    });
    return () => {
      try {
        unsubCat();
      } catch {}
      try {
        unsubLemb();
      } catch {}
      try {
        unsubRules();
      } catch {}
    };
  }, [uid, isAdmin, catalogProducts]);

  // Resolve all blends (marking which ones are actively selected in partner's cartas)
  const resolvedBlends = useMemo<ResolvedBlendEntry[]>(() => {
    const map = new Map<string, ResolvedBlendEntry>();

    const registerEntry = (
      raw: any,
      selectedInCartaName?: string
    ) => {
      const rawName = String(raw?.name || raw?.title || raw?.label || '').trim();
      const rawId = slugifyBlendId(raw?.id || rawName);
      if (!rawId || !rawName) return;

      const existing = map.get(rawId);
      if (existing) {
        if (selectedInCartaName) {
          existing.isSelectedInCarta = true;
          if (!existing.cartaNames.includes(selectedInCartaName)) {
            existing.cartaNames.push(selectedInCartaName);
          }
        }
        if (!existing.imageUrl && (raw?.imageUrl || raw?.image)) {
          existing.imageUrl = String(raw.imageUrl || raw.image);
        }
        return;
      }

      const season = resolveBlendSeasonalityMonth(
        {
          id: rawId,
          name: rawName,
          category: raw?.category || raw?.type,
          benefits: Array.isArray(raw?.benefits) ? raw.benefits : undefined,
          factHighlights: Array.isArray(raw?.factHighlights)
            ? raw.factHighlights
            : undefined,
          profileHeadline: raw?.profileHeadline || raw?.headline,
          keyIngredient: raw?.keyIngredient,
        },
        seasonalWindows
      );

      map.set(rawId, {
        blendId: rawId,
        blendName: rawName,
        categoryLabel: String(
          raw?.categoryLabel || raw?.category || raw?.type || 'Blend Talchá B2B'
        ).trim(),
        imageUrl: raw?.imageUrl || raw?.image || undefined,
        isSelectedInCarta: Boolean(selectedInCartaName),
        cartaNames: selectedInCartaName ? [selectedInCartaName] : [],
        defaultSeasonMonth: season.mesSazonalidade,
        defaultSeasonLabel: season.periodoSazonal,
        defaultTopic: season.fcmTopic,
        rawMeta: {
          category: raw?.category || raw?.type,
          benefits: Array.isArray(raw?.benefits) ? raw.benefits : undefined,
          factHighlights: Array.isArray(raw?.factHighlights)
            ? raw.factHighlights
            : undefined,
          profileHeadline: raw?.profileHeadline || raw?.headline,
          keyIngredient: raw?.keyIngredient,
        },
      });
    };

    // 1. Selected blends from partner's saved cartas
    if (Array.isArray(cartas)) {
      for (const carta of cartas) {
        const cartaTitle = String(
          carta?.name || carta?.nome || carta?.cartaTitle || 'Carta B2B'
        ).trim();
        if (resolveCartaBlends) {
          try {
            const resolved = resolveCartaBlends(carta);
            if (Array.isArray(resolved?.items)) {
              for (const item of resolved.items) {
                registerEntry(item, cartaTitle);
              }
            }
          } catch {}
        }
        if (Array.isArray(carta?.blends)) {
          for (const b of carta.blends) {
            if (typeof b === 'string' && b.trim()) {
              registerEntry({ id: slugifyBlendId(b), name: b.trim() }, cartaTitle);
            } else if (b && typeof b === 'object') {
              registerEntry(b, cartaTitle);
            }
          }
        }
      }
    }

    // 2. Full catalog blends
    const baseCatalog =
      Array.isArray(catalogProducts) && catalogProducts.length > 0
        ? catalogProducts
        : FALLBACK_CATALOG_BLENDS;
    for (const prod of baseCatalog) {
      registerEntry(prod);
    }

    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (a.isSelectedInCarta !== b.isSelectedInCarta) {
        return a.isSelectedInCarta ? -1 : 1;
      }
      return a.blendName.localeCompare(b.blendName, 'pt-BR');
    });
    return list;
  }, [cartas, catalogProducts, resolveCartaBlends, seasonalWindows]);

  const selectedCount = useMemo(
    () => resolvedBlends.filter((b) => b.isSelectedInCarta).length,
    [resolvedBlends]
  );

  // Auto-switch default scope filter to 'all' if user has no selected blends in cartas yet
  useEffect(() => {
    if (selectedCount === 0 && scopeFilter === 'selected') {
      setScopeFilter('all');
    }
  }, [selectedCount, scopeFilter]);

  // Index active Firestore lembretes_push by blendId
  const cloudLembretesByBlend = useMemo(() => {
    const map = new Map<string, LembretePushRecord>();
    for (const item of lembretes) {
      if (item.status === 'cancelado') continue;
      const key = slugifyBlendId(item.blendId || item.blendName);
      if (!key) continue;
      if (!map.has(key)) map.set(key, item);
    }
    return map;
  }, [lembretes]);

  const getRuleForBlend = useCallback(
    (entry: ResolvedBlendEntry): PerBlendPushRule => {
      const saved = rulesMap[entry.blendId];
      const cloud = cloudLembretesByBlend.get(entry.blendId);
      if (saved) {
        return {
          ...saved,
          seasonalAlertEnabled: cloud ? true : saved.seasonalAlertEnabled,
          seasonalMonth: cloud?.mesSazonalidade || saved.seasonalMonth,
          fcmTopic: cloud?.fcmTopic || saved.fcmTopic,
        };
      }
      return {
        autoRestockEnabled: entry.isSelectedInCarta,
        thresholdDays: globalThreshold,
        suggestedTins: entry.isSelectedInCarta ? 4 : 2,
        restockCadence: 'critico',
        seasonalAlertEnabled: Boolean(cloud),
        seasonalMonth: cloud?.mesSazonalidade || entry.defaultSeasonMonth,
        seasonalLeadDays: 7,
        fcmTopic: cloud?.fcmTopic || entry.defaultTopic,
        webhookAlertEnabled: false,
        updatedAt: new Date().toISOString(),
      };
    },
    [rulesMap, cloudLembretesByBlend, globalThreshold]
  );

  const updateBlendRule = useCallback(
    (entry: ResolvedBlendEntry, partial: Partial<PerBlendPushRule>) => {
      const current = getRuleForBlend(entry);
      const nextRule: PerBlendPushRule = {
        ...current,
        ...partial,
        updatedAt: new Date().toISOString(),
      };
      setRulesMap((prev) => {
        const updated = { ...prev, [entry.blendId]: nextRule };
        writeStoredRules(uid, updated);
        return updated;
      });
      // Non-blocking sync to Firestore /blend_push_rules when verified
      if (uid && emailVerified) {
        saveBlendPushRule(
          {
            blendId: entry.blendId,
            blendName: entry.blendName,
            autoRestockEnabled: nextRule.autoRestockEnabled,
            thresholdDays: nextRule.thresholdDays,
            suggestedTins: nextRule.suggestedTins,
            restockCadence: nextRule.restockCadence,
            seasonalAlertEnabled: nextRule.seasonalAlertEnabled,
            seasonalMonth: nextRule.seasonalMonth,
            seasonalLeadDays: nextRule.seasonalLeadDays,
            fcmTopic: nextRule.fcmTopic,
            webhookAlertEnabled: Boolean(nextRule.webhookAlertEnabled),
            lastWebhookAt: nextRule.lastWebhookAt,
            lastWebhookStatus: nextRule.lastWebhookStatus,
          },
          { uid, emailVerified }
        ).then((res) => {
          if (res.savedToCloud) {
            setRulesSyncedCloud(true);
          }
        });
      }
    },
    [getRuleForBlend, uid, emailVerified]
  );

  // KPI metrics across resolved blends
  const stats = useMemo(() => {
    let restockActive = 0;
    let seasonalActive = 0;
    for (const entry of resolvedBlends) {
      const rule = getRuleForBlend(entry);
      if (rule.autoRestockEnabled) restockActive += 1;
      if (rule.seasonalAlertEnabled || cloudLembretesByBlend.has(entry.blendId)) {
        seasonalActive += 1;
      }
    }
    return {
      selected: selectedCount,
      total: resolvedBlends.length,
      restockActive,
      seasonalActive,
      cloudTriggers: cloudLembretesByBlend.size,
    };
  }, [resolvedBlends, getRuleForBlend, cloudLembretesByBlend, selectedCount]);

  // Filtered list
  const visibleBlends = useMemo(() => {
    const q = normalizeSearch(searchQuery);
    return resolvedBlends.filter((entry) => {
      const rule = getRuleForBlend(entry);
      if (scopeFilter === 'selected' && !entry.isSelectedInCarta) return false;
      if (scopeFilter === 'restock_on' && !rule.autoRestockEnabled) return false;
      if (
        scopeFilter === 'seasonal_on' &&
        !rule.seasonalAlertEnabled &&
        !cloudLembretesByBlend.has(entry.blendId)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeSearch(entry.blendName).includes(q) ||
        normalizeSearch(entry.categoryLabel).includes(q) ||
        normalizeSearch(entry.cartaNames.join(' ')).includes(q) ||
        normalizeSearch(rule.seasonalMonth).includes(q)
      );
    });
  }, [resolvedBlends, scopeFilter, searchQuery, getRuleForBlend, cloudLembretesByBlend]);

  const handleEnableGlobalFcm = async () => {
    if (enablingFcm) return;
    setEnablingFcm(true);
    try {
      const next = await enableFcmPushAlerts({
        uid,
        seasonalStockAlerts: true,
        newBlendLaunches: true,
        monthlyReorder: true,
      });
      setFcmState(next);
      if (next.permissionStatus === 'granted') {
        showMsg(
          'success',
          localize(
            'Alertas Push (FCM) ativados para todos os blends configurados.',
            'FCM push alerts enabled for your configured blends.',
            'Alertas Push (FCM) activadas para tus blends.'
          )
        );
      } else {
        showMsg(
          'error',
          next.statusMessage ||
            localize(
              'Autorize as notificações no navegador para receber alertas push.',
              'Allow browser notifications to receive push alerts.',
              'Autoriza las notificaciones en el navegador.'
            )
        );
      }
    } finally {
      setEnablingFcm(false);
    }
  };

  const handleSaveSeasonalTrigger = async (entry: ResolvedBlendEntry) => {
    if (savingBlendId) return;
    const rule = getRuleForBlend(entry);
    setSavingBlendId(entry.blendId);
    try {
      if (uid && emailVerified) {
        const monthNum = MESES_SAZONALIDADE_PT.indexOf(rule.seasonalMonth) + 1;
        await registerBlendPushReminderTrigger(
          {
            blendId: entry.blendId,
            blendName: entry.blendName,
            mesSazonalidade: rule.seasonalMonth,
            mesSazonalidadeNumero: monthNum > 0 ? monthNum : 6,
            periodoSazonal: entry.defaultSeasonLabel,
            fcmTopic: rule.fcmTopic,
            triggerSource: 'dashboard_blend_card',
            establishmentName,
            seasonalWindows,
            blendMeta: entry.rawMeta,
          },
          {
            uid,
            emailVerified,
            isAdmin,
            establishmentName,
          }
        );
        updateBlendRule(entry, { seasonalAlertEnabled: true });
        showMsg(
          'success',
          localize(
            `Gatilho sazonal de ${entry.blendName} (${rule.seasonalMonth}) salvo no Firestore.`,
            `Seasonal trigger for ${entry.blendName} (${rule.seasonalMonth}) saved in Firestore.`,
            `Alerta estacional de ${entry.blendName} guardada en Firestore.`
          )
        );
      } else {
        updateBlendRule(entry, { seasonalAlertEnabled: true });
        showMsg(
          'success',
          localize(
            `Preferência de ${entry.blendName} salva no dispositivo. Entre com Google verificado para sincronizar no Firestore.`,
            `${entry.blendName} preference saved locally. Sign in with Google to sync to Firestore.`,
            `Preferencia guardada localmente. Inicia sesión con Google para sincronizar.`
          )
        );
      }
    } catch (err: any) {
      showMsg(
        'error',
        err?.message ||
          localize(
            'Não foi possível salvar o gatilho sazonal agora.',
            'Could not save seasonal trigger right now.',
            'No se pudo guardar la alerta estacional.'
          )
      );
    } finally {
      setSavingBlendId(null);
    }
  };

  const handleRemoveSeasonalTrigger = async (entry: ResolvedBlendEntry) => {
    if (savingBlendId) return;
    const cloudDoc = cloudLembretesByBlend.get(entry.blendId);
    setSavingBlendId(entry.blendId);
    try {
      if (cloudDoc) {
        await removeBlendLembretePush(cloudDoc.id);
      }
      updateBlendRule(entry, { seasonalAlertEnabled: false });
      showMsg(
        'success',
        localize(
          `Alerta sazonal de ${entry.blendName} desativado.`,
          `Seasonal alert for ${entry.blendName} disabled.`,
          `Alerta estacional de ${entry.blendName} desactivada.`
        )
      );
    } catch (err: any) {
      showMsg(
        'error',
        err?.message ||
          localize(
            'Erro ao remover gatilho no Firestore.',
            'Error removing Firestore trigger.',
            'Error al eliminar alerta.'
          )
      );
    } finally {
      setSavingBlendId(null);
    }
  };

  const handleDispatchWebhookForBlend = async (entry: ResolvedBlendEntry) => {
    if (webhookBusyId) return;
    if (!uid || !emailVerified) {
      showMsg(
        'error',
        localize(
          'Entre com conta Google verificada para acionar webhooks do fornecedor.',
          'Sign in with a verified Google account to trigger supplier webhooks.',
          'Inicia sesión con Google verificado para disparar webhooks.'
        )
      );
      return;
    }
    setWebhookBusyId(entry.blendId);
    try {
      const rule = getRuleForBlend(entry);
      const event =
        rule.seasonalAlertEnabled && rule.fcmTopic === 'new_blend_launches'
          ? 'seasonal_alert_triggered'
          : 'blend_restock_alert';
      const res = await dispatchBlendAlertWebhook({
        event,
        blendId: entry.blendId,
        blendName: entry.blendName,
        thresholdDays: rule.thresholdDays,
        suggestedTins: rule.suggestedTins,
        restockCadence: rule.restockCadence,
        seasonalMonth: rule.seasonalMonth,
        seasonalLeadDays: rule.seasonalLeadDays,
        fcmTopic: rule.fcmTopic,
        establishmentName,
        force: true,
      });
      const nowIso = new Date().toISOString();
      updateBlendRule(entry, {
        lastWebhookAt: nowIso,
        lastWebhookStatus: res.status,
      });
      if (res.deliveredCount > 0) {
        showMsg(
          'success',
          localize(
            `Webhook entregue (${res.deliveredCount}/${res.matchedCount}) para ${entry.blendName}.`,
            `Webhook delivered (${res.deliveredCount}/${res.matchedCount}) for ${entry.blendName}.`,
            `Webhook entregado (${res.deliveredCount}/${res.matchedCount}) para ${entry.blendName}.`
          )
        );
      } else if (res.matchedCount === 0) {
        showMsg(
          'error',
          localize(
            `Nenhum webhook ativo está inscrito em "${event === 'seasonal_alert_triggered' ? 'Alerta sazonal' : 'Reposição por blend'}". Configure na aba Webhooks.`,
            `No active webhook subscribed to "${event}". Configure it in the Webhooks tab.`,
            `No hay webhooks activos suscritos a este evento.`
          )
        );
      } else {
        showMsg(
          'error',
          res.error ||
            localize(
              `Falha ao entregar webhook de ${entry.blendName}. Veja o histórico na aba Webhooks.`,
              `Failed to deliver webhook for ${entry.blendName}. Check Webhooks log.`,
              `Error al entregar webhook para ${entry.blendName}.`
            )
        );
      }
    } finally {
      setWebhookBusyId(null);
    }
  };

  const handleTestBlendPush = async (entry: ResolvedBlendEntry) => {
    if (testingBlendId) return;
    setTestingBlendId(entry.blendId);
    try {
      const rule = getRuleForBlend(entry);
      const isLaunch = rule.fcmTopic === 'new_blend_launches';
      const leadText =
        rule.seasonalLeadDays === 0
          ? 'início do mês'
          : `${rule.seasonalLeadDays}d antes`;
      const result = await dispatchScheduledSeasonalPush({
        reminderId: `blend_test_${entry.blendId}`,
        title: isLaunch
          ? `Lançamento Sazonal · ${entry.blendName}`
          : `Reposição Automática · ${entry.blendName}`,
        body: isLaunch
          ? `Alerta para ${rule.seasonalMonth} (${leadText}). Reserve latas B2B com prioridade.`
          : `Gatilho configurado em ≤ ${rule.thresholdDays}d · Sugestão: ${rule.suggestedTins} lata(s) 250g.`,
        blendId: entry.blendId,
        blendName: entry.blendName,
        topic: rule.fcmTopic,
        actionUrl: '/?mode=dashboard',
        forceDisplay: true,
      });

      // Automatically chain supplier webhook when enabled on this blend rule
      let webhookSuffix = '';
      if (rule.webhookAlertEnabled && uid && emailVerified) {
        const whRes = await dispatchBlendAlertWebhook({
          event: isLaunch ? 'seasonal_alert_triggered' : 'blend_restock_alert',
          blendId: entry.blendId,
          blendName: entry.blendName,
          thresholdDays: rule.thresholdDays,
          suggestedTins: rule.suggestedTins,
          restockCadence: rule.restockCadence,
          seasonalMonth: rule.seasonalMonth,
          seasonalLeadDays: rule.seasonalLeadDays,
          fcmTopic: rule.fcmTopic,
          establishmentName,
          force: true,
        });
        updateBlendRule(entry, {
          lastWebhookAt: new Date().toISOString(),
          lastWebhookStatus: whRes.status,
        });
        webhookSuffix =
          whRes.deliveredCount > 0
            ? ` · Webhook entregue (${whRes.deliveredCount})`
            : whRes.matchedCount > 0
            ? ' · Falha no webhook'
            : '';
      }

      showMsg(
        'success',
        result.deliveredNotification
          ? localize(
              `Notificação push de teste enviada para ${entry.blendName}${webhookSuffix}.`,
              `Test push notification sent for ${entry.blendName}${webhookSuffix}.`,
              `Notificación de prueba enviada para ${entry.blendName}${webhookSuffix}.`
            )
          : localize(
              `Teste registrado no histórico de ${entry.blendName}${webhookSuffix}. Ative o FCM para receber pop-ups no dispositivo.`,
              `Test logged for ${entry.blendName}${webhookSuffix}. Enable FCM for live pop-ups.`,
              `Prueba registrada para ${entry.blendName}${webhookSuffix}.`
            )
      );
    } finally {
      setTestingBlendId(null);
    }
  };

  const handleBulkToggleRestock = (enabled: boolean) => {
    setBulkBusy(true);
    try {
      const targetList =
        selectedCount > 0
          ? resolvedBlends.filter((b) => b.isSelectedInCarta)
          : resolvedBlends;
      setRulesMap((prev) => {
        const next = { ...prev };
        for (const entry of targetList) {
          const cur = getRuleForBlend(entry);
          next[entry.blendId] = {
            ...cur,
            autoRestockEnabled: enabled,
            updatedAt: new Date().toISOString(),
          };
        }
        writeStoredRules(uid, next);
        return next;
      });
      if (uid && emailVerified) {
        for (const entry of targetList.slice(0, 20)) {
          const cur = getRuleForBlend(entry);
          saveBlendPushRule(
            {
              blendId: entry.blendId,
              blendName: entry.blendName,
              autoRestockEnabled: enabled,
              thresholdDays: cur.thresholdDays,
              suggestedTins: cur.suggestedTins,
              restockCadence: cur.restockCadence,
              seasonalAlertEnabled: cur.seasonalAlertEnabled,
              seasonalMonth: cur.seasonalMonth,
              seasonalLeadDays: cur.seasonalLeadDays,
              fcmTopic: cur.fcmTopic,
              webhookAlertEnabled: Boolean(cur.webhookAlertEnabled),
            },
            { uid, emailVerified }
          ).catch(() => {});
        }
      }
      showMsg(
        'success',
        enabled
          ? localize(
              `Reposição automática ativada em ${targetList.length} blends.`,
              `Auto-restock enabled for ${targetList.length} blends.`,
              `Reposición automática activada en ${targetList.length} blends.`
            )
          : localize(
              `Reposição automática pausada em ${targetList.length} blends.`,
              `Auto-restock paused for ${targetList.length} blends.`,
              `Reposición automática pausada.`
            )
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkApplyThreshold = (days: 7 | 14 | 21 | 30) => {
    setBulkBusy(true);
    try {
      setRulesMap((prev) => {
        const next = { ...prev };
        for (const entry of resolvedBlends) {
          const cur = getRuleForBlend(entry);
          next[entry.blendId] = {
            ...cur,
            thresholdDays: days,
            updatedAt: new Date().toISOString(),
          };
        }
        writeStoredRules(uid, next);
        return next;
      });
      if (uid && emailVerified) {
        for (const entry of resolvedBlends.slice(0, 20)) {
          const cur = getRuleForBlend(entry);
          saveBlendPushRule(
            {
              blendId: entry.blendId,
              blendName: entry.blendName,
              autoRestockEnabled: cur.autoRestockEnabled,
              thresholdDays: days,
              suggestedTins: cur.suggestedTins,
              restockCadence: cur.restockCadence,
              seasonalAlertEnabled: cur.seasonalAlertEnabled,
              seasonalMonth: cur.seasonalMonth,
              seasonalLeadDays: cur.seasonalLeadDays,
              fcmTopic: cur.fcmTopic,
              webhookAlertEnabled: Boolean(cur.webhookAlertEnabled),
            },
            { uid, emailVerified }
          ).catch(() => {});
        }
      }
      showMsg(
        'success',
        localize(
          `Gatilho de estoque mínimo de ${days} dias aplicado a todos os blends.`,
          `${days}-day threshold applied to all blends.`,
          `Umbral de ${days} días aplicado a todos los blends.`
        )
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const fcmActive = Boolean(
    fcmState?.enabled && fcmState?.permissionStatus === 'granted'
  );

  // Compact summary card used on Overview / Pedidos tabs
  if (compact) {
    const previewItems = (
      selectedCount > 0
        ? resolvedBlends.filter((b) => b.isSelectedInCarta)
        : resolvedBlends
    ).slice(0, 4);

    return (
      <section
        id="blend-push-config-summary"
        aria-labelledby="heading-blend-push-summary"
        className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#8B2635]/10 border border-[#8B2635]/20 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
                {localize(
                  'Alertas por Blend Selecionado',
                  'Per-Blend Push Settings',
                  'Alertas por Blend'
                )}
              </div>
              <h3
                id="heading-blend-push-summary"
                className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
              >
                {localize(
                  'Reposição Automática & Alertas Sazonais por Blend',
                  'Auto-Restock & Seasonal Alerts per Blend',
                  'Reposición y Alertas Estacionales por Blend'
                )}
              </h3>
              <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-0.5">
                {localize(
                  `${stats.restockActive} com reposição automática ativa · ${stats.seasonalActive} com alerta sazonal configurado (${stats.cloudTriggers} no Firestore).`,
                  `${stats.restockActive} auto-restock active · ${stats.seasonalActive} seasonal alerts (${stats.cloudTriggers} in Firestore).`,
                  `${stats.restockActive} reposición activa · ${stats.seasonalActive} alertas estacionales.`
                )}
              </p>
            </div>
          </div>

          {onOpenDedicatedTab && (
            <button
              type="button"
              onClick={onOpenDedicatedTab}
              className="px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>
                {localize(
                  'Configurar por Blend',
                  'Configure per Blend',
                  'Configurar por Blend'
                )}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {previewItems.map((entry) => {
            const rule = getRuleForBlend(entry);
            const hasCloud = cloudLembretesByBlend.has(entry.blendId);
            return (
              <div
                key={entry.blendId}
                className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2] dark:bg-[#221C17] p-3 flex items-center gap-2.5 min-w-0"
              >
                <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#191512]">
                  {entry.imageUrl ? (
                    <BlendImageOptimized
                      src={entry.imageUrl}
                      alt={entry.blendName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#8B2635]">
                      <Leaf className="w-4 h-4" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                    {entry.blendName}
                  </div>
                  <div className="text-[10px] text-[#6E6659] dark:text-[#A89E90] tabular-nums truncate mt-0.5">
                    {rule.autoRestockEnabled
                      ? `≤ ${rule.thresholdDays}d · ${rule.suggestedTins}l`
                      : localize('Reposição pausada', 'Restock off', 'Pausado')}
                    {' · '}
                    {hasCloud || rule.seasonalAlertEnabled
                      ? rule.seasonalMonth
                      : localize('Sem sazonal', 'No seasonal', 'Sin estacional')}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      id="blend-push-config-section"
      aria-labelledby="heading-blend-push-config"
      className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#8B2635]/10 border border-[#8B2635]/20 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
              <span>
                {localize(
                  'Seção Dedicada · Por Blend',
                  'Dedicated Section · Per Blend',
                  'Sección Dedicada · Por Blend'
                )}
              </span>
              <span aria-hidden="true" className="text-[#C68A36]">
                ·
              </span>
              <span
                className={
                  fcmActive
                    ? 'text-[#235428] dark:text-[#7FE08A]'
                    : 'text-[#8F5F14] dark:text-[#F2C374]'
                }
              >
                {fcmActive
                  ? localize('FCM Ativo', 'FCM Active', 'FCM Activo')
                  : localize('Ative o Push FCM', 'Enable FCM Push', 'Activar FCM')}
              </span>
            </div>
            <h3
              id="heading-blend-push-config"
              className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
            >
              {localize(
                'Notificações Push por Blend Selecionado',
                'Push Notifications per Selected Blend',
                'Notificaciones Push por Blend Seleccionado'
              )}
            </h3>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-1 max-w-2xl">
              {localize(
                'Personalize regras individuais de reposição automática de estoque e gatilhos sazonais no Firestore para cada chá da sua carta.',
                'Customize individual auto-restock rules and Firestore seasonal triggers for every tea in your menu.',
                'Personaliza reglas de reposición automática y alertas estacionales en Firestore para cada té.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!fcmActive && (
            <button
              type="button"
              disabled={enablingFcm}
              onClick={handleEnableGlobalFcm}
              className="px-3.5 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {enablingFcm ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              <span>
                {localize('Ativar FCM', 'Enable FCM', 'Activar FCM')}
              </span>
            </button>
          )}
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => handleBulkToggleRestock(true)}
            className="px-3 py-2 rounded-xl border border-[#2E6B34]/40 bg-[#2E6B34]/10 hover:bg-[#2E6B34]/20 text-xs font-bold text-[#235428] dark:text-[#7FE08A] cursor-pointer disabled:opacity-60"
          >
            {localize('Ativar todos', 'Enable all', 'Activar todos')}
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => handleBulkToggleRestock(false)}
            className="px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#8B2635] text-xs font-semibold text-[#5C564D] dark:text-[#C2B8AA] cursor-pointer disabled:opacity-60"
          >
            {localize('Pausar todos', 'Pause all', 'Pausar todos')}
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => handleBulkApplyThreshold(14)}
            className="px-3 py-2 rounded-xl border border-[#C68A36]/45 bg-[#C68A36]/10 hover:bg-[#C68A36]/20 text-xs font-semibold text-[#8F5F14] dark:text-[#F2C374] cursor-pointer disabled:opacity-60 tabular-nums"
          >
            {localize('Aplicar 14d', 'Set 14d all', 'Aplicar 14d')}
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
            {localize('Blends Selecionados', 'Selected Blends', 'Blends Seleccionados')}
          </div>
          <div className="text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums mt-0.5">
            {stats.selected}
            <span className="text-xs font-medium text-[#7D7571] dark:text-[#A89E90]">
              {' '}/ {stats.total}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
            {localize('Reposição Auto Ativa', 'Auto-Restock On', 'Reposición Activa')}
          </div>
          <div className="text-lg font-bold text-[#235428] dark:text-[#7FE08A] tabular-nums mt-0.5">
            {stats.restockActive}
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
            {localize('Alertas Sazonais Ativos', 'Seasonal Alerts On', 'Alertas Estacionales')}
          </div>
          <div className="text-lg font-bold text-[#8F5F14] dark:text-[#F2C374] tabular-nums mt-0.5">
            {stats.seasonalActive}
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
            {localize('Regras no Firestore', 'Firestore Rules', 'En Firestore')}
          </div>
          <div className="text-lg font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{Math.max(stats.cloudTriggers, cloudRulesCount)}</span>
            {rulesSyncedCloud && (
              <span className="text-[10px] font-semibold text-[#235428] dark:text-[#7FE08A]">
                · {localize('ativo', 'live', 'activo')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Unverified Auth Info Banner */}
      {(!uid || !emailVerified) && (
        <div className="rounded-xl border border-[#C68A36]/40 bg-[#FAF7F2] dark:bg-[#221C17] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[#5C564D] dark:text-[#C2B8AA]">
          <AlertTriangle className="w-4 h-4 text-[#C68A36] shrink-0 mt-0.5" />
          <span>
            {localize(
              'Suas preferências por blend estão salvas neste dispositivo. Faça login com conta Google verificada para persistir os gatilhos sazonais na coleção lembretes_push do Firestore.',
              'Per-blend preferences are saved on this device. Sign in with a verified Google account to sync seasonal triggers to Firestore.',
              'Tus preferencias se guardan en este dispositivo. Inicia sesión con Google verificado para sincronizar en Firestore.'
            )}
          </span>
        </div>
      )}

      {/* Search & Scope Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7D7571] dark:text-[#A89E90] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={localize(
              'Buscar blend, carta ou mês sazonal...',
              'Search blend, menu, or season month...',
              'Buscar blend, carta o mes...'
            )}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] text-xs text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8E857B] focus:outline-none focus:border-[#8B2635]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'selected' as ScopeFilter,
                label: localize(
                  `Selecionados (${selectedCount})`,
                  `Selected (${selectedCount})`,
                  `Seleccionados (${selectedCount})`
                ),
              },
              {
                id: 'all' as ScopeFilter,
                label: localize(
                  `Todos (${resolvedBlends.length})`,
                  `All (${resolvedBlends.length})`,
                  `Todos (${resolvedBlends.length})`
                ),
              },
              {
                id: 'restock_on' as ScopeFilter,
                label: localize(
                  'Reposição Ativa',
                  'Restock On',
                  'Reposición Activa'
                ),
              },
              {
                id: 'seasonal_on' as ScopeFilter,
                label: localize(
                  'Sazonal Ativo',
                  'Seasonal On',
                  'Estacional Activo'
                ),
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setScopeFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                scopeFilter === f.id
                  ? 'bg-[#1E1B18] dark:bg-[#FAF8F5] border-[#1E1B18] dark:border-[#FAF8F5] text-white dark:text-[#1E1B18]'
                  : 'bg-white dark:bg-[#191512] border-[#E5DACB] dark:border-[#352C23] text-[#5C564D] dark:text-[#C2B8AA] hover:border-[#C68A36]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Banner */}
      {inlineBanner && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2 ${
            inlineBanner.type === 'error'
              ? 'bg-[#FDF2F2] dark:bg-[#2C1A1C] border-[#8B2635]/35 text-[#8B2635] dark:text-[#F4A6B1]'
              : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#2E6B34]/35 text-[#1E1B18] dark:text-[#FAF8F5]'
          }`}
        >
          {inlineBanner.type === 'error' ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
          )}
          <span>{inlineBanner.text}</span>
        </div>
      )}

      {/* Per-Blend Interactive Cards Grid */}
      {visibleBlends.length === 0 ? (
        <div className="talcha-empty-state rounded-2xl border border-dashed border-[#D9C8B0] dark:border-[#3A3027] bg-[#FAF7F2]/75 dark:bg-[#1D1813] py-10 px-5 text-center space-y-3.5">
          <div className="talcha-empty-icon w-12 h-12 rounded-2xl bg-white dark:bg-[#26201A] border border-[#E5DACB] dark:border-[#3B3229] shadow-sm flex items-center justify-center mx-auto text-[#C68A36]">
            <Leaf className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <p className="font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Nenhum blend encontrado para este filtro',
                'No blends matched this filter',
                'Sin blends para este filtro'
              )}
            </p>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90]">
              {localize(
                'Limpe a busca ou altere o escopo para configurar alertas de reposição e sazonalidade.',
                'Clear the search or switch scope to configure replenishment and seasonal alerts.',
                'Limpia la búsqueda o cambia el filtro para configurar alertas.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setScopeFilter('all');
            }}
            className="talcha-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer"
          >
            {localize('Mostrar todos os blends', 'Show all blends', 'Mostrar todos')}
          </button>
        </div>
      ) : (
        <div className="talcha-panel-enter grid grid-cols-1 xl:grid-cols-2 gap-4">
          {visibleBlends.map((entry) => {
            const rule = getRuleForBlend(entry);
            const cloudDoc = cloudLembretesByBlend.get(entry.blendId);
            const isSaving = savingBlendId === entry.blendId;
            const isTesting = testingBlendId === entry.blendId;

            return (
              <article
                key={entry.blendId}
                id={`blend-push-card-${entry.blendId}`}
                className="talcha-card-lift rounded-2xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/55 dark:bg-[#15120F] p-4 space-y-3.5 hover:border-[#C68A36]/70"
              >
                {/* Blend Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613]">
                      {entry.imageUrl ? (
                        <BlendImageOptimized
                          src={entry.imageUrl}
                          alt={entry.blendName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8B2635]">
                          <Leaf className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                          {entry.blendName}
                        </h4>
                        {entry.isSelectedInCarta && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#2E6B34]/12 text-[#235428] dark:text-[#7FE08A]">
                            {localize('Na carta', 'In menu', 'En carta')}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] truncate mt-0.5">
                        {entry.cartaNames.length > 0
                          ? `${entry.cartaNames.slice(0, 2).join(', ')}${entry.cartaNames.length > 2 ? ` +${entry.cartaNames.length - 2}` : ''}`
                          : entry.categoryLabel}
                      </p>
                    </div>
                  </div>

                  {cloudDoc ? (
                    <span className="text-[10px] font-bold text-[#235428] dark:text-[#7FE08A] bg-[#2E6B34]/10 border border-[#2E6B34]/25 px-2 py-1 rounded-lg inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Firestore</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-[#7D7571] dark:text-[#A89E90] bg-white dark:bg-[#1E1915] border border-[#E5DACB] dark:border-[#352C23] px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
                      {localize('Local', 'Local', 'Local')}
                    </span>
                  )}
                </div>

                {/* Dual Rule Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Auto Stock Replenishment Block */}
                  <div
                    className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                      rule.autoRestockEnabled
                        ? 'bg-white dark:bg-[#1A1613] border-[#C68A36]/55'
                        : 'bg-white/60 dark:bg-[#1A1613]/50 border-[#EDE3D5] dark:border-[#2E251D] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        <PackageCheck className="w-3.5 h-3.5 text-[#C68A36]" />
                        <span>
                          {localize('Reposição Auto', 'Auto-Restock', 'Reposición')}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.autoRestockEnabled}
                        onClick={() =>
                          updateBlendRule(entry, {
                            autoRestockEnabled: !rule.autoRestockEnabled,
                          })
                        }
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                          rule.autoRestockEnabled
                            ? 'bg-[#2E6B34] text-white'
                            : 'bg-[#E5DACB] dark:bg-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                        }`}
                      >
                        {rule.autoRestockEnabled
                          ? localize('Ativo', 'On', 'Activo')
                          : localize('Off', 'Off', 'Off')}
                      </button>
                    </div>

                    {/* Threshold Selector */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                        {localize('Avisar abaixo de:', 'Alert below:', 'Avisar bajo:')}
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {THRESHOLD_OPTIONS.map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() =>
                              updateBlendRule(entry, { thresholdDays: days })
                            }
                            className={`py-1 rounded text-[10px] font-bold border cursor-pointer tabular-nums ${
                              rule.thresholdDays === days
                                ? 'bg-[#8B2635] border-[#8B2635] text-white'
                                : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                            }`}
                          >
                            {days}d
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Suggested Tins & Cadence */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                          {localize('Latas:', 'Tins:', 'Latas:')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlendRule(entry, {
                              suggestedTins: Math.max(1, rule.suggestedTins - 1),
                            })
                          }
                          className="w-5 h-5 rounded border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                          aria-label={localize('Diminuir latas', 'Decrease tins', 'Disminuir')}
                        >
                          -
                        </button>
                        <span className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] w-5 text-center tabular-nums">
                          {rule.suggestedTins}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlendRule(entry, {
                              suggestedTins: Math.min(24, rule.suggestedTins + 1),
                            })
                          }
                          className="w-5 h-5 rounded border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
                          aria-label={localize('Aumentar latas', 'Increase tins', 'Aumentar')}
                        >
                          +
                        </button>
                      </div>

                      <select
                        value={rule.restockCadence}
                        onChange={(e) =>
                          updateBlendRule(entry, {
                            restockCadence: e.target.value as RestockCadence,
                          })
                        }
                        aria-label={localize('Frequência de reposição', 'Restock cadence', 'Frecuencia')}
                        className="rounded-md border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] px-1.5 py-1 text-[10px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5]"
                      >
                        <option value="critico">
                          {localize('Crítico', 'Critical', 'Crítico')}
                        </option>
                        <option value="semanal">
                          {localize('Semanal', 'Weekly', 'Semanal')}
                        </option>
                        <option value="mensal">
                          {localize('Mensal', 'Monthly', 'Mensual')}
                        </option>
                      </select>
                    </div>
                  </div>

                  {/* Seasonal Push Alert Block */}
                  <div
                    className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                      rule.seasonalAlertEnabled || cloudDoc
                        ? 'bg-white dark:bg-[#1A1613] border-[#8B2635]/45'
                        : 'bg-white/60 dark:bg-[#1A1613]/50 border-[#EDE3D5] dark:border-[#2E251D] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        <Sparkles className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                        <span>
                          {localize('Alerta Sazonal', 'Seasonal Alert', 'Estacional')}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(rule.seasonalAlertEnabled || cloudDoc)}
                        onClick={() =>
                          updateBlendRule(entry, {
                            seasonalAlertEnabled: !rule.seasonalAlertEnabled,
                          })
                        }
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                          rule.seasonalAlertEnabled || cloudDoc
                            ? 'bg-[#8B2635] text-white'
                            : 'bg-[#E5DACB] dark:bg-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                        }`}
                      >
                        {rule.seasonalAlertEnabled || cloudDoc
                          ? localize('Ativo', 'On', 'Activo')
                          : localize('Off', 'Off', 'Off')}
                      </button>
                    </div>

                    {/* Month & Lead Selector */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-[#6E6659] dark:text-[#A89E90] flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>{localize('Mês', 'Month', 'Mes')}</span>
                        </span>
                        <select
                          value={rule.seasonalMonth}
                          onChange={(e) =>
                            updateBlendRule(entry, {
                              seasonalMonth: e.target.value as MesSazonalidadePt,
                            })
                          }
                          className="w-full rounded-md border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] px-1.5 py-1 text-[10px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5]"
                        >
                          {MESES_SAZONALIDADE_PT.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                          {localize('Antecedência', 'Lead', 'Aviso')}
                        </span>
                        <select
                          value={rule.seasonalLeadDays}
                          onChange={(e) =>
                            updateBlendRule(entry, {
                              seasonalLeadDays: Number(e.target.value) as 0 | 7 | 14,
                            })
                          }
                          className="w-full rounded-md border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] px-1.5 py-1 text-[10px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5]"
                        >
                          {LEAD_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              {d === 0
                                ? localize('No dia', 'Same day', 'El día')
                                : `${d}d ${localize('antes', 'prior', 'antes')}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Topic Switcher */}
                    <div className="grid grid-cols-2 gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateBlendRule(entry, {
                            fcmTopic: 'seasonal_stock_restock',
                          })
                        }
                        className={`py-1 rounded text-[10px] font-bold border cursor-pointer truncate px-1 ${
                          rule.fcmTopic === 'seasonal_stock_restock'
                            ? 'bg-[#C68A36]/20 border-[#C68A36] text-[#7A5110] dark:text-[#F2C374]'
                            : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#6E6659] dark:text-[#A89E90]'
                        }`}
                      >
                        {localize('Reposição', 'Restock', 'Reposición')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlendRule(entry, {
                            fcmTopic: 'new_blend_launches',
                          })
                        }
                        className={`py-1 rounded text-[10px] font-bold border cursor-pointer truncate px-1 ${
                          rule.fcmTopic === 'new_blend_launches'
                            ? 'bg-[#8B2635]/15 border-[#8B2635] text-[#8B2635] dark:text-[#E88E9B]'
                            : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#6E6659] dark:text-[#A89E90]'
                        }`}
                      >
                        {localize('Lançamento', 'Launch', 'Lanzamiento')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Per-Blend Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDE3D5] dark:border-[#2E251D]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isTesting}
                      onClick={() => handleTestBlendPush(entry)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:border-[#C68A36] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isTesting ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3 text-[#8B2635] dark:text-[#E88E9B]" />
                      )}
                      <span>
                        {rule.webhookAlertEnabled
                          ? localize('Testar Push + WH', 'Test Push + WH', 'Push + WH')
                          : localize('Testar Push', 'Test Push', 'Probar Push')}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(rule.webhookAlertEnabled)}
                      onClick={() =>
                        updateBlendRule(entry, {
                          webhookAlertEnabled: !rule.webhookAlertEnabled,
                        })
                      }
                      className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer transition-colors ${
                        rule.webhookAlertEnabled
                          ? 'bg-[#2E6B34]/15 border-[#2E6B34] text-[#235428] dark:text-[#7FE08A]'
                          : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#6E6659] dark:text-[#A89E90]'
                      }`}
                    >
                      {rule.webhookAlertEnabled
                        ? localize('Webhook ON', 'Webhook ON', 'Webhook ON')
                        : localize('Webhook OFF', 'Webhook OFF', 'Webhook OFF')}
                    </button>

                    <button
                      type="button"
                      disabled={webhookBusyId === entry.blendId}
                      onClick={() => handleDispatchWebhookForBlend(entry)}
                      className="px-2 py-1.5 rounded-lg border border-[#C68A36]/45 bg-[#C68A36]/10 hover:bg-[#C68A36]/20 text-[10px] font-bold text-[#8F5F14] dark:text-[#F2C374] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {webhookBusyId === entry.blendId && (
                        <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                      )}
                      <span>{localize('Disparar WH', 'Send WH', 'Enviar WH')}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {cloudDoc && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleRemoveSeasonalTrigger(entry)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#1A1613] hover:border-[#8B2635] text-[11px] font-semibold text-[#7D7571] hover:text-[#8B2635] dark:text-[#A89E90] dark:hover:text-[#E88E9B] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {cloudDoc ? (
                          <Trash2 className="w-3 h-3" />
                        ) : (
                          <BellOff className="w-3 h-3" />
                        )}
                        <span>{localize('Remover', 'Remove', 'Quitar')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveSeasonalTrigger(entry)}
                      className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {isSaving ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : cloudDoc ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <BellRing className="w-3 h-3" />
                      )}
                      <span>
                        {cloudDoc
                          ? localize('Atualizar Gatilho', 'Update Trigger', 'Actualizar')
                          : localize('Salvar Gatilho Sazonal', 'Save Seasonal Trigger', 'Guardar Alerta')}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
