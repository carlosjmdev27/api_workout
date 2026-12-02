import type { JSX } from 'react';
import { Check, Circle } from 'lucide-react';
import { LIMITS } from '@gym/shared';

/** Live state of a new password + its confirmation. */
export function passwordChecks(password: string, confirm: string): { longEnough: boolean; matches: boolean } {
  return { longEnough: password.length >= LIMITS.PASSWORD_MIN, matches: confirm !== '' && confirm === password };
}

function Requirement({ met, children }: { met: boolean; children: string }): JSX.Element {
  const Icon = met ? Check : Circle;
  return (
    <li className={`flex items-center gap-1.5 ${met ? 'text-primary' : 'text-muted-foreground'}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
      <span className="sr-only">{met ? ': cumplido' : ': pendiente'}</span>
    </li>
  );
}

/** Live checklist under a new password (also read out by screen readers). */
export function PasswordRequirements({ password, confirm }: { password: string; confirm: string }): JSX.Element {
  const { longEnough, matches } = passwordChecks(password, confirm);
  return (
    <ul className="space-y-1 text-xs" aria-label="Requisitos de la nueva contraseña">
      <Requirement met={longEnough}>{`Al menos ${LIMITS.PASSWORD_MIN} caracteres`}</Requirement>
      <Requirement met={matches}>Las dos contraseñas coinciden</Requirement>
    </ul>
  );
}
