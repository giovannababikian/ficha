import React from 'react';
import { X, Plus, Check, Trash2, Dumbbell, Sparkles, BookOpen } from 'lucide-react';
import { WorkoutProgram } from '../types/workout';
import { PRESET_PROGRAMS } from '../data/workouts';

interface ProgramsManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  programs: WorkoutProgram[];
  activeProgramId: string;
  onSelectProgram: (programId: string) => void;
  onOpenImport: () => void;
  onDeleteProgram: (programId: string) => void;
  onAddPreset: (preset: WorkoutProgram) => void;
}

export const ProgramsManagerModal: React.FC<ProgramsManagerModalProps> = ({
  isOpen,
  onClose,
  programs,
  activeProgramId,
  onSelectProgram,
  onOpenImport,
  onDeleteProgram,
  onAddPreset,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-sm max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-800 shrink-0">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
              Minhas Planilhas de Treino
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List of Programs */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {/* Action button to import PDF */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenImport();
            }}
            className="w-full py-3 px-3.5 bg-stone-900 hover:bg-black dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 rounded-xl font-bold text-xs uppercase tracking-wider shadow-xs transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
            <span>Adicionar / Importar PDF</span>
          </button>

          <div className="space-y-2 pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
              Fichas Salvas ({programs.length})
            </span>

            {programs.map(prog => {
              const isActive = prog.id === activeProgramId;
              const totalExercises = prog.days.reduce((acc, d) => acc + d.exercises.length, 0);

              return (
                <div
                  key={prog.id}
                  onClick={() => {
                    onSelectProgram(prog.id);
                    onClose();
                  }}
                  className={`p-3 rounded-xl border transition-all duration-150 cursor-pointer select-none flex items-center justify-between gap-2 ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-700'
                      : 'bg-stone-50 dark:bg-stone-800/60 border-stone-200/80 dark:border-stone-700/80 hover:border-stone-300 dark:hover:border-stone-600'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                        {prog.title}
                      </span>
                      {isActive && (
                        <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                          ATIVA
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
                      {prog.days.length} {prog.days.length === 1 ? 'divisão' : 'divisões'} • {totalExercises} exercícios
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isActive ? (
                      <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      </div>
                    ) : (
                      programs.length > 1 && !prog.isDefault && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Deseja excluir a ficha "${prog.title}"?`)) {
                              onDeleteProgram(prog.id);
                            }
                          }}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-stone-400 hover:text-red-500 hover:bg-white dark:hover:bg-stone-700 transition cursor-pointer"
                          title="Excluir ficha"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Preset templates */}
          <div className="pt-2 border-t border-stone-200 dark:border-stone-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block mb-2">
              Modelos Prontos Sugeridos
            </span>
            <div className="space-y-1.5">
              {PRESET_PROGRAMS.filter(preset => !programs.some(p => p.id === preset.id)).map(preset => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg text-xs"
                >
                  <div>
                    <div className="font-semibold text-stone-800 dark:text-stone-200">{preset.title}</div>
                    <div className="text-[10px] text-stone-400">{preset.days.length} dias de treino</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddPreset(preset);
                      onSelectProgram(preset.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-1 rounded-md transition cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Adicionar</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-stone-50 dark:bg-stone-800/40 border-t border-stone-200 dark:border-stone-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 dark:hover:bg-stone-600 text-stone-800 dark:text-stone-200 text-xs font-semibold rounded-lg transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
