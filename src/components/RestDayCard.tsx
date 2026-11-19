import React, { memo } from 'react';
import { Moon, HeartPulse, Utensils, ShieldCheck } from 'lucide-react';

interface RestDayCardProps {
  dayLabel: string;
  baseGuidelines?: string[];
}

export const RestDayCard: React.FC<RestDayCardProps> = memo(({
  dayLabel,
  baseGuidelines,
}) => {
  const defaultBase = baseGuidelines && baseGuidelines.length > 0
    ? baseGuidelines
    : [
        'Superávit de +200–300 kcal',
        'Proteína 1,6–2,2 g/kg (85–115 g/dia)',
        'Sono 7–8 h',
        'Ganho de peso ~0,25–0,5% por semana',
      ];

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-white dark:bg-stone-900/90 border border-stone-200/90 dark:border-stone-800 p-4 shadow-xs">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 flex items-center justify-center shrink-0">
            <Moon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
              {dayLabel} • Dia Off (Recuperação)
            </h3>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              O descanso faz parte do plano e mantém sua sequência protegida.
            </p>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2 text-[11px] text-stone-600 dark:text-stone-400">
          <div className="flex items-start gap-2">
            <HeartPulse className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Aproveite para caminhar leve ou alongar, sem forçar o ombro (dor máx 3/10 e sem piora em 24h).
            </span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Dias Off não quebram o seu streak semanal — mantenha o sono e a ingestão de proteína em dia.
            </span>
          </div>
        </div>
      </div>

      {/* Nutrition & Sleep Base */}
      <div className="rounded-2xl bg-stone-100/80 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 p-3.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
          <Utensils className="w-3 h-3 text-stone-500" />
          <span>Base Diária do Plano</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {defaultBase.map((item, idx) => (
            <div
              key={idx}
              className="text-[10px] font-medium text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-900 border border-stone-200/70 dark:border-stone-800 rounded-lg px-2.5 py-1.5"
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

RestDayCard.displayName = 'RestDayCard';
