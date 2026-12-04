import type { JSX } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { AdminCatalogExercise } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { IconButton } from '../../../components/IconButton';
import { getErrorMessage } from '../../../utils/errors';
import { CatalogExerciseForm } from '../../catalog/components/CatalogExerciseForm';
import { useDeleteBaseExercise, useUpdateBaseExercise } from '../hooks';

export type RowMode = 'view' | 'edit' | 'delete';

interface BaseExerciseRowProps {
  exercise: AdminCatalogExercise;
  mode: RowMode;
  onMode: (mode: RowMode) => void;
}

function EditForm({ exercise, onDone }: { exercise: AdminCatalogExercise; onDone: () => void }): JSX.Element {
  const mutation = useUpdateBaseExercise();
  return (
    <CatalogExerciseForm
      exercise={exercise}
      label={`Editar ${exercise.name}`}
      pending={mutation.isPending}
      error={mutation.error}
      onEdit={mutation.reset}
      onSubmit={(input) => mutation.mutate({ id: exercise.id, input }, { onSuccess: onDone })}
      onCancel={onDone}
    />
  );
}

function DeleteConfirm({ exercise, onDone }: { exercise: AdminCatalogExercise; onDone: () => void }): JSX.Element {
  const mutation = useDeleteBaseExercise();
  return (
    <div role="group" aria-label={`Eliminar ${exercise.name}`} className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
      <p>¿Eliminar <strong>«{exercise.name}»</strong> del catálogo global? Dejará de aparecer en el buscador de todos los usuarios.</p>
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

/** A base exercise: view, inline edit or inline delete confirmation. In-use exercises can only be renamed. */
export function BaseExerciseRow({ exercise, mode, onMode }: BaseExerciseRowProps): JSX.Element {
  const close = (): void => onMode('view');
  if (mode === 'edit') return <EditForm exercise={exercise} onDone={close} />;
  if (mode === 'delete') return <DeleteConfirm exercise={exercise} onDone={close} />;
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{exercise.name}</p>
        <p className="text-xs text-muted-foreground">
          {exercise.muscleGroup}
          {exercise.equipment ? ` · ${exercise.equipment}` : ''}
          {exercise.inUse ? ' · en uso' : ''}
        </p>
      </div>
      <IconButton icon={Pencil} label={`Editar ${exercise.name}`} onClick={() => onMode('edit')} className="p-1.5" />
      <IconButton
        icon={Trash2}
        tone="danger"
        label={exercise.inUse ? `${exercise.name} está en uso: solo se puede editar` : `Eliminar ${exercise.name}`}
        disabled={exercise.inUse}
        onClick={() => onMode('delete')}
        className="p-1.5"
      />
    </div>
  );
}
