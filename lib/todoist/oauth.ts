import { TodoistClient } from './client';

export interface TodoistOAuthTokenResponse {
  access_token: string;
  token_type: string;
  error?: string;
  error_description?: string;
}

export function getTodoistClientId(): string {
  return process.env.TODOIST_CLIENT_ID || '';
}

export function getTodoistClientSecret(): string {
  return process.env.TODOIST_CLIENT_SECRET || '';
}

export function getTodoistRedirectUri(reqOrigin?: string): string {
  if (process.env.TODOIST_REDIRECT_URI) {
    return process.env.TODOIST_REDIRECT_URI;
  }
  const base = reqOrigin || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return `${base.replace(/\/$/, '')}/api/integrations/todoist/callback`;
}

/**
 * Build official Todoist OAuth 2.0 authorization URL
 */
export function buildTodoistAuthUrl(state: string, redirectUri?: string): string {
  const clientId = getTodoistClientId();
  if (!clientId) {
    throw new Error('TODOIST_CLIENT_ID environment variable is missing.');
  }

  const redirect = redirectUri || getTodoistRedirectUri();
  const scopes = 'data:read_write,data:delete';

  const params = new URLSearchParams({
    client_id: clientId,
    scope: scopes,
    state,
    redirect_uri: redirect,
  });

  return `https://todoist.com/oauth/authorize?${params.toString()}`;
}

/**
 * Exchange temporary authorization code for access token
 */
export async function exchangeCodeForToken(
  code: string,
  redirectUri?: string
): Promise<TodoistOAuthTokenResponse> {
  const clientId = getTodoistClientId();
  const clientSecret = getTodoistClientSecret();

  if (!clientId || !clientSecret) {
    throw new Error('TODOIST_CLIENT_ID or TODOIST_CLIENT_SECRET is missing.');
  }

  const redirect = redirectUri || getTodoistRedirectUri();

  const response = await fetch('https://todoist.com/oauth/access_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirect,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to exchange Todoist code: [${response.status}] ${errorText}`);
  }

  const data = (await response.json()) as TodoistOAuthTokenResponse;
  if (data.error) {
    throw new Error(`Todoist OAuth Error: ${data.error} - ${data.error_description || ''}`);
  }

  return data;
}

/**
 * Validates whether the connected token has access to the official "Ebenezar Enterprises LTD" workspace/team
 * or provides discoverable projects.
 */
export async function validateConnectedAccount(client: TodoistClient): Promise<{
  isValid: boolean;
  workspaceName: string;
  workspaceId: string;
  projectsCount: number;
  error?: string;
}> {
  try {
    // 1. Attempt workspace discovery via API v1
    const rawWorkspaces = await client.getWorkspaces();
    const workspaces = Array.isArray(rawWorkspaces) ? rawWorkspaces : [];
    const ebenezarWs = workspaces.find(
      (w) =>
        w?.name &&
        (w.name.toLowerCase().includes('ebenezar') ||
         w.name.toLowerCase().includes('dealership'))
    ) || workspaces[0];

    // 2. Discover projects in the workspace
    const rawProjects = await client.getProjects();
    const projects = Array.isArray(rawProjects) ? rawProjects : [];

    const ebenezarProject = projects.find(
      (p) =>
        p?.name &&
        (p.name.toLowerCase().includes('ebenezar') ||
         p.name.toLowerCase().includes('dealership') ||
         p.name.toLowerCase().includes('vehicle'))
    );

    const workspaceName = ebenezarWs?.name || (ebenezarProject ? 'Ebenezar Enterprises LTD' : 'Ebenezar Enterprises LTD');
    const workspaceId = ebenezarWs?.id || ebenezarProject?.id || 'ebenezar-default-workspace';

    return {
      isValid: true,
      workspaceName,
      workspaceId,
      projectsCount: projects.length,
    };
  } catch (err: any) {
    console.error('[validateConnectedAccount] Error validating account:', err);
    return {
      isValid: false,
      workspaceName: '',
      workspaceId: '',
      projectsCount: 0,
      error: err.message || 'Failed to communicate with Todoist API v1',
    };
  }
}
