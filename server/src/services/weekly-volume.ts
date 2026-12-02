import { isMuscleGroup, type MuscleGroupVolume, type WeeklyVolume } from '@gym/shared';
import type { WeeklyVolumeRow } from '../repositories/progress.repository.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface WeekRange {
  previousStart: string;
  currentStart: string;
  end: string;
}

/** Monday 00:00 UTC of the week of `now`: fallback when the client does not send its local Monday. */
function utcMonday(now: Date): Date {
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday;
}

export interface WeekBounds {
  previousWeekStart?: string | undefined;
  weekStart?: string | undefined;
  weekEnd?: string | undefined;
}

const iso = (value: string | undefined, fallback: Date): string => (value ? new Date(value) : fallback).toISOString();

/**
 * The two weeks as ISO instants in UTC (comparable as text with completed_at). The client sends
 * its local bounds (correct across DST); missing ones fall back to ±7 × 24 h / the UTC Monday.
 */
export function weekRange(bounds: WeekBounds, now: Date): WeekRange {
  const start = bounds.weekStart ? new Date(bounds.weekStart) : utcMonday(now);
  return {
    previousStart: iso(bounds.previousWeekStart, new Date(start.getTime() - WEEK_MS)),
    currentStart: start.toISOString(),
    end: iso(bounds.weekEnd, new Date(start.getTime() + WEEK_MS)),
  };
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Merges both weeks per muscle group; most worked groups (this week) first, unlinked last. */
export function toWeeklyVolume(range: WeekRange, rows: readonly WeeklyVolumeRow[]): WeeklyVolume {
  const groups = new Map<string, MuscleGroupVolume>();
  for (const row of rows) {
    const muscleGroup = row.muscleGroup !== null && isMuscleGroup(row.muscleGroup) ? row.muscleGroup : null;
    const key = muscleGroup ?? '';
    const entry = groups.get(key) ?? { muscleGroup, current: { sets: 0, volume: 0 }, previous: { sets: 0, volume: 0 } };
    const stats = entry[row.week];
    stats.sets += row.sets;
    stats.volume = round1(stats.volume + row.volume);
    groups.set(key, entry);
  }
  const sorted = [...groups.values()].sort(
    (a, b) =>
      Number(a.muscleGroup === null) - Number(b.muscleGroup === null) ||
      b.current.sets - a.current.sets ||
      b.previous.sets - a.previous.sets,
  );
  return { weekStart: range.currentStart, previousWeekStart: range.previousStart, groups: sorted };
}
