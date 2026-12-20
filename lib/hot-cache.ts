import "server-only";

/**
 * A few seconds of memory in front of the reads every page view makes — the
 * menu, the shop's details, a page's sections, today's discounts.
 *
 * `unstable_cache` already keeps those, but it has no single-flight: when an
 * entry goes stale, every request that arrives in the meantime goes to the
 * database for it. Under a burst of traffic that is dozens of identical
 * queries at once, the connection pool (10) runs dry, and pages start failing
 * on a pool timeout — the load test showed exactly that from ~40 requests a
 * second. Here:
 *
 *   • one load per key at a time; everyone else waits on that same promise;
 *   • a fresh value (younger than `ttl`) is served from memory, no I/O at all;
 *   • a stale one is served at once while a single refresh runs behind it, and
 *     if that refresh fails the old value keeps the site up until one succeeds.
 *
 * Admin saves call `forgetHot()` (through `publish` / the order-settings
 * actions), so an edit shows on the next page view, not `ttl` later. The store
 * is per process, which is what this app runs: one PM2 fork.
 */

interface Entry {
  value?: unknown;
  has: boolean;
  at: number;
  pending?: Promise<unknown>;
}

const g = globalThis as unknown as { __sfHot?: Map<string, Entry> };
const store = (g.__sfHot ??= new Map());

export function hot<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  if (process.env.NODE_ENV === "development") return load();

  const entry = store.get(key);
  if (entry?.has && Date.now() - entry.at < ttl) return Promise.resolve(entry.value as T);
  if (entry?.pending) {
    return entry.has ? Promise.resolve(entry.value as T) : (entry.pending as Promise<T>);
  }

  const pending = load().then(
    (value) => {
      store.set(key, { value, has: true, at: Date.now() });
      return value;
    },
    (error: unknown) => {
      const current = store.get(key);
      if (current) current.pending = undefined;
      throw error;
    },
  );

  if (entry?.has) {
    entry.pending = pending;
    // Served stale meanwhile; a failed refresh is retried by the next request.
    pending.catch(() => {});
    return Promise.resolve(entry.value as T);
  }
  store.set(key, { has: false, at: 0, pending });
  return pending;
}

/** Drop everything held, after an admin save. */
export function forgetHot() {
  store.clear();
}
