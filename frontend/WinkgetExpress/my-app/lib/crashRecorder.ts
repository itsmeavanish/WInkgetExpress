/**
 * crashRecorder — persists fatal JS errors so the NEXT launch can surface
 * them. Release builds close the app on unhandled errors with no red box;
 * without this we are guessing at root causes from user descriptions.
 *
 * Best-effort by nature (the process may die before the async write
 * flushes), but RN reports most fatals to the handler before teardown, so
 * the record usually lands.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'captain.lastFatal';

export interface CrashRecord {
  message: string;
  stack: string;
  isFatal: boolean;
  at: string;
}

export function installCrashRecorder(): void {
  try {
    const g = global as any;
    if (!g.ErrorUtils || typeof g.ErrorUtils.setGlobalHandler !== 'function') return;
    const previous =
      typeof g.ErrorUtils.getGlobalHandler === 'function'
        ? g.ErrorUtils.getGlobalHandler()
        : null;

    g.ErrorUtils.setGlobalHandler((error: any, isFatal?: boolean) => {
      try {
        const record: CrashRecord = {
          message: String((error && error.message) || error).slice(0, 1000),
          stack: String((error && error.stack) || '').slice(0, 6000),
          isFatal: !!isFatal,
          at: new Date().toISOString(),
        };
        AsyncStorage.setItem(KEY, JSON.stringify(record)).catch(() => {});
      } catch {
        // never let the recorder itself throw
      }
      if (previous) {
        try {
          previous(error, isFatal);
        } catch {
          // default handler may throw while dying — ignore
        }
      }
    });
  } catch {
    // ErrorUtils unavailable — no-op
  }
}

/** Returns and clears the last recorded crash, if any. */
export async function consumeLastCrash(): Promise<CrashRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(KEY);
    return JSON.parse(raw) as CrashRecord;
  } catch {
    return null;
  }
}
