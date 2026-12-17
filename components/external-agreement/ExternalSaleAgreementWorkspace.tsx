'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { Vehicle } from '@/src/types/database.types';
import ExternalSaleAgreementPreview, {
  type ExternalSaleAgreementState,
  createInitialExternalSaleState,
} from './ExternalSaleAgreementPreview';
import KasukuVehicleSelectModal from '@/components/kasuku/KasukuVehicleSelectModal';
import UnsavedChangesModal from '@/components/ui/UnsavedChangesModal';
import { CONTRACT_TERMS_AND_CONDITIONS, parseMakeModel } from '@/lib/contract-utils';
import { formatKes, formatLowerCc } from '@/lib/kasuku-utils';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  Car,
  User,
  UserCheck,
  Banknote,
  FileText,
  Scale,
  Printer,
  Download,
  FilePlus2,
  SlidersHorizontal,
  Loader2,
  ZoomIn,
  ZoomOut,
  Plus,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface ExternalSaleAgreementWorkspaceProps {
  vehicles: Vehicle[];
}

const inputCls =
  "w-full rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] px-3 py-2 text-xs text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white placeholder:text-gray-400 dark:placeholder:text-[#5d6f62] focus:outline-none focus:border-amber-500 dark:focus:border-[#B7FF3C] [data-theme='graphite']_:focus:border-[#3A82FF] transition-colors";

const labelCls =
  "block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE] mb-1";

function SectionCard({
  title,
  icon: Icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: React.ElementType;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left border-b border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] hover:bg-gray-50/60 dark:hover:bg-[#18221A] [data-theme='graphite']_:hover:bg-[#1B2634] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-7 rounded-lg bg-amber-500/10 dark:bg-[#B7FF3C]/10 [data-theme='graphite']_:bg-[#3A82FF]/15 text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] flex items-center justify-center shrink-0">
            <Icon className="size-3.5" />
          </div>
          <span className="text-xs font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white tracking-tight truncate">
            {title}
          </span>
        </div>
        {open ? (
          <ChevronUp className="size-4 text-gray-400 shrink-0" />
        ) : (
          <ChevronDown className="size-4 text-gray-400 shrink-0" />
        )}
      </button>
      {open && <div className="p-4 space-y-3">{children}</div>}
    </div>
  );
}

