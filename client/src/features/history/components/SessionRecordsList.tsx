import type { JSX } from 'react';
import { Trophy } from 'lucide-react';
import { WEIGHT_UNIT, type SessionRecord } from '@gym/shared';
import { formatWeight } from '../../../utils/format';

const setText = (weight: number | null, reps: number): string =>
  `${weight === null ? 'sin peso' : formatWeight(weight, WEIGHT_UNIT)} × ${reps}`;

/** Highlights of the finished workout: every personal record beaten (vs. any earlier session, any routine). */
export function SessionRecordsList({ records }: { records: SessionRecord[] }): JSX.Element {
  return (
    <section aria-labelledby="records-title" className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
      <h2 id="records-title" className="flex items-center gap-2 text-lg font-semibold text-amber-800 dark:text-amber-200">
        <Trophy className="h-5 w-5" aria-hidden="true" />
        {records.length === 1 ? 'Récord personal superado' : `${records.length} récords personales superados`}
      </h2>
      <ul className="space-y-1 text-sm">
        {records.map((record) => (
          <li key={record.catalogExerciseId} className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium text-foreground">{record.exerciseName}</span>
            <span className="tabular-nums">
              <strong className="text-foreground">{setText(record.weight, record.reps)}</strong>
              <span className="text-muted-foreground"> · antes {setText(record.previousWeight, record.previousReps)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
