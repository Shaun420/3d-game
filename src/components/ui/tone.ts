// ---------------------------------------------------------------------------
// Semantic accent tones shared by every UI primitive.
// A tone is a ROLE, not a colour: components map tones to token classes here,
// so adding a new accent colour is a one-file change.
// ---------------------------------------------------------------------------

export type Tone = 'accent' | 'lime' | 'amber' | 'plasma' | 'alert' | 'neutral';

/** Text coloured by tone (readout values, meter labels). */
export const toneTextClass: Record<Tone, string> = {
  accent: 'text-accent',
  lime: 'text-lime',
  amber: 'text-amber',
  plasma: 'text-plasma',
  alert: 'text-alert',
  neutral: 'text-mute',
};

/** Soft chip/badge treatment: tinted bg + toned border + toned text. */
export const toneBadgeClass: Record<Tone, string> = {
  accent: 'bg-accent/15 border-accent/40 text-accent',
  lime: 'bg-lime/15 border-lime/40 text-lime',
  amber: 'bg-amber/15 border-amber/40 text-amber',
  plasma: 'bg-plasma/15 border-plasma/40 text-plasma',
  alert: 'bg-alert/15 border-alert/40 text-alert',
  neutral: 'bg-white/5 border-white/15 text-faint',
};

/** Active control treatment (segmented options, toggles, outline buttons). */
export const toneActiveClass: Record<Tone, string> = {
  accent: 'bg-accent/20 border-accent text-accent',
  lime: 'bg-lime/20 border-lime text-lime',
  amber: 'bg-amber/20 border-amber text-amber',
  plasma: 'bg-plasma/20 border-plasma text-plasma',
  alert: 'bg-alert/20 border-alert text-alert',
  neutral: 'bg-white/10 border-white/30 text-white',
};

/** Solid meter/progress fill. */
export const toneBarClass: Record<Tone, string> = {
  accent: 'bg-accent',
  lime: 'bg-lime',
  amber: 'bg-amber',
  plasma: 'bg-plasma',
  alert: 'bg-alert',
  neutral: 'bg-white/40',
};

/** `<input type="range">` accent-colour class. */
export const toneRangeClass: Record<Tone, string> = {
  accent: 'accent-accent',
  lime: 'accent-lime',
  amber: 'accent-amber',
  plasma: 'accent-plasma',
  alert: 'accent-alert',
  neutral: 'accent-white',
};
