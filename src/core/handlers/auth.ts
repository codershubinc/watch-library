import { NextRequest, NextResponse } from 'next/server';
import {
  verifyPassword,
  generateToken,
  addToken,
  isLoginRateLimited,
  recordLoginAttempt,
  revokeToken,
  isTokenValid,
} from '@/core/auth';
import { corsHeaders, handleCorsOptions } from '@/core/http';

export async function OPTIONS() {
  return handleCorsOptions();
}

export async function loginPost(req: NextRequest) {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : 'client';

  if (isLoginRateLimited(clientIp)) {
    return NextResponse.json(
      { error: 'Too many failed login attempts. Please wait 15 minutes before trying again.' },
      { status: 429, headers: corsHeaders() }
    );
  }

  const contentLength = req.headers.get('content-length');
  if (contentLength && parseInt(contentLength, 10) > 32 * 1024) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413, headers: corsHeaders() });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request' }, { status: 400, headers: corsHeaders() });
  }

  const { password } = body || {};
  if (!password || typeof password !== 'string') {
    return NextResponse.json({ error: 'Password is required' }, { status: 400, headers: corsHeaders() });
  }

  const authResult = await verifyPassword(password);
  if (authResult.valid) {
    recordLoginAttempt(clientIp, true);
    const token = generateToken();
    await addToken(token);
    return NextResponse.json(
      {
        success: true,
        token,
        message: 'Admin authenticated successfully',
      },
      { headers: corsHeaders() }
    );
  }

  recordLoginAttempt(clientIp, false);
  return NextResponse.json(
    { success: false, error: authResult.error || 'Incorrect admin password' },
    { status: 401, headers: corsHeaders() }
  );
}

export async function logoutPost(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    await revokeToken(token);
  }
  return NextResponse.json({ success: true, message: 'Logged out' }, { headers: corsHeaders() });
}

export async function verifyGet(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json({ isAdmin: false }, { headers: corsHeaders() });
  }

  const token = authHeader.split(' ')[1];
  const isValid = token ? await isTokenValid(token) : false;
  return NextResponse.json({ isAdmin: isValid }, { headers: corsHeaders() });
}
