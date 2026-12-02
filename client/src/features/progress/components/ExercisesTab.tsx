import { useState, type JSX } from 'react';
import { ListChecks } from 'lucide-react';
import { Button } from '../../../components/Button';
import { SelectField } from '../../../components/FormField';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { getErrorMessage } from '../../../utils/errors';
import { pluralize } from '../../../utils/format';
import { useExerciseProgress, useTrainedExercises } from '../exercise-hooks';
import { CustomExercisesDialog } from './CustomExercisesDialog';
import { ExerciseProgressView } from './ExerciseProgressView';

/** Detail of the chosen exercise (its own query). */
function SelectedExercise({ id }: { id: string }): JSX.Element {
  const detail = useExerciseProgress(id);
  if (detail.isPending) return <LoadingState label="Cargando la progresión…" />;
  if (detail.isError) return <ErrorState message={getErrorMessage(detail.error)} onRetry={() => void detail.refetch()} />;
  return <ExerciseProgressView detail={detail.data} />;
}

/** Mi progreso › Ejercicios: global progression of one exercise across every routine. */
export function ExercisesTab(): JSX.Element {
  const trained = useTrainedExercises();
  const [chosen, setChosen] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const items = trained.data ?? [];
  // The choice may disappear (custom exercise deleted): fall back to the first one.
  const selected = items.find((item) => item.id === chosen)?.id ?? items[0]?.id ?? null;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" variant="ghost" icon={ListChecks} onClick={() => setManaging(true)}>Gestionar mis ejercicios</Button>
      </div>
      {trained.isPending && <LoadingState label="Cargando tus ejercicios…" />}
      {trained.isError && <ErrorState message={getErrorMessage(trained.error)} onRetry={() => void trained.refetch()} />}
      {trained.isSuccess && items.length === 0 && (
        <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
          Cuando completes un entrenamiento con ejercicios del catálogo, aquí verás su progresión.
        </p>
      )}
      {selected !== null && (
        <>
          <SelectField label="Ejercicio" value={selected} onChange={(e) => setChosen(e.target.value)}>
            {items.map((item) => (
              <option key={item.id} value={item.id}>{`${item.name} (${pluralize(item.sessionCount, 'sesión', 'sesiones')})`}</option>
            ))}
          </SelectField>
          <SelectedExercise id={selected} />
        </>
      )}
      <CustomExercisesDialog open={managing} onClose={() => setManaging(false)} />
    </div>
  );
}
