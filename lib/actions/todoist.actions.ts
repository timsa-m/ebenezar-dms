"use server";

import { requireManagerRole, requireAuthenticatedUser } from './user.actions';
import {
  getActiveConnection,
  saveConnection,
  removeConnection,
  getIntegrationProjects,
  saveIntegrationProjects,
  getAutomationRules,
  updateAutomationRule,
  getIntegrationLogs,
  getLocalStore,
  saveOAuthState,
  getTaskMappingsForEntity,
} from '@/lib/todoist/store';
import {
  generateOAuthState,
  decryptCredential,
  encryptCredential,
} from '@/lib/todoist/crypto';
import {
  buildTodoistAuthUrl,
  validateConnectedAccount,
} from '@/lib/todoist/oauth';
import { TodoistClient } from '@/lib/todoist/client';
import { retryFailedJob, processAutomationJobs } from '@/lib/automation/processor';
import { emitAutomationEvent } from '@/lib/automation/outbox';
import { provisionFiveProjectsTemplate } from '@/lib/todoist/provisioner';
import { getWorkspaceCapacitySummary, WorkspaceCapacitySummary } from '@/lib/todoist/capacity';
import {
  IntegrationConnectionRecord,
  IntegrationProjectRecord,
  AutomationRuleRecord,
  IntegrationLogRecord,
  AutomationJobRecord,
  ExternalTaskMappingRecord,
} from '@/types/todoist.types';
import { revalidatePath } from 'next/cache';

export interface TodoistConnectionState {
  isConnected: boolean;
  workspaceName: string;
  workspaceId: string | null;
  accountName: string | null;
  lastHealthCheckAt: string | null;
  lastError: string | null;
  connectionStatus: string;
  hasCredentials: boolean;
}

/**
 * Get current Todoist integration connection state (safely, no tokens returned).
 */
export async function getTodoistConnectionState(): Promise<TodoistConnectionState> {
  try {
    const conn = await getActiveConnection();
    if (!conn) {
      return {
        isConnected: false,
        workspaceName: 'Ebenezar Enterprises LTD',
        workspaceId: null,
        accountName: null,
        lastHealthCheckAt: null,
        lastError: null,
        connectionStatus: 'disconnected',
        hasCredentials: false,
      };
    }

    return {
      isConnected: conn.connection_status === 'connected',
      workspaceName: conn.workspace_name || 'Ebenezar Enterprises LTD',
      workspaceId: conn.workspace_id,
      accountName: conn.connected_account_name ?? null,
      lastHealthCheckAt: conn.last_health_check_at ?? null,
      lastError: conn.last_error ?? null,
      connectionStatus: conn.connection_status,
      hasCredentials: Boolean(conn.encrypted_credentials),
    };
  } catch (err: any) {
    return {
      isConnected: false,
      workspaceName: 'Ebenezar Enterprises LTD',
      workspaceId: null,
      accountName: null,
      lastHealthCheckAt: null,
      lastError: err.message,
      connectionStatus: 'error',
      hasCredentials: false,
    };
  }
}

/**
 * Initiates official OAuth flow by generating cryptographic state and authorization URL.
 */
export async function initiateTodoistOAuth(
  redirectUri?: string
): Promise<{ success: boolean; authUrl?: string; error?: string }> {
  try {
    await requireManagerRole();
    const state = generateOAuthState();
    saveOAuthState(state, redirectUri);

    const authUrl = buildTodoistAuthUrl(state, redirectUri);
    return { success: true, authUrl };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to initiate Todoist OAuth' };
  }
}

/**
 * Disconnects the Todoist integration.
 */
export async function disconnectTodoist(): Promise<{ success: boolean; error?: string }> {
  try {
    await requireManagerRole();
    await removeConnection();
    revalidatePath('/settings');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to disconnect Todoist' };
  }
}

/**
 * Tests connection health against live Todoist API.
 */
