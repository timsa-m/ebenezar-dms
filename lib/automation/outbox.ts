import {
  AutomationEventType,
  AutomationEntityType,
} from '@/types/todoist.types';
import {
  createAutomationEvent,
  createAutomationJob,
  getAutomationRules,
  DEFAULT_RULES,
} from '@/lib/todoist/store';
import { processAutomationJobs } from './processor';

export interface EmitEventParams {
  eventType: AutomationEventType;
  entityType: AutomationEntityType;
  entityId: string;
  payload: Record<string, any>;
  userId?: string | null;
  idempotencyKey?: string;
}

/**
 * Transactional Outbox: Emits a DMS business event.
 * Creates an event entry, evaluates enabled automation rules,
 * schedules durable jobs, and kicks off async processing.
 */
export async function emitAutomationEvent(params: EmitEventParams) {
  try {
    const idempotencyKey =
      params.idempotencyKey ||
      `evt_${params.eventType}_${params.entityId}_${Date.now()}`;

    // 1. Record event in outbox
    const event = await createAutomationEvent({
      event_type: params.eventType,
      entity_type: params.entityType,
      entity_id: params.entityId,
      triggering_user_id: params.userId || null,
      event_payload: params.payload,
      idempotency_key: idempotencyKey,
    });

    // 2. Evaluate matching automation rules
    const rules = await getAutomationRules();
    const isRuleActive = (r: any) => r.enabled === true || r.is_enabled === true;
    let matchingRules = rules.filter(
      (r: any) =>
        isRuleActive(r) &&
        (r.trigger_event === params.eventType ||
          r.trigger_event === params.eventType.replace('.', '_'))
    );

    if (matchingRules.length === 0) {
      matchingRules = (DEFAULT_RULES || []).filter(
        (r: any) =>
          isRuleActive(r) &&
          (r.trigger_event === params.eventType ||
            r.trigger_event === params.eventType.replace('.', '_'))
      );
    }

    if (matchingRules.length === 0) {
      console.log(
        `[AutomationOutbox] No active rules matching event: ${params.eventType}`
      );
      return { success: true, eventId: event.id, jobsScheduled: 0 };
    }

    // 3. Create automation jobs for each matching rule
    for (const rule of matchingRules) {
      await createAutomationJob({
        event_id: event.id,
        rule_id: rule.id,
        execution_context: {
          eventType: params.eventType,
          entityType: params.entityType,
          entityId: params.entityId,
          ruleName: rule.rule_name,
        },
      });
    }

    // 4. Trigger asynchronous processing (non-blocking)
    processAutomationJobs().catch((err) => {
      console.warn('[AutomationOutbox] Background processor error:', err);
    });

    return {
      success: true,
      eventId: event.id,
      jobsScheduled: matchingRules.length,
    };
  } catch (err: any) {
    console.error('[AutomationOutbox] Failed to emit event:', err);
    return {
      success: false,
      error: err.message || 'Failed to emit automation event',
    };
  }
}
