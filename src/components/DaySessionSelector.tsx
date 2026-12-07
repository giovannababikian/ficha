import React, { useState, memo } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Moon,
  RotateCcw,
  Dumbbell,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SessionSummary } from '../utils/weeklyTracking';

interface DaySessionSelectorProps {
  weekdayLabel: string;
  currentSessionId: string | 'off';
  currentSubtitle: string;
  isRestDay: boolean;
  isExtra?: boolean;
  isCustomized: boolean;
  sessionSummaries: SessionSummary[];
  onAssignSession: (targetSessionId: string | 'off') => void;
  onResetDayDefault: () => void;
  onCreateExtraSession: (title: string, focus: string) => void;
  onDeleteExtraSession: (extraSessionId: string) => void;
}

export const DaySessionSelector: React.FC<DaySessionSelectorProps> = memo(({
  weekdayLabel,
  currentSessionId,
  currentSubtitle,
  isRestDay,
  isExtra,
  isCustomized,
  sessionSummaries,
  onAssignSession,
  onResetDayDefault,
  onCreateExtraSession,
  onDeleteExtraSession,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isCreatingExtra, setIsCreatingExtra] = useState(false);
  const [extraTitle, setExtraTitle] = useState('Treino Extra');
  const [extraFocus, setExtraFocus] = useState('Acessórios, Cardio ou Mobilidade');

  const pendingSessions = sessionSummaries.filter(
    s => !s.isExtra && s.completedThisWeek < s.targetPerWeek
  );

  const mainSessions = sessionSummaries.filter(s => !s.isExtra);
  const extraSessions = sessionSummaries.filter(s => s.isExtra);

  const handlePick = (targetId: string | 'off') => {
    onAssignSession(targetId);
    setIsOpen(false);
    setIsCreatingExtra(false);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = extraTitle.trim() || 'Treino Extra';
    const cleanFocus = extraFocus.trim() || 'Sessão Extra Personalizada';
    onCreateExtraSession(cleanTitle, cleanFocus);
    setExtraTitle('Treino Extra');
    setExtraFocus('Acessórios, Cardio ou Mobilidade');
    setIsCreatingExtra(false);
    setIsOpen(false);
  };

  return (
    <div className="mb-3">
      {/* Compact Trigger Bar */}
      <div className="flex items-center justify-between gap-2 bg-stone-100/90 dark:bg-stone-900/80 border border-stone-200/80 dark:border-stone-800 rounded-xl px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 shrink-0">
            {weekdayLabel}:
          </span>
          <span className="text-[11px] font-bold text-stone-800 dark:text-stone-200 truncate">
            {isRestDay ? 'Day Off (Descanso)' : currentSubtitle}
          </span>
          {isExtra && !isRestDay && (
            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
              Extra
            </span>
          )}
          {isCustomized && !isExtra && (
            <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0">
              Ajustado
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-white dark:bg-stone-800 hover:bg-emerald-50 dark:hover:bg-stone-700 border border-stone-200/90 dark:border-stone-700 px-2 py-1 rounded-lg transition cursor-pointer shrink-0 active:scale-95"
        >
          <ArrowLeftRight className="w-2.5 h-2.5" />
          <span>Trocar / Extra / Off</span>
          {isOpen ? (
            <ChevronUp className="w-3 h-3 text-stone-400" />
          ) : (
            <ChevronDown className="w-3 h-3 text-stone-400" />
          )}
        </button>
      </div>

      {/* Expandable Session Picker */}
      {isOpen && (
        <div className="mt-1.5 p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-sm space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Escolher treino para {weekdayLabel}
            </span>
            {isCustomized && (
              <button
                type="button"
                onClick={() => {
                  onResetDayDefault();
                  setIsOpen(false);
                }}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Padrão</span>
              </button>
            )}
          </div>

          {/* Weekly pending hint */}
          <div className="px-2 py-1.5 rounded-lg bg-stone-50 dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-800 text-[10px] text-stone-600 dark:text-stone-400">
            {pendingSessions.length > 0 ? (
              <span>
                <strong className="text-stone-800 dark:text-stone-200">Faltam na semana:</strong>{' '}
                {pendingSessions
                  .map(s =>
                    s.targetPerWeek > 1
                      ? `${s.subtitle} (${s.targetPerWeek - s.completedThisWeek}x)`
                      : s.subtitle
                  )
                  .join(' • ')}
              </span>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                Todos os treinos da meta semanal já foram concluídos!
              </span>
            )}
          </div>

          {/* Main Plan Sessions */}
          <div className="space-y-1">
            {mainSessions.map(session => {
              const isSelected =
                !isRestDay &&
                !isExtra &&
                (session.sessionId === currentSessionId ||
                  session.allMatchingIds.includes(currentSessionId) ||
                  session.subtitle.trim().toLowerCase() === currentSubtitle.trim().toLowerCase());
              const isQuotaMet = session.completedThisWeek >= session.targetPerWeek;
              const isPartial = session.completedThisWeek > 0 && !isQuotaMet;

              return (
                <button
                  key={session.sessionId}
                  type="button"
                  onClick={() => handlePick(session.sessionId)}
                  className={`w-full text-left p-2 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-700'
                      : 'bg-stone-50/70 dark:bg-stone-800/40 border-stone-200/70 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-stone-200/70 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                      ) : (
                        <Dumbbell className="w-3 h-3" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                        {session.subtitle}
                      </div>
                      <div className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                        {session.exerciseCount} exercícios • {session.focus}
                      </div>
                    </div>
                  </div>

                  {/* Weekly status badge */}
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      isQuotaMet
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400'
                        : isPartial
                        ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                        : 'bg-stone-200/80 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    {isQuotaMet
                      ? `✓ Feito (${session.completedOnDays.join(', ')})`
                      : isPartial
                      ? `${session.completedThisWeek}/${session.targetPerWeek} (${session.completedOnDays.join(', ')})`
                      : session.targetPerWeek > 1
                      ? `0/${session.targetPerWeek} pendente`
                      : 'Pendente'}
                  </span>
                </button>
              );
            })}

            {/* Saved Extra Sessions */}
            {extraSessions.map(extra => {
              const isSelected = !isRestDay && currentSessionId === extra.sessionId;
              return (
                <div
                  key={extra.sessionId}
                  onClick={() => handlePick(extra.sessionId)}
                  className={`w-full text-left p-2 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-700'
                      : 'bg-stone-50/70 dark:bg-stone-800/40 border-stone-200/70 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-100/70 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                          {extra.subtitle}
                        </span>
                        <span className="text-[8px] font-mono font-bold uppercase px-1 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                          Extra
                        </span>
                      </div>
                      <div className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                        {extra.exerciseCount} exercícios • {extra.focus}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                        extra.completedThisWeek > 0
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400'
                          : 'bg-stone-200/70 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {extra.completedThisWeek > 0
                        ? `✓ Feito (${extra.completedOnDays.join(', ')})`
                        : 'Opcional'}
                    </span>

                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        onDeleteExtraSession(extra.sessionId);
                      }}
                      title="Excluir treino extra"
                      className="w-6 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-red-500 hover:bg-white dark:hover:bg-stone-800 transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Flexible Day Off Option */}
            <button
              type="button"
              onClick={() => handlePick('off')}
              className={`w-full text-left p-2 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                isRestDay
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900 dark:border-stone-100'
                  : 'bg-stone-50/70 dark:bg-stone-800/40 border-dashed border-stone-300 dark:border-stone-700 hover:border-stone-400 text-stone-700 dark:text-stone-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    isRestDay
                      ? 'bg-white/20 dark:bg-stone-900/15'
                      : 'bg-stone-200/70 dark:bg-stone-800 text-stone-500'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Day Off (Descanso Flexível)</div>
                  <div
                    className={`text-[10px] truncate ${
                      isRestDay ? 'text-stone-300 dark:text-stone-600' : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    Descansar hoje sem quebrar seu streak semanal
                  </div>
                </div>
              </div>

              {isRestDay && <Check className="w-3.5 h-3.5 stroke-[2.8] shrink-0" />}
            </button>
          </div>

          {/* Add Extra Workout By Hand */}
          <div className="pt-1 border-t border-stone-100 dark:border-stone-800">
            {!isCreatingExtra ? (
              <button
                type="button"
                onClick={() => setIsCreatingExtra(true)}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-emerald-400/70 dark:border-emerald-700/70 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Criar Treino Extra (à mão)</span>
              </button>
            ) : (
              <form
                onSubmit={handleCreateSubmit}
                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 space-y-2"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  Novo Treino Extra para {weekdayLabel}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  <input
                    type="text"
                    value={extraTitle}
                    onChange={e => setExtraTitle(e.target.value)}
                    placeholder="Nome (ex: Treino Extra, Braços, Cardio)"
                    className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-emerald-500"
                    autoFocus
                  />
                  <input
                    type="text"
                    value={extraFocus}
                    onChange={e => setExtraFocus(e.target.value)}
                    placeholder="Foco (opcional, ex: Bíceps, Tríceps e Core)"
                    className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1 text-[11px] text-stone-600 dark:text-stone-300 focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setIsCreatingExtra(false)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3 stroke-[2.8]" />
                    <span>Criar e Adicionar Exercícios</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

DaySessionSelector.displayName = 'DaySessionSelector';
