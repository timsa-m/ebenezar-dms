'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, UserCheck, X, UserPlus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import QuickAddClientModal, { ClientData } from '@/components/QuickAddClientModal';

export interface Client {
  $id: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface ClientSearchSelectProps {
  clients: Client[];
  defaultClientId?: string;
  initialClient?: Client | null;
  name?: string;
  placeholder?: string;
  onClientSelect?: (client: Client | null) => void;
  onClientAdded?: (client: Client) => void;
}

export default function ClientSearchSelect({
  clients,
  defaultClientId,
  initialClient,
  name = 'clientId',
  placeholder = 'Search and select a borrower…',
  onClientSelect,
  onClientAdded,
}: ClientSearchSelectProps) {
  const initialResolved = initialClient ?? (defaultClientId
    ? clients.find((c) => c.$id === defaultClientId) ?? null
    : null);

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Client | null>(initialResolved);
  const [isOpen, setIsOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [createdClients, setCreatedClients] = useState<Client[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [prevDefaultClientId, setPrevDefaultClientId] = useState(defaultClientId);
  const [prevInitialClient, setPrevInitialClient] = useState(initialClient);

  // Sync state if props change without cascading effect renders
  if (defaultClientId !== prevDefaultClientId || initialClient !== prevInitialClient) {
    setPrevDefaultClientId(defaultClientId);
    setPrevInitialClient(initialClient);
    setSelected(initialResolved);
  }

  // Combine parent clients with initialClient and any clients added via modal
  const allClients = useMemo(() => {
    const map = new Map<string, Client>();
    for (const c of clients) {
      if (c && c.$id) map.set(c.$id, c);
    }
    if (initialClient && initialClient.$id) {
      map.set(initialClient.$id, initialClient);
    }
    for (const c of createdClients) {
      if (c && c.$id) map.set(c.$id, c);
    }
    return Array.from(map.values());
  }, [clients, initialClient, createdClients]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return allClients;
    return allClients.filter(
      (c) =>
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
        (c.nationalId && c.nationalId.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q))
    );
  }, [allClients, query]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function openDropdown() {
    setIsOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function handleSelect(client: Client) {
    setSelected(client);
    onClientSelect?.(client);
    setIsOpen(false);
    setQuery('');
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    setSelected(null);
    onClientSelect?.(null);
    setQuery('');
    setIsOpen(false);
  }

  function handleOpenModal(initialPrefill?: string) {
    if (initialPrefill !== undefined) {
      setQuery(initialPrefill);
    }
    setIsOpen(false);
    setIsModalOpen(true);
  }

  function handleClientCreated(newClient: ClientData) {
    const formatted: Client = {
      $id: newClient.$id,
      firstName: newClient.firstName,
      lastName: newClient.lastName,
      nationalId: newClient.nationalId,
      phone: newClient.phone,
      email: newClient.email,
      address: newClient.address,
    };
    setCreatedClients((prev) => [formatted, ...prev]);
    setSelected(formatted);
    onClientSelect?.(formatted);
    onClientAdded?.(formatted);
    setIsOpen(false);
    setQuery('');
  }

  const initials = selected
    ? `${selected.firstName[0] ?? ''}${selected.lastName[0] ?? ''}`.toUpperCase()
    : null;

  return (
    <>
      <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
        {/* Hidden input for standard HTML form submissions */}
        <input type="hidden" name={name} value={selected?.$id ?? ''} required />

        {/* Trigger button */}
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDropdown();
            }
          }}
          onClick={openDropdown}
          className={cn(
            "flex items-center w-full px-4 py-2.5 rounded-[0.625rem] cursor-pointer gap-3 min-h-[2.75rem] transition-colors outline-none",
            "bg-white dark:bg-[#101612] [data-theme='graphite']_:bg-[#111820]",
            "border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
            "hover:border-gray-300 dark:hover:border-[#3a4b3f] [data-theme='graphite']_:hover:border-[#3a4d66]",
            "focus:border-indigo-500 dark:focus:border-[#B7FF3C] [data-theme='graphite']_:focus:border-[#3A82FF]"
          )}
        >
          {selected ? (
            <>
              {/* Avatar */}
              <div className="shrink-0 size-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white dark:from-[#B7FF3C] dark:to-[#84cc16] dark:text-[#090C0A] [data-theme='graphite']_:from-[#3A82FF] [data-theme='graphite']_:to-[#2563EB] [data-theme='graphite']_:text-white flex items-center justify-center text-[11px] font-bold tracking-wide">
                {initials}
              </div>
              {/* Name & ID */}
              <div className="flex-1 text-left min-w-0">
                <p className="m-0 text-sm font-semibold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] truncate">
                  {selected.firstName} {selected.lastName}
                </p>
                <p className="m-0 text-xs text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] font-mono">
                  ID: {selected.nationalId}{selected.phone ? ` · ${selected.phone}` : ''}
                </p>
              </div>
              {/* Clear Selection */}
              <button
                type="button"
                onClick={handleClear}
                title="Clear selection"
                className="shrink-0 p-1 rounded-full border-none bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-500 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC] hover:text-gray-900 dark:hover:text-[#F4F7F4] [data-theme='graphite']_:hover:text-[#F8FAFC] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X size={14} />
              </button>
            </>
          ) : (
            <>
              <UserCheck size={16} className="shrink-0 text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
              <span className="flex-1 text-left text-sm text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                {placeholder}
              </span>
              <ChevronDown size={16} className="shrink-0 text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
            </>
          )}
        </div>

        {/* Dropdown Panel */}
        {isOpen && (
          <div className="absolute top-[calc(100%+4px)] inset-x-0 z-50 rounded-xl overflow-hidden shadow-[0_10px_40px_-4px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_40px_-4px_rgba(0,0,0,0.7)] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
            {/* Search Input Bar */}
            <div className="px-3 py-2.5 border-b border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] flex items-center gap-2 bg-gray-50/60 dark:bg-[#18221A] [data-theme='graphite']_:bg-[#111820]">
              <Search size={15} className="shrink-0 text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type name, ID or phone…"
                className="flex-1 border-none outline-none bg-transparent text-sm text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] placeholder:text-gray-400 dark:placeholder:text-[#5d6f62] [data-theme='graphite']_:placeholder:text-[#8290A3]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  title="Clear search"
                  className="border-none bg-transparent cursor-pointer text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] hover:text-gray-700 dark:hover:text-[#F4F7F4] p-0.5"
                >
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={() => handleOpenModal(query)}
                title="Register client in database"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border-none cursor-pointer transition-colors bg-indigo-50 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:bg-indigo-100 dark:hover:bg-[#25362a] [data-theme='graphite']_:hover:bg-[#253447]"
              >
                <Plus size={12} strokeWidth={2.5} />
                <span>New</span>
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[280px] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-6 text-center flex flex-col items-center justify-center">
                  <div className="size-10 rounded-full flex items-center justify-center mb-2.5 bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-500 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
                    <UserPlus size={18} />
                  </div>
                  <p className="m-0 text-sm font-semibold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                    {query ? (
                      <>No clients match &ldquo;{query}&rdquo;</>
                    ) : (
                      <>No clients in database</>
                    )}
                  </p>
                  <p className="mt-1 mb-4 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] max-w-[260px] leading-relaxed">
                    Client not found in the database. You can register them right now to proceed.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenModal(query)}
                    className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer shadow-xs"
                  >
                    <UserPlus size={14} />
                    <span>Add New Client</span>
                  </button>
                </div>
              ) : (
                filtered.map((client) => {
                  const isSelected = selected?.$id === client.$id;
                  return (
                    <button
                      key={client.$id}
                      type="button"
                      onClick={() => handleSelect(client)}
                      className={cn(
                        "flex items-center w-full px-3.5 py-2.5 gap-3 border-none cursor-pointer text-left transition-colors",
                        isSelected
                          ? "bg-indigo-50 dark:bg-emerald-950/40 [data-theme='graphite']_:bg-blue-950/40 border-l-[3px] border-l-indigo-600 dark:border-l-[#B7FF3C] [data-theme='graphite']_:border-l-[#3A82FF]"
                          : "bg-transparent hover:bg-gray-50 dark:hover:bg-[#18221A] [data-theme='graphite']_:hover:bg-[#1D2938] border-l-[3px] border-l-transparent"
                      )}
                    >
                      {/* Avatar */}
                      <div
                        className={cn(
                          "shrink-0 size-8 rounded-full flex items-center justify-center text-[11px] font-bold",
                          isSelected
                            ? "bg-gradient-to-br from-indigo-500 to-purple-600 text-white dark:bg-[#B7FF3C] dark:text-[#090C0A] [data-theme='graphite']_:bg-[#3A82FF] [data-theme='graphite']_:text-white"
                            : "bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-600 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC]"
                        )}
                      >
                        {`${client.firstName[0] ?? ''}${client.lastName[0] ?? ''}`.toUpperCase()}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <p className="m-0 text-sm font-semibold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] truncate">
                          {client.firstName} {client.lastName}
                        </p>
                        <p className="m-0 text-xs text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] font-mono">
                          {client.nationalId}{client.phone ? ` · ${client.phone}` : ''}
                        </p>
                      </div>

                      {isSelected && (
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          className="shrink-0 text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Count & Quick Add Action */}
            <div className="px-3.5 py-2.5 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/60 dark:bg-[#18221A] [data-theme='graphite']_:bg-[#111820] text-[11px] text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center justify-between">
              <span>
                {filtered.length} of {allClients.length} clients
              </span>
              <button
                type="button"
                onClick={() => handleOpenModal(query)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:underline cursor-pointer border-none bg-transparent p-0"
              >
                <Plus size={13} strokeWidth={2.5} />
                <span>Add Client</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Theme-compatible Quick Add Client Modal */}
      <QuickAddClientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onClientCreated={handleClientCreated}
        initialQuery={query}
      />
    </>
  );
}
