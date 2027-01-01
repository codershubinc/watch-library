import { NextRequest, NextResponse } from 'next/server';
import { getArchivesOverview } from '@/core/archives';
import { guardReadOnly } from '@/core/auth';
import { SITE_CONFIG } from '@/core/config/site';
import { initMongo, mongoDbConnected } from '@/core/db';
import { handleCorsOptions } from '@/core/http';

export async function OPTIONS() {
  return handleCorsOptions();
}

export async function GET(req: NextRequest) {
  const guard = await guardReadOnly(req);
  if (!guard.allowed) {
    return guard.response!;
  }

  try {
    await initMongo();
    const archives = await getArchivesOverview(true);
    return NextResponse.json(
      {
        name: SITE_CONFIG.name,
        apiVersion: SITE_CONFIG.apiVersion,
        storage: mongoDbConnected ? 'mongodb' : 'local',
        archives,
      },
      { headers: guard.headers }
    );
  } catch (err: any) {
    console.error('Error fetching archives overview:', err);
    return NextResponse.json(
      { error: 'Failed to load archives overview' },
      { status: 500, headers: guard.headers }
    );
  }
}
