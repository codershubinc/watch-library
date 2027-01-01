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

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || undefined;
  const status = searchParams.get('status') || undefined;
  const genre = searchParams.get('genre') || undefined;

  try {
    await initMongo();
    const item = await mediaRepository.getRandom({ type, status, genre });

    if (!item) {
      return NextResponse.json(
        {
          success: false,
          item: null,
          message: 'No matching titles found with the specified criteria',
        },
        { headers: guard.headers }
      );
    }

    return NextResponse.json(
      {
        success: true,
        item,
      },
      { headers: guard.headers }
    );
  } catch (err: any) {
    console.error('Error fetching random title:', err);
    return NextResponse.json({ error: 'Failed to pick a random title' }, { status: 500, headers: guard.headers });
  }
}
