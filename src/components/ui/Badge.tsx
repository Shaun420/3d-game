import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneBadgeClass } from './tone';

export interface BadgeProps {
  tone?: Tone;
  className?: string;
  title?: string;
  children: React.ReactNode;
}

/** Compact mono chip for statuses, counts and modes. */
export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', className, title, children }) => (
  <span
    title={title}
    className={cn(
      'inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5',
      'font-mono text-hud-2xs font-semibold uppercase leading-none',
      toneBadgeClass[tone],
      className
    )}
  >
    {children}
  </span>
);
