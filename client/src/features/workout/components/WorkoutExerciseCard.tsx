import { useId, useState, type JSX } from 'react';
import { ChartLine, PencilLine } from 'lucide-react';
import { WEIGHT_UNIT, type ExerciseLastMark } from '@gym/shared';
import { NotePanel, NoteToggleButton } from '../../../components/NoteToggle';
import { MuscleBadge } from '../../catalog/components/MuscleBadge';
import type { WorkoutGroup } from '../workout-model';
import type { WorkoutSessionState } from '../useWorkoutSession';
import { ExerciseHistoryDialog } from './ExerciseHistoryDialog';
import { ExtraSetsFooter, LastMarkLine, SessionNoteInput } from './ExerciseCardParts';
import { WorkoutSetRow } from './WorkoutSetRow';

interface WorkoutExerciseCardProps {
  group: WorkoutGroup;
  session: WorkoutSessionState;
  lastMark?: ExerciseLastMark | undefined;
}

const HEAD = 'py-1 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground';
const ICON_BUTTON = 'rounded-lg p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring';

export function WorkoutExerciseCard({ group, session, lastMark }: WorkoutExerciseCardProps): JSX.Element {
  const { exercise, rows, canAddExtra } = group;
  const [notesOpen, setNotesOpen] = useState(false);
  const [todayNoteOpen, setTodayNoteOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const notesId = useId();
  const todayNoteId = useId();
  const todayNote = session.exerciseNoteOf(exercise.id);
  const showTodayNote = todayNoteOpen || todayNote !== '';
  const done = rows.filter((row) => session.entryOf(row.key).completed).length;
  const lastRow = rows.at(-1);
  // Only the last extra set can be removed (keeps numbering contiguous).
  const removable = lastRow?.isExtra === true && !session.entryOf(lastRow.key).completed ? lastRow : null;

  return (
    <li className="rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <h2 className="min-w-0 break-words font-semibold text-foreground">
            <span className="mr-1.5 text-primary">{exercise.order}.</span>
            {exercise.name}
          </h2>
          <MuscleBadge catalogExerciseId={exercise.catalogExerciseId} />
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {exercise.catalogExerciseId && (
            <button type="button" aria-label={`Historial de ${exercise.name}`} title="Historial y récord" onClick={() => setHistoryOpen(true)} className={`${ICON_BUTTON} text-muted-foreground/70 hover:bg-muted hover:text-foreground/90`}>
              <ChartLine className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {exercise.notes && (
            <NoteToggleButton open={notesOpen} controls={notesId} label={`Notas de ${exercise.name}`} onToggle={() => setNotesOpen((prev) => !prev)} />
          )}
          <button
            type="button"
            aria-expanded={showTodayNote}
            aria-controls={todayNoteId}
            aria-label={`Nota de hoy para ${exercise.name}`}
            title="Nota de hoy"
            onClick={() => setTodayNoteOpen((prev) => !prev)}
            className={`${ICON_BUTTON} ${todayNote ? 'bg-primary/10 text-primary' : 'text-muted-foreground/70 hover:bg-muted hover:text-foreground/90'}`}
          >
            <PencilLine className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            <span className="sr-only">Series hechas: </span>{done}/{rows.length}
          </span>
        </div>
      </div>
      {lastMark && <LastMarkLine mark={lastMark} />}
      {exercise.notes && <NotePanel id={notesId} open={notesOpen} text={exercise.notes} />}
      {showTodayNote && <SessionNoteInput id={todayNoteId} exerciseName={exercise.name} value={todayNote} onChange={(note) => session.setExerciseNote(exercise.id, note)} />}

      <table className="mt-1 w-full table-fixed text-sm">
        <caption className="sr-only">Series de {exercise.name}</caption>
        <colgroup>
          <col className="w-12" /><col /><col className="w-[6.5rem]" /><col className="w-12" /><col className="w-10" />
        </colgroup>
        <thead>
          <tr className="border-b border-border/60">
            <th scope="col" className={`${HEAD} pl-1`}>Serie</th>
            <th scope="col" className={HEAD}>Anterior</th>
            <th scope="col" className={`${HEAD} text-center`}>Peso ({WEIGHT_UNIT})</th>
            <th scope="col" className={HEAD}>Reps</th>
            <th scope="col" className={`${HEAD} text-center`}><span aria-hidden="true">✓</span><span className="sr-only">Hecha</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <WorkoutSetRow
              key={row.key}
              row={row}
              exerciseName={exercise.name}
              view={session.viewOf(row.key)}
              errors={session.rowErrors[row.key]}
              onValue={(field, value) => session.setValue(row.key, field, value)}
              onStep={(direction) => session.adjustWeight(row.key, direction)}
              onToggle={() => session.toggle(row.key)}
            />
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5} className="pt-0.5">
              <ExtraSetsFooter
                exerciseName={exercise.name}
                canAdd={canAddExtra}
                removableSet={removable?.setNumber ?? null}
                onAdd={() => session.addExtra(exercise.id)}
                onRemove={() => session.removeExtra(exercise.id)}
              />
            </td>
          </tr>
        </tfoot>
      </table>

      {exercise.catalogExerciseId && (
        <ExerciseHistoryDialog open={historyOpen} catalogExerciseId={exercise.catalogExerciseId} exerciseName={exercise.name} onClose={() => setHistoryOpen(false)} />
      )}
    </li>
  );
}
