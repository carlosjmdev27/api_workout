import type { JSX } from 'react';
import { History, Minus, Plus } from 'lucide-react';
import { LIMITS, WEIGHT_UNIT, type ExerciseLastMark } from '@gym/shared';
import { formatShortDate, formatWeight } from '../../../utils/format';

const FOOT_BUTTON =
  'inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:text-muted-foreground/70';

/** "Última: 80 kg × 8 · 28 nov · Torso B": best set of the last time, from any routine. */
export function LastMarkLine({ mark }: { mark: ExerciseLastMark }): JSX.Element {
  const set = `${mark.weight === null ? 'sin peso' : formatWeight(mark.weight, WEIGHT_UNIT)} × ${mark.reps}`;
  return (
    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
      <History className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>
        Última: <strong className="font-semibold tabular-nums text-foreground">{set}</strong>
        <span className="tabular-nums"> · {formatShortDate(mark.date)}</span>
        <span> · {mark.dayName}</span>
      </span>
    </p>
  );
}

interface ExtraSetsFooterProps {
  exerciseName: string;
  canAdd: boolean;
  /** Number of the extra set that can be removed (only the last one, if not ticked). */
  removableSet: number | null;
  onAdd: () => void;
  onRemove: () => void;
}

/** "Añadir serie" / "Quitar serie extra" under the sets table. */
export function ExtraSetsFooter({ exerciseName, canAdd, removableSet, onAdd, onRemove }: ExtraSetsFooterProps): JSX.Element {
  return (
    <div className="flex items-center justify-between">
      <button type="button" disabled={!canAdd} onClick={onAdd} aria-label={`Añadir serie extra a ${exerciseName}`} className={`${FOOT_BUTTON} text-primary hover:bg-primary/10`}>
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Añadir serie
      </button>
      {removableSet !== null && (
        <button type="button" onClick={onRemove} aria-label={`Quitar serie extra ${removableSet} de ${exerciseName}`} className={`${FOOT_BUTTON} text-muted-foreground hover:bg-destructive/10 hover:text-destructive`}>
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          Quitar serie extra
        </button>
      )}
    </div>
  );
}

interface SessionNoteInputProps {
  id: string;
  exerciseName: string;
  value: string;
  onChange: (value: string) => void;
}

/** Short note of today for this exercise (saved with the workout, shown in its history). */
export function SessionNoteInput({ id, exerciseName, value, onChange }: SessionNoteInputProps): JSX.Element {
  return (
    <div id={id} className="mt-1.5">
      <input
        type="text"
        aria-label={`Nota de hoy para ${exerciseName}`}
        value={value}
        maxLength={LIMITS.EXERCISE_NOTE_MAX}
        placeholder="Nota de hoy: molestias, ajuste de la máquina…"
        onChange={(event) => onChange(event.target.value)}
        className="h-8 w-full rounded-md border border-input bg-card px-2 text-sm placeholder:text-muted-foreground/70 focus:outline-2 focus:outline-ring"
      />
    </div>
  );
}
