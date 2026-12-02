const pad = (n: number): string => String(n).padStart(2, '0');

/** Local calendar date as "YYYY-MM-DD" (what <input type="date"> uses). */
export function toLocalDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today in the user's time zone. */
export function todayInput(): string {
  return toLocalDateInput(new Date());
}

/**
 * Exact age in whole years for a "YYYY-MM-DD" birth date (null if missing, invalid or future).
 * Pure calendar arithmetic: no time zones involved.
 */
export function ageFrom(birthDate: string, today: string = todayInput()): number | null {
  const birth = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  const now = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!birth || !now || birthDate > today) return null;
  const [by, bm, bd] = birth.slice(1).map(Number) as [number, number, number];
  const [ty, tm, td] = now.slice(1).map(Number) as [number, number, number];
  const hadBirthday = tm > bm || (tm === bm && td >= bd);
  return ty - by - (hadBirthday ? 0 : 1);
}

/**
 * "YYYY-MM-DD" calendar day -> ISO datetime at 12:00 local, for date formatters and charts
 * (midnight UTC would show the previous day in time zones behind UTC).
 */
export function calendarDayToIso(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

export interface LocalWeekBounds {
  previousWeekStart: string;
  weekStart: string;
  weekEnd: string;
}

/**
 * Previous, current and next local Mondays 00:00 as ISO instants (weekly volume). Built with
 * calendar arithmetic, so a week with a DST change keeps its real 167 / 169 hours.
 */
export function localWeekBounds(now: Date = new Date()): LocalWeekBounds {
  const monday = (offsetDays: number): string => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7) + offsetDays);
    return day.toISOString();
  };
  return { previousWeekStart: monday(-7), weekStart: monday(0), weekEnd: monday(7) };
}
