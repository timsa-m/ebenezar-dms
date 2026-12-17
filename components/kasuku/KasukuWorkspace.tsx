'use client';

import React, { useState, useMemo, useRef, useEffect, useTransition } from 'react';
import type { Vehicle } from '@/src/types/database.types';
import {
  type KasukuAgreementState,
  type KasukuDraftRecord,
  calculateKasukuFinancials,
  createInitialKasukuState,
  formatKes,
} from '@/lib/kasuku-utils';
import {
  saveKasukuDraftAction,
  deleteKasukuDraftAction,
  getKasukuDraftsAction,
} from '@/lib/actions/kasuku.actions';
import KasukuVehicleSelectModal from './KasukuVehicleSelectModal';
import KasukuConfigPanel from './KasukuConfigPanel';
import KasukuAgreementPreview from './KasukuAgreementPreview';
import CustomModal from '@/components/ui/CustomModal';
import UnsavedChangesModal from '@/components/ui/UnsavedChangesModal';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  Car,
  Save,
  Printer,
  Download,
  FilePlus2,
  FolderOpen,
  SlidersHorizontal,
  FileText,
  Trash2,
  Loader2,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
} from 'lucide-react';

interface KasukuWorkspaceProps {
  vehicles: Vehicle[];
  initialDrafts: KasukuDraftRecord[];
}

