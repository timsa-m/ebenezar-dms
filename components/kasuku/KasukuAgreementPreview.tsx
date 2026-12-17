'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import type { Vehicle } from '@/src/types/database.types';
import {
  type KasukuAgreementState,
  type KasukuFinancialSummary,
  formatLowerCc,
} from '@/lib/kasuku-utils';
import { PURCHASE_TERMS_AND_CONDITIONS, parseMakeModel } from '@/lib/contract-utils';
import { numberToWords } from '@/lib/number-to-words';

interface KasukuAgreementPreviewProps {
  state: KasukuAgreementState;
  selectedVehicle: Vehicle | null;
  financials: KasukuFinancialSummary;
  zoom?: number;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'CASH',
  mpesa: 'M-PESA',
  bank_transfer: 'BANK TRANSFER',
  cheque: 'CHEQUE',
  hire_purchase: 'HIRE PURCHASE / INSTALMENTS',
};

export default function KasukuAgreementPreview({
  state,
  selectedVehicle,
  financials,
  zoom = 1,
  containerRef,
}: KasukuAgreementPreviewProps) {
  const parsedVehicle = useMemo(() => {
    if (!selectedVehicle) return { make: '', model: '' };
    const parsed = parseMakeModel(selectedVehicle.make_model, selectedVehicle.color);
    return {
      make: parsed.make === 'N/A' ? '' : parsed.make,
      model: parsed.model === 'N/A' || parsed.model === '-' ? '' : parsed.model,
    };
  }, [selectedVehicle]);

  const make = parsedVehicle.make;
  const model = parsedVehicle.model;
  const regNo = selectedVehicle?.registration_no || '';
  const fuel = selectedVehicle?.fuel_type || 'PETROL';
  const chassisNo = selectedVehicle?.chassis_no || '';
  const color = selectedVehicle?.color || '';
  const engineNo = selectedVehicle?.engine_no || '';
  const ratingCC = formatLowerCc(selectedVehicle?.engine_capacity);

  // Currency formatters matching PurchaseAgreementDocument.tsx specification
  const moneyWithDecimals = (val: number) => {
    return (val || 0).toLocaleString('en-KE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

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

  // Combine optional payment terms / due date / instalment details with customNotes
  const combinedNotes = useMemo(() => {
    const lines: string[] = [];
    if (state.paymentTerms?.trim()) {
      lines.push(`PAYMENT TERMS (${PAYMENT_METHOD_LABELS[state.paymentMethod] || state.paymentMethod}): ${state.paymentTerms.trim()}`);
    }
    if (state.paymentDueDate?.trim()) {
      lines.push(`PAYMENT DUE DATE: ${formatContractDate(state.paymentDueDate)}`);
    }
    if (state.instalmentDetails?.trim()) {
      lines.push(`INSTALMENTS: ${state.instalmentDetails.trim()}`);
    }
    if (state.customNotes?.trim()) {
      lines.push(state.customNotes.trim());
    }
    return lines.join('\n');
  }, [
    state.paymentMethod,
    state.paymentTerms,
    state.paymentDueDate,
    state.instalmentDetails,
    state.customNotes,
  ]);

  const termsList = useMemo(() => {
    const cleaned = (state.termsAndConditions || []).filter((t) => t.trim() !== '');
    return cleaned.length > 0 ? cleaned : PURCHASE_TERMS_AND_CONDITIONS;
  }, [state.termsAndConditions]);

  const buyerDisplayName = useMemo(() => {
    if (state.buyerType === 'company' && state.buyerCompanyContact?.trim()) {
      return `${state.buyerName || ''} (${state.buyerCompanyContact.trim()})`.trim();
    }
    return state.buyerName || '';
  }, [state.buyerType, state.buyerName, state.buyerCompanyContact]);

  const sellerRepName = state.sellerRepresentative || 'GEORGE DOLA ANDERE';
  const sellerRepPhone = state.sellerPhone || '0722263192';

  return (
    <div className="kasuku-agreement-wrapper w-full flex flex-col items-center select-text print:p-0 print:bg-white">
      <div
        ref={containerRef}
        className="kasuku-pages-stack origin-top transition-transform duration-150"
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
            PAGE 1: VEHICLE, BUYER, PAYMENT & NOTES
            ======================================================== */}
        <section className="agreement-page agreement-page-1 kasuku-a4-page">
          {/* Faint Background Logo Watermark */}
          <div className="agreement-watermark" aria-hidden="true">
            <Image
              src="/icons/logo.png"
              alt=""
              width={450}
              height={320}
              className="object-contain"
              priority
            />
          </div>

          <div className="relative z-10 flex-1 flex flex-col justify-between">
            <div>
              {/* HEADER: Matching PurchaseAgreementDocument.tsx exact Times New Roman typography */}
              <header className="agreement-header">
                <div className="agreement-logo-wrap border-0 outline-none shadow-none bg-transparent">
                  <Image
                    src="/icons/logo.png"
                    alt="Ebenezar Car Bazaar"
                    width={150}
                    height={150}
                    className="object-contain border-0 outline-none shadow-none ring-0 rounded-none bg-transparent select-none"
                    priority
                  />
                </div>

                <div className="agreement-header-center">
                  <h1>{state.sellerName || 'EBENEZAR ENT. CAR BAZAAR'}</h1>
                  <p>{state.sellerPoBox || 'P.O. BOX 3547 - 40100'}</p>
                  <p>{state.sellerAddress || 'PATEL’S, ONDIEK HIGHWAY, KISUMU'}</p>
                  <h2>PURCHASE AGREEMENT</h2>
                </div>

                <div className="agreement-logo-wrap text-right flex justify-end border-0 outline-none shadow-none bg-transparent">
                  <Image
                    src="/icons/logo.png"
                    alt="Ebenezar Car Bazaar"
                    width={150}
                    height={150}
                    className="object-contain border-0 outline-none shadow-none ring-0 rounded-none bg-transparent select-none"
                    priority
                  />
                </div>
              </header>

              {/* 1. VEHICLE DETAILS */}
              <div className="agreement-section">
                <h3 className="section-title">VEHICLE DETAILS</h3>
                <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-[13px]">
                  {/* Row 1 */}
                  <PdfField label="MAKE" value={make} labelWidth="w-28" />
                  <PdfField label="MODEL" value={model} labelWidth="w-24" />

                  {/* Row 2 */}
                  <PdfField label="REG NO." value={regNo} labelWidth="w-28" />
                  <PdfField label="FUEL" value={fuel || 'PETROL'} labelWidth="w-24" />

                  {/* Row 3 */}
                  <PdfField label="CHASSIS NO." value={chassisNo} labelWidth="w-28" />
                  <PdfField label="COLOR" value={color} labelWidth="w-24" />

                  {/* Row 4 */}
                  <PdfField label="ENGINE NO." value={engineNo} labelWidth="w-28" />
                  <PdfField
                    label="RATING, cc"
                    value={ratingCC ? ratingCC.toLowerCase() : ''}
                    labelWidth="w-24"
                    lowerCase
                  />
                </div>
              </div>

              {/* 2. BUYER DETAILS */}
              <div className="agreement-section">
                <h3 className="section-title">BUYER DETAILS</h3>
                <div className="space-y-2 text-[13px]">
                  <PdfField label="FULL NAME" value={buyerDisplayName} labelWidth="w-36" />
                  <PdfField label="ID NUMBER" value={state.buyerIdNumber} labelWidth="w-36" />
                  <PdfField label="PHONE NUMBER" value={state.buyerPhone} labelWidth="w-36" />
                  <PdfField label="P.O. BOX" value={state.buyerPostalAddress} labelWidth="w-36" />
                  <PdfField
                    label="PHYSICAL ADDRESS"
                    value={state.buyerPhysicalAddress}
                    labelWidth="w-36"
                  />
                  <PdfField
                    label="OCCUPATION"
                    value={state.buyerOccupation || 'BUSINESS'}
                    labelWidth="w-36"
                  />
                </div>
              </div>

              {/* 3. PAYMENT CONDITIONS */}
              <div className="agreement-section">
                <h3 className="section-title">PAYMENT CONDITIONS</h3>
                <div className="space-y-2.5 text-[13px]">
                  {/* Vehicle Price */}
                  <div className="flex items-baseline min-w-0">
                    <span className="font-bold text-black shrink-0 w-36">VEHICLE PRICE</span>
                    <span className="font-bold text-black mx-1">:</span>
                    <div className="flex-1 min-w-0 pl-1">
                      <span className="font-bold text-black">
                        KSH {moneyWithDecimals(financials.purchasePrice)}{' '}
                        <span className="font-normal italic uppercase">
                          {moneyInWords(financials.purchasePrice)}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Additional Charges / Car Tracker (shown when > 0 or tracker enabled) */}
                  {(state.includeTracker || financials.additionalCharges > 0) && (
                    <div className="flex items-baseline min-w-0">
                      <span className="font-bold text-black shrink-0 w-36">ADD. CHARGES</span>
                      <span className="font-bold text-black mx-1">:</span>
                      <div className="flex-1 min-w-0 pl-1">
                        <span className="font-bold text-black">
                          KSH {moneyWithDecimals(financials.additionalCharges)}{' '}
                          {state.includeTracker && (
                            <span className="font-semibold uppercase">
                              {Number(state.additionalCharges) > 0
                                ? `[INCLUDES CAR TRACKER: KSH ${moneyWithDecimals(Number(state.trackerFee) || 0)}] `
                                : '[CAR TRACKER] '}
                            </span>
                          )}
                          <span className="font-normal italic uppercase">
                            {moneyInWords(financials.additionalCharges)}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Discount (shown only when > 0) */}
                  {financials.discountAmount > 0 && (
                    <div className="flex items-baseline min-w-0">
                      <span className="font-bold text-black shrink-0 w-36">DISCOUNT</span>
                      <span className="font-bold text-black mx-1">:</span>
                      <div className="flex-1 min-w-0 pl-1">
                        <span className="font-bold text-black">
                          KSH {moneyWithDecimals(financials.discountAmount)}{' '}
                          <span className="font-normal italic uppercase">
                            {moneyInWords(financials.discountAmount)}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Deposit */}
                  <div className="flex items-baseline min-w-0">
                    <span className="font-bold text-black shrink-0 w-36">DEPOSIT</span>
                    <span className="font-bold text-black mx-1">:</span>
                    <div className="flex-1 min-w-0 pl-1">
                      <span className="font-bold text-black">
                        KSH {moneyWithDecimals(financials.depositAmount)}{' '}
                        <span className="font-normal italic uppercase">
                          {moneyInWords(financials.depositAmount)}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Balance */}
                  <div className="flex items-baseline min-w-0">
                    <span className="font-bold text-black shrink-0 w-36">BALANCE</span>
                    <span className="font-bold text-black mx-1">:</span>
                    <div className="flex-1 min-w-0 pl-1">
                      <span className="font-bold text-black">
                        KSH {moneyWithDecimals(financials.outstandingBalance)}{' '}
                        <span className="font-normal italic uppercase">
                          {moneyInWords(financials.outstandingBalance)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. SPECIAL NOTES (optional if notes exist) */}
              {combinedNotes && (
                <div className="agreement-section no-print-only-when-empty">
                  <h3 className="section-title">NOTES</h3>
                  <div className="text-[12.5px] leading-relaxed text-black whitespace-pre-wrap pl-1 border-l-2 border-black/30">
                    {combinedNotes}
                  </div>
                </div>
              )}
            </div>

            {/* Signature Pair */}
            <div className="pt-2 avoid-break">
              <SignaturePair isPurchase />
            </div>
          </div>
        </section>

        {/* ========================================================
            PAGE 2: TERMS & CONDITIONS, SIGNATURES & VERIFICATION
            ======================================================== */}
        <section className="agreement-page agreement-page-2 kasuku-a4-page">
          {/* Faint Background Logo Watermark */}
          <div className="agreement-watermark" aria-hidden="true">
            <Image
              src="/icons/logo.png"
              alt=""
              width={450}
              height={320}
              className="object-contain"
              priority
            />
          </div>

          <div className="relative z-10 flex-1 flex flex-col justify-between">
            <div>
              {/* TERMS & CONDITIONS: Exact Purchase Clauses */}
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

                {/* Signature Lines matching PurchaseAgreementDocument.tsx with ample signing room */}
                <div className="space-y-4 sm:space-y-5 text-[13px]">
                  {/* Seller signature (Ebenezar / George Dola Andere) */}
                  <div className="flex items-end gap-2">
                    <span className="font-normal shrink-0 pb-1">Seller’s signature:</span>
                    <div className="flex-1 border-b border-black pb-1 min-h-[44px] flex items-end font-bold">
                      <div className="flex items-baseline gap-2 pb-0.5 uppercase">
                        <span>{sellerRepName}</span>{' '}
                        {sellerRepPhone && (
                          <span className="font-normal italic">({sellerRepPhone})</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Buyer section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Buyer:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[44px] flex items-end">
                        {buyerDisplayName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[44px] flex items-end"></span>
                    </div>

                    {/* Buyer subline (ID & Phone) */}
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[28px] flex items-end">
                        {state.buyerIdNumber || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[28px] flex items-end">
                        {state.buyerPhone || ''}
                      </span>
                    </div>
                  </div>

                  {/* Buyer Witness section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Buyer’s Witness:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[44px] flex items-end">
                        {state.buyerWitnessName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[44px] flex items-end"></span>
                    </div>

                    {/* Buyer Witness subline */}
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[28px] flex items-end">
                        {state.buyerWitnessId || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[28px] flex items-end">
                        {state.buyerWitnessPhone || ''}
                      </span>
                    </div>
                  </div>

                  {/* Seller Witness section */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2">
                      <span className="shrink-0 pb-1">Seller’s Witness:</span>
                      <span className="border-b border-black pb-1 font-bold uppercase truncate pl-1 min-h-[44px] flex items-end">
                        {state.sellerWitnessName || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Signature:</span>
                      <span className="border-b border-black pb-1 min-h-[44px] flex items-end"></span>
                    </div>

                    {/* Seller Witness subline */}
                    <div className="grid grid-cols-[auto_1fr_auto_1.2fr] items-end gap-x-2 pl-8 pt-0.5">
                      <span className="shrink-0 pb-1">ID No.</span>
                      <span className="border-b border-black pb-1 font-bold uppercase pl-1 min-h-[28px] flex items-end">
                        {state.sellerWitnessId || ''}
                      </span>
                      <span className="shrink-0 pl-2 pb-1">Phone No.</span>
                      <span className="border-b border-black pb-1 font-bold pl-1 min-h-[28px] flex items-end">
                        {state.sellerWitnessPhone || ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* VERIFICATION BLOCK: Pinned to bottom of Page 2 */}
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
                    {chassisNo ? chassisNo.toUpperCase() : ''}
                  </span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-28 shrink-0">ENGINE NO.</span>
                  <span className="mx-1">:</span>
                  <span className="flex-1 uppercase font-bold pl-1">
                    {engineNo ? engineNo.toUpperCase() : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Exact CSS replica from PurchaseAgreementDocument.tsx */}
      <style jsx global>{`
        .kasuku-agreement-wrapper {
          color: #000000 !important;
          color-scheme: light !important;
          font-family: 'Roboto', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }

        /* Prevent dark or graphite mode from inverting document paper or text */
        .kasuku-agreement-wrapper .agreement-page,
        .kasuku-agreement-wrapper .agreement-page * {
          color: #000000 !important;
          color-scheme: light !important;
          -webkit-text-fill-color: #000000;
        }

        .kasuku-agreement-wrapper .agreement-page {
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

        /* Force pure black borders for table and lines */
        .kasuku-agreement-wrapper .agreement-page table,
        .kasuku-agreement-wrapper .agreement-page thead,
        .kasuku-agreement-wrapper .agreement-page tbody,
        .kasuku-agreement-wrapper .agreement-page tr,
        .kasuku-agreement-wrapper .agreement-page th,
        .kasuku-agreement-wrapper .agreement-page td {
          border-color: #000000 !important;
          color: #000000 !important;
          background-color: transparent !important;
          background: transparent !important;
        }

        .kasuku-agreement-wrapper .agreement-page .border-b,
        .kasuku-agreement-wrapper .agreement-page .border-t,
        .kasuku-agreement-wrapper .agreement-page .border-r,
        .kasuku-agreement-wrapper .agreement-page .border-l,
        .kasuku-agreement-wrapper .agreement-page .border-black {
          border-color: #000000 !important;
        }

        .kasuku-agreement-wrapper .agreement-page .agreement-watermark {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0.045 !important;
          pointer-events: none !important;
          z-index: 0;
          overflow: hidden;
          background: transparent !important;
          background-color: transparent !important;
        }

        .kasuku-agreement-wrapper .agreement-header {
          display: grid;
          grid-template-columns: 95px 1fr 95px;
          align-items: start;
          column-gap: 12px;
          margin-bottom: 20px;
        }

        .kasuku-agreement-wrapper .agreement-logo-wrap {
          width: 90px;
          height: 90px;
          display: flex;
          align-items: center;
          border: none !important;
          outline: none !important;
          box-shadow: none !important;
          background: transparent !important;
          background-color: transparent !important;
        }

        .kasuku-agreement-wrapper .agreement-header .agreement-logo-wrap,
        .kasuku-agreement-wrapper .agreement-header .agreement-logo-wrap *,
        .kasuku-agreement-wrapper .agreement-header .agreement-logo-wrap img,
        .kasuku-agreement-wrapper .agreement-header img {
          border: none !important;
          outline: none !important;
          box-shadow: none !important;
          -webkit-box-shadow: none !important;
          filter: none !important;
          -webkit-filter: none !important;
          border-radius: 0 !important;
          background: transparent !important;
          background-color: transparent !important;
        }

        .kasuku-agreement-wrapper .agreement-logo-wrap img {
          display: block;
          object-fit: contain;
        }

        .kasuku-agreement-wrapper .agreement-header-center {
          text-align: center;
          font-family: 'Times New Roman', Times, serif;
        }

        .kasuku-agreement-wrapper .agreement-header-center h1 {
          margin: 0 0 2px;
          font-size: 19px;
          font-weight: 700;
          color: #000000 !important;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }

        .kasuku-agreement-wrapper .agreement-header-center p {
          margin: 0 0 2px;
          font-size: 14px;
          font-weight: 700;
          color: #000000 !important;
        }

        .kasuku-agreement-wrapper .agreement-header-center h2 {
          margin: 8px 0 0;
          font-size: 18px;
          font-weight: 700;
          color: #000000 !important;
          text-transform: uppercase;
          text-decoration: underline;
          text-underline-offset: 4px;
          letter-spacing: 0.04em;
        }

        .kasuku-agreement-wrapper .section-title {
          font-size: 14px;
          font-weight: 700;
          color: #000000 !important;
          text-transform: uppercase;
          text-decoration: underline;
          text-underline-offset: 4px;
          margin-bottom: 8px;
        }

        .kasuku-agreement-wrapper .agreement-section {
          margin-bottom: 16px;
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

          .kasuku-pages-stack {
            transform: none !important;
          }

          .kasuku-agreement-wrapper {
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
            width: 100% !important;
          }

          .kasuku-agreement-wrapper .agreement-page {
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

          .kasuku-agreement-wrapper .agreement-page:last-of-type {
            page-break-after: auto !important;
            break-after: auto !important;
          }

          .no-print-only-when-empty {
            break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
}

/**
 * Reusable field matching the exact typography and colon alignment in PurchaseAgreementDocument.tsx
 */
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

/**
 * Bottom signature pair matching PurchaseAgreementDocument.tsx on Page 1
 */
function SignaturePair({ isPurchase = false }: { isPurchase?: boolean }) {
  return (
    <div className="flex items-center justify-between font-bold text-[13px] text-black uppercase tracking-wide pt-4 pb-1">
      <div>{isPurchase ? 'SIGNATURE OF THE BUYER' : 'SIGNATURE OF THE SELLER'}</div>
      <div>{isPurchase ? 'SIGNATURE OF THE SELLER' : 'SIGNATURE OF THE BUYER'}</div>
    </div>
  );
}
