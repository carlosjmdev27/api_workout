import { useState, type JSX } from 'react';
import { Users } from 'lucide-react';
import type { AdminUser, UserStatusUpdate } from '@gym/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { getErrorMessage } from '../../../utils/errors';
import { useCurrentUser } from '../../auth/auth-context';
import { useAdminUsers, useUpdateUserStatus } from '../hooks';
import { UserRow } from './UserRow';

interface PendingAction {
  user: AdminUser;
  input: UserStatusUpdate;
  title: string;
  message: string;
  confirmLabel: string;
}

function disableAction(user: AdminUser): PendingAction {
  return user.isActive
    ? {
        user,
        input: { isActive: false },
        title: 'Desactivar cuenta',
        message: `@${user.username} no podrá entrar y se cerrarán sus sesiones abiertas. Sus datos se conservan.`,
        confirmLabel: 'Desactivar',
      }
    : { user, input: { isActive: true }, title: 'Activar cuenta', message: `@${user.username} podrá volver a iniciar sesión.`, confirmLabel: 'Activar' };
}

const revokeAction = (user: AdminUser): PendingAction => ({
  user,
  input: { revokeSessions: true },
  title: 'Cerrar sesiones',
  message: `Se cerrará la sesión de @${user.username} en todos sus dispositivos. Podrá volver a entrar con su contraseña.`,
  confirmLabel: 'Cerrar sesiones',
});

/** Accounts table: enable / disable and close every session, each after a confirmation. */
export function UsersCard(): JSX.Element {
  const me = useCurrentUser();
  const users = useAdminUsers();
  const mutation = useUpdateUserStatus();
  const [pending, setPending] = useState<PendingAction | null>(null);

  const ask = (action: PendingAction): void => {
    mutation.reset();
    setPending(action);
  };

  const confirm = (): void => {
    if (!pending) return;
    mutation.mutate({ userId: pending.user.id, input: pending.input }, { onSuccess: () => setPending(null) });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle><h2 className="flex items-center gap-2 text-base font-semibold"><Users className="h-4 w-4" aria-hidden="true" />Usuarios</h2></CardTitle>
        <CardDescription>Activa o desactiva cuentas y cierra sus sesiones abiertas.</CardDescription>
      </CardHeader>
      <CardContent>
        {users.isPending && <LoadingState label="Cargando usuarios…" />}
        {users.isError && <ErrorState message={getErrorMessage(users.error)} onRetry={() => void users.refetch()} />}
        {users.isSuccess && (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="pb-2 pr-3 font-medium">Cuenta</th>
                  <th scope="col" className="pb-2 pr-3 font-medium">Estado</th>
                  <th scope="col" className="pb-2 pr-3 text-right font-medium">Sesiones</th>
                  <th scope="col" className="hidden pb-2 pr-3 font-medium sm:table-cell">Alta</th>
                  <th scope="col" className="pb-2 text-right font-medium"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {users.data.map((user) => (
                  <UserRow
                    key={user.id}
                    user={user}
                    isSelf={user.id === me.id}
                    busy={mutation.isPending}
                    onToggleActive={() => ask(disableAction(user))}
                    onRevoke={() => ask(revokeAction(user))}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
      <ConfirmDialog
        open={pending !== null}
        title={pending?.title ?? ''}
        message={pending?.message ?? ''}
        confirmLabel={pending?.confirmLabel ?? ''}
        loading={mutation.isPending}
        error={mutation.isError ? getErrorMessage(mutation.error) : null}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </Card>
  );
}
