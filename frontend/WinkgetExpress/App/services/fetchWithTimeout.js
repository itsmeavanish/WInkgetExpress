/**
 * fetch wrapper with an abort-based timeout.
 *
 * The backend (Render free tier) can cold-start for 30-60s; without a
 * timeout every hung request freezes the UI spinner forever. We abort at
 * 20s and surface a retryable error instead.
 */
export const DEFAULT_TIMEOUT_MS = 20000;

export async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.message === 'Aborted')) {
      const err = new Error('Request timed out. Please check your connection and try again.');
      err.name = 'TimeoutError';
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
