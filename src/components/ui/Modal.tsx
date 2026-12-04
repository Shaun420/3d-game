import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  /** Sticky bottom action row. */
  footer?: React.ReactNode;
  /** Tailwind max-width applied from sm up. */
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
}

/**
 * Full-screen dialog. Centre-modal on >= sm; full-width bottom sheet on
 * phones. Closes on Escape and backdrop click. Renders nothing when closed.
 */
export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  maxWidthClass = 'sm:max-w-[39rem]',
  headerRight,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-md sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className={cn(
          'flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/15',
          'bg-void/95 text-ink shadow-[0_25px_80px_rgba(0,0,0,0.85)] outline-none',
          'sm:max-h-[86dvh] sm:rounded-2xl',
          maxWidthClass
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-accent/15 via-transparent to-lime/10 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon}
            <div className="min-w-0">
              <h2 className="truncate text-hud-sm font-bold uppercase tracking-wider">{title}</h2>
              {subtitle && (
                <p className="truncate font-mono text-hud-2xs text-mute">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="pointer-coarse:p-2.5 rounded-lg p-1.5 text-mute transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="custom-scrollbar flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
        {footer && <div className="border-t border-white/10 px-4 py-3 sm:px-5">{footer}</div>}
      </div>
    </div>
  );
};
