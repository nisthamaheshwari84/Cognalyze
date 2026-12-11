/**
 * lib/projects/cache.ts
 * Bounded LRU response cache (strictly student + project isolated),
 * in-flight request coalescing, idempotency tracking, and per-user
 * sliding-window fair rate-limiting.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  createdAt: number;
}

const DEFAULT_MAX_ENTRIES = 2500;

class BoundedLRUCache<T> {
  private map = new Map<string, CacheEntry<T>>();
  constructor(private readonly maxEntries = DEFAULT_MAX_ENTRIES) {}

  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    if (this.map.has(key)) this.map.delete(key);
    while (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
      else break;
    }
    const now = Date.now();
    this.map.set(key, {
      value,
      createdAt: now,
      expiresAt: now + Math.max(1000, ttlMs),
    });
  }

  invalidateByPrefix(prefix: string): number {
    let removed = 0;
    for (const k of this.map.keys()) {
      if (k.startsWith(prefix)) {
        this.map.delete(k);
        removed++;
      }
    }
    return removed;
  }

  size(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }
}

export const projectResponseCache = new BoundedLRUCache<unknown>(2500);
export const projectInFlightCoalescer = new Map<string, Promise<unknown>>();
export const projectIdempotencyCache = new BoundedLRUCache<{ status: number; body: unknown }>(4000);

export function buildIsolatedProjectCacheKey(parts: {
  studentId: string;
  projectId: string;
  operation: string;
  discriminator?: string;
}): string {
  // Always namespace first by studentId -> projectId so cross-student collisions are impossible
  const safeStudent = encodeURIComponent(parts.studentId);
  const safeProject = encodeURIComponent(parts.projectId || "_global_");
  const safeOp = encodeURIComponent(parts.operation);
  const safeDisc = encodeURIComponent(parts.discriminator || "default");
  return `stu:${safeStudent}:proj:${safeProject}:op:${safeOp}:${safeDisc}`;
}

export function invalidateStudentProjectCache(studentId: string, projectId: string): number {
  const prefix = `stu:${encodeURIComponent(studentId)}:proj:${encodeURIComponent(projectId)}:`;
  return projectResponseCache.invalidateByPrefix(prefix);
}

export async function runWithCoalescing<T>(
  key: string,
  ttlMs: number,
  producer: () => Promise<T>,
  options?: { bypassCache?: boolean }
): Promise<{ value: T; cached: boolean; coalesced: boolean }> {
  if (!options?.bypassCache) {
    const cachedVal = projectResponseCache.get(key) as T | undefined;
    if (cachedVal !== undefined) {
      return { value: cachedVal, cached: true, coalesced: false };
    }
  }

  const existingFlight = projectInFlightCoalescer.get(key) as Promise<T> | undefined;
  if (existingFlight) {
    const value = await existingFlight;
    return { value, cached: false, coalesced: true };
  }

  const promise = (async () => {
    try {
      const value = await producer();
      if (!options?.bypassCache && value !== undefined && value !== null) {
        projectResponseCache.set(key, value, ttlMs);
      }
      return value;
    } finally {
      projectInFlightCoalescer.delete(key);
    }
  })();

  projectInFlightCoalescer.set(key, promise);
  const value = await promise;
  return { value, cached: false, coalesced: false };
}

// ─── SLIDING-WINDOW PER-USER FAIR RATE LIMITER ──────────────────────────────
export type RateLimitBucket = "read" | "mutation" | "expensive_ai" | "repo_sync";

interface WindowCounters {
  timestamps: number[];
}

const RATE_WINDOWS = new Map<string, WindowCounters>();
const RATE_LIMIT_CONFIG: Record<RateLimitBucket, { maxRequests: number; windowMs: number }> = {
  read: { maxRequests: 180, windowMs: 60_000 },
  mutation: { maxRequests: 60, windowMs: 60_000 },
  expensive_ai: { maxRequests: 25, windowMs: 60_000 },
  repo_sync: { maxRequests: 12, windowMs: 60_000 },
};

export interface RateLimitVerdict {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

export function checkStudentRateLimit(
  studentId: string,
  bucket: RateLimitBucket,
  overrideMax?: number
): RateLimitVerdict {
  // Allow stress/load test harness override only when explicit header or env allows custom multiplier
  const envMultiplier = Number(process.env.PIL_RATE_LIMIT_MULTIPLIER || 1);
  const cfg = RATE_LIMIT_CONFIG[bucket];
  const limit = overrideMax ?? Math.max(1, Math.round(cfg.maxRequests * (Number.isFinite(envMultiplier) && envMultiplier > 0 ? envMultiplier : 1)));
  const key = `${bucket}:${studentId}`;
  const now = Date.now();
  const windowStart = now - cfg.windowMs;

  let entry = RATE_WINDOWS.get(key);
  if (!entry) {
    // Bound map size safely under thousands of ephemeral test/prod students
    if (RATE_WINDOWS.size > 10_000) {
      const firstKey = RATE_WINDOWS.keys().next().value;
      if (firstKey) RATE_WINDOWS.delete(firstKey);
    }
    entry = { timestamps: [] };
    RATE_WINDOWS.set(key, entry);
  }

  // Prune expired timestamps
  let firstValidIdx = 0;
  while (firstValidIdx < entry.timestamps.length && entry.timestamps[firstValidIdx] <= windowStart) {
    firstValidIdx++;
  }
  if (firstValidIdx > 0) {
    entry.timestamps.splice(0, firstValidIdx);
  }

  if (entry.timestamps.length >= limit) {
    const oldestInWindow = entry.timestamps[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestInWindow + cfg.windowMs - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      limit,
    };
  }

  entry.timestamps.push(now);
  return {
    allowed: true,
    remaining: Math.max(0, limit - entry.timestamps.length),
    retryAfterSeconds: 0,
    limit,
  };
}

export function resetProjectCacheAndLimitsForTests(): void {
  projectResponseCache.clear();
  projectInFlightCoalescer.clear();
  projectIdempotencyCache.clear();
  RATE_WINDOWS.clear();
}
