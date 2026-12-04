import React from 'react';

export interface HudOverlayProps {
  /** Top-left: telemetry panel. */
  topLeft?: React.ReactNode;
  /** Top-centre: biome bar / benchmark banner / toast. */
  topCenter?: React.ReactNode;
  /** Top-right: action toolbar + docks (drawers, system panel). */
  topRight?: React.ReactNode;
  /** Bottom-left: minimap. */
  bottomLeft?: React.ReactNode;
  /** Bottom-centre: controls pill. */
  bottomCenter?: React.ReactNode;
  /** Bottom-right: spacer/extra chrome (balances the minimap). */
  bottomRight?: React.ReactNode;
}

/**
 * Full-viewport HUD chrome laid out as six slots.
 *
 * - Safe-area aware: uses the hud-safe utility (gutter + notch insets).
 * - The root is pointer-events-none, so the 3D canvas stays interactive
 *   everywhere except on actual controls.
 * - Slots are plain flex children; panels decide their own widths so the
 *   layout reflows naturally from phones to ultrawide.
 */
export function HudOverlay({
  topLeft,
  topCenter,
  topRight,
  bottomLeft,
  bottomCenter,
  bottomRight,
}: HudOverlayProps) {
  return (
    <div className="hud-safe pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      <div className="flex min-h-0 flex-1 items-stretch justify-between gap-2 sm:gap-3">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">{topLeft}</div>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 px-1">
          {topCenter}
        </div>
        <div className="flex min-h-0 min-w-0 shrink-0 flex-col items-end gap-2">{topRight}</div>
      </div>
      <div className="flex shrink-0 items-end justify-between gap-2 sm:gap-3">
        <div className="min-w-0">{bottomLeft}</div>
        <div className="flex min-w-0 flex-1 justify-center">{bottomCenter}</div>
        <div className="shrink-0">{bottomRight}</div>
      </div>
    </div>
  );
}
