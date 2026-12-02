import type { JSX } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';

/**
 * Why the user is on the login page, from the URL:
 * ?verified= (email confirmation link), ?reset=true (new password), ?emailChanged= (identity change).
 * `expired`: the API closed the session (expired, or revoked after a password / email change).
 */
export function LoginNotice({ expired }: { expired: boolean }): JSX.Element | null {
  const [params] = useSearchParams();
  const verified = params.get('verified');
  const emailChanged = params.get('emailChanged');

  if (verified === 'true') return <Alert tone="success" message="¡Correo confirmado! Ya puedes iniciar sesión." />;
  if (verified === 'invalid') {
    return <Alert message="El enlace de confirmación no es válido o ha caducado. Inicia sesión para pedir uno nuevo." />;
  }
  if (params.get('reset') === 'true') return <Alert tone="success" message="Contraseña actualizada. Ya puedes iniciar sesión." />;
  if (emailChanged === 'sent') {
    return (
      <Alert
        tone="success"
        message="Te hemos enviado un enlace a tu nuevo correo. Confírmalo para volver a entrar (revisa también la carpeta de spam)."
      />
    );
  }
  if (emailChanged === 'failed') {
    return <Alert message="Correo cambiado, pero no se pudo enviar el enlace de confirmación. Inicia sesión con tu nuevo correo para pedir otro." />;
  }
  if (expired) return <Alert message="Tu sesión ha caducado o se ha cerrado por seguridad. Vuelve a iniciar sesión." />;
  return null;
}
