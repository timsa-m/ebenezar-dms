import {
  getActiveConnection,
  getPendingJobs,
  updateJobStatus,
  getAutomationRules,
  createIntegrationLog,
  getLocalStore,
  getAutomationEvent,
} from '@/lib/todoist/store';
import { decryptCredential } from '@/lib/todoist/crypto';
import { TodoistClient } from '@/lib/todoist/client';
import { handleVehicleAcquisitionDocs } from './handlers/acquisition';
import { handleClientLogbookTransfer } from './handlers/transfer';
import { handleCompanyOwnershipTransfer } from './handlers/company-transfer';

let isProcessing = false;

export async function processAutomationJobs(): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
}> {
  if (isProcessing) {
    console.log('[AutomationProcessor] Processing already in progress. Skipping concurrent run.');
    return { processed: 0, succeeded: 0, failed: 0 };
  }

  isProcessing = true;
  let succeeded = 0;
  let failed = 0;

  try {
    const connection = await getActiveConnection();
    if (!connection || connection.connection_status !== 'connected') {
      console.warn('[AutomationProcessor] Todoist is not connected. Pending jobs remain queued.');
      return { processed: 0, succeeded: 0, failed: 0 };
    }

    const token = decryptCredential(connection.encrypted_credentials);
    if (!token) {
      console.error('[AutomationProcessor] Failed to decrypt Todoist access token.');
      return { processed: 0, succeeded: 0, failed: 0 };
    }

    const client = new TodoistClient(token);
    const jobs = await getPendingJobs();

    if (jobs.length === 0) {
      return { processed: 0, succeeded: 0, failed: 0 };
    }

    const rules = await getAutomationRules();
    const store = getLocalStore();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    for (const job of jobs) {
      const startTime = Date.now();
      try {
        await updateJobStatus(job.id, 'processing');

        // Locate event
        const event = await getAutomationEvent(job.event_id);
        if (!event) {
          throw new Error(`Automation event ${job.event_id} not found.`);
        }

        // Locate rule
        const rule = rules.find((r) => r.id === job.rule_id);
        if (!rule) {
          throw new Error(`Automation rule ${job.rule_id} not found.`);
        }

        // Dispatch to appropriate handler
        if (rule.trigger_event === 'vehicle.created' || event.event_type === 'vehicle.created') {
          const res = await handleVehicleAcquisitionDocs(client, rule, event, appUrl);
          await updateJobStatus(job.id, 'completed');
          await createIntegrationLog({
            operation: 'task_create',
            entity_reference: `vehicle:${event.entity_id}`,
            external_task_id: res.parentTaskId,
            request_status: 'success',
            execution_duration_ms: Date.now() - startTime,
            payload_snapshot: {
              jobId: job.id,
              ruleName: rule.rule_name,
              subtasksCreated: res.subtasksCount,
            },
          });
          succeeded++;
        } else if (
          rule.trigger_event === 'sale.completed' ||
          event.event_type === 'sale.completed' ||
          rule.trigger_event === 'handover.outgoing_cleared'
        ) {
          const res = await handleClientLogbookTransfer(client, rule, event, appUrl);
          await updateJobStatus(job.id, 'completed');
          await createIntegrationLog({
            operation: 'task_create',
            entity_reference: `vehicle:${event.entity_id}`,
            external_task_id: res.parentTaskId,
            request_status: 'success',
            execution_duration_ms: Date.now() - startTime,
            payload_snapshot: {
              jobId: job.id,
              ruleName: rule.rule_name,
              subtasksCreated: res.subtasksCount,
            },
          });
          succeeded++;
        } else if (
          rule.trigger_event === 'vehicle.purchase_recorded' ||
          event.event_type === 'vehicle.purchase_recorded' ||
          rule.trigger_event === 'company_ownership_transfer'
        ) {
          const res = await handleCompanyOwnershipTransfer(client, rule, event, appUrl);
          await updateJobStatus(job.id, 'completed');
          await createIntegrationLog({
            operation: 'task_create',
            entity_reference: `vehicle:${event.entity_id}`,
            external_task_id: res.parentTaskId,
            request_status: 'success',
            execution_duration_ms: Date.now() - startTime,
            payload_snapshot: {
              jobId: job.id,
              ruleName: rule.rule_name,
              subtasksCreated: res.subtasksCount,
            },
          });
          succeeded++;
        } else {
          // Fallback generic handler
          console.warn(`[AutomationProcessor] No dedicated handler for event ${event.event_type}. Marking completed.`);
          await updateJobStatus(job.id, 'completed');
          succeeded++;
        }
      } catch (jobErr: any) {
        failed++;
        const nextAttempts = (job.attempt_count || 0) + 1;
        const maxAttempts = job.max_attempts || 5;
        const isDeadLetter = nextAttempts >= maxAttempts;
        const newStatus = isDeadLetter ? 'dead_letter' : 'failed';

        // Exponential backoff: 2^attempts * 60 seconds
        const delaySeconds = Math.pow(2, nextAttempts) * 60;
        const nextRetryAt = new Date(Date.now() + delaySeconds * 1000).toISOString();

        await updateJobStatus(job.id, newStatus, jobErr.message || 'Unknown error', nextRetryAt);

        if (jobErr.message && (jobErr.message.includes('401') || jobErr.message.includes('Unauthorized'))) {
          try {
            const { saveConnection } = await import('@/lib/todoist/store');
            await saveConnection({
              ...connection,
              connection_status: 'error',
              last_error: 'Todoist authorization expired or invalid (401 Unauthorized). Please re-authenticate or enter API token in Settings > Integrations.',
              last_health_check_at: new Date().toISOString(),
            });
          } catch {}
        }

        await createIntegrationLog({
          operation: 'job_execution_failed',
          entity_reference: `job:${job.id}`,
          request_status: 'failed',
          error_details: jobErr.message || 'Automation handler error',
          execution_duration_ms: Date.now() - startTime,
          payload_snapshot: {
            jobId: job.id,
            attempt: nextAttempts,
            isDeadLetter,
          },
        });
      }
    }

    return { processed: jobs.length, succeeded, failed };
  } finally {
    isProcessing = false;
  }
}

export async function retryFailedJob(jobId: string): Promise<boolean> {
  const store = getLocalStore();
  const job = store.jobs.find((j) => j.id === jobId);
  if (!job) return false;

  await updateJobStatus(jobId, 'pending', undefined, new Date().toISOString());
  processAutomationJobs().catch((err) => {
    console.warn('[AutomationProcessor] Retry job execution error:', err);
  });
  return true;
}
