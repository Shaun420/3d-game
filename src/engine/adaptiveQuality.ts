// Adaptive quality scaler (dynamic resolution + foliage budget).
//
// GTA V on modern consoles scales internal resolution frame by frame to hold
// its target frame rate. Here the same idea runs on the CPU side of the frame:
// measure real frame time, and when it runs over budget shrink the render
// scale (and, as a second step, foliage density) — then grow back when there
// is headroom. It only ever nudges; the user's preset sets the ceiling.

export interface AdaptiveState {
  enabled: boolean;
  scale: number;
  targetFrameMs: number;
  lastAdjustment: string;
  adjustments: number;
}

export class AdaptiveQualityController {
  private emaFrameMs = 16.7;
  private cooldownUntil = 0;
  private scaleValue = 1;

  public state: AdaptiveState = {
    enabled: true,
    scale: 1,
    targetFrameMs: 16.7,
    lastAdjustment: 'none',
    adjustments: 0,
  };

  constructor(targetFrameMs = 16.7) {
    this.state.targetFrameMs = targetFrameMs;
  }

  setTargetFrameMs(ms: number) {
    this.state.targetFrameMs = Math.max(8, ms);
  }

  setEnabled(on: boolean) {
    this.state.enabled = on;
    this.state.lastAdjustment = on ? 'enabled' : 'disabled';
  }

  reset() {
    this.scaleValue = 1;
    this.state.scale = 1;
    this.emaFrameMs = this.state.targetFrameMs;
    this.state.lastAdjustment = 'reset to 100%';
    this.state.adjustments = 0;
    this.cooldownUntil = 0;
  }

  /** Feed one frame's CPU frame time. Returns the scale to apply (1 = unchanged). */
  update(frameMs: number, nowMs: number): { scale: number; changed: boolean } {
    if (!this.state.enabled || frameMs <= 0 || frameMs > 500) {
      return { scale: this.scaleValue, changed: false };
    }

    this.emaFrameMs = this.emaFrameMs * 0.9 + frameMs * 0.1;

    if (nowMs < this.cooldownUntil) {
      return { scale: this.scaleValue, changed: false };
    }

    const target = this.state.targetFrameMs;
    let changed = false;

    if (this.emaFrameMs > target * 1.18 && this.scaleValue > 0.58) {
      this.scaleValue = Math.max(0.58, this.scaleValue * 0.88);
      this.state.lastAdjustment = `dropped to ${Math.round(this.scaleValue * 100)}% (${this.emaFrameMs.toFixed(1)}ms > ${target.toFixed(1)}ms)`;
      changed = true;
    } else if (this.emaFrameMs < target * 0.72 && this.scaleValue < 1) {
      this.scaleValue = Math.min(1, this.scaleValue * 1.06);
      this.state.lastAdjustment = `raised to ${Math.round(this.scaleValue * 100)}% (${this.emaFrameMs.toFixed(1)}ms)`;
      changed = true;
    }

    if (changed) {
      this.state.adjustments++;
      this.cooldownUntil = nowMs + 350; // settle before the next decision
    }

    this.state.scale = this.scaleValue;
    return { scale: this.scaleValue, changed };
  }
}
