/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Cloud, Pencil, Trash2, Utensils, Wine } from 'lucide-react';
import {
  deleteSommelierBlendNote,
  ensureSharedSommelierRegistry,
  resolveSommelierNoteForBlend,
  sanitizeSommelierBlendKey,
  saveSommelierBlendNote,
  SOMMELIER_NOTAS_CONSTRAINTS,
  subscribeSharedSommelierRegistry,
  type SommelierBlendNotesMap,
} from '../services/sommelierNotesService';

export interface SommelierBlendNotesPanelProps {
  blendId: string;
  blendName: string;
  language?: 'pt' | 'en' | 'es';
  isDark?: boolean;
  variant?: 'catalog' | 'dashboard';
}

function readDefaultVenueName(): string {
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

export const SommelierBlendNotesPanel: React.FC<SommelierBlendNotesPanelProps> = ({
  blendId,
  blendName,
  language = 'pt',
  isDark = false,
  variant = 'catalog',
}) => {
  const tr = (pt: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : pt;

  const cleanKey = sanitizeSommelierBlendKey(blendId || blendName);
  const [notesMap, setNotesMap] = useState<SommelierBlendNotesMap>(() =>
    ensureSharedSommelierRegistry()
  );
  const [isEditing, setIsEditing] = useState(false);
  const [notasInput, setNotasInput] = useState('');
  const [harmonizacaoInput, setHarmonizacaoInput] = useState('');
  const [sommelierInput, setSommelierInput] = useState('');
  const [restauranteInput, setRestauranteInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'cloud' | 'local' | 'deleted' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsub = subscribeSharedSommelierRegistry((nextMap) => {
      setNotesMap(nextMap);
    });
    return unsub;
  }, []);

  const savedRecord =
    resolveSommelierNoteForBlend(notesMap, blendId) ||
    resolveSommelierNoteForBlend(notesMap, blendName);

  const hasSaved = Boolean(
    savedRecord &&
      (savedRecord.notasDegustacao?.trim() || savedRecord.harmonizacaoRestaurante?.trim())
  );

  const handleOpenEditor = () => {
    setNotasInput(savedRecord?.notasDegustacao || '');
    setHarmonizacaoInput(savedRecord?.harmonizacaoRestaurante || '');
    setSommelierInput(savedRecord?.sommelierNome || '');
    setRestauranteInput(savedRecord?.restauranteNome || readDefaultVenueName());
    setSaveFeedback(null);
    setIsEditing(true);
  };

  const handleSave = async () => {
    const cleanNotas = notasInput.trim();
    const cleanHarm = harmonizacaoInput.trim();
    if (!cleanNotas && !cleanHarm && !hasSaved) {
      setSaveFeedback({
        type: 'error',
        text: tr(
          'Preencha ao menos uma nota de degustação ou harmonização da casa antes de salvar.',
          'Enter at least one tasting note or exclusive restaurant pairing before saving.',
          'Ingresa al menos una nota de cata o maridaje exclusivo antes de guardar.'
        ),
      });
      return;
    }

    setIsSaving(true);
    setSaveFeedback(null);
    try {
      const res = await saveSommelierBlendNote({
        blendId: cleanKey,
        blendName: blendName || cleanKey,
        notasDegustacao: cleanNotas,
        harmonizacaoRestaurante: cleanHarm,
        sommelierNome: sommelierInput.trim(),
        restauranteNome: restauranteInput.trim(),
      });
      setIsEditing(false);
      if (!res.record) {
        setSaveFeedback({
          type: 'deleted',
          text: tr(
            'Registro do sommelier removido desta ficha.',
            'Sommelier entry cleared from this blend sheet.',
            'Registro del sommelier eliminado.'
          ),
        });
      } else {
        setSaveFeedback({
          type: res.syncedToCloud ? 'cloud' : 'local',
          text: res.syncedToCloud
            ? tr(
                'Salvo na ficha e sincronizado na nuvem.',
                'Saved to blend sheet and synced to cloud.',
                'Guardado en la ficha y sincronizado.'
              )
            : tr(
                'Salvo nesta ficha do restaurante.',
                'Saved to this restaurant blend sheet.',
                'Guardado en la ficha del restaurante.'
              ),
        });
      }
      window.setTimeout(() => {
        setSaveFeedback((cur) => (cur && cur.type !== 'error' ? null : cur));
      }, 3400);
    } catch (err: any) {
      setSaveFeedback({
        type: 'error',
        text: tr(
          'Não foi possível salvar no servidor agora. Tente novamente.',
          'Could not save right now. Please try again.',
          'No se pudo guardar ahora. Inténtalo de nuevo.'
        ),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = async () => {
    setIsSaving(true);
    setSaveFeedback(null);
    try {
      await deleteSommelierBlendNote(cleanKey);
      setNotasInput('');
      setHarmonizacaoInput('');
      setIsEditing(false);
      setSaveFeedback({
        type: 'deleted',
        text: tr(
          'Registro do sommelier limpo.',
          'Sommelier entry cleared.',
          'Registro del sommelier borrado.'
        ),
      });
      window.setTimeout(() => {
        setSaveFeedback(null);
      }, 2800);
    } catch {
      setSaveFeedback({
        type: 'error',
        text: tr(
          'Falha ao limpar o registro.',
          'Failed to clear entry.',
          'Error al borrar el registro.'
        ),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const isDash = variant === 'dashboard';

  return (
    <div className="talcha-sommelier-notes-scope">
      <div
        id={`sommelier-registro-${cleanKey}`}
        data-testid="sommelier-registro-panel"
        className={`${isDash ? 'mt-3 pt-3' : 'mt-3.5 pt-3.5'} border-t space-y-2.5 ${
          isDark
            ? 'border-[#2E2922]'
            : 'border-[#EBE4D8] dark:border-[#352C23]'
        }`}
      >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <BookOpen
              className={`w-3.5 h-3.5 shrink-0 ${
                isDark ? 'text-[#E3B469]' : 'text-[#8B2635] dark:text-[#E88E9B]'
              }`}
              aria-hidden="true"
            />
            <h4
              className={`text-[10.5px] font-bold uppercase tracking-wider leading-tight ${
                isDark ? 'text-[#E3B469]' : 'text-[#8B2635] dark:text-[#E88E9B]'
              }`}
            >
              {tr(
                'Caderno do Sommelier · Casa',
                'Sommelier Registry · House Notes',
                'Cuaderno del Sumiller · Casa'
              )}
            </h4>
          </div>
          <p
            className={`text-[10.5px] leading-snug mt-0.5 ${
              isDark ? 'text-[#A8A095]' : 'text-[#6E6659] dark:text-[#A89E90]'
            }`}
          >
            {hasSaved
              ? savedRecord?.restauranteNome
                ? tr(
                    `Curadoria exclusiva · ${savedRecord.restauranteNome}`,
                    `Exclusive house notes · ${savedRecord.restauranteNome}`,
                    `Curaduría exclusiva · ${savedRecord.restauranteNome}`
                  )
                : tr(
                    'Notas específicas e harmonização exclusiva da casa',
                    'Custom sommelier notes & exclusive venue pairings',
                    'Notas específicas y maridaje exclusivo'
                  )
              : tr(
                  'Registre notas de degustação e harmonizações exclusivas do restaurante',
                  'Log specific tasting impressions & exclusive venue pairings',
                  'Registra notas de cata y maridajes exclusivos del restaurante'
                )}
          </p>
        </div>

        <button
          id={`btn-editar-sommelier-${cleanKey}`}
          type="button"
          onClick={() => (isEditing ? setIsEditing(false) : handleOpenEditor())}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isDark
              ? 'border-[#383229] bg-[#1C1915] hover:border-[#E3B469] text-[#FAF8F5]'
              : 'border-[#DDD5C7] dark:border-[#3A3027] bg-white dark:bg-[#1C1915] hover:border-[#8B2635] text-[#1E1B18] dark:text-[#FAF8F5]'
          }`}
        >
          {!isEditing && <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />}
          <span>
            {isEditing
              ? tr('Fechar', 'Close', 'Cerrar')
              : hasSaved
                ? tr('Editar registro', 'Edit notes', 'Editar')
                : tr('Registrar notas', 'Add notes', 'Registrar')}
          </span>
        </button>
      </div>

      {/* Inline Feedback Status */}
      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 ${
            saveFeedback.type === 'error'
              ? isDark
                ? 'bg-[#2C181B] border-[#8B2635]/60 text-[#F4B4BD]'
                : 'bg-[#FDF2F3] border-[#8B2635]/30 text-[#8B2635]'
              : saveFeedback.type === 'cloud'
                ? isDark
                  ? 'bg-[#17241A] border-[#2E6B34]/60 text-[#7FE08A]'
                  : 'bg-[#F3FAF4] border-[#2E6B34]/35 text-[#235428]'
                : isDark
                  ? 'bg-[#221D16] border-[#4A3B28] text-[#F3D78E]'
                  : 'bg-[#FAF7F2] border-[#DFD2BF] text-[#4E463B]'
          }`}
        >
          {saveFeedback.type === 'cloud' ? (
            <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : saveFeedback.type !== 'error' ? (
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : null}
          <span>{saveFeedback.text}</span>
        </div>
      )}

      {/* Editing Form */}
      {isEditing ? (
        <div
          className={`p-3 rounded-xl border space-y-2.5 ${
            isDark
              ? 'bg-[#1A1713] border-[#332D26]'
              : 'bg-[#FAF7F2] dark:bg-[#191512] border-[#E5DACB] dark:border-[#332D26]'
          }`}
        >
          <div className="space-y-1">
            <label
              htmlFor={`input-sommelier-degustacao-${cleanKey}`}
              className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18] dark:text-[#FAF8F5]'
              }`}
            >
              <Wine
                className={`w-3.5 h-3.5 shrink-0 ${
                  isDark ? 'text-[#E3B469]' : 'text-[#8B2635] dark:text-[#E88E9B]'
                }`}
                aria-hidden="true"
              />
              <span>
                {tr(
                  'Notas de degustação específicas (Sommelier)',
                  'Specific sommelier tasting notes',
                  'Notas de cata específicas (Sumiller)'
                )}
              </span>
            </label>
            <textarea
              id={`input-sommelier-degustacao-${cleanKey}`}
              rows={2}
              maxLength={SOMMELIER_NOTAS_CONSTRAINTS.MAX_NOTE_LEN}
              value={notasInput}
              onChange={(ev) => setNotasInput(ev.target.value)}
              placeholder={tr(
                'Ex.: Infusão aos 3min libera notas de raspas cítricas, textura sedosa e final mineral limpo...',
                'Ex.: 3min steep reveals bright citrus peel aroma, silky mouthfeel and crisp mineral finish...',
                'Ej.: Infusión a los 3min libera notas cítricas, textura sedosa y final mineral limpio...'
              )}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs leading-relaxed resize-y focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                isDark
                  ? 'border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]'
                  : 'border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8275]'
              }`}
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`input-sommelier-harmonizacao-${cleanKey}`}
              className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18] dark:text-[#FAF8F5]'
              }`}
            >
              <Utensils
                className={`w-3.5 h-3.5 shrink-0 ${
                  isDark ? 'text-[#7FE08A]' : 'text-[#2E6B34] dark:text-[#7FE08A]'
                }`}
                aria-hidden="true"
              />
              <span>
                {tr(
                  'Harmonizações exclusivas do restaurante',
                  'Exclusive restaurant dish pairings',
                  'Maridajes exclusivos del restaurante'
                )}
              </span>
            </label>
            <textarea
              id={`input-sommelier-harmonizacao-${cleanKey}`}
              rows={2}
              maxLength={SOMMELIER_NOTAS_CONSTRAINTS.MAX_PAIRING_LEN}
              value={harmonizacaoInput}
              onChange={(ev) => setHarmonizacaoInput(ev.target.value)}
              placeholder={tr(
                'Ex.: Servir em taça coupé após nosso Crudo de Robalo ou com a Tartelette de Cacau 70% e Flor de Sal...',
                'Ex.: Serve after sea bass crudo or alongside our 70% dark chocolate sea-salt tartlet...',
                'Ej.: Servir tras crudo de lubina o con nuestra tarta de cacao 70% y flor de sal...'
              )}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs leading-relaxed resize-y focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                isDark
                  ? 'border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]'
                  : 'border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8275]'
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <label
                htmlFor={`input-sommelier-nome-${cleanKey}`}
                className={`text-[10.5px] font-medium block ${
                  isDark ? 'text-[#B8AFA2]' : 'text-[#6E6659] dark:text-[#A89E90]'
                }`}
              >
                {tr('Sommelier (opcional)', 'Sommelier (optional)', 'Sumiller (opcional)')}
              </label>
              <input
                id={`input-sommelier-nome-${cleanKey}`}
                type="text"
                maxLength={SOMMELIER_NOTAS_CONSTRAINTS.MAX_SOMMELIER_NAME_LEN}
                value={sommelierInput}
                onChange={(ev) => setSommelierInput(ev.target.value)}
                placeholder={tr('Ex.: Head Sommelier', 'Ex.: Head Sommelier', 'Ej.: Sumiller jefe')}
                className={`w-full px-2.5 py-1 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                  isDark
                    ? 'border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]'
                    : 'border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8275]'
                }`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`input-sommelier-casa-${cleanKey}`}
                className={`text-[10.5px] font-medium block ${
                  isDark ? 'text-[#B8AFA2]' : 'text-[#6E6659] dark:text-[#A89E90]'
                }`}
              >
                {tr('Restaurante / Salão (opcional)', 'Venue / Dining room', 'Restaurante / Sala')}
              </label>
              <input
                id={`input-sommelier-casa-${cleanKey}`}
                type="text"
                maxLength={SOMMELIER_NOTAS_CONSTRAINTS.MAX_RESTAURANT_NAME_LEN}
                value={restauranteInput}
                onChange={(ev) => setRestauranteInput(ev.target.value)}
                placeholder={tr('Ex.: Salão Principal', 'Ex.: Main Dining Room', 'Ej.: Salón Principal')}
                className={`w-full px-2.5 py-1 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${
                  isDark
                    ? 'border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]'
                    : 'border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#12100E] text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A8275]'
                }`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {hasSaved ? (
              <button
                id={`btn-limpar-sommelier-${cleanKey}`}
                type="button"
                disabled={isSaving}
                onClick={handleClear}
                className={`inline-flex items-center gap-1 text-[11px] font-semibold underline cursor-pointer disabled:opacity-50 ${
                  isDark ? 'text-[#B8AFA2] hover:text-[#E88E9B]' : 'text-[#6E6659] hover:text-[#8B2635]'
                }`}
              >
                <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{tr('Limpar registro', 'Clear entry', 'Borrar registro')}</span>
              </button>
            ) : (
              <span />
            )}

            <button
              id={`btn-salvar-sommelier-${cleanKey}`}
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSaving
                ? tr('Salvando...', 'Saving...', 'Guardando...')
                : tr('Salvar na Ficha', 'Save to Sheet', 'Guardar en Ficha')}
            </button>
          </div>
        </div>
      ) : hasSaved && savedRecord ? (
        /* Saved Summary Display */
        <div
          className={`p-3 rounded-xl border space-y-2 text-xs leading-relaxed ${
            isDark
              ? 'bg-[#191612] border-[#332D26] text-[#D4CBC0]'
              : 'bg-[#FAF7F2]/90 dark:bg-[#191512] border-[#E5DACB] dark:border-[#332D26] text-[#453F36] dark:text-[#D4CBC0]'
          }`}
        >
          {savedRecord.notasDegustacao && (
            <div>
              <span
                className={`font-semibold ${
                  isDark ? 'text-[#FAF8F5]' : 'text-[#1E1B18] dark:text-[#FAF8F5]'
                }`}
              >
                {tr('Degustação do Sommelier:', 'Sommelier Tasting:', 'Cata del Sumiller:')}{' '}
              </span>
              <span>{savedRecord.notasDegustacao}</span>
            </div>
          )}

          {savedRecord.harmonizacaoRestaurante && (
            <div>
              <span
                className={`font-semibold ${
                  isDark ? 'text-[#7FE08A]' : 'text-[#235428] dark:text-[#7FE08A]'
                }`}
              >
                {tr(
                  'Harmonização Exclusiva da Casa:',
                  'Exclusive House Pairing:',
                  'Maridaje Exclusivo de la Casa:'
                )}{' '}
              </span>
              <span>{savedRecord.harmonizacaoRestaurante}</span>
            </div>
          )}

          {(savedRecord.sommelierNome || savedRecord.syncedToCloud) && (
            <div
              className={`pt-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[10.5px] ${
                isDark
                  ? 'border-[#2E2922] text-[#A8A095]'
                  : 'border-[#EBE4D8] dark:border-[#2E2922] text-[#6E6659] dark:text-[#A89E90]'
              }`}
            >
              <span>
                {savedRecord.sommelierNome
                  ? `${tr('Assinado por', 'Recorded by', 'Registrado por')} ${savedRecord.sommelierNome}`
                  : tr('Ficha técnica personalizada', 'Customized house sheet', 'Ficha personalizada')}
              </span>
              {savedRecord.syncedToCloud && (
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    isDark ? 'text-[#7FE08A]' : 'text-[#2E6B34] dark:text-[#7FE08A]'
                  }`}
                >
                  <Cloud className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{tr('Nuvem', 'Cloud synced', 'Nube')}</span>
                </span>
              )}
            </div>
          )}
        </div>
      ) : null}
      </div>
    </div>
  );
};

export default SommelierBlendNotesPanel;
