import { useState, type JSX } from 'react';
import { BarChart3, Dumbbell, Scale, TrendingUp } from 'lucide-react';
import { WEIGHT_UNIT, type WeightLog } from '@gym/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '../../../components/PageHeader';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { Tabs } from '../../../components/Tabs';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { getErrorMessage } from '../../../utils/errors';
import { formatWeight } from '../../../utils/format';
import { useCurrentUser } from '../../auth/auth-context';
import { ExercisesTab } from '../components/ExercisesTab';
import { PhysicalCard } from '../components/PhysicalCard';
import { WeightHistory } from '../components/WeightHistory';
import { WeightLogEditDialog } from '../components/WeightLogEditDialog';
import { WeightLogForm } from '../components/WeightLogForm';
import { WeeklyVolumeTab } from '../components/WeeklyVolumeTab';
import { useWeightLogs } from '../hooks';

type Tab = 'body' | 'exercises' | 'volume';

const TABS = [
  { value: 'body', label: 'Peso corporal', icon: <Scale className="h-4 w-4" aria-hidden="true" /> },
  { value: 'exercises', label: 'Ejercicios', icon: <Dumbbell className="h-4 w-4" aria-hidden="true" /> },
  { value: 'volume', label: 'Volumen', icon: <BarChart3 className="h-4 w-4" aria-hidden="true" /> },
] as const;

/** Body weight card: weigh-in form + chart + list (one query shared by the three), edit dialog. */
function BodyWeightCard(): JSX.Element {
  const user = useCurrentUser();
  const logs = useWeightLogs();
  const [editing, setEditing] = useState<WeightLog | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold">Peso corporal</h2>
        </CardTitle>
        <CardDescription>
          {user.bodyWeight === null ? 'Sin registros todavía.' : <>Peso actual: <strong className="tabular-nums text-foreground">{formatWeight(user.bodyWeight, WEIGHT_UNIT)}</strong></>}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <WeightLogForm logs={logs.data} onEdit={setEditing} />
        {logs.isPending && <LoadingState label="Cargando registros…" />}
        {logs.isError && <ErrorState message={getErrorMessage(logs.error)} onRetry={() => void logs.refetch()} />}
        {logs.isSuccess && <WeightHistory logs={logs.data} onEdit={setEditing} />}
        <WeightLogEditDialog log={editing} onClose={() => setEditing(null)} />
      </CardContent>
    </Card>
  );
}

/** /progress: body (height + weight), global progression per exercise and weekly volume, in tabs. */
export function ProgressPage(): JSX.Element {
  useDocumentTitle('Mi progreso');
  const [tab, setTab] = useState<Tab>('body');
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Mi progreso" description="Tu peso corporal, la evolución de cada ejercicio y tu volumen semanal por grupo muscular." />
      <Tabs label="Secciones de Mi progreso" tabs={TABS} value={tab} onChange={setTab}>
        {tab === 'body' ? (
          <div className="space-y-4">
            <PhysicalCard />
            <BodyWeightCard />
          </div>
        ) : (
          <Card>
            <CardContent className="pt-6">{tab === 'exercises' ? <ExercisesTab /> : <WeeklyVolumeTab />}</CardContent>
          </Card>
        )}
      </Tabs>
    </div>
  );
}
