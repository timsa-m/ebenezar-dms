import { TodoistClient } from '@/lib/todoist/client';
import {
  AutomationRuleRecord,
  AutomationEventRecord,
} from '@/types/todoist.types';
import { saveTaskMapping, getTaskMappingsForEntity } from '@/lib/todoist/store';
import { assertProjectCapacityAllowsCreation } from '@/lib/todoist/capacity';

export async function handleVehicleAcquisitionDocs(
  client: TodoistClient,
  rule: AutomationRuleRecord,
  event: AutomationEventRecord,
  appUrl: string
): Promise<{ parentTaskId: string; subtasksCount: number }> {
  const rawVehicle = event.event_payload?.vehicle || {};
  const vehicle = rawVehicle.vehicle ? rawVehicle.vehicle : rawVehicle;
  const vehicleId = event.entity_id;
  const regNo = vehicle.registration_no || vehicle.reg_no || 'Pending Reg';
  const make = vehicle.make || vehicle.make_model || 'Vehicle';
  const model = vehicle.model || '';
  const vehicleShortId = vehicleId.slice(0, 8).toUpperCase();

  // 1. Idempotency Guard: Ensure only one acquisition checklist is ever generated for this vehicle
  const existingMappings = await getTaskMappingsForEntity('vehicle', vehicleId);
  const existingParent = existingMappings.find(
    (m) => m.workflow_action === 'vehicle_acquisition_docs' && m.parent_task_id === null
  );

  if (existingParent) {
    console.log(
      `[handleVehicleAcquisitionDocs] Task checklist already exists for vehicle ${regNo} (${existingParent.todoist_task_id}). Skipping duplicate creation.`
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
    throw new Error('No Todoist destination project available for Vehicle Documentation & Transfers.');
  }

  // 2. Capacity Guard: Check 300 active tasks limit before creating
  await assertProjectCapacityAllowsCreation(client, projectId, 'Vehicle Documentation & Transfers');

  // 3. Resolve section: "Incoming Vehicle Handover"
  let sectionId: string | undefined = undefined;
  try {
    const sections = await client.getSections(projectId);
    const matchedSection = sections.find(
      (s) =>
        s.name.toLowerCase().includes('incoming') ||
        s.name.toLowerCase().includes('handover')
    );
    sectionId = matchedSection?.id;
  } catch (secErr) {
    console.warn('[handleVehicleAcquisitionDocs] Could not fetch sections:', secErr);
  }

  // Calculate Due Date based on rule policy
  const offsetDays = rule.due_date_policy?.offset_days || 1;
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + offsetDays);
  const dueString = `${dueDate.toISOString().split('T')[0]} 17:00`;

  // 4. Create Parent Task with standard naming convention
  // Format: [VEHICLE-ID] Make Model (Reg) – Acquisition Handover
  const parentContent = `[${vehicleShortId}] ${make} ${model} (${regNo}) – Acquisition Handover`;
  const parentDescription = `**DMS Workflow**: Vehicle Acquisition Handover
**Registration**: ${regNo}
**Vehicle Reference**: ${vehicleShortId}

🔗 [Open Vehicle Handover in DMS](${appUrl}/vehicles/${vehicleId}?tab=handover)

*Task checklist managed by Ebenezar DMS.*`;

  const parentTask = await client.createTask({
    content: parentContent,
    description: parentDescription,
    project_id: projectId,
    section_id: sectionId,
    priority: rule.priority || 3,
    due_string: dueString,
    labels: ['vehicle', 'documentation', 'handover'],
  });

  // Save parent task mapping
  await saveTaskMapping({
    todoist_task_id: parentTask.id,
    parent_task_id: null,
    dms_entity_type: 'vehicle',
    dms_entity_id: vehicleId,
    workflow_action: 'vehicle_acquisition_docs',
    automation_rule_id: rule.id,
    task_status: 'open',
    task_url: parentTask.url,
    dms_deep_link: `${appUrl}/vehicles/${vehicleId}?tab=handover`,
    task_payload: {
      isParent: true,
      regNo,
      make,
      model,
      vehicleShortId,
    },
    last_sync_direction: 'dms_to_todoist',
  });

  // 5. Checklist Subtasks
  const subtasks = [
    {
      actionKey: 'check_logbook_available',
      accessoryName: 'logbook',
      content: `Confirm original logbook received [${regNo}]`,
      description: `Verify physical custody of original logbook in dealership safe.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 1,
    },
    {
      actionKey: 'verify_logbook',
      accessoryName: 'logbook_verification',
      content: `Verify logbook details against the vehicle [${regNo}]`,
      description: `Confirm chassis and engine numbers match NTSA TIMS records.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 2,
    },
    {
      actionKey: 'check_spare_tire',
      accessoryName: 'spare_tire',
      content: `Confirm spare tire availability [${regNo}]`,
      description: `Inspect spare tire presence, proper inflation, and tread depth in boot.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 3,
    },
    {
      actionKey: 'check_jack',
      accessoryName: 'jack',
      content: `Confirm jack availability [${regNo}]`,
      description: `Confirm vehicle jack and lever are present in vehicle.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 4,
    },
    {
      actionKey: 'check_wheel_spanner',
      accessoryName: 'wheel_spanner',
      content: `Confirm wheel spanner availability [${regNo}]`,
      description: `Confirm wheel spanner matches vehicle wheel lug nuts.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 5,
    },
    {
      actionKey: 'check_acquisition_docs',
      accessoryName: 'acquisition_docs',
      content: `Record outstanding acquisition documentation [${regNo}]`,
      description: `Verify sales agreement, import declaration / transfer form.\n\n🔗 [DMS Handover](${appUrl}/vehicles/${vehicleId}?tab=handover)`,
      order: 6,
    },
  ];

  for (const st of subtasks) {
    try {
      const createdSubtask = await client.createTask({
        content: st.content,
        description: st.description,
        project_id: projectId,
        parent_id: parentTask.id,
        priority: rule.priority || 3,
        due_string: dueString,
        order: st.order,
        labels: ['documentation', 'handover'],
      });

      await saveTaskMapping({
        todoist_task_id: createdSubtask.id,
        parent_task_id: parentTask.id,
        dms_entity_type: 'vehicle',
        dms_entity_id: vehicleId,
        workflow_action: st.actionKey,
        automation_rule_id: rule.id,
        task_status: 'open',
        task_url: createdSubtask.url,
        dms_deep_link: `${appUrl}/vehicles/${vehicleId}?tab=handover`,
        task_payload: {
          accessoryName: st.accessoryName,
          order: st.order,
          regNo,
        },
        last_sync_direction: 'dms_to_todoist',
      });
    } catch (stErr) {
      console.error(`[handleVehicleAcquisitionDocs] Failed to create subtask: ${st.content}`, stErr);
    }
  }

  return {
    parentTaskId: parentTask.id,
    subtasksCount: subtasks.length,
  };
}
