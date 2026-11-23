import { NextRequest, NextResponse } from 'next/server';
import {
  exchangeCodeForToken,
  validateConnectedAccount,
} from '@/lib/todoist/oauth';
import { TodoistClient } from '@/lib/todoist/client';
import {
  encryptCredential,
} from '@/lib/todoist/crypto';
import {
  saveConnection,
  saveIntegrationProjects,
  createIntegrationLog,
  validateAndConsumeOAuthState,
} from '@/lib/todoist/store';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${url.protocol}//${url.host}`;
  const settingsUrl = `${appUrl}/settings?tab=Integrations`;

  if (error) {
    console.error('[Todoist OAuth Callback] Error returned by Todoist:', error);
    return NextResponse.redirect(`${settingsUrl}&error=${encodeURIComponent(error)}`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${settingsUrl}&error=missing_code_or_state`);
  }

  // 1. Verify OAuth state to prevent CSRF
  const isStateValid = validateAndConsumeOAuthState(state);
  if (!isStateValid) {
    console.warn('[Todoist OAuth Callback] Invalid or expired OAuth state parameter.');
    return NextResponse.redirect(`${settingsUrl}&error=invalid_oauth_state`);
  }

  const startTime = Date.now();
  try {
    // 2. Exchange authorization code for access token
    const tokenData = await exchangeCodeForToken(code, `${appUrl}/api/integrations/todoist/callback`);
    const accessToken = tokenData.access_token;

    // 3. Instantiate client and validate official Ebenezar workspace access
    const client = new TodoistClient(accessToken);
    const accountInfo = await validateConnectedAccount(client);

    if (!accountInfo.isValid) {
      throw new Error(accountInfo.error || 'Failed to validate official Ebenezar Enterprises LTD workspace.');
    }

    // 4. Encrypt credential at rest
    const encryptedToken = encryptCredential(accessToken);

    // 5. Store connection
    const connection = await saveConnection({
      provider: 'todoist',
      connection_status: 'connected',
      encrypted_credentials: encryptedToken,
      workspace_id: accountInfo.workspaceId,
      workspace_name: accountInfo.workspaceName || 'Ebenezar Enterprises LTD',
      connected_account_name: 'Ebenezar Admin',
      last_health_check_at: new Date().toISOString(),
    });

    // 6. Discover projects and seed initial project mappings
    const rawProjects = await client.getProjects();
    const projects = Array.isArray(rawProjects) ? rawProjects : [];
    const seededProjects = projects.map((p) => {
      let module = 'vehicle_operations';
      const nameLower = p.name.toLowerCase();
      if (nameLower.includes('compliance') || nameLower.includes('insurance') || nameLower.includes('legal')) {
        module = 'insurance_compliance';
      } else if (nameLower.includes('sale') || nameLower.includes('follow') || nameLower.includes('client')) {
        module = 'sales_followup';
      } else if (nameLower.includes('finance') || nameLower.includes('collection') || nameLower.includes('repayment')) {
        module = 'finance_collections';
      } else if (nameLower.includes('internal') || nameLower.includes('admin') || nameLower.includes('maintenance')) {
        module = 'internal_operations';
      }

      return {
        connection_id: connection.id,
        todoist_project_id: p.id,
        todoist_project_name: p.name,
        associated_module: module as any,
        is_active: true,
      };
    });

    await saveIntegrationProjects(seededProjects);

    // 7. Audit log
    await createIntegrationLog({
      operation: 'connection_established',
      entity_reference: `workspace:${accountInfo.workspaceId}`,
      request_status: 'success',
      execution_duration_ms: Date.now() - startTime,
      payload_snapshot: {
        workspaceName: accountInfo.workspaceName,
        projectsDiscovered: projects.length,
      },
    });

    return NextResponse.redirect(`${settingsUrl}&success=connected&workspace=Ebenezar+Enterprises+LTD`);
  } catch (err: any) {
    console.error('[Todoist OAuth Callback] Exchange error:', err);
    await createIntegrationLog({
      operation: 'connection_failed',
      request_status: 'failed',
      error_details: err.message || 'OAuth token exchange failure',
      execution_duration_ms: Date.now() - startTime,
    });
    return NextResponse.redirect(`${settingsUrl}&error=${encodeURIComponent(err.message || 'connection_failed')}`);
  }
}
