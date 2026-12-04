import React from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface DockProps {
  onClose: () => void;
  title: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  /** Width of the floating panel from sm up. */
  widthClass?: string;
  ariaLabel?: string;
  /** Right-aligned header slot (badges etc.). */
  headerRight?: React.ReactNode;
}

/**
 * Anchored inspector panel.
 * - >= sm: floats inside the HUD's right column (static in flow).
 * - < sm: becomes a full-width bottom sheet (fixed) so wide panels never
 *   overflow a phone screen.
 */
export const Dock: React.FC<DockProps> = ({
  onClose,
  title,
  icon,
  children,
  widthClass = 'sm:w-[23.5rem]',
  ariaLabel,
  headerRight,
}) => (
  <div
    role="dialog"
    aria-label={ariaLabel}
    className={cn(
      'pointer-events-auto fixed inset-x-0 bottom-0 z-30 flex max-h-[76dvh] min-h-0 flex-col',
      'overflow-hidden rounded-t-2xl border border-white/12 bg-void/92 backdrop-blur-xl',
      'shadow-[0_-20px_60px_rgba(0,0,0,0.75)]',
      'sm:static sm:inset-auto sm:max-h-full sm:rounded-xl',
      'sm:shadow-[0_20px_60px_rgba(0,0,0,0.75)]',
      widthClass
    )}
  >
    {/* drag-handle affordance on mobile */}
    <div className="mx-auto mt-1.5 h-1 w-10 shrink-0 rounded-full bg-white/20 sm:hidden" aria-hidden />
    <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-steel/70 px-3 py-2">
      <div className="flex min-w-0 items-center gap-1.5">
        {icon}
        <span className="truncate text-hud-xs font-bold uppercase tracking-wider">{title}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {headerRight}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          title="Close (Esc / V)"
          className="pointer-coarse:p-2 rounded-md p-1 text-mute transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
    <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-3.5">{children}</div>
  </div>
);
