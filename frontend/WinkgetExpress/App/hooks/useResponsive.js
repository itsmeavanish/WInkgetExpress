import { useWindowDimensions } from 'react-native';
import {
  BREAKPOINT_TABLET,
  BREAKPOINT_DESKTOP,
  getContentMaxWidth,
  getSurfaceMaxWidth,
  getCenteredAbsoluteInsets,
} from '../constants/responsive';

/**
 * Reactive responsive-layout hook. Re-renders the caller on window resize
 * (rotation, foldable state change, browser resize) unlike one-shot
 * Dimensions.get() reads at module scope.
 *
 * Returns:
 *   windowWidth / windowHeight — current window size in dp
 *   isTablet / isDesktop       — breakpoint flags
 *   contentMaxWidth            — max dp width for a screen content column
 *                                (null on phones → full width)
 *   surfaceMaxWidth            — max dp width for centered surfaces/dialogs
 *                                (null on phones)
 *   centeredSurfaceInsets      — { left, right } insets for absolutely
 *                                positioned full-bleed surfaces (null on
 *                                phones)
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return {
    windowWidth: width,
    windowHeight: height,
    isTablet: width >= BREAKPOINT_TABLET,
    isDesktop: width >= BREAKPOINT_DESKTOP,
    contentMaxWidth: getContentMaxWidth(width),
    surfaceMaxWidth: getSurfaceMaxWidth(width),
    centeredSurfaceInsets: getCenteredAbsoluteInsets(width),
  };
}
