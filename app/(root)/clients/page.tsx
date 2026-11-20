export const dynamic = 'force-dynamic';

import HeaderBox from "@/components/HeaderBox";
import { getClients } from "@/lib/actions/client.actions";
import { formatAmount } from "@/lib/utils";
import Link from "next/link";
import { UserPlus, Users, TrendingDown, AlertTriangle, ShieldAlert } from "lucide-react";
import ClientsTable from "@/components/ClientsTable";
import { getLoggedInUser } from "@/lib/actions/user.actions";
import { HelpIndicator } from "@/components/onboarding/ContextualTooltip";

export default async function ClientsPage() {
  const user = await getLoggedInUser();
  const clients = (await getClients()) || [];
  const totalExposure = clients.reduce((acc: number, c: any) => acc + (c.outstandingBalance || 0), 0);
  const clientsInArrears = clients.filter((c: any) => c.hasOverdueLoans).length;

  return (
    <section className="home-content">
      <header className="page-header" data-tour="clients-header">
        <HeaderBox
          title="Client List"
          subtext="Database of registered clients."
        />
        <Link href="/clients/create" className="btn-primary" data-tour="clients-add-btn">
          <span>Add New Client</span>
          <UserPlus className="size-4 opacity-70" />
        </Link>
      </header>

      {/* Client Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" data-tour="clients-metrics">
        <div className="card-premium flex flex-col justify-between group overflow-hidden relative hover:-translate-y-1 hover:shadow-md transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 rounded-bl-full -z-10" style={{ backgroundColor: 'rgba(17,17,19,0.03)' }}></div>
          <div className="flex justify-between items-start mb-6">
            <p className="text-12 font-bold text-gray-500 dark:text-[#A1ADA4] uppercase tracking-widest flex items-center gap-1.5">
              Total Clients
            </p>
            <div className="p-2 bg-gray-50 dark:bg-[#18221A] rounded-lg text-gray-700 dark:text-[#C1CBC3] border border-gray-200/50 dark:border-[#29352D]">
              <Users className="size-4" />
            </div>
          </div>
          <div>
            <h2 className="text-36 font-bold text-gray-900 dark:text-[#F4F7F4]">{clients.length}</h2>
            <div className="mt-3 flex items-center gap-2">
              <span className="badge badge-success">Registered</span>
            </div>
          </div>
        </div>

        <div className="card-premium flex flex-col justify-between group overflow-hidden relative border-l-4 border-l-warning-500 hover:-translate-y-1 hover:shadow-md transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-warning-50 dark:bg-amber-950/20 rounded-bl-full -z-10"></div>
          <div className="flex justify-between items-start mb-6">
            <p className="text-12 font-bold text-gray-500 dark:text-[#A1ADA4] uppercase tracking-widest flex items-center gap-1.5">
              Clients in Arrears
              <HelpIndicator term="days-past-due" side="bottom" align="start" />
            </p>
            <div className="p-2 bg-warning-50 dark:bg-amber-950/40 rounded-lg text-warning-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/40">
              <AlertTriangle className="size-4" />
            </div>
          </div>
          <div>
            <h2 className="text-36 font-bold text-gray-900 dark:text-[#F4F7F4]">{clientsInArrears}</h2>
            <div className="mt-3 flex items-center gap-2">
              <span className="badge badge-warning">At Risk</span>
              <p className="text-12 text-gray-500 dark:text-[#A1ADA4] font-medium">Overdue payments</p>
            </div>
          </div>
        </div>

        <div className="card-premium flex flex-col justify-between group overflow-hidden relative border-l-4 border-l-blue-500 hover:-translate-y-1 hover:shadow-md transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 dark:bg-blue-950/20 rounded-bl-full -z-10"></div>
          <div className="flex justify-between items-start mb-6">
            <p className="text-12 font-bold text-gray-500 dark:text-[#A1ADA4] uppercase tracking-widest flex items-center gap-1.5">
              Total Exposure
              <HelpIndicator term="client-exposure" side="bottom" align="start" />
            </p>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/40 rounded-lg text-blue-700 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/40">
              <ShieldAlert className="size-4" />
            </div>
          </div>
          <div>
            <h2 className="text-28 sm:text-32 font-bold text-gray-900 dark:text-[#F4F7F4] truncate">{formatAmount(totalExposure)}</h2>
            <div className="mt-3 flex items-center gap-2">
              <span className="badge text-xs bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">Active Portfolio</span>
            </div>
          </div>
        </div>
      </div>

      <div data-tour="clients-table">
        <ClientsTable clients={clients} userRole={user?.role} />
      </div>
    </section>
  )
}

