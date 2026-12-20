import { Ratelimit } from '@upstash/ratelimit';
import { redis } from './redis';

export const sessionLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(20, '1h'),
  prefix: 'ratelimit:session',
});

export const toolLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, '1h'),
  prefix: 'ratelimit:tool',
});

export const emailLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, '1h'),
  prefix: 'ratelimit:email',
});
