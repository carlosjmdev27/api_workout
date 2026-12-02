import { LIMITS } from '@gym/shared';

const SUFFIX = ' (Copia)';

/** "<name> (Copia)", cutting the original so the result still fits LIMITS.NAME_MAX. */
export function copyName(name: string): string {
  return `${name.slice(0, LIMITS.NAME_MAX - SUFFIX.length).trimEnd()}${SUFFIX}`;
}
