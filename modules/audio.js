// ============================================================
// modules/audio.js — 电影级 Web Audio 星穹八音盒 + 多曲目圣诞音乐引擎
// - 内置混响空间 (Convolver Reverb) + 钢片琴泛音 + 暖弦乐 Pad + 深潜 Sub-Bass
// - 4 首圣诞曲目自由切换：
//     1) 冬夜星穹 · Celestial Music Box (参考 NOEL 2026)
//     2) 铃儿响叮当 · Jingle Bells
//     3) 平安夜 · Silent Night
//     4) 祝你圣诞快乐 · We Wish You a Merry Christmas
// - 默认关闭，必须由用户主动开启；零外部音频文件依赖
// ============================================================

const PENTATONIC_HZ = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66,
];

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export const MUSIC_TRACKS = [
  {
    id: "celestial",
    name: "冬夜星穹 · Celestial Music Box",
    shortName: "冬夜星穹",
    stepDur: 0.28,
    chordEvery: 8,
    melody: [
      74, 72, 74, 69,  74, 72, 74, 69,  77, 76, 77, 74,  79, 77, 76, 74,
      81, 79, 77, 76,  74, 72, 74, 69,  76, 77, 79, 81,  86, 81, 79, 76,
      74, 77, 81, 86,  84, 81, 77, 74,  72, 76, 79, 84,  81, 79, 76, 72,
      70, 74, 77, 82,  81, 77, 74, 70,  69, 73, 76, 81,  85, 81, 76, 73,
    ],
    chords: [
      [50, 57, 62, 65], [50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62],
      [50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 52, 57, 61],
    ],
  },
  {
    id: "jingle",
    name: "铃儿响叮当 · Jingle Bells",
    shortName: "铃儿响叮当",
    stepDur: 0.25,
    chordEvery: 8,
    // 0 表示延音/休止
    melody: [
      76, 76, 76, 0,  76, 76, 76, 0,  76, 79, 72, 74,  76, 0, 0, 0,
      77, 77, 77, 77, 77, 76, 76, 76, 76, 74, 74, 76,  74, 0, 79, 0,
      76, 76, 76, 0,  76, 76, 76, 0,  76, 79, 72, 74,  76, 0, 0, 0,
      77, 77, 77, 77, 77, 76, 76, 76, 79, 79, 77, 74,  72, 0, 0, 0,
    ],
    chords: [
      [48, 55, 60, 64], [48, 55, 60, 64], [53, 60, 65, 69], [55, 62, 67, 71],
      [48, 55, 60, 64], [48, 55, 60, 64], [53, 60, 65, 69], [55, 62, 67, 71],
    ],
  },
  {
    id: "silent",
    name: "平安夜 · Silent Night",
    shortName: "平安夜",
    stepDur: 0.34,
    chordEvery: 6,
    melody: [
      79, 0, 81, 79, 76, 0,  79, 0, 81, 79, 76, 0,
      86, 0, 86, 83, 0, 0,   84, 0, 84, 79, 0, 0,
      81, 0, 81, 84, 83, 81, 79, 0, 81, 79, 76, 0,
      86, 0, 86, 89, 86, 83, 84, 0, 88, 0, 0, 0,
      84, 79, 76, 79, 77, 74, 72, 0, 0, 0, 0, 0,
    ],
    chords: [
      [48, 55, 60, 64], [48, 55, 60, 64], [55, 62, 67, 71], [48, 55, 60, 64],
      [53, 60, 65, 69], [48, 55, 60, 64], [55, 62, 67, 71], [48, 55, 60, 64],
      [55, 62, 67, 71], [48, 55, 60, 64],
    ],
  },
  {
    id: "wish",
    name: "祝你圣诞快乐 · We Wish You a Merry Christmas",
    shortName: "祝你圣诞快乐",
    stepDur: 0.27,
    chordEvery: 6,
    melody: [
      72, 77, 77, 79, 77, 76,  74, 74, 74, 79, 79, 81,
      79, 77, 76, 72, 72, 81,  81, 82, 81, 79, 77, 74,
      72, 72, 74, 79, 76, 77,  0, 0, 72, 77, 77, 77,
      76, 0, 76, 77, 76, 74,   72, 0, 79, 81, 79, 77,
      84, 72, 72, 72, 74, 79,  76, 77, 0, 0, 0, 0,
    ],
    chords: [
      [53, 60, 65, 69], [58, 65, 70, 74], [55, 62, 67, 70], [48, 55, 60, 64],
      [53, 60, 65, 69], [53, 60, 65, 69], [48, 55, 60, 64], [50, 57, 62, 65],
      [58, 65, 70, 74], [53, 60, 65, 69],
    ],
  },
];

class ChristmasAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bus = null;
    this.reverb = null;
    this.enabled = false;
    this.musicPlaying = false;
    this.trackIndex = 0;
    this.step = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
    this.listeners = new Set();
  }

  get currentTrack() {
    return MUSIC_TRACKS[this.trackIndex % MUSIC_TRACKS.length];
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const info = {
      enabled: this.enabled,
      musicPlaying: this.musicPlaying,
      trackIndex: this.trackIndex,
      track: this.currentTrack,
    };
    for (const fn of this.listeners) {
      try { fn(info); } catch (_) {}
    }
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.62;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;

      // 电影感大厅混响脉冲响应（3.0s 丝滑自然尾音）
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 2.8);
      const ir = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.7) * (1 - Math.exp(-i / (sr * 0.015))) * 0.42;
        }
      }
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = ir;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.54;
      const dry = this.ctx.createGain();
      dry.gain.value = 0.74;

      this.bus = this.ctx.createGain();
      this.bus.connect(dry);
      this.bus.connect(this.reverb);
      this.reverb.connect(wet);
      dry.connect(comp);
      wet.connect(comp);
      comp.connect(this.masterGain);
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

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % MUSIC_TRACKS.length;
    this.step = 0;
    if (!this.enabled) {
      this.enabled = true;
      this.ensureCtx();
    }
    if (!this.musicPlaying) {
      this.startMusic();
    } else if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }
    this._emit();
    return this.currentTrack;
  }

  selectTrack(idOrIndex) {
    let idx = typeof idOrIndex === "number"
      ? idOrIndex
      : MUSIC_TRACKS.findIndex((t) => t.id === idOrIndex);
    if (idx < 0) idx = 0;
    this.trackIndex = idx % MUSIC_TRACKS.length;
    this.step = 0;
    if (!this.enabled) {
      this.enabled = true;
      this.ensureCtx();
    }
    if (!this.musicPlaying) {
      this.startMusic();
    } else if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }
    this._emit();
    return this.currentTrack;
  }

  startMusic() {
    if (this.musicPlaying || !this.enabled) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    this.musicPlaying = true;
    this.step = 0;
    this.nextNoteTime = ac.currentTime + 0.06;
    if (!this.timerId) {
      this.timerId = setInterval(() => this._schedule(), 50);
    }
    this._emit();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this._emit();
  }

  _playCelestaAt(freq, time, vel = 0.16, dur = 1.45) {
    if (!this.ctx || !this.enabled) return;
    try {
      const osc = this.ctx.createOscillator();
      const bell = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const bg = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);
      bell.type = "triangle";
      bell.frequency.setValueAtTime(freq * 3.0, time);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      bg.gain.setValueAtTime(0.0001, time);
      bg.gain.linearRampToValueAtTime(vel * 0.25, time + 0.006);
      bg.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.25);

      osc.connect(g);
      bell.connect(bg);
      bg.connect(g);
      g.connect(this.bus);
      osc.start(time);
      bell.start(time);
      osc.stop(time + dur + 0.05);
      bell.stop(time + dur * 0.35 + 0.05);
    } catch (_) {}
  }

  _playPadAt(chord, time, dur = 2.4) {
    if (!this.ctx || !this.enabled) return;
    try {
      const flt = this.ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(520, time);
      flt.frequency.linearRampToValueAtTime(1180, time + dur * 0.5);
      flt.frequency.linearRampToValueAtTime(480, time + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.048, time + 0.58);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.35);
      flt.connect(g);
      g.connect(this.bus);
      for (const m of chord) {
        const o = this.ctx.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(midiToFreq(m), time);
        o.detune.setValueAtTime((Math.random() - 0.5) * 10, time);
        o.connect(flt);
        o.start(time);
        o.stop(time + dur + 0.45);
      }
    } catch (_) {}
  }

  _playSubBassAt(midi, time) {
    if (!this.ctx || !this.enabled) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(midiToFreq(midi - 12), time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.13, time + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 1.35);
      o.connect(g);
      g.connect(this.bus);
      o.start(time);
      o.stop(time + 1.45);
    } catch (_) {}
  }

  _schedule() {
    if (!this.enabled || !this.musicPlaying || !this.ctx) return;
    const track = this.currentTrack;
    const stepDur = track.stepDur;
    while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
      const idx = this.step % track.melody.length;
      const note = track.melody[idx];
      if (note > 0) {
        const vel = 0.14 * (idx % 4 === 0 ? 1.22 : 0.86);
        this._playCelestaAt(midiToFreq(note), this.nextNoteTime, vel, 1.42);
        if (idx % 2 === 0) {
          this._playCelestaAt(midiToFreq(note - 12), this.nextNoteTime, 0.062, 1.15);
        }
      }
      if (idx % track.chordEvery === 0) {
        const c = track.chords[Math.floor(idx / track.chordEvery) % track.chords.length];
        this._playPadAt(c, this.nextNoteTime, stepDur * (track.chordEvery + 0.2));
        this._playSubBassAt(c[0], this.nextNoteTime);
      }
      this.nextNoteTime += stepDur;
      this.step++;
    }
  }

  /** 点击圣诞树任意高度层，奏响对应音高的星穹八音盒音律（0=底层低音 -> 1=树冠高音） */
  playTierNote(hNorm = 0.5) {
    const ac = this.ensureCtx();
    if (!ac) return;
    const SCALE = [62, 64, 65, 67, 69, 72, 74, 76, 77, 79, 81, 86];
    const idx = Math.max(0, Math.min(SCALE.length - 1, Math.floor(hNorm * SCALE.length)));
    const midi = SCALE[idx];
    const now = ac.currentTime;
    const prevEnabled = this.enabled;
    this.enabled = true;
    this._playCelestaAt(midiToFreq(midi), now, 0.22, 1.85);
    this._playCelestaAt(midiToFreq(midi + 12), now + 0.025, 0.075, 1.25);
    this.enabled = prevEnabled;
  }

  playCelestaFreq(freq, vol = 0.055, dur = 0.65) {
    if (!this.enabled) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    this._playCelestaAt(freq, ac.currentTime, vol * 1.4, dur);
  }

  play(kind, pitchNorm = 0.5) {
    if (!this.enabled) return;
    const ac = this.ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;

    try {
      if (kind === "squish" || kind === "bounce") {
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
        this._playCelestaAt(PENTATONIC_HZ[idx], now, 0.09, 0.85);
      } else if (kind === "sparkle") {
        [74, 77, 81, 86, 88, 93].forEach((m, i) => {
          this._playCelestaAt(midiToFreq(m), now + i * 0.055, 0.11, 1.4);
        });
      } else if (kind === "snow") {
        this._playCelestaAt(1567.98 + Math.random() * 400, now, 0.035, 0.45);
      } else if (kind === "party") {
        [76, 81, 85, 88, 93].forEach((m, i) => {
          this._playCelestaAt(midiToFreq(m), now + i * 0.055, 0.10, 1.2);
        });
      }
    } catch (_) {}
  }
}

export const audioEngine = new ChristmasAudioEngine();
