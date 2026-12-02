import { useState, type FormEvent, type JSX } from 'react';
import { Mail } from 'lucide-react';
import { LIMITS, forgotPasswordSchema } from '@gym/shared';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { TextField } from '../../../components/FormField';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { authApi } from '../../../services/auth.api';
import { getErrorMessage } from '../../../utils/errors';
import { validateWith, type FieldErrors } from '../../../utils/validation';
import { AuthCard } from '../components/AuthCard';

const backToLogin = <Link to="/login" className="font-medium text-primary hover:underline">Volver a iniciar sesión</Link>;

/** Public: asks for a reset link. The answer is the same whether or not the email is registered. */
export function ForgotPasswordPage(): JSX.Element {
  useDocumentTitle('Recuperar contraseña');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const result = validateWith(forgotPasswordSchema, { email });
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setApiError(null);
    setPending(true);
    try {
      await authApi.forgotPassword(result.data);
      setSent(true);
    } catch (error) {
      setApiError(error);
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthCard title="Recuperar contraseña" subtitle="Te enviaremos un enlace para elegir una contraseña nueva." footer={backToLogin}>
      {sent ? (
        <Alert
          tone="success"
          message={`Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Caduca en ${LIMITS.PASSWORD_RESET_TTL_MINUTES} minutos; revisa también la carpeta de spam.`}
        />
      ) : (
        <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          {apiError !== null && <Alert message={getErrorMessage(apiError)} />}
          <TextField
            label="Correo electrónico"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            maxLength={LIMITS.EMAIL_MAX}
            value={email}
            error={errors.email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" icon={Mail} loading={pending} className="w-full">Enviar enlace</Button>
        </form>
      )}
    </AuthCard>
  );
}
