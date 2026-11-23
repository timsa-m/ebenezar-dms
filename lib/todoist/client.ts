import {
  TodoistProject,
  TodoistSection,
  TodoistTask,
  TodoistCollaborator,
  TodoistWorkspace,
  CreateTodoistTaskPayload,
  UpdateTodoistTaskPayload,
  TodoistSyncHealth,
} from '@/types/todoist.types';

const TODOIST_API_BASE = 'https://api.todoist.com/api/v1';

function extractList<T>(res: any): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.results)) return res.results;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.projects)) return res.projects;
  if (Array.isArray(res.sections)) return res.sections;
  if (Array.isArray(res.tasks)) return res.tasks;
  if (Array.isArray(res.workspaces)) return res.workspaces;
  if (Array.isArray(res.collaborators)) return res.collaborators;
  return [];
}

export class TodoistClient {
  private accessToken: string;

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    retries = 3
  ): Promise<T> {
    const url = `${TODOIST_API_BASE}${endpoint}`;
    const headers = {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json',
      ...options.headers,
    };

    let attempt = 0;
    while (attempt < retries) {
      attempt++;
      try {
        const response = await fetch(url, {
          ...options,
          headers,
        });

        if (response.status === 204) {
          return null as unknown as T;
        }

        if (response.status === 429) {
          // Rate limited
          const retryAfter = parseInt(response.headers.get('Retry-After') || '2', 10);
          console.warn(`[TodoistClient] Rate limited. Waiting ${retryAfter}s before retry...`);
          await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
          continue;
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(
            `Todoist API Error [${response.status} ${response.statusText}]: ${errorText}`
          );
        }

        return (await response.json()) as T;
      } catch (err: any) {
        if (attempt >= retries) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 500));
      }
    }

    throw new Error(`Failed request to ${url} after ${retries} attempts.`);
  }

  /**
   * Health check / validation of token and workspace access
   */
  async checkHealth(): Promise<TodoistSyncHealth> {
    const startTime = Date.now();
    try {
      const projects = await this.getProjects();
      const latencyMs = Date.now() - startTime;
      return {
        healthy: true,
        lastCheckedAt: new Date().toISOString(),
        latencyMs,
        projectsCount: projects.length,
      };
    } catch (err: any) {
      return {
        healthy: false,
        lastCheckedAt: new Date().toISOString(),
        latencyMs: Date.now() - startTime,
        error: err.message || 'Unknown health check error',
      };
    }
  }

  /**
   * Fetch all team workspaces available to the authenticated account
   */
  async getWorkspaces(): Promise<TodoistWorkspace[]> {
    try {
      const res = await this.request<any>('/workspaces');
      return extractList<TodoistWorkspace>(res);
    } catch {
      return [];
    }
  }

  /**
   * Fetch all projects in the workspace
   */
  async getProjects(): Promise<TodoistProject[]> {
    const res = await this.request<any>('/projects');
    return extractList<TodoistProject>(res);
  }

  /**
   * Get single project by ID
   */
  async getProject(projectId: string): Promise<TodoistProject> {
    return this.request<TodoistProject>(`/projects/${projectId}`);
  }

  /**
   * Create a new project in the workspace
   */
  async createProject(name: string, isFavorite = false): Promise<TodoistProject> {
    return this.request<TodoistProject>('/projects', {
      method: 'POST',
      body: JSON.stringify({ name, is_favorite: isFavorite }),
    });
  }

  /**
   * Fetch all sections for a project
   */
  async getSections(projectId: string): Promise<TodoistSection[]> {
    try {
      const res = await this.request<any>(`/sections?project_id=${projectId}`);
      return extractList<TodoistSection>(res);
    } catch {
      return [];
    }
  }

  /**
   * Create a section in a project
   */
  async createSection(projectId: string, name: string): Promise<TodoistSection> {
    return this.request<TodoistSection>('/sections', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, name }),
    });
  }

  /**
   * Get collaborators for a project
   */
  async getProjectCollaborators(projectId: string): Promise<TodoistCollaborator[]> {
    const res = await this.request<any>(`/projects/${projectId}/collaborators`);
    return extractList<TodoistCollaborator>(res);
  }

  /**
   * Get tasks with optional filters
   */
  async getTasks(params?: {
    projectId?: string;
    sectionId?: string;
    parentId?: string;
    label?: string;
  }): Promise<TodoistTask[]> {
    const query = new URLSearchParams();
    if (params?.projectId) query.append('project_id', params.projectId);
    if (params?.sectionId) query.append('section_id', params.sectionId);
    if (params?.parentId) query.append('parent_id', params.parentId);
    if (params?.label) query.append('label', params.label);

    const qs = query.toString();
    const res = await this.request<any>(`/tasks${qs ? `?${qs}` : ''}`);
    return extractList<TodoistTask>(res);
  }

  /**
   * Get a single task by ID
   */
  async getTask(taskId: string): Promise<TodoistTask> {
    return this.request<TodoistTask>(`/tasks/${taskId}`);
  }

  /**
   * Create a task or subtask
   */
  async createTask(
    payload: CreateTodoistTaskPayload,
    requestId?: string
  ): Promise<TodoistTask> {
    const headers: Record<string, string> = {};
    if (requestId) {
      headers['X-Request-Id'] = requestId;
    }

    const body: Record<string, any> = {
      content: payload.content,
    };
    if (payload.description) body.description = payload.description;
    if (payload.project_id) body.project_id = payload.project_id;
    if (payload.section_id) body.section_id = payload.section_id;
    if (payload.parent_id) body.parent_id = payload.parent_id;
    if (payload.due_string) body.due_string = payload.due_string;
    if (payload.due_date) body.due_date = payload.due_date;
    if (payload.priority) body.priority = payload.priority;
    if (payload.labels) body.labels = payload.labels;
    if (payload.assignee_id) body.assignee_id = payload.assignee_id;
    if (payload.order !== undefined) body.order = payload.order;

    return this.request<TodoistTask>('/tasks', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }

  /**
   * Update an existing task
   */
  async updateTask(
    taskId: string,
    payload: UpdateTodoistTaskPayload
  ): Promise<TodoistTask> {
    return this.request<TodoistTask>(`/tasks/${taskId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * Close / complete a task
   */
  async closeTask(taskId: string): Promise<void> {
    await this.request<void>(`/tasks/${taskId}/close`, {
      method: 'POST',
    });
  }

  /**
   * Reopen an uncompleted task
   */
  async reopenTask(taskId: string): Promise<void> {
    await this.request<void>(`/tasks/${taskId}/reopen`, {
      method: 'POST',
    });
  }

  /**
   * Delete a task
   */
  async deleteTask(taskId: string): Promise<void> {
    await this.request<void>(`/tasks/${taskId}`, {
      method: 'DELETE',
    });
  }
}
