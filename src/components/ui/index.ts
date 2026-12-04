// ---------------------------------------------------------------------------
// AETHERIA UI PRIMITIVES - barrel export.
// Build HUD surfaces from these instead of raw divs. Rules & recipes:
// docs/UI_GUIDELINES.md
// ---------------------------------------------------------------------------
export type { Tone } from './tone';
export { toneTextClass, toneBadgeClass, toneActiveClass, toneBarClass, toneRangeClass } from './tone';
export { Button, type ButtonProps } from './Button';
export { Badge, type BadgeProps } from './Badge';
export { Panel, PanelHeader, PanelSection, type PanelProps, type PanelHeaderProps, type PanelSectionProps } from './Panel';
export { StatGrid, StatCard, type StatGridProps, type StatCardProps } from './Stat';
export { Meter, type MeterProps } from './Meter';
export { Slider, type SliderProps } from './Slider';
export { Segmented, type SegmentedProps, type SegmentedOption } from './Segmented';
export { TogglePill, type TogglePillProps } from './TogglePill';
export { Sparkline, type SparklineProps } from './Sparkline';
export { Modal, type ModalProps } from './Modal';
export { Dock, type DockProps } from './Dock';
