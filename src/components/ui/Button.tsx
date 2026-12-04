import React from 'react';
import { cn } from '../../utils/cn';
import { Tone, toneActiveClass } from './tone';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = cyan-to-lime gradient CTA; ghost = subtle; outline = toggleable;
   *  danger = destructive / abort. */
  variant?: 'primary' | 'ghost' | 'outline' | 'danger';
  /** Accent tone used when variant='outline' is active. */
  tone?: Tone;
  /** Active state for outline (toggle) buttons - sets aria-pressed. */
  active?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

const sizeClass: Record<NonNullable<ButtonProps['size']>, string> = {
  xs: 'h-7 px-2 gap-1 rounded-md text-hud-2xs',
  sm: 'h-8 px-2.5 gap-1.5 rounded-md text-hud-xs',
  md: 'h-9 px-3 gap-1.5 rounded-lg text-hud-sm',
};

const variantClass: Record<Exclude<ButtonProps['variant'], undefined>, string> = {
  primary:
    'bg-gradient-to-r from-accent to-lime text-void border-transparent font-bold shadow-[0_0_15px_rgba(0,240,255,0.35)] hover:opacity-90',
  ghost: 'bg-white/[0.05] hover:bg-white/[0.12] border-white/10 text-ink',
  danger: 'bg-alert/20 hover:bg-alert/35 border-alert/50 text-alert',
  outline: '', // composed below with tone + active
};

const BASE =
  'inline-flex select-none items-center justify-center border font-mono font-semibold ' +
  'transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ' +
  'pointer-coarse:h-11 pointer-coarse:min-w-11';

export const Button: React.FC<ButtonProps> = ({
  variant = 'outline',
  tone = 'accent',
  active = false,
  size = 'sm',
  className,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    aria-pressed={variant === 'outline' ? active : undefined}
    className={cn(
      BASE,
      sizeClass[size],
      variant === 'outline'
        ? active
          ? toneActiveClass[tone]
          : 'bg-white/[0.04] border-white/10 text-dim hover:text-white hover:border-white/25'
        : variantClass[variant],
      className
    )}
    {...rest}
  />
);