export default function KasukuWorkspace({
  vehicles,
  initialDrafts,
}: KasukuWorkspaceProps) {
  const [state, setState] = useState<KasukuAgreementState>(() => createInitialKasukuState());
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [drafts, setDrafts] = useState<KasukuDraftRecord[]>(initialDrafts);
  const [isDirty, setIsDirty] = useState(false);

  // Modals & UI state
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [isDraftsModalOpen, setIsDraftsModalOpen] = useState(false);
  const [isUnsavedModalOpen, setIsUnsavedModalOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'config' | 'preview'>('config');
  const [zoom, setZoom] = useState(1);
  const [autoScale, setAutoScale] = useState(1);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isSaving, startSaveTransition] = useTransition();

  const previewWrapperRef = useRef<HTMLDivElement>(null);
  const pagesStackRef = useRef<HTMLDivElement>(null);

  const activeTrackerFee = state.includeTracker ? Number(state.trackerFee) || 0 : 0;

  // Centralized financial calculation (shared across config panel & live preview)
  const financials = useMemo(
    () =>
      calculateKasukuFinancials({
        purchasePrice: state.purchasePrice,
        depositAmount: state.depositAmount,
        additionalCharges: (Number(state.additionalCharges) || 0) + activeTrackerFee,
        discountAmount: state.discountAmount,
      }),
    [
      state.purchasePrice,
      state.depositAmount,
      state.additionalCharges,
      activeTrackerFee,
      state.discountAmount,
    ]
  );

  // Auto-scale A4 preview on smaller viewports so there's zero horizontal clipping
  useEffect(() => {
    const updateScale = () => {
      if (!previewWrapperRef.current) return;
      const availableWidth = previewWrapperRef.current.clientWidth - 24;
      const a4WidthPx = 794; // 210mm at 96dpi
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

  const handleFieldChange = <K extends keyof KasukuAgreementState>(
    key: K,
    value: KasukuAgreementState[K]
  ) => {
    setState((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  // Vehicle selection / replacement preserves unrelated buyer & agreement details
  const handleSelectVehicle = (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setState((prev) => ({
      ...prev,
      vehicleId: vehicle.id,
      purchasePrice: Number(vehicle.sale_price) || prev.purchasePrice || 0,
    }));
    setIsDirty(true);
    toast.success(`Selected ${vehicle.make_model} (${vehicle.registration_no})`);
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    if (!financials.isValid) {
      toast.error(financials.validationErrors[0] || 'Please fix invalid financial figures before saving.');
      return false;
    }

    return new Promise((resolve) => {
      startSaveTransition(async () => {
        const res = await saveKasukuDraftAction(state);
        if (res.success && res.draft) {
          setState((prev) => ({ ...prev, id: res.draft!.id }));
          setIsDirty(false);
          const refreshed = await getKasukuDraftsAction();
          setDrafts(refreshed);
          toast.success(`Draft ${res.draft.agreementNo} saved.`);
          resolve(true);
        } else {
          toast.error(res.error || 'Failed to save agreement draft.');
          resolve(false);
        }
      });
    });
  };

  const handleLoadDraft = (draft: KasukuDraftRecord) => {
    const matchedVeh = draft.vehicleId
      ? vehicles.find((v) => v.id === draft.vehicleId) || null
      : null;

    setSelectedVehicle(matchedVeh);
    setState({
      id: draft.id,
      agreementNo: draft.agreementNo,
      status: draft.status,
      vehicleId: draft.vehicleId,
      buyerType: draft.buyerType,
      buyerName: draft.buyerName,
      buyerIdNumber: draft.buyerIdNumber,
      buyerPhone: draft.buyerPhone,
      buyerPhysicalAddress: draft.buyerPhysicalAddress,
      buyerPostalAddress: draft.buyerPostalAddress,
      buyerEmail: draft.buyerEmail,
      buyerOccupation: draft.buyerOccupation,
      buyerCompanyContact: draft.buyerCompanyContact,
      purchasePrice: draft.purchasePrice,
      depositAmount: draft.depositAmount,
      additionalCharges: draft.additionalCharges,
      discountAmount: draft.discountAmount,
      paymentMethod: draft.paymentMethod,
      paymentTerms: draft.paymentTerms,
      paymentDueDate: draft.paymentDueDate,
      instalmentDetails: draft.instalmentDetails,
      agreementDate: draft.agreementDate,
      agreementPlace: draft.agreementPlace,
      sellerName: draft.sellerName,
      sellerRepresentative: draft.sellerRepresentative,
      sellerPhone: draft.sellerPhone,
      sellerAddress: draft.sellerAddress,
      sellerPoBox: draft.sellerPoBox,
      sellerWitnessName: draft.sellerWitnessName,
      sellerWitnessId: draft.sellerWitnessId,
      sellerWitnessPhone: draft.sellerWitnessPhone,
      buyerWitnessName: draft.buyerWitnessName,
      buyerWitnessId: draft.buyerWitnessId,
      buyerWitnessPhone: draft.buyerWitnessPhone,
      customNotes: draft.customNotes,
      termsAndConditions: draft.termsAndConditions,
    });
    setIsDirty(false);
    setIsDraftsModalOpen(false);
    toast.success(`Loaded draft ${draft.agreementNo}`);
  };

  const handleDeleteDraft = async (draftId: string) => {
    const res = await deleteKasukuDraftAction(draftId);
    if (res.success) {
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      if (state.id === draftId) {
        setState((prev) => ({ ...prev, id: undefined }));
      }
      toast.success('Draft deleted.');
    } else {
      toast.error(res.error || 'Could not delete draft.');
    }
  };

  const handleRequestNewAgreement = () => {
    if (isDirty) {
      setIsUnsavedModalOpen(true);
    } else {
      resetToNewAgreement();
    }
  };

  const resetToNewAgreement = () => {
    setSelectedVehicle(null);
    setState(createInitialKasukuState());
    setIsDirty(false);
    setIsUnsavedModalOpen(false);
    toast.info('Started a new purchase agreement.');
  };

  const handlePrint = () => {
    if (!financials.isValid) {
      toast.error('Please resolve financial validation errors before printing.');
      return;
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!financials.isValid) {
      toast.error('Please resolve financial validation errors before exporting PDF.');
      return;
    }
    if (!pagesStackRef.current) return;

    setIsExportingPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);

      const pageElements = Array.from(
        pagesStackRef.current.querySelectorAll<HTMLElement>('.kasuku-a4-page')
      );

      if (pageElements.length === 0) {
        throw new Error('Agreement preview pages could not be located.');
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      for (let i = 0; i < pageElements.length; i++) {
        const el = pageElements[i];
        const canvas = await html2canvas(el, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false,
        });

        const imgData = canvas.toDataURL('image/png');
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      }

      const safeBuyer = (state.buyerName || state.agreementNo || 'Draft')
        .trim()
        .replace(/[^a-zA-Z0-9\s-]/g, '')
        .replace(/\s+/g, ' ');
      pdf.save(`${safeBuyer} - Ebenezar LTD Purchase Agreement.pdf`);
      toast.success('Purchase agreement PDF downloaded.');
    } catch (err: any) {
      console.error('[Kasuku PDF Export] Error:', err);
      toast.error(err?.message || 'Failed to generate PDF. Try using Print -> Save as PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full min-h-[calc(100vh-4rem)]">
      {/* TOP ACTION TOOLBAR (hidden when printing) */}
      <header className="no-print rounded-2xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] px-4 py-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Brand & Context */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-amber-500/15 dark:bg-[#B7FF3C]/15 [data-theme='graphite']_:bg-[#3A82FF]/15 text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] flex items-center justify-center shrink-0">
              <FileText className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white m-0">
                  Kasuku
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1E2B3A] text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
                  Purchase Agreement Builder
                </span>
                {isDirty ? (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    Unsaved Changes
                  </span>
                ) : state.id ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-3" /> Saved
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE] truncate">
                {selectedVehicle
                  ? `${selectedVehicle.make_model} (${selectedVehicle.registration_no}) · Ref ${state.agreementNo}`
                  : `Ref ${state.agreementNo} · Select an inventory vehicle to begin`}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsVehicleModalOpen(true)}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
            >
              <Car className="size-3.5" />
              {selectedVehicle ? 'Change Vehicle' : 'Select Vehicle'}
            </button>

            <button
              type="button"
              onClick={() => setIsDraftsModalOpen(true)}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
            >
              <FolderOpen className="size-3.5" />
              Drafts ({drafts.length})
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
            >
              {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
              Save Draft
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
              onClick={handleRequestNewAgreement}
              title="Start a new agreement"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl text-gray-600 dark:text-[#A1ADA4] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1E2B3A] transition-colors cursor-pointer"
            >
              <FilePlus2 className="size-3.5" />
              New
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE / TABLET MODE SWITCHER */}
      <div className="no-print flex lg:hidden rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A] p-1">
        <button
          type="button"
          onClick={() => setMobileTab('config')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
            mobileTab === 'config'
              ? 'bg-amber-500 text-white dark:bg-[#B7FF3C] dark:text-[#090C0A] [data-theme=\'graphite\']_:bg-[#3A82FF] [data-theme=\'graphite\']_:text-white'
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
              ? 'bg-amber-500 text-white dark:bg-[#B7FF3C] dark:text-[#090C0A] [data-theme=\'graphite\']_:bg-[#3A82FF] [data-theme=\'graphite\']_:text-white'
              : 'text-gray-600 dark:text-[#A1ADA4]'
          )}
        >
          <FileText className="size-3.5" />
          Live Preview
        </button>
      </div>

      {/* MAIN WORKSPACE: 35% LEFT CONFIG PANEL + 65% RIGHT LIVE PREVIEW */}
      <div className="flex flex-col lg:flex-row gap-6 items-start flex-1 print:block">
        {/* LEFT PANEL (~35%): Agreement Configuration */}
        <aside
          className={cn(
            'no-print w-full lg:w-[35%] lg:min-w-[340px] lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto pr-0 lg:pr-1',
            mobileTab !== 'config' && 'hidden lg:block'
          )}
        >
          <KasukuConfigPanel
            state={state}
            selectedVehicle={selectedVehicle}
            financials={financials}
            onChange={handleFieldChange}
            onOpenVehicleModal={() => setIsVehicleModalOpen(true)}
          />
        </aside>

        {/* RIGHT PANEL (~65%): Live A4 Purchase Agreement Preview */}
        <section
          ref={previewWrapperRef}
          className={cn(
            'w-full lg:w-[65%] flex-1 rounded-2xl border border-gray-200 dark:border-[#29352D] [data-theme=\'graphite\']_:border-[#293647] bg-slate-100/80 dark:bg-[#0D120E] [data-theme=\'graphite\']_:bg-[#0F151D] p-3 sm:p-6 overflow-x-hidden overflow-y-auto lg:max-h-[calc(100vh-11rem)] print:border-none print:bg-white print:p-0 print:max-h-none print:overflow-visible',
            mobileTab !== 'preview' && 'hidden lg:block'
          )}
        >
          {/* Zoom Controls */}
          <div className="no-print flex items-center justify-between gap-2 mb-4 pb-2 border-b border-gray-200/70 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#8E9CAE]">
              Live A4 Document Preview
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-[#29352D] bg-white dark:bg-[#151D17] text-gray-600 dark:text-[#A1ADA4] hover:text-gray-900 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="size-3.5" />
              </button>
              <span className="text-[11px] font-mono font-semibold text-gray-600 dark:text-[#A1ADA4] w-11 text-center">
                {Math.round(effectiveZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(1))))}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-[#29352D] bg-white dark:bg-[#151D17] text-gray-600 dark:text-[#A1ADA4] hover:text-gray-900 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="size-3.5" />
              </button>
            </div>
          </div>

          <KasukuAgreementPreview
            state={state}
            selectedVehicle={selectedVehicle}
            financials={financials}
            zoom={effectiveZoom}
            containerRef={pagesStackRef}
          />
        </section>
      </div>

      {/* EXISTING CUSTOM VEHICLE SELECTION MODAL */}
      <KasukuVehicleSelectModal
        isOpen={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        vehicles={vehicles}
        selectedVehicle={selectedVehicle}
        onConfirmSelect={handleSelectVehicle}
      />

      {/* SAVED DRAFTS MODAL */}
      <CustomModal
        isOpen={isDraftsModalOpen}
        onClose={() => setIsDraftsModalOpen(false)}
        title="Saved Purchase Agreement Drafts"
        width={580}
      >
        <div className="space-y-3">
          {drafts.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500 dark:text-[#A1ADA4]">
              No saved drafts yet. Configure an agreement and click &ldquo;Save Draft&rdquo;.
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {drafts.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/60 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111821] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-amber-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
                        {d.agreementNo}
                      </span>
                      {d.vehicleSummary && (
                        <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 truncate">
                          &middot; {d.vehicleSummary.make_model} ({d.vehicleSummary.registration_no})
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-white mt-0.5 truncate">
                      Buyer: {d.buyerName || 'Unnamed Buyer'}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-[#A1ADA4] mt-0.5">
                      Price: {formatKes(d.purchasePrice, false)} &middot; Updated{' '}
                      {new Date(d.updatedAt).toLocaleDateString('en-KE')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadDraft(d)}
                      className="btn-primary px-3 py-1.5 text-xs font-semibold rounded-lg"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(d.id)}
                      title="Delete draft"
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CustomModal>

      {/* UNSAVED CHANGES CONFIRMATION MODAL */}
      <UnsavedChangesModal
        isOpen={isUnsavedModalOpen}
        onClose={() => setIsUnsavedModalOpen(false)}
        onConfirm={resetToNewAgreement}
        onSaveAndExit={async () => {
          const ok = await handleSaveDraft();
          if (ok) resetToNewAgreement();
        }}
        title="Start New Agreement?"
        description="You have unsaved changes on the current purchase agreement. Would you like to save it as a draft before starting a new one?"
        itemName={state.agreementNo}
        confirmLabel="Discard & Start New"
        cancelLabel="Keep Editing"
        saveLabel="Save Draft & Start New"
        isSaving={isSaving}
      />
    </div>
  );
}
