import { NextRequest, NextResponse } from 'next/server';
import {
  verifyTodoistWebhookSignature,
} from '@/lib/todoist/crypto';
import {
  getTaskMappingByTodoistId,
  saveTaskMapping,
  createIntegrationLog,
} from '@/lib/todoist/store';
import {
  getHandoverStore,
  saveHandoverStore,
} from '@/lib/handover-store';
import { createSupabaseAdminClient } from '@/lib/supabase';
import { TodoistWebhookEvent } from '@/types/todoist.types';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  let rawBody = '';

  try {
    rawBody = await request.text();
    const signature = request.headers.get('x-todoist-hmac-sha256');
    const clientSecret = process.env.TODOIST_CLIENT_SECRET;

    // Verify HMAC signature if client secret is configured
    if (clientSecret && signature) {
      const isValid = verifyTodoistWebhookSignature(rawBody, signature, clientSecret);
      if (!isValid) {
        console.warn('[Todoist Webhook] Invalid HMAC-SHA256 signature.');
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody) as TodoistWebhookEvent;
    const { event_name, event_data } = payload;

    if (!event_data || !event_data.id) {
      return NextResponse.json({ received: true, ignored: 'Missing event data' });
    }

    const taskId = String(event_data.id);
    const isCompleted = event_name === 'item:completed';
    const isUncompleted = event_name === 'item:uncompleted';

    if (!isCompleted && !isUncompleted) {
      return NextResponse.json({ received: true, ignored: `Event ${event_name} not monitored` });
    }

    // 1. Check external task mapping
    const mapping = await getTaskMappingByTodoistId(taskId);
    if (!mapping) {
      // Unmapped task, ignore cleanly
      return NextResponse.json({ received: true, ignored: 'Unmapped task' });
    }

    // 2. Loop prevention: check if this is an immediate echo of a DMS update
    const lastSync = new Date(mapping.last_synchronized_at || 0).getTime();
    if (Date.now() - lastSync < 3000 && mapping.last_sync_direction === 'dms_to_todoist') {
      console.log(`[Todoist Webhook] Skipping loop echo for task ${taskId}`);
      return NextResponse.json({ received: true, skipped: 'Loop echo avoided' });
    }

    const vehicleId = mapping.dms_entity_id;
    const actionKey = mapping.workflow_action;
    const newStatus = isCompleted ? 'completed' : 'open';

    // 3. Update task mapping
    await saveTaskMapping({
      ...mapping,
      task_status: newStatus,
      last_sync_direction: 'todoist_to_dms',
      last_synchronized_at: new Date().toISOString(),
    });

    // 4. Two-way synchronization with DMS
    const store = getHandoverStore();
    const supabase = createSupabaseAdminClient();

    // Handling Vehicle Acquisition Accessory Subtasks
    const accessoryMap: Record<string, string> = {
      check_spare_tire: 'spare_tire',
      check_jack: 'jack',
      check_wheel_spanner: 'wheel_spanner',
      check_logbook_available: 'logbook',
      verify_logbook: 'logbook',
    };

    if (accessoryMap[actionKey]) {
      const accessoryName = accessoryMap[actionKey];

      // Update in store
      let accRecord = store.accessories.find(
        (a) => a.vehicle_id === vehicleId && a.accessory_name === accessoryName
      );

      const statusVal = isCompleted ? 'received_and_verified' : 'missing';
      const notes = isCompleted
        ? 'Verified present via Todoist task completion.'
        : 'Marked missing / unverified via Todoist.';

      if (accRecord) {
        accRecord.status = statusVal;
        accRecord.condition_notes = notes;
        if (accessoryName === 'logbook') {
          accRecord.document_verified = isCompleted;
          if (isCompleted) accRecord.is_original_document = true;
        }
        accRecord.updated_at = new Date().toISOString();
      } else {
        // Find existing handover record for vehicle
        const handover = store.handovers.find((h) => h.vehicle_id === vehicleId);
        const newAcc = {
          id: 'acc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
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
          recorded_by_user_id: 'todoist-webhook',
          recorded_by_name: 'Todoist Automation Sync',
          recorded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        store.accessories.push(newAcc);
      }

      saveHandoverStore(store);

      // Upsert to Supabase table if available
      try {
        await supabase.from('vehicle_accessory_records').upsert({
          vehicle_id: vehicleId,
          accessory_name: accessoryName,
          status: statusVal,
          condition_notes: notes,
          document_verified: accessoryName === 'logbook' ? isCompleted : false,
          updated_at: new Date().toISOString(),
        });
      } catch (dbErr) {
        // Non-blocking fallback
      }
    }

    // Handling Client Logbook Transfer Checklist
    if (actionKey.startsWith('transfer_stage_')) {
      const handover = store.handovers.find((h) => h.vehicle_id === vehicleId);
      const isFinanciallyCleared =
        handover?.financial_clearance_status === 'cleared' ||
        handover?.financial_clearance_status === 'exception_approved';

      // Security Constraint: Todoist checkbox NEVER bypasses financial clearance
      if (!isFinanciallyCleared && (actionKey === 'transfer_stage_1_financial_clearance' || actionKey === 'transfer_stage_5_release_logbook') && isCompleted) {
        console.warn(`[Todoist Webhook] SECURITY ALERT: Attempted to bypass financial clearance via Todoist task for vehicle ${vehicleId}`);

        await createIntegrationLog({
          operation: 'security_block',
          entity_reference: `vehicle:${vehicleId}`,
          external_task_id: taskId,
          request_status: 'failed',
          error_details: 'Security block: Todoist completion cannot bypass financial clearance in DMS.',
          execution_duration_ms: Date.now() - startTime,
          payload_snapshot: {
            actionKey,
            vehicleId,
            financial_clearance_status: handover?.financial_clearance_status || 'uncleared',
          },
        });

        return NextResponse.json({
          received: true,
          security_warning: 'Todoist completion did not bypass financial clearance in DMS.',
        });
      }
    }

    // 5. Integration Audit Log
    await createIntegrationLog({
      operation: isCompleted ? 'task_completed' : 'task_reopened',
      entity_reference: `vehicle:${vehicleId}`,
      external_task_id: taskId,
      request_status: 'success',
      execution_duration_ms: Date.now() - startTime,
      payload_snapshot: {
        actionKey,
        status: newStatus,
        content: event_data.content,
      },
    });

    return NextResponse.json({
      received: true,
      synced: true,
      taskId,
      status: newStatus,
    });
  } catch (err: any) {
    console.error('[Todoist Webhook] Processing error:', err);
    await createIntegrationLog({
      operation: 'webhook_error',
      request_status: 'failed',
      error_details: err.message || 'Webhook internal error',
      execution_duration_ms: Date.now() - startTime,
    });
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}
