'use client';

import React, { useMemo } from 'react';
import { CONTRACT_TERMS_AND_CONDITIONS, formatDateKenya } from '@/lib/contract-utils';
import { numberToWords } from '@/lib/number-to-words';
import { formatLowerCc } from '@/lib/kasuku-utils';

export interface ExternalSaleAgreementState {
  // Vehicle
  make: string;
  model: string;
  regNo: string;
  fuel: string;
  chassisNo: string;
  color: string;
  engineNo: string;
  ratingCC: string;

  // Seller (External Vendor)
  sellerName: string;
  sellerIdNumber: string;
  sellerPhone: string;
  sellerPoBox: string;
  sellerAddress: string;
  sellerOccupation: string;

  // Buyer (External Purchaser)
  buyerName: string;
  buyerIdNumber: string;
  buyerPhone: string;
  buyerPoBox: string;
  buyerAddress: string;
  buyerOccupation: string;

  // Payment Conditions
  vehiclePrice: number;
  includeTracker: boolean;
  trackerFee: number;
  otherCharges: number;
  deposit: number;

  // Optional Installments Schedule
  includeInstallmentPage: boolean;
  installmentMonths: number;
  installmentStartDate: string;

  // Dates, Witnesses & Terms
  agreementDate: string;
  sellerWitnessName: string;
  sellerWitnessId: string;
  sellerWitnessPhone: string;
  buyerWitnessName: string;
  buyerWitnessId: string;
  buyerWitnessPhone: string;
  customNotes: string;
  termsAndConditions: string[];
}

export function createInitialExternalSaleState(): ExternalSaleAgreementState {
  const today = new Date().toISOString().split('T')[0];
  return {
    make: '',
    model: '',
    regNo: '',
    fuel: 'PETROL',
    chassisNo: '',
    color: '',
    engineNo: '',
    ratingCC: '',

    sellerName: '',
    sellerIdNumber: '',
    sellerPhone: '',
    sellerPoBox: '',
    sellerAddress: '',
    sellerOccupation: 'BUSINESS',

    buyerName: '',
    buyerIdNumber: '',
    buyerPhone: '',
    buyerPoBox: '',
    buyerAddress: '',
    buyerOccupation: 'BUSINESS',

    vehiclePrice: 0,
    includeTracker: false,
    trackerFee: 0,
    otherCharges: 0,
    deposit: 0,

    includeInstallmentPage: false,
    installmentMonths: 12,
    installmentStartDate: today,

    agreementDate: today,
    sellerWitnessName: '',
    sellerWitnessId: '',
    sellerWitnessPhone: '',
    buyerWitnessName: '',
    buyerWitnessId: '',
    buyerWitnessPhone: '',
    customNotes: '',
    termsAndConditions: [...CONTRACT_TERMS_AND_CONDITIONS],
  };
}