export async function testTodoistConnection(): Promise<{
  success: boolean;
  healthy: boolean;
  latencyMs?: number;
  projectsCount?: number;
  error?: string;
}> {
  try {
    await requireManagerRole();
    const conn = await getActiveConnection();
    if (!conn) {
      return { success: false, healthy: false, error: 'No Todoist connection configured.' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) {
      return { success: false, healthy: false, error: 'Could not decrypt access token.' };
    }

    const client = new TodoistClient(token);
    const health = await client.checkHealth();

    await saveConnection({
      ...conn,
      last_health_check_at: health.lastCheckedAt,
      connection_status: health.healthy ? 'connected' : 'error',
      last_error: health.error || null,
    });

    revalidatePath('/settings');
    return {
      success: true,
      healthy: health.healthy,
      latencyMs: health.latencyMs,
      projectsCount: health.projectsCount,
      error: health.error,
    };
  } catch (err: any) {
    return { success: false, healthy: false, error: err.message };
  }
}

/**
 * Fetch all available Todoist projects directly from connected workspace
 */
export async function fetchLiveTodoistProjects(): Promise<{
  success: boolean;
  projects: { id: string; name: string }[];
  error?: string;
}> {
  try {
    await requireAuthenticatedUser();
    const conn = await getActiveConnection();
    if (!conn) {
      return { success: false, projects: [], error: 'Todoist is not connected.' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) {
      return { success: false, projects: [], error: 'Token decryption failed.' };
    }

    const client = new TodoistClient(token);
    const rawProjects = await client.getProjects();
    const projects = Array.isArray(rawProjects) ? rawProjects : [];

    return {
      success: true,
      projects: projects.map((p) => ({ id: p.id, name: p.name })),
    };
  } catch (err: any) {
    return { success: false, projects: [], error: err.message };
  }
}

/**
 * Automatically provision the 5-Project Free Team Workspace Template & 20 Sections
 */
export async function provisionWorkspaceTemplateAction(): Promise<{
  success: boolean;
  projectsCreated?: number;
  projectsReused?: number;
  sectionsCreated?: number;
  error?: string;
}> {
  try {
    await requireManagerRole();
    const conn = await getActiveConnection();
    if (!conn) {
      return { success: false, error: 'Todoist is not connected.' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) {
      return { success: false, error: 'Token decryption failed.' };
    }

    const client = new TodoistClient(token);
    const result = await provisionFiveProjectsTemplate(client);
    revalidatePath('/settings');
    return result;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Get active task capacity across all 5 projects in the workspace
 */
export async function getWorkspaceCapacityAction(): Promise<{
  success: boolean;
  summary?: WorkspaceCapacitySummary;
  error?: string;
}> {
  try {
    const conn = await getActiveConnection();
    if (!conn || conn.connection_status !== 'connected') {
      return { success: false, error: 'Todoist is not connected.' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) {
      return { success: false, error: 'Token decryption failed.' };
    }

    const client = new TodoistClient(token);
    const summary = await getWorkspaceCapacitySummary(client);
    return { success: true, summary };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Get project mappings configured in DMS
 */
export async function getIntegrationProjectsAction(): Promise<IntegrationProjectRecord[]> {
  try {
    return await getIntegrationProjects();
  } catch {
    return [];
  }
}

/**
 * Save project module mappings
 */
export async function saveProjectMappingsAction(
  projects: Partial<IntegrationProjectRecord>[]
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireManagerRole();
    await saveIntegrationProjects(projects);
    revalidatePath('/settings');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Get automation rules list
 */
export async function getAutomationRulesAction(): Promise<AutomationRuleRecord[]> {
  try {
    return await getAutomationRules();
  } catch {
    return [];
  }
}

/**
 * Update automation rule
 */
export async function updateAutomationRuleAction(
  ruleId: string,
  updates: Partial<AutomationRuleRecord>
): Promise<{ success: boolean; rule?: AutomationRuleRecord; error?: string }> {
  try {
    await requireManagerRole();
    const updated = await updateAutomationRule(ruleId, updates);
    revalidatePath('/settings');
    return { success: true, rule: updated || undefined };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Get recent integration logs
 */
export async function getIntegrationLogsAction(limit = 100): Promise<IntegrationLogRecord[]> {
  try {
    return await getIntegrationLogs(limit);
  } catch {
    return [];
  }
}

/**
 * Get pending and recent automation jobs
 */
export async function getAutomationJobsAction(): Promise<AutomationJobRecord[]> {
  try {
    const store = getLocalStore();
    return store.jobs.slice(0, 50);
  } catch {
    return [];
  }
}

/**
 * Retries a failed or dead-letter job
 */
export async function retryAutomationJobAction(
  jobId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireManagerRole();
    const ok = await retryFailedJob(jobId);
    revalidatePath('/settings');
    return { success: ok };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Trigger immediate job processing
 */
export async function triggerJobProcessingNow(): Promise<{
  success: boolean;
  result?: any;
  error?: string;
}> {
  try {
    await requireManagerRole();
    const result = await processAutomationJobs();
    revalidatePath('/settings');
    return { success: true, result };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Get Todoist tasks and synchronization status for a specific vehicle
 */
export async function getVehicleTodoistStatus(vehicleId: string): Promise<{
  mappings: ExternalTaskMappingRecord[];
  totalTasks: number;
  completedTasks: number;
  parentTaskUrl: string | null;
}> {
  try {
    const mappings = await getTaskMappingsForEntity('vehicle', vehicleId);
    const completedTasks = mappings.filter((m) => m.task_status === 'completed').length;
    const parentMapping = mappings.find((m) => m.parent_task_id === null);

    return {
      mappings,
      totalTasks: mappings.length,
      completedTasks,
      parentTaskUrl: parentMapping?.task_url || null,
    };
  } catch {
    return {
      mappings: [],
      totalTasks: 0,
      completedTasks: 0,
      parentTaskUrl: null,
    };
  }
}

/**
 * Refresh live progress of Todoist tasks for a vehicle and update DMS checklist
 */
export async function refreshVehicleTodoistProgressAction(
  vehicleId: string
): Promise<{ success: boolean; completedCount?: number; totalCount?: number; error?: string }> {
  try {
    await requireAuthenticatedUser();
    const mappings = await getTaskMappingsForEntity('vehicle', vehicleId);
    if (!mappings || mappings.length === 0) {
      return { success: false, error: 'No Todoist checklist tasks found for this vehicle.' };
    }

    const conn = await getActiveConnection();
    if (!conn) {
      return { success: false, error: 'Todoist is not connected.' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) {
      return { success: false, error: 'Failed to decrypt Todoist token.' };
    }

    const client = new TodoistClient(token);

    // Resolve parent mapping & subtasks
    const parentMapping = mappings.find((m) => m.parent_task_id === null);
    const subtaskMappings = mappings.filter((m) => m.parent_task_id !== null);

    // Fetch active uncompleted tasks from Todoist
    let activeTasks: any[] = [];
    try {
      activeTasks = await client.getTasks();
    } catch (fetchErr: any) {
      console.warn('[refreshVehicleTodoistProgressAction] Could not fetch tasks:', fetchErr);
    }

    const activeTaskIds = new Set(activeTasks.map((t: any) => String(t.id)));

    // Load handover store
    const { getHandoverStore, saveHandoverStore } = await import('@/lib/handover-store');
    const handoverStore = getHandoverStore();
    const { createSupabaseAdminClient } = await import('@/lib/supabase');
    const supabase = createSupabaseAdminClient();

    const accessoryMap: Record<string, string> = {
      check_spare_tire: 'spare_tire',
      check_jack: 'jack',
      check_wheel_spanner: 'wheel_spanner',
      check_logbook_available: 'logbook',
      verify_logbook: 'logbook',
    };

    let completedCount = 0;

    for (const sub of subtaskMappings) {
      // If a task is no longer in active tasks, it has been completed/closed in Todoist
      const isStillActive = activeTaskIds.has(sub.todoist_task_id);
      const isCompleted = !isStillActive;

      if (isCompleted) {
        completedCount++;
      }

      const newStatus = isCompleted ? 'completed' : 'open';

      if (sub.task_status !== newStatus) {
        await saveTaskMapping({
          ...sub,
          task_status: newStatus,
          last_sync_direction: 'todoist_to_dms',
          last_synchronized_at: new Date().toISOString(),
        });

        // Update accessory in DMS handover store if mapped
        const actionKey = sub.workflow_action;
        if (accessoryMap[actionKey]) {
          const accessoryName = accessoryMap[actionKey];
          let accRecord = handoverStore.accessories.find(
            (a) => a.vehicle_id === vehicleId && a.accessory_name === accessoryName
          );

          const statusVal = isCompleted ? 'received_and_verified' : 'missing';
          const notes = isCompleted
            ? 'Verified present via Todoist task completion.'
            : 'Marked missing / unverified via Todoist.';

          if (accRecord) {
            accRecord.status = statusVal as any;
            accRecord.condition_notes = notes;
            if (accessoryName === 'logbook') {
              accRecord.document_verified = isCompleted;
              if (isCompleted) accRecord.is_original_document = true;
            }
            accRecord.updated_at = new Date().toISOString();
          } else {
            const handover = handoverStore.handovers.find((h) => h.vehicle_id === vehicleId);
            handoverStore.accessories.push({
              id: crypto.randomUUID(),
              handover_id: handover?.id || 'handover-' + vehicleId,
              vehicle_id: vehicleId,
              handover_type: 'incoming' as const,
              accessory_name: accessoryName as any,
              accessory_label: accessoryName.replace('_', ' ').toUpperCase(),
              status: statusVal as any,
              condition_notes: notes,
              reason_if_missing: isCompleted ? null : 'Unchecked in Todoist',
              is_original_document: accessoryName === 'logbook' ? isCompleted : null,
              document_verified: accessoryName === 'logbook' ? isCompleted : false,
              received_from_name: null,
              ownership_discrepancy: null,
              photo_urls: null,
              recorded_by_user_id: 'todoist-sync',
              recorded_by_name: 'Todoist Live Refresh',
              recorded_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            });
          }

          try {
            await supabase.from('vehicle_accessory_records').upsert({
              vehicle_id: vehicleId,
              accessory_name: accessoryName,
              status: statusVal,
              condition_notes: notes,
              document_verified: accessoryName === 'logbook' ? isCompleted : false,
              updated_at: new Date().toISOString(),
            });
          } catch {}
        }
      }
    }

    saveHandoverStore(handoverStore);

    // Update parent task status if all subtasks are completed
    if (parentMapping) {
      const allDone = subtaskMappings.length > 0 && completedCount === subtaskMappings.length;
      if (allDone && parentMapping.task_status !== 'completed') {
        await saveTaskMapping({
          ...parentMapping,
          task_status: 'completed',
          last_sync_direction: 'todoist_to_dms',
          last_synchronized_at: new Date().toISOString(),
        });
        try {
          await client.closeTask(parentMapping.todoist_task_id);
        } catch {}
      }
    }

    revalidatePath(`/vehicles/${vehicleId}`);
    return {
      success: true,
      completedCount,
      totalCount: subtaskMappings.length,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to refresh Todoist progress' };
  }
}

/**
 * Manually trigger Todoist Documentation checklist generation for a vehicle
 * Strictly idempotent: if checklist already exists, it refreshes live progress instead of duplicating
 */
export async function syncVehicleToTodoistNow(
  vehicleId: string
): Promise<{ success: boolean; error?: string; alreadyExists?: boolean; refreshed?: boolean }> {
  try {
    await requireAuthenticatedUser();
    const { getVehicleWithCosts } = await import('@/lib/actions/vehicle.actions');
    const vehicleRes = await getVehicleWithCosts(vehicleId);

    if (!vehicleRes) {
      return { success: false, error: 'Vehicle not found' };
    }

    // Idempotency: If checklist already exists for this vehicle, refresh live progress instead of creating duplicates
    const existingMappings = await getTaskMappingsForEntity('vehicle', vehicleId);
    const hasExistingParent = existingMappings.some(
      (m) => m.workflow_action === 'vehicle_acquisition_docs' && m.parent_task_id === null
    );

    if (hasExistingParent) {
      await refreshVehicleTodoistProgressAction(vehicleId);
      revalidatePath(`/vehicles/${vehicleId}`);
      return {
        success: true,
        alreadyExists: true,
        refreshed: true,
      };
    }

    const rawVehicle = (vehicleRes as any).vehicle ? (vehicleRes as any).vehicle : vehicleRes;

    const result = await emitAutomationEvent({
      eventType: 'vehicle.created',
      entityType: 'vehicle',
      entityId: vehicleId,
      payload: {
        vehicle: rawVehicle,
        manualSync: true,
      },
    });

    if (!result.success) {
      return { success: false, error: result.error || 'Failed to emit automation event' };
    }

    // Await processing immediately so user sees tasks right away and any error is returned
    const procRes = await processAutomationJobs();
    if (procRes.failed > 0 && procRes.succeeded === 0) {
      const logs = await getIntegrationLogs(1);
      const lastError = logs[0]?.error_details || 'Failed to generate Todoist tasks. Check settings logs.';
      return { success: false, error: lastError };
    }

    revalidatePath(`/vehicles/${vehicleId}`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Connect Todoist directly using an official API token
 */
export async function connectWithApiTokenAction(
  apiToken: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireManagerRole();
    const cleanToken = apiToken.trim();
    if (!cleanToken) {
      return { success: false, error: 'API token cannot be empty.' };
    }

    const client = new TodoistClient(cleanToken);
    const health = await client.checkHealth();
    if (!health.healthy) {
      return {
        success: false,
        error: health.error || 'Failed to authenticate with provided API token.',
      };
    }

    const accountInfo = await validateConnectedAccount(client);
    const encryptedToken = encryptCredential(cleanToken);

    await saveConnection({
      provider: 'todoist',
      connection_status: 'connected',
      encrypted_credentials: encryptedToken,
      workspace_id: accountInfo.workspaceId || 'ebenezar-api-workspace',
      workspace_name: accountInfo.workspaceName || 'Ebenezar Enterprises LTD',
      connected_account_name: 'Ebenezar Admin (API Token)',
      last_health_check_at: new Date().toISOString(),
      last_error: null,
    });

    // Discover and seed projects
    const rawProjects = await client.getProjects();
    const projects = Array.isArray(rawProjects) ? rawProjects : [];
    if (projects.length > 0) {
      await saveIntegrationProjects(
        projects.map((p) => ({
          todoist_project_id: p.id,
          todoist_project_name: p.name,
          associated_module: 'vehicle_operations',
          is_active: true,
        }))
      );
    }

    revalidatePath('/settings');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to connect via API token.' };
  }
}
