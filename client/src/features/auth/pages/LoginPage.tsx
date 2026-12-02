import { useState, type FormEvent, type JSX } from 'react';
import { LogIn } from 'lucide-react';
import { LIMITS, loginInputSchema } from '@gym/shared';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { PasswordField, TextField } from '../../../components/FormField';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { ApiRequestError } from '../../../services/http-client';
import { getErrorMessage } from '../../../utils/errors';
import { validateWith, type FieldErrors } from '../../../utils/validation';
import { useAuth } from '../auth-context';
import { AuthCard } from '../components/AuthCard';
import { LoginNotice } from '../components/LoginNotice';
import { ResendVerificationButton } from '../components/ResendVerificationButton';

const isNotVerified = (error: unknown): boolean => error instanceof ApiRequestError && error.code === 'EMAIL_NOT_VERIFIED';

/** On success the session changes and <PublicOnlyRoute> takes the user where they were going. */
export function LoginPage(): JSX.Element {
  useDocumentTitle('Iniciar sesión');
  const { state, login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const expired = state.status === 'anonymous' && state.expired === true;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const result = validateWith(loginInputSchema, { identifier, password });
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setApiError(null);
    setPending(true);
    try {
      await login(result.data);
    } catch (error) {
      setApiError(error);
      setPending(false);
    }
  };

  return (
    <AuthCard
      title="Iniciar sesión"
      subtitle="Entra para ver tus rutinas y tu progreso."
      footer={<>¿No tienes cuenta? <Link to="/register" className="font-medium text-primary hover:underline">Crear cuenta</Link></>}
    >
      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        {apiError === null && <LoginNotice expired={expired} />}
        {apiError !== null && (
          <Alert
            message={getErrorMessage(apiError)}
            // Same identifier the user just typed: the new link goes to that account's email.
            action={isNotVerified(apiError) ? <ResendVerificationButton identifier={identifier.trim().toLowerCase()} /> : undefined}
          />
        )}
        <TextField
          label="Correo electrónico o nombre de usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={LIMITS.EMAIL_MAX}
          value={identifier}
          error={errors.identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
        <div className="space-y-1.5">
          <PasswordField label="Contraseña" autoComplete="current-password" required value={password} error={errors.password} onChange={(e) => setPassword(e.target.value)} />
          <div className="text-right">
            <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-primary hover:underline">
              ¿Has olvidado tu contraseña?
            </Link>
          </div>
        </div>
        <Button type="submit" icon={LogIn} loading={pending} className="w-full">Entrar</Button>
      </form>
    </AuthCard>
  );
}
