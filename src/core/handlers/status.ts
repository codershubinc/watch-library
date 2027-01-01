import { NextRequest, NextResponse } from 'next/server';
import { ARCHIVE_MODULES } from '@/core/archives';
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

  await initMongo();

  return NextResponse.json(
    {
      service: SITE_CONFIG.name,
      apiVersion: SITE_CONFIG.apiVersion,
      type: mongoDbConnected ? 'mongodb' : 'local',
      connected: mongoDbConnected,
      message: mongoDbConnected
        ? 'Connected to MongoDB'
        : 'Using Local In-Memory Storage (Set MONGODB_URI to connect to MongoDB Atlas)',
      archives: ARCHIVE_MODULES.map((mod) => ({
        id: mod.id,
        name: mod.name,
        status: mod.status,
        apiBasePath: mod.apiBasePath,
        uiPath: mod.uiPath,
      })),
    },
    {
      headers: {
        ...guard.headers,
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    }
  );
}
