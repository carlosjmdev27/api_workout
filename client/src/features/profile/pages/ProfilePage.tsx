import type { JSX } from 'react';
import { PageHeader } from '../../../components/PageHeader';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { DataExportCard } from '../components/DataExportCard';
import { PersonalDataCard } from '../components/PersonalDataCard';

/** /profile: personal data and data export (physical data -> /progress, credentials -> /security). */
export function ProfilePage(): JSX.Element {
  useDocumentTitle('Perfil');
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Perfil" />
      <div className="space-y-4">
        <PersonalDataCard />
        <DataExportCard />
      </div>
    </div>
  );
}
