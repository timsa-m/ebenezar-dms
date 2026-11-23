-- =============================================================================
-- Migration: Todoist Team Workspace Integration & DMS Automation Engine
-- Ebenezar Enterprises LTD — DMS
-- =============================================================================
-- Fully idempotent migration.

-- ---------------------------------------------------------------------------
-- 1. integration_connections
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_connections (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider                    text NOT NULL DEFAULT 'todoist',
  connection_status           text NOT NULL DEFAULT 'disconnected', -- 'connected', 'disconnected', 'error', 'expired'
  encrypted_credentials       text,                                 -- AES-256-GCM encrypted access/refresh token & secret
  workspace_id                text,                                 -- Todoist team workspace ID
  workspace_name              text,                                 -- e.g. "Ebenezar Enterprises LTD"
  connected_account_email     text,
  connected_account_name      text,
  token_expiry                timestamptz,
  last_health_check_at        timestamptz,
  health_status               text DEFAULT 'unknown',               -- 'healthy', 'degraded', 'error'
  error_message               text,
  metadata                    jsonb DEFAULT '{}',
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_provider UNIQUE (provider)
);

CREATE INDEX IF NOT EXISTS idx_integration_connections_status ON public.integration_connections(connection_status);

-- ---------------------------------------------------------------------------
-- 2. integration_projects
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_projects (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id               uuid NOT NULL REFERENCES public.integration_connections(id) ON DELETE CASCADE,
  todoist_project_id          text NOT NULL,
  todoist_project_name        text NOT NULL,
  module_key                  text NOT NULL,                        -- 'vehicle_documentation', 'vehicle_operations', 'insurance_compliance', 'sales_customer_followup', 'finance_collections', 'internal_operations'
  is_active                   boolean NOT NULL DEFAULT true,
  metadata                    jsonb DEFAULT '{}',
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_project_module UNIQUE (connection_id, module_key)
);

CREATE INDEX IF NOT EXISTS idx_integration_projects_module ON public.integration_projects(module_key);
CREATE INDEX IF NOT EXISTS idx_integration_projects_todoist_id ON public.integration_projects(todoist_project_id);

-- ---------------------------------------------------------------------------
-- 3. automation_rules
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.automation_rules (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name                   text NOT NULL,
  module_key                  text NOT NULL,                        -- e.g. 'vehicle_documentation'
  trigger_event               text NOT NULL,                        -- e.g. 'vehicle.created', 'vehicle.sale.qualifying'
  is_enabled                  boolean NOT NULL DEFAULT true,
  destination_project_id      text,                                 -- Overrides project if set, otherwise uses integration_projects
  default_assignee_id         uuid REFERENCES public.users(id),     -- DMS staff user
  default_todoist_assignee_id text,                                 -- Todoist collaborator ID
  priority                    int NOT NULL DEFAULT 1,               -- 1 (Normal) to 4 (Urgent)
  due_date_policy             text NOT NULL DEFAULT 'immediately',  -- 'immediately', '+1_day', '+2_days', '+7_days'
  reminder_policy             text,
  conditions                  jsonb NOT NULL DEFAULT '{}',          -- Filter criteria
  created_by                  uuid REFERENCES public.users(id),
  updated_by                  uuid REFERENCES public.users(id),
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_automation_rule_trigger UNIQUE (trigger_event, module_key)
);

CREATE INDEX IF NOT EXISTS idx_automation_rules_trigger ON public.automation_rules(trigger_event) WHERE is_enabled = true;

