import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneActiveClass } from './tone';

export interface SegmentedOption {
  value: string;
  label: string;
  title?: string;
}

export interface SegmentedProps {
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  tone?: Tone;
  /** Columns; defaults to one per option. */
  cols?: number;
  size?: 'xs' | 'sm';
  className?: string;
  ariaLabel?: string;
}

/**
 * Exclusive option switcher (presets, render passes, resolutions).
 * Renders as an equal-width grid - the standard replacement for
 * ad-hoc rows of toggle buttons.
 */
export const Segmented: React.FC<SegmentedProps> = ({
  options,
  value,
  onChange,
  tone = 'accent',
  cols,
  size = 'xs',
  className,
  ariaLabel,
}) => (
  <div
    role="group"
    aria-label={ariaLabel}
    className={cn('grid gap-1', className)}
    style={{ gridTemplateColumns: 'repeat(' + (cols ?? options.length) + ', minmax(0, 1fr))' }}
  >
    {options.map((o) => {
      const active = o.value === value;
      return (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          title={o.title ?? o.label}
          aria-pressed={active}
          className={cn(
            'flex min-w-0 cursor-pointer items-center justify-center truncate rounded border',
            'font-mono font-semibold transition-all duration-150 pointer-coarse:h-10',
            size === 'xs' ? 'h-7 px-1 text-hud-2xs' : 'h-8 px-2 text-hud-xs',
            active
              ? toneActiveClass[tone]
              : 'bg-white/[0.03] border-white/10 text-mute hover:text-white hover:border-white/25'
          )}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);
