"use server";

import { createAdminClient } from "@/src/lib/supabase/admin";
import { formatCurrencyInWords } from "@/lib/number-to-words";
import { revalidatePath } from "next/cache";
import {
  type ContractData,
  type ContractVehicleDetails,
  type ContractBuyerDetails,
  type ContractPaymentConditions,
  type ContractInstallmentRow,
  type ContractSignatures,
  CONTRACT_TERMS_AND_CONDITIONS,
  parseMakeModel,
  formatDateKenya,
  parseGuarantor,
  parseAddressAndPoBox,
  parseWitness,
  parseSpecialNotes,
  parseTrackerCharge,
} from "@/lib/contract-utils";

export async function getContractData(agreementId: string): Promise<ContractData | null> {
  try {
    const supabase = createAdminClient();

    // 1. Fetch financing agreement with joined client and vehicle
    const { data: ag, error } = await supabase
      .from("financing_agreements")
      .select(`
        *,
        client:clients(id, full_name, phone, client_id_number, email, notes),
        vehicle:vehicles(id, registration_no, make_model, sale_price, year, color, mileage, engine_capacity, transmission, fuel_type, chassis_no, engine_no)
      `)
      .eq("id", agreementId)
      .maybeSingle();

    if (error || !ag) {
      console.error("[getContractData] Agreement fetch error:", error);
      return null;
    }

    // 2. Fetch installments
    const { data: dbInstallments } = await supabase
      .from("financing_installments")
      .select("*")
      .eq("agreement_id", ag.id)
      .order("installment_number", { ascending: true });

    // 3. Process Vehicle Details
    const veh = ag.vehicle || {};
    const { make, model } = parseMakeModel(veh.make_model, veh.color);

    const vehicleDetails: ContractVehicleDetails = {
      id: veh.id || ag.vehicle_id,
      make: make || "N/A",
      model: model || "N/A",
      registrationNo: (veh.registration_no || "N/A").toUpperCase(),
      fuel: (veh.fuel_type || "PETROL").toUpperCase(),
      chassisNo: (veh.chassis_no || "").toUpperCase(),
      color: (veh.color || "").toUpperCase(),
      engineNo: (veh.engine_no || "").toUpperCase(),
      ratingCC: (veh.engine_capacity || "").toLowerCase(),
    };

    // 4. Process Buyer Details
    const client = ag.client || {};
    const { address, poBox } = parseAddressAndPoBox(client.notes);

    const buyerDetails: ContractBuyerDetails = {
      id: client.id || ag.client_id,
      fullName: (client.full_name || "N/A").toUpperCase(),
      idNumber: client.client_id_number || "N/A",
      phoneNumber: client.phone || "N/A",
      poBox: poBox || "",
      physicalAddress: address || "",
      occupation: "BUSINESS",
    };

    // 5. Process Payment Conditions
    const salePrice = Number(ag.sale_price) || 0;
    const depositPaid = Number(ag.deposit_paid) || 0;
    const tracker = parseTrackerCharge(ag.comment);
    const activeTrackerFee = tracker.includeTracker ? tracker.trackerFee : 0;
    
    // The contract's payment balance is vehicle price + active tracker charge minus deposit
    // before any scheduled payments are made, rather than the running balance (ag.balance).
    const fixedInitialBalance = Math.max(0, salePrice + activeTrackerFee - depositPaid);

    const payment: ContractPaymentConditions = {
      vehiclePrice: salePrice,
      vehiclePriceWords: formatCurrencyInWords(salePrice),
      includeTracker: tracker.includeTracker,
      trackerFee: tracker.trackerFee,
      trackerFeeWords: formatCurrencyInWords(tracker.trackerFee),
      deposit: depositPaid,
      depositWords: formatCurrencyInWords(depositPaid),
      balance: fixedInitialBalance,
      balanceWords: formatCurrencyInWords(fixedInitialBalance),
    };

    // 6. Process Installments
    let installments: ContractInstallmentRow[] = [];

    if (dbInstallments && dbInstallments.length > 0) {
      installments = dbInstallments.map((inst: any) => ({
        number: inst.installment_number,
        date: formatDateKenya(inst.due_date),
        amount: Number(inst.principal_due) || Number(inst.amount_due) || 0,
      }));
    } else if (fixedInitialBalance > 0) {
      // Auto-project schedule if not stored in DB
      const count = Number(ag.duration_months) || (ag.monthly_due ? Math.ceil(fixedInitialBalance / ag.monthly_due) : 12) || 12;
      const monthlyAmount = ag.monthly_due ? Number(ag.monthly_due) : Math.round(fixedInitialBalance / count);
      const startDate = ag.start_date && ag.start_date !== "1970-01-01" ? new Date(ag.start_date) : new Date();

      let allocatedSum = 0;
      for (let i = 1; i <= count; i++) {
        const dueDate = new Date(startDate);
        dueDate.setMonth(startDate.getMonth() + i);

        let rowAmt = monthlyAmount;
        if (i === count) {
          rowAmt = fixedInitialBalance - allocatedSum;
        } else {
          allocatedSum += rowAmt;
        }

        installments.push({
          number: i,
          date: formatDateKenya(dueDate.toISOString().split("T")[0]),
          amount: Math.max(0, rowAmt),
        });
      }
    }

    const totalInstallmentsAmount = installments.reduce((sum, item) => sum + item.amount, 0) || fixedInitialBalance;

    // 7. Process Signatures
    const buyerWitness = parseWitness(ag.comment, "GUARANTOR");
    const sellerWitness = parseWitness(ag.comment, "SELLER");
    const specialNotes = parseSpecialNotes(ag.comment);
    const dateText = formatDateKenya(ag.start_date);

    const signatures: ContractSignatures = {
      dateText: dateText,
      sellerName: "GEORGE DOLA ANDERE",
      sellerPhone: "0722263192",
      buyerName: buyerDetails.fullName,
      buyerIdNumber: buyerDetails.idNumber,
      buyerPhone: buyerDetails.phoneNumber,
      sellerWitnessName: sellerWitness.name || "",
      sellerWitnessId: sellerWitness.id || "",
      sellerWitnessPhone: sellerWitness.phone || "",
      buyerWitnessName: buyerWitness.name || "",
      buyerWitnessId: buyerWitness.id || "",
      buyerWitnessPhone: buyerWitness.phone || "",
    };

    return {
      id: ag.id,
      contractNo: ag.contract_no,
      agreementDate: dateText,
      status: ag.status,
      vehicle: vehicleDetails,
      buyer: buyerDetails,
      payment,
      installments,
      totalInstallmentsAmount,
      signatures,
      termsAndConditions: CONTRACT_TERMS_AND_CONDITIONS,
      specialNotes: specialNotes || "",
    };
  } catch (err) {
    console.error("[getContractData] Error:", err);
    return null;
  }
}

