import { TodoistClient } from './client';
import { FREE_PLAN_LIMITS } from './constants';

export type CapacityLevel = 'normal' | 'warning' | 'critical' | 'locked';

export interface ProjectCapacityInfo {
  projectId: string;
  projectName: string;
  activeTasksCount: number;
  maxAllowed: number;
  utilizationPercent: number;
  level: CapacityLevel;
  isCreationBlocked: boolean;
}

export interface WorkspaceCapacitySummary {
  projects: ProjectCapacityInfo[];
  totalActiveTasks: number;
  highestUtilizationPercent: number;
  isAnyProjectBlocked: boolean;
  warningsCount: number;
}

/**
 * Checks active task capacity for a specific project.
 */
export async function getProjectCapacity(
  client: TodoistClient,
  projectId: string,
  projectName?: string
): Promise<ProjectCapacityInfo> {
  const maxAllowed = FREE_PLAN_LIMITS.MAX_ACTIVE_TASKS_PER_PROJECT; // 300
  try {
    const activeTasks = await client.getTasks({ projectId });
    const count = activeTasks.length;
    const ratio = count / maxAllowed;
    const utilizationPercent = Math.round(ratio * 100);

    let level: CapacityLevel = 'normal';
    if (ratio >= FREE_PLAN_LIMITS.CAPACITY_LOCK_THRESHOLD) {
      level = 'locked';
    } else if (ratio >= FREE_PLAN_LIMITS.CAPACITY_CRITICAL_THRESHOLD) {
      level = 'critical';
    } else if (ratio >= FREE_PLAN_LIMITS.CAPACITY_WARNING_THRESHOLD) {
      level = 'warning';
    }

    return {
      projectId,
      projectName: projectName || 'Project',
      activeTasksCount: count,
      maxAllowed,
      utilizationPercent,
      level,
      isCreationBlocked: level === 'locked',
    };
  } catch (err: any) {
    console.warn(`[getProjectCapacity] Error fetching tasks for project ${projectId}:`, err);
    return {
      projectId,
      projectName: projectName || 'Project',
      activeTasksCount: 0,
      maxAllowed,
      utilizationPercent: 0,
      level: 'normal',
      isCreationBlocked: false,
    };
  }
}

/**
 * Verifies whether creating tasks in a project is allowed under free-plan capacity limits.
 * Throws an actionable error if creation is blocked.
 */
export async function assertProjectCapacityAllowsCreation(
  client: TodoistClient,
  projectId: string,
  projectName?: string
): Promise<void> {
  const cap = await getProjectCapacity(client, projectId, projectName);
  if (cap.isCreationBlocked) {
    throw new Error(
      `Free Todoist Team Workspace safety limit reached for project "${cap.projectName}" (${cap.activeTasksCount}/${cap.maxAllowed} active tasks - ${cap.utilizationPercent}%). Task creation is held in DMS outbox until tasks are completed.`
    );
  }
}

/**
 * Evaluates capacity across all projects in the workspace.
 */
export async function getWorkspaceCapacitySummary(
  client: TodoistClient
): Promise<WorkspaceCapacitySummary> {
  try {
    const projects = await client.getProjects();
    const capacities: ProjectCapacityInfo[] = [];

    for (const p of projects) {
      const cap = await getProjectCapacity(client, p.id, p.name);
      capacities.push(cap);
    }

    const totalActiveTasks = capacities.reduce((sum, c) => sum + c.activeTasksCount, 0);
    const highestUtilizationPercent = Math.max(0, ...capacities.map((c) => c.utilizationPercent));
    const isAnyProjectBlocked = capacities.some((c) => c.isCreationBlocked);
    const warningsCount = capacities.filter((c) => c.level === 'warning' || c.level === 'critical' || c.level === 'locked').length;

    return {
      projects: capacities,
      totalActiveTasks,
      highestUtilizationPercent,
      isAnyProjectBlocked,
      warningsCount,
    };
  } catch (err: any) {
    console.error('[getWorkspaceCapacitySummary] Error calculating workspace capacity:', err);
    return {
      projects: [],
      totalActiveTasks: 0,
      highestUtilizationPercent: 0,
      isAnyProjectBlocked: false,
      warningsCount: 0,
    };
  }
}
