import type { JSX } from 'react';
import { Dumbbell, Mail, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import type { AdminOverview } from '@gym/shared';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { getErrorMessage } from '../../../utils/errors';
import { useAdminOverview } from '../hooks';

interface Metric {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}

function metricsOf(data: AdminOverview): Metric[] {
  const { users, email } = data;
  return [
    { label: 'Usuarios', value: String(users.total), detail: `${users.active} activos · ${users.verified} verificados`, icon: Users },
    { label: 'Administradores', value: String(users.admins), detail: `${users.total - users.active} cuentas desactivadas`, icon: ShieldCheck },
    { label: 'Entrenamiento', value: String(data.sessions), detail: `sesiones completadas · ${data.routines} rutinas`, icon: Dumbbell },
    {
      label: 'Correo',
      value: email.provider === 'brevo' ? 'Brevo' : 'Solo log',
      detail: email.verificationRequired ? 'Verificación de email obligatoria' : 'Verificación de email desactivada',
      icon: Mail,
    },
  ];
}

/** Summary cards with the key figures of the app. */
export function OverviewCards(): JSX.Element {
  const overview = useAdminOverview();
  if (overview.isPending) return <LoadingState label="Cargando métricas…" />;
  if (overview.isError) return <ErrorState message={getErrorMessage(overview.error)} onRetry={() => void overview.refetch()} />;

  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumen">
      {metricsOf(overview.data).map(({ label, value, detail, icon: Icon }) => (
        <li key={label} className="rounded-xl border border-border bg-card p-3 sm:p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </li>
      ))}
    </ul>
  );
}
