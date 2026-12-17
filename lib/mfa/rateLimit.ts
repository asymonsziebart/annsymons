/**
 * Best-effort in-memory throttling for MFA verification.
 * On serverless this is per-instance; DB lock columns are the durable backstop.
 */

type Bucket = {
  failures: number;
  windowStartMs: number;
  lockedUntilMs: number;
};

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const LOCK_MS = 5 * 60 * 1000;

function keyFor(userId: number, ip: string | null): string {
  return `${userId}:${ip || "unknown"}`;
}

export function getMfaLockRemainingMs(
  userId: number,
  ip: string | null
): number {
  const bucket = buckets.get(keyFor(userId, ip));
  if (!bucket) return 0;
  return Math.max(0, bucket.lockedUntilMs - Date.now());
}

export function assertMfaNotRateLimited(
  userId: number,
  ip: string | null
): { ok: true } | { ok: false; retryAfterSec: number } {
  const remaining = getMfaLockRemainingMs(userId, ip);
  if (remaining > 0) {
    return { ok: false, retryAfterSec: Math.ceil(remaining / 1000) };
  }
  return { ok: true };
}

export function recordMfaFailure(userId: number, ip: string | null): void {
  const key = keyFor(userId, ip);
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || now - bucket.windowStartMs > WINDOW_MS) {
    bucket = { failures: 0, windowStartMs: now, lockedUntilMs: 0 };
  }
  bucket.failures += 1;
  if (bucket.failures >= MAX_FAILURES) {
    bucket.lockedUntilMs = now + LOCK_MS;
    bucket.failures = 0;
    bucket.windowStartMs = now;
  }
  buckets.set(key, bucket);
}

export function clearMfaFailures(userId: number, ip: string | null): void {
  buckets.delete(keyFor(userId, ip));
}

/** Test helper */
export function _resetMfaRateLimitForTests(): void {
  buckets.clear();
}
