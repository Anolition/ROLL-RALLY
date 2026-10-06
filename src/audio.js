// Roll & Rally 0.9 audio — "the tavern band".
// Everything is synthesized with Web Audio (no recorded samples), but with real instrument models:
// bowed fiddle, breathy flute, Karplus-Strong plucked lute/harp, FM celesta and bells, string pads,
// formant choir, hurdy-gurdy drone, brass, and a folk/rock drum kit (kick, snare, bodhrán, taiko,
// tambourine, sleigh bells, anvil). Each course has its own key, mode, chord progressions and a
// composed melody with A / A' / B / A'' sections, an intro, fills, and a faster final lap.
// In a race the engine also tracks speed, drift charge, boost and air time for continuous sound.

const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const hzMidi = (f) => Math.round(69 + 12 * Math.log2(f / 440));
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Drum strings: one char per 16th. "x" accent, "o" normal, "-" ghost, "." rest.
export const TRACKS = {
  wildwood: {
    name: "Moss & Misrule", bpm: 148, key: 62, mode: "dorian", seed: 11, swing: 0.09, feel: "reel",
    progA: [0, 6, 0, 4, 0, 6, 3, 4], progB: [3, 3, 0, 0, 6, 6, 4, 4],
    lead: "fiddle", lead2: "flute", leadOct: 12, arp: "lute", arpOct: 0, arpRate: 2, arpPattern: [0, 2, 1, 2, 3, 2, 1, 2],
    pad: "drone", bass: "pluck", bassPattern: [[0, 0, 3], [3, 0, 1], [6, 2, 2], [8, 0, 3], [11, 0, 1], [14, 2, 2]],
    drums: { kick: "x.....o.x.....o.", snare: "....x.......x..-", bodhran: "o..o..o.o..o..o.", tamb: "..o...o...o...o.", hat: "o.o.o.o.o.o.o.o." },
    ambience: "forest",
  },
  sky: {
    name: "The High Road", bpm: 158, key: 69, mode: "lydian", seed: 23, swing: 0, feel: "soar",
    progA: [0, 1, 0, 1, 5, 3, 4, 4], progB: [3, 4, 5, 5, 3, 4, 0, 0],
    lead: "flute", lead2: "fiddle", leadOct: 0, arp: "harp", arpOct: 0, arpRate: 1, arpPattern: [0, 1, 2, 3, 4, 3, 2, 1],
    pad: "strings", choir: true, bass: "round", bassPattern: [[0, 0, 4], [6, 0, 2], [8, 2, 4], [14, 1, 2]],
    drums: { kick: "x.......x..o....", snare: "....x.......x..-", clap: "....o.......o...", hat: "-o-o-o-o-o-o-o-o", shaker: "o-o-o-o-o-o-o-o-" },
    ambience: "high",
  },
  ember: {
    name: "Ash & Thunder", bpm: 166, key: 62, mode: "harmonic", seed: 37, swing: 0, feel: "drive",
    progA: [0, 0, 5, 4, 0, 0, 5, 4], progB: [3, 3, 0, 0, 5, 5, 4, 4],
    lead: "darkFiddle", lead2: "brassLead", leadOct: 0, arp: "lute", arpOct: -12, arpRate: 2, arpPattern: [0, 0, 2, 0, 0, 3, 0, 2],
    pad: "brass", choir: true, bass: "drive", bassPattern: [[0, 0, 2], [2, 0, 1], [3, 0, 1], [4, 3, 2], [6, 0, 2], [8, 0, 2], [10, 0, 1], [11, 0, 1], [12, 3, 2], [14, 2, 2]],
    drums: { kick: "x.......x.......", snare: "....x.......x...", taiko: "x..o..x.x.o.x..o", anvil: "..o.......o.....", hat: "o.o.o.o.o.o.o.o." },
    ambience: "forge",
  },
  frost: {
    name: "Blue Hour Chase", bpm: 152, key: 66, mode: "aeolian", seed: 53, swing: 0, feel: "glide",
    progA: [0, 5, 2, 6, 0, 5, 2, 6], progB: [3, 3, 5, 5, 6, 6, 4, 4],
    lead: "celesta", lead2: "flute", leadOct: 12, arp: "harp", arpOct: 0, arpRate: 2, arpPattern: [0, 2, 1, 3, 2, 1, 3, 2],
    pad: "strings", choir: true, bass: "soft", bassPattern: [[0, 0, 3], [3, 0, 3], [6, 0, 2], [8, 2, 3], [11, 2, 3], [14, 1, 2]],
    drums: { kick: "x......o..x.....", snare: "....x.......x...", hat: "o-o-o-o-o-o-o-o-", sleigh: "..o-..o-..o-..o-" },
    ambience: "wind",
  },
};
for (const t of Object.values(TRACKS)) t.root = midiHz(t.key - 12);

const MENU_TRACK = {
  name: "The Arcane Grand Prix", bpm: 104, key: 67, mode: "mixolydian", seed: 5, swing: 0.12, feel: "tavern",
  progA: [0, 0, 3, 6, 0, 0, 6, 0], progB: [3, 3, 0, 0, 6, 6, 4, 0],
  lead: "flute", lead2: "fiddle", leadOct: 0, arp: "lute", arpOct: -12, arpRate: 2, arpPattern: [0, 2, 1, 2, 3, 2, 1, 2],
  pad: "drone", bass: "pluck", bassPattern: [[0, 0, 6], [8, 2, 6]],
  drums: { bodhran: "o..-..o.o..-..o.", tamb: "....o.......o..." },
};

// Spell sound designs. Tones are the pitch material each design uses.
export const SPELL_VOICES = {
  "Magic Missile": "fm-zap", Thunderwave: "boom", Haste: "whoosh-arp", "Critical Surge": "fanfare",
  Ward: "choir-shimmer", Blink: "zip", Enlarge: "growl-up", Reduce: "squeak-down",
  "Immovable Rod": "clang", Grease: "squelch", "Wild Magic": "chaos",
};
export const SPELL_TONES = {
  "Magic Missile": [659, 784, 1047, 1319], Thunderwave: [110, 146.83, 220], Haste: [392, 494, 587, 784],
  "Critical Surge": [523, 659, 784, 1047], Ward: [349, 440, 523], Blink: [880, 1320, 1760],
  Enlarge: [196, 247, 294], Reduce: [1047, 784, 659], "Immovable Rod": [147, 220], Grease: [262, 196, 131],
  "Wild Magic": [277, 415, 622, 932],
};
const ELEMENT_HUM = { fire: 92, water: 78, wind: 104, earth: 64, ice: 98, storm: 86, nature: 82, shadow: 70 };

const RHYTHMS = {
  reel: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]], [[0, 3], [3, 1], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]], [[0, 2], [2, 1], [3, 1], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]]],
  soar: [[[0, 6], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 6], [14, 2]], [[0, 4], [4, 4], [8, 2], [10, 2], [12, 4]]],
  drive: [[[0, 2], [2, 2], [4, 1], [5, 1], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 1], [1, 1], [2, 2], [4, 4], [8, 1], [9, 1], [10, 2], [12, 4]]],
  glide: [[[0, 3], [3, 3], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]], [[0, 4], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]]],
  tavern: [[[0, 4], [4, 2], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 6], [6, 2], [8, 8]]],
};
const CADENCE = [[0, 2], [2, 2], [4, 4], [8, 8]];

