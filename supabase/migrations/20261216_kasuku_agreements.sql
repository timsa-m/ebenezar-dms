-- Migration: Create kasuku_agreements table for Kasuku Motor Vehicle Purchase Agreement Builder
-- Stores draft and prepared purchase agreements linked to inventory vehicles without duplicating vehicle data.

CREATE TABLE IF NOT EXISTS public.kasuku_agreements (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    agreement_no text NOT NULL,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'prepared', 'archived')),
    vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
    
    -- Buyer Details
    buyer_type text NOT NULL DEFAULT 'individual' CHECK (buyer_type IN ('individual', 'company')),
    buyer_name text NOT NULL DEFAULT '',
    buyer_id_number text DEFAULT '',
    buyer_phone text DEFAULT '',
    buyer_physical_address text DEFAULT '',
    buyer_postal_address text DEFAULT '',
    buyer_email text DEFAULT '',
    buyer_occupation text DEFAULT '',
    buyer_company_contact text DEFAULT '',

    -- Financial Configuration (server-validated)
    purchase_price numeric NOT NULL DEFAULT 0,
    deposit_amount numeric NOT NULL DEFAULT 0,
    additional_charges numeric NOT NULL DEFAULT 0,
    discount_amount numeric NOT NULL DEFAULT 0,
    outstanding_balance numeric NOT NULL DEFAULT 0,
    payment_method text NOT NULL DEFAULT 'bank_transfer',
    payment_terms text DEFAULT '',
    payment_due_date date,
    instalment_details text DEFAULT '',

    -- Agreement Metadata & Terms
    agreement_date date DEFAULT CURRENT_DATE,
    agreement_place text DEFAULT 'KISUMU',
    seller_name text DEFAULT 'EBENEZAR ENTERPRISES LTD',
    seller_representative text DEFAULT 'GEORGE DOLA ANDERE',
    seller_phone text DEFAULT '0722263192',
    seller_address text DEFAULT 'PATEL''S, ONDIEK HIGHWAY, KISUMU',
    seller_po_box text DEFAULT 'P.O. BOX 3547 - 40100, KISUMU',
    seller_witness_name text DEFAULT '',
    seller_witness_id text DEFAULT '',
    seller_witness_phone text DEFAULT '',
    buyer_witness_name text DEFAULT '',
    buyer_witness_id text DEFAULT '',
    buyer_witness_phone text DEFAULT '',
    custom_notes text DEFAULT '',
    terms_and_conditions jsonb NOT NULL DEFAULT '[]'::jsonb,

    -- Audit & Ownership
    created_by uuid,
    updated_by uuid,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kasuku_agreements_vehicle_id ON public.kasuku_agreements(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_kasuku_agreements_status ON public.kasuku_agreements(status);
CREATE INDEX IF NOT EXISTS idx_kasuku_agreements_updated_at ON public.kasuku_agreements(updated_at DESC);

ALTER TABLE public.kasuku_agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated read access to kasuku_agreements"
    ON public.kasuku_agreements FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated insert access to kasuku_agreements"
    ON public.kasuku_agreements FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow authenticated update access to kasuku_agreements"
    ON public.kasuku_agreements FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated delete access to kasuku_agreements"
    ON public.kasuku_agreements FOR DELETE TO authenticated USING (true);
