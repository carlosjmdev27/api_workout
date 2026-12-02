import { useState, type FormEvent, type JSX } from 'react';
import { KeyRound } from 'lucide-react';
import { passwordChangeSchema } from '@gym/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { PasswordField } from '../../../components/FormField';
import { PasswordRequirements } from '../../../components/PasswordRequirements';
import { passwordChecks } from '../../../utils/password';
import { getErrorMessage } from '../../../utils/errors';
import { validateWith, type FieldErrors } from '../../../utils/validation';
import { useChangePassword } from '../hooks';

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' };

/** Card 2: change password (needs the current one). Fields are cleared after success; other devices are logged out. */
export function PasswordCard(): JSX.Element {
  const mutation = useChangePassword();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { longEnough, matches } = passwordChecks(values.newPassword, values.confirm);
  const ready = values.currentPassword !== '' && longEnough && matches;

  const field = (key: keyof typeof EMPTY) => ({
    value: values[key],
    error: errors[key],
    onChange: (event: { target: { value: string } }) => {
      setValues((prev) => ({ ...prev, [key]: event.target.value }));
      mutation.reset();
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = validateWith(passwordChangeSchema, { currentPassword: values.currentPassword, newPassword: values.newPassword });
    const nextErrors: FieldErrors = result.ok ? {} : { ...result.errors };
    if (!matches) nextErrors.confirm = 'Las contraseñas no coinciden';
    if (!result.ok || !matches) return setErrors(nextErrors);
    setErrors({});
    mutation.mutate(result.data, { onSuccess: () => setValues(EMPTY) });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle><h2 className="flex items-center gap-2 text-base font-semibold"><KeyRound className="h-4 w-4" aria-hidden="true" />Seguridad</h2></CardTitle>
        <CardDescription>Cambia tu contraseña. Necesitas la actual. Se cerrará la sesión en tus otros dispositivos.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <PasswordField label="Contraseña actual" autoComplete="current-password" required {...field('currentPassword')} />
          <PasswordField label="Nueva contraseña" autoComplete="new-password" required {...field('newPassword')} />
          <PasswordField label="Confirmar nueva contraseña" toggleLabel="Mostrar la confirmación de la contraseña" autoComplete="new-password" required {...field('confirm')} />
          <PasswordRequirements password={values.newPassword} confirm={values.confirm} />
          {mutation.isError && <Alert message={getErrorMessage(mutation.error)} />}
          {mutation.isSuccess && <Alert tone="success" message="Contraseña actualizada. Se han cerrado las sesiones de tus otros dispositivos." />}
          <Button type="submit" icon={KeyRound} loading={mutation.isPending} disabled={!ready}>Cambiar contraseña</Button>
        </form>
      </CardContent>
    </Card>
  );
}
