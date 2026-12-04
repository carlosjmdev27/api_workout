import { useMemo, useState, type JSX } from 'react';
import { Library, Plus } from 'lucide-react';
import { searchCatalog } from '@gym/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '../../../components/Button';
import { TextField } from '../../../components/FormField';
import { ErrorState, LoadingState } from '../../../components/StatusViews';
import { getErrorMessage } from '../../../utils/errors';
import { CatalogExerciseForm } from '../../catalog/components/CatalogExerciseForm';
import { useAdminCatalog, useCreateBaseExercise } from '../hooks';
import { BaseExerciseRow, type RowMode } from './BaseExerciseRow';

function CreateForm({ onDone }: { onDone: () => void }): JSX.Element {
  const mutation = useCreateBaseExercise();
  return (
    <CatalogExerciseForm
      label="Nuevo ejercicio del catálogo"
      submitLabel="Crear"
      pending={mutation.isPending}
      error={mutation.error}
      onEdit={mutation.reset}
      onSubmit={(input) => mutation.mutate(input, { onSuccess: onDone })}
      onCancel={onDone}
    />
  );
}

/** Global (base) exercise catalog: search, create, edit and delete when unused. */
export function BaseCatalogCard(): JSX.Element {
  const catalog = useAdminCatalog();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [active, setActive] = useState<{ id: string; mode: RowMode } | null>(null);
  const visible = useMemo(() => searchCatalog(catalog.data ?? [], query), [catalog.data, query]);

  return (
    <Card>
      <CardHeader>
        <CardTitle><h2 className="flex items-center gap-2 text-base font-semibold"><Library className="h-4 w-4" aria-hidden="true" />Catálogo global</h2></CardTitle>
        <CardDescription>
          Ejercicios base que ven todos los usuarios{catalog.isSuccess ? ` (${catalog.data.length})` : ''}. Al renombrar uno, las rutinas que lo usan se
          actualizan; los que están en uso no se pueden eliminar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {catalog.isPending && <LoadingState label="Cargando catálogo…" />}
        {catalog.isError && <ErrorState message={getErrorMessage(catalog.error)} onRetry={() => void catalog.refetch()} />}
        {catalog.isSuccess && (
          <>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextField label="Buscar" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              {!creating && <Button size="sm" icon={Plus} onClick={() => setCreating(true)}>Nuevo</Button>}
            </div>
            {creating && <CreateForm onDone={() => setCreating(false)} />}
            <ul className="max-h-[60dvh] divide-y divide-border/60 overflow-y-auto overscroll-contain pr-1">
              {visible.map((exercise) => (
                <li key={exercise.id} className="py-2">
                  <BaseExerciseRow
                    exercise={exercise}
                    mode={active?.id === exercise.id ? active.mode : 'view'}
                    onMode={(mode) => setActive(mode === 'view' ? null : { id: exercise.id, mode })}
                  />
                </li>
              ))}
              {visible.length === 0 && <li className="py-4 text-center text-sm text-muted-foreground">Ningún ejercicio coincide.</li>}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
