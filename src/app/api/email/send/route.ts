import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendSpecEmail } from '@/src/lib/email/sendSpecEmail';
import { getSession } from '@/src/lib/session';
import { emailLimiter } from '@/src/lib/rateLimit';

const schema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  company: z.string().min(1),
  locale: z.enum(['en', 'sv']).default('sv'),
});

export async function POST(req: Request) {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const session = token ? await getSession(token) : null;

  if (!token || !session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!session.pdfUrl) {
    return NextResponse.json({ error: 'No PDF found' }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch (error) {
    return NextResponse.json({ errors: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.issues }, { status: 400 });
  }

  const { success, reason, reset } = await emailLimiter.limit(token);

  if (reason === 'timeout') {
    return NextResponse.json(
      { error: 'Rate limit check timed out. Please try again in a moment' },
      { status: 503 },
    );
  }

  if (!success) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil((reset - Date.now()) / 1000)),
        },
      },
    );
  }

  const { name, email, company, locale } = parsed.data;

  await sendSpecEmail({
    session: { ...session, name, email, company, locale },
    pdfUrl: session.pdfUrl,
    expiresAt:
      session.pdfExpiresAt ??
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
    locale,
  });

  return NextResponse.json(
    { message: 'Email sent successfully' },
    { status: 200 },
  );
}
