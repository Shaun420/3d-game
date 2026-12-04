import React from 'react';
import { cn } from '../../utils/cn';

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 'accent' adds a cyan border glow (used by the live benchmark banner). */
  tone?: 'default' | 'accent';
}

/**
 * Glass instrument panel - the standard floating HUD surface.
 * Always pointer-events-auto so it is clickable inside the
 * pointer-events-none HUD overlay.
 */
export const Panel: React.FC<PanelProps> = ({ tone = 'default', className, children, ...rest }) => (
  <div
    className={cn(
      'pointer-events-auto select-none rounded-xl border bg-void/78 backdrop-blur-md',
      'shadow-2xl shadow-black/40',
      tone === 'accent'
        ? 'border-accent/50 shadow-[0_0_40px_rgba(0,240,255,0.18)]'
        : 'border-white/10',
      className
    )}
    {...rest}
  >
    {children}
  </div>
);

export interface PanelHeaderProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  /** Right-aligned slot: badges, close buttons, expand toggles. */
  right?: React.ReactNode;
  className?: string;
}

/** Title strip for Panel and Dock headers. */
export const PanelHeader: React.FC<PanelHeaderProps> = ({ icon, title, right, className }) => (
  <div
    className={cn(
      'flex items-center justify-between gap-2 border-b border-white/10 bg-steel/70 px-3 py-2',
      className
    )}
  >
    <div className="flex min-w-0 items-center gap-1.5">
      {icon}
      <span className="truncate text-hud-xs font-bold uppercase tracking-[0.08em]">{title}</span>
    </div>
    {right}
  </div>
);

export interface PanelSectionProps {
  title: React.ReactNode;
  icon?: React.ReactNode;
  /** Right-aligned slot: live values next to the section title. */
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Numbered section inside a panel body: uppercase title row + content. */
export const PanelSection: React.FC<PanelSectionProps> = ({
  title,
  icon,
  right,
  className,
  children,
}) => (
  <section className={cn('space-y-2', className)}>
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-hud-xs font-bold uppercase tracking-wider text-mute">
        {icon}
        {title}
      </span>
      {right}
    </div>
    {children}
  </section>
);
