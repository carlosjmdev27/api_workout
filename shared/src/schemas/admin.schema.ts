import { z } from 'zod';

/** Account roles (Fase 24). Assigned only by ADMIN_EMAIL at startup, never through the API. */
export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const isUserRole = (value: string): value is UserRole => (USER_ROLES as readonly string[]).includes(value);

/**
 * PATCH /admin/users/:userId/status. At least one action:
 * - isActive: enable / disable the account (disabling also closes its sessions).
 * - revokeSessions: close every session of the account (only `true` makes sense).
 */
export const userStatusUpdateSchema = z
  .strictObject({
    isActive: z.boolean().optional(),
    revokeSessions: z.literal(true).optional(),
  })
  .refine((data) => data.isActive !== undefined || data.revokeSessions !== undefined, {
    message: 'Send isActive and/or revokeSessions',
  });

export type UserStatusUpdate = z.infer<typeof userStatusUpdateSchema>;
