import type { JSX } from 'react';
import type { CatalogExercise } from '@gym/shared';
import { CatalogExerciseForm } from '../../catalog/components/CatalogExerciseForm';
import { useUpdateCustomExercise } from '../../catalog/hooks';

interface CustomExerciseFormProps {
  exercise: CatalogExercise;
  onDone: () => void;
}

/** Edits name, muscle group and equipment of a custom exercise (routines linked to it get the new name). */
export function CustomExerciseForm({ exercise, onDone }: CustomExerciseFormProps): JSX.Element {
  const mutation = useUpdateCustomExercise();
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
