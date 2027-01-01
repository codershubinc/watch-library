import type { NextRequest } from 'next/server';
import { guardReadOnly, guardMutation } from '@/core/auth';
import { archiveNotImplemented, handleCorsOptions } from '@/core/http';
import { musicManifest } from '../manifest';

export async function OPTIONS() {
  return handleCorsOptions();
}

export async function GET(req: NextRequest) {
  const guard = await guardReadOnly(req);
  if (!guard.allowed) {
    return guard.response!;
  }
  return archiveNotImplemented(musicManifest, guard.headers, new URL(req.url).pathname);
}

async function handleWrite(req: NextRequest) {
  const unauth = await guardMutation(req);
  if (unauth) return unauth;
  return archiveNotImplemented(musicManifest, undefined, new URL(req.url).pathname);
}

export {
  handleWrite as POST,
  handleWrite as PUT,
  handleWrite as PATCH,
  handleWrite as DELETE,
};
