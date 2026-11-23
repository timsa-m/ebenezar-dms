import {
  getActiveConnection,
  getTaskMappingsForEntity,
  saveTaskMapping,
  createIntegrationLog,
} from '@/lib/todoist/store';
import { decryptCredential } from '@/lib/todoist/crypto';
import { TodoistClient } from '@/lib/todoist/client';
import { AccessoryFormItem } from '@/src/types/handover.types';

/**
 * Synchronize DMS vehicle accessory updates to Todoist tasks.
 * When staff update accessories in the DMS handover (logbook, spare tire, jack, wheel spanner),
 * this automatically completes or reopens the corresponding Todoist subtasks.
 */
export async function syncDmsAccessoriesToTodoist(
  vehicleId: string,
  accessories: (AccessoryFormItem | any)[],
  isHandoverComplete = false
): Promise<{ success: boolean; closedCount: number; reopenedCount: number; error?: string }> {
  try {
    const conn = await getActiveConnection();
    if (!conn || conn.connection_status !== 'connected') {
      return { success: false, closedCount: 0, reopenedCount: 0, error: 'Todoist not connected' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) {
      return { success: false, closedCount: 0, reopenedCount: 0, error: 'Cannot decrypt Todoist token' };
    }

    const mappings = await getTaskMappingsForEntity('vehicle', vehicleId);
    if (!mappings || mappings.length === 0) {
      return { success: true, closedCount: 0, reopenedCount: 0 };
    }

    const client = new TodoistClient(token);
    let closedCount = 0;
    let reopenedCount = 0;

    // Helper map linking DMS accessory names to Todoist subtask workflow actions
    const actionMap: Record<string, string> = {
      spare_tire: 'check_spare_tire',
      jack: 'check_jack',
      wheel_spanner: 'check_wheel_spanner',
      logbook: 'check_logbook_available',
    };

    const parentMapping = mappings.find((m) => m.parent_task_id === null && m.workflow_action === 'vehicle_acquisition_docs');
    const subtaskMappings = mappings.filter((m) => m.parent_task_id !== null);

    for (const acc of accessories) {
      const accName = acc.accessory_name;
      const targetAction = actionMap[accName];
      const isReceived = acc.status === 'received_and_verified' || acc.status === 'present';

      // 1. Match primary accessory subtask
      if (targetAction) {
        const subMapping = subtaskMappings.find((m) => m.workflow_action === targetAction);
        if (subMapping) {
          if (isReceived && subMapping.task_status !== 'completed') {
            try {
              await client.closeTask(subMapping.todoist_task_id);
              await saveTaskMapping({
                ...subMapping,
                task_status: 'completed',
                last_sync_direction: 'dms_to_todoist',
                last_synchronized_at: new Date().toISOString(),
              });
              closedCount++;
            } catch (err: any) {
              console.warn(`[syncDmsAccessoriesToTodoist] Failed to close task ${subMapping.todoist_task_id}:`, err?.message);
            }
          } else if (!isReceived && subMapping.task_status === 'completed') {
            try {
              await client.reopenTask(subMapping.todoist_task_id);
              await saveTaskMapping({
                ...subMapping,
                task_status: 'open',
                last_sync_direction: 'dms_to_todoist',
                last_synchronized_at: new Date().toISOString(),
              });
              reopenedCount++;
            } catch (err: any) {
              console.warn(`[syncDmsAccessoriesToTodoist] Failed to reopen task ${subMapping.todoist_task_id}:`, err?.message);
            }
          }
        }
      }

      // 2. Logbook verification subtask
      if (accName === 'logbook' && acc.document_verified) {
        const verifyMapping = subtaskMappings.find((m) => m.workflow_action === 'verify_logbook');
        if (verifyMapping && verifyMapping.task_status !== 'completed') {
          try {
            await client.closeTask(verifyMapping.todoist_task_id);
            await saveTaskMapping({
              ...verifyMapping,
              task_status: 'completed',
              last_sync_direction: 'dms_to_todoist',
              last_synchronized_at: new Date().toISOString(),
            });
            closedCount++;
          } catch (err: any) {
            console.warn(`[syncDmsAccessoriesToTodoist] Failed to close verify_logbook task:`, err?.message);
          }
        }
      }
    }

    // 3. Outstanding acquisition documentation subtask
    if (isHandoverComplete) {
      const docMapping = subtaskMappings.find((m) => m.workflow_action === 'check_acquisition_docs');
      if (docMapping && docMapping.task_status !== 'completed') {
        try {
          await client.closeTask(docMapping.todoist_task_id);
          await saveTaskMapping({
            ...docMapping,
            task_status: 'completed',
            last_sync_direction: 'dms_to_todoist',
            last_synchronized_at: new Date().toISOString(),
          });
          closedCount++;
        } catch (err: any) {
          console.warn(`[syncDmsAccessoriesToTodoist] Failed to close check_acquisition_docs task:`, err?.message);
        }
      }
    }

    // 4. Check if all subtasks are now completed; if so, close the parent task in Todoist!
    if (parentMapping) {
      const freshMappings = await getTaskMappingsForEntity('vehicle', vehicleId);
      const freshSubtasks = freshMappings.filter((m) => m.parent_task_id !== null);
      const allCompleted = freshSubtasks.length > 0 && freshSubtasks.every((m) => m.task_status === 'completed');

      if (allCompleted && parentMapping.task_status !== 'completed') {
        try {
          await client.closeTask(parentMapping.todoist_task_id);
          await saveTaskMapping({
            ...parentMapping,
            task_status: 'completed',
            last_sync_direction: 'dms_to_todoist',
            last_synchronized_at: new Date().toISOString(),
          });
          closedCount++;
        } catch (err: any) {
          console.warn(`[syncDmsAccessoriesToTodoist] Failed to close parent task:`, err?.message);
        }
      } else if (!allCompleted && parentMapping.task_status === 'completed') {
        try {
          await client.reopenTask(parentMapping.todoist_task_id);
          await saveTaskMapping({
            ...parentMapping,
            task_status: 'open',
            last_sync_direction: 'dms_to_todoist',
            last_synchronized_at: new Date().toISOString(),
          });
          reopenedCount++;
        } catch (err: any) {
          console.warn(`[syncDmsAccessoriesToTodoist] Failed to reopen parent task:`, err?.message);
        }
      }
    }

    if (closedCount > 0 || reopenedCount > 0) {
      await createIntegrationLog({
        operation: 'dms_to_todoist_sync',
        entity_reference: `vehicle:${vehicleId}`,
        request_status: 'success',
        payload_snapshot: {
          closedCount,
          reopenedCount,
          isHandoverComplete,
        },
      });
    }

    return { success: true, closedCount, reopenedCount };
  } catch (err: any) {
    console.warn('[syncDmsAccessoriesToTodoist] Non-blocking sync error:', err);
    return { success: false, closedCount: 0, reopenedCount: 0, error: err?.message };
  }
}

/**
 * Synchronize Logbook Transfer updates from the DMS to Todoist.
 */
export async function syncDmsLogbookTransferToTodoist(
  vehicleId: string,
  transferStatus: string,
  timsRef?: string | null
): Promise<{ success: boolean; closedCount: number; error?: string }> {
  try {
    const conn = await getActiveConnection();
    if (!conn || conn.connection_status !== 'connected') {
      return { success: false, closedCount: 0, error: 'Todoist not connected' };
    }

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) return { success: false, closedCount: 0, error: 'No token' };

    const mappings = await getTaskMappingsForEntity('vehicle', vehicleId);
    const transferMappings = mappings.filter(
      (m) => m.workflow_action === 'client_logbook_transfer' || m.workflow_action.startsWith('transfer_')
    );

    if (transferMappings.length === 0) {
      return { success: true, closedCount: 0 };
    }

    const client = new TodoistClient(token);
    let closedCount = 0;

    const isComplete = transferStatus === 'transferred' || transferStatus === 'completed';

    if (isComplete) {
      for (const m of transferMappings) {
        if (m.task_status !== 'completed') {
          try {
            await client.closeTask(m.todoist_task_id);
            await saveTaskMapping({
              ...m,
              task_status: 'completed',
              last_sync_direction: 'dms_to_todoist',
              last_synchronized_at: new Date().toISOString(),
            });
            closedCount++;
          } catch (err: any) {
            console.warn(`[syncDmsLogbookTransferToTodoist] Failed to close task ${m.todoist_task_id}:`, err?.message);
          }
        }
      }

      await createIntegrationLog({
        operation: 'dms_to_todoist_sync',
        entity_reference: `vehicle:${vehicleId}`,
        request_status: 'success',
        payload_snapshot: {
          workflow: 'client_logbook_transfer',
          transferStatus,
          timsRef,
          closedCount,
        },
      });
    }

    return { success: true, closedCount };
  } catch (err: any) {
    console.warn('[syncDmsLogbookTransferToTodoist] Error:', err);
    return { success: false, closedCount: 0, error: err?.message };
  }
}

