/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  RefreshCw,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  buildShareUrl,
  copyShareUrlToClipboard,
  publishSharedCarta,
} from '../utils/sharedCartaService';

export type TableTentTheme = 'cream' | 'wine' | 'obsidian';

export interface QrTableMenuCarta {
  id: string;
  name: string;
  establishmentName?: string;
  businessType?: string;
  serviceFormat?: string;
  audienceProfile?: string;
  operatingHours?: string;
  menuHighlights?: string;
  blends: string[];
  dicasHarmonizacao?: Record<string, string>;
}

export interface QrTableMenuModalProps {
  isOpen: boolean;
  carta: QrTableMenuCarta | null;
  existingShareUrl?: string;
  language?: 'pt' | 'en' | 'es';
  onClose: () => void;
  onShareUrlReady?: (cartaId: string, shareUrl: string, syncedToCloud: boolean) => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

interface ThemePalette {
  id: TableTentTheme;
  labelPt: string;
  labelEn: string;
  labelEs: string;
  bg: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  qrBg: string;
  qrFg: string;
}

const THEMES: Record<TableTentTheme, ThemePalette> = {
  cream: {
    id: 'cream',
    labelPt: 'Creme Clássico',
    labelEn: 'Classic Cream',
    labelEs: 'Crema Clásico',
    bg: '#FAF5EC',
    border: '#C68A36',
    text: '#1E1B18',
    muted: '#6B6256',
    accent: '#8B2635',
    qrBg: '#FFFFFF',
    qrFg: '#1E1B18',
  },
  wine: {
    id: 'wine',
    labelPt: 'Vinho Editorial',
    labelEn: 'Editorial Wine',
    labelEs: 'Vino Editorial',
    bg: '#5B1622',
    border: '#D4A54D',
    text: '#FAF6EE',
    muted: '#E8D6BE',
    accent: '#F3D78E',
    qrBg: '#FAF6EE',
    qrFg: '#4A1019',
  },
  obsidian: {
    id: 'obsidian',
    labelPt: 'Escuro Noturno',
    labelEn: 'Night Obsidian',
    labelEs: 'Oscuro Nocturno',
    bg: '#171412',
    border: '#C68A36',
    text: '#FAF8F5',
    muted: '#C7BFB2',
    accent: '#F2C374',
    qrBg: '#FAF8F5',
    qrFg: '#171412',
  },
};

export default function QrTableMenuModal({
  isOpen,
  carta,
  existingShareUrl,
  language = 'pt',
  onClose,
  onShareUrlReady,
  onStatusFeedback,
}: QrTableMenuModalProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const [tableLabel, setTableLabel] = useState('Mesa 01');
  const [welcomeNote, setWelcomeNote] = useState(
    'Escaneie para explorar nossos blends artesanais e sugestões de harmonização.'
  );
  const [theme, setTheme] = useState<TableTentTheme>('cream');
  const [shareUrl, setShareUrl] = useState('');
  const [syncedToCloud, setSyncedToCloud] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const palette = THEMES[theme];

  const venueTitle = useMemo(
    () =>
      (carta?.establishmentName || carta?.name || 'Carta de Chás Talchá')
        .trim()
        .slice(0, 80),
    [carta]
  );

  const ensureShareUrl = useCallback(
    async (forceNew = false) => {
      if (!carta) return;
      setGeneratingLink(true);
      try {
        const result = await publishSharedCarta({
          sourceCartaId: carta.id,
          nome: carta.name,
          estabelecimento: carta.establishmentName,
          segmento: carta.businessType || 'Restaurante',
          formatoServico: carta.serviceFormat,
          audienceProfile: carta.audienceProfile,
          operatingHours: carta.operatingHours,
          menuHighlights: carta.menuHighlights,
          blends: carta.blends,
          dicasHarmonizacao: carta.dicasHarmonizacao,
          forceNewShareId: forceNew,
        });
        setShareUrl(result.shareUrl);
        setSyncedToCloud(result.syncedToCloud);
        onShareUrlReady?.(carta.id, result.shareUrl, result.syncedToCloud);
      } catch {
        const fallback = existingShareUrl || buildShareUrl(carta.id);
        setShareUrl(fallback);
        setSyncedToCloud(false);
      } finally {
        setGeneratingLink(false);
      }
    },
    [carta, existingShareUrl, onShareUrlReady]
  );

  useEffect(() => {
    if (!isOpen || !carta) return;
    if (existingShareUrl) {
      setShareUrl(existingShareUrl);
      setSyncedToCloud(true);
    } else {
      void ensureShareUrl(false);
    }
  }, [carta, ensureShareUrl, existingShareUrl, isOpen]);

  useEffect(() => {
    if (!isOpen || !shareUrl) return;
    let active = true;
    const renderQr = async () => {
      try {
        const finalUrl = tableLabel.trim()
          ? `${shareUrl}${shareUrl.includes('?') ? '&' : '?'}mesa=${encodeURIComponent(
              tableLabel.trim().slice(0, 40)
            )}`
          : shareUrl;
        const url = await QRCode.toDataURL(finalUrl, {
          width: 480,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: {
            dark: palette.qrFg,
            light: palette.qrBg,
          },
        });
        if (active) setQrDataUrl(url);
        if (active && canvasRef.current) {
          await QRCode.toCanvas(canvasRef.current, finalUrl, {
            width: 220,
            margin: 2,
            errorCorrectionLevel: 'H',
            color: {
              dark: palette.qrFg,
              light: palette.qrBg,
            },
          });
        }
      } catch {
        if (active) setQrDataUrl('');
      }
    };
    void renderQr();
    return () => {
      active = false;
    };
  }, [isOpen, palette.qrBg, palette.qrFg, shareUrl, tableLabel]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const effectiveScanUrl = useMemo(() => {
    if (!shareUrl) return '';
    const trimmed = tableLabel.trim().slice(0, 40);
    if (!trimmed) return shareUrl;
    return `${shareUrl}${shareUrl.includes('?') ? '&' : '?'}mesa=${encodeURIComponent(trimmed)}`;
  }, [shareUrl, tableLabel]);

  const handleCopy = async () => {
    if (!effectiveScanUrl) return;
    const ok = await copyShareUrlToClipboard(effectiveScanUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onStatusFeedback?.(
        'success',
        localize('Link do QR de mesa copiado.', 'Table QR link copied.', 'Enlace QR de mesa copiado.')
      );
    }
  };

  const handleDownloadPng = async () => {
    if (!carta || !qrDataUrl || downloading) return;
    setDownloading(true);
    try {
      const width = 900;
      const height = 1260;
      const out = document.createElement('canvas');
      out.width = width;
      out.height = height;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Background
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, width, height);

      // Double editorial frame
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 4;
      ctx.strokeRect(44, 44, width - 88, height - 88);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(60, 60, width - 120, height - 120);

      // Brand header
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText('TALCHÁ · CARTA DE CHÁS', width / 2, 138);

      // Venue title
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 48px Georgia, serif';
      ctx.fillText(venueTitle.slice(0, 28), width / 2, 224);

      // Menu name
      ctx.fillStyle = palette.muted;
      ctx.font = '500 28px system-ui, sans-serif';
      ctx.fillText(carta.name.slice(0, 40), width / 2, 274);

      // Table label rule
      const label = (tableLabel.trim() || 'Mesa').toUpperCase();
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(label, width / 2, 344);

      // QR card box
      const qrSize = 500;
      const qrX = (width - qrSize) / 2;
      const qrY = 392;
      ctx.fillStyle = palette.qrBg;
      ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('QR load failed'));
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      // Welcome note wrapped
      ctx.fillStyle = palette.text;
      ctx.font = '26px Georgia, serif';
      const words = welcomeNote.trim().split(/\s+/).slice(0, 24);
      let line = '';
      let y = 986;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > width - 200) {
          ctx.fillText(line, width / 2, y);
          line = word;
          y += 38;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, width / 2, y);

      // Blend count footer
      ctx.fillStyle = palette.muted;
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(
        `${carta.blends.length} ${localize('blends selecionados', 'curated blends', 'blends seleccionados')}`,
        width / 2,
        1148
      );

      const slug = `${carta.name}_${tableLabel}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 48);

      const a = document.createElement('a');
      a.href = out.toDataURL('image/png');
      a.download = `talcha_qr_${slug || 'mesa'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      onStatusFeedback?.(
        'success',
        localize('Display QR exportado em PNG.', 'QR table tent exported as PNG.', 'Display QR exportado en PNG.')
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Falha ao gerar PNG do QR.', 'Failed to export QR PNG.', 'Error al exportar PNG del QR.')
      );
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      onStatusFeedback?.(
        'error',
        localize('Impressão indisponível neste navegador.', 'Print unavailable in this browser.', 'Impresión no disponible.')
      );
    }
  };

