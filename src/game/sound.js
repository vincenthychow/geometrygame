class SoundFX {
  constructor() {
    this.ctx = null;
  }

  ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, duration, type = 'sine', gainVal = 0.12, endFreq = null) {
    this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shoot() {
    this.tone(620, 0.11, 'triangle', 0.11, 240);
  }

  jump() {
    this.tone(260, 0.13, 'sine', 0.11, 520);
  }

  enemyPop() {
    this.tone(360, 0.14, 'square', 0.08, 130);
  }

  correct(step = 0) {
    const base = 440 * Math.pow(1.045, Math.min(step, 14));
    this.tone(base, 0.12, 'triangle', 0.13);
    setTimeout(() => this.tone(base * 1.25, 0.16, 'triangle', 0.11), 65);
  }

  wrong() {
    this.tone(190, 0.22, 'sawtooth', 0.1, 110);
  }

  hint() {
    this.tone(520, 0.12, 'sine', 0.1);
    setTimeout(() => this.tone(320, 0.22, 'sawtooth', 0.08, 160), 90);
  }

  hit() {
    this.tone(150, 0.18, 'sawtooth', 0.14, 70);
  }

  fall() {
    this.tone(380, 0.42, 'sine', 0.13, 85);
  }

  heal() {
    this.tone(523.25, 0.11, 'sine', 0.12);
    setTimeout(() => this.tone(659.25, 0.14, 'sine', 0.12), 70);
    setTimeout(() => this.tone(783.99, 0.18, 'triangle', 0.12), 140);
  }

  clear() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.28, 'triangle', 0.14), i * 95);
    });
    setTimeout(() => {
      this.tone(1046.5, 0.45, 'sine', 0.1);
      this.tone(1567.98, 0.45, 'sine', 0.08);
    }, 440);
  }

  shockwave() {
    this.tone(180, 0.28, 'triangle', 0.11, 75);
  }

  blink() {
    this.tone(740, 0.08, 'sine', 0.08, 1120);
  }

  lob() {
    this.tone(240, 0.14, 'sine', 0.08, 420);
  }
}

export const sfx = new SoundFX();
