// Synthesised sound: engine hum, drift hiss, forge chimes, countdown, fanfare.
// No audio files, no network — everything is WebAudio oscillators and noise.
export class SoundSmith {
  constructor() { this.ctx = null; this.muted = false; this.engine = null; this.driftGain = null; }
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine(); this.startDriftHiss();
  }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
  startEngine() {
    const c = this.ctx;
    this.engine = c.createOscillator(); this.engine.type = 'sawtooth';
    this.engineFilter = c.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
    this.engineGain = c.createGain(); this.engineGain.gain.value = 0;
    this.engine.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engine.start();
  }
  startDriftHiss() {
    const c = this.ctx;
    const len = c.sampleRate;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = c.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 2400;
    this.driftGain = c.createGain(); this.driftGain.gain.value = 0;
    src.connect(filt).connect(this.driftGain).connect(this.master);
    src.start();
  }
  setEngine(speedFrac, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(55 + speedFrac * 165, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedFrac * 1400, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedFrac * 0.05 : 0, t, 0.1);
    this.driftGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.05);
  }
  tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t0 = c.currentTime + when;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master); osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  forgeChime() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.18, i * 0.055)); this.tone(220, 0.1, 'square', 0.06); }
  pickup() { this.tone(990, 0.1, 'triangle', 0.14); this.tone(1480, 0.14, 'triangle', 0.12, 0.06); }
  boost() { this.tone(300, 0.45, 'sawtooth', 0.1, 0, 980); }
  driftRelease(tier) { this.tone(420 + tier * 160, 0.3, 'square', 0.08, 0, 900 + tier * 300); }
  bump() { this.tone(140, 0.12, 'square', 0.14, 0, 70); }
  spinOut() { this.tone(800, 0.5, 'sawtooth', 0.1, 0, 160); }
  bubblePop() { this.tone(1200, 0.12, 'sine', 0.2, 0, 300); }
  hop() { this.tone(400, 0.22, 'sine', 0.14, 0, 900); }
  countBeep(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.18, 'square', 0.14); }
  lapBell() { this.tone(1568, 0.35, 'triangle', 0.16); this.tone(2093, 0.4, 'triangle', 0.12, 0.09); }
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.18, i * 0.14)); }
  click() { this.tone(740, 0.06, 'triangle', 0.1); }
  eliminate() { this.tone(392, 0.3, 'square', 0.12); this.tone(262, 0.45, 'square', 0.12, 0.16); }
}
