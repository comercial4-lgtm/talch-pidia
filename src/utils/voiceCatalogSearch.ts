/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type VoiceCatalogLanguage = 'pt' | 'en' | 'es';

export interface ParsedVoiceCatalogCommand {
  action: 'clear' | 'search';
  query: string;
  rawTranscript: string;
  detectedBenefit?:
    | 'digestivo'
    | 'calmante'
    | 'foco_energia'
    | 'imunidade'
    | 'detox'
    | 'sem_cafeina';
  detectedTeaType?: 'cha preto' | 'cha verde' | 'infusao' | 'longevidade' | 'rtd';
}

export interface VoiceRecognitionController {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface VoiceRecognitionCallbacks {
  language?: VoiceCatalogLanguage;
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onResult: (parsed: ParsedVoiceCatalogCommand) => void;
  onError?: (friendlyMessage: string, errorCode?: string) => void;
  onEnd?: () => void;
}

export function getSpeechRecognitionCtor(): any {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceSearchSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function getSpeechLocale(language: VoiceCatalogLanguage = 'pt'): string {
  if (language === 'en') return 'en-US';
  if (language === 'es') return 'es-ES';
  return 'pt-BR';
}

function normalizeVoiceText(val: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,!?;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseVoiceCatalogCommand(
  rawTranscript: string,
  _language: VoiceCatalogLanguage = 'pt'
): ParsedVoiceCatalogCommand {
  const trimmed = String(rawTranscript || '').trim();
  const norm = normalizeVoiceText(trimmed);

  if (!norm) {
    return { action: 'search', query: '', rawTranscript: trimmed };
  }

  // Clear / reset spoken commands
  if (
    /^(limpar|apagar|remover|zerar|resetar|mostrar todos|ver todos|todos os blends|clear|reset|show all|limpiar|borrar|ver todos)\b/.test(
      norm
    )
  ) {
    return {
      action: 'clear',
      query: '',
      rawTranscript: trimmed,
    };
  }

  // Strip natural voice command prefixes ("buscar chá de...", "filtrar por...", "quero um chá...")
  let cleaned = trimmed
    .replace(
      /^(?:por favor\s+)?(?:quero|preciso|buscar|busca|procurar|procura|filtrar|filtra|pesquisar|pesquisa|mostrar|mostra|exibir|encontrar|ver)\s+(?:por\s+|de\s+|um\s+|uma\s+|uns\s+|umas\s+|os\s+|as\s+)?/i,
      ''
    )
    .replace(/^(?:please\s+)?(?:search|filter|find|show|get|i want)\s+(?:for\s+|by\s+|me\s+)?/i, '')
    .replace(/^(?:buscar|filtrar|mostrar|quiero)\s+(?:por\s+|un\s+|una\s+)?/i, '')
    .replace(/^(?:ch[aá]s?|infus[aã]o|infus[oõ]es|blends?|teas?|t[eé]s?)\s+(?:de\s+|com\s+|para\s+|por\s+|with\s+|for\s+|con\s+|sin\s+)?/i, '')
    .replace(/[.,!?;:]+$/g, '')
    .trim();

  const cleanedNorm = normalizeVoiceText(cleaned || trimmed);

  // Detect optional structured benefit & tea type hints while keeping clean search tokens
  let detectedBenefit: ParsedVoiceCatalogCommand['detectedBenefit'];
  if (/(sem cafeina|zero cafeina|descafeinado|caffeine free|sin cafeina)/.test(cleanedNorm)) {
    detectedBenefit = 'sem_cafeina';
  } else if (/(digestiv|digestao|estomago|pos refeicao)/.test(cleanedNorm)) {
    detectedBenefit = 'digestivo';
  } else if (/(calmant|sono|dormir|relax|noturno|ansiedade)/.test(cleanedNorm)) {
    detectedBenefit = 'calmante';
  } else if (/(foco|energia|concentracao|disposicao|clareza)/.test(cleanedNorm)) {
    detectedBenefit = 'foco_energia';
  } else if (/(imunidade|antioxidant|vitamina|defesa)/.test(cleanedNorm)) {
    detectedBenefit = 'imunidade';
  } else if (/(detox|antiinflamatorio|anti inflamatorio|desinflama)/.test(cleanedNorm)) {
    detectedBenefit = 'detox';
  }

  let detectedTeaType: ParsedVoiceCatalogCommand['detectedTeaType'];
  if (/cha preto|black tea|te negro/.test(cleanedNorm)) {
    detectedTeaType = 'cha preto';
  } else if (/cha verde|green tea|te verde/.test(cleanedNorm)) {
    detectedTeaType = 'cha verde';
  } else if (/longevidade|longevity|longevidad/.test(cleanedNorm)) {
    detectedTeaType = 'longevidade';
  } else if (/pronto para beber|prontos para beber|ready to drink|lata/.test(cleanedNorm)) {
    detectedTeaType = 'rtd';
  } else if (/infusao|infusoes|rooibos|herbal/.test(cleanedNorm)) {
    detectedTeaType = 'infusao';
  }

  // Strip trailing conversational filler words if a specific benefit/tea name remains
  const strippedTrailing = cleaned
    .replace(/^(?:para|de|com)\s+/i, '')
    .trim();

  return {
    action: 'search',
    query: strippedTrailing || trimmed,
    rawTranscript: trimmed,
    detectedBenefit,
    detectedTeaType,
  };
}

export function mapSpeechErrorMessage(
  errorCode: string,
  language: VoiceCatalogLanguage = 'pt'
): string {
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return tr(
        'Permissão do microfone bloqueada. Habilite o acesso ao microfone no navegador para filtrar por voz.',
        'Microphone permission denied. Allow microphone access in your browser to use voice filtering.',
        'Permiso de micrófono denegado. Habilita el micrófono en el navegador para filtrar por voz.'
      );
    case 'no-speech':
      return tr(
        'Nenhuma fala detectada. Clique no microfone e fale o nome do chá ou benefício.',
        'No speech detected. Click the microphone and say a tea name or benefit.',
        'No se detectó voz. Haz clic en el micrófono y di el nombre del té o beneficio.'
      );
    case 'audio-capture':
      return tr(
        'Microfone não encontrado neste dispositivo.',
        'No microphone was detected on this device.',
        'No se encontró micrófono en este dispositivo.'
      );
    case 'network':
      return tr(
        'O reconhecimento de voz do navegador requer conexão ativa no momento.',
        'Browser speech recognition requires an active connection right now.',
        'El reconocimiento de voz requiere conexión activa en este momento.'
      );
    case 'aborted':
      return '';
    default:
      return tr(
        'Não foi possível concluir o comando de voz. Tente falar novamente.',
        'Could not complete voice recognition. Please try again.',
        'No se pudo completar el comando de voz. Inténtalo de nuevo.'
      );
  }
}

export function createVoiceSearchController(
  callbacks: VoiceRecognitionCallbacks
): VoiceRecognitionController | null {
  const SpeechCtor = getSpeechRecognitionCtor();
  if (!SpeechCtor) return null;

  const lang = callbacks.language || 'pt';
  const recognition = new SpeechCtor();
  recognition.lang = getSpeechLocale(lang);
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 3;

  let settled = false;

  recognition.onstart = () => {
    settled = false;
    callbacks.onStart?.();
  };

  recognition.onresult = (event: any) => {
    let interim = '';
    let finalTranscript = '';
    for (let i = event.resultIndex || 0; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res?.[0]?.transcript || '';
      if (res.isFinal) {
        finalTranscript += text + ' ';
      } else {
        interim += text + ' ';
      }
    }
    if (interim.trim()) {
      callbacks.onInterim?.(interim.trim());
    }
    if (finalTranscript.trim()) {
      settled = true;
      const parsed = parseVoiceCatalogCommand(finalTranscript.trim(), lang);
      callbacks.onResult(parsed);
    }
  };

  recognition.onerror = (event: any) => {
    const code = String(event?.error || 'unknown');
    const msg = mapSpeechErrorMessage(code, lang);
    if (msg) {
      callbacks.onError?.(msg, code);
    }
  };

  recognition.onend = () => {
    if (!settled) {
      // Allow UI to stop listening spinner cleanly
    }
    callbacks.onEnd?.();
  };

  return {
    start: () => {
      try {
        recognition.start();
      } catch {
        // Ignore double-start errors
      }
    },
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // Ignore abort errors
      }
    },
  };
}

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_VOICE_SEARCH__ = {
    isVoiceSearchSupported,
    getSpeechRecognitionCtor,
    getSpeechLocale,
    parseVoiceCatalogCommand,
    mapSpeechErrorMessage,
    createVoiceSearchController,
  };
}
