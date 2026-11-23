import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createSupabaseAdminClient } from '@/lib/supabase';
import {
  IntegrationConnectionRecord,
  IntegrationProjectRecord,
  AutomationRuleRecord,
  AutomationEventRecord,
  AutomationJobRecord,
  ExternalTaskMappingRecord,
  StaffTodoistMappingRecord,
  IntegrationLogRecord,
} from '@/types/todoist.types';

export interface TodoistStoreSchema {
  connections: IntegrationConnectionRecord[];
  projects: IntegrationProjectRecord[];
  rules: AutomationRuleRecord[];
  events: AutomationEventRecord[];
  jobs: AutomationJobRecord[];
  mappings: ExternalTaskMappingRecord[];
  staffMappings: StaffTodoistMappingRecord[];
  logs: IntegrationLogRecord[];
  oauthStates: Record<string, { createdAt: string; redirectUri?: string }>;
}

const STORE_PATH = path.join(process.cwd(), 'scratch', 'todoist_store.json');

export const DEFAULT_RULES: AutomationRuleRecord[] = [
  {
    id: 'rule-vehicle-acquisition-docs',
    rule_name: 'Vehicle Acquisition Documentation Checklist',
    module: 'vehicle_operations',
    trigger_event: 'vehicle.created',
    enabled: true,
    destination_project_id: 'default',
    priority: 3,
    due_date_policy: { offset_days: 1, policy: 'business_days' },
    reminder_configuration: { enabled: true, minutes_before: 120 },
    conditions: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'rule-company-ownership-transfer',
    rule_name: 'Company Ownership Transfer Workflow',
    module: 'vehicle_operations',
    trigger_event: 'vehicle.purchase_recorded',
    enabled: true,
    destination_project_id: 'default',
    priority: 2,
    due_date_policy: { offset_days: 3, policy: 'business_days' },
    reminder_configuration: { enabled: true, minutes_before: 120 },
    conditions: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'rule-client-logbook-transfer',
    rule_name: 'Client Logbook Transfer Workflow',
    module: 'insurance_compliance',
    trigger_event: 'sale.completed',
    enabled: true,
    destination_project_id: 'default',
    priority: 4,
    due_date_policy: { offset_days: 2, policy: 'business_days' },
    reminder_configuration: { enabled: true, minutes_before: 60 },
    conditions: { require_financial_clearance: true },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'rule-vehicle-post-purchase-inspection',
    rule_name: 'Post-Purchase Mechanical Handover Review',
    module: 'vehicle_operations',
    trigger_event: 'handover.incoming_created',
    enabled: true,
    destination_project_id: 'default',
    priority: 2,
    due_date_policy: { offset_days: 2, policy: 'calendar_days' },
    reminder_configuration: { enabled: false },
    conditions: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function getLocalStore(): TodoistStoreSchema {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const defaultStore: TodoistStoreSchema = {
        connections: [],
        projects: [],
        rules: DEFAULT_RULES,
        events: [],
        jobs: [],
        mappings: [],
        staffMappings: [],
        logs: [],
        oauthStates: {},
      };
      const dir = path.dirname(STORE_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(defaultStore, null, 2), 'utf8');
      return defaultStore;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed.rules || parsed.rules.length === 0) {
      parsed.rules = DEFAULT_RULES;
    }
    if (!parsed.oauthStates) parsed.oauthStates = {};
    return parsed;
  } catch (err) {
    console.warn('[TodoistStore] Error reading local store, resetting:', err);
    return {
      connections: [],
      projects: [],
      rules: DEFAULT_RULES,
      events: [],
      jobs: [],
      mappings: [],
      staffMappings: [],
      logs: [],
      oauthStates: {},
    };
  }
}

export function saveLocalStore(store: TodoistStoreSchema): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('[TodoistStore] Error saving store:', err);
  }
}

function ensureUUID(id?: string | null): string {
  if (id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return id;
  }
  return crypto.randomUUID();
}

// ---------------------------------------------------------------------------
// Store Operations (Supabase with Local Resilient Fallback)
// ---------------------------------------------------------------------------

