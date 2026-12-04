import { Navigation } from 'lucide-react';

export interface ControlsPillProps {
  cameraMode: string;
}

/** Bottom-centre keyboard reference. Hidden below md and on touch-first
 *  phones where the keys do not apply. */
export function ControlsPill({ cameraMode }: ControlsPillProps) {
  return (
    <div className="pointer-events-auto hidden items-center gap-3 rounded-full border border-white/10 bg-void/78 px-4 py-2 font-mono text-hud-2xs text-mute shadow-xl backdrop-blur-md md:flex">
      <span className="flex items-center gap-1 font-semibold text-accent">
        <Navigation className="size-3" />
        <span>CONTROLS</span>
      </span>
      <span>
        <strong className="text-white">WASD</strong> Move
      </span>
      <span>•</span>
      <span>
        <strong className="text-white">SHIFT</strong> Sprint
      </span>
      <span>•</span>
      <span>
        <strong className="text-white">SPACE</strong> Jump
      </span>
      <span>•</span>
      <span>
        <strong className="text-white">DRAG</strong> Look
      </span>
      <span>•</span>
      <span>
        <strong className="text-white">[C]</strong> Cam ({cameraMode})
      </span>
      <span>•</span>
      <span>
        <strong className="text-white">[1-5]</strong> G-Buffer
      </span>
    </div>
  );
}
