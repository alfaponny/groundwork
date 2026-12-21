import { redis } from './redis';
import { developer } from '@/src/brand/developer';
import type { Spec, Competitor } from './schemas/spec';

type Gaps = { opportunities: string[]; specRefinements: string[] };

export type Session = {
  name?: string;
  company?: string;
  email?: string;
  locale: 'sv' | 'en';
  createdAt: string;
  spec?: Spec;
  competitors?: Competitor[];
  gaps?: Gaps;
  pdfUrl?: string;
  pdfExpiresAt?: string;
  pdfStatus?: 'generating' | 'ready';
};

const TTL_SECONDS = 60 * 60 * 24; // 24 hours

const key = (token: string) => `session:${token}`;

export async function createSession(data: Omit<Session, 'createdAt'>) {
  const token = crypto.randomUUID();
  const payload: Session = { ...data, createdAt: new Date().toISOString() };
  await redis.set(key(token), payload, { ex: TTL_SECONDS });
  return token;
}

export async function getSession(token: string): Promise<Session | null> {
  if (token === process.env.MCP_SERVICE_TOKEN) {
    return {
      name: 'Service',
      company: developer.name,
      email: developer.serviceEmail,
      locale: developer.defaultLocale,
      createdAt: new Date().toISOString(),
    };
  }
  return redis.get<Session>(key(token));
}

export async function updateSession(
  token: string,
  patch: Partial<Session>,
): Promise<Session | null> {
  if (token === process.env.MCP_SERVICE_TOKEN) {
    return null;
  }
  const current = await redis.get<Session>(key(token));
  if (!current) return null;
  const next = { ...current, ...patch };
  await redis.set(key(token), next, { ex: TTL_SECONDS });
  return next;
}

export async function deleteSession(token: string) {
  await redis.del(key(token));
}

export async function resolveUserSession(
  userSessionToken?: string,
): Promise<{ token: string; session: Session } | null> {
  if (userSessionToken && userSessionToken !== process.env.MCP_SERVICE_TOKEN) {
    const s = await getSession(userSessionToken);
    if (s) return { token: userSessionToken, session: s };
  }
  const latest = await redis.get<string>('latest_chatkit_session');
  if (latest) {
    const s = await getSession(latest);
    if (s) return { token: latest, session: s };
  }
  return null;
}
