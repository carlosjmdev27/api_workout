import type { Equipment, MuscleGroup } from '../catalog.js';
import type { SetType } from '../set-types.js';
import type { CountryCode } from '../countries.js';
import type { Sex } from '../schemas/profile.schema.js';
import type { UserRole } from '../schemas/admin.schema.js';

/** One weigh-in of the body weight history (kg). At most one per day. */
export interface WeightLog {
  id: string;
  weight: number;
  recordedAt: string; // YYYY-MM-DD (calendar day)
}

/** Entry of the exercise catalog (base list or created by the user). */
export interface CatalogExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment | null;
  isCustom: boolean;
}

/** Account as exposed by the API (never includes the password hash). */
export interface User {
  id: string;
  email: string;
  /** Unique login name (lowercase); the login accepts it or the email. */
  username: string;
  name: string;
  lastName: string | null;
  /** ISO 3166-1 alpha-2 (e.g. "ES"). */
  country: CountryCode | null;
  /** YYYY-MM-DD. */
  birthDate: string | null;
  heightCm: number | null;
  createdAt: string;
  /** Current body weight in kg (newest weigh-in), or null if not set. */
  bodyWeight: number | null;
  sex: Sex | null;
  /** 'admin' sees the administration panel (Fase 24). */
  role: UserRole;
}

/** Account as listed in the administration panel: no hashes nor tokens, ever. */
export interface AdminUser {
  id: string;
  email: string;
  username: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
  /** Completed workout sessions. */
  sessionCount: number;
}

/** Aggregated figures of the administration panel. */
export interface AdminOverview {
  users: { total: number; active: number; verified: number; admins: number };
  routines: number;
  /** Completed workout sessions of every user. */
  sessions: number;
  /** Email configuration, without secrets: 'brevo' = real emails, 'console' = only in the server log. */
  email: { provider: 'brevo' | 'console'; verificationRequired: boolean };
}

/** Base catalog entry as managed by an admin. */
export interface AdminCatalogExercise extends CatalogExercise {
  /** Routine exercises or logged sets point to it: it cannot be deleted (only renamed). */
  inUse: boolean;
}

/**
 * Answer of register (never a session).
 * - verificationRequired true: confirm the email first; `emailSent` false = the account
 *   exists but the email failed (the user can ask again).
 * - verificationRequired false: the account is ready, the user can log in now.
 */
export interface RegisterResponse {
  email: string;
  emailSent: boolean;
  verificationRequired: boolean;
}

/** Answer of login. */
export interface AuthResponse {
  token: string;
  user: User;
}

/** Answer of a password change: a new session for this device (the others are closed). */
export interface PasswordChangeResponse {
  token: string;
}

/**
 * Answer of an identity change. `reverificationRequired`: the email changed and must be
 * confirmed again; every session (this one too) was closed.
 */
export interface IdentityUpdateResponse {
  user: User;
  reverificationRequired: boolean;
  /** false = the confirmation email could not be sent (the user can ask again from the login). */
  emailSent: boolean;
}

/** Entities as returned by the API (camelCase; the DB uses snake_case). */

