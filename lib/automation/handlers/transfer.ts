import { TodoistClient } from '@/lib/todoist/client';
import {
  AutomationRuleRecord,
  AutomationEventRecord,
} from '@/types/todoist.types';
import { saveTaskMapping, getTaskMappingsForEntity } from '@/lib/todoist/store';
import { assertProjectCapacityAllowsCreation } from '@/lib/todoist/capacity';

export async function handleClientLogbookTransfer(
  client: TodoistClient,
  rule: AutomationRuleRecord,
  event: AutomationEventRecord,
  appUrl: string
): Promise<{ parentTaskId: string; subtasksCount: number }> {
  const payload = event.event_payload || {};
  const rawVehicle = payload.vehicle || {};
  const vehicle = rawVehicle.vehicle ? rawVehicle.vehicle : rawVehicle;
  const vehicleId = event.entity_id;
  const regNo = vehicle.registration_no || vehicle.reg_no || payload.regNo || 'Pending Reg';
  const make = vehicle.make || vehicle.make_model || 'Vehicle';
  const model = vehicle.model || '';
  const vehicleShortId = vehicleId.slice(0, 8).toUpperCase();
  const clearanceStatus = payload.clearanceStatus || 'cleared';

  // 1. Idempotency Guard: Ensure only one logbook transfer checklist is ever generated for this vehicle
  const existingMappings = await getTaskMappingsForEntity('vehicle', vehicleId);
  const existingParent = existingMappings.find(
    (m) => m.workflow_action === 'client_logbook_transfer' && m.parent_task_id === null
  );

  if (existingParent) {
    console.log(
      `[handleClientLogbookTransfer] Logbook transfer task checklist already exists for vehicle ${regNo} (${existingParent.todoist_task_id}). Skipping duplicate creation.`
    );
    const subtasks = existingMappings.filter((m) => m.parent_task_id === existingParent.todoist_task_id);
    return {
      parentTaskId: existingParent.todoist_task_id,
      subtasksCount: subtasks.length,
    };
  }

  // 2. Enforce safety condition: require financial clearance
  if (
    rule.conditions?.require_financial_clearance &&
    clearanceStatus !== 'cleared' &&
    clearanceStatus !== 'exception_approved'
  ) {
    throw new Error(
      `Cannot initiate Logbook Transfer task for ${regNo}: Vehicle is not financially cleared (status: ${clearanceStatus}).`
    );
  }

  // 2. Resolve project ID (Project 01: Vehicle Documentation & Transfers)
  let projectId: string | undefined = undefined;
  if (
    rule.destination_project_id &&
    rule.destination_project_id !== 'default' &&
    !rule.destination_project_id.startsWith('proj_')
  ) {
    projectId = rule.destination_project_id;
  } else {
    const projects = await client.getProjects();
    const docProject = projects.find(
      (p) =>
        p.name.toLowerCase().includes('documentation') ||
        p.name.toLowerCase().includes('transfers') ||
        p.name.toLowerCase().includes('vehicle') ||
        p.name.toLowerCase().includes('ebenezar')
    );
    projectId = docProject?.id || projects[0]?.id;
  }

  if (!projectId) {
    throw new Error('No Todoist destination project available for Client Logbook Transfer.');
  }

  // 3. Capacity Guard: Check 300 active tasks limit before creating
  await assertProjectCapacityAllowsCreation(client, projectId, 'Vehicle Documentation & Transfers');

  // 4. Resolve section: "Client Logbook Transfer"
  let sectionId: string | undefined = undefined;
  try {
    const sections = await client.getSections(projectId);
    const matchedSection = sections.find(
      (s) =>
        s.name.toLowerCase().includes('client') ||
        s.name.toLowerCase().includes('transfer')
    );
    sectionId = matchedSection?.id;
  } catch (secErr) {
    console.warn('[handleClientLogbookTransfer] Could not fetch sections:', secErr);
  }

  const offsetDays = rule.due_date_policy?.offset_days || 2;
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + offsetDays);
  const dueString = `${dueDate.toISOString().split('T')[0]} 17:00`;

  // 5. Create Parent Task: [VEHICLE-ID] Make Model (Reg) – Client Logbook Transfer
  const parentContent = `[${vehicleShortId}] ${make} ${model} (${regNo}) – Client Logbook Transfer`;
  const parentDescription = `**DMS Workflow**: Client Logbook Transfer
**Registration**: ${regNo}
**Vehicle Reference**: ${vehicleShortId}
**Financial Clearance**: ${clearanceStatus.toUpperCase()}

🔗 [Open Vehicle Handover & Clearance in DMS](${appUrl}/vehicles/${vehicleId}?tab=handover)

> **Mandatory Safeguard**: Todoist checkbox completion is not financial or legal evidence. Completing a task does not verify transactions, grant management approvals, or establish legal ownership.`;

  const parentTask = await client.createTask({
    content: parentContent,
    description: parentDescription,
    project_id: projectId,
    section_id: sectionId,
    priority: rule.priority || 4,
    due_string: dueString,
    labels: ['vehicle', 'documentation', 'approval'],
  });

  await saveTaskMapping({
    todoist_task_id: parentTask.id,
    parent_task_id: null,
    dms_entity_type: 'vehicle',
    dms_entity_id: vehicleId,
    workflow_action: 'client_logbook_transfer',
    automation_rule_id: rule.id,
    task_status: 'open',
    task_url: parentTask.url,
    dms_deep_link: `${appUrl}/vehicles/${vehicleId}?tab=handover`,
    task_payload: {
      isParent: true,
      regNo,
      vehicleShortId,
      clearanceStatus,
    },
    last_sync_direction: 'dms_to_todoist',
  });

  // 6. Define Structured Checklist Subtasks
  const stages = [
    // Preparation
    {
      actionKey: 'transfer_prep_docs',
      content: `1. Prepare client transfer documentation [${regNo}]`,
      description: `Compile client transfer application and sales agreement.\n\n🔗 [DMS Clearance](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 1,
    },
    {
      actionKey: 'transfer_verify_client_docs',
      content: `2. Verify required client documentation [${regNo}]`,
      description: `Verify buyer details against NTSA TIMS registered profile.\n\n🔗 [DMS Documents](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 2,
    },
    {
      actionKey: 'transfer_submit_management_approval',
      content: `3. Submit for management approval [${regNo}]`,
      description: `Submit file for manager clearance verification.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 3,
    },
    // Approval
    {
      actionKey: 'transfer_record_approval',
      content: `4. Record management approval reference in DMS [${regNo}]`,
      description: `Confirm managerial approval is recorded in DMS.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 4,
    },
    // Payment
    {
      actionKey: 'transfer_confirm_fees',
      content: `5. Confirm applicable transfer fees [${regNo}]`,
      description: `Verify NTSA transfer fee amount.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 5,
    },
    {
      actionKey: 'transfer_initiate_payment',
      content: `6. Initiate transfer payment [${regNo}]`,
      description: `Make fee payment on eCitizen TIMS portal.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 6,
    },
    {
      actionKey: 'transfer_upload_receipt',
      content: `7. Upload receipt to the existing DMS record [${regNo}]`,
      description: `Attach eCitizen payment receipt to DMS vehicle record.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 7,
    },
    // Transfer
    {
      actionKey: 'transfer_submit_ownership',
      content: `8. Submit ownership transfer on TIMS [${regNo}]`,
      description: `Execute online transfer to buyer on NTSA TIMS.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 8,
    },
    {
      actionKey: 'transfer_follow_up_processing',
      content: `9. Follow up on processing & buyer TIMS acceptance [${regNo}]`,
      description: `Ensure buyer logs into TIMS to accept the transfer.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 9,
    },
    {
      actionKey: 'transfer_verify_client_owner',
      content: `10. Verify client is reflected as owner [${regNo}]`,
      description: `Check TIMS search slip to confirm buyer is now registered owner.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 10,
    },
    // Clearance
    {
      actionKey: 'transfer_release_physical_logbook',
      content: `11. Release original logbook & complete handover [${regNo}]`,
      description: `Issue updated logbook to client and file signed acknowledgment in DMS.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 11,
    },
  ];

  for (const st of stages) {
    try {
      const created = await client.createTask({
        content: st.content,
        description: st.description,
        project_id: projectId,
        parent_id: parentTask.id,
        priority: rule.priority || 4,
        due_string: dueString,
        order: st.order,
        labels: ['documentation', 'approval'],
      });

      await saveTaskMapping({
        todoist_task_id: created.id,
        parent_task_id: parentTask.id,
        dms_entity_type: 'vehicle',
        dms_entity_id: vehicleId,
        workflow_action: st.actionKey,
        automation_rule_id: rule.id,
        task_status: 'open',
        task_url: created.url,
        dms_deep_link: `${appUrl}/vehicles/${vehicleId}?tab=handover`,
        task_payload: {
          stageOrder: st.order,
          regNo,
        },
        last_sync_direction: 'dms_to_todoist',
      });
    } catch (stErr) {
      console.error(`[handleClientLogbookTransfer] Failed to create stage ${st.order}:`, stErr);
    }
  }

  return {
    parentTaskId: parentTask.id,
    subtasksCount: stages.length,
  };
}
