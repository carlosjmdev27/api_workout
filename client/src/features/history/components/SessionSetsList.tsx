import type { JSX } from 'react';
import { Check, PencilLine } from 'lucide-react';
import type { LoggedSet, SessionExerciseNote } from '@gym/shared';
import { formatWeight } from '../../../utils/format';
import { WEIGHT_UNIT } from '@gym/shared';
import { SetTypeBadge } from '../../exercises/components/SetTypeBadge';

/** Same key for a group of sets and its note: order + name snapshot. */
const noteKey = (order: number, name: string): string => `${order}#${name}`;

/** Logged sets grouped by exercise, in workout order. */
function groupByExercise(sets: LoggedSet[]): { key: string; name: string; sets: LoggedSet[] }[] {
  const groups = new Map<string, { key: string; name: string; sets: LoggedSet[] }>();
  sets.forEach((set) => {
    const key = noteKey(set.exerciseOrder, set.exerciseName);
    const group = groups.get(key) ?? { key, name: set.exerciseName, sets: [] };
    group.sets.push(set);
    groups.set(key, group);
  });
  return [...groups.values()];
}

/** Every set of a session: type, weight × reps and whether it was completed, plus the note of each exercise. */
export function SessionSetsList({ sets, notes = [] }: { sets: LoggedSet[]; notes?: SessionExerciseNote[] }): JSX.Element {
  const unit = WEIGHT_UNIT;
  const noteByKey = new Map(notes.map((note) => [noteKey(note.exerciseOrder, note.exerciseName), note.notes]));
  return (
    <div className="space-y-3">
      {groupByExercise(sets).map((group) => (
        <div key={group.key}>
          <h3 className="text-sm font-medium text-foreground">{group.name}</h3>
          {noteByKey.has(group.key) && (
            <p className="mt-0.5 flex items-start gap-1 break-words text-xs text-muted-foreground">
              <PencilLine className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              <span><span className="sr-only">Nota: </span>{noteByKey.get(group.key)}</span>
            </p>
          )}
          <ul className="mt-1 space-y-1 text-sm">
            {group.sets.map((set) => (
              <li key={set.id} className="flex items-center gap-2 tabular-nums">
                <span className="w-5 text-muted-foreground">{set.setNumber}</span>
                <SetTypeBadge type={set.setType} />
                <span>{set.actualWeight === null ? 'sin peso' : formatWeight(set.actualWeight, unit)} × {set.actualReps ?? '—'}</span>
                {set.completed ? (
                  <Check className="h-4 w-4 text-primary" aria-label="completada" />
                ) : (
                  <span className="text-xs text-muted-foreground/70">no completada</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
