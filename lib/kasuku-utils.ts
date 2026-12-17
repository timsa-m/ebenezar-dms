import { CONTRACT_TERMS_AND_CONDITIONS } from '@/lib/contract-utils';
import type { Vehicle } from '@/src/types/database.types';

export type KasukuBuyerType = 'individual' | 'company';

export type KasukuPaymentMethod =
  | 'cash'
  | 'mpesa'
  | 'bank_transfer'
  | 'cheque'
  | 'hire_purchase';

export interface KasukuFinancialInput {
  purchasePrice: number;
  depositAmount: number;
  additionalCharges: number;
  discountAmount: number;
}

export interface KasukuFinancialSummary {
  purchasePrice: number;
  depositAmount: number;
  additionalCharges: number;
  discountAmount: number;
  grossTotal: number;
  netPayable: number;
  outstandingBalance: number;
  isValid: boolean;
  validationErrors: string[];
}

export interface KasukuAgreementState {
  id?: string;
  agreementNo: string;
  status: 'draft' | 'prepared' | 'archived';
  vehicleId: string | null;

  // Buyer
  buyerType: KasukuBuyerType;
  buyerName: string;
  buyerIdNumber: string;
  buyerPhone: string;
  buyerPhysicalAddress: string;
  buyerPostalAddress: string;
  buyerEmail: string;
  buyerOccupation: string;
  buyerCompanyContact: string;

  // Financials
  purchasePrice: number;
  includeTracker?: boolean;
  trackerFee?: number;
  depositAmount: number;
  additionalCharges: number;
  discountAmount: number;
  paymentMethod: KasukuPaymentMethod;
  paymentTerms: string;
  paymentDueDate: string;
  instalmentDetails: string;

  // Agreement Info
  agreementDate: string;
  agreementPlace: string;
  sellerName: string;
  sellerRepresentative: string;
  sellerPhone: string;
  sellerAddress: string;
  sellerPoBox: string;

  // Witnesses
  sellerWitnessName: string;
  sellerWitnessId: string;
  sellerWitnessPhone: string;
  buyerWitnessName: string;
  buyerWitnessId: string;
  buyerWitnessPhone: string;

  // Notes & Terms
  customNotes: string;
  termsAndConditions: string[];
}

export interface KasukuDraftRecord extends KasukuAgreementState {
  id: string;
  createdAt: string;
  updatedAt: string;
  vehicleSummary?: {
    id: string;
    registration_no: string;
    make_model: string;
    year: number | null;
  } | null;
}

/**
 * Safely rounds currency values to 2 decimal places.
 */
export function roundKes(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Single source of truth for Kasuku purchase agreement financial calculations.
 * Shared across the configuration panel, live preview, and server validation.
 */
export function calculateKasukuFinancials(
  input: KasukuFinancialInput
): KasukuFinancialSummary {
  const validationErrors: string[] = [];

  const rawPrice = Number(input.purchasePrice);
  const rawDeposit = Number(input.depositAmount);
  const rawCharges = Number(input.additionalCharges);
  const rawDiscount = Number(input.discountAmount);

  if (!Number.isFinite(rawPrice) || rawPrice < 0) {
    validationErrors.push('Vehicle purchase price cannot be negative or invalid.');
  }
  if (!Number.isFinite(rawDeposit) || rawDeposit < 0) {
    validationErrors.push('Deposit amount cannot be negative or invalid.');
  }
  if (!Number.isFinite(rawCharges) || rawCharges < 0) {
    validationErrors.push('Additional charges cannot be negative or invalid.');
  }
  if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
    validationErrors.push('Discount amount cannot be negative or invalid.');
  }

  const purchasePrice = roundKes(Math.max(0, Number.isFinite(rawPrice) ? rawPrice : 0));
  const depositAmount = roundKes(Math.max(0, Number.isFinite(rawDeposit) ? rawDeposit : 0));
  const additionalCharges = roundKes(Math.max(0, Number.isFinite(rawCharges) ? rawCharges : 0));
  const discountAmount = roundKes(Math.max(0, Number.isFinite(rawDiscount) ? rawDiscount : 0));

  const grossTotal = roundKes(purchasePrice + additionalCharges);
  const netPayable = roundKes(Math.max(0, grossTotal - discountAmount));

  if (discountAmount > grossTotal && grossTotal > 0) {
    validationErrors.push('Discount cannot exceed the total of Purchase Price + Additional Charges.');
  }

  if (depositAmount > netPayable && netPayable > 0) {
    validationErrors.push('Deposit cannot exceed the Net Payable amount.');
  }

  const rawBalance = roundKes(purchasePrice - depositAmount + additionalCharges - discountAmount);
  const outstandingBalance = roundKes(Math.max(0, rawBalance));

  return {
    purchasePrice,
    depositAmount,
    additionalCharges,
    discountAmount,
    grossTotal,
    netPayable,
    outstandingBalance,
    isValid: validationErrors.length === 0,
    validationErrors,
  };
}

export function formatKes(amount: number, includeDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `KES ${safe.toLocaleString('en-KE', {
    minimumFractionDigits: includeDecimals ? 2 : 0,
    maximumFractionDigits: includeDecimals ? 2 : 0,
  })}`;
}

export function formatLowerCc(val?: string | number | null): string {
  if (!val) return '';
  const s = String(val).trim().toLowerCase();
  if (!s) return '';
  if (/^\d+$/.test(s)) return `${s}cc`;
  return s.replace(/\s*cc$/i, 'cc');
}

export function generateKasukuRefNo(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KSK-${y}${m}${d}-${rand}`;
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function createInitialKasukuState(vehicle?: Vehicle | null): KasukuAgreementState {
  return {
    agreementNo: generateKasukuRefNo(),
    status: 'draft',
    vehicleId: vehicle?.id ?? null,

    buyerType: 'individual',
    buyerName: '',
    buyerIdNumber: '',
    buyerPhone: '',
    buyerPhysicalAddress: '',
    buyerPostalAddress: '',
    buyerEmail: '',
    buyerOccupation: '',
    buyerCompanyContact: '',

    purchasePrice: vehicle?.sale_price ? Number(vehicle.sale_price) : 0,
    includeTracker: false,
    trackerFee: 0,
    depositAmount: 0,
    additionalCharges: 0,
    discountAmount: 0,
    paymentMethod: 'bank_transfer',
    paymentTerms: '',
    paymentDueDate: '',
    instalmentDetails: '',

    agreementDate: getTodayIsoDate(),
    agreementPlace: 'KISUMU',
    sellerName: 'EBENEZAR ENT. CAR BAZAAR',
    sellerRepresentative: 'GEORGE DOLA ANDERE',
    sellerPhone: '0722263192',
    sellerAddress: 'PATEL’S, ONDIEK HIGHWAY, KISUMU',
    sellerPoBox: 'P.O. BOX 3547 - 40100',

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
