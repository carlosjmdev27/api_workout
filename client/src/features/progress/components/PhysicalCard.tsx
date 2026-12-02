import { useState, type FormEvent, type JSX } from 'react';
import { Ruler, Save } from 'lucide-react';
import { LIMITS, physicalProfileSchema, type User } from '@gym/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { TextField } from '../../../components/FormField';
import { getErrorMessage } from '../../../utils/errors';
import { parseDecimal, validateWith, type FieldErrors } from '../../../utils/validation';
import { useCurrentUser } from '../../auth/auth-context';
import { useUpdatePhysical } from '../hooks';

/** As typed; "" = not set. */
const toValue = (user: User): string => (user.heightCm === null ? '' : String(user.heightCm).replace('.', ','));

const HEIGHT_RANGE = `Entre ${LIMITS.HEIGHT_MIN_CM} y ${LIMITS.HEIGHT_MAX_CM} cm`;

/** Mi progreso: height (every weight in the app is in kg). */
export function PhysicalCard(): JSX.Element {
  const user = useCurrentUser();
  const mutation = useUpdatePhysical();
  const [height, setHeight] = useState(() => toValue(user));
  const [errors, setErrors] = useState<FieldErrors>({});
  const unchanged = parseDecimal(height) === user.heightCm;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = validateWith(physicalProfileSchema, { heightCm: parseDecimal(height) });
    if (!result.ok) return setErrors({ heightCm: HEIGHT_RANGE });
    setErrors({});
    mutation.mutate(result.data, { onSuccess: (saved) => setHeight(toValue(saved)) });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ruler className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold">Medidas</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={handleSubmit} className="flex flex-wrap items-start gap-3">
          <div className="w-40">
            <TextField
              label="Altura (cm)"
              inputMode="numeric"
              autoComplete="off"
              placeholder="—"
              maxLength={5}
              suffix="cm"
              hint="Opcional"
              value={height}
              error={errors.heightCm}
              onChange={(e) => {
                setHeight(e.target.value);
                mutation.reset();
              }}
              className="tabular-nums"
            />
          </div>
          <div className="pt-7">
            <Button type="submit" icon={Save} loading={mutation.isPending} disabled={unchanged}>Guardar</Button>
          </div>
          <div className="w-full empty:hidden">
            {mutation.isError && <Alert message={getErrorMessage(mutation.error)} />}
            {mutation.isSuccess && <Alert tone="success" message="Medidas guardadas." />}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
