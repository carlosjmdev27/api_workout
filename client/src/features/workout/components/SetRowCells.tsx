import type { JSX, RefObject } from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatNumber } from '../../../utils/format';
import { SET_TYPE_LABELS } from '../../exercises/set-type-styles';
import type { WorkoutRow } from '../workout-model';

/** "100 × 7": what was done last time for this set (details in the tooltip). */
export function PreviousCell({ row }: { row: WorkoutRow }): JSX.Element {
  const previous = row.previous;
  if (!previous) return <span className="text-muted-foreground/70">—</span>;
  const weight = previous.actualWeight === null ? '—' : formatNumber(previous.actualWeight);
  const notes = [
    previous.setType !== row.setType ? SET_TYPE_LABELS[previous.setType] : '',
    previous.completed ? '' : 'no completada',
  ].filter(Boolean).join(', ');
  return (
    <span title={notes || undefined} className={previous.completed ? 'text-muted-foreground' : 'italic text-muted-foreground/70'}>
      {weight} × {previous.actualReps ?? '—'}
      {notes && <span className="sr-only"> ({notes})</span>}
    </span>
  );
}

interface InputProps {
  label: string;
  value: string;
  placeholder: string;
  error?: string | undefined;
  /** Tooltip with the target ("Objetivo: 6–8"). */
  hint: string;
  decimal?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
}

/** 32px-high input; its visible label is the column header, so it carries an aria-label. */
export function CellInput({ label, value, placeholder, error, hint, decimal, inputRef, onChange }: InputProps): JSX.Element {
  return (
    <input
      ref={inputRef}
      aria-label={label}
      value={value}
      placeholder={placeholder}
      inputMode={decimal ? 'decimal' : 'numeric'}
      aria-invalid={error ? true : undefined}
      title={error ?? hint}
      onChange={(event) => onChange(event.target.value)}
      className={`h-8 w-full min-w-0 rounded-md border bg-card px-0.5 text-center text-base tabular-nums placeholder:text-muted-foreground/60 focus:outline-2 ${
        error ? 'border-destructive focus:outline-destructive' : 'border-input focus:outline-ring'
      }`}
    />
  );
}

interface StepButtonProps {
  direction: 1 | -1;
  /** e.g. "Restar 2,5 kg al peso de la serie 2 de Press banca". */
  label: string;
  disabled: boolean;
  onStep: (direction: 1 | -1) => void;
}

/** Compact -2.5 / +2.5 kg button next to the weight input (24 px wide, full row height). */
export function StepButton({ direction, label, disabled, onStep }: StepButtonProps): JSX.Element {
  const Icon = direction === 1 ? Plus : Minus;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onStep(direction)}
      className="flex h-8 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}
