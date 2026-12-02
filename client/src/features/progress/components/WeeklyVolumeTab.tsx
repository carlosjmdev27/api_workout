import { useState, type JSX } from 'react';
import { WEIGHT_UNIT, type MuscleGroupVolume, type WeeklyVolume } from '@gym/shared';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { localWeekBounds } from '../../../utils/dates';
import { getErrorMessage } from '../../../utils/errors';
import { formatNumber, formatShortDate, signedDelta } from '../../../utils/format';
import { useWeeklyVolume } from '../exercise-hooks';
import { WEEK_COLORS, WEEK_LABELS, WeeklyVolumeChart, type VolumeBar } from './WeeklyVolumeChart';

type Metric = 'sets' | 'volume';

const METRICS = [
  { value: 'sets', label: 'Series' },
  { value: 'volume', label: 'Volumen (kg)' },
] as const;

const groupName = (group: MuscleGroupVolume): string => group.muscleGroup ?? 'Sin grupo';

function Legend(): JSX.Element {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda">
      {(['current', 'previous'] as const).map((week) => (
        <li key={week} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: WEEK_COLORS[week] }} aria-hidden="true" />
          {WEEK_LABELS[week]}
        </li>
      ))}
    </ul>
  );
}

/** Table view of the chart: sets and volume of both weeks per group, with the change. */
function VolumeTable({ volume }: { volume: WeeklyVolume }): JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Series efectivas y volumen por grupo muscular, esta semana y la anterior</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 font-medium">Grupo</th>
            <th scope="col" className="py-2 text-right font-medium">Series</th>
            <th scope="col" className="py-2 text-right font-medium">Anterior</th>
            <th scope="col" className="py-2 text-right font-medium">Volumen</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60 tabular-nums">
          {volume.groups.map((group) => (
            <tr key={groupName(group)}>
              <th scope="row" className="py-1.5 text-left font-medium">{groupName(group)}</th>
              <td className="py-1.5 text-right font-semibold">{group.current.sets}</td>
              <td className="py-1.5 text-right text-muted-foreground">
                {group.previous.sets} <span className="text-xs">({signedDelta(group.current.sets - group.previous.sets)})</span>
              </td>
              <td className="py-1.5 text-right whitespace-nowrap">{formatNumber(group.current.volume)} {WEIGHT_UNIT}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Weekly volume per muscle group (effective sets, no warm-ups): this week vs. the previous one. */
export function WeeklyVolumeTab(): JSX.Element {
  const [bounds] = useState(() => localWeekBounds());
  const [metric, setMetric] = useState<Metric>('sets');
  const volume = useWeeklyVolume(bounds);

  if (volume.isPending) return <LoadingState label="Calculando el volumen semanal…" />;
  if (volume.isError) return <ErrorState message={getErrorMessage(volume.error)} onRetry={() => void volume.refetch()} />;

  const { data } = volume;
  const bars: VolumeBar[] = data.groups.map((group) => ({
    group: groupName(group),
    current: group.current[metric],
    previous: group.previous[metric],
  }));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Semana del {formatShortDate(data.weekStart)} frente a la anterior. Cuenta las series completadas con repeticiones, sin calentamientos.
      </p>
      {data.groups.length === 0 ? (
        <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">No hay series registradas ni esta semana ni la anterior.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl legend="Métrica de la gráfica" hideLegend options={METRICS} value={metric} onChange={setMetric} />
            <Legend />
          </div>
          <WeeklyVolumeChart
            bars={bars}
            unit={metric === 'sets' ? 'series' : WEIGHT_UNIT}
            label={`${metric === 'sets' ? 'Series efectivas' : 'Volumen'} por grupo muscular, esta semana y la anterior`}
          />
          <VolumeTable volume={data} />
        </>
      )}
    </div>
  );
}