export async function getActiveConnection(): Promise<IntegrationConnectionRecord | null> {
  // If an API token is provided in .env, use it directly as official connection
  const envToken = process.env.TODOIST_API_TOKEN?.trim();
  if (envToken) {
    const { encryptCredential } = await import('@/lib/todoist/crypto');
    return {
      id: '00000000-0000-4000-8000-000000000001',
      provider: 'todoist',
      connection_status: 'connected',
      encrypted_credentials: encryptCredential(envToken),
      workspace_id: 'ebenezar-env-workspace',
      workspace_name: 'Ebenezar Enterprises LTD',
      connected_account_email: null,
      connected_account_name: 'Ebenezar Admin (.env API Token)',
      token_expires_at: null,
      last_health_check_at: new Date().toISOString(),
      last_error: null,
      metadata: { source: 'env' },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('integration_connections')
      .select('*')
      .eq('provider', 'todoist')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (!error && data) return data as IntegrationConnectionRecord;
  } catch (err) {
    // fallback
  }

  const store = getLocalStore();
  const conn = store.connections.find((c) => c.provider === 'todoist');
  return conn || null;
}

export async function saveConnection(
  connection: Partial<IntegrationConnectionRecord>
): Promise<IntegrationConnectionRecord> {
  const store = getLocalStore();
  const existingIdx = store.connections.findIndex((c) => c.provider === 'todoist');

  const now = new Date().toISOString();
  const recordId = ensureUUID(connection.id || (existingIdx >= 0 ? store.connections[existingIdx].id : null));

  const record: IntegrationConnectionRecord = {
    id: recordId,
    provider: 'todoist',
    connection_status: connection.connection_status || 'connected',
    encrypted_credentials: connection.encrypted_credentials || '',
    workspace_id: connection.workspace_id || null,
    workspace_name: connection.workspace_name || 'Ebenezar Enterprises LTD',
    connected_account_email: connection.connected_account_email || null,
    connected_account_name: connection.connected_account_name || null,
    token_expires_at: connection.token_expires_at || null,
    last_health_check_at: connection.last_health_check_at || now,
    last_error: connection.last_error || null,
    metadata: connection.metadata || {},
    created_at: existingIdx >= 0 ? store.connections[existingIdx].created_at : now,
    updated_at: now,
  };

  if (existingIdx >= 0) {
    store.connections[existingIdx] = record;
  } else {
    store.connections.unshift(record);
  }
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('integration_connections').upsert(record);
  } catch (err) {
    // Local store already saved
  }

  return record;
}

export async function removeConnection(): Promise<void> {
  const store = getLocalStore();
  store.connections = store.connections.filter((c) => c.provider !== 'todoist');
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('integration_connections').delete().eq('provider', 'todoist');
  } catch (err) {
    // Local store already updated
  }
}

// ---------------------------------------------------------------------------
// Projects Store
// ---------------------------------------------------------------------------

export async function getIntegrationProjects(): Promise<IntegrationProjectRecord[]> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('integration_projects')
      .select('*')
      .order('created_at', { ascending: true });

    if (!error && data && data.length > 0) return data as IntegrationProjectRecord[];
  } catch (err) {
    // fallback
  }

  return getLocalStore().projects;
}

export async function saveIntegrationProjects(
  projects: Partial<IntegrationProjectRecord>[]
): Promise<void> {
  const store = getLocalStore();
  const now = new Date().toISOString();

  for (const p of projects) {
    if (!p.todoist_project_id) continue;
    const idx = store.projects.findIndex((item) => item.todoist_project_id === p.todoist_project_id);
    const recordId = ensureUUID(p.id || (idx >= 0 ? store.projects[idx].id : null));
    const connId = ensureUUID(p.connection_id || store.connections[0]?.id);
    const updated: IntegrationProjectRecord = {
      id: recordId,
      connection_id: connId,
      todoist_project_id: p.todoist_project_id,
      todoist_project_name: p.todoist_project_name || '',
      associated_module: p.associated_module || 'vehicle_operations',
      is_active: p.is_active !== undefined ? p.is_active : true,
      configuration_metadata: p.configuration_metadata || {},
      created_at: idx >= 0 ? store.projects[idx].created_at : now,
      updated_at: now,
    };

    if (idx >= 0) {
      store.projects[idx] = updated;
    } else {
      store.projects.push(updated);
    }
  }

  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('integration_projects').upsert(store.projects);
  } catch (err) {
    // fallback
  }
}

// ---------------------------------------------------------------------------
// Automation Rules Store
// ---------------------------------------------------------------------------

export async function getAutomationRules(): Promise<AutomationRuleRecord[]> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('automation_rules')
      .select('*')
      .order('priority', { ascending: false });

    if (!error && data && data.length > 0) {
      return data.map((r: any) => ({
        ...r,
        enabled: r.is_enabled !== undefined ? r.is_enabled : (r.enabled !== undefined ? r.enabled : true),
        module: r.module_key || r.module || 'vehicle_operations',
      })) as AutomationRuleRecord[];
    }
  } catch (err) {
    // fallback
  }

  const localRules = getLocalStore().rules;
  if (!localRules || localRules.length === 0) {
    return DEFAULT_RULES;
  }
  return localRules;
}

