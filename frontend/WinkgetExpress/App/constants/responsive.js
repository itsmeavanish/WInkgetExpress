/**
 * Shared responsive breakpoints & sizing helpers.
 *
 * The app is portrait-locked, so `width` is the only axis that varies across
 * phone / tablet / foldable / web. Every screen that used to stretch its
 * cards edge-to-edge on tablets now constrains its content column through
 * these values (see hooks/useResponsive.js + components/ResponsiveScreen.jsx).
 */

// Window width (dp) at which we switch from the phone layout to the
// tablet layout. 600dp matches the smallest common Android tablets and
// keeps large folded/expanded phones on the phone layout.
export const BREAKPOINT_TABLET = 600;

// Window width (dp) at which we add extra margin around the content column
// (desktop-class widths: tablets in landscape-locked web previews, expo web).
export const BREAKPOINT_DESKTOP = 1024;

// Max width (dp) of a screen's scrolling content column on tablets.
export const CONTENT_MAX_WIDTH_TABLET = 640;

// Max width (dp) of a screen's scrolling content column on desktop-class widths.
export const CONTENT_MAX_WIDTH_DESKTOP = 840;

// Max width (dp) for modal cards / bottom sheets / toasts on wide screens.
export const SURFACE_MAX_WIDTH = 560;

/**
 * Resolve the content-column max width for a given window width.
 * Returns null on phones so callers keep their natural full-width layout.
 */
export function getContentMaxWidth(windowWidth) {
  if (typeof windowWidth !== 'number' || Number.isNaN(windowWidth)) return null;
  if (windowWidth >= BREAKPOINT_DESKTOP) return CONTENT_MAX_WIDTH_DESKTOP;
  if (windowWidth >= BREAKPOINT_TABLET) return CONTENT_MAX_WIDTH_TABLET;
  return null;
}

/**
 * Resolve the max width for centered floating surfaces (dialogs, sheets,
 * toasts) on wide screens. Returns null on phones.
 */
export function getSurfaceMaxWidth(windowWidth) {
  if (typeof windowWidth !== 'number' || Number.isNaN(windowWidth)) return null;
  return windowWidth >= BREAKPOINT_TABLET ? SURFACE_MAX_WIDTH : null;
}

/**
 * Inset (dp) for each side when centering an absolutely-positioned surface
 * of `surfaceMaxWidth` inside a window of `windowWidth`.
 * Returns { left, right } to spread onto the surface's style, or null on
 * phones (surface should keep its natural left:0 / right:0 pinning).
 */
export function getCenteredAbsoluteInsets(windowWidth, surfaceMaxWidth = SURFACE_MAX_WIDTH) {
  if (typeof windowWidth !== 'number' || Number.isNaN(windowWidth)) return null;
  if (windowWidth < BREAKPOINT_TABLET) return null;
  const inset = Math.max(0, (windowWidth - surfaceMaxWidth) / 2);
  return { left: inset, right: inset };
}