export interface Routine {
  id: string;
  name: string;
  description: string | null;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export interface RoutineSummary extends Routine {
  dayCount: number;
}

export interface PlannedSet {
  id: string;
  setNumber: number;
  setType: SetType;
  targetRepMin: number;
  targetRepMax: number;
  targetWeight: number | null;
  targetRir: number | null;
}

export interface DayExercise {
  id: string;
  workoutDayId: string;
  /** Link to the catalog (null for free-text or pre-v4 exercises). */
  catalogExerciseId: string | null;
  name: string;
  notes: string | null;
  order: number;
  sets: PlannedSet[];
}

/** A "tabla": one training day inside a routine. */
export interface WorkoutDay {
  id: string;
  routineId: string;
  name: string;
  order: number;
  exercises: DayExercise[];
}

export interface RoutineDetail extends Routine {
  days: WorkoutDay[];
}

/** Day plus its routine name, enough to render the workout screen alone. */
export interface WorkoutDayDetail extends WorkoutDay {
  routineName: string;
}

export interface LoggedSet {
  id: string;
  /** null if the exercise was later removed from the template. */
  dayExerciseId: string | null;
  /** Snapshot taken when the session was saved, so history survives template edits. */
  exerciseName: string;
  exerciseOrder: number;
  setNumber: number;
  setType: SetType;
  actualWeight: number | null;
  actualReps: number | null;
  completed: boolean;
}

/** Short note written for one exercise during the session (snapshot of its name/order, like the sets). */
export interface SessionExerciseNote {
  /** null if the exercise was later removed from the template. */
  dayExerciseId: string | null;
  exerciseName: string;
  exerciseOrder: number;
  notes: string;
}

export interface WorkoutSession {
  id: string;
  workoutDayId: string;
  /** null only for sessions saved before v3 (no start time was recorded). */
  startedAt: string | null; // ISO 8601
  completedAt: string; // ISO 8601
  /** Computed by the server: completedAt - startedAt. */
  durationSeconds: number | null;
  notes: string | null;
  sets: LoggedSet[];
  /** One per exercise at most, in workout order (empty for sessions without notes). */
  exerciseNotes: SessionExerciseNote[];
}

/** A personal record beaten in a session: its best set vs. the best of every earlier session (any routine). */
export interface SessionRecord {
  catalogExerciseId: string;
  /** Name as saved in the session (matches LoggedSet.exerciseName). */
  exerciseName: string;
  weight: number | null;
  reps: number;
  previousWeight: number | null;
  previousReps: number;
}

/** A session plus the names needed to show it on its own page (summary). */
export interface WorkoutSessionDetail extends WorkoutSession {
  dayName: string;
  routineId: string;
  routineName: string;
}

/** Personal record: the best set ever (more weight wins; same weight, more reps). */
export interface PersonalRecord {
  weight: number | null;
  reps: number;
  sessionId: string;
  date: string; // ISO 8601 (completedAt)
}

/** A catalog exercise the user has trained at least once (any routine). */
export interface TrainedExercise extends CatalogExercise {
  sessionCount: number;
  lastPerformedAt: string; // ISO 8601
}

/** One session of an exercise in the global progression. */
export interface ExerciseSessionEntry {
  sessionId: string;
  date: string; // ISO 8601 (completedAt)
  routineName: string;
  dayName: string;
  /** Best set of that session (null weight = bodyweight). */
  bestWeight: number | null;
  bestReps: number;
  /** Σ weight × reps of the completed sets of this exercise in that session (kg). */
  volume: number;
}

/** Global progression of one exercise across every routine, oldest session first. */
export interface ExerciseProgressDetail {
  exercise: CatalogExercise;
  personalRecord: PersonalRecord | null;
  sessionCount: number;
  sessions: ExerciseSessionEntry[];
}

/** Last mark of a routine exercise: best set of the latest session where it was done (any routine). */
export interface ExerciseLastMark {
  dayExerciseId: string;
  weight: number | null;
  reps: number;
  date: string; // ISO 8601 (completedAt of that session)
  routineName: string;
  dayName: string;
}

/** Effective sets (no warm-ups) and volume of one muscle group in a week. */
export interface MuscleWeekStats {
  sets: number;
  /** Σ weight × reps (kg). */
  volume: number;
}

/** One muscle group in the weekly volume (null = exercise not linked to the catalog). */
export interface MuscleGroupVolume {
  muscleGroup: MuscleGroup | null;
  current: MuscleWeekStats;
  previous: MuscleWeekStats;
}

/** Weekly volume per muscle group: the week starting at `weekStart` vs. the week before. */
export interface WeeklyVolume {
  weekStart: string; // ISO 8601 instant (local Monday 00:00 of the client)
  previousWeekStart: string;
  groups: MuscleGroupVolume[];
}
