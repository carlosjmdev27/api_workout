/** A completed set reduced to what ranks it. null weight = bodyweight (counts as 0). */
export interface BestSet {
  weight: number | null;
  reps: number;
}

/** More weight wins; with the same weight, more reps. Used by the client and the server. */
export function isBetterSet(candidate: BestSet, other: BestSet): boolean {
  const [a, b] = [candidate.weight ?? 0, other.weight ?? 0];
  return a > b || (a === b && candidate.reps > other.reps);
}
