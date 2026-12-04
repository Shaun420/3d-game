import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneTextClass } from './tone';

export interface StatGridProps {
  /** 2 = always 2 cols; 4 = 2 cols on mobile, 4 from sm up. */
  cols?: 2 | 3 | 4;
  className?: string;
  children: React.ReactNode;
}

export const StatGrid: React.FC<StatGridProps> = ({ cols = 2, className, children }) => (
  <div
    className={cn(
      'grid gap-1.5',
      cols === 2 && 'grid-cols-2',
      cols === 3 && 'grid-cols-3',
      cols === 4 && 'grid-cols-2 sm:grid-cols-4',
      className
    )}
  >
    {children}
  </div>
);

export interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  tone?: Tone;
  icon?: React.ReactNode;
  title?: string;
  className?: string;
}

/** Labelled numeric tile — the standard "metric cell" of the HUD. */
export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  tone = 'neutral',
  icon,
  title,
  className,
}) => (
  <div
    title={title}
    className={cn(
      'min-w-0 rounded border border-white/5 bg-white/[0.03] px-2 py-1.5',
      className
    )}
  >
    <div className="flex items-center gap-1 text-hud-3xs uppercase leading-tight text-mute">
      {icon}
      <span className="truncate">{label}</span>
    </div>
    <div
      className={cn(
        'truncate font-mono text-hud-xs font-semibold leading-tight tabular-nums',
        toneTextClass[tone]
      )}
    >
      {value}
    </div>
  </div>
);