-- ---------------------------------------------------------------------------
-- 4. automation_events (Transactional Outbox)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.automation_events (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type                  text NOT NULL,                        -- e.g. 'vehicle.created'
  entity_type                 text NOT NULL,                        -- 'vehicle', 'financing_agreement', etc.
  entity_id                   text NOT NULL,
  event_source                text NOT NULL DEFAULT 'dms',          -- 'dms', 'todoist_webhook'
  triggering_user_id          uuid REFERENCES public.users(id),
  payload                     jsonb NOT NULL DEFAULT '{}',
  processing_status           text NOT NULL DEFAULT 'pending',      -- 'pending', 'processing', 'completed', 'failed', 'ignored'
  idempotency_key             text NOT NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  processed_at                timestamptz,
  CONSTRAINT uq_automation_event_idempotency UNIQUE (idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_automation_events_pending ON public.automation_events(processing_status) WHERE processing_status = 'pending';
CREATE INDEX IF NOT EXISTS idx_automation_events_entity ON public.automation_events(entity_type, entity_id);

-- ---------------------------------------------------------------------------
-- 5. automation_jobs (Durable Queue)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.automation_jobs (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id                    uuid NOT NULL REFERENCES public.automation_events(id) ON DELETE CASCADE,
  rule_id                     uuid REFERENCES public.automation_rules(id) ON DELETE SET NULL,
  job_status                  text NOT NULL DEFAULT 'pending',      -- 'pending', 'processing', 'completed', 'failed', 'dead_letter'
  attempt_count               int NOT NULL DEFAULT 0,
  max_attempts                int NOT NULL DEFAULT 5,
  next_retry_at               timestamptz NOT NULL DEFAULT now(),
  last_error                  text,
  locked_at                   timestamptz,
  locked_by                   text,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  completed_at                timestamptz
);

CREATE INDEX IF NOT EXISTS idx_automation_jobs_queue ON public.automation_jobs(job_status, next_retry_at) WHERE job_status IN ('pending', 'failed');
CREATE INDEX IF NOT EXISTS idx_automation_jobs_event_id ON public.automation_jobs(event_id);

-- ---------------------------------------------------------------------------
-- 6. external_task_mappings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.external_task_mappings (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider                    text NOT NULL DEFAULT 'todoist',
  todoist_task_id             text NOT NULL,
  todoist_parent_task_id      text,
  dms_entity_type             text NOT NULL,                        -- 'vehicle', 'handover', 'accessory', 'logbook_transfer'
  dms_entity_id               text NOT NULL,                        -- e.g. vehicle.id or handover.id
  workflow_action             text NOT NULL,                        -- e.g. 'parent_documentation', 'logbook_availability', 'spare_tire', 'jack', 'wheel_spanner', etc.
  rule_id                     uuid REFERENCES public.automation_rules(id) ON DELETE SET NULL,
  task_status                 text NOT NULL DEFAULT 'open',         -- 'open', 'completed', 'reopened', 'deleted'
  last_sync_direction         text,                                 -- 'dms_to_todoist', 'todoist_to_dms'
  last_synced_at              timestamptz NOT NULL DEFAULT now(),
  metadata                    jsonb NOT NULL DEFAULT '{}',
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_external_task_mapping_action UNIQUE (provider, dms_entity_type, dms_entity_id, workflow_action)
);

CREATE INDEX IF NOT EXISTS idx_external_task_todoist_id ON public.external_task_mappings(todoist_task_id);
CREATE INDEX IF NOT EXISTS idx_external_task_parent_id ON public.external_task_mappings(todoist_parent_task_id);
CREATE INDEX IF NOT EXISTS idx_external_task_dms_entity ON public.external_task_mappings(dms_entity_type, dms_entity_id);

-- ---------------------------------------------------------------------------
-- 7. staff_todoist_mappings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_todoist_mappings (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  todoist_user_id             text NOT NULL,
  todoist_email               text,
  todoist_name                text,
  user_id                     uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role                        text,
  assignment_permissions      jsonb NOT NULL DEFAULT '[]',
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_staff_todoist_user UNIQUE (todoist_user_id),
  CONSTRAINT uq_staff_dms_user UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_todoist_user_id ON public.staff_todoist_mappings(todoist_user_id);

-- ---------------------------------------------------------------------------
-- 8. integration_logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_logs (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation                   text NOT NULL,                        -- 'oauth_connect', 'oauth_disconnect', 'task_create', 'webhook_sync', 'job_retry', etc.
  entity_type                 text,
  entity_id                   text,
  external_task_id            text,
  request_status              text NOT NULL,                        -- 'success', 'failure', 'warning', 'info'
  details                     jsonb,
  error_details               text,
  execution_duration_ms       int,
  performed_by                uuid REFERENCES public.users(id),
  created_at                  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_integration_logs_created ON public.integration_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_integration_logs_status ON public.integration_logs(request_status);

-- ---------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
ALTER TABLE public.integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_projects    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_rules        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_jobs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_task_mappings   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_todoist_mappings   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_logs         ENABLE ROW LEVEL SECURITY;

-- Service role full access policies
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'integration_connections',
    'integration_projects',
    'automation_rules',
    'automation_events',
    'automation_jobs',
    'external_task_mappings',
    'staff_todoist_mappings',
    'integration_logs'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Service role full access - %1$s" ON public.%1$s;', t);
    EXECUTE format('CREATE POLICY "Service role full access - %1$s" ON public.%1$s FOR ALL USING (true) WITH CHECK (true);', t);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. AUTO-UPDATE UPDATED_AT TRIGGER
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'integration_connections',
    'integration_projects',
    'automation_rules',
    'external_task_mappings',
    'staff_todoist_mappings'
  ]
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS trg_set_updated_at_%1$s ON public.%1$s;
      CREATE TRIGGER trg_set_updated_at_%1$s
        BEFORE UPDATE ON public.%1$s
        FOR EACH ROW EXECUTE FUNCTION public.set_handover_updated_at();
    ', t);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 11. DEFAULT AUTOMATION RULES SEED
-- ---------------------------------------------------------------------------
INSERT INTO public.automation_rules (rule_name, module_key, trigger_event, is_enabled, priority, due_date_policy)
VALUES
  ('Vehicle Acquisition & Documentation Checklist', 'vehicle_documentation', 'vehicle.created', true, 3, 'immediately'),
  ('Client Logbook Transfer & Ownership Clearance', 'sales_customer_followup', 'vehicle.sale.qualifying', true, 2, '+2_days'),
  ('Routine Vehicle Operations & Maintenance', 'vehicle_operations', 'vehicle.service.due', false, 1, '+1_day'),
  ('Insurance Expiry & Compliance Follow-up', 'insurance_compliance', 'vehicle.insurance.expiring', false, 3, '+7_days'),
  ('Overdue Contract & Arrears Collection Escalation', 'finance_collections', 'contract.overdue', false, 4, 'immediately'),
  ('Internal Operational Task Assignment', 'internal_operations', 'internal.task.assigned', false, 1, 'immediately')
ON CONFLICT (trigger_event, module_key) DO NOTHING;
