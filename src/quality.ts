/** Sharpness steps, from full resolution down to half. */
export const STEPS = [1, 0.75, 0.5];
const SAMPLE = 45; // frames looked at before each decision
const SLOW_MS = 22; // slower than about 45 frames a second

/**
 * Lowers the drawing resolution when a device can't keep up.
 * If lowering it doesn't help (for example, a phone capped at 30fps to save
 * battery), it goes back to the sharper setting and stops trying.
 */
export class Quality {
  private step = 0;
  private times: number[] = [];
  private before = 0; // typical frame time at the previous, sharper step
  private settled = false;

  get scale() { return STEPS[this.step]; }

  /** Call once per drawn frame. Returns true when the scale has changed. */
  record(frameMs: number): boolean {
    if (this.settled || frameMs > 250) return false; // a long gap is a hidden tab, not a slow device
    this.times.push(frameMs);
    if (this.times.length < SAMPLE) return false;
    // The middle value, not the average, so a few hiccups don't blur the whole game.
    const typical = this.times.sort((a, b) => a - b)[SAMPLE >> 1];
    this.times.length = 0;

    if (this.before && typical > this.before * 0.9) {
      this.step--;
      this.settled = true;
      return true;
    }
    this.before = 0;
    if (typical <= SLOW_MS || this.step === STEPS.length - 1) return false;
    this.before = typical;
    this.step++;
    return true;
  }
}
