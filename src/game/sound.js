function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Level BGM: Mysterious & Calm (D Dorian / Aeolian modal fantasy, 88 BPM, 64 eighth-note steps = 8 bars)
const LEVEL_STEP_DUR = 60 / 88 / 2;
const LEVEL_TOTAL_STEPS = 64;
const LEVEL_PAD_BASS = [50, 48, 43, 46, 50, 41, 43, 45]; // Dm9, Am7/C, G/B, BbMaj7, Dm9, FMaj7, Gm7, Asus4
const LEVEL_HARP = [
  // Bar 0: Dm9
  62, 69, 72, 76, 65, 69, 74, 69,
  // Bar 1: Am7/C
  64, 69, 72, 79, 76, 72, 69, 0,
  // Bar 2: G/B (Dorian bright mystery)
  62, 67, 71, 74, 76, 71, 67, 62,
  // Bar 3: BbMaj7 (mysterious modal shift)
  62, 65, 69, 74, 72, 69, 65, 0,
  // Bar 4: Dm9
  62, 69, 65, 72, 74, 76, 72, 69,
  // Bar 5: FMaj7
  65, 69, 72, 76, 79, 76, 72, 0,
  // Bar 6: Gm7
  67, 70, 74, 77, 74, 70, 67, 65,
  // Bar 7: Asus4 -> Am
  64, 69, 74, 76, 72, 69, 64, 0,
];
const LEVEL_FLUTE_MAP = new Map([
  [8, [81, 3]],  // A5
  [12, [79, 4]], // G5
  [20, [78, 4]], // F#5 (Dorian mystery shimmer)
  [26, [77, 3]], // F5
  [29, [76, 3]], // E5
  [40, [81, 3]], // A5
  [43, [84, 3]], // C6
  [48, [82, 4]], // Bb5
  [52, [81, 4]], // A5
  [56, [79, 3]], // G5
  [59, [76, 4]], // E5
]);

// Boss Arena BGM: Excited Heroic Battle (E Harmonic Minor, 138 BPM, 128 sixteenth-note steps = 8 bars)
const BOSS_STEP_DUR = 60 / 138 / 4;
const BOSS_TOTAL_STEPS = 128;
const BOSS_BASS_MASK = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1];
const BOSS_LEAD_MAP = new Map([
  // Bars 0-1: Em -> D
  [0, [76, 6]],  // E5
  [6, [78, 2]],  // F#5
  [8, [79, 4]],  // G5
  [12, [83, 4]], // B5
  [16, [81, 4]], // A5
  [20, [79, 4]], // G5
  [24, [78, 4]], // F#5
  [28, [74, 4]], // D5
  // Bars 2-3: C -> Am -> B7
  [32, [76, 4]], // E5
  [36, [79, 4]], // G5
  [40, [84, 6]], // C6
  [46, [83, 2]], // B5
  [48, [81, 4]], // A5
  [52, [79, 4]], // G5
  [56, [78, 8]], // F#5 (dramatic B7 hold)
  // Bars 4-5: Em -> G -> D/F#
  [64, [79, 4]], // G5
  [68, [81, 4]], // A5
  [72, [83, 6]], // B5
  [78, [86, 2]], // D6
  [80, [86, 4]], // D6
  [84, [83, 4]], // B5
  [88, [81, 4]], // A5
  [92, [79, 2]], // G5
  [94, [78, 2]], // F#5
  // Bars 6-7: C -> Am -> B7sus4 -> B7 ascending heroic climax
  [96, [76, 4]],  // E5
  [100, [79, 4]], // G5
  [104, [81, 4]], // A5
  [108, [83, 4]], // B5
  [112, [84, 4]], // C6
  [116, [81, 4]], // A5
  [120, [83, 4]], // B5
  [124, [87, 4]], // D#6 (harmonic minor pull into Em!)
]);

