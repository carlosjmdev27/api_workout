import type { JSX } from 'react';
import { PageHeader } from '../../../components/PageHeader';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { BaseCatalogCard } from '../components/BaseCatalogCard';
import { OverviewCards } from '../components/OverviewCards';
import { UsersCard } from '../components/UsersCard';

/** /admin (role 'admin' only): key figures, accounts and the global exercise catalog. */
export function AdminPage(): JSX.Element {
  useDocumentTitle('Administración');
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Administración" description="Estado general de AuraWorkout, cuentas de usuario y catálogo global." />
      <div className="space-y-4">
        <OverviewCards />
        <UsersCard />
        <BaseCatalogCard />
      </div>
    </div>
  );
}
