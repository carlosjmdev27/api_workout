import type { JSX } from 'react';
import { Trophy } from 'lucide-react';
import { WEIGHT_UNIT, type ExerciseSessionEntry } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Modal } from '../../../components/Modal';
import { LoadingState } from '../../../components/StatusViews';
import { getErrorMessage } from '../../../utils/errors';
import { formatShortDate, formatWeight } from '../../../utils/format';
import { useExerciseProgress } from '../../progress/exercise-hooks';

/** Sessions listed in the quick view (newest first). */
const RECENT_SESSIONS = 5;

const setText = (weight: number | null, reps: number): string =>
  `${weight === null ? 'sin peso' : formatWeight(weight, WEIGHT_UNIT)} × ${reps}`;

function SessionLine({ entry }: { entry: ExerciseSessionEntry }): JSX.Element {
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-sm font-medium tabular-nums text-foreground">{formatShortDate(entry.date)}</p>
        <p className="truncate text-xs text-muted-foreground">{entry.routineName} · {entry.dayName}</p>
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p className="text-sm font-semibold text-foreground">{setText(entry.bestWeight, entry.bestReps)}</p>
        <p className="text-xs text-muted-foreground">Volumen {formatWeight(entry.volume, WEIGHT_UNIT)}</p>
      </div>
    </li>
  );
}

/** PR + latest sessions of a catalog exercise, from any routine (global progression). */
function HistoryContent({ catalogExerciseId }: { catalogExerciseId: string }): JSX.Element {
  const progress = useExerciseProgress(catalogExerciseId);
  if (progress.isPending) return <LoadingState label="Cargando historial…" />;
  if (progress.isError) return <Alert message={getErrorMessage(progress.error)} />;

  const { personalRecord, sessions } = progress.data;
  if (sessions.length === 0) return <p className="text-sm text-muted-foreground">Todavía no has registrado este ejercicio en ninguna rutina.</p>;
  const recent = sessions.slice(-RECENT_SESSIONS).reverse();

  return (
    <div className="space-y-4">
      {personalRecord && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 ring-1 ring-inset ring-amber-500/30 dark:text-amber-200">
          <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Récord personal: <strong className="tabular-nums">{setText(personalRecord.weight, personalRecord.reps)}</strong>
            <span className="tabular-nums"> · {formatShortDate(personalRecord.date)}</span>
          </span>
        </p>
      )}
      <section aria-label="Últimas sesiones">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Últimas sesiones ({recent.length} de {sessions.length}) · mejor serie y volumen
        </h3>
        <ul className="divide-y divide-border/60">
          {recent.map((entry) => <SessionLine key={entry.sessionId} entry={entry} />)}
        </ul>
      </section>
    </div>
  );
}

interface ExerciseHistoryDialogProps {
  open: boolean;
  catalogExerciseId: string;
  exerciseName: string;
  onClose: () => void;
}

/** Light modal over the active workout: the timer and the logged sets are never touched. */
export function ExerciseHistoryDialog({ open, catalogExerciseId, exerciseName, onClose }: ExerciseHistoryDialogProps): JSX.Element {
  return (
    <Modal open={open} title={`Historial · ${exerciseName}`} onClose={onClose}>
      <HistoryContent catalogExerciseId={catalogExerciseId} />
    </Modal>
  );
}
