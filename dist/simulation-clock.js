// Keep orbital time separate from the animation clock so camera transitions
// and pointer gestures keep their normal speed during time travel.
const lastModelInstant = Date.UTC(2051, 0, 1) - 1;
export class SimulationClock {
  constructor() {
    this.returnToNow();
  }
  now() {
    if (this.live) return Date.now();
    const epoch = this.epoch + (performance.now() - this.anchor) * this.rate;
    if (epoch >= lastModelInstant) {
      this.epoch = lastModelInstant;
      this.rate = 0;
      this.atLimit = true;
      return this.epoch;
    }
    return epoch;
  }
  seek(epoch) {
    if (!Number.isFinite(epoch) || epoch < Date.UTC(1800,0,1) || epoch > lastModelInstant)
      return false;
    this.live = this.atLimit = false;
    this.epoch = epoch;
    this.anchor = performance.now();
    this.rate = 0;
    return true;
  }
  setRate(rate) {
    if (this.rate === rate || this.atLimit) return;
    this.epoch = this.now();
    this.anchor = performance.now();
    this.live = false;
    this.rate = rate;
  }
  returnToNow() {
    this.live = true;
    this.rate = 1;
    this.atLimit = false;
  }
}
