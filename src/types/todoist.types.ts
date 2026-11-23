// ============================================================================
// Todoist Integration & Automation Types — Ebenezar Enterprises LTD
// ============================================================================

export type IntegrationProvider = 'todoist';

export type ConnectionStatus = 'connected' | 'disconnected' | 'error' | 'expired';

export type HealthStatus = 'healthy' | 'degraded' | 'error' | 'unknown';

export type AutomationModuleKey =
  | 'vehicle_operations'
  | 'insurance_compliance'
  | 'sales_followup'
  | 'finance_collections'
  | 'internal_operations';

export type AutomationEventType =
  | 'vehicle.created'
  | 'vehicle.purchase_recorded'
  | 'company_ownership_transfer'
  | 'sale.completed'
  | 'handover.incoming_created'
  | 'handover.outgoing_cleared'
  | 'contract.cleared';

export type AutomationEntityType = 'vehicle' | 'contract' | 'handover' | 'client';

export const AUTOMATION_MODULE_LABELS: Record<AutomationModuleKey, string> = {
  vehicle_operations: 'Vehicle Operations & Inventory',
  insurance_compliance: 'Insurance & Compliance',
  sales_followup: 'Sales & Follow-up',
  finance_collections: 'Finance & Collections',
  internal_operations: 'Internal Operations',
};

export const AUTOMATION_MODULE_DESCRIPTIONS: Record<AutomationModuleKey, string> = {
  vehicle_operations: 'Acquisition checklists, logbook verification, spare tire, jack & tools handover.',
  insurance_compliance: 'NTSA TIMS logbook transfer, transfer fees, caveat searches & insurance validation.',
  sales_followup: 'Vehicle release preparation, customer handover, client logbook transfer & ownership clearance.',
  finance_collections: 'Payment clearance verification, invoice signoffs & settlement tasks.',
  internal_operations: 'Administrative responsibilities, employee assignments & recurring operational duties.',
};

