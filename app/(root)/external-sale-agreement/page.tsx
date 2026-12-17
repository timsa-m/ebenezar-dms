import React from 'react';
import { getKasukuVehiclesAction } from '@/lib/actions/kasuku.actions';
import ExternalSaleAgreementWorkspace from '@/components/external-agreement/ExternalSaleAgreementWorkspace';

export const dynamic = 'force-dynamic';

export default async function ExternalSaleAgreementPage() {
  const vehicles = await getKasukuVehiclesAction();

  return (
    <section className="w-full animate-fade-in">
      <ExternalSaleAgreementWorkspace vehicles={vehicles} />
    </section>
  );
}
