/** One completed set of the history, with where and when it was done (export). */
export interface ExportSetRecord {
  sessionId: string;
  completedAt: string;
  routineName: string;
  dayName: string;
  exerciseName: string;
  exercisePosition: number;
  setNumber: number;
  setType: string;
  weight: number | null;
  reps: number | null;
  /** Note written for that exercise in that session (repeated on each of its sets), or null. */
  exerciseNote: string | null;
}

/** One finished workout of the user (export). */
export interface ExportSessionRecord {
  id: string;
  routineName: string;
  dayName: string;
  startedAt: string | null;
  completedAt: string;
  durationSeconds: number | null;
  notes: string | null;
}

/** Read-only queries for the data export. Always scoped to one user. */
export interface ExportRepository {
  /** Every session of the user, oldest first. */
  sessions(userId: string): Promise<ExportSessionRecord[]>;
  /** Every logged set of those sessions, in session / exercise / set order. */
  sets(userId: string): Promise<ExportSetRecord[]>;
}
