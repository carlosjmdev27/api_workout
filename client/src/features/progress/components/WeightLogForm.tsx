import { useState, type FormEvent, type JSX } from 'react';
import { Pencil, Scale } from 'lucide-react';
import { LIMITS, WEIGHT_UNIT, weightLogInputSchema, type WeightLog } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { TextField } from '../../../components/FormField';
import { getErrorMessage } from '../../../utils/errors';
import { todayInput, calendarDayToIso } from '../../../utils/dates';
import { formatDate, formatWeight } from '../../../utils/format';
import { parseDecimal, validateWith, type FieldErrors } from '../../../utils/validation';
import { useAddWeightLog } from '../hooks';

interface WeightLogFormProps {
  /** Loaded history (undefined while loading): used to spot a day that already has a weigh-in. */
  logs: WeightLog[] | undefined;
  onEdit: (log: WeightLog) => void;
}

export const WEIGHT_RANGE = `Entre ${LIMITS.BODY_WEIGHT_MIN} y ${LIMITS.BODY_WEIGHT_MAX} ${WEIGHT_UNIT}`;

/** Mi progreso: quick weigh-in (today by default, any past day). One per day: a taken day offers to edit it. */
export function WeightLogForm({ logs, onEdit }: WeightLogFormProps): JSX.Element {
  const mutation = useAddWeightLog();
  const [weight, setWeight] = useState('');
  const [date, setDate] = useState(todayInput);
  const [errors, setErrors] = useState<FieldErrors>({});
  const today = todayInput();
  const existing = logs?.find((log) => log.recordedAt === date) ?? null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (existing) return;
    const result = validateWith(weightLogInputSchema, { weight: parseDecimal(weight), recordedAt: date });
    if (!result.ok) {
      const next: FieldErrors = {};
      if (result.errors.weight) next.weight = WEIGHT_RANGE;
      if (result.errors.recordedAt) next.date = 'Elige una fecha que no sea futura';
      return setErrors(next);
    }
    setErrors({});
    mutation.mutate(result.data, { onSuccess: () => setWeight('') });
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={`Peso (${WEIGHT_UNIT})`}
          inputMode="decimal"
          autoComplete="off"
          placeholder="—"
          maxLength={6}
          suffix={WEIGHT_UNIT}
          value={weight}
          error={errors.weight}
          onChange={(e) => {
            setWeight(e.target.value);
            mutation.reset();
          }}
          className="tabular-nums"
        />
        <TextField
          label="Fecha"
          type="date"
          max={today}
          value={date}
          error={errors.date}
          onChange={(e) => {
            setDate(e.target.value);
            mutation.reset();
          }}
        />
      </div>
      {existing && (
        <Alert
          message={`Ya registraste ${formatWeight(existing.weight, WEIGHT_UNIT)} el ${formatDate(calendarDayToIso(existing.recordedAt))}. Solo se guarda un peso por día.`}
          action={<Button size="sm" variant="ghost" icon={Pencil} onClick={() => onEdit(existing)}>Editar ese registro</Button>}
        />
      )}
      {mutation.isError && <Alert message={getErrorMessage(mutation.error)} />}
      {mutation.isSuccess && <Alert tone="success" message="Peso registrado." />}
      <Button type="submit" icon={Scale} loading={mutation.isPending} disabled={existing !== null}>Registrar peso</Button>
    </form>
  );
}
