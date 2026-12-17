'use client';

import React, { useState } from 'react';
import type { Vehicle } from '@/src/types/database.types';
import {
  type KasukuAgreementState,
  type KasukuFinancialSummary,
  type KasukuPaymentMethod,
  formatKes,
  formatLowerCc,
} from '@/lib/kasuku-utils';
import { CONTRACT_TERMS_AND_CONDITIONS, parseMakeModel } from '@/lib/contract-utils';
import {
  Car,
  User,
  Building2,
  Banknote,
  FileText,
  Scale,
  Plus,
  Trash2,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface KasukuConfigPanelProps {
  state: KasukuAgreementState;
  selectedVehicle: Vehicle | null;
  financials: KasukuFinancialSummary;
  onChange: <K extends keyof KasukuAgreementState>(key: K, value: KasukuAgreementState[K]) => void;
  onOpenVehicleModal: () => void;
}

const inputCls =
  'w-full rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme=\'graphite\']_:border-[#293647] bg-white dark:bg-[#101612] [data-theme=\'graphite\']_:bg-[#111821] px-3 py-2 text-xs text-gray-900 dark:text-[#F4F7F4] [data-theme=\'graphite\']_:text-white placeholder:text-gray-400 dark:placeholder:text-[#5d6f62] focus:outline-none focus:border-amber-500 dark:focus:border-[#B7FF3C] [data-theme=\'graphite\']_:focus:border-[#3A82FF] transition-colors';

const labelCls =
  'block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme=\'graphite\']_:text-[#8E9CAE] mb-1';

function SectionCard({
  title,
  icon: Icon,
  defaultOpen = true,
  badge,
  children,
}: {
  title: string;
  icon: React.ElementType;
  defaultOpen?: boolean;
  badge?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left border-b border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] hover:bg-gray-50/60 dark:hover:bg-[#18221A] [data-theme='graphite']_:hover:bg-[#1B2634] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-7 rounded-lg bg-amber-500/10 dark:bg-[#B7FF3C]/10 [data-theme='graphite']_:bg-[#3A82FF]/15 text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] flex items-center justify-center shrink-0">
            <Icon className="size-3.5" />
          </div>
          <span className="text-xs font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white tracking-tight truncate">
            {title}
          </span>
          {badge && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1E2B3A] text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
              {badge}
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="size-4 text-gray-400 shrink-0" />
        ) : (
          <ChevronDown className="size-4 text-gray-400 shrink-0" />
        )}
      </button>
      {open && <div className="p-4 space-y-3.5">{children}</div>}
    </div>
  );
}

