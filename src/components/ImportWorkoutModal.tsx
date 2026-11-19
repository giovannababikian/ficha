import React, { useState, useRef } from 'react';
import { X, Upload, FileText, Sparkles, Plus, Trash2, Check, AlertCircle, Loader2 } from 'lucide-react';
import { WorkoutProgram, WorkoutDay, Exercise } from '../types/workout';
import { fileToBase64, parseTextHeuristically } from '../utils/workoutStorage';

interface ImportWorkoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveProgram: (program: WorkoutProgram) => void;
}

export const ImportWorkoutModal: React.FC<ImportWorkoutModalProps> = ({
  isOpen,
  onClose,
  onSaveProgram,
}) => {
  const [mode, setMode] = useState<'upload' | 'text' | 'manual'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Draft program for preview / edit before saving
  const [draftProgram, setDraftProgram] = useState<WorkoutProgram | null>(null);
  const [activeDraftDayIndex, setActiveDraftDayIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setErrorMessage('');
    }
  };

  const normalizeDayId = (label: string, idx: number): string => {
    const clean = label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    if (clean.startsWith('seg')) return 'seg';
    if (clean.startsWith('ter')) return 'ter';
    if (clean.startsWith('qua')) return 'qua';
    if (clean.startsWith('qui')) return 'qui';
    if (clean.startsWith('sex')) return 'sex';
    if (clean.startsWith('sab')) return 'sab';
    if (clean.startsWith('dom')) return 'dom';
    return `day_${idx + 1}`;
  };

  const handleProcessFileOrText = async () => {
    setErrorMessage('');
    setIsProcessing(true);

    try {
      let fileBase64 = '';
      let mimeType = '';

      if (mode === 'upload') {
        if (!selectedFile) {
          setErrorMessage('Por favor, selecione um arquivo PDF ou imagem.');
          setIsProcessing(false);
          return;
        }
        fileBase64 = await fileToBase64(selectedFile);
        const lowerName = selectedFile.name.toLowerCase();
        mimeType =
          selectedFile.type ||
          (lowerName.endsWith('.pdf')
            ? 'application/pdf'
            : lowerName.endsWith('.png')
            ? 'image/png'
            : lowerName.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg');
      }

      const response = await fetch('/api/parse-workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: mode === 'upload' ? fileBase64 : undefined,
          mimeType: mode === 'upload' ? mimeType : undefined,
          text: mode === 'text' ? rawText : undefined,
        }),
      });

      const resJson = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(resJson.error || `Falha ao processar arquivo (HTTP ${response.status}).`);
      }

      if (!resJson.success || !resJson.data) {
        throw new Error('O servidor retornou um formato inválido.');
      }

      const aiData = resJson.data;
      const programId = `prog_${Date.now()}`;
      const usedDayIds = new Set<string>();

      const newProgram: WorkoutProgram = {
        id: programId,
        title: aiData.programTitle || (selectedFile ? selectedFile.name.replace(/\.[^/.]+$/, '') : 'Nova Ficha'),
        description: aiData.description || 'Importada via Inteligência Artificial',
        createdAt: new Date().toISOString(),
        guidelines: Array.isArray(aiData.guidelines) ? aiData.guidelines : undefined,
        days: (aiData.days || []).map((d: any, dayIdx: number) => {
          let dayId = normalizeDayId(d.label || '', dayIdx);
          if (usedDayIds.has(dayId)) {
            dayId = `${dayId}_${dayIdx + 1}`;
          }
          usedDayIds.add(dayId);

          const isRestDay =
            Boolean(d.isRestDay) ||
            (Array.isArray(d.exercises) &&
              d.exercises.length === 0 &&
              (!d.cardioOptions || d.cardioOptions.length === 0));

          return {
            id: dayId,
            label: d.label || `Dia ${dayIdx + 1}`,
            fullDayName: d.fullDayName || undefined,
            subtitle: d.subtitle || (isRestDay ? 'Off' : 'Treino'),
            focus: d.focus || (isRestDay ? 'Descanso & Recuperação' : 'Hipertrofia'),
            durationLabel: d.durationLabel || undefined,
            scheduleTime: d.scheduleTime || undefined,
            isRestDay,
            warmupCard: d.warmupCard,
            cardioOptions: Array.isArray(d.cardioOptions) && d.cardioOptions.length > 0
              ? d.cardioOptions.map((c: any, cIdx: number) => ({
                  id: `cardio_${dayIdx}_${cIdx}`,
                  label: c.label || 'Cardio',
                  volume: c.volume || '',
                  notes: c.notes || undefined,
                  timerSeconds: c.timerSeconds ? Number(c.timerSeconds) : undefined,
                }))
              : undefined,
            exercises: (d.exercises || []).map((ex: any, exIdx: number) => {
              const exName = ex.name || `Exercício ${exIdx + 1}`;
              return {
                id: `${dayId}_ex_${exIdx}_${Date.now()}`,
                name: exName,
                targetSetsReps: ex.targetSetsReps || '3 × 10–12',
                restSeconds: typeof ex.restSeconds === 'number' ? ex.restSeconds : 60,
                notes: ex.notes || '',
                hasWeightInput: ex.hasWeightInput !== false,
                isOptional: Boolean(ex.isOptional) || exName.includes('*'),
              };
            }),
          };
        }),
      };

      setDraftProgram(newProgram);
      setActiveDraftDayIndex(0);
    } catch (err: any) {
      console.error('AI Parsing error:', err);
      setErrorMessage(
        err?.message ||
          'Não foi possível ler o arquivo no servidor. Verifique sua conexão ou cole o texto da ficha.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFallbackTextParse = () => {
    if (!rawText.trim()) return;
    setErrorMessage('');
    const parsed = parseTextHeuristically(rawText);
    setDraftProgram(parsed);
    setActiveDraftDayIndex(0);
  };

  const handleStartManual = () => {
    setDraftProgram({
      id: `prog_${Date.now()}`,
      title: 'Minha Nova Ficha',
      description: 'Criada manualmente',
      createdAt: new Date().toISOString(),
      days: [
        {
          id: 'dia_1',
          label: 'Treino A',
          subtitle: 'Grupamento',
          focus: 'Hipertrofia',
          exercises: [
            {
              id: `ex_${Date.now()}_1`,
              name: '1. Primeiro Exercício',
              targetSetsReps: '3x 10–12 reps',
              restSeconds: 60,
              notes: 'Execução controlada',
              hasWeightInput: true,
            },
          ],
        },
      ],
    });
    setActiveDraftDayIndex(0);
  };

  // Editing draft program
  const handleUpdateExercise = (dayIdx: number, exIdx: number, field: keyof Exercise, value: any) => {
    if (!draftProgram) return;
    const nextDays = [...draftProgram.days];
    const nextExs = [...nextDays[dayIdx].exercises];
    nextExs[exIdx] = { ...nextExs[exIdx], [field]: value };
    nextDays[dayIdx] = { ...nextDays[dayIdx], exercises: nextExs };
    setDraftProgram({ ...draftProgram, days: nextDays });
  };

  const handleAddExercise = (dayIdx: number) => {
    if (!draftProgram) return;
    const nextDays = [...draftProgram.days];
    const nextExs = [...nextDays[dayIdx].exercises];
    nextExs.push({
      id: `ex_${Date.now()}_${Math.random()}`,
      name: `${nextExs.length + 1}. Novo Exercício`,
      targetSetsReps: '3x 10–12 reps',
      restSeconds: 60,
      notes: '',
      hasWeightInput: true,
    });
    nextDays[dayIdx] = { ...nextDays[dayIdx], exercises: nextExs };
    setDraftProgram({ ...draftProgram, days: nextDays });
  };

  const handleRemoveExercise = (dayIdx: number, exIdx: number) => {
    if (!draftProgram) return;
    const nextDays = [...draftProgram.days];
    const nextExs = nextDays[dayIdx].exercises.filter((_, idx) => idx !== exIdx);
    nextDays[dayIdx] = { ...nextDays[dayIdx], exercises: nextExs };
    setDraftProgram({ ...draftProgram, days: nextDays });
  };

  const handleAddDay = () => {
    if (!draftProgram) return;
    const nextDays = [...draftProgram.days];
    const dayLetter = String.fromCharCode(65 + nextDays.length);
    nextDays.push({
      id: `dia_${nextDays.length + 1}`,
      label: `Treino ${dayLetter}`,
      subtitle: 'Novo Grupamento',
      focus: 'Foco muscular',
      exercises: [
        {
          id: `ex_${Date.now()}_${Math.random()}`,
          name: '1. Exercício Inicial',
          targetSetsReps: '3x 10–12 reps',
          restSeconds: 60,
          notes: '',
          hasWeightInput: true,
        },
      ],
    });
    setDraftProgram({ ...draftProgram, days: nextDays });
    setActiveDraftDayIndex(nextDays.length - 1);
  };

  const handleRemoveDay = (dayIdx: number) => {
    if (!draftProgram || draftProgram.days.length <= 1) return;
    const nextDays = draftProgram.days.filter((_, idx) => idx !== dayIdx);
    setDraftProgram({ ...draftProgram, days: nextDays });
    setActiveDraftDayIndex(Math.max(0, dayIdx - 1));
  };

  const handleSaveAndActivate = () => {
    if (!draftProgram || draftProgram.days.length === 0) return;
    onSaveProgram(draftProgram);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                {draftProgram ? 'Revisar Ficha de Treino' : 'Adicionar Nova Planilha'}
              </h2>
              <p className="text-[10px] text-stone-500 dark:text-stone-400">
                {draftProgram ? 'Confira e personalize os exercícios antes de salvar' : 'Qualquer PDF, foto ou texto com qualquer diagramação'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {!draftProgram ? (
            <>
              {/* Mode Selector Tabs */}
              <div className="grid grid-cols-3 gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300">
                <button
                  type="button"
                  onClick={() => setMode('upload')}
                  className={`py-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    mode === 'upload' ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs' : 'hover:text-stone-900'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>PDF / Imagem</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`py-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    mode === 'text' ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs' : 'hover:text-stone-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Colar Texto</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartManual}
                  className={`py-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    mode === 'manual' ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs' : 'hover:text-stone-900'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Manual</span>
                </button>
              </div>

              {/* Upload Mode */}
              {mode === 'upload' && (
                <div className="space-y-3">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer transition bg-stone-50/50 dark:bg-stone-900/50"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                    <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                      {selectedFile ? selectedFile.name : 'Clique para selecionar seu arquivo PDF ou foto'}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                      {selectedFile
                        ? `${(selectedFile.size / 1024).toFixed(1)} KB selecionados`
                        : 'Suporta fichas de consultoria, Smart Fit, Ironberg, academias ou impressos'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!selectedFile || isProcessing}
                    onClick={handleProcessFileOrText}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Interpretando diagramação do PDF com IA...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Interpretar PDF e Gerar Ficha</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Text Mode */}
              {mode === 'text' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
                      Cole aqui o texto da sua planilha ou mensagem do personal:
                    </label>
                    <textarea
                      rows={7}
                      value={rawText}
                      onChange={e => setRawText(e.target.value)}
                      placeholder="Exemplo:&#10;Treino A - Peito e Tríceps&#10;1. Supino reto 4x 8-10&#10;2. Supino inclinado halteres 3x 12&#10;3. Tríceps corda 4x 12&#10;&#10;Treino B - Costas e Bíceps&#10;1. Puxada alta 4x 10..."
                      className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-xl p-3 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-hidden focus:border-stone-400 font-mono text-[11px]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!rawText.trim() || isProcessing}
                    onClick={handleProcessFileOrText}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Processando texto...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Processar e Estruturar Treino</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                  {mode === 'text' && rawText.trim() && (
                    <button
                      type="button"
                      onClick={handleFallbackTextParse}
                      className="text-[11px] font-bold underline text-red-800 dark:text-red-200 hover:opacity-80 cursor-pointer"
                    >
                      Extrair texto localmente sem IA
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Review & Edit Screen */
            <div className="space-y-4">
              {/* Program Title & Description */}
              <div className="space-y-2 bg-stone-50 dark:bg-stone-800/60 p-3 rounded-xl border border-stone-200/80 dark:border-stone-700">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Nome da Ficha
                  </label>
                  <input
                    type="text"
                    value={draftProgram.title}
                    onChange={e => setDraftProgram({ ...draftProgram, title: e.target.value })}
                    className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Day Tabs */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Divisões de Treino ({draftProgram.days.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddDay}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Adicionar Dia</span>
                  </button>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {draftProgram.days.map((day, idx) => (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => setActiveDraftDayIndex(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                        activeDraftDayIndex === idx
                          ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900'
                      }`}
                    >
                      <span>{day.label}</span>
                      {draftProgram.days.length > 1 && (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveDay(idx);
                          }}
                          className="hover:text-red-400 p-0.5"
                          title="Remover dia"
                        >
                          <X className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Day Exercises List */}
              {draftProgram.days[activeDraftDayIndex] && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                        Rótulo do Dia
                      </label>
                      <input
                        type="text"
                        value={draftProgram.days[activeDraftDayIndex].label}
                        onChange={e => {
                          const nextDays = [...draftProgram.days];
                          nextDays[activeDraftDayIndex].label = e.target.value;
                          setDraftProgram({ ...draftProgram, days: nextDays });
                        }}
                        className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                        Subtítulo / Músculos
                      </label>
                      <input
                        type="text"
                        value={draftProgram.days[activeDraftDayIndex].subtitle}
                        onChange={e => {
                          const nextDays = [...draftProgram.days];
                          nextDays[activeDraftDayIndex].subtitle = e.target.value;
                          setDraftProgram({ ...draftProgram, days: nextDays });
                        }}
                        className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs"
                      />
                    </div>
                  </div>

                  {/* Exercises */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-stone-500">
                        Exercícios ({draftProgram.days[activeDraftDayIndex].exercises.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddExercise(activeDraftDayIndex)}
                        className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Adicionar Exercício</span>
                      </button>
                    </div>

                    {draftProgram.days[activeDraftDayIndex].exercises.map((ex, exIdx) => (
                      <div
                        key={ex.id}
                        className="p-2.5 bg-stone-50 dark:bg-stone-800/80 rounded-xl border border-stone-200/80 dark:border-stone-700/80 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={ex.name}
                            placeholder="Nome do exercício"
                            onChange={e => handleUpdateExercise(activeDraftDayIndex, exIdx, 'name', e.target.value)}
                            className="flex-1 font-semibold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md px-2 py-1 text-xs text-stone-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveExercise(activeDraftDayIndex, exIdx)}
                            className="text-stone-400 hover:text-red-500 p-1 cursor-pointer"
                            title="Excluir exercício"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-stone-400 block mb-0.5">Séries e Reps</span>
                            <input
                              type="text"
                              value={ex.targetSetsReps}
                              placeholder="Ex: 4x 8-10 reps"
                              onChange={e => handleUpdateExercise(activeDraftDayIndex, exIdx, 'targetSetsReps', e.target.value)}
                              className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md px-2 py-1 text-xs font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-stone-400 block mb-0.5">Pausa (segundos)</span>
                            <input
                              type="number"
                              value={ex.restSeconds}
                              placeholder="60"
                              onChange={e => handleUpdateExercise(activeDraftDayIndex, exIdx, 'restSeconds', Number(e.target.value))}
                              className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md px-2 py-1 text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <input
                            type="text"
                            value={ex.notes}
                            placeholder="Dica ou instrução de postura (opcional)"
                            onChange={e => handleUpdateExercise(activeDraftDayIndex, exIdx, 'notes', e.target.value)}
                            className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md px-2 py-1 text-[11px] text-stone-600 dark:text-stone-300"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-stone-50 dark:bg-stone-800/50 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 shrink-0">
          {draftProgram ? (
            <>
              <button
                type="button"
                onClick={() => setDraftProgram(null)}
                className="py-2 px-3 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleSaveAndActivate}
                className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Salvar e Usar Ficha</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 dark:hover:bg-stone-600 text-stone-800 dark:text-stone-200 text-xs font-medium rounded-lg transition cursor-pointer"
            >
              Cancelar
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
