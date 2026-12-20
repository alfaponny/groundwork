import { NextResponse } from 'next/server';
import { createSession } from '@/src/lib/session';
import { sessionLimiter } from '@/src/lib/rateLimit';

export async function POST(req: Request) {
  const ipAddress =
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
  const { success } = await sessionLimiter.limit(ipAddress);

  if (!success) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429 },
    );
  }

  let body: { locale?: string } = {};
  try {
    body = await req.json();
  } catch {
    // empty body
  }

  const locale = body?.locale === 'en' ? 'en' : 'sv';
  const token = await createSession({
    name: '',
    company: '',
    email: '',
    locale,
  });

  return NextResponse.json({ token }, { status: 201 });
}
