import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneRangeClass, toneTextClass } from './tone';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Formats the readout shown next to the label (e.g. percent). */
  format?: (value: number) => string;
  tone?: Tone;
  className?: string;
  ariaLabel?: string;
}

/** Labelled range input - label + live value above a full-width track. */
export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  tone = 'accent',
  className,
  ariaLabel,
}) => (
  <div className={cn('space-y-1', className)}>
    <div className="flex justify-between font-mono text-hud-xs">
      <span className="uppercase tracking-wider text-mute">{label}</span>
      <span className={cn('font-semibold', toneTextClass[tone])}>
        {format ? format(value) : value}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={ariaLabel ?? label}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className={cn(
        'h-1.5 w-full cursor-pointer rounded-lg bg-white/10 pointer-coarse:h-2.5',
        toneRangeClass[tone]
      )}
    />
  </div>
);
