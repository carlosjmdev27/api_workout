import { useRef, type JSX } from 'react';
import { Check } from 'lucide-react';
import { LIMITS, WEIGHT_UNIT } from '@gym/shared';
import type { FieldErrors } from '../../../utils/validation';
import { formatNumber, formatRepRange } from '../../../utils/format';
import { SetTypeBadge } from '../../exercises/components/SetTypeBadge';
import type { RowView, WorkoutRow } from '../workout-model';
import { stepWeight } from '../workout-suggestions';
import { CellInput, PreviousCell, StepButton } from './SetRowCells';

interface WorkoutSetRowProps {
  row: WorkoutRow;
  exerciseName: string;
  view: RowView;
  errors: FieldErrors | undefined;
  onValue: (field: 'weight' | 'reps', value: string) => void;
  onStep: (direction: 1 | -1) => void;
  onToggle: () => boolean;
}

const STEP = formatNumber(LIMITS.WEIGHT_STEP);

/** One set as a dense table row: Serie (nº + tipo) | Anterior | − Peso + | Reps | ✓ (+ error line). */
export function WorkoutSetRow({ row, exerciseName, view, errors, onValue, onStep, onToggle }: WorkoutSetRowProps): JSX.Element {
  const repsRef = useRef<HTMLInputElement>(null);
  const { entry, suggestedReps } = view;
  const unit = WEIGHT_UNIT;
  const range = formatRepRange(row.targetRepMin, row.targetRepMax);
  const of = `de la serie ${row.setNumber} de ${exerciseName}`;
  const errorText = errors?.actualReps ?? errors?.actualWeight;
  const weightHint = row.targetWeight === null ? 'Sin peso objetivo' : `Objetivo: ${formatNumber(row.targetWeight)} ${unit}`;
  const repsHint = `Objetivo: ${range} reps${suggestedReps ? ` · sugeridas ${suggestedReps} (se usan al marcarla vacía)` : ''}`;

  const handleToggle = (): void => {
    if (!onToggle()) repsRef.current?.focus(); // Reps missing: take the user straight there.
  };

  return (
    <>
      <tr className={`transition-colors ${entry.completed ? 'bg-primary/10' : ''}`}>
        <td className="py-1 pl-1">
          <div className="flex flex-col items-start gap-0.5 leading-none">
            <span className={`font-semibold tabular-nums ${row.isExtra ? 'text-primary' : 'text-foreground/90'}`} title={row.isExtra ? 'Serie extra' : undefined}>
              {row.setNumber}{row.isExtra && <span className="sr-only"> (extra)</span>}
            </span>
            <SetTypeBadge type={row.setType} compact />
          </div>
        </td>
        <td className="truncate py-1 text-xs tabular-nums"><PreviousCell row={row} /></td>
        <td className="py-1 pr-1">
          <div className="flex items-center">
            <StepButton direction={-1} label={`Restar ${STEP} ${unit} al peso ${of}`} disabled={stepWeight(entry.weight, -1) === null} onStep={onStep} />
            <CellInput label={`Peso ${of} (${unit})`} decimal value={entry.weight} placeholder="—" error={errors?.actualWeight} hint={weightHint} onChange={(v) => onValue('weight', v)} />
            <StepButton direction={1} label={`Sumar ${STEP} ${unit} al peso ${of}`} disabled={stepWeight(entry.weight, 1) === null} onStep={onStep} />
          </div>
        </td>
        <td className="py-1 pr-1">
          <CellInput
            label={`Reps ${of} (objetivo ${range}${suggestedReps ? `, sugeridas ${suggestedReps}` : ''})`}
            value={entry.reps}
            placeholder={suggestedReps || range}
            error={errors?.actualReps}
            hint={repsHint}
            inputRef={repsRef}
            onChange={(v) => onValue('reps', v)}
          />
        </td>
        <td className="py-1 pr-1">
          <button
            type="button"
            onClick={handleToggle}
            aria-pressed={entry.completed}
            // Toggle button: fixed, unique label; the state is conveyed by aria-pressed.
            aria-label={`${exerciseName}, serie ${row.setNumber} hecha`}
            className={`flex h-8 w-8 items-center justify-center rounded-md border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              entry.completed ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-muted-foreground/50 hover:border-primary/70 hover:text-primary/80'
            }`}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
          </button>
        </td>
      </tr>
      {errorText && (
        <tr>
          <td colSpan={5} role="alert" className="pb-1 pl-1 text-xs text-destructive">Serie {row.setNumber}: {errorText}</td>
        </tr>
      )}
    </>
  );
}
