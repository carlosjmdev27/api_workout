import { LIMITS } from '@gym/shared';

/** Live state of a new password + its confirmation. */
export function passwordChecks(password: string, confirm: string): { longEnough: boolean; matches: boolean } {
  return { longEnough: password.length >= LIMITS.PASSWORD_MIN, matches: confirm !== '' && confirm === password };
}
