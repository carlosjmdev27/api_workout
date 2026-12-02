import type { WeightLog } from '@gym/shared';

/** A weigh-in to save (kg, calendar day "YYYY-MM-DD"). */
export interface NewWeightLog {
  weight: number;
  recordedAt: string;
}

export interface WeightLogChanges {
  weight?: number | undefined;
  recordedAt?: string | undefined;
}

/** `date-taken`: the user already has a weigh-in that day (UNIQUE user + day). */
export type WeightLogWriteResult =
  | { status: 'saved'; log: WeightLog }
  | { status: 'date-taken' }
  | { status: 'missing' };

/**
 * Body weight history. Every method is scoped to its owner (userId), and every write
 * refreshes users.body_weight with the newest entry in the same transaction.
 */
export interface WeightLogRepository {
  /** Oldest -> newest (chart order); at most the `limit` most recent entries. */
  listByUser(userId: string, limit: number): Promise<WeightLog[]>;
  create(userId: string, log: NewWeightLog): Promise<WeightLogWriteResult>;
  /** Weight and/or day of one of the user's own entries (`missing` if not found or someone else's). */
  update(userId: string, logId: string, changes: WeightLogChanges): Promise<WeightLogWriteResult>;
  /** Deletes one of the user's own entries (false if it does not exist or is someone else's). */
  deleteOwned(userId: string, logId: string): Promise<boolean>;
}
