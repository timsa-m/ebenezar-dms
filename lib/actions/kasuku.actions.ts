"use server";

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/src/lib/supabase/admin';
import { requireAuthenticatedUser } from '@/lib/actions/user.actions';
import { logSecurityAudit } from '@/lib/security/audit';
import {
  calculateKasukuFinancials,
  type KasukuAgreementState,
  type KasukuDraftRecord,
} from '@/lib/kasuku-utils';
import type { Vehicle } from '@/src/types/database.types';

const LOCAL_DRAFTS_PATH = path.join(process.cwd(), 'scratch', 'kasuku_drafts.json');

function readLocalDrafts(): KasukuDraftRecord[] {
  try {
    if (!fs.existsSync(LOCAL_DRAFTS_PATH)) return [];
    const raw = fs.readFileSync(LOCAL_DRAFTS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDrafts(drafts: KasukuDraftRecord[]): void {
  try {
    const dir = path.dirname(LOCAL_DRAFTS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_DRAFTS_PATH, JSON.stringify(drafts, null, 2), 'utf8');
  } catch (err) {
    console.warn('[KasukuDrafts] Local write warning:', err);
  }
}

function mapDbRowToDraft(row: any): KasukuDraftRecord {
  return {
    id: row.id,
    agreementNo: row.agreement_no,
    status: row.status || 'draft',
    vehicleId: row.vehicle_id || null,
    buyerType: row.buyer_type || 'individual',
    buyerName: row.buyer_name || '',
    buyerIdNumber: row.buyer_id_number || '',
    buyerPhone: row.buyer_phone || '',
    buyerPhysicalAddress: row.buyer_physical_address || '',
    buyerPostalAddress: row.buyer_postal_address || '',
    buyerEmail: row.buyer_email || '',
    buyerOccupation: row.buyer_occupation || '',
    buyerCompanyContact: row.buyer_company_contact || '',
    purchasePrice: Number(row.purchase_price) || 0,
    depositAmount: Number(row.deposit_amount) || 0,
    additionalCharges: Number(row.additional_charges) || 0,
    discountAmount: Number(row.discount_amount) || 0,
    paymentMethod: row.payment_method || 'bank_transfer',
    paymentTerms: row.payment_terms || '',
    paymentDueDate: row.payment_due_date || '',
    instalmentDetails: row.instalment_details || '',
    agreementDate: row.agreement_date || '',
    agreementPlace: row.agreement_place || 'KISUMU',
    sellerName: row.seller_name || 'EBENEZAR ENTERPRISES LTD',
    sellerRepresentative: row.seller_representative || 'GEORGE DOLA ANDERE',
    sellerPhone: row.seller_phone || '0722263192',
    sellerAddress: row.seller_address || "PATEL'S, ONDIEK HIGHWAY, KISUMU",
    sellerPoBox: row.seller_po_box || 'P.O. BOX 3547 - 40100, KISUMU',
    sellerWitnessName: row.seller_witness_name || '',
    sellerWitnessId: row.seller_witness_id || '',
    sellerWitnessPhone: row.seller_witness_phone || '',
    buyerWitnessName: row.buyer_witness_name || '',
    buyerWitnessId: row.buyer_witness_id || '',
    buyerWitnessPhone: row.buyer_witness_phone || '',
    customNotes: row.custom_notes || '',
    termsAndConditions: Array.isArray(row.terms_and_conditions)
      ? row.terms_and_conditions
      : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    vehicleSummary: row.vehicle
      ? {
          id: row.vehicle.id,
          registration_no: row.vehicle.registration_no,
          make_model: row.vehicle.make_model,
          year: row.vehicle.year,
        }
      : null,
  };
}

/**
 * Fetches active inventory vehicles for Kasuku vehicle selection.
 * Excludes soft-deleted vehicles.
 */
export async function getKasukuVehiclesAction(): Promise<Vehicle[]> {
  await requireAuthenticatedUser();
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('vehicles')
    .select('*')
    .neq('status', 'deleted')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[getKasukuVehiclesAction] Error:', error);
    return [];
  }

  return (data || []) as Vehicle[];
}

/**
 * Retrieves saved Kasuku agreement drafts.
 */
export async function getKasukuDraftsAction(): Promise<KasukuDraftRecord[]> {
  await requireAuthenticatedUser();
  const supabase = createAdminClient();

  try {
    const { data, error } = await (supabase.from('kasuku_agreements' as any) as any)
      .select(`
        *,
        vehicle:vehicles(id, registration_no, make_model, year)
      `)
      .order('updated_at', { ascending: false })
      .limit(50);

    if (!error && Array.isArray(data)) {
      return data.map(mapDbRowToDraft);
    }
  } catch {
    // Fall back to local draft store if table migration hasn't run yet
  }

  return readLocalDrafts();
}

/**
 * Saves or updates a Kasuku agreement draft with server-side financial validation.
 */
export async function saveKasukuDraftAction(
  payload: KasukuAgreementState
): Promise<{ success: boolean; draft?: KasukuDraftRecord; error?: string }> {
  try {
    const user = await requireAuthenticatedUser();

    // Server-side financial validation (never trust client-computed totals)
    const activeTrackerFee = payload.includeTracker
      ? Math.max(0, Number(payload.trackerFee) || 0)
      : 0;
    const financials = calculateKasukuFinancials({
      purchasePrice: payload.purchasePrice,
      depositAmount: payload.depositAmount,
      additionalCharges: (Number(payload.additionalCharges) || 0) + activeTrackerFee,
      discountAmount: payload.discountAmount,
    });

    if (!financials.isValid) {
      return {
        success: false,
        error: financials.validationErrors.join(' '),
      };
    }

    if (!payload.agreementNo?.trim()) {
      return { success: false, error: 'Agreement reference number is required.' };
    }

    const supabase = createAdminClient();

    // Verify referenced vehicle exists if provided
    let vehicleSummary: KasukuDraftRecord['vehicleSummary'] = null;
    if (payload.vehicleId) {
      const { data: veh, error: vehErr } = await supabase
        .from('vehicles')
        .select('id, registration_no, make_model, year, status')
        .eq('id', payload.vehicleId)
        .maybeSingle();

      if (vehErr || !veh || veh.status === 'deleted') {
        return {
          success: false,
          error: 'The selected vehicle is no longer available in inventory.',
        };
      }

      vehicleSummary = {
        id: veh.id,
        registration_no: veh.registration_no,
        make_model: veh.make_model,
        year: veh.year,
      };
    }

    const now = new Date().toISOString();
    const recordId = payload.id || crypto.randomUUID();
    const dbRow = {
      id: recordId,
      agreement_no: payload.agreementNo.trim().toUpperCase(),
      status: payload.status || 'draft',
      vehicle_id: payload.vehicleId || null,
      buyer_type: payload.buyerType || 'individual',
      buyer_name: payload.buyerName?.trim() || '',
      buyer_id_number: payload.buyerIdNumber?.trim() || '',
      buyer_phone: payload.buyerPhone?.trim() || '',
      buyer_physical_address: payload.buyerPhysicalAddress?.trim() || '',
      buyer_postal_address: payload.buyerPostalAddress?.trim() || '',
      buyer_email: payload.buyerEmail?.trim() || '',
      buyer_occupation: payload.buyerOccupation?.trim() || '',
      buyer_company_contact: payload.buyerCompanyContact?.trim() || '',
      purchase_price: financials.purchasePrice,
      deposit_amount: financials.depositAmount,
      additional_charges: financials.additionalCharges,
      discount_amount: financials.discountAmount,
      outstanding_balance: financials.outstandingBalance,
      payment_method: payload.paymentMethod || 'bank_transfer',
      payment_terms: payload.paymentTerms || '',
      payment_due_date: payload.paymentDueDate || null,
      instalment_details: payload.instalmentDetails || '',
      agreement_date: payload.agreementDate || now.split('T')[0],
      agreement_place: payload.agreementPlace?.trim() || 'KISUMU',
      seller_name: payload.sellerName?.trim() || 'EBENEZAR ENTERPRISES LTD',
      seller_representative: payload.sellerRepresentative?.trim() || 'GEORGE DOLA ANDERE',
      seller_phone: payload.sellerPhone?.trim() || '0722263192',
      seller_address: payload.sellerAddress?.trim() || "PATEL'S, ONDIEK HIGHWAY, KISUMU",
      seller_po_box: payload.sellerPoBox?.trim() || 'P.O. BOX 3547 - 40100, KISUMU',
      seller_witness_name: payload.sellerWitnessName?.trim() || '',
      seller_witness_id: payload.sellerWitnessId?.trim() || '',
      seller_witness_phone: payload.sellerWitnessPhone?.trim() || '',
      buyer_witness_name: payload.buyerWitnessName?.trim() || '',
      buyer_witness_id: payload.buyerWitnessId?.trim() || '',
      buyer_witness_phone: payload.buyerWitnessPhone?.trim() || '',
      custom_notes: payload.customNotes || '',
      terms_and_conditions: payload.termsAndConditions || [],
      updated_by: user.$id,
      updated_at: now,
    };

    let savedDraft: KasukuDraftRecord | null = null;

    try {
      const { data: existing } = await (supabase.from('kasuku_agreements' as any) as any)
        .select('id, created_at')
        .eq('id', recordId)
        .maybeSingle();

      if (existing) {
        const { data: updated, error: updErr } = await (supabase.from('kasuku_agreements' as any) as any)
          .update(dbRow)
          .eq('id', recordId)
          .select('*')
          .single();
        if (!updErr && updated) {
          savedDraft = { ...mapDbRowToDraft(updated), vehicleSummary };
        }
      } else {
        const { data: inserted, error: insErr } = await (supabase.from('kasuku_agreements' as any) as any)
          .insert({ ...dbRow, created_by: user.$id, created_at: now })
          .select('*')
          .single();
        if (!insErr && inserted) {
          savedDraft = { ...mapDbRowToDraft(inserted), vehicleSummary };
        }
      }
    } catch {
      // Fall back to local store if table migration isn't applied yet
    }

    if (!savedDraft) {
      const local = readLocalDrafts();
      const idx = local.findIndex((d) => d.id === recordId);
      const createdAt = idx >= 0 ? local[idx].createdAt : now;
      savedDraft = {
        ...payload,
        id: recordId,
        purchasePrice: financials.purchasePrice,
        depositAmount: financials.depositAmount,
        additionalCharges: financials.additionalCharges,
        discountAmount: financials.discountAmount,
        createdAt,
        updatedAt: now,
        vehicleSummary,
      };
      if (idx >= 0) {
        local[idx] = savedDraft;
      } else {
        local.unshift(savedDraft);
      }
      writeLocalDrafts(local);
    }

    // Security audit log (non-blocking)
    logSecurityAudit({
      userId: user.$id,
      action: payload.id ? 'KASUKU_DRAFT_UPDATED' : 'KASUKU_DRAFT_CREATED',
      resourceType: 'kasuku_agreement',
      resourceId: savedDraft.id,
      status: 'SUCCESS',
      metadata: {
        agreementNo: savedDraft.agreementNo,
        vehicleId: savedDraft.vehicleId,
        purchasePrice: financials.purchasePrice,
        outstandingBalance: financials.outstandingBalance,
      },
    }).catch(() => {});

    revalidatePath('/kasuku');
    return { success: true, draft: savedDraft };
  } catch (err: any) {
    console.error('[saveKasukuDraftAction] Error:', err);
    return { success: false, error: err?.message || 'Failed to save agreement draft.' };
  }
}

/**
 * Deletes a saved Kasuku agreement draft.
 */
export async function deleteKasukuDraftAction(
  draftId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireAuthenticatedUser();
    const supabase = createAdminClient();

    try {
      await (supabase.from('kasuku_agreements' as any) as any)
        .delete()
        .eq('id', draftId);
    } catch {
      // Ignore if table not present
    }

    const local = readLocalDrafts().filter((d) => d.id !== draftId);
    writeLocalDrafts(local);

    revalidatePath('/kasuku');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete draft.' };
  }
}
