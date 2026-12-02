import { useState, type JSX } from 'react';
import { Trophy } from 'lucide-react';
import { WEIGHT_UNIT, type ExerciseProgressDetail, type ExerciseSessionEntry } from '@gym/shared';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { formatDate, formatWeight, pluralize } from '../../../utils/format';
import { ProgressChart, type ChartPoint } from '../../history/components/ProgressChart';

type Metric = 'weight' | 'volume';

const METRICS = [
  { value: 'weight', label: 'Peso máximo' },
  { value: 'volume', label: 'Volumen total' },
] as const;

const setText = (weight: number | null, reps: number): string =>
  `${weight === null ? 'sin peso' : formatWeight(weight, WEIGHT_UNIT)} × ${reps}`;

const toPoints = (sessions: ExerciseSessionEntry[], metric: Metric): ChartPoint[] =>
  sessions.map((s) => ({
    id: s.sessionId,
    date: s.date,
    value: metric === 'weight' ? (s.bestWeight ?? 0) : s.volume,
    detail: `${s.routineName} · ${s.dayName} — ${metric === 'weight' ? `mejor serie ${setText(s.bestWeight, s.bestReps)}` : 'volumen de la sesión'}`,
  }));

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }): JSX.Element {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** One exercise across every routine: PR + sessions, chart (max weight / volume) and the session list. */
export function ExerciseProgressView({ detail }: { detail: ExerciseProgressDetail }): JSX.Element {
  const [metric, setMetric] = useState<Metric>('weight');
  const { personalRecord: pr, sessions } = detail;
  const newestFirst = [...sessions].reverse();

  if (sessions.length === 0) {
    return <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">Todavía no has completado series de este ejercicio.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Tile label="Récord personal" value={pr ? setText(pr.weight, pr.reps) : '—'} sub={pr ? formatDate(pr.date) : undefined} />
        <Tile label="Sesiones" value={String(detail.sessionCount)} sub={`última: ${formatDate(sessions.at(-1)?.date ?? '')}`} />
      </div>
      <div className="space-y-2">
        <SegmentedControl legend="Métrica de la gráfica" hideLegend options={METRICS} value={metric} onChange={setMetric} />
        {sessions.length >= 2 ? (
          <ProgressChart
            points={toPoints(sessions, metric)}
            unit={WEIGHT_UNIT}
            color={metric === 'weight' ? 'var(--chart-1)' : 'var(--chart-2)'}
            label={`${metric === 'weight' ? 'Peso máximo' : 'Volumen total'} de ${detail.exercise.name} por sesión`}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Completa al menos dos sesiones para ver la gráfica.</p>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{`Sesiones de ${detail.exercise.name}, de la más reciente a la más antigua`}</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 font-medium">Fecha</th>
              <th scope="col" className="py-2 font-medium">Rutina · tabla</th>
              <th scope="col" className="py-2 font-medium">Mejor serie</th>
              <th scope="col" className="py-2 text-right font-medium">Volumen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 tabular-nums">
            {newestFirst.map((s) => (
              <tr key={s.sessionId}>
                <td className="py-1.5 whitespace-nowrap text-muted-foreground">{formatDate(s.date)}</td>
                <td className="py-1.5 pr-2 text-muted-foreground">{s.routineName} · {s.dayName}</td>
                <td className="py-1.5 font-semibold whitespace-nowrap">
                  {setText(s.bestWeight, s.bestReps)}
                  {pr?.sessionId === s.sessionId && <Trophy className="ml-1 inline h-3.5 w-3.5 text-primary" aria-label="récord personal" />}
                </td>
                <td className="py-1.5 text-right whitespace-nowrap">{formatWeight(s.volume, WEIGHT_UNIT)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{pluralize(detail.sessionCount, 'sesión', 'sesiones')} de todas tus rutinas.</p>
    </div>
  );
}