export interface IntegrationConnectionRecord {
  id: string;
  provider: IntegrationProvider;
  connection_status: ConnectionStatus | string;
  encrypted_credentials: string;
  workspace_id: string | null;
  workspace_name: string | null;
  connected_account_email?: string | null;
  connected_account_name?: string | null;
  token_expires_at?: string | null;
  last_health_check_at?: string | null;
  last_error?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export type IntegrationConnection = IntegrationConnectionRecord;

export interface IntegrationProjectRecord {
  id: string;
  connection_id: string;
  todoist_project_id: string;
  todoist_project_name: string;
  associated_module: AutomationModuleKey;
  is_active: boolean;
  configuration_metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export type IntegrationProject = IntegrationProjectRecord;

export interface AutomationRuleRecord {
  id: string;
  rule_name: string;
  module?: AutomationModuleKey | string;
  trigger_event: AutomationEventType | string;
  enabled: boolean;
  destination_project_id?: string | null;
  default_assignee_id?: string | null;
  priority?: number; // 1 to 4
  due_date_policy?: {
    offset_days?: number;
    policy?: 'business_days' | 'calendar_days' | 'immediate';
  };
  reminder_configuration?: {
    enabled?: boolean;
    minutes_before?: number;
  };
  conditions?: Record<string, any>;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export type AutomationRule = AutomationRuleRecord;

export interface AutomationEventRecord {
  id: string;
  event_type: AutomationEventType | string;
  entity_type: AutomationEntityType | string;
  entity_id: string;
  event_source: 'dms' | 'todoist_webhook' | 'system' | string;
  triggering_user_id?: string | null;
  event_payload?: Record<string, any>;
  event_timestamp?: string;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed' | 'ignored' | string;
  idempotency_key: string;
  created_at: string;
}

export type AutomationEvent = AutomationEventRecord;

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'dead_letter';

export interface AutomationJobRecord {
  id: string;
  event_id: string;
  rule_id?: string | null;
  job_status: JobStatus;
  attempt_count: number;
  max_attempts: number;
  next_retry_at: string;
  last_error?: string | null;
  execution_context?: Record<string, any>;
  created_at: string;
  updated_at?: string;
  completed_at?: string | null;
}

export type AutomationJob = AutomationJobRecord;

export type ExternalTaskStatus = 'open' | 'completed' | 'reopened' | 'deleted';
export type SyncDirection = 'dms_to_todoist' | 'todoist_to_dms';

export interface ExternalTaskMappingRecord {
  id: string;
  provider: IntegrationProvider;
  todoist_task_id: string;
  parent_task_id?: string | null;
  dms_entity_type: string;
  dms_entity_id: string;
  workflow_action: string;
  automation_rule_id?: string | null;
  task_status: ExternalTaskStatus | string;
  task_url?: string | null;
  dms_deep_link?: string | null;
  task_payload?: Record<string, any>;
  last_sync_direction?: SyncDirection | string | null;
  last_synchronized_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type ExternalTaskMapping = ExternalTaskMappingRecord;

export interface StaffTodoistMappingRecord {
  id: string;
  todoist_user_id: string;
  todoist_email?: string | null;
  todoist_name?: string | null;
  user_id: string;
  role?: string | null;
  created_at: string;
  updated_at: string;
}

export type StaffTodoistMapping = StaffTodoistMappingRecord;

export interface IntegrationLogRecord {
  id: string;
  operation: string;
  entity_reference?: string | null;
  external_task_id?: string | null;
  request_status: 'success' | 'failed' | 'warning' | 'info' | string;
  http_status?: number | null;
  error_details?: string | null;
  execution_duration_ms?: number | null;
  payload_snapshot?: Record<string, any>;
  created_at: string;
}

export type IntegrationLog = IntegrationLogRecord;

// ── Todoist Official REST API v1 Models ──────────────────────────────────────

export interface TodoistWorkspace {
  id: string;
  name: string;
  logo?: string | null;
  role?: string;
}

export interface TodoistProject {
  id: string;
  name: string;
  color?: string;
  parent_id?: string | null;
  order?: number;
  comment_count?: number;
  is_shared?: boolean;
  is_favorite?: boolean;
  is_inbox_project?: boolean;
  is_team_inbox?: boolean;
  view_style?: 'list' | 'board';
  url?: string;
}

export interface TodoistSection {
  id: string;
  project_id: string;
  order?: number;
  name: string;
}

export interface TodoistTask {
  id: string;
  project_id: string;
  section_id?: string | null;
  content: string;
  description?: string;
  is_completed: boolean;
  labels?: string[];
  parent_id?: string | null;
  order?: number;
  priority: number; // 1 (natural) to 4 (urgent)
  due?: {
    date: string;
    string?: string;
    datetime?: string;
    timezone?: string;
  } | null;
  url?: string;
  comment_count?: number;
  created_at?: string;
  creator_id?: string;
  assignee_id?: string | null;
  assigner_id?: string | null;
}

export interface CreateTodoistTaskPayload {
  content: string;
  description?: string;
  project_id?: string;
  section_id?: string;
  parent_id?: string;
  due_string?: string;
  due_date?: string;
  priority?: number;
  labels?: string[];
  assignee_id?: string;
  order?: number;
}

export interface UpdateTodoistTaskPayload {
  content?: string;
  description?: string;
  due_string?: string;
  due_date?: string;
  priority?: number;
  labels?: string[];
  assignee_id?: string;
}

export interface TodoistCollaborator {
  id: string;
  name: string;
  email: string;
}

export interface TodoistWebhookEvent {
  event_name: 'item:added' | 'item:updated' | 'item:completed' | 'item:uncompleted' | 'item:deleted';
  user_id: string;
  event_data: {
    id: string;
    content: string;
    checked: boolean;
    completed_at?: string | null;
    parent_id?: string | null;
    project_id?: string;
    user_id?: string;
    responsible_uid?: string | null;
    due?: any;
    [key: string]: any;
  };
  initiator?: {
    id: string;
    email?: string;
    full_name?: string;
  };
}

export interface TodoistSyncHealth {
  healthy: boolean;
  lastCheckedAt: string;
  latencyMs?: number;
  projectsCount?: number;
  error?: string;
}
