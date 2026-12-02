import type { JSX } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import type { ExportCsvDataset, ExportFormat } from '@gym/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { profileApi } from '../../../services/profile.api';
import { getErrorMessage } from '../../../utils/errors';

interface ExportOption {
  id: string;
  label: string;
  format: ExportFormat;
  data: ExportCsvDataset;
}

const OPTIONS: readonly ExportOption[] = [
  { id: 'json', label: 'Copia completa (JSON)', format: 'json', data: 'sets' },
  { id: 'sets', label: 'Series (CSV)', format: 'csv', data: 'sets' },
  { id: 'weight', label: 'Peso corporal (CSV)', format: 'csv', data: 'weight' },
];

/** Saves the downloaded file through a temporary object URL. */
function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Backup of the user's data: full JSON, or CSV of the logged sets / weigh-ins. */
export function DataExportCard(): JSX.Element {
  const download = useMutation({
    mutationFn: (option: ExportOption) => profileApi.exportData(option.format, option.data),
    onSuccess: (file) => saveFile(file.blob, file.filename),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold">Exportar mis datos</h2>
        </CardTitle>
        <CardDescription>
          Descarga una copia de tu perfil, rutinas, entrenamientos y pesajes. Nunca incluye tu contraseña.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {OPTIONS.map((option) => (
            <Button
              key={option.id}
              variant="secondary"
              size="sm"
              icon={Download}
              loading={download.isPending && download.variables.id === option.id}
              disabled={download.isPending}
              onClick={() => download.mutate(option)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        {download.isError && <Alert message={getErrorMessage(download.error)} />}
      </CardContent>
    </Card>
  );
}
