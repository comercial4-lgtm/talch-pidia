/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SharedPropostaStatus =
  | 'pendente'
  | 'em_analise'
  | 'ajustes_solicitados'
  | 'aprovada'
  | 'recusada';

export interface SharedPropostaSnapshot {
  id: string;
  uid?: string;
  ownerId?: string;
  sourcePropostaId: string;
  codigo: string;
  titulo: string;
  estabelecimento: string;
  segmento: string;
  formatoServico?: string;
  status: SharedPropostaStatus;
  ativo: boolean;
  valorMensalEstimado: number;
  margemBrutaPct: number;
  investimentoInicial?: number;
  xicarasDia: number;
  precoVendaXicara: number;
  condicaoPagamento?: string;
  prazoEntregaDias?: number;
  validadeAte?: string;
  itensCount: number;
  blends: string[];
  observacoesComerciais?: string;
  aprovadoPorNome?: string;
  aprovadoPorCargo?: string;
  numeroPedidoCompra?: string;
  decisaoNota?: string;
  decisaoEm?: string;
  visualizadaEm?: string;
  visualizacoesCount?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface BuyerDecisionPayload {
  status: 'aprovada' | 'ajustes_solicitados' | 'recusada';
  aprovadoPorNome: string;
  aprovadoPorCargo?: string;
  numeroPedidoCompra?: string;
  decisaoNota?: string;
}

function getFirebaseRestConfig(): { projectId: string; dbId: string; docBaseUrl: string } | null {
  const cfg = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__?.firebase?.config;
  if (!cfg?.projectId) return null;
  const projectId = String(cfg.projectId);
  const dbId = String(cfg.firestoreDatabaseId || '(default)');
  const docBaseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
  return { projectId, dbId, docBaseUrl };
}

function decodeFsValue(v: any): any {
  if (!v || typeof v !== 'object') return undefined;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return String(v.stringValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const vals = v.arrayValue?.values;
    return Array.isArray(vals) ? vals.map(decodeFsValue) : [];
  }
  if ('mapValue' in v) {
    const fields = v.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFsValue(fv);
    }
    return out;
  }
  return undefined;
}

export function decodeSharedPropostaDoc(docObj: any): SharedPropostaSnapshot | null {
  if (!docObj || !docObj.fields) return null;
  const parsed: Record<string, any> = {};
  for (const [k, v] of Object.entries(docObj.fields)) {
    parsed[k] = decodeFsValue(v);
  }
  if (!parsed.id && typeof docObj.name === 'string') {
    const segs = docObj.name.split('/');
    parsed.id = segs[segs.length - 1];
  }
  if (!parsed.id || !parsed.titulo) return null;
  const status = (
    ['pendente', 'em_analise', 'ajustes_solicitados', 'aprovada', 'recusada'].includes(parsed.status)
      ? parsed.status
      : 'pendente'
  ) as SharedPropostaStatus;

  return {
    id: String(parsed.id),
    uid: parsed.uid ? String(parsed.uid) : undefined,
    ownerId: parsed.ownerId ? String(parsed.ownerId) : undefined,
    sourcePropostaId: String(parsed.sourcePropostaId || ''),
    codigo: String(parsed.codigo || 'PROP-B2B'),
    titulo: String(parsed.titulo || ''),
    estabelecimento: String(parsed.estabelecimento || ''),
    segmento: String(parsed.segmento || 'Restaurante'),
    formatoServico: parsed.formatoServico ? String(parsed.formatoServico) : undefined,
    status,
    ativo: parsed.ativo !== false,
    valorMensalEstimado: Number(parsed.valorMensalEstimado || 0),
    margemBrutaPct: Number(parsed.margemBrutaPct || 0),
    investimentoInicial:
      typeof parsed.investimentoInicial === 'number' ? parsed.investimentoInicial : undefined,
    xicarasDia: Number(parsed.xicarasDia || 1),
    precoVendaXicara: Number(parsed.precoVendaXicara || 16),
    condicaoPagamento: parsed.condicaoPagamento ? String(parsed.condicaoPagamento) : undefined,
    prazoEntregaDias:
      typeof parsed.prazoEntregaDias === 'number' ? parsed.prazoEntregaDias : undefined,
    validadeAte: parsed.validadeAte ? String(parsed.validadeAte) : undefined,
    itensCount: Number(parsed.itensCount || 1),
    blends: Array.isArray(parsed.blends) ? parsed.blends.map(String) : [],
    observacoesComerciais: parsed.observacoesComerciais
      ? String(parsed.observacoesComerciais)
      : undefined,
    aprovadoPorNome: parsed.aprovadoPorNome ? String(parsed.aprovadoPorNome) : undefined,
    aprovadoPorCargo: parsed.aprovadoPorCargo ? String(parsed.aprovadoPorCargo) : undefined,
    numeroPedidoCompra: parsed.numeroPedidoCompra ? String(parsed.numeroPedidoCompra) : undefined,
    decisaoNota: parsed.decisaoNota ? String(parsed.decisaoNota) : undefined,
    decisaoEm: parsed.decisaoEm ? String(parsed.decisaoEm) : undefined,
    visualizadaEm: parsed.visualizadaEm ? String(parsed.visualizadaEm) : undefined,
    visualizacoesCount:
      typeof parsed.visualizacoesCount === 'number' && Number.isFinite(parsed.visualizacoesCount)
        ? Math.max(0, Math.floor(parsed.visualizacoesCount))
        : undefined,
    createdAt: parsed.createdAt ? String(parsed.createdAt) : null,
    updatedAt: parsed.updatedAt ? String(parsed.updatedAt) : null,
  };
}

export function isValidPropostaShareId(raw: string): boolean {
  return /^[a-zA-Z0-9_-]{8,128}$/.test(String(raw || '').trim());
}

