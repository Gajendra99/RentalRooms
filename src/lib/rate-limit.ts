import { NextRequest } from "next/server";

/**
 * Sliding-window in-memory rate limiter for auth, inquiries, and reports.
 * Protects against brute-force logins and spam bots with zero extra services.
 *
 * Production multi-server tip: swap the Map store for Upstash Redis
 * (@upstash/ratelimit) with the exact same `checkRateLimit` signature.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

// Light periodic cleanup so memory stays tiny
let lastCleanup = Date.now();
function cleanupOldBuckets(now: number, maxAgeMs = 20 * 60 * 1000) {
  if (now - lastCleanup < 5 * 60 * 1000) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets.entries()) {
    const fresh = bucket.timestamps.filter((ts) => now - ts < maxAgeMs);
    if (fresh.length === 0) buckets.delete(key);
    else bucket.timestamps = fresh;
  }
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): RateLimitResult {
  const now = Date.now();
  cleanupOldBuckets(now);

  const windowStart = now - options.windowMs;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((ts) => ts > windowStart);

  if (recent.length >= options.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    buckets.set(key, { timestamps: recent });
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - recent.length),
    retryAfterSec: 0,
  };
}

/**
 * Simple honeypot bot check: humans never fill hidden `website` fields.
 */
export function isBotHoneypotTriggered(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const val = (body as Record<string, unknown>).website;
  return typeof val === "string" && val.trim().length > 0;
}
