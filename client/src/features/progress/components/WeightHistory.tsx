import { useState, type JSX } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { WEIGHT_UNIT, type WeightLog } from '@gym/shared';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { IconButton } from '../../../components/IconButton';
import { calendarDayToIso } from '../../../utils/dates';
import { getErrorMessage } from '../../../utils/errors';
import { formatDate, formatWeight } from '../../../utils/format';
import { ProgressChart, type ChartPoint } from '../../history/components/ProgressChart';
import { useDeleteWeightLog } from '../hooks';

const dayLabel = (log: WeightLog): string => formatDate(calendarDayToIso(log.recordedAt));

const toChartPoints = (logs: WeightLog[]): ChartPoint[] =>
  logs.map((log) => ({ id: log.id, date: calendarDayToIso(log.recordedAt), value: log.weight, detail: 'peso corporal' }));

interface WeightHistoryProps {
  logs: WeightLog[];
  onEdit: (log: WeightLog) => void;
}

/** Mi progreso: fluctuation chart (Recharts, themed) + chronological list with edit / delete. */
export function WeightHistory({ logs, onEdit }: WeightHistoryProps): JSX.Element {
  const deleteMutation = useDeleteWeightLog();
  const [toDelete, setToDelete] = useState<WeightLog | null>(null);
  const newestFirst = [...logs].reverse();

  if (logs.length === 0) {
    return <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">Aún no has registrado tu peso. Empieza con el formulario de arriba.</p>;
  }

  return (
    <div className="space-y-4">
      {logs.length >= 2 ? (
        <ProgressChart points={toChartPoints(logs)} unit={WEIGHT_UNIT} color="var(--chart-1)" label="Evolución del peso corporal" />
      ) : (
        <p className="text-sm text-muted-foreground">Registra al menos dos pesajes para ver la gráfica.</p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Registros de peso corporal, del más reciente al más antiguo</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 font-medium">Fecha</th>
              <th scope="col" className="py-2 text-right font-medium">Peso</th>
              <th scope="col" className="w-20 py-2"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 tabular-nums">
            {newestFirst.map((log) => (
              <tr key={log.id}>
                <td className="py-1.5 text-muted-foreground">{dayLabel(log)}</td>
                <td className="py-1.5 text-right font-semibold">{formatWeight(log.weight, WEIGHT_UNIT)}</td>
                <td className="py-1 text-right">
                  <div className="flex justify-end gap-0.5">
                    <IconButton icon={Pencil} label={`Editar el registro del ${dayLabel(log)}`} onClick={() => onEdit(log)} className="p-1.5" />
                    <IconButton icon={Trash2} tone="danger" label={`Eliminar el registro del ${dayLabel(log)}`} onClick={() => setToDelete(log)} className="p-1.5" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={toDelete !== null}
        title="Eliminar registro de peso"
        message={toDelete ? `Se eliminará el registro de ${formatWeight(toDelete.weight, WEIGHT_UNIT)} del ${dayLabel(toDelete)}.` : ''}
        confirmLabel="Eliminar registro"
        loading={deleteMutation.isPending}
        error={deleteMutation.isError ? getErrorMessage(deleteMutation.error) : null}
        onConfirm={() => toDelete && deleteMutation.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
        onCancel={() => {
          deleteMutation.reset();
          setToDelete(null);
        }}
      />
    </div>
  );
}
