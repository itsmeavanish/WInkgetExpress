/**
 * locationBridge — a tiny pub/sub that streams raw GPS fixes to subscribers
 * WITHOUT going through React state in the home screen.
 *
 * Why: the home screen is a ~4,700-line component. Driving its state from
 * every GPS fix re-rendered the whole tree 1–3×/second during active trips,
 * which froze the UI and ultimately crashed the app on device. The tracker
 * callback now emits here at full cadence; only lightweight, isolated
 * components (ActiveTripMap) subscribe. The home screen itself keeps a
 * heavily rate-limited state copy for the drawer/nearby-trips.
 */

export interface BridgeLocation {
  lat: number;
  lng: number;
  heading?: number | null;
  speed?: number | null;
  timestamp?: number;
}

type Listener = (loc: BridgeLocation) => void;

const listeners = new Set<Listener>();

export function emitBridgeLocation(loc: BridgeLocation): void {
  listeners.forEach((l) => {
    try {
      l(loc);
    } catch {
      // a broken subscriber must never break the tracker
    }
  });
}

export function subscribeBridgeLocation(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
