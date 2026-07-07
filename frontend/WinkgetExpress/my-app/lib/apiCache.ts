/**
 * API Cache Layer — in-memory cache with TTL and request deduplication.
 * Eliminates redundant network calls on screen focus and parallel duplicate requests.
 */

// --- In-memory cache with TTL ---

const cache = new Map<string, { data: any; timestamp: number }>();

/**
 * Retrieve a cached value if it exists and hasn't expired.
 * Returns null if missing or stale.
 */
export function getCached<T>(key: string, ttlMs: number): T | null {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.timestamp < ttlMs) {
    return entry.data as T;
  }
  cache.delete(key);
  return null;
}

/**
 * Store a value in the cache with the current timestamp.
 */
export function setCache(key: string, data: any): void {
  cache.set(key, { data, timestamp: Date.now() });
}

/**
 * Invalidate cache entries.
 * - No argument: clears entire cache.
 * - With pattern: removes all keys containing that substring.
 */
export function invalidateCache(pattern?: string): void {
  if (!pattern) {
    cache.clear();
    return;
  }
  const keysToDelete: string[] = [];
  cache.forEach((_value, key) => {
    if (key.includes(pattern)) keysToDelete.push(key);
  });
  keysToDelete.forEach((key) => cache.delete(key));
}

// --- Request deduplication ---

const inFlight = new Map<string, Promise<any>>();

/**
 * If a request with the same key is already in-flight, return the existing promise
 * instead of firing a duplicate network call. Once the request settles, the entry
 * is removed so future calls go through normally.
 */
export function deduplicatedRequest<T>(key: string, requestFn: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;

  const promise = requestFn().finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}
