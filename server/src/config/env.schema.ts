import { z } from 'zod';
import { parseEmailFrom } from './email-from.js';

/**
 * Environment schema, without side effects: env.ts loads server/.env and parses process.env;
 * the tests build their own Env from it (temporary database, no real email).
 */
/** Hosting panels often leave a variable defined but empty: treat "" as "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  /** Railway (and most PaaS) inject PORT; 3000 locally. */
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** 0.0.0.0: reachable from outside the container (Railway routes public traffic to it). */
  HOST: z.string().min(1).default('0.0.0.0'),
  /**
   * Only needed when the web runs on another origin (Vite dev server). In production the
   * same Express serves web + API, so it is left unset and no CORS header is sent at all.
   */
  CORS_ORIGIN: optional(z.url()),
  /** SQLite file. Relative paths resolve from /server; on Railway an absolute path inside the volume. */
  DATABASE_PATH: z.string().min(1).default('./data/database.sqlite'),
  /** Built React app served by Express in production (relative to /server). */
  PUBLIC_DIR: z.string().min(1).default('../public'),
  /** Signs the session tokens. Long random value; changing it logs everybody out. */
  JWT_SECRET: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? 'JWT_SECRET is required: set a random value of at least 32 characters (Railway: Variables tab)'
          : 'JWT_SECRET must be a string',
    })
    .min(32, 'JWT_SECRET must have at least 32 characters')
    .refine((value) => !value.startsWith('change-me'), 'JWT_SECRET still has the .env.example placeholder'),
  /** Set to false once your accounts exist, to close public sign-up. */
  ALLOW_REGISTRATION: z.stringbool().default(true),
  /** Reverse proxies in front of the API (1 behind nginx in Docker), so rate limiting sees the real IP. */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  /**
   * Public URL of the app, used to build the email confirmation links
   * (`${APP_URL}/api/auth/verify-email?token=...`). Required in production.
   */
  APP_URL: optional(z.url()),
  /** Brevo API key (transactional email). Without it the confirmation emails are printed to the server log. Secret. */
  BREVO_API_KEY: optional(z.string().min(10)),
  /**
   * true (default): new accounts must confirm their email before logging in.
   * false: no confirmation email; the MX check still applies and pending accounts can log in.
   */
  REQUIRE_EMAIL_VERIFICATION: z.stringbool().default(true),
  /**
   * Sender: "Nombre <correo@dominio.com>" or "correo@dominio.com". It must be a sender
   * verified in Brevo. Parsed (and checked) at startup into { name, email }.
   */
  EMAIL_FROM: z
    .string()
    .default('AuraWorkout <auraworkout.app@gmail.com>')
    .transform((value, ctx) => {
      const sender = parseEmailFrom(value);
      if (!sender) {
        ctx.addIssue({ code: 'custom', message: 'EMAIL_FROM must be "Name <email@domain>" or "email@domain"' });
        return z.NEVER;
      }
      return sender;
    }),
  /**
   * Optional: on every start, the existing account with this email becomes an admin (Fase 24).
   * The API never assigns roles. Removing the variable does not demote anybody.
   */
  ADMIN_EMAIL: optional(z.email().transform((value) => value.toLowerCase())),
}).superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && !env.APP_URL) {
    ctx.addIssue({ code: 'custom', path: ['APP_URL'], message: 'APP_URL is required in production (public URL for the email links)' });
  }
});

export type Env = z.infer<typeof envSchema>;

/** Base of the links sent by email: APP_URL, or this API itself during development. */
export function appUrlOf(env: Env): string {
  return env.APP_URL ?? `http://localhost:${env.PORT}`;
}

/** Where the web pages live (links to /reset-password): the Vite / nginx origin, or the app itself. */
export function webUrlOf(env: Env): string {
  return env.CORS_ORIGIN ?? appUrlOf(env);
}

/** Parses a set of variables (process.env or a test configuration). */
export function parseEnv(source: Record<string, string | undefined>): ReturnType<typeof envSchema.safeParse> {
  return envSchema.safeParse(source);
}