export async function updateAutomationRule(
  id: string,
  updates: Partial<AutomationRuleRecord>
): Promise<AutomationRuleRecord | null> {
  const store = getLocalStore();
  const idx = store.rules.findIndex((r) => r.id === id);
  if (idx === -1) return null;

  store.rules[idx] = {
    ...store.rules[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('automation_rules').update(store.rules[idx]).eq('id', id);
  } catch (err) {
    // fallback
  }

  return store.rules[idx];
}

// ---------------------------------------------------------------------------
// Events & Jobs (Transactional Outbox)
// ---------------------------------------------------------------------------

export async function createAutomationEvent(
  event: Partial<AutomationEventRecord>
): Promise<AutomationEventRecord> {
  const store = getLocalStore();
  const id = event.id || crypto.randomUUID();
  const record: AutomationEventRecord = {
    id,
    event_type: event.event_type || 'vehicle.created',
    entity_type: event.entity_type || 'vehicle',
    entity_id: event.entity_id || '',
    event_source: event.event_source || 'dms',
    triggering_user_id: event.triggering_user_id || null,
    event_payload: event.event_payload || {},
    event_timestamp: event.event_timestamp || new Date().toISOString(),
    processing_status: 'pending',
    idempotency_key: event.idempotency_key || 'idem-' + Date.now(),
    created_at: new Date().toISOString(),
  };

  store.events.unshift(record);
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('automation_events').insert(record);
  } catch (err) {
    // fallback
  }

  return record;
}

export async function getAutomationEvent(
  eventId: string
): Promise<AutomationEventRecord | null> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('automation_events')
      .select('*')
      .eq('id', eventId)
      .single();

    if (!error && data) return data as AutomationEventRecord;
  } catch (err) {
    // fallback
  }

  const store = getLocalStore();
  return store.events.find((e) => e.id === eventId) || null;
}

export async function createAutomationJob(
  job: Partial<AutomationJobRecord>
): Promise<AutomationJobRecord> {
  const store = getLocalStore();
  const id = job.id || crypto.randomUUID();
  const record: AutomationJobRecord = {
    id,
    event_id: job.event_id || '',
    rule_id: job.rule_id || null,
    job_status: 'pending',
    attempt_count: 0,
    max_attempts: job.max_attempts || 5,
    next_retry_at: job.next_retry_at || new Date().toISOString(),
    last_error: null,
    execution_context: job.execution_context || {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    completed_at: null,
  };

  store.jobs.unshift(record);
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('automation_jobs').insert(record);
  } catch (err) {
    // fallback
  }

  return record;
}

export async function getPendingJobs(): Promise<AutomationJobRecord[]> {
  const now = new Date().toISOString();
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('automation_jobs')
      .select('*')
      .in('job_status', ['pending', 'failed'])
      .lt('attempt_count', 5)
      .lte('next_retry_at', now)
      .order('created_at', { ascending: true })
      .limit(20);

    if (!error && data && data.length > 0) return data as AutomationJobRecord[];
  } catch (err) {
    // fallback
  }

  const store = getLocalStore();
  return store.jobs.filter(
    (j) =>
      (j.job_status === 'pending' || j.job_status === 'failed') &&
      j.attempt_count < (j.max_attempts || 5) &&
      (!j.next_retry_at || j.next_retry_at <= now)
  );
}

export async function updateJobStatus(
  jobId: string,
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'dead_letter',
  lastError?: string,
  nextRetryAt?: string
): Promise<void> {
  const store = getLocalStore();
  const idx = store.jobs.findIndex((j) => j.id === jobId);
  const now = new Date().toISOString();

  if (idx >= 0) {
    store.jobs[idx].job_status = status;
    store.jobs[idx].attempt_count += status === 'failed' || status === 'dead_letter' ? 1 : 0;
    store.jobs[idx].last_error = lastError || null;
    if (nextRetryAt) store.jobs[idx].next_retry_at = nextRetryAt;
    if (status === 'completed') store.jobs[idx].completed_at = now;
    store.jobs[idx].updated_at = now;
    saveLocalStore(store);
  }

  try {
    const supabase = createSupabaseAdminClient();
    await supabase
      .from('automation_jobs')
      .update({
        job_status: status,
        last_error: lastError || null,
        next_retry_at: nextRetryAt || null,
        completed_at: status === 'completed' ? now : null,
        updated_at: now,
      })
      .eq('id', jobId);
  } catch (err) {
    // fallback
  }
}

