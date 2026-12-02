import { useState, type FormEvent, type JSX } from 'react';
import { KeyRound } from 'lucide-react';
import { oneTimeTokenSchema, resetPasswordSchema } from '@gym/shared';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { PasswordField } from '../../../components/FormField';
import { PasswordRequirements } from '../../../components/PasswordRequirements';
import { passwordChecks } from '../../../utils/password';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { authApi } from '../../../services/auth.api';
import { getErrorMessage } from '../../../utils/errors';
import { validateWith, type FieldErrors } from '../../../utils/validation';
import { useAuth } from '../auth-context';
import { AuthCard } from '../components/AuthCard';

const TITLE = 'Nueva contraseña';
const SUBTITLE = 'Elige una contraseña nueva para tu cuenta.';
const askAgain = <Link to="/forgot-password" className="font-medium text-primary hover:underline">Pedir un enlace nuevo</Link>;

/** Public: target of the emailed link (?token=…). Every session is closed after the change. */
export function ResetPasswordPage(): JSX.Element {
  useDocumentTitle(TITLE);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [values, setValues] = useState({ newPassword: '', confirm: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const { longEnough, matches } = passwordChecks(values.newPassword, values.confirm);

  const edit = (key: 'newPassword' | 'confirm', value: string): void => setValues((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const result = validateWith(resetPasswordSchema, { token, newPassword: values.newPassword });
    const nextErrors: FieldErrors = result.ok ? {} : { ...result.errors };
    if (!matches) nextErrors.confirm = 'Las contraseñas no coinciden';
    if (!result.ok || !matches) return setErrors(nextErrors);
    setErrors({});
    setApiError(null);
    setPending(true);
    try {
      await authApi.resetPassword(result.data);
      logout(); // A session open on this device was closed by the API too.
      navigate('/login?reset=true', { replace: true });
    } catch (error) {
      setApiError(error);
      setPending(false);
    }
  };

  if (!oneTimeTokenSchema.safeParse(token).success) {
    return (
      <AuthCard title={TITLE} subtitle={SUBTITLE} footer={askAgain}>
        <Alert message="El enlace no es válido. Comprueba que lo has copiado entero o pide uno nuevo." />
      </AuthCard>
    );
  }

  return (
    <AuthCard title={TITLE} subtitle={SUBTITLE} footer={askAgain}>
      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        {apiError !== null && <Alert message={getErrorMessage(apiError)} />}
        <PasswordField
          label="Nueva contraseña"
          autoComplete="new-password"
          required
          value={values.newPassword}
          error={errors.newPassword}
          onChange={(e) => edit('newPassword', e.target.value)}
        />
        <PasswordField
          label="Confirmar nueva contraseña"
          toggleLabel="Mostrar la confirmación de la contraseña"
          autoComplete="new-password"
          required
          value={values.confirm}
          error={errors.confirm}
          onChange={(e) => edit('confirm', e.target.value)}
        />
        <PasswordRequirements password={values.newPassword} confirm={values.confirm} />
        <Button type="submit" icon={KeyRound} loading={pending} disabled={!longEnough || !matches} className="w-full">
          Guardar contraseña
        </Button>
      </form>
    </AuthCard>
  );
}
