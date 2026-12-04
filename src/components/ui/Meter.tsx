import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneBarClass, toneTextClass } from './tone';

export interface MeterProps {
  label: string;
  /** 0..1 - clamped internally. */
  value: number;
  /** Formatted readout shown at the right of the label (e.g. "12.4 ms"). */
  text?: string;
  tone?: Tone;
  className?: string;
}

/** Labelled horizontal progress bar for utilisation-style metrics. */
export const Meter: React.FC<MeterProps> = ({ label, value, text, tone = 'accent', className }) => {
  const pct = Math.max(2, Math.min(100, value * 100));
  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex justify-between font-mono text-hud-2xs">
        <span className="uppercase tracking-wider text-mute">{label}</span>
        <span className={toneTextClass[tone]}>{text}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={cn('h-full rounded-full transition-all duration-200', toneBarClass[tone])}
          style={{ width: pct + '%' }}
        />
      </div>
    </div>
  );
};