export function generatePropostaShareId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = 'p_';
  for (let i = 0; i < 22; i++) {
    token += alphabet[bytes[i] % alphabet.length];
  }
  return token;
}

export function buildPropostaShareUrl(shareId: string): string {
  if (typeof window === 'undefined') return `/?proposta=${encodeURIComponent(shareId)}`;
  try {
    const u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('proposta', shareId);
    return u.toString();
  } catch {
    return `${window.location.origin}/?proposta=${encodeURIComponent(shareId)}`;
  }
}

export async function copyPropostaShareUrl(url: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function fetchSharedPropostaById(
  shareId: string
): Promise<SharedPropostaSnapshot | null> {
  const cleanId = String(shareId || '').trim();
  if (!isValidPropostaShareId(cleanId)) return null;
  const rest = getFirebaseRestConfig();
  if (!rest) return null;

  const url = `${rest.docBaseUrl}/shared_propostas/${encodeURIComponent(cleanId)}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) return null;
  const json = await res.json();
  return decodeSharedPropostaDoc(json);
}

/**
 * Submits a buyer PO approval / revision request / decline on an active capability-URL
 * proposal using Firestore REST `:commit` so `updatedAt` uses server `REQUEST_TIME`
 * and satisfies `incoming().updatedAt == request.time` without requiring seller login.
 */
export async function submitBuyerDecisionToSharedProposta(
  shareId: string,
  payload: BuyerDecisionPayload
): Promise<{ ok: boolean; error?: string; decisaoEm?: string }> {
  const cleanId = String(shareId || '').trim();
  if (!isValidPropostaShareId(cleanId)) {
    return { ok: false, error: 'Link de aprovação inválido.' };
  }
  const rest = getFirebaseRestConfig();
  if (!rest) {
    return { ok: false, error: 'Serviço indisponível no momento.' };
  }

  const nome = String(payload.aprovadoPorNome || '').trim().slice(0, 120);
  const cargo = String(payload.aprovadoPorCargo || '').trim().slice(0, 80);
  const po = String(payload.numeroPedidoCompra || '').trim().slice(0, 60);
  const nota = String(payload.decisaoNota || '').trim().slice(0, 500);

  if (nome.length < 2) {
    return { ok: false, error: 'Informe o nome completo do responsável.' };
  }
  if ((payload.status === 'ajustes_solicitados' || payload.status === 'recusada') && nota.length < 3) {
    return { ok: false, error: 'Descreva brevemente o ajuste desejado ou motivo.' };
  }

  const decisaoEm = new Date().toISOString().slice(0, 30);
  const docName = `projects/${rest.projectId}/databases/${rest.dbId}/documents/shared_propostas/${cleanId}`;

  const fields: Record<string, any> = {
    status: { stringValue: payload.status },
    aprovadoPorNome: { stringValue: nome },
    decisaoEm: { stringValue: decisaoEm },
  };
  const fieldPaths = ['status', 'aprovadoPorNome', 'decisaoEm'];

  if (cargo) {
    fields.aprovadoPorCargo = { stringValue: cargo };
    fieldPaths.push('aprovadoPorCargo');
  }
  if (po) {
    fields.numeroPedidoCompra = { stringValue: po };
    fieldPaths.push('numeroPedidoCompra');
  }
  if (nota) {
    fields.decisaoNota = { stringValue: nota };
    fieldPaths.push('decisaoNota');
  }

  const commitUrl = `${rest.docBaseUrl}:commit`;
  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docName,
            fields,
          },
          updateMask: { fieldPaths },
          updateTransforms: [
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
          currentDocument: { exists: true },
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 403) {
      return {
        ok: false,
        error: 'Este link já foi finalizado, revogado ou não aceita novas decisões.',
      };
    }
    return { ok: false, error: errText || 'Não foi possível registrar sua decisão.' };
  }

  return { ok: true, decisaoEm };
}

/**
 * Records a single session-deduplicated buyer open on an active capability-URL proposal.
 * Uses Firestore REST `:commit` so `updatedAt` uses server `REQUEST_TIME` and increments
 * `visualizacoesCount` monotonically by +1 without requiring seller authentication.
 */
export async function recordSharedPropostaView(
  shareId: string,
  currentCount?: number
): Promise<boolean> {
  const cleanId = String(shareId || '').trim();
  if (!isValidPropostaShareId(cleanId)) return false;

  const sessionKey = `talcha_viewed_prop_${cleanId}`;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionKey) === '1') {
      return false;
    }
  } catch {
    // ignore storage errors
  }

  const prev = typeof currentCount === 'number' && Number.isFinite(currentCount) ? Math.max(0, Math.floor(currentCount)) : 0;
  if (prev >= 10000) return false;
  const nextCount = prev + 1;

  const rest = getFirebaseRestConfig();
  if (!rest) return false;

  const visualizadaEm = new Date().toISOString().slice(0, 30);
  const docName = `projects/${rest.projectId}/databases/${rest.dbId}/documents/shared_propostas/${cleanId}`;

  try {
    const res = await fetch(`${rest.docBaseUrl}:commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: docName,
              fields: {
                visualizadaEm: { stringValue: visualizadaEm },
                visualizacoesCount: { integerValue: String(nextCount) },
              },
            },
            updateMask: { fieldPaths: ['visualizadaEm', 'visualizacoesCount'] },
            updateTransforms: [
              {
                fieldPath: 'updatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
            currentDocument: { exists: true },
          },
        ],
      }),
    });
    if (res.ok) {
      try {
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(sessionKey, '1');
      } catch {
        // ignore
      }
      return true;
    }
  } catch {
    // Silent non-blocking view ping
  }
  return false;
}
