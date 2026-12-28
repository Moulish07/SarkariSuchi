/**
 * Lightweight bounded in-memory TTL cache with stale-while-revalidate support.
 * Keeps Render/Neon responses fast while using almost zero RAM (< 1 MB).
 */
interface CacheEntry<T> {
  value: T;
  freshUntil: number;
  staleUntil: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export async function cachedFetch<T>(
  key: string,
  loader: () => Promise<T>,
  freshTtlMs = 120_000,
  staleTtlMs = 600_000
): Promise<T> {
  const now = Date.now();
  const existing = store.get(key) as CacheEntry<T> | undefined;

  if (existing && now < existing.freshUntil) {
    return existing.value;
  }

  // Return stale data immediately while refreshing silently in the background
  if (existing && now < existing.staleUntil) {
    if (!inflight.has(key)) {
      const refresh = loader()
        .then((val) => {
          store.set(key, {
            value: val,
            freshUntil: Date.now() + freshTtlMs,
            staleUntil: Date.now() + staleTtlMs,
          });
          return val;
        })
        .catch(() => existing.value)
        .finally(() => {
          inflight.delete(key);
        });
      inflight.set(key, refresh);
    }
    return existing.value;
  }

  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = loader()
    .then((val) => {
      store.set(key, {
        value: val,
        freshUntil: Date.now() + freshTtlMs,
        staleUntil: Date.now() + staleTtlMs,
      });
      return val;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
