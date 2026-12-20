import "server-only";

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
  // less than ttl return data without hit db
  if (entry?.has && Date.now() - entry.at < ttl) return Promise.resolve(entry.value as T);
  // if 50 requests at same time , all clients are waiting the same single Promise rather than 50 responses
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

  // Stale-While-Revalidate that mean use old cached data with single request in background
  if (entry?.has) {
    entry.pending = pending;
    // Served stale meanwhile; a failed refresh is retried by the next request.
    pending.catch(() => {});
    return Promise.resolve(entry.value as T);
  }

  //  empty cache
  store.set(key, { has: false, at: 0, pending });
  return pending;
}

/** Drop everything held, after an admin save. */
export function forgetHot() {
  store.clear();
}