export default function KasukuConfigPanel({
  state,
  selectedVehicle,
  financials,
  onChange,
  onOpenVehicleModal,
}: KasukuConfigPanelProps) {
  const parsed = selectedVehicle
    ? parseMakeModel(selectedVehicle.make_model, selectedVehicle.color)
    : null;
  const thumb = selectedVehicle?.images?.[0] || null;

  const handleNumberChange = (
    key: 'purchasePrice' | 'depositAmount' | 'additionalCharges' | 'discountAmount',
    raw: string
  ) => {
    if (raw.trim() === '') {
      onChange(key, 0);
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    onChange(key, num);
  };

  const handleTermEdit = (index: number, val: string) => {
    const next = [...state.termsAndConditions];
    next[index] = val;
    onChange('termsAndConditions', next);
  };

  const handleAddTerm = () => {
    onChange('termsAndConditions', [...state.termsAndConditions, '']);
  };

  const handleRemoveTerm = (index: number) => {
    const next = state.termsAndConditions.filter((_, i) => i !== index);
    onChange('termsAndConditions', next);
  };

  const handleResetTerms = () => {
    onChange('termsAndConditions', [...CONTRACT_TERMS_AND_CONDITIONS]);
  };

  return (
    <div className="space-y-4">
      {/* A. VEHICLE INFORMATION */}
      <SectionCard title="A. Vehicle Information" icon={Car} defaultOpen={true}>
        {selectedVehicle ? (
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/70 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-3">
              <div className="w-16 h-14 rounded-lg overflow-hidden bg-gray-200 dark:bg-[#1D2920] shrink-0 flex items-center justify-center">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={selectedVehicle.make_model}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Car className="size-5 text-gray-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white truncate">
                  {parsed ? `${parsed.make} ${parsed.model}`.trim() : selectedVehicle.make_model}
                </p>
                <p className="text-[11px] font-mono font-semibold text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
                  {selectedVehicle.registration_no || 'Pending Reg'}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
                  <span>Year: {selectedVehicle.year || 'N/A'}</span>
                  <span>Chassis: {selectedVehicle.chassis_no || 'N/A'}</span>
                  {selectedVehicle.engine_capacity && (
                    <span>{formatLowerCc(selectedVehicle.engine_capacity)}</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenVehicleModal}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] px-3 py-2 text-xs font-semibold text-gray-700 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white hover:bg-gray-50 dark:hover:bg-[#18221A] [data-theme='graphite']_:hover:bg-[#1E2B3A] transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3.5" />
              Change Vehicle
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] p-4 text-center space-y-2.5">
            <Car className="size-6 text-gray-400 mx-auto" />
            <p className="text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
              No vehicle selected yet. Select a vehicle from DMS inventory to populate particulars.
            </p>
            <button
              type="button"
              onClick={onOpenVehicleModal}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl"
            >
              <Car className="size-3.5" />
              Select Vehicle
            </button>
          </div>
        )}
      </SectionCard>

      {/* B. BUYER INFORMATION */}
      <SectionCard title="B. Buyer Information" icon={User} defaultOpen={true}>
        {/* Individual vs Company Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821]">
          <button
            type="button"
            onClick={() => onChange('buyerType', 'individual')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              state.buyerType === 'individual'
                ? 'bg-white dark:bg-[#1D2920] [data-theme=\'graphite\']_:bg-[#1E2B3A] text-gray-900 dark:text-[#F4F7F4] [data-theme=\'graphite\']_:text-white shadow-xs'
                : 'text-gray-500 dark:text-[#A1ADA4]'
            )}
          >
            <User className="size-3.5" />
            Individual
          </button>
          <button
            type="button"
            onClick={() => onChange('buyerType', 'company')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              state.buyerType === 'company'
                ? 'bg-white dark:bg-[#1D2920] [data-theme=\'graphite\']_:bg-[#1E2B3A] text-gray-900 dark:text-[#F4F7F4] [data-theme=\'graphite\']_:text-white shadow-xs'
                : 'text-gray-500 dark:text-[#A1ADA4]'
            )}
          >
            <Building2 className="size-3.5" />
            Company
          </button>
        </div>

        <div>
          <label className={labelCls}>
            {state.buyerType === 'company' ? 'Company / Entity Name *' : 'Full Name *'}
          </label>
          <input
            type="text"
            value={state.buyerName}
            onChange={(e) => onChange('buyerName', e.target.value)}
            placeholder={state.buyerType === 'company' ? 'e.g. Acme Logistics Ltd' : 'e.g. John Kamau Mwangi'}
            className={inputCls}
          />
        </div>

        {state.buyerType === 'company' && (
          <div>
            <label className={labelCls}>Authorized Representative</label>
            <input
              type="text"
              value={state.buyerCompanyContact}
              onChange={(e) => onChange('buyerCompanyContact', e.target.value)}
              placeholder="e.g. Jane Wanjiku (Director)"
              className={inputCls}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>
              {state.buyerType === 'company' ? 'Incorporation / KRA PIN' : 'National ID / Passport'}
            </label>
            <input
              type="text"
              value={state.buyerIdNumber}
              onChange={(e) => onChange('buyerIdNumber', e.target.value)}
              placeholder={state.buyerType === 'company' ? 'P051...' : 'e.g. 28491023'}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Phone Number</label>
            <input
              type="tel"
              value={state.buyerPhone}
              onChange={(e) => onChange('buyerPhone', e.target.value)}
              placeholder="e.g. 0712 345 678"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Physical Address</label>
            <input
              type="text"
              value={state.buyerPhysicalAddress}
              onChange={(e) => onChange('buyerPhysicalAddress', e.target.value)}
              placeholder="e.g. Milimani, Kisumu"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Postal Address (P.O. Box)</label>
            <input
              type="text"
              value={state.buyerPostalAddress}
              onChange={(e) => onChange('buyerPostalAddress', e.target.value)}
              placeholder="e.g. P.O. Box 123 - 40100"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Email Address</label>
            <input
              type="email"
              value={state.buyerEmail}
              onChange={(e) => onChange('buyerEmail', e.target.value)}
              placeholder="buyer@example.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>
              {state.buyerType === 'company' ? 'Business Sector' : 'Occupation'}
            </label>
            <input
              type="text"
              value={state.buyerOccupation}
              onChange={(e) => onChange('buyerOccupation', e.target.value)}
              placeholder="e.g. Business"
              className={inputCls}
            />
          </div>
        </div>
      </SectionCard>

      {/* C. PURCHASE FINANCIAL DETAILS */}
      <SectionCard title="C. Purchase Financial Details" icon={Banknote} defaultOpen={true}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Vehicle Purchase Price (KES)</label>
            <input
              type="number"
              min={0}
              step="1000"
              value={state.purchasePrice || ''}
              onChange={(e) => handleNumberChange('purchasePrice', e.target.value)}
              placeholder="0"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Deposit Paid (KES)</label>
            <input
              type="number"
              min={0}
              step="1000"
              value={state.depositAmount || ''}
              onChange={(e) => handleNumberChange('depositAmount', e.target.value)}
              placeholder="0"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Additional Charges (KES)</label>
            <input
              type="number"
              min={0}
              step="500"
              value={state.additionalCharges || ''}
              onChange={(e) => handleNumberChange('additionalCharges', e.target.value)}
              placeholder="0"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Discount (KES)</label>
            <input
              type="number"
              min={0}
              step="500"
              value={state.discountAmount || ''}
              onChange={(e) => handleNumberChange('discountAmount', e.target.value)}
              placeholder="0"
              className={inputCls}
            />
          </div>
        </div>

        {/* Car Tracker (Additional Charge) Option */}
        <div className="rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/70 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-3 space-y-2.5">
          <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
            <span className="text-xs font-bold text-gray-800 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white">
              Include Car Tracker (Additional Charge)
            </span>
            <input
              type="checkbox"
              checked={Boolean(state.includeTracker)}
              onChange={(e) => {
                const checked = e.target.checked;
                onChange('includeTracker', checked);
                if (!checked) {
                  onChange('trackerFee', 0);
                }
              }}
              className="size-4 accent-amber-500 cursor-pointer rounded"
            />
          </label>
          {state.includeTracker && (
            <div>
              <label className={labelCls}>Car Tracker Fee (KES)</label>
              <input
                type="number"
                min={0}
                step="500"
                value={state.trackerFee || ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  const val = raw.trim() === '' ? 0 : Math.max(0, Number(raw) || 0);
                  onChange('trackerFee', val);
                }}
                placeholder="e.g. 25000"
                className={inputCls}
              />
            </div>
          )}
        </div>

        {/* Live Calculated Financial Summary */}
        <div className="rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
            <span>Gross Total (Price + Charges)</span>
            <span className="font-mono font-semibold">{formatKes(financials.grossTotal)}</span>
          </div>
          <div className="flex justify-between text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
            <span>Net Payable (After Discount)</span>
            <span className="font-mono font-semibold">{formatKes(financials.netPayable)}</span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] font-bold text-gray-900 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
            <span>Outstanding Balance</span>
            <span className="font-mono">{formatKes(financials.outstandingBalance)}</span>
          </div>
        </div>

        {!financials.isValid && (
          <div className="rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 p-2.5 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              {financials.validationErrors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              value={state.paymentMethod}
              onChange={(e) => onChange('paymentMethod', e.target.value as KasukuPaymentMethod)}
              className={inputCls}
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="mpesa">M-Pesa</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
              <option value="hire_purchase">Hire Purchase / Instalments</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Payment Due Date</label>
            <input
              type="date"
              value={state.paymentDueDate}
              onChange={(e) => onChange('paymentDueDate', e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Payment Terms</label>
          <input
            type="text"
            value={state.paymentTerms}
            onChange={(e) => onChange('paymentTerms', e.target.value)}
            placeholder="e.g. Full settlement prior to release..."
            className={inputCls}
          />
        </div>

        {(state.paymentMethod === 'hire_purchase' || financials.outstandingBalance > 0) && (
          <div>
            <label className={labelCls}>Instalment Details (Optional)</label>
            <textarea
              rows={2}
              value={state.instalmentDetails}
              onChange={(e) => onChange('instalmentDetails', e.target.value)}
              placeholder="e.g. 6 monthly instalments of KES 150,000 due on the 5th of each month."
              className={inputCls}
            />
          </div>
        )}
      </SectionCard>

      {/* D. AGREEMENT INFORMATION */}
      <SectionCard title="D. Agreement & Parties Info" icon={FileText} defaultOpen={false}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Agreement Ref No.</label>
            <input
              type="text"
              value={state.agreementNo}
              onChange={(e) => onChange('agreementNo', e.target.value.toUpperCase())}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Agreement Date</label>
            <input
              type="date"
              value={state.agreementDate}
              onChange={(e) => onChange('agreementDate', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Place of Agreement</label>
            <input
              type="text"
              value={state.agreementPlace}
              onChange={(e) => onChange('agreementPlace', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Seller Entity</label>
            <input
              type="text"
              value={state.sellerName}
              onChange={(e) => onChange('sellerName', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Authorized Representative</label>
            <input
              type="text"
              value={state.sellerRepresentative}
              onChange={(e) => onChange('sellerRepresentative', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Representative Phone</label>
            <input
              type="text"
              value={state.sellerPhone}
              onChange={(e) => onChange('sellerPhone', e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4]">
            Witness Details (Optional)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={state.buyerWitnessName}
              onChange={(e) => onChange('buyerWitnessName', e.target.value)}
              placeholder="Buyer Witness Name"
              className={inputCls}
            />
            <input
              type="text"
              value={state.buyerWitnessId}
              onChange={(e) => onChange('buyerWitnessId', e.target.value)}
              placeholder="Buyer Witness ID No."
              className={inputCls}
            />
            <input
              type="text"
              value={state.buyerWitnessPhone}
              onChange={(e) => onChange('buyerWitnessPhone', e.target.value)}
              placeholder="Buyer Witness Phone"
              className={inputCls}
            />
            <input
              type="text"
              value={state.sellerWitnessName}
              onChange={(e) => onChange('sellerWitnessName', e.target.value)}
              placeholder="Seller Witness Name"
              className={inputCls}
            />
            <input
              type="text"
              value={state.sellerWitnessId}
              onChange={(e) => onChange('sellerWitnessId', e.target.value)}
              placeholder="Seller Witness ID No."
              className={inputCls}
            />
            <input
              type="text"
              value={state.sellerWitnessPhone}
              onChange={(e) => onChange('sellerWitnessPhone', e.target.value)}
              placeholder="Seller Witness Phone"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Custom Notes / Special Conditions</label>
          <textarea
            rows={3}
            value={state.customNotes}
            onChange={(e) => onChange('customNotes', e.target.value)}
            placeholder="Enter any special conditions, handover accessories, or agreed remarks..."
            className={inputCls}
          />
        </div>
      </SectionCard>

      {/* E. TERMS AND CONDITIONS */}
      <SectionCard
        title="E. Terms & Conditions"
        icon={Scale}
        defaultOpen={false}
        badge={`${state.termsAndConditions.length} clauses`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-[#A1ADA4]">
          <span>Standard agreement clauses (editable per agreement):</span>
          <button
            type="button"
            onClick={handleResetTerms}
            className="inline-flex items-center gap-1 text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] font-semibold hover:underline cursor-pointer"
          >
            <RotateCcw className="size-3" />
            Reset
          </button>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {state.termsAndConditions.map((clause, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-[11px] font-bold text-gray-400 pt-2 w-5 shrink-0">
                {idx + 1}.
              </span>
              <textarea
                rows={2}
                value={clause}
                onChange={(e) => handleTermEdit(idx, e.target.value)}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => handleRemoveTerm(idx)}
                title="Remove clause"
                className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0 mt-1"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleAddTerm}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] py-2 text-xs font-semibold text-gray-600 dark:text-[#A1ADA4] hover:border-amber-500 dark:hover:border-[#B7FF3C] transition-colors cursor-pointer"
        >
          <Plus className="size-3.5" />
          Add Clause
        </button>
      </SectionCard>
    </div>
  );
}
