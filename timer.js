/**
 * Rest timer based on an absolute end timestamp, so it stays accurate when the
 * tab is throttled or the phone is briefly locked (setInterval alone drifts).
 */
export class RestTimer {
  /**
   * @param {{ duration?: number, onChange?: (t: RestTimer) => void, onDone?: (t: RestTimer) => void }} opts
   */
  constructor({ duration = 90, onChange = () => {}, onDone = () => {} } = {}) {
    this.duration = duration;       // seconds chosen by the user
    this.state = 'idle';            // idle | running | paused | done
    this._remainingMs = duration * 1000;
    this._endAt = 0;
    this._interval = null;
    this._onChange = onChange;
    this._onDone = onDone;
    document.addEventListener('visibilitychange', () => this._tick());
  }

  /** Whole seconds left (rounded up so the display never shows 00:00 early). */
  get remaining() {
    return Math.ceil(this._remainingMs / 1000);
  }

  /** 0 → 1 elapsed fraction, for progress rings. */
  get progress() {
    return this.duration ? 1 - this._remainingMs / (this.duration * 1000) : 0;
  }

  setDuration(seconds) {
    this._stop();
    this.duration = seconds;
    this._remainingMs = seconds * 1000;
    this.state = 'idle';
    this._onChange(this);
  }

  start() {
    if (this.state === 'running') return;
    if (this.state === 'done') this._remainingMs = this.duration * 1000;
    this._endAt = Date.now() + this._remainingMs;
    this.state = 'running';
    this._interval = setInterval(() => this._tick(), 200);
    this._onChange(this);
  }

  pause() {
    if (this.state !== 'running') return;
    this._tick();
    if (this.state !== 'running') return;
    this._stop();
    this.state = 'paused';
    this._onChange(this);
  }

  toggle() {
    if (this.state === 'running') this.pause();
    else this.start();
  }

  reset() {
    this.setDuration(this.duration);
  }

  _tick() {
    if (this.state !== 'running') return;
    this._remainingMs = Math.max(0, this._endAt - Date.now());
    if (this._remainingMs === 0) {
      this._stop();
      this.state = 'done';
      this._onChange(this);
      this._onDone(this);
      return;
    }
    this._onChange(this);
  }

  _stop() {
    clearInterval(this._interval);
    this._interval = null;
  }
}

/** Short double beep + vibration. Safe to call when audio is unavailable. */
let audioCtx = null;
export function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = audioCtx || new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* audio is a nicety, never fatal */ }
}

export function signalRestComplete() {
  if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
  if (!audioCtx) return;
  [0, 0.28].forEach((delay) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + delay + 0.2);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + delay);
    osc.stop(audioCtx.currentTime + delay + 0.22);
  });
}
