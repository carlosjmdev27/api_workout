import { useState, type FormEvent, type JSX } from 'react';
import { Save } from 'lucide-react';
import { EQUIPMENT, LIMITS, MUSCLE_GROUPS, catalogExerciseInputSchema, type CatalogExercise, type CatalogExerciseInput } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { SelectField, TextField } from '../../../components/FormField';
import { getErrorMessage } from '../../../utils/errors';
import { validateWith, type FieldErrors } from '../../../utils/validation';

interface CatalogExerciseFormProps {
  /** Exercise being edited; omitted = new exercise. */
  exercise?: CatalogExercise;
  /** Accessible name of the form. */
  label: string;
  submitLabel?: string;
  pending: boolean;
  error: unknown;
  /** Clears the last API error when a field changes. */
  onEdit: () => void;
  onSubmit: (input: CatalogExerciseInput) => void;
  onCancel: () => void;
}

/** Name, muscle group and equipment of a catalog exercise (custom or base), validated with the shared schema. */
export function CatalogExerciseForm({ exercise, label, submitLabel = 'Guardar', pending, error, onEdit, onSubmit, onCancel }: CatalogExerciseFormProps): JSX.Element {
  const [values, setValues] = useState({ name: exercise?.name ?? '', muscleGroup: exercise?.muscleGroup ?? '', equipment: exercise?.equipment ?? '' });
  const [errors, setErrors] = useState<FieldErrors>({});

  const edit = (field: keyof typeof values, value: string): void => {
    setValues((current) => ({ ...current, [field]: value }));
    onEdit();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = validateWith(catalogExerciseInputSchema, { ...values, equipment: values.equipment || null });
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    onSubmit(result.data);
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3" aria-label={label}>
      <TextField label="Nombre" required maxLength={LIMITS.NAME_MAX} value={values.name} error={errors.name} onChange={(e) => edit('name', e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Grupo muscular" required value={values.muscleGroup} error={errors.muscleGroup} onChange={(e) => edit('muscleGroup', e.target.value)}>
          {!exercise && <option value="">Elige…</option>}
          {MUSCLE_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
        </SelectField>
        <SelectField label="Equipamiento" value={values.equipment} onChange={(e) => edit('equipment', e.target.value)}>
          <option value="">—</option>
          {EQUIPMENT.map((item) => <option key={item} value={item}>{item}</option>)}
        </SelectField>
      </div>
      {error !== null && error !== undefined && <Alert message={getErrorMessage(error)} />}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" size="sm" icon={Save} loading={pending}>{submitLabel}</Button>
      </div>
    </form>
  );
}
