// audio.js — every sound is synthesised with WebAudio, no audio files.
// One job: kick thumps, whistles, cheers and UI clicks.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._cheerNodes = [];
  }

  // Created lazily on the first user gesture (browsers demand it).
  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopCheer();
    return this.muted;
  }

  _tone(freq, dur, type, gain, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, gain, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // A boot meeting the ball: low thump plus a touch of noise.
  kick(power = 0.5) {
    this._tone(95, 0.09, 'sine', 0.25 + 0.35 * power);
    this._noise(0.06, 0.12 + 0.15 * power, 900);
  }

  // A short referee peep.
  whistlePeep() {
    this._tone(2350, 0.16, 'square', 0.07);
    this._tone(2350, 0.16, 'square', 0.07, 0.2);
  }

  // Full-time: three long peeps.
  whistleFullTime() {
    for (let i = 0; i < 3; i++) {
      this._tone(2350, 0.28, 'square', 0.08, i * 0.38);
    }
  }

  // Goal: a rising fanfare arpeggio over a swelling crowd.
  goal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, 0.22, 'triangle', 0.16, i * 0.09));
    this.cheer(1.6);
  }

  // Crowd swell that fades by itself.
  cheer(seconds = 1.2) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (0.4 + 0.6 * (i / len));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + seconds * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
    this._cheerNodes.push(src);
  }

  stopCheer() {
    for (const n of this._cheerNodes) {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    }
    this._cheerNodes = [];
  }

  click() {
    this._tone(660, 0.05, 'square', 0.05);
  }
}