interface ExternalSaleAgreementPreviewProps {
  state: ExternalSaleAgreementState;
  zoom?: number;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

export default function ExternalSaleAgreementPreview({
  state,
  zoom = 1,
  containerRef,
}: ExternalSaleAgreementPreviewProps) {
  const activeTrackerFee = state.includeTracker ? Math.max(0, Number(state.trackerFee) || 0) : 0;
  const otherCharges = Math.max(0, Number(state.otherCharges) || 0);
  const totalAdditionalCharges = activeTrackerFee + otherCharges;
  const vehiclePrice = Math.max(0, Number(state.vehiclePrice) || 0);
  const deposit = Math.max(0, Number(state.deposit) || 0);
  const balance = Math.max(0, vehiclePrice + totalAdditionalCharges - deposit);

  const moneyWithDecimals = (val: number) =>
    (val || 0).toLocaleString('en-KE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const moneyInWords = (val: number) => {
    const words = numberToWords(val);
    return `(${words} KENYAN SHILLINGS ONLY)`;
  };

  const formatContractDate = (dateStr: string) => {
    if (!dateStr) return '';
    const parsed = Date.parse(dateStr);
    if (isNaN(parsed)) return dateStr;
    try {
      return new Date(parsed).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  // Auto-computed installment rows when includeInstallmentPage is enabled and balance > 0
  const installmentRows = useMemo(() => {
    if (!state.includeInstallmentPage || balance <= 0) return [];
    const count = Math.max(1, Math.min(38, Number(state.installmentMonths) || 12));
    const monthly = Math.round(balance / count);
    const start = state.installmentStartDate
      ? new Date(state.installmentStartDate)
      : new Date();

    const list: { number: number; date: string; amount: number }[] = [];
    let allocated = 0;
    for (let i = 1; i <= count; i++) {
      const due = new Date(start);
      due.setMonth(start.getMonth() + i);
      const amt = i === count ? Math.max(0, balance - allocated) : monthly;
      if (i < count) allocated += amt;
      list.push({
        number: i,
        date: formatDateKenya(due.toISOString().split('T')[0]),
        amount: amt,
      });
    }
    return list;
  }, [state.includeInstallmentPage, state.installmentMonths, state.installmentStartDate, balance]);

  const showInstallmentPage = state.includeInstallmentPage && balance > 0;
  const minTableRows = Math.max(19, installmentRows.length);
  const tableRows = Array.from({ length: minTableRows }).map((_, idx) => installmentRows[idx] || null);

  const termsList = useMemo(() => {
    const cleaned = (state.termsAndConditions || []).filter((t) => t.trim() !== '');
    return cleaned.length > 0 ? cleaned : CONTRACT_TERMS_AND_CONDITIONS;
  }, [state.termsAndConditions]);

  const ratingCC = formatLowerCc(state.ratingCC);

  return (
    <div className="external-agreement-wrapper w-full flex flex-col items-center select-text print:p-0 print:bg-white">
      <div
        ref={containerRef}
        className="external-pages-stack origin-top transition-transform duration-150"
        style={
          zoom !== 1
            ? {
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
              }
            : undefined
        }
      >
        {/* ========================================================
            PAGE 1: UNBRANDED HEADER, VEHICLE, SELLER, BUYER, PAYMENT & NOTES
            (NO LOGO, NO WATERMARK, NO LETTERHEAD)
            ======================================================== */}
        <section className="agreement-page external-a4-page">
          <div className="relative z-10 flex-1 flex flex-col justify-between">
            <div>
              {/* PLAIN FORMAL TITLE ONLY — NO LOGO OR COMPANY LETTERHEAD */}
              <header className="external-plain-header">
                <h1>MOTOR VEHICLE SALE AGREEMENT</h1>
              </header>

              {/* 1. VEHICLE DETAILS */}
              <div className="agreement-section">
                <h3 className="section-title">VEHICLE DETAILS</h3>
                <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-[13px]">
                  <PdfField label="MAKE" value={state.make} labelWidth="w-28" />
                  <PdfField label="MODEL" value={state.model} labelWidth="w-24" />
                  <PdfField label="REG NO." value={state.regNo} labelWidth="w-28" />
                  <PdfField label="FUEL" value={state.fuel || 'PETROL'} labelWidth="w-24" />
                  <PdfField label="CHASSIS NO." value={state.chassisNo} labelWidth="w-28" />
                  <PdfField label="COLOR" value={state.color} labelWidth="w-24" />
                  <PdfField label="ENGINE NO." value={state.engineNo} labelWidth="w-28" />
                  <PdfField
                    label="RATING, cc"
                    value={ratingCC ? ratingCC.toLowerCase() : ''}
                    labelWidth="w-24"
                    lowerCase
                  />
                </div>
              </div>

              {/* 2. SELLER DETAILS */}
              <div className="agreement-section">
                <h3 className="section-title">SELLER DETAILS</h3>
                <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-[13px]">
                  <PdfField label="FULL NAME" value={state.sellerName} labelWidth="w-28" />
                  <PdfField label="ID NUMBER" value={state.sellerIdNumber} labelWidth="w-28" />
                  <PdfField label="PHONE NO." value={state.sellerPhone} labelWidth="w-28" />
                  <PdfField label="P.O. BOX" value={state.sellerPoBox} labelWidth="w-28" />
                  <PdfField label="ADDRESS" value={state.sellerAddress} labelWidth="w-28" />
                  <PdfField
                    label="OCCUPATION"
                    value={state.sellerOccupation || 'BUSINESS'}
                    labelWidth="w-28"
                  />
                </div>
              </div>

              {/* 3. BUYER DETAILS */}
              <div className="agreement-section">
                <h3 className="section-title">BUYER DETAILS</h3>
                <div className="space-y-1.5 text-[13px]">
                  <PdfField label="FULL NAME" value={state.buyerName} labelWidth="w-36" />
                  <PdfField label="ID NUMBER" value={state.buyerIdNumber} labelWidth="w-36" />
                  <PdfField label="PHONE NUMBER" value={state.buyerPhone} labelWidth="w-36" />
                  <PdfField label="P.O. BOX" value={state.buyerPoBox} labelWidth="w-36" />
                  <PdfField label="PHYSICAL ADDRESS" value={state.buyerAddress} labelWidth="w-36" />
                  <PdfField
                    label="OCCUPATION"
                    value={state.buyerOccupation || 'BUSINESS'}
                    labelWidth="w-36"
                  />
                </div>
              </div>

              {/* 4. PAYMENT CONDITIONS */}
              <div className="agreement-section">
                <h3 className="section-title">PAYMENT CONDITIONS</h3>
                <div className="space-y-2 text-[13px]">
                  <div className="flex items-baseline min-w-0">
                    <span className="font-bold text-black shrink-0 w-36">VEHICLE PRICE</span>
                    <span className="font-bold text-black mx-1">:</span>
                    <div className="flex-1 min-w-0 pl-1">
                      <span className="font-bold text-black">
                        KSH {moneyWithDecimals(vehiclePrice)}{' '}
                        <span className="font-normal italic uppercase">
                          {moneyInWords(vehiclePrice)}
                        </span>
                      </span>
                    </div>
                  </div>

                  {(state.includeTracker || totalAdditionalCharges > 0) && (
                    <div className="flex items-baseline min-w-0">
                      <span className="font-bold text-black shrink-0 w-36">ADD. CHARGES</span>
                      <span className="font-bold text-black mx-1">:</span>
                      <div className="flex-1 min-w-0 pl-1">
                        <span className="font-bold text-black">
                          KSH {moneyWithDecimals(totalAdditionalCharges)}{' '}
                          {state.includeTracker && (
                            <span className="font-semibold uppercase">
                              {otherCharges > 0
                                ? `[INCLUDES CAR TRACKER: KSH ${moneyWithDecimals(activeTrackerFee)}] `
                                : '[CAR TRACKER] '}
                            </span>
                          )}
                          <span className="font-normal italic uppercase">
                            {moneyInWords(totalAdditionalCharges)}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-baseline min-w-0">
                    <span className="font-bold text-black shrink-0 w-36">DEPOSIT</span>
                    <span className="font-bold text-black mx-1">:</span>
                    <div className="flex-1 min-w-0 pl-1">
                      <span className="font-bold text-black">
                        KSH {moneyWithDecimals(deposit)}{' '}
                        <span className="font-normal italic uppercase">
                          {moneyInWords(deposit)}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-baseline min-w-0">
                    <span className="font-bold text-black shrink-0 w-36">BALANCE</span>
                    <span className="font-bold text-black mx-1">:</span>
                    <div className="flex-1 min-w-0 pl-1">
                      <span className="font-bold text-black">
                        KSH {moneyWithDecimals(balance)}{' '}
                        <span className="font-normal italic uppercase">
                          {moneyInWords(balance)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 5. NOTES (optional) */}
              {state.customNotes?.trim() && (
                <div className="agreement-section no-print-only-when-empty">
                  <h3 className="section-title">NOTES</h3>
                  <div className="text-[12.5px] leading-relaxed text-black whitespace-pre-wrap pl-1 border-l-2 border-black/30">
                    {state.customNotes.trim()}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Signature Pair */}
            <div className="pt-2 avoid-break">
              <SignaturePair />
            </div>
          </div>
        </section>

        {/* ========================================================
            OPTIONAL PAGE 2: INSTALLMENT SCHEDULE (NO WATERMARK)
            ======================================================== */}
        {showInstallmentPage && (
          <section className="agreement-page external-a4-page">
            <div className="relative z-10 flex-1 flex flex-col justify-between">
              <div>
                <p className="font-bold text-[13.5px] text-black leading-snug uppercase mb-5 tracking-tight">
                  THE BALANCE ABOVE SHALL BE LIQUIDATION OF THE OUTSTANDING BALANCE BY THE
                  PURCHASER THROUGH THE PAYMENT OF THE MONTHLY INSTALMENT OF THE AMOUNT AS
                  SHOWN HEREUNDER
                </p>

                <div className="w-[5.3in] mx-auto mb-6">
                  <table className="w-full border-collapse border border-black text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-black">
                        <th className="border-r border-black p-1 text-center w-12 font-normal">
                          No
                        </th>
                        <th className="border-r border-black p-1 px-3 font-normal">DATE</th>
                        <th className="p-1 px-3 font-normal">AMOUNT (in KSH)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row, idx) => (
                        <tr key={idx} className="border-b border-black h-[21px]">
                          <td className="border-r border-black p-0.5 text-center font-normal">
                            {idx + 1}
                          </td>
                          <td className="border-r border-black p-0.5 px-3">
                            {row ? row.date : ''}
                          </td>
                          <td className="p-0.5 px-3">
                            {row ? `KSH ${moneyWithDecimals(row.amount)}` : ''}
                          </td>
                        </tr>
                      ))}
                      <tr className="font-bold border-t border-black h-[23px]">
                        <td className="border-r border-black" />
                        <td className="border-r border-black p-0.5 px-3 text-right">TOTAL</td>
                        <td className="p-0.5 px-3">KSH {moneyWithDecimals(balance)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-auto pt-6 pb-4 w-full avoid-break">
                <SignaturePair />
              </div>
            </div>
          </section>
        )}

        {/* ========================================================
            FINAL PAGE: TERMS & CONDITIONS, SIGNATURES & VERIFICATION
            (NO LOGO, NO WATERMARK, NO LETTERHEAD)
            ======================================================== */}
        <section className="agreement-page external-a4-page">
          <div className="relative z-10 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="section-title mb-2.5">TERMS &amp; CONDITIONS</h3>
              <ol className="list-decimal pl-6 space-y-1.5 text-black text-justify text-[12.5px] leading-snug">
                {termsList.map((term, index) => (
                  <li key={index} className="pl-1">
                    <span>{term}</span>
                  </li>
                ))}
              </ol>

              {/* SIGNATURES SECTION */}
              <div className="mt-5">
                <h3 className="section-title mb-2">SIGNATURES</h3>

                <p className="text-[13px] text-black mb-3">
                  In witness where of both parties have set this date:{' '}
                  <span className="font-bold">{formatContractDate(state.agreementDate)}</span> ,
                  signed and sealed by:
                </p>

                <div className="space-y-4 text-[13px]">
                  {/* Seller section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Seller’s Name:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[40px] flex items-end">
                        {state.sellerName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[40px] flex items-end"></span>
                    </div>
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[26px] flex items-end">
                        {state.sellerIdNumber || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[26px] flex items-end">
                        {state.sellerPhone || ''}
                      </span>
                    </div>
                  </div>

                  {/* Buyer section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Buyer’s Name:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[40px] flex items-end">
                        {state.buyerName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[40px] flex items-end"></span>
                    </div>
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[26px] flex items-end">
                        {state.buyerIdNumber || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[26px] flex items-end">
                        {state.buyerPhone || ''}
                      </span>
                    </div>
                  </div>

                  {/* Seller Witness section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Seller’s Witness:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[40px] flex items-end">
                        {state.sellerWitnessName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[40px] flex items-end"></span>
                    </div>
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[26px] flex items-end">
                        {state.sellerWitnessId || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[26px] flex items-end">
                        {state.sellerWitnessPhone || ''}
                      </span>
                    </div>
                  </div>

                  {/* Buyer Witness section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Buyer’s Witness:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[40px] flex items-end">
                        {state.buyerWitnessName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[40px] flex items-end"></span>
                    </div>
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[26px] flex items-end">
                        {state.buyerWitnessId || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[26px] flex items-end">
                        {state.buyerWitnessPhone || ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* VERIFICATION BLOCK */}
            <div className="mt-auto pt-4 avoid-break">
              <p className="font-bold text-[12.5px] text-black uppercase leading-tight mb-3">
                BY SIGNING ABOVE INDICATES THE BUYER &amp; THE SELLER HAVE VERIFIED THAT THE
                CHASSIS AND ENGINE NUMBER ARE CORRECT ON THE LOGBOOK AND THE VEHICLE.
              </p>

              <div className="grid grid-cols-2 gap-8 text-[13px] font-bold">
                <div className="flex items-baseline">
                  <span className="w-28 shrink-0">CHASSIS NO.</span>
                  <span className="mx-1">:</span>
                  <span className="flex-1 uppercase font-bold pl-1">
                    {state.chassisNo ? state.chassisNo.toUpperCase() : ''}
                  </span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-28 shrink-0">ENGINE NO.</span>
                  <span className="mx-1">:</span>
                  <span className="flex-1 uppercase font-bold pl-1">
                    {state.engineNo ? state.engineNo.toUpperCase() : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Document & Print Styles */}
      <style jsx global>{`
        .external-agreement-wrapper {
          color: #000000 !important;
          color-scheme: light !important;
          font-family: 'Roboto', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }

        .external-agreement-wrapper .agreement-page,
        .external-agreement-wrapper .agreement-page * {
          color: #000000 !important;
          color-scheme: light !important;
          -webkit-text-fill-color: #000000;
        }

        .external-agreement-wrapper .agreement-page {
          position: relative;
          width: 210mm;
          min-height: 297mm;
          margin: 0 auto 28px;
          box-sizing: border-box;
          overflow: hidden;
          background: #ffffff !important;
          background-color: #ffffff !important;
          color: #000000 !important;
          padding: 15mm 16mm;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12) !important;
          border: 1px solid #d1d5db !important;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }

        .external-agreement-wrapper .agreement-page table,
        .external-agreement-wrapper .agreement-page thead,
        .external-agreement-wrapper .agreement-page tbody,
        .external-agreement-wrapper .agreement-page tr,
        .external-agreement-wrapper .agreement-page th,
        .external-agreement-wrapper .agreement-page td,
        .external-agreement-wrapper .agreement-page .border-b,
        .external-agreement-wrapper .agreement-page .border-t,
        .external-agreement-wrapper .agreement-page .border-r,
        .external-agreement-wrapper .agreement-page .border-l,
        .external-agreement-wrapper .agreement-page .border-black {
          border-color: #000000 !important;
        }

        .external-agreement-wrapper .external-plain-header {
          text-align: center;
          font-family: 'Times New Roman', Times, serif;
          margin-bottom: 18px;
          padding-bottom: 4px;
        }

        .external-agreement-wrapper .external-plain-header h1 {
          margin: 0;
          font-size: 19px;
          font-weight: 700;
          color: #000000 !important;
          text-transform: uppercase;
          text-decoration: underline;
          text-underline-offset: 4px;
          letter-spacing: 0.04em;
        }

        .external-agreement-wrapper .section-title {
          font-size: 13.5px;
          font-weight: 700;
          color: #000000 !important;
          text-transform: uppercase;
          text-decoration: underline;
          text-underline-offset: 4px;
          margin-bottom: 7px;
        }

        .external-agreement-wrapper .agreement-section {
          margin-bottom: 14px;
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }

          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            height: auto !important;
            min-height: 100% !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          body > div,
          div:has(> #main-scroll-canvas),
          main,
          #main-scroll-canvas,
          main > div,
          #main-scroll-canvas > div {
            display: block !important;
            height: auto !important;
            min-height: auto !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            position: static !important;
            overflow: visible !important;
            background: transparent !important;
          }

          aside,
          aside *,
          .sidebar,
          .sidebar *,
          nav,
          nav *,
          [role='dialog'],
          button[aria-label='Open Navigation Menu'],
          .bg-mesh-gradient,
          .print\\:hidden,
          .no-print {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            max-height: 0 !important;
            width: 0 !important;
            max-width: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            outline: none !important;
            position: absolute !important;
            left: -99999px !important;
            top: -99999px !important;
            overflow: hidden !important;
            pointer-events: none !important;
            opacity: 0 !important;
          }

          .external-pages-stack {
            transform: none !important;
          }

          .external-agreement-wrapper {
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
            width: 100% !important;
          }

          .external-agreement-wrapper .agreement-page {
            box-sizing: border-box !important;
            width: 210mm !important;
            height: 297mm !important;
            min-height: 297mm !important;
            max-height: 297mm !important;
            margin: 0 auto !important;
            padding: 14mm 16mm !important;
            box-shadow: none !important;
            border: none !important;
            overflow: hidden !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            background: #ffffff !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
          }

          .external-agreement-wrapper .agreement-page:last-of-type {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>
    </div>
  );
}

function PdfField({
  label,
  value,
  labelWidth = 'w-28',
  lowerCase = false,
}: {
  label: string;
  value: string;
  labelWidth?: string;
  lowerCase?: boolean;
}) {
  return (
    <div className="flex items-baseline min-w-0">
      <span className={`font-bold text-black shrink-0 ${labelWidth}`}>{label}</span>
      <span className="font-bold text-black mx-1">:</span>
      <span
        className={`flex-1 min-w-0 font-bold text-black pl-1 ${
          lowerCase ? 'lowercase' : 'uppercase'
        }`}
      >
        {lowerCase && value ? value.toLowerCase() : value || ''}
      </span>
    </div>
  );
}

function SignaturePair() {
  return (
    <div className="flex items-center justify-between font-bold text-[13px] text-black uppercase tracking-wide pt-4 pb-1">
      <div>SIGNATURE OF THE SELLER</div>
      <div>SIGNATURE OF THE BUYER</div>
    </div>
  );
}
