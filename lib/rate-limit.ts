// ════════════════════════════════════════════════════════════════════════════
//  RATE LIMITING — the throttle in front of every write on the site.
// ════════════════════════════════════════════════════════════════════════════

export interface Policy {
  /** Requests allowed per window. */
  limit: number;
  windowMs: number;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/**
 * Every limit on the site, in one table. Per visitor address unless the key
 * says otherwise (`|user`, `|email`, `|phone`).
 */
export const POLICIES = {
  // ── Whole-site flood guards (proxy.ts) ──────────────────────────────────
  /** Page views. A person clicking around never gets near this. */
  page: { limit: 240, windowMs: MINUTE },
  /** Any server action — every form and button that changes something. */
  action: { limit: 90, windowMs: MINUTE },
  /** Public JSON endpoints: order tracking polls, page data. */
  api: { limit: 180, windowMs: MINUTE },
  /** The card company's webhook: generous, it retries on its own. */
  webhook: { limit: 600, windowMs: MINUTE },

  // ── Public forms ────────────────────────────────────────────────────────
  contact: { limit: 5, windowMs: 15 * MINUTE },
  contactDaily: { limit: 20, windowMs: 24 * HOUR },
  subscribe: { limit: 6, windowMs: 15 * MINUTE },
  /** The same email address, from anywhere: stops welcome-mail bombing. */
  subscribeEmail: { limit: 3, windowMs: HOUR },
  unsubscribe: { limit: 20, windowMs: 15 * MINUTE },
  /** Steps of the way to an order (app/api/funnel): four per session. */
  funnel: { limit: 24, windowMs: HOUR },

  // ── Console, per signed-in person ───────────────────────────────────────
  /** Creating, saving and deleting anything in the dashboard. */
  adminWrite: { limit: 60, windowMs: MINUTE },
  /** Photo uploads. */
  upload: { limit: 40, windowMs: MINUTE },
  /** Email to every subscriber. */
  broadcast: { limit: 5, windowMs: HOUR },
} satisfies Record<string, Policy>;

export type PolicyName = keyof typeof POLICIES;

interface Counter {
  windowStart: number;
  current: number; // number of reqs in current widnow
  previous: number; // number of reqs in previous widnow
}

/** Shared by every bundle in the process (proxy and app routes). */
const store = ((globalThis as { rateLimitStore?: Map<string, Counter> })
  .rateLimitStore ??= new Map());

/** Hard cap on tracked keys, so a flood of fake addresses cannot eat memory. */
const MAX_KEYS = 200_000;
let lastSweep = Date.now();

// تُشغّل التنظيف فقط إذا مرّت دقيقة على آخر تنظيف، أو إذا امتلأت الخريطة ووصلت إلى 200,000 مفتاح.
function sweep(now: number) {
  if (now - lastSweep < MINUTE && store.size < MAX_KEYS) return;
  lastSweep = now;
  for (const [key, counter] of store) {
    if (now - counter.windowStart > 2 * windowOf(key)) {
      store.delete(key);
    }
  }
  // Still too many: drop 10% from the oldest. Map keeps insertion order.
  if (store.size >= MAX_KEYS) {
    let extra = store.size - MAX_KEYS * 0.9;
    for (const key of store.keys()) {
      if (extra-- <= 0) break;
      store.delete(key);
    }
  }
}

// extract the policy type
function windowOf(key: string): number {
  const name = key.slice(0, key.indexOf("|")) as PolicyName;
  return POLICIES[name]?.windowMs ?? HOUR;
}

// result type that return allowed true/false, max limit, remaining , waiting seconds to retry
export interface Verdict {
  ok: boolean;
  limit: number;
  remaining: number;
  /** Seconds until a try would be allowed again; 0 when allowed. */
  retryAfter: number;
}

/**
 * Counts one request for `key` under `policy` and says whether it may go on.
 * Refused requests are not counted, so hammering does not extend the wait.
 */
export function hit(name: PolicyName, key: string, cost = 1): Verdict {
  const { limit, windowMs } = POLICIES[name];
  const now = Date.now();
  sweep(now);

  const id = `${name}|${key}`;
  let counter = store.get(id);
  const windowStart = now - (now % windowMs);

  // if the key is new not in counter create a new zero counter and store it
  if (!counter) {
    counter = { windowStart, current: 0, previous: 0 };
    store.set(id, counter);
  } else if (counter.windowStart !== windowStart) {
    const elapsed = (windowStart - counter.windowStart) / windowMs;
    counter.previous = elapsed === 1 ? counter.current : 0;
    counter.current = 0;
    counter.windowStart = windowStart;
  }

  const overlap = 1 - (now - windowStart) / windowMs;
  const used = counter.previous * overlap + counter.current;

  // if the new request will make the limit reach to more than max then it will throttled
  if (used + cost > limit) {
    // When enough of the last window will have slid out to fit this request.
    const needed = used + cost - limit;
    const wait =
      counter.previous > 0
        ? Math.min(windowMs - (now - windowStart), (needed / counter.previous) * windowMs)
        : windowMs - (now - windowStart);
    return {
      ok: false,
      limit,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil(wait / SECOND)),
    };
  }

  counter.current += cost;
  return {
    ok: true,
    limit,
    remaining: Math.max(0, Math.floor(limit - used - cost)),
    retryAfter: 0,
  };
}

/** Checks several limits and policies at once; every one must allow it. the first policy reject will return rejected */
export function hitAll(checks: [PolicyName, string][]): Verdict {
  let last: Verdict | null = null;
  for (const [name, key] of checks) {
    const verdict = hit(name, key);
    if (!verdict.ok) return verdict;
    last = verdict;
  }
  return last ?? { ok: true, limit: 0, remaining: 0, retryAfter: 0 };
}

/** create a Rate limiter headers */
export function limitHeaders(verdict: Verdict): Record<string, string> {
  return {
    "RateLimit-Limit": String(verdict.limit),
    "RateLimit-Remaining": String(verdict.remaining),
    ...(verdict.ok ? {} : { "Retry-After": String(verdict.retryAfter) }),
  };
}

/**
 * take client ip from x-real-ip(that taken from nginx), if no value it will take it from x-forwarded-for that Nginx added
 */
export function clientIp(get: (name: string) => string | null): string {
  const real = get("x-real-ip")?.trim();
  if (real) return real.slice(0, 45);
  const chain = get("x-forwarded-for")?.split(",");
  const last = chain?.[chain.length - 1]?.trim();
  return (last || "unknown").slice(0, 45);
}