// Composes an 8-bar phrase: motif, sequenced motif, varied answer, cadence. Notes are scale degrees.
function compose(t, prog, seed) {
  const r = rng(seed), pal = RHYTHMS[t.feel], pick = () => pal[Math.floor(r() * pal.length)];
  const snap = (cur, deg) => {
    let best = cur, bd = 99;
    for (const c of [deg, deg + 2, deg + 4]) for (const o of [-7, 0, 7, 14]) {
      const v = c + o, d = Math.abs(v - cur) + (v < -1 || v > 11 ? 6 : 0);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  };
  const shiftOf = (a, b) => { const s = (((b - a) % 7) + 7) % 7; return s > 3 ? s - 7 : s; };
  let cur = 7, dir = 1;
  const bar = (b, rhythm) => rhythm.map(([s, l]) => {
    if (s % 8 === 0) cur = snap(cur + (r() < 0.3 ? dir * 2 : 0), prog[b]);
    else {
      const x = r(), mv = x < 0.62 ? 1 : x < 0.88 ? 2 : 0;
      if (r() < 0.22) dir = -dir;
      cur += dir * mv;
      if (cur > 11) { cur = 10; dir = -1; }
      if (cur < -1) { cur = 0; dir = 1; }
    }
    return { s: b * 16 + s, d: cur, l };
  });
  const m = [...bar(0, pick()), ...bar(1, pick())], notes = [...m];
  const s2 = shiftOf(prog[0], prog[2]);
  for (const n of m) { const b = Math.floor(n.s / 16) + 2; notes.push({ s: n.s + 32, d: n.s % 8 === 0 ? snap(n.d + s2, prog[b]) : n.d + s2, l: n.l }); }
  const s4 = shiftOf(prog[0], prog[4]);
  for (const n of m.filter((n) => n.s < 16)) { const d = n.s % 8 === 0 ? snap(n.d + s4, prog[4]) : n.d + s4; notes.push({ s: n.s + 64, d, l: n.l }); cur = d; }
  notes.push(...bar(5, pick()), ...bar(6, pick()));
  CADENCE.forEach(([s, l], i) => {
    if (i === CADENCE.length - 1) cur = snap(cur, prog[7]);
    else cur += cur > 7 ? -1 : 1;
    notes.push({ s: 112 + s, d: cur, l });
  });
  const map = new Map();
  for (const n of notes) map.set(n.s, n);
  return map;
}

export class RallyAudio {
  constructor(settings) {
    this.settings = settings;
    this.context = null;
    this.mode = "menu";
    this.course = "wildwood";
    this.step = 0;
    this.next = 0;
    this.ready = false;
    this.songs = {};
    this.finalLap = false;
    this.paused = false;
    this.ks = new Map();
    this.prev = {};
  }

  // ---------- setup ----------
  async start() {
    if (!this.context) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      try {
        this.init(new AC({ latencyHint: "interactive" }));
        this.timer = setInterval(() => this.schedule(), 50);
      } catch (error) {
        this.context = null;
        console.warn("Audio is unavailable in this browser.", error);
        return false;
      }
    }
    try {
      await this.context.resume();
      this.ready = this.context.state === "running";
      return this.ready;
    } catch {
      return false;
    }
  }
  init(c) {
    this.context = c;
    const sr = c.sampleRate;
    // White noise, two seconds, shared by drums, wind and FX.
    this.noise = c.createBuffer(1, sr * 2, sr);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // Master: gentle tone shaping → glue compressor → limiter.
    const low = this.filter("lowshelf", 110, 0.7, 0.5), high = this.filter("highshelf", 7500, 0.7, 1.5);
    const glue = c.createDynamicsCompressor(), limit = c.createDynamicsCompressor();
    glue.threshold.value = -20; glue.knee.value = 12; glue.ratio.value = 2.6; glue.attack.value = 0.012; glue.release.value = 0.22;
    limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.08;
    const dcBlock = this.filter("highpass", 25, 0.7);
    dcBlock.connect(low).connect(high).connect(glue).connect(limit).connect(c.destination);
    this.masterIn = dcBlock;

    // Buses
    this.music = c.createGain();
    this.musicTone = this.filter("lowpass", 20000, 0.7); // muffles music while paused
    this.music.connect(this.musicTone).connect(this.masterIn);
    this.fx = c.createGain();
    this.fx.connect(this.masterIn);

    // Hall reverb with pre-delay and a damped tail.
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.6);
    const pre = c.createDelay(0.1); pre.delayTime.value = 0.018;
    this.reverbIn = c.createGain();
    this.reverbIn.connect(pre).connect(this.reverb);
    const rvMusic = c.createGain(); rvMusic.gain.value = 0.9;
    this.reverb.connect(rvMusic).connect(this.music); // through the music fader, so mute silences reverb tails too
    this.fxReverbIn = c.createGain();
    const fxPre = c.createDelay(0.1); fxPre.delayTime.value = 0.01;
    const fxRv = c.createConvolver(); fxRv.buffer = this.makeImpulse(1.4);
    this.fxReverbIn.connect(fxPre).connect(fxRv).connect(this.fx);

    // Ping-pong delay for the lead.
    this.delayIn = c.createGain();
    const dl = c.createDelay(2), dr = c.createDelay(2), fb = c.createGain(), pl = c.createStereoPanner(), pr = c.createStereoPanner(), dtone = this.filter("lowpass", 3200);
    pl.pan.value = -0.7; pr.pan.value = 0.7; fb.gain.value = 0.32;
    this.delayIn.connect(dtone).connect(dl);
    dl.connect(pl).connect(this.music);
    dl.connect(dr);
    dr.connect(pr).connect(this.music);
    dr.connect(fb).connect(dl);
    this.delays = [dl, dr];

    // Pad bus gets ducked by the kick for a little pump.
    this.padBus = c.createGain();
    this.padBus.connect(this.music);

    // Instrument channels: level, pan, reverb send, delay send.
    const ch = (level, pan, rev, del = 0, dest = this.music) => {
      const g = c.createGain(), p = c.createStereoPanner();
      g.gain.value = level; p.pan.value = pan;
      g.connect(p).connect(dest);
      if (rev) { const s = c.createGain(); s.gain.value = rev; p.connect(s).connect(this.reverbIn); }
      if (del) { const s = c.createGain(); s.gain.value = del; p.connect(s).connect(this.delayIn); }
      return g;
    };
    this.ch = {
      // Levels balanced from rendered stems (see tests/audio notes in README).
      lead: ch(1.25, 0.04, 0.28, 0.16), lead2: ch(0.75, -0.22, 0.35, 0.1),
      arpL: ch(1.3, -0.32, 0.3, 0, this.padBus), arpR: ch(1.3, 0.32, 0.3, 0, this.padBus),
      pad: ch(0.9, 0, 0.5, 0, this.padBus), choir: ch(0.55, 0, 0.6, 0, this.padBus), drone: ch(0.8, 0, 0.25, 0, this.padBus),
      bass: ch(0.95, 0, 0.04), kick: ch(1.5, 0, 0.05), snare: ch(1.25, 0.04, 0.22), hat: ch(0.6, 0.28, 0.08),
      perc: ch(1.0, -0.26, 0.18), bells: ch(0.6, 0.18, 0.45), cym: ch(0.45, -0.1, 0.3),
    };
    this.distCurve = (() => { const n = 1024, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; a[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); } return a; })();
    this.buildRaceLayer();
    this.apply();
    this.next = c.currentTime + 0.1;
  }
  makeImpulse(seconds) {
    const c = this.context, sr = c.sampleRate, len = Math.round(sr * seconds), buf = c.createBuffer(2, len, sr);
    for (let chn = 0; chn < 2; chn++) {
      const d = buf.getChannelData(chn);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, a = 0.85 - t * 0.78; // the tail darkens as it decays
        y += a * ((Math.random() * 2 - 1) - y);
        d[i] = y * Math.pow(1 - t, 2.4) * (t < 0.002 ? t / 0.002 : 1);
      }
      for (const [ms, g] of [[11, 0.5], [19, 0.35], [29, 0.3], [41, 0.22], [57, 0.16]]) d[Math.round(((ms + chn * 3) * sr) / 1000)] += g * (chn ? -1 : 1);
    }
    return buf;
  }
  musicLevel() {
    return (this.settings.music / 100) * 0.42;
  }
  apply() {
    if (!this.context) return;
    const t = this.context.currentTime;
    this.music.gain.setTargetAtTime(this.musicLevel(), t, 0.08);
    this.fx.gain.setTargetAtTime((this.settings.sfx / 100) * 0.62, t, 0.05);
  }

  // ---------- low-level voices ----------
  env(g, at, dur, peak, attack = 0.01, release = 0.08) {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.setValueAtTime(peak, at + Math.max(attack, dur - release * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + release);
  }
  // One shared distortion per channel instead of one per note (much cheaper).
  shaperFor(dest) {
    this.shapers ||= new Map();
    if (!this.shapers.has(dest)) {
      const ws = this.context.createWaveShaper(), pre = this.context.createGain(), post = this.context.createGain();
      ws.curve = this.distCurve; pre.gain.value = 5; post.gain.value = 0.2; // drive hard, trim after
      pre.connect(ws).connect(post).connect(dest);
      this.shapers.set(dest, pre);
    }
    return this.shapers.get(dest);
  }
  osc(type, f, at, end, dest, detune = 0) {
    const o = this.context.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, at); o.detune.value = detune;
    o.connect(dest); o.start(at); o.stop(end);
    return o;
  }
  noiseSrc(at, end, dest, rate = 1) {
    const n = this.context.createBufferSource();
    n.buffer = this.noise; n.loop = true; n.playbackRate.value = rate;
    n.connect(dest); n.start(at, Math.random() * 1.5); n.stop(end);
    return dest;
  }
  filter(type, f, q = 0.7, gain = 0) {
    const b = this.context.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain;
    return b;
  }
  vibrato(at, end, f, depth, rate = 5.5, delay = 0.18) {
    const c = this.context, lfo = c.createOscillator(), g = c.createGain();
    lfo.frequency.value = rate;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(f * depth, at + delay);
    lfo.connect(g); lfo.start(at); lfo.stop(end);
    return g;
  }
  fiddle(f, at, dur, v, dest, dark = false) {
    const c = this.context, end = at + dur + 0.2, g = c.createGain();
    const lp = this.filter("lowpass", dark ? 2300 : 3000, 0.8), body = this.filter("peaking", dark ? 650 : 950, 1.3, 6);
    const vib = this.vibrato(at, end, f, 0.0065, 5.6, Math.min(0.22, dur * 0.5));
    for (const det of [-7, 6]) vib.connect(this.osc("sawtooth", f, at, end, lp, det).frequency);
    lp.connect(body).connect(g).connect(dark ? this.shaperFor(dest) : dest);
    // bow hiss at the start of each note
    const hiss = c.createGain(); hiss.gain.setValueAtTime(v * 0.09, at); hiss.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    this.noiseSrc(at, at + 0.1, this.filter("bandpass", Math.min(9000, f * 3), 1.5)).connect(hiss).connect(dest);
    this.env(g, at, dur, v * (dark ? 0.6 : 1), 0.035, 0.09);
  }
  flute(f, at, dur, v, dest) {
    const c = this.context, end = at + dur + 0.25, g = c.createGain(), tri = c.createGain();
    const vib = this.vibrato(at, end, f, 0.005, 5, Math.min(0.28, dur * 0.6));
    vib.connect(this.osc("sine", f, at, end, g).frequency);
    tri.gain.value = 0.22; vib.connect(this.osc("triangle", f * 2, at, end, tri).frequency); tri.connect(g);
    const br = c.createGain(); br.gain.setValueAtTime(v * 0.22, at); br.gain.exponentialRampToValueAtTime(v * 0.04, at + 0.12); br.gain.exponentialRampToValueAtTime(0.0001, end);
    this.noiseSrc(at, end, this.filter("bandpass", Math.min(9000, f * 1.5), 3)).connect(br).connect(dest);
    g.connect(dest);
    this.env(g, at, dur, v, 0.06, 0.12);
  }
  ksBuffer(midi, bright) {
    const key = midi * 10 + (bright ? 1 : 0);
    if (this.ks.has(key)) return this.ks.get(key);
    const c = this.context, sr = c.sampleRate, f = midiHz(midi), N = Math.max(2, Math.floor(sr / f));
    const len = Math.round(sr * Math.min(2.4, 0.6 + 260 / f)), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < N; i++) { const x = Math.random() * 2 - 1; last += (bright ? 0.75 : 0.45) * (x - last); d[i] = last; }
    let mean = 0;
    for (let i = 0; i < N; i++) mean += d[i] / N;
    for (let i = 0; i < N; i++) d[i] -= mean; // Karplus-Strong keeps DC forever, so remove it from the excitation
    const decay = 0.4985 + Math.min(0.0013, f / 900000);
    for (let i = N; i < len; i++) d[i] = (d[i - N] + d[Math.max(0, i - N - 1)]) * decay;
    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
    for (let i = 0; i < len; i++) d[i] /= peak || 1;
    const out = { buf, rate: f / (sr / (N + 0.5)) };
    this.ks.set(key, out);
    return out;
  }
  pluck(midi, at, v, dest, bright = false, cut = 5200) {
    const c = this.context, { buf, rate } = this.ksBuffer(Math.round(midi), bright), s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.playbackRate.value = rate;
    // Let notes ring ~1.2 s at most (plenty at racing tempos) so low plucks don't pile up.
    const ring = Math.min(buf.duration, 1.2);
    g.gain.setValueAtTime(v, at);
    g.gain.setValueAtTime(v, at + ring - 0.15);
    g.gain.linearRampToValueAtTime(0, at + ring);
    s.connect(this.filter("lowpass", cut, 0.5)).connect(g).connect(dest);
    s.start(at); s.stop(at + ring);
  }
  fmBell(f, at, v, dest, ratio = 3.5, index = 2.2, decay = 1.3) {
    const c = this.context, end = at + decay + 0.05, g = c.createGain(), mg = c.createGain();
    const car = this.osc("sine", f, at, end, g);
    this.osc("sine", f * ratio, at, end, mg);
    mg.gain.setValueAtTime(f * index, at); mg.gain.exponentialRampToValueAtTime(f * index * 0.04, at + decay * 0.5);
    mg.connect(car.frequency);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(dest);
  }
  strings(freqs, at, dur, v, dest) {
    const c = this.context, end = at + dur + 0.6, g = c.createGain(), lp = this.filter("lowpass", 1500, 0.4);
    for (const f of freqs) for (const det of [-8, 7]) this.osc("sawtooth", f, at, end, lp, det + (Math.random() - 0.5) * 4);
    lp.connect(g).connect(dest);
    this.env(g, at, dur, (v * 1.2) / freqs.length, 0.32, 0.5);
  }
  choir(freqs, at, dur, v, dest) {
    const c = this.context, end = at + dur + 0.7, src = c.createGain(), g = c.createGain();
    for (const f of freqs) { const vib = this.vibrato(at, end, f, 0.004, 4.6, 0.4); for (const det of [-5, 5]) vib.connect(this.osc("sawtooth", f, at, end, src, det).frequency); }
    for (const [ff, q, lv] of [[730, 7, 1], [1090, 8, 0.55], [2440, 9, 0.22]]) { const lg = c.createGain(); lg.gain.value = lv; src.connect(this.filter("bandpass", ff, q)).connect(lg).connect(g); }
    g.connect(dest);
    this.env(g, at, dur, (v * 2.2) / freqs.length, 0.4, 0.6);
  }
  drone(f, at, dur, v, dest) {
    const c = this.context, end = at + dur + 0.3, g = c.createGain(), bp = this.filter("bandpass", 700, 0.6);
    for (const [m, det] of [[0.5, -4], [0.75, 3], [1, 0]]) this.osc("sawtooth", f * m, at, end, bp, det);
    // the hurdy-gurdy's buzzing "dog": a fast tremolo on the drone
    const trem = c.createOscillator(), tg = c.createGain(); trem.frequency.value = 6.5; tg.gain.value = v * 0.18; trem.connect(tg).connect(g.gain); trem.start(at); trem.stop(end);
    bp.connect(this.filter("lowpass", 2400)).connect(g).connect(dest);
    this.env(g, at, dur, v, 0.12, 0.2);
  }
  brass(freqs, at, dur, v, dest) {
    const g = this.context.createGain(), lp = this.filter("lowpass", 400, 1.2), end = at + dur + 0.3;
    for (const f of freqs) for (const det of [-6, 6]) this.osc("sawtooth", f, at, end, lp, det);
    lp.frequency.setValueAtTime(380, at); lp.frequency.exponentialRampToValueAtTime(2600, at + 0.07); lp.frequency.exponentialRampToValueAtTime(1100, at + 0.35);
    lp.connect(g).connect(dest);
    this.env(g, at, dur, v / Math.sqrt(freqs.length), 0.03, 0.14);
  }
  bassNote(f, at, dur, v, kind, dest) {
    const c = this.context, end = at + dur + 0.25, g = c.createGain(), lp = this.filter("lowpass", 900, kind === "drive" ? 3 : 1);
    this.osc("triangle", f, at, end, lp);
    this.osc(kind === "drive" || kind === "pluck" ? "sawtooth" : "sine", f, at, end, lp, 4);
    const top = kind === "soft" ? 500 : kind === "drive" ? 1700 : 1200, rest = kind === "soft" ? 260 : 320;
    lp.frequency.setValueAtTime(top, at); lp.frequency.exponentialRampToValueAtTime(rest, at + (kind === "pluck" ? 0.12 : 0.25));
    lp.connect(g).connect(kind === "drive" ? this.shaperFor(dest) : dest);
    this.env(g, at, kind === "pluck" ? Math.min(dur, 0.35) : dur, v, 0.006, kind === "pluck" ? 0.18 : 0.08);
  }

  // ---------- drums ----------
  hit(kind, at, v = 1, dest) {
    const c = this.context;
    const burst = (f, q, d, lv, type = "bandpass", t = at) => {
      const g = c.createGain(); g.gain.setValueAtTime(lv, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      this.noiseSrc(t, t + d + 0.02, this.filter(type, f, q)).connect(g).connect(dest);
    };
    const tone = (f0, f1, d, lv, type = "sine") => {
      const g = c.createGain(), o = this.osc(type, f0, at, at + d + 0.02, g);
      o.frequency.exponentialRampToValueAtTime(f1, at + d * 0.6);
      g.gain.setValueAtTime(lv, at); g.gain.exponentialRampToValueAtTime(0.0001, at + d); g.connect(dest);
    };
    if (kind === "kick") { tone(160, 46, 0.34, 0.95 * v); burst(3500, 0.8, 0.012, 0.25 * v, "highpass"); }
    else if (kind === "snare") { tone(200, 165, 0.1, 0.38 * v, "triangle"); burst(4200, 0.6, 0.19, 0.55 * v, "highpass"); burst(1800, 1, 0.08, 0.3 * v); }
    else if (kind === "clap") for (let i = 0; i < 3; i++) burst(1300, 1.4, i === 2 ? 0.16 : 0.012, 0.42 * v, "bandpass", at + i * 0.011);
    else if (kind === "hat") burst(8200, 0.6, 0.045, 0.28 * v, "highpass");
    else if (kind === "openhat") burst(7600, 0.6, 0.28, 0.22 * v, "highpass");
    else if (kind === "shaker") burst(6200, 1.2, 0.05, 0.16 * v);
    else if (kind === "tamb") for (let i = 0; i < 3; i++) burst(9500, 2.5, 0.07, 0.24 * v * (1 - i * 0.25), "bandpass", at + i * 0.011);
    else if (kind === "sleigh") for (let i = 0; i < 4; i++) burst(11000, 3, 0.09, 0.14 * v, "bandpass", at + Math.random() * 0.03);
    else if (kind === "bodhran") { tone(118, 72, 0.22, 0.55 * v); burst(900, 0.8, 0.035, 0.22 * v, "lowpass"); }
    else if (kind === "taiko") { tone(92, 44, 0.6, 0.9 * v); burst(420, 0.7, 0.13, 0.45 * v, "lowpass"); }
    else if (kind === "tom") { tone(170, 85, 0.3, 0.5 * v, "triangle"); burst(700, 1, 0.05, 0.15 * v, "lowpass"); }
    else if (kind === "anvil") this.fmBell(1240, at, 0.13 * v, dest, 2.76, 3.5, 0.45);
    else if (kind === "crash") burst(5200, 0.5, 1.4, 0.2 * v, "highpass");
  }

  // ---------- song ----------
  song(id) {
    if (this.songs[id]) return this.songs[id];
    const t = id === "menu" ? MENU_TRACK : TRACKS[id] || TRACKS.wildwood;
    return (this.songs[id] = { t, A: compose(t, t.progA, t.seed), B: compose(t, t.progB, t.seed * 7 + 3), intro: id === "menu" ? 1 : 2 });
  }
  songId() {
    return this.mode === "race" ? this.course : "menu";
  }
  bpmNow() {
    return this.song(this.songId()).t.bpm * (this.mode === "race" && this.finalLap ? 1.07 : 1);
  }
  schedule() {
    const c = this.context;
    if (!c || c.state !== "running") { if (c) this.next = c.currentTime + 0.1; return; }
    if (this.next < c.currentTime) this.next = c.currentTime + 0.03;
    this.scheduleUntil(c.currentTime + 0.2);
  }
  scheduleUntil(end) {
    while (this.next < end) {
      const tick = 60 / this.bpmNow() / 4, swing = this.song(this.songId()).t.swing || 0;
      this.playStep(this.step, this.next + (this.step % 2 ? tick * swing : 0));
      this.next += tick;
      this.step++;
    }
  }
  playStep(n, at) {
    const racing = this.mode === "race", song = this.song(this.songId()), t = song.t, ch = this.ch;
    const scale = MODES[t.mode], semi = (d) => scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const beat = 60 / this.bpmNow(), barLen = beat * 4, bar = Math.floor(n / 16), s = n % 16;
    let sec = "intro", bi = bar;
    if (bar >= song.intro) { const k = (bar - song.intro) % 32; sec = k < 8 ? "A" : k < 16 ? "A2" : k < 24 ? "B" : "A3"; bi = k % 8; }
    const prog = sec === "B" ? t.progB : t.progA, deg = prog[bi % 8];
    const chordMidi = (base) => [deg, deg + 2, deg + 4].map((d) => base + semi(d));
    const big = this.finalLap && racing, lite = this.settings.quality === "low"; // Performance mode = lighter band

    // Harmony: one chord per bar.
    if (s === 0) {
      if (sec !== "intro" && bi === 0) this.hit("crash", at, sec === "B" ? 1 : 0.7, ch.cym);
      const padM = chordMidi(t.key - 12);
      if (t.pad === "drone") this.drone(midiHz(t.key - 12 + semi(deg)), at, barLen, 0.16, ch.drone);
      else if (t.pad === "brass") {
        if (sec !== "intro") for (const o of [0, 6]) this.brass(padM.map(midiHz), at + o * beat * 0.5, beat * 0.9, 0.2, ch.pad);
        this.drone(midiHz(t.key - 24 + semi(deg)), at, barLen, 0.12, ch.drone);
      } else this.strings(padM.map(midiHz), at, barLen, 0.3, ch.pad);
      if (!lite && t.choir && (sec === "B" || sec === "A3" || big)) this.choir(chordMidi(t.key).map(midiHz), at, barLen, 0.22, ch.choir);
    }
    // Bass (joins in the second intro bar).
    if (sec !== "intro" || bar >= song.intro - 1) for (const [bs, idx, len] of t.bassPattern) if (bs === s) {
      const m = t.key - 24 + semi(deg + [0, 2, 4, 7][idx]);
      this.bassNote(midiHz(m), at, len * beat * 0.25 * 0.95, racing ? 0.19 : 0.13, t.bass, ch.bass);
    }
    // Plucked arpeggio, alternating left/right.
    if ((sec !== "intro" || bar >= song.intro - 1) && s % t.arpRate === 0) {
      const idx = t.arpPattern[(s / t.arpRate) % t.arpPattern.length], tones = [0, 2, 4, 7, 9];
      const harp = t.arp === "harp", m = t.key + (t.arpOct || 0) + semi(deg + tones[idx]) + (harp ? 12 : 0);
      this.pluck(m, at, (harp ? 0.3 : 0.42) * (s % 4 === 0 ? 1 : 0.75), (n / t.arpRate) % 2 ? ch.arpR : ch.arpL, harp, harp ? 7000 : 3600);
    }
    // Melody: lead on A sections, the second instrument takes B, doublings on A2/A3 and the final lap.
    if (sec !== "intro") {
      const note = (sec === "B" ? song.B : song.A).get(bi * 16 + s);
      if (note) {
        const m = t.key + t.leadOct + semi(note.d), dur = note.l * beat * 0.25 * 0.92, f = midiHz(m);
        const main = sec === "B" ? t.lead2 : t.lead, second = sec === "B" ? t.lead : t.lead2;
        this.instrument(main, f, at, dur, ch.lead);
        if (!lite && (sec === "A2" || big)) this.instrument(second, midiHz(m + 12 > 93 ? m : m + 12), at, dur, ch.lead2, 0.55);
        if (!lite && sec === "A3") this.instrument(second, midiHz(t.key + t.leadOct + semi(note.d - 2)), at, dur, ch.lead2, 0.6);
        if (note.l >= 4 && (t.lead === "celesta" || sec === "B")) this.fmBell(Math.min(4000, f * 2), at, 0.05, ch.bells, 3.5, 1.5, 1.2);
      }
    }
    // Drums
    const fill = sec !== "intro" && bi === 7 && s >= 12;
    for (const [inst, pat] of Object.entries(t.drums)) {
      const c0 = pat[s];
      if (c0 === "." || c0 === undefined) continue;
      if (sec === "intro" && !["kick", "hat", "bodhran", "taiko", "shaker"].includes(inst)) continue;
      if (fill && (inst === "snare" || inst === "clap")) continue;
      const v = c0 === "x" ? 1 : c0 === "o" ? 0.75 : 0.35;
      const dest = inst === "kick" || inst === "taiko" ? ch.kick : inst === "snare" || inst === "clap" ? ch.snare : inst === "hat" || inst === "shaker" ? ch.hat : ch.perc;
      this.hit(inst, at, v, dest);
      if (inst === "kick" && racing) this.duck(at);
    }
    if (big && !lite && s % 2 === 1) this.hit("hat", at, 0.4, ch.hat);
    if (big && (s === 6 || s === 14)) this.hit("openhat", at, 0.6, ch.hat);
    if (fill) {
      this.hit(t.drums.taiko ? "taiko" : t.drums.bodhran ? "bodhran" : "tom", at, 0.6 + (s - 12) * 0.12, ch.perc);
      this.hit("snare", at, 0.35 + (s - 12) * 0.15, ch.snare);
    }
    if (!racing) this.tavernStep(at);
    if (racing && !lite && s === 0 && Math.random() < 0.5) this.ambient(at + Math.random() * barLen * 0.8);
  }
  instrument(name, f, at, dur, dest, v = 1) {
    if (name === "fiddle") this.fiddle(f, at, dur, 0.34 * v, dest);
    else if (name === "darkFiddle") this.fiddle(f, at, dur, 0.4 * v, dest, true);
    else if (name === "flute") this.flute(f, at, dur, 0.34 * v, dest);
    else if (name === "celesta") this.fmBell(f, at, 0.6 * v, dest, 3.5, 1.4, Math.max(0.5, dur * 2.2));
    else if (name === "brassLead") this.brass([f], at, dur, 0.34 * v, dest);
  }
  duck(at) {
    const g = this.padBus.gain;
    g.cancelScheduledValues(at);
    g.setValueAtTime(1, at);
    g.linearRampToValueAtTime(0.62, at + 0.012);
    g.setTargetAtTime(1, at + 0.03, 0.08);
  }
  panned(dest, pan) {
    const p = this.context.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    return p;
  }
  ambient(at) {
    const kind = TRACKS[this.course]?.ambience, c = this.context, out = this.ambBus;
    if (kind === "forest") {
      const base = 2400 + Math.random() * 1600, chirps = 2 + Math.floor(Math.random() * 3), pan = this.panned(out, (Math.random() - 0.5) * 1.6);
      for (let i = 0; i < chirps; i++) {
        const t0 = at + i * (0.07 + Math.random() * 0.05), g = c.createGain(), o = this.osc("sine", base, t0, t0 + 0.09, g);
        o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.4), t0 + 0.05);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
        g.connect(pan);
      }
    } else if (kind === "forge") {
      for (let i = 0; i < 6; i++) {
        const t0 = at + Math.random() * 0.6, g = c.createGain();
        g.gain.setValueAtTime(0.09, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.015);
        this.noiseSrc(t0, t0 + 0.02, this.filter("highpass", 2500)).connect(g).connect(this.panned(out, (Math.random() - 0.5) * 1.4));
      }
    } else if ((kind === "wind" || kind === "high") && Math.random() < 0.5) {
      this.fmBell(midiHz(84 + [0, 3, 7, 10, 12][Math.floor(Math.random() * 5)]), at, 0.035, this.panned(out, (Math.random() - 0.5) * 1.6), 5.2, 0.8, 2.2);
    }
  }

  // ---------- continuous race layer ----------
  buildRaceLayer() {
    const c = this.context, now = c.currentTime, L = (this.race = {}), forever = now + 1e6;
    L.bus = c.createGain(); L.bus.gain.value = 0; L.bus.connect(this.fx);
    this.ambBus = c.createGain(); this.ambBus.gain.value = 0.7; this.ambBus.connect(L.bus);
    // Wind rush: follows speed, brighter when airborne.
    L.windF = this.filter("bandpass", 400, 0.6); L.windG = c.createGain(); L.windG.gain.value = 0;
    this.noiseSrc(now, forever, L.windF, 0.5); L.windF.connect(L.windG).connect(L.bus);
    // Magic hum: the wisp's "engine" — detuned voices through a sweeping filter with a shimmer tremolo.
    L.humF = this.filter("lowpass", 600, 4); L.humG = c.createGain(); L.humG.gain.value = 0;
    L.hum = [this.osc("sawtooth", 80, now, forever, L.humF, -8), this.osc("sawtooth", 80, now, forever, L.humF, 9), this.osc("sine", 160, now, forever, L.humF)];
    L.humAmp = c.createGain(); L.humAmp.gain.value = 1;
    const trem = c.createOscillator(), tg = c.createGain(); trem.frequency.value = 7; tg.gain.value = 0.25; trem.connect(tg).connect(L.humAmp.gain); trem.start(now);
    L.humF.connect(L.humG).connect(L.humAmp).connect(L.bus);
    // Drift sizzle: hot sparks under the mount.
    L.sizF = this.filter("bandpass", 3000, 2.2); L.sizG = c.createGain(); L.sizG.gain.value = 0;
    this.noiseSrc(now, forever, L.sizF, 1); L.sizF.connect(L.sizG).connect(L.bus);
    // Course ambience bed, slowly wandering filter.
    L.bedF = this.filter("bandpass", 500, 0.5); L.bedG = c.createGain(); L.bedG.gain.value = 0;
    const bedLfo = c.createOscillator(), bedLg = c.createGain(); bedLfo.frequency.value = 0.13; bedLg.gain.value = 260; bedLfo.connect(bedLg).connect(L.bedF.frequency); bedLfo.start(now);
    this.noiseSrc(now, forever, L.bedF, 0.35); L.bedF.connect(L.bedG).connect(this.ambBus);
    // Tavern ambience: four murmuring "voices" (noise through moving vowel formants), plus events from the scheduler.
    const tv = (this.tav = { bus: c.createGain(), voices: [] });
    tv.bus.gain.value = 0; tv.bus.connect(this.fx);
    const tvRev = c.createGain(); tvRev.gain.value = 0.5; tv.bus.connect(tvRev).connect(this.fxReverbIn);
    for (let i = 0; i < 4; i++) {
      const f1 = this.filter("bandpass", 500 + i * 120, 5), f2 = this.filter("bandpass", 1300 + i * 200, 6), g = c.createGain(), mix = c.createGain();
      g.gain.value = 0; mix.gain.value = 1;
      const src = c.createGain(); this.noiseSrc(now, forever, src, 0.8 + i * 0.1);
      src.connect(f1).connect(mix); src.connect(f2).connect(mix);
      mix.connect(this.filter("lowpass", 2400)).connect(g).connect(this.panned(tv.bus, (i - 1.5) * 0.45));
      tv.voices.push({ f1, f2, g, until: 0 });
    }
  }
  tavernStep(at) {
    const tv = this.tav;
    if (!tv) return;
    for (const v of tv.voices) {
      if (at < v.until) continue;
      const talking = Math.random() < 0.55, syl = 0.08 + Math.random() * 0.14;
      v.f1.frequency.setTargetAtTime(350 + Math.random() * 600, at, 0.02);
      v.f2.frequency.setTargetAtTime(900 + Math.random() * 1500, at, 0.02);
      v.g.gain.setTargetAtTime(talking ? 0.05 + Math.random() * 0.05 : 0.004, at, 0.025);
      v.until = at + syl + (talking ? 0 : Math.random() * 0.6);
    }
    if (Math.random() < 0.012) { // a mug clinks somewhere
      const out = this.panned(this.tav.bus, (Math.random() - 0.5) * 1.6);
      this.fmBell(2200 + Math.random() * 1400, at, 0.05, out, 2.76, 1.5, 0.3);
      if (Math.random() < 0.5) this.fmBell(2600 + Math.random() * 900, at + 0.05, 0.035, out, 2.76, 1.5, 0.25);
    }
    if (Math.random() < 0.18) { // fire crackle
      const g = this.context.createGain(); g.gain.setValueAtTime(0.03 + Math.random() * 0.05, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.02);
      this.noiseSrc(at, at + 0.03, this.filter("highpass", 1800 + Math.random() * 2000)).connect(g).connect(this.panned(this.tav.bus, -0.5));
    }
  }
  // Character "voices": pitched, formant-shaped babble timed to a line of dialogue.
  babble(who = "gerald", length = 20) {
    if (!this.context) return;
    const c = this.context, t0 = c.currentTime + 0.02, out = this.fxOut(who === "gorrak" ? -0.1 : -0.4, 0.15);
    const base = who === "gorrak" ? 82 : 175, count = Math.min(14, 3 + Math.floor(length / 7)), vowels = [[700, 1100], [400, 1900], [500, 900], [300, 2200], [650, 1300]];
    const src = c.createGain(), f1 = this.filter("bandpass", 600, 4), f2 = this.filter("bandpass", 1200, 5), g = c.createGain(), mix = c.createGain();
    const o = this.osc("sawtooth", base, t0, t0 + count * 0.13 + 0.2, src);
    if (who === "gorrak") this.osc("square", base * 0.5, t0, t0 + count * 0.13 + 0.2, src).detune.value = 6;
    src.connect(f1).connect(mix); src.connect(f2).connect(mix);
    mix.connect(g).connect(out);
    g.gain.setValueAtTime(0.0001, t0);
    for (let i = 0; i < count; i++) {
      const t = t0 + i * 0.12 + Math.random() * 0.02, [a, b] = vowels[Math.floor(Math.random() * vowels.length)], pitch = base * (0.85 + Math.random() * (who === "gorrak" ? 0.25 : 0.5));
      o.frequency.setTargetAtTime(pitch, t, 0.02);
      f1.frequency.setTargetAtTime(a * (who === "gorrak" ? 0.8 : 1.05), t, 0.015);
      f2.frequency.setTargetAtTime(b * (who === "gorrak" ? 0.8 : 1.05), t, 0.015);
      g.gain.setTargetAtTime(who === "gorrak" ? 0.32 : 0.22, t, 0.012);
      g.gain.setTargetAtTime(0.0001, t + 0.08, 0.02);
    }
  }
  setBed() {
    const L = this.race, t = this.context.currentTime, kind = TRACKS[this.course]?.ambience;
    const [f, g] = { forest: [700, 0.05], high: [1300, 0.06], forge: [160, 0.11], wind: [900, 0.08] }[kind] || [600, 0.04];
    L.bedF.frequency.setTargetAtTime(f, t, 0.3);
    L.bedG.gain.setTargetAtTime(g, t, 0.4);
    L.bus.gain.setTargetAtTime(this.mode === "race" && !this.paused ? 1 : 0, t, 0.1);
    this.tav?.bus.gain.setTargetAtTime(this.mode === "race" ? 0 : 0.8, t, 0.3);
  }
  // Called every frame by the app during a race with the player and race state.
  update(p, race) {
    const c = this.context;
    if (!c || !this.race || !p) return;
    const t = c.currentTime, L = this.race, speed = Math.abs(p.speed || 0), sp = Math.min(1, speed / 42), air = (p.y || 0) > 0.05;
    const boosting = p.boost > 0, tier = p.drift >= 2.1 ? 3 : p.drift >= 1.4 ? 2 : p.drift >= 0.8 ? 1 : 0;
    const active = this.mode === "race" && !this.paused && race?.phase !== "finished";
    L.bus.gain.setTargetAtTime(active ? 1 : 0, t, 0.08);
    L.windF.frequency.setTargetAtTime((300 + sp * 1500) * (air ? 1.8 : 1) * (boosting ? 1.3 : 1), t, 0.08);
    L.windG.gain.setTargetAtTime(0.02 + Math.pow(sp, 1.5) * 0.2 + (boosting ? 0.08 : 0), t, 0.1);
    const hf = (ELEMENT_HUM[p.racer] || 84) * (0.7 + sp * 1.1) * (boosting ? 1.25 : 1);
    L.hum[0].frequency.setTargetAtTime(hf, t, 0.06);
    L.hum[1].frequency.setTargetAtTime(hf, t, 0.06);
    L.hum[2].frequency.setTargetAtTime(hf * 2, t, 0.06);
    L.humF.frequency.setTargetAtTime(300 + sp * 1500 + (boosting ? 1800 : 0), t, 0.08);
    L.humG.gain.setTargetAtTime(air ? 0.015 : 0.02 + sp * 0.05 + (boosting ? 0.04 : 0), t, 0.08);
    const drifting = p.drifting && !air;
    L.sizF.frequency.setTargetAtTime([2200, 2800, 3600, 4800][tier], t, 0.05);
    L.sizG.gain.setTargetAtTime(drifting ? 0.06 + tier * 0.025 : 0, t, drifting ? 0.03 : 0.06);
    // One-shots derived from state changes.
    const prev = this.prev;
    if (drifting && tier > (prev.tier || 0)) this.tierChime(tier, t);
    if (prev.air && !air) this.land(t, prev.airTime || 0);
    if (boosting && !prev.boosting) this.whoosh(t, 0.9);
    if (race?.phase === "countdown") {
      const n = Math.ceil(race.countdown);
      if (n !== prev.count && n <= 3 && n >= 1) this.beep(t);
      prev.count = n;
    }
    if (race?.course && race.length && race.phase !== "finished") {
      const lap = Math.floor((p.progress || 0) / race.length) + 1;
      if (race.course.laps > 1 && lap === race.course.laps && !this.finalLap) { this.finalLap = true; this.finalLapSting(t); }
    }
    prev.airTime = air ? (prev.airTime || 0) + 1 / 60 : 0;
    prev.tier = drifting ? tier : 0;
    prev.air = air;
    prev.boosting = boosting;
  }

  // ---------- one-shot FX ----------
  fxOut(pan = 0, rev = 0.2) {
    const g = this.context.createGain();
    g.connect(this.panned(this.fx, pan));
    if (rev) { const s = this.context.createGain(); s.gain.value = rev; g.connect(s).connect(this.fxReverbIn); }
    return g;
  }
  beep(t) {
    const out = this.fxOut(0, 0.3);
    this.fmBell(659, t, 0.32, out, 2, 1.2, 0.6);
    this.hit("bodhran", t, 0.6, out);
  }
  tierChime(tier, t) {
    const out = this.fxOut(0.1, 0.35), notes = [[1047], [1319, 1568], [1568, 2093, 2637]][tier - 1];
    notes.forEach((f, i) => this.fmBell(f, t + i * 0.045, 0.16, out, tier === 3 ? 5.1 : 3.5, 1.4, 0.6));
  }
  whoosh(t, v = 1) {
    const c = this.context, out = this.fxOut(0, 0.2), g = c.createGain(), bp = this.filter("bandpass", 300, 1.1);
    bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(3800, t + 0.35); bp.frequency.exponentialRampToValueAtTime(900, t + 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    this.noiseSrc(t, t + 0.9, bp).connect(g).connect(out);
    const og = c.createGain(), lp = this.filter("lowpass", 1400), o = this.osc("sawtooth", 140, t, t + 0.6, lp);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.4);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.12 * v, t + 0.05); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    lp.connect(og).connect(out);
  }
  land(t, airTime) {
    const out = this.fxOut(0, 0.1), v = Math.min(1, 0.4 + airTime), g = this.context.createGain();
    this.hit("bodhran", t, v, out);
    g.gain.setValueAtTime(0.25 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    this.noiseSrc(t, t + 0.3, this.filter("lowpass", 900)).connect(g).connect(out);
  }
  diceRattle(t, total = 1.0) {
    let x = 0, gap = 0.035;
    while (x < total) {
      const out = this.fxOut((Math.random() - 0.5) * 0.6, 0.12), g = this.context.createGain(), f = 1800 + Math.random() * 2600;
      g.gain.setValueAtTime(0.32 * (1 - (x / total) * 0.5), t + x); g.gain.exponentialRampToValueAtTime(0.0001, t + x + 0.025);
      this.noiseSrc(t + x, t + x + 0.03, this.filter("bandpass", f, 4)).connect(g).connect(out);
      this.fmBell(f * 0.5, t + x, 0.025, out, 1.7, 0.6, 0.05);
      x += gap * (0.7 + Math.random() * 0.6);
      gap *= 1.13;
    }
  }
  sadTrombone(t) {
    const out = this.fxOut(0, 0.25);
    [[311, 0.3], [294, 0.3], [277, 0.3], [262, 0.9]].reduce((at, [f, d]) => {
      const g = this.context.createGain(), lp = this.filter("lowpass", 500, 3), o = this.osc("sawtooth", f, at, at + d + 0.1, lp);
      if (d > 0.5) { const l = this.context.createOscillator(), lg = this.context.createGain(); l.frequency.value = 6; lg.gain.value = 10; l.connect(lg).connect(o.frequency); l.start(at); l.stop(at + d); }
      lp.frequency.setValueAtTime(350, at); lp.frequency.linearRampToValueAtTime(1500, at + 0.08); lp.frequency.linearRampToValueAtTime(500, at + d);
      lp.connect(g).connect(out);
      this.env(g, at, d, 0.28, 0.03, 0.1);
      return at + d;
    }, t);
  }
  fanfare(t, notes, v = 0.3) {
    const out = this.fxOut(0, 0.35), last = t + 0.09 * (notes.length - 1);
    notes.forEach((f, i) => this.brass([f, f * 1.5], t + i * 0.09, i === notes.length - 1 ? 0.8 : 0.12, v, out));
    this.hit("crash", last, 1, out);
    this.hit("taiko", last, 0.8, out);
    this.duckMusic(t, 1);
  }
  finalLapSting(t) {
    const out = this.fxOut(0, 0.35);
    [0, 0.12, 0.24].forEach((o, i) => this.brass([392 * Math.pow(2, (i * 2) / 12), 587 * Math.pow(2, (i * 2) / 12)], t + o, i === 2 ? 0.7 : 0.1, 0.3, out));
    this.hit("taiko", t + 0.24, 1, out);
    this.duckMusic(t, 1);
  }
  duckMusic(t, d = 0.8) {
    const m = this.music.gain, lvl = this.musicLevel();
    m.cancelScheduledValues(t); m.setValueAtTime(lvl, t); m.linearRampToValueAtTime(lvl * 0.45, t + 0.05); m.setTargetAtTime(lvl, t + d, 0.25);
  }
  // Ram's-horn (shofar) call for GO: a raw, nasal blast that scoops up, cracks to its fifth and wavers.
  horn(t) {
    const c = this.context, out = this.fxOut(0, 0.45), f0 = 207.65, end = t + 2.3, src = c.createGain();
    const oscs = [this.osc("sawtooth", f0, t, end, src, -9), this.osc("sawtooth", f0, t, end, src, 8), this.osc("square", f0, t, end, src)];
    for (const o of oscs) {
      const f = o.frequency;
      f.setValueAtTime(f0 * 0.78, t); f.exponentialRampToValueAtTime(f0, t + 0.16);
      f.setValueAtTime(f0, t + 0.6); f.exponentialRampToValueAtTime(f0 * 1.55, t + 0.68); f.exponentialRampToValueAtTime(f0 * 1.5, t + 0.8);
      f.setValueAtTime(f0 * 1.5, t + 1.62); f.exponentialRampToValueAtTime(f0 * 1.36, t + 2.05);
    }
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 6;
    lfo.connect(lg); oscs.forEach((o) => lg.connect(o.detune)); lfo.start(t); lfo.stop(end);
    const ws = c.createWaveShaper(), drive = c.createGain(), g = c.createGain();
    ws.curve = this.distCurve; drive.gain.value = 1.8;
    src.connect(this.filter("highpass", 170, 0.7)).connect(this.filter("peaking", 760, 2.4, 9)).connect(this.filter("peaking", 1850, 3, 6)).connect(drive).connect(ws).connect(this.filter("lowpass", 3400, 0.8)).connect(g).connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.34, t + 0.09); g.gain.linearRampToValueAtTime(0.3, t + 0.58);
    g.gain.linearRampToValueAtTime(0.16, t + 0.65); g.gain.linearRampToValueAtTime(0.38, t + 0.8); g.gain.setValueAtTime(0.36, t + 1.6); g.gain.linearRampToValueAtTime(0.0001, t + 2.15);
    const br = c.createGain();
    br.gain.setValueAtTime(0.0001, t); br.gain.linearRampToValueAtTime(0.05, t + 0.06); br.gain.setValueAtTime(0.05, t + 1.9); br.gain.linearRampToValueAtTime(0.0001, t + 2.15);
    this.noiseSrc(t, end, this.filter("bandpass", 1300, 1)).connect(br).connect(out);
    this.hit("taiko", t, 1, out); this.hit("taiko", t + 0.68, 0.8, out); this.hit("crash", t + 0.68, 0.9, out);
    this.duckMusic(t, 1.9);
  }
  spell(item, t) {
    const c = this.context, out = this.fxOut(0, 0.35), tones = SPELL_TONES[item] || [600];
    const sweep = (type, f0, f1, d, v, cut = 3000, q = 1) => {
      const g = c.createGain(), lp = this.filter("lowpass", cut, q), o = this.osc(type, f0, t, t + d + 0.15, lp);
      o.frequency.exponentialRampToValueAtTime(f1, t + d);
      lp.connect(g).connect(out);
      this.env(g, t, d, v, 0.01, 0.08);
      return o;
    };
    const nburst = (f, q, d, v, type = "bandpass") => {
      const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      this.noiseSrc(t, t + d, this.filter(type, f, q)).connect(g).connect(out);
    };
    switch (item) {
      case "Magic Missile":
        sweep("square", 300, 1400, 0.22, 0.14, 4000);
        tones.forEach((f, i) => this.fmBell(f, t + 0.05 + i * 0.04, 0.12, out, 2.01, 2.5, 0.35));
        break;
      case "Thunderwave":
        sweep("sine", 120, 48, 0.7, 0.6, 400);
        nburst(300, 0.5, 1.2, 0.5, "lowpass");
        nburst(2000, 0.7, 0.35, 0.25);
        this.hit("taiko", t, 1, out);
        break;
      case "Haste":
        this.whoosh(t, 1);
        tones.forEach((f, i) => this.pluck(hzMidi(f), t + i * 0.05, 0.4, out, true, 7000));
        break;
      case "Critical Surge":
        this.fanfare(t, tones, 0.32);
        break;
      case "Ward":
        this.choir(tones, t, 0.7, 0.4, out);
        tones.forEach((f, i) => this.fmBell(f * 2, t + i * 0.06, 0.09, out, 3.5, 1.2, 1.2));
        break;
      case "Blink":
        sweep("sine", 400, 3200, 0.12, 0.25, 8000).frequency.exponentialRampToValueAtTime(900, t + 0.2);
        nburst(6000, 2, 0.15, 0.15);
        break;
      case "Enlarge":
        sweep("sawtooth", 70, 220, 0.6, 0.3, 900, 4);
        this.hit("taiko", t + 0.45, 0.7, out);
        break;
      case "Reduce":
        sweep("square", 1800, 600, 0.35, 0.12, 5000);
        tones.forEach((f, i) => this.fmBell(f * 1.5, t + i * 0.05, 0.07, out, 2, 1, 0.25));
        break;
      case "Immovable Rod":
        this.fmBell(220, t, 0.32, out, 2.76, 6, 1.4);
        this.fmBell(147, t + 0.02, 0.2, out, 3.17, 4, 1.8);
        break;
      case "Grease": {
        const g = c.createGain(), bp = this.filter("bandpass", 400, 6), lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = 9; lg.gain.value = 300; lfo.connect(lg).connect(bp.frequency); lfo.start(t); lfo.stop(t + 0.6);
        this.noiseSrc(t, t + 0.6, bp).connect(g).connect(out);
        this.env(g, t, 0.45, 0.6, 0.02, 0.1);
        sweep("sine", 260, 90, 0.4, 0.2, 600);
        break;
      }
      case "Wild Magic":
        for (let i = 0; i < 9; i++) this.fmBell(220 * Math.pow(2, Math.floor(Math.random() * 30) / 12), t + i * 0.035, 0.08, out, 1 + Math.random() * 4, 3, 0.4);
        nburst(1200, 0.5, 0.5, 0.2);
        break;
      default:
        this.fmBell(600, t, 0.2, out);
    }
  }
  effect(kind, item, roll, at) {
    if (!this.context) return;
    const t = at ?? this.context.currentTime;
    if (kind === "go") return this.horn(t);
    if (kind === "cast") return this.spell(item, t);
    if (kind === "pickup") {
      const out = this.fxOut(0, 0.3);
      this.fmBell(1568, t, 0.16, out, 3.5, 1.2, 0.6);
      this.fmBell(2093, t + 0.06, 0.12, out, 3.5, 1.2, 0.7);
      this.diceRattle(t + 0.05, 1.0);
      return;
    }
    if (kind === "roll-result") {
      if (roll === 20) return this.fanfare(t, [392, 494, 587, 784], 0.32);
      if (roll === 1) return this.sadTrombone(t);
      const out = this.fxOut(0, 0.3), top = 523 * Math.pow(2, Math.min(1, (roll || 10) / 20));
      this.hit("bodhran", t, 0.5, out);
      [top / 1.5, top / 1.25, top].forEach((f, i) => this.fmBell(f, t + i * 0.06, 0.14, out, 3.5, 1.3, 0.6));
      return;
    }
    if (kind === "boost" || kind === "ramp") return this.whoosh(t, kind === "boost" ? 1 : 0.7);
    if (kind === "trick") {
      this.whoosh(t, 0.6);
      const out = this.fxOut(0, 0.3);
      [784, 988, 1175, 1568].forEach((f, i) => this.pluck(hzMidi(f), t + i * 0.05, 0.35, out, true, 7000));
      return;
    }
    if (kind === "jump") {
      const out = this.fxOut(0, 0.1), g = this.context.createGain();
      this.osc("sine", 220, t, t + 0.18, g).frequency.exponentialRampToValueAtTime(520, t + 0.12);
      g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      g.connect(out);
      return;
    }
    if (kind === "drift-start") {
      const out = this.fxOut(0, 0.05), g = this.context.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      this.noiseSrc(t, t + 0.3, this.filter("bandpass", 1400, 1.5)).connect(g).connect(out);
      this.hit("bodhran", t, 0.4, out);
      return;
    }
    if (kind === "drift-fail" || kind === "hit") {
      const out = this.fxOut(0, 0.15), g = this.context.createGain();
      this.hit(kind === "hit" ? "taiko" : "tom", t, 0.9, out);
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      this.noiseSrc(t, t + 0.32, this.filter("bandpass", 900, 0.8)).connect(g).connect(out);
      if (kind === "hit") this.fmBell(330, t, 0.12, out, 1.41, 5, 0.5);
      return;
    }
    if (kind === "save") {
      const out = this.fxOut(0, 0.3);
      this.fmBell(880, t, 0.14, out, 3.5, 1, 0.5);
      this.fmBell(1320, t + 0.05, 0.1, out, 3.5, 1, 0.5);
      return;
    }
    if (kind === "finish") return this.fanfare(t, [392, 494, 587, 784, 988], 0.3);
    if (kind === "click") {
      const out = this.fxOut(0, 0.06), g = this.context.createGain();
      g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      this.noiseSrc(t, t + 0.04, this.filter("bandpass", 2600, 3)).connect(g).connect(out);
      this.fmBell(880, t, 0.05, out, 2, 0.5, 0.08);
    }
  }

  // ---------- state ----------
  trackName() {
    return this.mode === "race" ? TRACKS[this.course]?.name : MENU_TRACK.name;
  }
  setMode(mode, course = this.course) {
    const changed = mode !== this.mode || course !== this.course;
    this.mode = mode;
    this.course = course;
    this.paused = false;
    if (changed) {
      this.step = 0;
      this.finalLap = false;
      this.prev = {};
      this.next = this.context ? this.context.currentTime + 0.12 : 0;
    }
    if (!this.context) return;
    const t = this.context.currentTime;
    if (changed) {
      // short fade-in so a song change never clicks
      const m = this.music.gain;
      m.cancelScheduledValues(t); m.setValueAtTime(0.0001, t); m.linearRampToValueAtTime(this.musicLevel(), t + 0.3);
    }
    for (const d of this.delays) d.delayTime.setTargetAtTime((60 / this.bpmNow()) * 0.75, t, 0.05);
    this.musicTone.frequency.setTargetAtTime(20000, t, 0.05);
    this.setBed();
  }
  // A fresh race (including restart) starts its song from the intro, not the final-lap tempo.
  newRace() {
    this.finalLap = false;
    this.prev = {};
    this.step = 0;
    if (this.context) this.next = this.context.currentTime + 0.12;
  }
  setPaused(value) {
    this.paused = value;
    if (!this.context) return;
    const t = this.context.currentTime;
    this.musicTone.frequency.setTargetAtTime(value ? 650 : 20000, t, 0.08);
    this.race.bus.gain.setTargetAtTime(value ? 0 : 1, t, 0.05);
  }
  // Renders music (plus optional effects) offline — used for preview files and tests.
  static async renderPreview(OfflineCtx, opts = {}) {
    return RallyAudio._render(OfflineCtx, opts);
  }
  static async _render(OfflineCtx, { mode = "race", course = "wildwood", seconds = 16, finalLap = false, effects = [], startBar = 0, solo = null, noMusic = false } = {}) {
    const sr = 44100, ctx = new OfflineCtx(2, sr * seconds, sr), a = new RallyAudio({ music: 80, sfx: 80 });
    a.init(ctx);
    if (solo) for (const [k, g] of Object.entries(a.ch)) if (!solo.includes(k)) g.gain.value = 0;
    a.setMode(mode, course);
    a.finalLap = finalLap;
    a.step = startBar * 16;
    a.next = 0.05;
    // Schedule in small chunks like the live game does (0.2 s look-ahead), so the graph never holds
    // more nodes than it would in real time.
    if (!noMusic) for (let t = 0; t < seconds - 0.25; t += 0.25) ctx.suspend(t).then(() => { a.scheduleUntil(t + 0.3); ctx.resume(); });
    for (const [time, kind, item, roll] of effects) a.effect(kind, item, roll, time);
    return ctx.startRendering();
  }
}