  if (!isOpen || !carta) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={localize('QR Code de Mesa', 'Table QR Menu', 'QR de Mesa')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl rounded-2xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1B1714] shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-[#EFE6D8] dark:border-[#2F2720] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF4E8] dark:bg-[#2A2218] border border-[#E6D5BA] dark:border-[#4A3B28] flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-[#8B2635] dark:text-[#F3D78E]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                {localize('Display QR de Mesa', 'Table QR Menu Display', 'Display QR de Mesa')}
              </h3>
              <p className="text-xs text-[#6B6256] dark:text-[#B5AA9A] truncate">
                {carta.name} · {carta.blends.length}{' '}
                {localize('blends', 'blends', 'blends')}
                {syncedToCloud ? '' : ` · ${localize('prévia local', 'local preview', 'vista local')}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#70675A] hover:text-[#8B2635] hover:bg-[#8B2635]/10 cursor-pointer shrink-0"
            aria-label={localize('Fechar modal', 'Close modal', 'Cerrar')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Controls */}
          <div className="space-y-4">
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Identificação da mesa / área', 'Table / area label', 'Etiqueta de mesa / área')}
              </span>
              <input
                type="text"
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value.slice(0, 40))}
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635]"
                placeholder="Mesa 01, Terraço, Lounge..."
              />
            </label>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1.5">
                {localize('Tema do display impresso', 'Print display theme', 'Tema del display')}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(Object.values(THEMES) as ThemePalette[]).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`min-h-[42px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      theme === t.id
                        ? 'border-[#8B2635] bg-[#FAF4E8] dark:bg-[#2D2218] text-[#8B2635] dark:text-[#F3D78E]'
                        : 'border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-[#5C564D] dark:text-[#C7BFB2] hover:bg-[#FAF4E8]/60 dark:hover:bg-[#2A2218]'
                    }`}
                  >
                    {localize(t.labelPt, t.labelEn, t.labelEs)}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Nota curta de boas-vindas', 'Short welcome note', 'Nota de bienvenida')}
              </span>
              <textarea
                rows={3}
                value={welcomeNote}
                onChange={(e) => setWelcomeNote(e.target.value.slice(0, 140))}
                className="w-full px-3 py-2.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635] resize-none"
              />
            </label>

            <div className="rounded-lg border border-[#EFE6D8] dark:border-[#2F2720] bg-[#FCF8F1] dark:bg-[#191511] p-3 space-y-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
                {localize('Link público vinculado ao QR', 'Public URL encoded in QR', 'Enlace del QR')}
              </span>
              <p className="text-xs font-mono text-[#1E1B18] dark:text-[#FAF8F5] break-all">
                {generatingLink
                  ? localize('Publicando carta...', 'Publishing menu...', 'Publicando carta...')
                  : effectiveScanUrl || '—'}
              </p>
              <button
                type="button"
                onClick={() => void ensureShareUrl(false)}
                disabled={generatingLink}
                className="min-h-[38px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generatingLink ? 'animate-spin' : ''}`} />
                <span>
                  {localize('Atualizar link da carta', 'Refresh menu link', 'Actualizar enlace')}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleDownloadPng()}
                disabled={!qrDataUrl || downloading}
                className="min-h-[42px] px-4 rounded-lg bg-[#8B2635] hover:bg-[#6E1D28] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>
                  {downloading
                    ? localize('Exportando...', 'Exporting...', 'Exportando...')
                    : localize('Baixar Display PNG', 'Download PNG', 'Descargar PNG')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!effectiveScanUrl}
                className="min-h-[42px] px-4 rounded-lg border border-[#C68A36] bg-[#FAF4E8] dark:bg-[#261E14] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>
                  {copied
                    ? localize('Copiado', 'Copied', 'Copiado')
                    : localize('Copiar Link', 'Copy Link', 'Copiar Enlace')}
                </span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[42px] px-4 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] hover:bg-[#FAF4E8] dark:hover:bg-[#2A2218] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{localize('Imprimir', 'Print', 'Imprimir')}</span>
              </button>

              {effectiveScanUrl && (
                <a
                  href={effectiveScanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] hover:bg-[#FAF4E8] dark:hover:bg-[#2A2218] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{localize('Abrir Prévia', 'Open Preview', 'Abrir Vista')}</span>
                </a>
              )}
            </div>
          </div>

          {/* Live Table-Tent Preview */}
          <div className="flex justify-center">
            <div
              className="w-full max-w-[330px] rounded-xl p-6 text-center shadow-lg border-2 flex flex-col items-center gap-4 print:shadow-none"
              style={{
                backgroundColor: palette.bg,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              <span
                className="text-[11px] font-bold tracking-[0.22em] uppercase"
                style={{ color: palette.accent }}
              >
                Talchá · Carta de Chás
              </span>

              <div className="space-y-1">
                <h4 className="font-serif text-xl font-bold leading-snug">{venueTitle}</h4>
                <p className="text-xs font-medium" style={{ color: palette.muted }}>
                  {carta.name}
                </p>
              </div>

              <span
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: palette.accent }}
              >
                {tableLabel.trim() || localize('Mesa', 'Table', 'Mesa')}
              </span>

              <div
                className="p-3 rounded-lg border"
                style={{ backgroundColor: palette.qrBg, borderColor: palette.border }}
              >
                <canvas
                  ref={canvasRef}
                  className="w-[180px] h-[180px] block"
                  aria-label="QR Code"
                />
              </div>

              <p className="font-serif text-xs leading-relaxed max-w-[240px]">
                {welcomeNote}
              </p>

              <span className="text-[11px] font-semibold" style={{ color: palette.muted }}>
                {carta.blends.length}{' '}
                {localize('blends selecionados', 'curated blends', 'blends seleccionados')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
