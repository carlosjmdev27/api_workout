import { useState, type FormEvent, type JSX } from 'react';
import { Save } from 'lucide-react';
import { WEIGHT_UNIT, weightLogUpdateSchema, type WeightLog } from '@gym/shared';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { TextField } from '../../../components/FormField';
import { Modal } from '../../../components/Modal';
import { todayInput } from '../../../utils/dates';
import { getErrorMessage } from '../../../utils/errors';
import { parseDecimal, validateWith, type FieldErrors } from '../../../utils/validation';
import { useUpdateWeightLog } from '../hooks';
import { WEIGHT_RANGE } from './WeightLogForm';

interface EditFormProps {
  log: WeightLog;
  onDone: () => void;
}

/** Remounted for every entry (key = id), so it always starts from that entry's values. */
function EditForm({ log, onDone }: EditFormProps): JSX.Element {
  const mutation = useUpdateWeightLog();
  const [weight, setWeight] = useState(() => String(log.weight).replace('.', ','));
  const [date, setDate] = useState(log.recordedAt);
  const [errors, setErrors] = useState<FieldErrors>({});
  const unchanged = parseDecimal(weight) === log.weight && date === log.recordedAt;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = validateWith(weightLogUpdateSchema, { weight: parseDecimal(weight), recordedAt: date });
    if (!result.ok) {
      const next: FieldErrors = {};
      if (result.errors.weight) next.weight = WEIGHT_RANGE;
      if (result.errors.recordedAt) next.date = 'Elige una fecha que no sea futura';
      return setErrors(next);
    }
    setErrors({});
    mutation.mutate({ logId: log.id, input: result.data }, { onSuccess: onDone });
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={`Peso (${WEIGHT_UNIT})`}
          inputMode="decimal"
          autoComplete="off"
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
          max={todayInput()}
          value={date}
          error={errors.date}
          onChange={(e) => {
            setDate(e.target.value);
            mutation.reset();
          }}
        />
      </div>
      {mutation.isError && <Alert message={getErrorMessage(mutation.error)} />}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>Cancelar</Button>
        <Button type="submit" icon={Save} loading={mutation.isPending} disabled={unchanged}>Guardar</Button>
      </div>
    </form>
  );
}

/** Compact modal to change the weight and/or the day of a weigh-in. */
export function WeightLogEditDialog({ log, onClose }: { log: WeightLog | null; onClose: () => void }): JSX.Element {
  return (
    <Modal open={log !== null} title="Editar registro de peso" onClose={onClose}>
      {log && <EditForm key={log.id} log={log} onDone={onClose} />}
    </Modal>
  );
}
