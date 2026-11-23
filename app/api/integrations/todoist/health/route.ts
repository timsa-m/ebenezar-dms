import { NextRequest, NextResponse } from 'next/server';
import { getActiveConnection } from '@/lib/todoist/store';
import { decryptCredential } from '@/lib/todoist/crypto';
import { TodoistClient } from '@/lib/todoist/client';

export async function GET(request: NextRequest) {
  try {
    const connection = await getActiveConnection();
    if (!connection) {
      return NextResponse.json({
        connected: false,
        status: 'disconnected',
        message: 'No Todoist connection configured.',
      });
    }

    const token = decryptCredential(connection.encrypted_credentials);
    if (!token) {
      return NextResponse.json({
        connected: false,
        status: 'invalid_credentials',
        message: 'Credentials could not be decrypted.',
      });
    }

    const client = new TodoistClient(token);
    const health = await client.checkHealth();

    return NextResponse.json({
      connected: health.healthy,
      status: connection.connection_status,
      workspaceName: connection.workspace_name,
      workspaceId: connection.workspace_id,
      health,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        connected: false,
        status: 'error',
        error: err.message || 'Health check failed',
      },
      { status: 500 }
    );
  }
}
