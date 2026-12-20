import { Redis } from '@upstash/redis';

// Talks to Upstash over HTTP, so no connection has to stay open between requests.
export const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
});
