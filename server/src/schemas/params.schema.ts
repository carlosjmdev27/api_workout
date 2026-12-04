import { uuidSchema } from '@gym/shared';
import { z } from 'zod';

/** Route params (server-only). Body schemas live in @gym/shared. */
export const routineParamsSchema = z.strictObject({ routineId: uuidSchema });
export const dayParamsSchema = z.strictObject({ dayId: uuidSchema });
export const routineDayParamsSchema = z.strictObject({ routineId: uuidSchema, dayId: uuidSchema });
export const exerciseParamsSchema = z.strictObject({ exerciseId: uuidSchema });
export const sessionParamsSchema = z.strictObject({ sessionId: uuidSchema });
export const weightLogParamsSchema = z.strictObject({ logId: uuidSchema });
export const catalogParamsSchema = z.strictObject({ catalogId: uuidSchema });
export const progressParamsSchema = z.strictObject({ catalogExerciseId: uuidSchema });
export const adminUserParamsSchema = z.strictObject({ userId: uuidSchema });

export type RoutineParams = z.infer<typeof routineParamsSchema>;
export type DayParams = z.infer<typeof dayParamsSchema>;
export type RoutineDayParams = z.infer<typeof routineDayParamsSchema>;
export type ExerciseParams = z.infer<typeof exerciseParamsSchema>;
export type SessionParams = z.infer<typeof sessionParamsSchema>;
export type WeightLogParams = z.infer<typeof weightLogParamsSchema>;
export type CatalogParams = z.infer<typeof catalogParamsSchema>;
export type ProgressParams = z.infer<typeof progressParamsSchema>;
export type AdminUserParams = z.infer<typeof adminUserParamsSchema>;
