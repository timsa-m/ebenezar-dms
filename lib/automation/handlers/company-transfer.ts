import { TodoistClient } from '@/lib/todoist/client';
import {
  AutomationRuleRecord,
  AutomationEventRecord,
} from '@/types/todoist.types';
import { saveTaskMapping, getTaskMappingsForEntity } from '@/lib/todoist/store';
import { assertProjectCapacityAllowsCreation } from '@/lib/todoist/capacity';

export async function handleCompanyOwnershipTransfer(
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

  // 1. Idempotency Guard: Ensure only one company transfer checklist is ever generated for this vehicle
  const existingMappings = await getTaskMappingsForEntity('vehicle', vehicleId);
  const existingParent = existingMappings.find(
    (m) => m.workflow_action === 'company_ownership_transfer' && m.parent_task_id === null
  );

  if (existingParent) {
    console.log(
      `[handleCompanyOwnershipTransfer] Company transfer task checklist already exists for vehicle ${regNo} (${existingParent.todoist_task_id}). Skipping duplicate creation.`
    );
    const subtasks = existingMappings.filter((m) => m.parent_task_id === existingParent.todoist_task_id);
    return {
      parentTaskId: existingParent.todoist_task_id,
      subtasksCount: subtasks.length,
    };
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
    throw new Error('No Todoist destination project available for Company Ownership Transfer.');
  }

  // 2. Capacity Guard: Check 300 active tasks limit before creating
  await assertProjectCapacityAllowsCreation(client, projectId, 'Vehicle Documentation & Transfers');

  // 3. Resolve section: "Company Ownership Transfer"
  let sectionId: string | undefined = undefined;
  try {
    const sections = await client.getSections(projectId);
    const matchedSection = sections.find(
      (s) =>
        s.name.toLowerCase().includes('company') ||
        s.name.toLowerCase().includes('ownership')
    );
    sectionId = matchedSection?.id;
  } catch (secErr) {
    console.warn('[handleCompanyOwnershipTransfer] Could not fetch sections:', secErr);
  }

  const offsetDays = rule.due_date_policy?.offset_days || 3;
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + offsetDays);
  const dueString = `${dueDate.toISOString().split('T')[0]} 17:00`;

  // 4. Create Parent Task: [VEHICLE-ID] Make Model (Reg) – Company Ownership Transfer
  const parentContent = `[${vehicleShortId}] ${make} ${model} (${regNo}) – Company Ownership Transfer`;
  const parentDescription = `**DMS Workflow**: Company Ownership Transfer
**Registration**: ${regNo}
**Vehicle Reference**: ${vehicleShortId}

🔗 [Open Vehicle in DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)

> **Safeguard**: Official legal ownership transfer is verified strictly in the DMS. Staff task completion in Todoist does not bypass management verification.`;

  const parentTask = await client.createTask({
    content: parentContent,
    description: parentDescription,
    project_id: projectId,
    section_id: sectionId,
    priority: rule.priority || 2,
    due_string: dueString,
    labels: ['vehicle', 'documentation', 'approval'],
  });

  await saveTaskMapping({
    todoist_task_id: parentTask.id,
    parent_task_id: null,
    dms_entity_type: 'vehicle',
    dms_entity_id: vehicleId,
    workflow_action: 'company_ownership_transfer',
    automation_rule_id: rule.id,
    task_status: 'open',
    task_url: parentTask.url,
    dms_deep_link: `${appUrl}/vehicles/${vehicleId}?tab=handover`,
    task_payload: {
      isParent: true,
      regNo,
      vehicleShortId,
    },
    last_sync_direction: 'dms_to_todoist',
  });

  // 5. Checklist Subtasks
  const stages = [
    {
      actionKey: 'company_transfer_prepare_docs',
      content: `1. Prepare transfer documents [${regNo}]`,
      description: `Compile purchase agreement, seller transfer forms, and copy of ID.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 1,
    },
    {
      actionKey: 'company_transfer_submit_approval',
      content: `2. Submit transfer documentation for approval [${regNo}]`,
      description: `Submit compiled transfer documents to dealership manager for review.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 2,
    },
    {
      actionKey: 'company_transfer_record_approval',
      content: `3. Record management approval [${regNo}]`,
      description: `Confirm managerial approval reference is recorded in DMS.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 3,
    },
    {
      actionKey: 'company_transfer_initiate_payment',
      content: `4. Initiate transfer payment [${regNo}]`,
      description: `Process NTSA TIMS transfer statutory fee.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 4,
    },
    {
      actionKey: 'company_transfer_submit_transfer',
      content: `5. Submit transfer [${regNo}]`,
      description: `Submit online transfer on NTSA TIMS portal into Ebenezar Enterprises LTD.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 5,
    },
    {
      actionKey: 'company_transfer_obtain_docs',
      content: `6. Obtain updated ownership documentation [${regNo}]`,
      description: `Download official NTSA TIMS confirmation and updated search slip.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 6,
    },
    {
      actionKey: 'company_transfer_verify_ownership',
      content: `7. Verify company ownership [${regNo}]`,
      description: `Verify that Ebenezar Enterprises LTD is reflected as current registered owner.\n\n🔗 [DMS Record](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 7,
    },
  ];

  for (const st of stages) {
    try {
      const created = await client.createTask({
        content: st.content,
        description: st.description,
        project_id: projectId,
        parent_id: parentTask.id,
        priority: rule.priority || 2,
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
      console.error(`[handleCompanyOwnershipTransfer] Failed to create subtask: ${st.content}`, stErr);
    }
  }

  return {
    parentTaskId: parentTask.id,
    subtasksCount: stages.length,
  };
}
