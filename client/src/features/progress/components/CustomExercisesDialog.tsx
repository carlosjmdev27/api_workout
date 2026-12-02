import { useState, type JSX } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { CatalogExercise } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { IconButton } from '../../../components/IconButton';
import { Modal } from '../../../components/Modal';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { getErrorMessage } from '../../../utils/errors';
import { useCustomExercises, useDeleteCustomExercise } from '../../catalog/hooks';
import { CustomExerciseForm } from './CustomExerciseForm';

/** Inline confirmation (no dialog on top of the dialog). */
function DeleteConfirm({ exercise, onDone }: { exercise: CatalogExercise; onDone: () => void }): JSX.Element {
  const mutation = useDeleteCustomExercise();
  return (
    <div role="group" aria-label={`Eliminar ${exercise.name}`} className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
      <p>
        ¿Eliminar <strong>«{exercise.name}»</strong> de tu catálogo? Las rutinas que lo usan lo conservan (sin vínculo al
        catálogo) y tu historial no cambia, pero dejará de aparecer en la progresión por ejercicio.
      </p>
      {mutation.isError && <Alert message={getErrorMessage(mutation.error)} />}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onDone}>Cancelar</Button>
        <Button size="sm" variant="danger" icon={Trash2} loading={mutation.isPending} onClick={() => mutation.mutate(exercise.id, { onSuccess: onDone })}>
          Eliminar
        </Button>
      </div>
    </div>
  );
}

type RowMode = { id: string; mode: 'edit' | 'delete' } | null;

function ExerciseRows({ items }: { items: CatalogExercise[] }): JSX.Element {
  const [active, setActive] = useState<RowMode>(null);
  const close = (): void => setActive(null);
  return (
    <ul className="divide-y divide-border/60">
      {items.map((exercise) => (
        <li key={exercise.id} className="py-2">
          {active?.id === exercise.id && active.mode === 'edit' ? (
            <CustomExerciseForm exercise={exercise} onDone={close} />
          ) : active?.id === exercise.id ? (
            <DeleteConfirm exercise={exercise} onDone={close} />
          ) : (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{exercise.name}</p>
                <p className="text-xs text-muted-foreground">{exercise.muscleGroup}{exercise.equipment ? ` · ${exercise.equipment}` : ''}</p>
              </div>
              <IconButton icon={Pencil} label={`Editar ${exercise.name}`} onClick={() => setActive({ id: exercise.id, mode: 'edit' })} className="p-1.5" />
              <IconButton icon={Trash2} tone="danger" label={`Eliminar ${exercise.name}`} onClick={() => setActive({ id: exercise.id, mode: 'delete' })} className="p-1.5" />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** "Gestionar mis ejercicios": the user's custom catalog entries, with edit and delete. */
export function CustomExercisesDialog({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element {
  const custom = useCustomExercises();
  return (
    <Modal open={open} title="Mis ejercicios" onClose={onClose}>
      {custom.isPending && <LoadingState label="Cargando tus ejercicios…" />}
      {custom.isError && <ErrorState message={getErrorMessage(custom.error)} onRetry={() => void custom.refetch()} />}
      {custom.isSuccess && custom.data.length === 0 && (
        <p className="text-sm text-muted-foreground">Aún no has creado ejercicios propios. Se crean desde el buscador al añadir un ejercicio a una tabla.</p>
      )}
      {custom.isSuccess && custom.data.length > 0 && <ExerciseRows items={custom.data} />}
    </Modal>
  );
}
