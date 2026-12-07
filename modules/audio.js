// ============================================================
// modules/audio.js — 原创 Web Audio 圣诞音效与八音盒合成器
// 默认关闭，必须由用户主动开启；零外部商业音频依赖
// 音效设计灵感参考 xjsbx8/mochi-tree (MIT License)
// ============================================================

const PENTATONIC_HZ = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66,
];

// Jingle Bells (public domain traditional melody) mapped to scale notes
const JINGLE_BELLS = [
  { f: 659.25, d: 0.28 }, { f: 659.25, d: 0.28 }, { f: 659.25, d: 0.56 },
  { f: 659.25, d: 0.28 }, { f: 659.25, d: 0.28 }, { f: 659.25, d: 0.56 },
  { f: 659.25, d: 0.28 }, { f: 783.99, d: 0.28 }, { f: 523.25, d: 0.42 }, { f: 587.33, d: 0.14 }, { f: 659.25, d: 0.84 },
  { f: 698.46, d: 0.28 }, { f: 698.46, d: 0.28 }, { f: 698.46, d: 0.42 }, { f: 698.46, d: 0.14 },
  { f: 698.46, d: 0.28 }, { f: 659.25, d: 0.28 }, { f: 659.25, d: 0.28 }, { f: 659.25, d: 0.28 },
  { f: 659.25, d: 0.28 }, { f: 587.33, d: 0.28 }, { f: 587.33, d: 0.28 }, { f: 659.25, d: 0.28 },
  { f: 587.33, d: 0.56 }, { f: 783.99, d: 0.56 },
];

class ChristmasAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.musicPlaying = false;
    this.musicTimer = null;
    this.noteIdx = 0;
    this.masterGain = null;
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    for (const fn of this.listeners) {
      try { fn({ enabled: this.enabled, musicPlaying: this.musicPlaying }); } catch (_) {}
    }
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleAudio() {
    this.ensureCtx();
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopMusic();
    } else {
      this.play("sparkle");
      this.startMusic();
    }
    this._emit();
    return this.enabled;
  }

  toggleMusic() {
    if (!this.enabled) {
      this.enabled = true;
      this.ensureCtx();
    }
    if (this.musicPlaying) this.stopMusic();
    else this.startMusic();
    this._emit();
    return this.musicPlaying;
  }

  startMusic() {
    if (this.musicPlaying) return;
    if (!this.enabled) return;
    this.ensureCtx();
    this.musicPlaying = true;
    this.noteIdx = 0;
    const scheduleNext = () => {
      if (!this.musicPlaying || !this.enabled) return;
      const step = JINGLE_BELLS[this.noteIdx % JINGLE_BELLS.length];
      this.noteIdx++;
      this.playCelestaFreq(step.f, 0.055, step.d * 1.6);
      // Gentle bass harmony on bar starts
      if (this.noteIdx % 4 === 1) {
        this.playCelestaFreq(step.f * 0.5, 0.025, 0.8);
      }
      this.musicTimer = setTimeout(scheduleNext, step.d * 1050);
    };
    scheduleNext();
    this._emit();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this._emit();
  }

  playCelestaFreq(freq, vol = 0.055, dur = 0.65) {
    if (!this.enabled) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    try {
      const osc = ac.createOscillator();
      const overtone = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      overtone.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      overtone.frequency.setValueAtTime(freq * 2, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + dur);
      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      overtone.start(now);
      osc.stop(now + dur + 0.02);
      overtone.stop(now + dur + 0.02);
    } catch (_) {}
  }

  play(kind, pitchNorm = 0.5) {
    if (!this.enabled) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;

    try {
      if (kind === "squish" || kind === "bounce") {
        // Mochi-like elastic pitch bend
        const base = 150 + pitchNorm * 95;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 2.08, now + 0.095);
        osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + 0.24);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (kind === "pickup") {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (kind === "bell" || kind === "celesta") {
        const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, Math.floor(pitchNorm * PENTATONIC_HZ.length)));
        this.playCelestaFreq(PENTATONIC_HZ[idx], 0.065, 0.72);
      } else if (kind === "sparkle") {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
          setTimeout(() => this.playCelestaFreq(freq, 0.048, 0.45), i * 48);
        });
      } else if (kind === "snow") {
        // Soft crystalline chime
        this.playCelestaFreq(1567.98 + Math.random() * 400, 0.025, 0.35);
      } else if (kind === "party") {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          setTimeout(() => this.playCelestaFreq(freq, 0.06, 0.55), i * 65);
        });
      }
    } catch (_) {}
  }
}

export const audioEngine = new ChristmasAudioEngine();
