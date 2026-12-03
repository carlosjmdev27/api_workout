import { LIMITS, type ExerciseLastMark, type SetType } from '@gym/shared';
import { parseDecimal } from '../../utils/validation';
import type { RowEntry } from './active-workout';
import { toInputText, type RowView, type WorkoutGroup, type WorkoutRow } from './workout-model';

interface Suggestion {
  weight: string;
  reps: string;
}

/** Old sessions may hold 0 kg (allowed before Fase 23): proposed as "no weight", never as an invalid 0. */
const weightText = (weight: number | null): string => toInputText(weight !== null && weight > 0 ? weight : null);

/**
 * What an untouched row proposes, in this order:
 * 1. the same set of the last session of this day ("Anterior"),
 * 2. the last set of the same type already done today in this exercise,
 * 3. the last mark of the exercise in any routine (not for warm-ups),
 * 4. the target weight of the template, with no reps.
 */
function suggestionFor(row: WorkoutRow, doneToday: ReadonlyMap<SetType, RowEntry>, lastMark: ExerciseLastMark | undefined): Suggestion {
  if (row.previous) {
    const reps = row.previous.actualReps;
    return { weight: weightText(row.previous.actualWeight ?? row.targetWeight), reps: reps === null ? '' : String(reps) };
  }
  const today = doneToday.get(row.setType);
  if (today) return { weight: today.weight, reps: today.reps };
  if (lastMark && row.setType !== 'warmup') return { weight: weightText(lastMark.weight), reps: String(lastMark.reps) };
  return { weight: weightText(row.targetWeight), reps: '' };
}

/** Entry and suggested reps of every row (rows are resolved in order: a set feeds the next ones). */
export function resolveRows(
  groups: WorkoutGroup[],
  entries: Record<string, RowEntry>,
  lastMarks: ReadonlyMap<string, ExerciseLastMark>,
): Map<string, RowView> {
  const views = new Map<string, RowView>();
  for (const group of groups) {
    const doneToday = new Map<SetType, RowEntry>();
    for (const row of group.rows) {
      const suggestion = suggestionFor(row, doneToday, lastMarks.get(group.exercise.id));
      const entry = entries[row.key] ?? { weight: suggestion.weight, reps: '', completed: false };
      views.set(row.key, { entry, suggestedReps: suggestion.reps });
      if (entry.completed) doneToday.set(row.setType, entry);
    }
  }
  return views;
}

/** Weight ± LIMITS.WEIGHT_STEP as typed text; null when the result would be ≤ 0, too high or the input is not a number. */
export function stepWeight(raw: string, direction: 1 | -1): string | null {
  const current = raw.trim() === '' ? 0 : parseDecimal(raw);
  if (current === null || !Number.isFinite(current)) return null;
  const next = Math.round((current + direction * LIMITS.WEIGHT_STEP) * 100) / 100;
  return next <= 0 || next > LIMITS.WEIGHT_MAX ? null : toInputText(next);
}
