'use client';

import React, { useState, useEffect } from 'react';
import CustomModal from '@/components/ui/CustomModal';
import VehicleSearchSelect, { type Vehicle as SearchVehicle } from '@/components/VehicleSearchSelect';
import type { Vehicle } from '@/src/types/database.types';
import { formatKes, formatLowerCc } from '@/lib/kasuku-utils';
import { Car, Check, Fuel, Gauge, Palette, Calendar, Hash } from 'lucide-react';

interface KasukuVehicleSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
  selectedVehicle: Vehicle | null;
  onConfirmSelect: (vehicle: Vehicle) => void;
}

const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  in_stock: {
    label: 'In Stock',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  reserved: {
    label: 'Reserved',
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  financed: {
    label: 'Financed',
    className: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  cash_sale: {
    label: 'Cash Sale',
    className: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
  repossessed: {
    label: 'Repossessed',
    className: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  },
};

export default function KasukuVehicleSelectModal({
  isOpen,
  onClose,
  vehicles,
  selectedVehicle,
  onConfirmSelect,
}: KasukuVehicleSelectModalProps) {
  const [candidate, setCandidate] = useState<Vehicle | null>(selectedVehicle);

  useEffect(() => {
    if (isOpen) {
      setCandidate(selectedVehicle);
    }
  }, [isOpen, selectedVehicle]);

  const handleSearchSelect = (v: SearchVehicle | null) => {
    if (!v) {
      setCandidate(null);
      return;
    }
    const full = vehicles.find((item) => item.id === v.id) ?? null;
    setCandidate(full);
  };

  const searchOptions: SearchVehicle[] = vehicles.map((v) => ({
    id: v.id,
    registration_no: v.registration_no,
    make_model: v.make_model,
    sale_price: v.sale_price,
  }));

  const candidateSearchValue: SearchVehicle | null = candidate
    ? {
        id: candidate.id,
        registration_no: candidate.registration_no,
        make_model: candidate.make_model,
        sale_price: candidate.sale_price,
      }
    : null;

  const badge = candidate ? STATUS_BADGE_MAP[candidate.status] : null;
  const thumb = candidate?.images?.[0] || null;

  return (
    <CustomModal
      isOpen={isOpen}
      onClose={onClose}
      title="Select Inventory Vehicle"
      width={600}
      overflow="visible"
    >
      <div className="space-y-5">
        <p className="text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
          Search existing DMS inventory by registration plate, make, or model to populate the purchase agreement.
        </p>

        {/* Reuse existing DMS VehicleSearchSelect component */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE] mb-1.5">
            Search Inventory ({vehicles.length} vehicles)
          </label>
          <VehicleSearchSelect
            vehicles={searchOptions}
            selectedVehicle={candidateSearchValue}
            onSelect={handleSearchSelect}
            placeholder="Search registration number, make or model..."
          />
        </div>

        {/* Selected Vehicle Particulars Preview */}
        {candidate ? (
          <div className="rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/70 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-4 space-y-3">
            <div className="flex items-start gap-3.5">
              <div className="w-20 h-16 rounded-lg overflow-hidden bg-gray-200 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1E2B3A] shrink-0 flex items-center justify-center border border-gray-200 dark:border-[#29352D]">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={candidate.make_model}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Car className="size-6 text-gray-400" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white truncate">
                    {candidate.make_model}
                  </h4>
                  {badge && (
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono font-semibold text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] mt-0.5">
                  {candidate.registration_no || 'No Registration'}
                </p>
                <p className="text-xs font-bold text-gray-800 dark:text-gray-200 mt-1">
                  Listed Sale Price: {formatKes(Number(candidate.sale_price) || 0, false)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-gray-200/80 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] text-[11px] text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
              <div className="flex items-center gap-1.5">
                <Calendar className="size-3.5 shrink-0 opacity-70" />
                <span>Year: {candidate.year || 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Palette className="size-3.5 shrink-0 opacity-70" />
                <span>Color: {candidate.color || 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Fuel className="size-3.5 shrink-0 opacity-70" />
                <span>Fuel: {candidate.fuel_type || 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Gauge className="size-3.5 shrink-0 opacity-70" />
                <span>
                  {candidate.mileage ? `${Number(candidate.mileage).toLocaleString()} km` : 'Mileage N/A'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 col-span-2">
                <Hash className="size-3.5 shrink-0 opacity-70" />
                <span className="truncate font-mono">
                  Chassis: {candidate.chassis_no || 'N/A'}
                  {candidate.engine_capacity ? ` · ${formatLowerCc(candidate.engine_capacity)}` : ''}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] p-6 text-center text-xs text-gray-400 dark:text-[#A1ADA4]">
            Choose a vehicle from the search dropdown above to preview its particulars.
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-4 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!candidate}
            onClick={() => {
              if (candidate) {
                onConfirmSelect(candidate);
                onClose();
              }
            }}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check className="size-3.5" />
            {selectedVehicle ? 'Replace Selected Vehicle' : 'Use Selected Vehicle'}
          </button>
        </div>
      </div>
    </CustomModal>
  );
}
