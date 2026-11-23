import { NextRequest, NextResponse } from 'next/server';
import { processAutomationJobs } from '@/lib/automation/processor';

export async function POST(request: NextRequest) {
  try {
    const result = await processAutomationJobs();
    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Job processing failed' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  // Allow GET trigger for cron checks
  return POST(request);
}