export default function ExternalSaleAgreementWorkspace({
  vehicles,
}: ExternalSaleAgreementWorkspaceProps) {
  const [state, setState] = useState<ExternalSaleAgreementState>(() =>
    createInitialExternalSaleState()
  );
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [isUnsavedModalOpen, setIsUnsavedModalOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'config' | 'preview'>('config');
  const [zoom, setZoom] = useState(1);
  const [autoScale, setAutoScale] = useState(1);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const previewWrapperRef = useRef<HTMLDivElement>(null);
  const pagesStackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateScale = () => {
      if (!previewWrapperRef.current) return;
      const availableWidth = previewWrapperRef.current.clientWidth - 24;
      const a4WidthPx = 794;
      if (availableWidth > 0 && availableWidth < a4WidthPx) {
        setAutoScale(Math.max(0.4, availableWidth / a4WidthPx));
      } else {
        setAutoScale(1);
      }
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [mobileTab]);

  const effectiveZoom = Math.min(1.25, Math.max(0.4, autoScale * zoom));

  const updateField = <K extends keyof ExternalSaleAgreementState>(
    key: K,
    value: ExternalSaleAgreementState[K]
  ) => {
    setState((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handlePrefillFromInventory = (veh: Vehicle) => {
    setSelectedVehicle(veh);
    const parsed = parseMakeModel(veh.make_model, veh.color);
    setState((prev) => ({
      ...prev,
      make: parsed.make === 'N/A' ? '' : parsed.make,
      model: parsed.model === 'N/A' || parsed.model === '-' ? '' : parsed.model,
      regNo: veh.registration_no || '',
      fuel: (veh.fuel_type || 'PETROL').toUpperCase(),
      chassisNo: veh.chassis_no || '',
      color: veh.color || '',
      engineNo: veh.engine_no || '',
      ratingCC: formatLowerCc(veh.engine_capacity),
      vehiclePrice: Number(veh.sale_price) || prev.vehiclePrice || 0,
    }));
    setIsDirty(true);
    toast.success(`Vehicle particulars filled from ${veh.registration_no}`);
  };

  const activeTrackerFee = state.includeTracker ? Math.max(0, Number(state.trackerFee) || 0) : 0;
  const totalAddCharges = activeTrackerFee + Math.max(0, Number(state.otherCharges) || 0);
  const netBalance = Math.max(
    0,
    (Number(state.vehiclePrice) || 0) + totalAddCharges - (Number(state.deposit) || 0)
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!pagesStackRef.current) return;
    setIsExportingPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);

      const pageElements = Array.from(
        pagesStackRef.current.querySelectorAll<HTMLElement>('.external-a4-page')
      );
      if (pageElements.length === 0) {
        throw new Error('Agreement pages could not be located.');
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      for (let i = 0; i < pageElements.length; i++) {
        const canvas = await html2canvas(pageElements[i], {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      }

      const safePart = (state.buyerName || state.regNo || 'External')
        .trim()
        .replace(/[^a-zA-Z0-9\s-]/g, '')
        .replace(/\s+/g, ' ');
      pdf.save(`${safePart} - Motor Vehicle Sale Agreement.pdf`);
      toast.success('External Sale Agreement PDF downloaded.');
    } catch (err: any) {
      console.error('[ExternalSaleAgreement PDF] Error:', err);
      toast.error(err?.message || 'Failed to generate PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const resetAll = () => {
    setSelectedVehicle(null);
    setState(createInitialExternalSaleState());
    setIsDirty(false);
    setIsUnsavedModalOpen(false);
    toast.info('Cleared external sale agreement.');
  };

  return (
    <div className="flex flex-col gap-4 w-full min-h-[calc(100vh-4rem)]">
      {/* TOP TOOLBAR */}
      <header className="no-print rounded-2xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] px-4 py-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-amber-500/15 dark:bg-[#B7FF3C]/15 [data-theme='graphite']_:bg-[#3A82FF]/15 text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] flex items-center justify-center shrink-0">
              <FileText className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white m-0">
                  External Sale Agreement
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1E2B3A] text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
                  Unbranded · No Logo / Letterhead / Watermark
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE] truncate">
                Generate a plain legal motor vehicle sale agreement between external parties.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsVehicleModalOpen(true)}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
            >
              <Car className="size-3.5" />
              Fill from Yard Stock
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
            >
              <Printer className="size-3.5" />
              Print
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl"
            >
              {isExportingPdf ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              Download PDF
            </button>

            <button
              type="button"
              onClick={() => (isDirty ? setIsUnsavedModalOpen(true) : resetAll())}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl text-gray-600 dark:text-[#A1ADA4] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1E2B3A] transition-colors cursor-pointer"
            >
              <FilePlus2 className="size-3.5" />
              Clear
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE SWITCHER */}
      <div className="no-print flex lg:hidden rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] p-1">
        <button
          type="button"
          onClick={() => setMobileTab('config')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
            mobileTab === 'config'
              ? "bg-amber-500 text-white dark:bg-[#B7FF3C] dark:text-[#090C0A] [data-theme='graphite']_:bg-[#3A82FF] [data-theme='graphite']_:text-white"
              : 'text-gray-600 dark:text-[#A1ADA4]'
          )}
        >
          <SlidersHorizontal className="size-3.5" />
          Configure Agreement
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
            mobileTab === 'preview'
              ? "bg-amber-500 text-white dark:bg-[#B7FF3C] dark:text-[#090C0A] [data-theme='graphite']_:bg-[#3A82FF] [data-theme='graphite']_:text-white"
              : 'text-gray-600 dark:text-[#A1ADA4]'
          )}
        >
          <FileText className="size-3.5" />
          Live Preview
        </button>
      </div>

      {/* MAIN SPLIT WORKSPACE */}
      <div className="flex flex-col lg:flex-row gap-6 items-start flex-1 print:block">
        {/* LEFT CONFIG PANEL (~35%) */}
        <aside
          className={cn(
            'no-print w-full lg:w-[35%] lg:min-w-[340px] lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto space-y-4 pr-0 lg:pr-1',
            mobileTab !== 'config' && 'hidden lg:block'
          )}
        >
          {/* A. VEHICLE DETAILS */}
          <SectionCard title="A. Vehicle Details" icon={Car} defaultOpen={true}>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Make</label>
                <input
                  type="text"
                  value={state.make}
                  onChange={(e) => updateField('make', e.target.value)}
                  placeholder="e.g. TOYOTA"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Model</label>
                <input
                  type="text"
                  value={state.model}
                  onChange={(e) => updateField('model', e.target.value)}
                  placeholder="e.g. HARRIER"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Reg No.</label>
                <input
                  type="text"
                  value={state.regNo}
                  onChange={(e) => updateField('regNo', e.target.value)}
                  placeholder="e.g. KDA 123A"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Fuel</label>
                <input
                  type="text"
                  value={state.fuel}
                  onChange={(e) => updateField('fuel', e.target.value)}
                  placeholder="PETROL"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Chassis No.</label>
                <input
                  type="text"
                  value={state.chassisNo}
                  onChange={(e) => updateField('chassisNo', e.target.value)}
                  placeholder="Chassis / VIN"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Color</label>
                <input
                  type="text"
                  value={state.color}
                  onChange={(e) => updateField('color', e.target.value)}
                  placeholder="e.g. PEARL WHITE"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Engine No.</label>
                <input
                  type="text"
                  value={state.engineNo}
                  onChange={(e) => updateField('engineNo', e.target.value)}
                  placeholder="Engine No."
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Rating, cc</label>
                <input
                  type="text"
                  value={state.ratingCC}
                  onChange={(e) => updateField('ratingCC', e.target.value.toLowerCase())}
                  placeholder="e.g. 1990cc"
                  className={inputCls}
                />
              </div>
            </div>
          </SectionCard>

          {/* B. SELLER DETAILS */}
          <SectionCard title="B. Seller (Vendor) Details" icon={UserCheck} defaultOpen={true}>
            <div>
              <label className={labelCls}>Seller Full Name</label>
              <input
                type="text"
                value={state.sellerName}
                onChange={(e) => updateField('sellerName', e.target.value)}
                placeholder="External seller's full name"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>ID / Passport No.</label>
                <input
                  type="text"
                  value={state.sellerIdNumber}
                  onChange={(e) => updateField('sellerIdNumber', e.target.value)}
                  placeholder="ID Number"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number</label>
                <input
                  type="tel"
                  value={state.sellerPhone}
                  onChange={(e) => updateField('sellerPhone', e.target.value)}
                  placeholder="07..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>P.O. Box</label>
                <input
                  type="text"
                  value={state.sellerPoBox}
                  onChange={(e) => updateField('sellerPoBox', e.target.value)}
                  placeholder="P.O. Box"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Physical Address</label>
                <input
                  type="text"
                  value={state.sellerAddress}
                  onChange={(e) => updateField('sellerAddress', e.target.value)}
                  placeholder="Physical Address"
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Occupation</label>
              <input
                type="text"
                value={state.sellerOccupation}
                onChange={(e) => updateField('sellerOccupation', e.target.value)}
                placeholder="BUSINESS"
                className={inputCls}
              />
            </div>
          </SectionCard>

          {/* C. BUYER DETAILS */}
          <SectionCard title="C. Buyer (Purchaser) Details" icon={User} defaultOpen={true}>
            <div>
              <label className={labelCls}>Buyer Full Name</label>
              <input
                type="text"
                value={state.buyerName}
                onChange={(e) => updateField('buyerName', e.target.value)}
                placeholder="Buyer's full name"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>ID / Passport No.</label>
                <input
                  type="text"
                  value={state.buyerIdNumber}
                  onChange={(e) => updateField('buyerIdNumber', e.target.value)}
                  placeholder="ID Number"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number</label>
                <input
                  type="tel"
                  value={state.buyerPhone}
                  onChange={(e) => updateField('buyerPhone', e.target.value)}
                  placeholder="07..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>P.O. Box</label>
                <input
                  type="text"
                  value={state.buyerPoBox}
                  onChange={(e) => updateField('buyerPoBox', e.target.value)}
                  placeholder="P.O. Box"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Physical Address</label>
                <input
                  type="text"
                  value={state.buyerAddress}
                  onChange={(e) => updateField('buyerAddress', e.target.value)}
                  placeholder="Physical Address"
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Occupation</label>
              <input
                type="text"
                value={state.buyerOccupation}
                onChange={(e) => updateField('buyerOccupation', e.target.value)}
                placeholder="BUSINESS"
                className={inputCls}
              />
            </div>
          </SectionCard>

          {/* D. PAYMENT CONDITIONS */}
          <SectionCard title="D. Payment Conditions" icon={Banknote} defaultOpen={true}>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Vehicle Price (KES)</label>
                <input
                  type="number"
                  min={0}
                  value={state.vehiclePrice || ''}
                  onChange={(e) => updateField('vehiclePrice', Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Deposit Paid (KES)</label>
                <input
                  type="number"
                  min={0}
                  value={state.deposit || ''}
                  onChange={(e) => updateField('deposit', Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Car Tracker Additional Charge Option */}
            <div className="rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/70 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-3 space-y-2.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                <span className="text-xs font-bold text-gray-800 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white">
                  Include Car Tracker (Additional Charge)
                </span>
                <input
                  type="checkbox"
                  checked={state.includeTracker}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    updateField('includeTracker', checked);
                    if (!checked) updateField('trackerFee', 0);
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
                    value={state.trackerFee || ''}
                    onChange={(e) => updateField('trackerFee', Math.max(0, Number(e.target.value) || 0))}
                    placeholder="e.g. 25000"
                    className={inputCls}
                  />
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>Other Additional Charges (KES)</label>
              <input
                type="number"
                min={0}
                value={state.otherCharges || ''}
                onChange={(e) => updateField('otherCharges', Math.max(0, Number(e.target.value) || 0))}
                placeholder="0"
                className={inputCls}
              />
            </div>

            <div className="rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-3 flex items-center justify-between text-xs font-bold">
              <span className="text-gray-700 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white">
                Calculated Balance
              </span>
              <span className="font-mono text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
                {formatKes(netBalance)}
              </span>
            </div>

            {netBalance > 0 && (
              <div className="rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] p-3 space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                  <span className="text-xs font-semibold text-gray-800 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white">
                    Include Installment Schedule Page
                  </span>
                  <input
                    type="checkbox"
                    checked={state.includeInstallmentPage}
                    onChange={(e) => updateField('includeInstallmentPage', e.target.checked)}
                    className="size-4 accent-amber-500 cursor-pointer"
                  />
                </label>
                {state.includeInstallmentPage && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>Months</label>
                      <input
                        type="number"
                        min={1}
                        max={38}
                        value={state.installmentMonths}
                        onChange={(e) =>
                          updateField('installmentMonths', Math.max(1, Number(e.target.value) || 1))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Start Date</label>
                      <input
                        type="date"
                        value={state.installmentStartDate}
                        onChange={(e) => updateField('installmentStartDate', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* E. DATE, WITNESSES & NOTES */}
          <SectionCard title="E. Date, Witnesses & Notes" icon={FileText} defaultOpen={false}>
            <div>
              <label className={labelCls}>Agreement Date</label>
              <input
                type="date"
                value={state.agreementDate}
                onChange={(e) => updateField('agreementDate', e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4]">
                Witnesses
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={state.sellerWitnessName}
                  onChange={(e) => updateField('sellerWitnessName', e.target.value)}
                  placeholder="Seller Witness Name"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={state.sellerWitnessId}
                  onChange={(e) => updateField('sellerWitnessId', e.target.value)}
                  placeholder="Seller Witness ID"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={state.sellerWitnessPhone}
                  onChange={(e) => updateField('sellerWitnessPhone', e.target.value)}
                  placeholder="Seller Witness Phone"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={state.buyerWitnessName}
                  onChange={(e) => updateField('buyerWitnessName', e.target.value)}
                  placeholder="Buyer Witness Name"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={state.buyerWitnessId}
                  onChange={(e) => updateField('buyerWitnessId', e.target.value)}
                  placeholder="Buyer Witness ID"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={state.buyerWitnessPhone}
                  onChange={(e) => updateField('buyerWitnessPhone', e.target.value)}
                  placeholder="Buyer Witness Phone"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Special Notes</label>
              <textarea
                rows={3}
                value={state.customNotes}
                onChange={(e) => updateField('customNotes', e.target.value)}
                placeholder="Optional agreed conditions or handover remarks..."
                className={inputCls}
              />
            </div>
          </SectionCard>

          {/* F. TERMS & CONDITIONS */}
          <SectionCard title="F. Terms & Conditions" icon={Scale} defaultOpen={false}>
            <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-[#A1ADA4]">
              <span>Neutral Vendor / Purchaser clauses:</span>
              <button
                type="button"
                onClick={() => updateField('termsAndConditions', [...CONTRACT_TERMS_AND_CONDITIONS])}
                className="inline-flex items-center gap-1 text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] font-semibold hover:underline cursor-pointer"
              >
                <RotateCcw className="size-3" /> Reset
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {state.termsAndConditions.map((clause, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-[11px] font-bold text-gray-400 pt-2 w-5 shrink-0">
                    {idx + 1}.
                  </span>
                  <textarea
                    rows={2}
                    value={clause}
                    onChange={(e) => {
                      const next = [...state.termsAndConditions];
                      next[idx] = e.target.value;
                      updateField('termsAndConditions', next);
                    }}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'termsAndConditions',
                        state.termsAndConditions.filter((_, i) => i !== idx)
                      )
                    }
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg cursor-pointer shrink-0 mt-1"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => updateField('termsAndConditions', [...state.termsAndConditions, ''])}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 dark:border-[#29352D] py-2 text-xs font-semibold text-gray-600 dark:text-[#A1ADA4] cursor-pointer"
            >
              <Plus className="size-3.5" /> Add Clause
            </button>
          </SectionCard>
        </aside>

        {/* RIGHT LIVE PREVIEW (~65%) */}
        <section
          ref={previewWrapperRef}
          className={cn(
            "w-full lg:w-[65%] flex-1 rounded-2xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-slate-100/80 dark:bg-[#0D120E] [data-theme='graphite']_:bg-[#0F151D] p-3 sm:p-6 overflow-x-hidden overflow-y-auto lg:max-h-[calc(100vh-11rem)] print:border-none print:bg-white print:p-0 print:max-h-none print:overflow-visible",
            mobileTab !== 'preview' && 'hidden lg:block'
          )}
        >
          <div className="no-print flex items-center justify-between gap-2 mb-4 pb-2 border-b border-gray-200/70 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
              Live Unbranded A4 Preview
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-[#29352D] bg-white dark:bg-[#151D17] text-gray-600 dark:text-[#A1ADA4] cursor-pointer"
              >
                <ZoomOut className="size-3.5" />
              </button>
              <span className="text-[11px] font-mono font-semibold text-gray-600 dark:text-[#A1ADA4] w-11 text-center">
                {Math.round(effectiveZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(1))))}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-[#29352D] bg-white dark:bg-[#151D17] text-gray-600 dark:text-[#A1ADA4] cursor-pointer"
              >
                <ZoomIn className="size-3.5" />
              </button>
            </div>
          </div>

          <ExternalSaleAgreementPreview
            state={state}
            zoom={effectiveZoom}
            containerRef={pagesStackRef}
          />
        </section>
      </div>

      {/* OPTIONAL INVENTORY VEHICLE PICKER MODAL */}
      <KasukuVehicleSelectModal
        isOpen={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        vehicles={vehicles}
        selectedVehicle={selectedVehicle}
        onConfirmSelect={handlePrefillFromInventory}
      />

      {/* CLEAR CONFIRMATION */}
      <UnsavedChangesModal
        isOpen={isUnsavedModalOpen}
        onClose={() => setIsUnsavedModalOpen(false)}
        onConfirm={resetAll}
        title="Clear External Sale Agreement?"
        description="Clearing will reset all entered seller, buyer, vehicle, and payment details."
        confirmLabel="Clear Form"
        cancelLabel="Keep Editing"
      />
    </div>
  );
}