export async function updateVehicleContractDetails(params: {
  vehicleId: string;
  agreementId?: string;
  clientId?: string;
  // Vehicle details
  chassisNo?: string;
  engineNo?: string;
  color?: string;
  fuelType?: string;
  engineCapacity?: string;
  makeModel?: string;
  registrationNo?: string;
  // Buyer details
  buyerName?: string;
  buyerIdNumber?: string;
  buyerPhone?: string;
  buyerAddress?: string;
  buyerPoBox?: string;
  buyerOccupation?: string;
  // Payment conditions
  salePrice?: number;
  includeTracker?: boolean;
  trackerFee?: number;
  depositPaid?: number;
  balance?: number;
  // Signatures / Witnesses
  sellerName?: string;
  sellerPhone?: string;
  sellerWitnessName?: string;
  sellerWitnessId?: string;
  sellerWitnessPhone?: string;
  buyerWitnessName?: string;
  buyerWitnessId?: string;
  buyerWitnessPhone?: string;
  // Notes & Date
  specialNotes?: string;
  agreementDate?: string;
}) {
  try {
    const supabase = createAdminClient();

    // 1. Update vehicle record
    const vehicleUpdate: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (params.chassisNo !== undefined) vehicleUpdate.chassis_no = params.chassisNo.trim().toUpperCase() || null;
    if (params.engineNo !== undefined) vehicleUpdate.engine_no = params.engineNo.trim().toUpperCase() || null;
    if (params.color !== undefined) vehicleUpdate.color = params.color.trim().toUpperCase() || null;
    if (params.fuelType !== undefined) vehicleUpdate.fuel_type = params.fuelType.trim() || null;
    if (params.engineCapacity !== undefined) vehicleUpdate.engine_capacity = params.engineCapacity.trim().toLowerCase() || null;
    if (params.makeModel !== undefined) vehicleUpdate.make_model = params.makeModel.trim().toUpperCase() || null;
    if (params.registrationNo !== undefined) vehicleUpdate.registration_no = params.registrationNo.trim().toUpperCase() || null;
    if (params.salePrice !== undefined) vehicleUpdate.sale_price = Number(params.salePrice) || 0;

    const { error: vehError } = await (supabase
      .from("vehicles")
      .update(vehicleUpdate as any) as any)
      .eq("id", params.vehicleId);

    if (vehError) {
      console.warn("[updateVehicleContractDetails] Vehicle update warning:", vehError.message);
    }

    // 2. Locate or update client record if client details were passed
    let targetClientId = params.clientId;
    if (!targetClientId && params.agreementId) {
      const { data: agData } = await supabase
        .from("financing_agreements")
        .select("client_id")
        .eq("id", params.agreementId)
        .maybeSingle();
      if (agData?.client_id) {
        targetClientId = agData.client_id;
      }
    }

    if (targetClientId) {
      const clientUpdate: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (params.buyerName !== undefined) clientUpdate.full_name = params.buyerName.trim().toUpperCase() || null;
      if (params.buyerIdNumber !== undefined) clientUpdate.client_id_number = params.buyerIdNumber.trim().toUpperCase() || null;
      if (params.buyerPhone !== undefined) clientUpdate.phone = params.buyerPhone.trim() || null;

      if (params.buyerAddress !== undefined || params.buyerPoBox !== undefined) {
        const addr = params.buyerAddress?.trim().toUpperCase() || "";
        const po = params.buyerPoBox?.trim().toUpperCase() || "";
        if (addr && po && !addr.includes(po)) {
          clientUpdate.notes = `${po}, ${addr}`;
        } else if (addr) {
          clientUpdate.notes = addr;
        } else if (po) {
          clientUpdate.notes = po;
        } else {
          clientUpdate.notes = null;
        }
      }

      await (supabase
        .from("clients")
        .update(clientUpdate as any) as any)
        .eq("id", targetClientId);
    }

    // 3. Update financing agreement (comment, payment conditions)
    if (params.agreementId) {
      const agreementUpdate: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      if (params.salePrice !== undefined) {
        agreementUpdate.sale_price = Number(params.salePrice) || 0;
      }
      if (params.depositPaid !== undefined) {
        agreementUpdate.deposit_paid = Number(params.depositPaid) || 0;
      }
      if (params.balance !== undefined) {
        agreementUpdate.balance = Number(params.balance) || 0;
      }
      const appliedTrackerFee = params.includeTracker ? Math.max(0, Number(params.trackerFee) || 0) : 0;

      if (params.salePrice !== undefined && params.depositPaid !== undefined) {
        agreementUpdate.principal_amount = Math.max(
          0,
          (Number(params.salePrice) || 0) + appliedTrackerFee - (Number(params.depositPaid) || 0)
        );
      }

      const hasWitnessOrNoteParam =
        params.sellerWitnessName !== undefined ||
        params.sellerWitnessId !== undefined ||
        params.sellerWitnessPhone !== undefined ||
        params.buyerWitnessName !== undefined ||
        params.buyerWitnessId !== undefined ||
        params.buyerWitnessPhone !== undefined ||
        params.specialNotes !== undefined ||
        params.includeTracker !== undefined;

      if (hasWitnessOrNoteParam) {
        const commentLines: string[] = [];
        if (params.includeTracker) {
          commentLines.push(`TRACKER CHARGE: ${appliedTrackerFee}`);
        }
        if (params.sellerWitnessName?.trim() || params.sellerWitnessId?.trim() || params.sellerWitnessPhone?.trim()) {
          commentLines.push(
            `SELLER WITNESS: ${params.sellerWitnessName?.trim().toUpperCase() || ''} | ID: ${params.sellerWitnessId?.trim().toUpperCase() || ''} | PHONE: ${params.sellerWitnessPhone?.trim() || ''}`
          );
        }
        if (params.buyerWitnessName?.trim() || params.buyerWitnessId?.trim() || params.buyerWitnessPhone?.trim()) {
          commentLines.push(
            `GUARANTOR: ${params.buyerWitnessName?.trim().toUpperCase() || ''} | ID: ${params.buyerWitnessId?.trim().toUpperCase() || ''} | PHONE: ${params.buyerWitnessPhone?.trim() || ''}`
          );
        }
        if (params.specialNotes?.trim()) {
          commentLines.push(params.specialNotes.trim());
        }
        agreementUpdate.comment = commentLines.length > 0 ? commentLines.join("\n") : null;
      }

      await (supabase
        .from("financing_agreements")
        .update(agreementUpdate as any) as any)
        .eq("id", params.agreementId);
    }

    revalidatePath("/loans", "layout");
    revalidatePath("/admin/contracts", "layout");
    revalidatePath("/contracts", "layout");
    if (params.agreementId) {
      revalidatePath(`/loans/${params.agreementId}`, "layout");
      revalidatePath(`/loans/${params.agreementId}/contract`, "page");
      revalidatePath(`/contracts/${params.agreementId}`, "page");
    }
    if (params.vehicleId) {
      revalidatePath(`/vehicles/${params.vehicleId}`, "layout");
    }
    revalidatePath("/", "layout");

    return { success: true };
  } catch (err: any) {
    console.error("[updateVehicleContractDetails] Error:", err);
    return { success: false, error: err?.message || "Failed to update contract details" };
  }
}
