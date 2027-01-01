import { NextRequest, NextResponse } from 'next/server';
import { initMongo } from '@/core/db';
import { guardReadOnly } from '@/core/auth';
import { handleCorsOptions } from '@/core/http';
import { mediaRepository } from '../db';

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
    const stats = await mediaRepository.getStats();
    return NextResponse.json(stats, { headers: guard.headers });
  } catch (err: any) {
    console.error('Error fetching library stats:', err);
    return NextResponse.json({ error: 'Failed to compute library statistics' }, { status: 500, headers: guard.headers });
  }
}
