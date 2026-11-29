// audio.js — tiny WebAudio synth for foundry sounds. No audio files.
// One job: clanks, cracks, pours and the cast-complete chime.

export class FoundryAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  /** Metal clank when a part lands hard. */
  clank(strength = 1) {
    this.tone(220 + Math.random() * 80, 0.12, 'square', 0.05 * strength);
    this.noise(0.08, 0.08 * strength, 2400);
  }

  /** Sharp crack when a beam snaps. */
  crack() {
    this.noise(0.22, 0.3, 900);
    this.tone(140, 0.18, 'sawtooth', 0.12, 60);
  }

  /** Sizzle when an ingot drops into lava. */
  sizzle() {
    this.noise(0.5, 0.22, 3000);
  }

  /** Rising pour shimmer when the ingot is released. */
  pour() {
    this.tone(520, 0.4, 'sine', 0.08, 880);
  }

  /** Three-note chime for CAST COMPLETE. */
  chime() {
    this.tone(523, 0.25, 'triangle', 0.16);
    setTimeout(() => this.tone(659, 0.25, 'triangle', 0.16), 130);
    setTimeout(() => this.tone(784, 0.5, 'triangle', 0.18), 260);
  }
}