// ---------------------------------------------------------------------------
// External Task Mappings Store
// ---------------------------------------------------------------------------

export async function getTaskMappingByTodoistId(
  todoistTaskId: string
): Promise<ExternalTaskMappingRecord | null> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('external_task_mappings')
      .select('*')
      .eq('todoist_task_id', todoistTaskId)
      .single();

    if (!error && data) return data as ExternalTaskMappingRecord;
  } catch (err) {
    // fallback
  }

  const store = getLocalStore();
  return store.mappings.find((m) => m.todoist_task_id === todoistTaskId) || null;
}

export async function getTaskMappingsForEntity(
  entityType: string,
  entityId: string
): Promise<ExternalTaskMappingRecord[]> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('external_task_mappings')
      .select('*')
      .eq('dms_entity_type', entityType)
      .eq('dms_entity_id', entityId)
      .order('created_at', { ascending: true });

    if (!error && data && data.length > 0) return data as ExternalTaskMappingRecord[];
  } catch (err) {
    // fallback
  }

  const store = getLocalStore();
  return store.mappings.filter(
    (m) => m.dms_entity_type === entityType && m.dms_entity_id === entityId
  );
}

export async function saveTaskMapping(
  mapping: Partial<ExternalTaskMappingRecord>
): Promise<ExternalTaskMappingRecord> {
  const store = getLocalStore();
  const idx = store.mappings.findIndex((m) => m.todoist_task_id === mapping.todoist_task_id);
  const now = new Date().toISOString();

  const record: ExternalTaskMappingRecord = {
    id: mapping.id || (idx >= 0 ? store.mappings[idx].id : crypto.randomUUID()),
    provider: 'todoist',
    todoist_task_id: mapping.todoist_task_id || '',
    parent_task_id: mapping.parent_task_id || null,
    dms_entity_type: mapping.dms_entity_type || 'vehicle',
    dms_entity_id: mapping.dms_entity_id || '',
    workflow_action: mapping.workflow_action || 'vehicle_acquisition_docs',
    automation_rule_id: mapping.automation_rule_id || null,
    task_status: mapping.task_status || 'open',
    task_url: mapping.task_url || null,
    dms_deep_link: mapping.dms_deep_link || null,
    task_payload: mapping.task_payload || {},
    last_sync_direction: mapping.last_sync_direction || 'dms_to_todoist',
    last_synchronized_at: now,
    created_at: idx >= 0 ? store.mappings[idx].created_at : now,
    updated_at: now,
  };

  if (idx >= 0) {
    store.mappings[idx] = record;
  } else {
    store.mappings.push(record);
  }
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('external_task_mappings').upsert(record);
  } catch (err) {
    // fallback
  }

  return record;
}

// ---------------------------------------------------------------------------
// Integration Logs Store
// ---------------------------------------------------------------------------

export async function createIntegrationLog(
  log: Partial<IntegrationLogRecord>
): Promise<void> {
  const store = getLocalStore();
  const record: IntegrationLogRecord = {
    id: log.id || crypto.randomUUID(),
    operation: log.operation || 'info',
    entity_reference: log.entity_reference || null,
    external_task_id: log.external_task_id || null,
    request_status: log.request_status || 'success',
    http_status: log.http_status || null,
    error_details: log.error_details || null,
    execution_duration_ms: log.execution_duration_ms || null,
    payload_snapshot: log.payload_snapshot || {},
    created_at: new Date().toISOString(),
  };

  store.logs.unshift(record);
  // Keep last 500 logs locally
  if (store.logs.length > 500) {
    store.logs = store.logs.slice(0, 500);
  }
  saveLocalStore(store);

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from('integration_logs').insert(record);
  } catch (err) {
    // fallback
  }
}

export async function getIntegrationLogs(limit = 100): Promise<IntegrationLogRecord[]> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from('integration_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (!error && data && data.length > 0) return data as IntegrationLogRecord[];
  } catch (err) {
    // fallback
  }

  return getLocalStore().logs.slice(0, limit);
}

// ---------------------------------------------------------------------------
// OAuth State Store
// ---------------------------------------------------------------------------

export function saveOAuthState(state: string, redirectUri?: string): void {
  const store = getLocalStore();
  store.oauthStates[state] = {
    createdAt: new Date().toISOString(),
    redirectUri,
  };
  saveLocalStore(store);
}

export function validateAndConsumeOAuthState(state: string): boolean {
  const store = getLocalStore();
  if (!store.oauthStates || !store.oauthStates[state]) {
    return false;
  }
  delete store.oauthStates[state];
  saveLocalStore(store);
  return true;
}
