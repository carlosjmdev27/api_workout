import type { JSX } from 'react';
import { LogOut, Power, PowerOff } from 'lucide-react';
import type { AdminUser } from '@gym/shared';
import { Badge } from '@/components/ui/badge';
import { IconButton } from '../../../components/IconButton';

interface UserRowProps {
  user: AdminUser;
  /** The admin's own row: no actions (they would lock themselves out). */
  isSelf: boolean;
  busy: boolean;
  onToggleActive: () => void;
  onRevoke: () => void;
}

const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' });

/** One account in the users table, with enable / disable and close-sessions actions. */
export function UserRow({ user, isSelf, busy, onToggleActive, onRevoke }: UserRowProps): JSX.Element {
  return (
    <tr className={user.isActive ? undefined : 'text-muted-foreground'}>
      <td className="py-2 pr-3">
        <p className="font-medium">
          {user.name} <span className="text-muted-foreground">@{user.username}</span>
        </p>
        <p className="max-w-[14rem] truncate text-xs text-muted-foreground sm:max-w-none">{user.email}</p>
      </td>
      <td className="py-2 pr-3">
        <div className="flex flex-wrap gap-1">
          {user.role === 'admin' && <Badge>Admin</Badge>}
          <Badge variant={user.isActive ? 'secondary' : 'destructive'}>{user.isActive ? 'Activa' : 'Desactivada'}</Badge>
          {!user.emailVerified && <Badge variant="outline">Sin verificar</Badge>}
        </div>
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">{user.sessionCount}</td>
      <td className="hidden py-2 pr-3 whitespace-nowrap sm:table-cell">{dateFormat.format(new Date(user.createdAt))}</td>
      <td className="py-2 text-right whitespace-nowrap">
        {isSelf ? (
          <span className="text-xs text-muted-foreground">Tú</span>
        ) : (
          <>
            <IconButton icon={LogOut} label={`Cerrar las sesiones de @${user.username}`} disabled={busy} onClick={onRevoke} className="p-1.5" />
            <IconButton
              icon={user.isActive ? PowerOff : Power}
              tone={user.isActive ? 'danger' : 'neutral'}
              label={user.isActive ? `Desactivar la cuenta de @${user.username}` : `Activar la cuenta de @${user.username}`}
              disabled={busy}
              onClick={onToggleActive}
              className="p-1.5"
            />
          </>
        )}
      </td>
    </tr>
  );
}