/**
 * Synchronize Vehicle details updates (Make/Model/RegNo) to Todoist parent task name.
 */
export async function syncDmsVehicleTitleToTodoist(
  vehicleId: string,
  makeModel: string,
  registrationNo: string
): Promise<void> {
  try {
    const conn = await getActiveConnection();
    if (!conn || conn.connection_status !== 'connected') return;

    const token = decryptCredential(conn.encrypted_credentials);
    if (!token) return;

    const mappings = await getTaskMappingsForEntity('vehicle', vehicleId);
    const parent = mappings.find((m) => m.parent_task_id === null && m.workflow_action === 'vehicle_acquisition_docs');
    if (!parent) return;

    const client = new TodoistClient(token);
    const vehicleShortId = vehicleId.slice(0, 8).toUpperCase();
    const newContent = `[${vehicleShortId}] ${makeModel} (${registrationNo}) – Acquisition Handover`;

    await client.updateTask(parent.todoist_task_id, { content: newContent });
    await saveTaskMapping({
      ...parent,
      task_payload: {
        ...parent.task_payload,
        makeModel,
        registrationNo,
      },
      last_sync_direction: 'dms_to_todoist',
      last_synchronized_at: new Date().toISOString(),
    });
  } catch (err: any) {
    console.warn('[syncDmsVehicleTitleToTodoist] Non-critical title sync error:', err?.message);
  }
}