function getBossChordAt(step) {
  const bar = Math.floor(step / 16);
  const inBar = step % 16;
  switch (bar) {
    case 0:
      return { root: 40, arp: [52, 55, 59, 64] }; // Em
    case 1:
      return inBar < 12
        ? { root: 40, arp: [52, 55, 59, 64] } // Em
        : { root: 38, arp: [50, 54, 57, 62] }; // D
    case 2:
      return { root: 36, arp: [48, 52, 55, 60] }; // C
    case 3:
      return inBar < 8
        ? { root: 33, arp: [45, 48, 52, 57] } // Am
        : { root: 35, arp: [47, 51, 54, 59] }; // B7
    case 4:
      return { root: 40, arp: [52, 55, 59, 64] }; // Em
    case 5:
      return inBar < 8
        ? { root: 43, arp: [55, 59, 62, 67] } // G
        : { root: 42, arp: [54, 57, 62, 66] }; // D/F#
    case 6:
      return inBar < 8
        ? { root: 36, arp: [48, 52, 55, 60] } // C
        : { root: 33, arp: [45, 48, 52, 57] }; // Am
    default:
      return inBar < 8
        ? { root: 35, arp: [47, 52, 54, 59] } // B7sus4
        : { root: 35, arp: [47, 51, 54, 63] }; // B7
  }
}

