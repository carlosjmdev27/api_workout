import type { JSX } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '../../../utils/format';

export interface VolumeBar {
  group: string;
  current: number;
  previous: number;
}

/** Theme tokens: validated pair (CVD and contrast), same identity as the legend and table. */
export const WEEK_COLORS = { current: 'var(--chart-1)', previous: 'var(--chart-2)' } as const;
export const WEEK_LABELS = { current: 'Esta semana', previous: 'Semana anterior' } as const;

const AXIS_TICK = { fill: 'var(--muted-foreground)', fontSize: 12 };
const ROW_HEIGHT = 44;

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
  unit: string;
}

const isBar = (value: unknown): value is VolumeBar =>
  typeof value === 'object' && value !== null && 'group' in value && 'current' in value && 'previous' in value;

/** Both weeks of the hovered group; text in text tokens, the dot carries identity. */
function VolumeTooltip({ active, payload, unit }: TooltipProps): JSX.Element | null {
  const raw = payload?.[0]?.payload;
  if (!active || !isBar(raw)) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{raw.group}</p>
      {(['current', 'previous'] as const).map((week) => (
        <p key={week} className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ background: WEEK_COLORS[week] }} aria-hidden="true" />
          {WEEK_LABELS[week]}: <span className="font-semibold text-foreground">{formatNumber(raw[week])} {unit}</span>
        </p>
      ))}
    </div>
  );
}

/** Horizontal grouped bars: one row per muscle group, this week vs. the previous one. */
export function WeeklyVolumeChart({ bars, unit, label }: { bars: VolumeBar[]; unit: string; label: string }): JSX.Element {
  const height = Math.max(160, bars.length * ROW_HEIGHT + 32);
  return (
    <div className="w-full" style={{ height }} role="figure" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={bars} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 0 }} barGap={2} barCategoryGap="24%" accessibilityLayer title={label}>
          <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={(value: number) => formatNumber(value)} allowDecimals={false} />
          <YAxis type="category" dataKey="group" width={84} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
          <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.5 }} content={({ active, payload }) => <VolumeTooltip active={active} payload={payload} unit={unit} />} />
          <Bar dataKey="current" name={WEEK_LABELS.current} fill={WEEK_COLORS.current} radius={[0, 4, 4, 0]} maxBarSize={14} isAnimationActive={false} />
          <Bar dataKey="previous" name={WEEK_LABELS.previous} fill={WEEK_COLORS.previous} radius={[0, 4, 4, 0]} maxBarSize={14} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
