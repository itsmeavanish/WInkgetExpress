/**
 * Dev-only guard for the "Unable to activate keep awake" unhandled promise
 * rejection (Captain App).
 *
 * Root cause: in development Expo wraps the app root with `withDevTools`
 * (expo/build/launch/withDevTools — "...optionally keep the screen awake if
 * `expo-keep-awake` is installed"). That wrapper calls `expo-keep-awake`'s
 * `activateKeepAwakeAsync()` to keep the screen on while developing. On some
 * emulators/devices the native wake-lock cannot be acquired at that moment, so
 * the promise rejects. Expo's internal call site does not attach `.catch()`, so
 * it surfaces as an uncaught promise rejection. It is Expo-internal (there is no
 * keep-awake call in app code) and `withDevTools` is not applied in production
 * builds, so this never fires outside development.
 *
 * This guard hooks React Native's unhandled-rejection tracker, consumes ONLY
 * the keep-awake rejection, and forwards every other rejection untouched to
 * RN's default reporter (LogBox / console). It installs in __DEV__ only and is
 * fully reversible so it can be cleaned up on unmount without leaking.
 */

// Matches ONLY the specific benign keep-awake rejection — nothing else.
const KEEP_AWAKE_REJECTION = /unable to activate keep[\s-]?awake/i;

type RejectionOptions = {
  allRejections?: boolean;
  onUnhandled?: (id: number, rejection: unknown) => void;
  onHandled?: (id: number) => void;
};

function messageOf(rejection: unknown): string {
  if (rejection == null) return "";
  if (typeof rejection === "string") return rejection;
  const maybe = rejection as { message?: unknown };
  if (typeof maybe.message === "string") return maybe.message;
  try {
    return String(rejection);
  } catch {
    return "";
  }
}

/**
 * Installs the guard. Returns an uninstaller that restores React Native's
 * default rejection tracking — call it from the effect cleanup on unmount.
 */
export function installKeepAwakeRejectionGuard(): () => void {
  // Production never runs Expo's dev keep-awake, so there is nothing to guard.
  if (!__DEV__) return () => {};

  let tracking: { enable: (o: RejectionOptions) => void };
  let defaultOptions: RejectionOptions;
  try {
    // Both ship with React Native; require lazily so a resolution failure can
    // never break app startup.
    tracking = require("promise/setimmediate/rejection-tracking");
    defaultOptions = require("react-native/Libraries/promiseRejectionTrackingOptions").default;
  } catch {
    // If the internals are not resolvable, do nothing rather than risk
    // clobbering rejection reporting.
    return () => {};
  }

  const defaultOnUnhandled = defaultOptions.onUnhandled;

  tracking.enable({
    ...defaultOptions,
    onUnhandled: (id, rejection) => {
      if (KEEP_AWAKE_REJECTION.test(messageOf(rejection))) {
        // Consume ONLY the benign dev keep-awake rejection so it no longer
        // surfaces as an uncaught promise rejection.
        return;
      }
      // Every other rejection keeps RN's exact default reporting (LogBox etc.).
      defaultOnUnhandled?.(id, rejection);
    },
  });

  // enable() replaces the active handler, so re-enabling the untouched defaults
  // fully restores RN's behaviour and leaves none of our state behind.
  return () => {
    try {
      tracking.enable(defaultOptions);
    } catch {
      // no-op
    }
  };
}
