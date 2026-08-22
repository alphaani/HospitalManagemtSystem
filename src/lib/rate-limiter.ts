/**
 * In-memory sliding-window rate limiter for authentication endpoints.
 * Max 10 login attempts per IP per 15-minute window.
 * Uses a Map to track attempt counts per IP; old entries are pruned automatically.
 *
 * NOTE: This is suitable for single-instance deployments. For multi-instance
 * production deployments, replace the Map with a Redis-backed store.
 */

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

const store = new Map<string, RateLimitEntry>();

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 10;

/**
 * Prune expired entries to prevent unbounded memory growth.
 */
function pruneExpired(): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now - entry.windowStart > WINDOW_MS) {
      store.delete(key);
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // Unix timestamp when window resets
  retryAfterSeconds: number;
}

/**
 * Check and record an attempt for the given identifier (IP address).
 * Returns whether the request is allowed and how many attempts remain.
 */
export function checkRateLimit(identifier: string): RateLimitResult {
  pruneExpired();

  const now = Date.now();
  const entry = store.get(identifier);

  if (!entry || now - entry.windowStart > WINDOW_MS) {
    // Start fresh window
    store.set(identifier, { count: 1, windowStart: now });
    return {
      allowed: true,
      remaining: MAX_ATTEMPTS - 1,
      resetAt: now + WINDOW_MS,
      retryAfterSeconds: 0,
    };
  }

  // Within existing window
  entry.count += 1;

  const remaining = Math.max(0, MAX_ATTEMPTS - entry.count);
  const resetAt = entry.windowStart + WINDOW_MS;
  const retryAfterSeconds = Math.ceil((resetAt - now) / 1000);

  return {
    allowed: entry.count <= MAX_ATTEMPTS,
    remaining,
    resetAt,
    retryAfterSeconds,
  };
}

/**
 * Reset all attempts for an identifier (e.g. after successful login).
 */
export function resetRateLimit(identifier: string): void {
  store.delete(identifier);
}

/**
 * Get stats for a given identifier (for debugging/monitoring).
 */
export function getRateLimitStatus(identifier: string): RateLimitResult {
  const now = Date.now();
  const entry = store.get(identifier);

  if (!entry || now - entry.windowStart > WINDOW_MS) {
    return {
      allowed: true,
      remaining: MAX_ATTEMPTS,
      resetAt: now + WINDOW_MS,
      retryAfterSeconds: 0,
    };
  }

  const remaining = Math.max(0, MAX_ATTEMPTS - entry.count);
  const resetAt = entry.windowStart + WINDOW_MS;
  const retryAfterSeconds = Math.ceil((resetAt - now) / 1000);

  return {
    allowed: entry.count <= MAX_ATTEMPTS,
    remaining,
    resetAt,
    retryAfterSeconds,
  };
}
