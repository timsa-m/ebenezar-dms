import React from 'react';
import { getKasukuVehiclesAction, getKasukuDraftsAction } from '@/lib/actions/kasuku.actions';
import KasukuWorkspace from '@/components/kasuku/KasukuWorkspace';

export const dynamic = 'force-dynamic';

export default async function KasukuPage() {
  const [vehicles, drafts] = await Promise.all([
    getKasukuVehiclesAction(),
    getKasukuDraftsAction(),
  ]);

  return (
    <section className="w-full animate-fade-in">
      <KasukuWorkspace vehicles={vehicles} initialDrafts={drafts} />
    </section>
  );
}
