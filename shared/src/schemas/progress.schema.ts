import { z } from 'zod';

const instant = z.iso.datetime({ offset: true });

/**
 * GET /progress/weekly-volume: local Mondays 00:00 of the client as ISO instants (optional).
 * The client sends the three bounds because a local week is not always 7 × 24 h (DST).
 */
export const weeklyVolumeQuerySchema = z
  .strictObject({
    previousWeekStart: instant.optional(),
    weekStart: instant.optional(),
    weekEnd: instant.optional(),
  })
  .refine(
    (q) => q.weekStart !== undefined || (q.previousWeekStart === undefined && q.weekEnd === undefined),
    { message: 'previousWeekStart / weekEnd need weekStart', path: ['weekStart'] },
  )
  .refine(
    (q) =>
      (q.previousWeekStart === undefined || Date.parse(q.previousWeekStart) < Date.parse(q.weekStart ?? '')) &&
      (q.weekEnd === undefined || Date.parse(q.weekEnd) > Date.parse(q.weekStart ?? '')),
    { message: 'Bounds must be in order', path: ['weekEnd'] },
  );

export const EXPORT_FORMATS = ['json', 'csv'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
/** What the CSV contains: the logged sets or the weigh-ins. */
export const EXPORT_CSV_DATASETS = ['sets', 'weight'] as const;
export type ExportCsvDataset = (typeof EXPORT_CSV_DATASETS)[number];

/** GET /profile/export?format=json|csv&data=sets|weight */
export const exportQuerySchema = z.strictObject({
  format: z.enum(EXPORT_FORMATS),
  data: z.enum(EXPORT_CSV_DATASETS).default('sets'),
});

export type WeeklyVolumeQuery = z.infer<typeof weeklyVolumeQuerySchema>;
export type ExportQuery = z.infer<typeof exportQuerySchema>;