class SoundFX {
  constructor() {
    this.ctx = null;
    this.bgmGain = null;
    this.bgmFilter = null;
    this.noiseBuf = null;
    this.bgmTrack = null;
    this.bgmMuted = false;
    this.bgmPaused = false;
    this.bgmDucked = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmNextTime = 0;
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

  ensureBgmBus() {
    this.ensure();
    if (!this.ctx) return false;
    if (!this.bgmFilter) {
      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.setValueAtTime(3000, this.ctx.currentTime);
      this.bgmFilter.Q.setValueAtTime(0.7, this.ctx.currentTime);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.ctx.destination);
    }
    if (!this.noiseBuf) {
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * 0.25));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }
    return true;
  }

  getTargetBgmVolume() {
    if (this.bgmMuted || this.bgmPaused || !this.bgmTrack) return 0.0001;
    if (this.bgmTrack === 'level') return 0.20;
    if (this.bgmTrack === 'boss') return this.bgmDucked ? 0.10 : 0.22;
    return 0.0001;
  }

  syncBgmGain(rampSec = 0.25) {
    if (!this.ctx || !this.bgmGain || !this.bgmFilter) return;
    const now = this.ctx.currentTime;
    const targetVol = this.getTargetBgmVolume();
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(Math.max(0.0001, this.bgmGain.gain.value), now);
    this.bgmGain.gain.linearRampToValueAtTime(targetVol, now + rampSec);

    const targetFreq =
      this.bgmTrack === 'boss'
        ? this.bgmDucked
          ? 1600
          : 5400
        : 2800;
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setValueAtTime(this.bgmFilter.frequency.value, now);
    this.bgmFilter.frequency.linearRampToValueAtTime(targetFreq, now + rampSec);
  }

  playBgm(track) {
    if (track !== 'level' && track !== 'boss') return;
    if (!this.ensureBgmBus()) return;
    if (this.bgmTrack === track && this.bgmTimer !== null) {
      this.bgmPaused = false;
      this.bgmDucked = false;
      this.syncBgmGain(0.25);
      return;
    }
    this.bgmTrack = track;
    this.bgmPaused = false;
    this.bgmDucked = false;
    this.bgmStep = 0;
    this.bgmNextTime = this.ctx.currentTime + 0.05;
    this.syncBgmGain(0.35);
    if (!this.bgmTimer) {
      this.bgmTimer = setInterval(() => this.tickBgm(), 60);
    }
    this.tickBgm();
  }

  stopBgm(fadeSec = 0.28) {
    this.bgmTrack = null;
    this.bgmPaused = false;
    this.bgmDucked = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.syncBgmGain(fadeSec);
  }

  setBgmPaused(paused) {
    this.bgmPaused = !!paused;
    if (!this.bgmPaused && this.ctx) {
      this.ensure();
      this.bgmNextTime = Math.max(this.bgmNextTime, this.ctx.currentTime + 0.04);
    }
    this.syncBgmGain(0.15);
  }

  setBgmDucked(ducked) {
    this.bgmDucked = !!ducked;
    this.syncBgmGain(0.3);
  }

  toggleBgmMute() {
    this.bgmMuted = !this.bgmMuted;
    if (!this.bgmMuted) {
      this.ensure();
      if (this.ctx) {
        this.bgmNextTime = this.ctx.currentTime + 0.05;
      }
    }
    this.syncBgmGain(0.15);
    return this.bgmMuted;
  }

  isBgmMuted() {
    return this.bgmMuted;
  }

  tickBgm() {
    if (!this.ctx || !this.bgmTrack || this.bgmPaused || this.bgmMuted) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    if (this.bgmNextTime < now - 0.1) {
      this.bgmNextTime = now + 0.03;
    }
    const stepDur = this.bgmTrack === 'boss' ? BOSS_STEP_DUR : LEVEL_STEP_DUR;
    const totalSteps = this.bgmTrack === 'boss' ? BOSS_TOTAL_STEPS : LEVEL_TOTAL_STEPS;
    while (this.bgmNextTime < now + 0.18) {
      this.scheduleBgmStep(this.bgmTrack, this.bgmStep, this.bgmNextTime);
      this.bgmNextTime += stepDur;
      this.bgmStep = (this.bgmStep + 1) % totalSteps;
    }
  }

  scheduleNote(freq, time, dur, opts = {}) {
    const {
      type = 'sine',
      gainVal = 0.12,
      attack = 0.015,
      release = null,
      filterFreq = null,
      vibratoHz = 0,
      vibratoDepth = 0,
    } = opts;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    let lfo = null;
    if (vibratoHz > 0 && vibratoDepth > 0) {
      lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(vibratoHz, time);
      lfoGain.gain.setValueAtTime(vibratoDepth, time);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(time);
      lfo.stop(time + dur + 0.04);
    }

    const atk = Math.min(attack, dur * 0.45);
    const rel = release !== null ? Math.min(release, dur - atk) : Math.max(0.03, dur - atk);
    const sustainEnd = Math.max(time + atk, time + dur - rel);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainVal, time + atk);
    if (sustainEnd > time + atk) {
      gain.gain.setValueAtTime(gainVal, sustainEnd);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    if (filterFreq) {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(filterFreq, time);
      osc.connect(filt);
      filt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.bgmFilter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  scheduleKick(time, gainVal = 0.26) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.09);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainVal, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    osc.connect(gain);
    gain.connect(this.bgmFilter);
    osc.start(time);
    osc.stop(time + 0.13);
  }

  scheduleNoisePerc(time, dur, filterType, filterFreq, gainVal) {
    if (!this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(filterFreq, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainVal, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.bgmFilter);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  scheduleBgmStep(track, step, time) {
    if (track === 'level') {
      // 1. Warm sustained mystical pad on bar boundaries
      if (step % 8 === 0) {
        const bar = Math.floor(step / 8);
        const bassMidi = LEVEL_PAD_BASS[bar];
        const padDur = LEVEL_STEP_DUR * 7.8;
        this.scheduleNote(midiToFreq(bassMidi), time, padDur, {
          type: 'sine',
          gainVal: 0.22,
          attack: 0.32,
          release: 0.48,
        });
        this.scheduleNote(midiToFreq(bassMidi + 12), time, padDur, {
          type: 'triangle',
          gainVal: 0.07,
          attack: 0.38,
          release: 0.55,
          filterFreq: 1400,
        });
      }

      // 2. Crystal harp / celesta arpeggio
      const harpMidi = LEVEL_HARP[step];
      if (harpMidi > 0) {
        this.scheduleNote(midiToFreq(harpMidi), time, 0.62, {
          type: 'triangle',
          gainVal: 0.14,
          attack: 0.016,
          release: 0.56,
        });
        this.scheduleNote(midiToFreq(harpMidi + 12), time, 0.28, {
          type: 'sine',
          gainVal: 0.035,
          attack: 0.012,
          release: 0.24,
        });
      }

      // 3. Sparse airy flute / glass bell melody
      const flute = LEVEL_FLUTE_MAP.get(step);
      if (flute) {
        const [midi, lenSteps] = flute;
        const dur = lenSteps * LEVEL_STEP_DUR * 0.96;
        this.scheduleNote(midiToFreq(midi), time, dur, {
          type: 'sine',
          gainVal: 0.11,
          attack: 0.08,
          release: 0.28,
          vibratoHz: 4.8,
          vibratoDepth: 2.5,
        });
      }
      return;
    }

    // track === 'boss'
    const bar = Math.floor(step / 16);
    const inBar = step % 16;
    const chord = getBossChordAt(step);

    // 1. Driving gallop bass
    if (BOSS_BASS_MASK[inBar]) {
      const octavePop = inBar === 6 || inBar === 14 ? 12 : 0;
      this.scheduleNote(midiToFreq(chord.root + octavePop), time, BOSS_STEP_DUR * 0.85, {
        type: 'sawtooth',
        gainVal: 0.20,
        attack: 0.01,
        release: BOSS_STEP_DUR * 0.55,
        filterFreq: 540,
      });
    }

    // 2. Fast 16th-note triangle arpeggio motor
    const arpMidi = chord.arp[step % 4];
    this.scheduleNote(midiToFreq(arpMidi), time, BOSS_STEP_DUR * 0.78, {
      type: 'triangle',
      gainVal: 0.11,
      attack: 0.01,
      release: BOSS_STEP_DUR * 0.52,
    });

    // 3. Heroic synth boss lead
    const lead = BOSS_LEAD_MAP.get(step);
    if (lead) {
      const [midi, lenSteps] = lead;
      const dur = lenSteps * BOSS_STEP_DUR * 0.94;
      this.scheduleNote(midiToFreq(midi), time, dur, {
        type: 'square',
        gainVal: 0.11,
        attack: 0.012,
        release: Math.min(0.12, dur * 0.35),
        filterFreq: 2300,
        vibratoHz: lenSteps >= 6 ? 5.6 : 0,
        vibratoDepth: lenSteps >= 6 ? 3.2 : 0,
      });
    }

    // 4. Synthesized arcade percussion
    if (inBar === 0 || inBar === 4 || inBar === 8 || inBar === 12 || (bar % 2 === 1 && inBar === 14)) {
      this.scheduleKick(time, 0.26);
    }
    if (inBar === 4 || inBar === 12) {
      this.scheduleNoisePerc(time, 0.075, 'bandpass', 1800, 0.13);
    }
    if (inBar === 2 || inBar === 6 || inBar === 10 || inBar === 14 || (bar % 2 === 1 && inBar === 15)) {
      this.scheduleNoisePerc(time, 0.028, 'highpass', 6800, 0.065);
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
    this.tone(235, 0.16, 'sawtooth', 0.16, 135);
    this.tone(176, 0.18, 'square', 0.11, 98);
    setTimeout(() => {
      this.tone(185, 0.28, 'sawtooth', 0.16, 88);
      this.tone(132, 0.3, 'square', 0.11, 68);
    }, 115);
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

  defeat() {
    this.tone(135, 0.32, 'sawtooth', 0.15, 42);
    this.tone(90, 0.38, 'triangle', 0.14, 36);
    const notes = [587.33, 523.25, 440.0, 349.23, 293.66];
    const delays = [0, 110, 220, 340, 480];
    notes.forEach((n, i) => {
      setTimeout(() => {
        this.tone(n, i === notes.length - 1 ? 0.55 : 0.24, i % 2 === 0 ? 'triangle' : 'sine', 0.12, n * 0.92);
      }, delays[i]);
    });
    setTimeout(() => {
      this.tone(146.83, 0.65, 'sine', 0.11, 130.81);
      this.tone(220.0, 0.58, 'triangle', 0.08, 196.0);
    }, 480);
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

  bossPortal() {
    const notes = [330, 440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.24, 'triangle', 0.12, n * 1.06), i * 85);
    });
  }

  bossHit() {
    this.tone(480, 0.09, 'triangle', 0.11, 210);
    this.tone(140, 0.08, 'sine', 0.1, 95);
  }

  aoeWarn() {
    this.tone(560, 0.14, 'sine', 0.1, 720);
    setTimeout(() => this.tone(680, 0.16, 'triangle', 0.09, 860), 140);
  }

  aoeBoom() {
    this.tone(145, 0.34, 'sawtooth', 0.14, 42);
    this.tone(95, 0.38, 'triangle', 0.13, 38);
  }

  bossStagger() {
    const notes = [640, 480, 320, 180];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.2, 'sawtooth', 0.09, n * 0.8), i * 95);
    });
  }

  bossSeal() {
    const notes = [440, 554.37, 659.25, 880, 1174.66];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.34, 'triangle', 0.13), i * 110);
    });
    setTimeout(() => {
      this.tone(880, 0.55, 'sine', 0.11);
      this.tone(1318.5, 0.55, 'sine', 0.09);
    }, 520);
  }
}

export const sfx = new SoundFX();
