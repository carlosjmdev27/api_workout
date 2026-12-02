import { useState, type FormEvent, type JSX } from 'react';
import { Save } from 'lucide-react';
import { EQUIPMENT, LIMITS, MUSCLE_GROUPS, catalogExerciseInputSchema, type CatalogExercise } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { SelectField, TextField } from '../../../components/FormField';
import { getErrorMessage } from '../../../utils/errors';
import { validateWith, type FieldErrors } from '../../../utils/validation';
import { useUpdateCustomExercise } from '../../catalog/hooks';

interface CustomExerciseFormProps {
  exercise: CatalogExercise;
  onDone: () => void;
}

/** Edits name, muscle group and equipment of a custom exercise (routines linked to it get the new name). */
export function CustomExerciseForm({ exercise, onDone }: CustomExerciseFormProps): JSX.Element {
  const mutation = useUpdateCustomExercise();
  const [values, setValues] = useState({ name: exercise.name, muscleGroup: exercise.muscleGroup as string, equipment: exercise.equipment ?? '' });
  const [errors, setErrors] = useState<FieldErrors>({});

  const edit = (field: keyof typeof values, value: string): void => {
    setValues((current) => ({ ...current, [field]: value }));
    mutation.reset();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = validateWith(catalogExerciseInputSchema, { ...values, equipment: values.equipment || null });
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    mutation.mutate({ id: exercise.id, input: result.data }, { onSuccess: onDone });
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3" aria-label={`Editar ${exercise.name}`}>
      <TextField label="Nombre" required maxLength={LIMITS.NAME_MAX} value={values.name} error={errors.name} onChange={(e) => edit('name', e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Grupo muscular" required value={values.muscleGroup} error={errors.muscleGroup} onChange={(e) => edit('muscleGroup', e.target.value)}>
          {MUSCLE_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
        </SelectField>
        <SelectField label="Equipamiento" value={values.equipment} onChange={(e) => edit('equipment', e.target.value)}>
          <option value="">—</option>
          {EQUIPMENT.map((item) => <option key={item} value={item}>{item}</option>)}
        </SelectField>
      </div>
      {mutation.isError && <Alert message={getErrorMessage(mutation.error)} />}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>Cancelar</Button>
        <Button type="submit" size="sm" icon={Save} loading={mutation.isPending}>Guardar</Button>
      </div>
    </form>
  );
}
