import { useMediaQuery } from './useMediaQuery';

export interface HudMode {
  /** Below md (768px): collapsed telemetry, icon-only toolbar, bottom-sheet docks. */
  isCompact: boolean;
  /** Coarse pointer (touch): components enlarge hit targets to 44px. */
  isTouch: boolean;
  /** md and up: toolbar buttons may show text labels. */
  showLabels: boolean;
  /** Short landscape phones — keep floating chrome out of the vertical middle. */
  isShortLandscape: boolean;
}

/**
 * Single source of truth for responsive HUD behaviour. Components read this
 * instead of sprinkling raw breakpoints, so the rules live in one place.
 */
export function useHudMode(): HudMode {
  const isCompact = useMediaQuery('(max-width: 767px)');
  const isTouch = useMediaQuery('(pointer: coarse)');
  const isShortLandscape = useMediaQuery(
    '(max-height: 500px) and (orientation: landscape)'
  );
  return { isCompact, isTouch, showLabels: !isCompact, isShortLandscape };
}
