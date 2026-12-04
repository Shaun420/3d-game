import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneActiveClass } from './tone';

export interface TogglePillProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  tone?: Tone;
  onText?: string;
  offText?: string;
  className?: string;
}

/** Full-width labelled switch rendered as a pill (ON/OFF state inline). */
export const TogglePill: React.FC<TogglePillProps> = ({
  label,
  checked,
  onChange,
  tone = 'accent',
  onText = 'ON',
  offText = 'OFF',
  className,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className={cn(
      'flex h-8 w-full cursor-pointer items-center justify-between rounded border px-2.5',
      'font-mono text-hud-2xs font-semibold uppercase tracking-wider transition-all duration-150',
      'pointer-coarse:h-10',
      checked
        ? toneActiveClass[tone]
        : 'bg-white/[0.03] border-white/10 text-mute hover:text-white',
      className
    )}
  >
    <span className="truncate">{label}</span>
    <span>{checked ? onText : offText}</span>
  </button>
);
