/** Tiny WebAudio SFX player with a synth fallback if a file will not decode. */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.master = null;
    this.musicMaster = null;
    this.musicVolume = 0.65;
    this.sfxVolume = 0.75;
    this.musicMuted = false;
    this.sfxMuted = false;
    this.ready = false;
    this.musicTimer = null;
    this.musicNode = null;
    this.musicProfile = null;
    this.musicStep = 0;
    this.musicNextTime = 0;
    this.musicPaused = false;
    this.pendingBiome = null;
    // 'rock' or 'calm': every level is played in the chosen flavour.
    this.musicStyle = 'rock';
    this.currentBiome = null;
    this.currentStage = 0;
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.sfxMuted ? 0 : this.sfxVolume;
    this.master.connect(this.ctx.destination);
    this.musicMaster = this.ctx.createGain();
    this.musicMaster.gain.value = this.musicMuted ? 0 : this.musicVolume;
    this.musicMaster.connect(this.ctx.destination);

    const load = async (name, url) => {
      try {
        const res = await fetch(url);
        const data = await res.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(data);
      } catch {
        /* fall back to synth */
      }
    };
    await Promise.all([
      load('coin', '/assets/coin-chime.mp3'),
      load('jump', '/assets/jump-boing.mp3'),
    ]);
    this.ready = true;
    if (this.pendingBiome && !this.musicPaused) {
      this.playBiomeMusic(this.pendingBiome.biome, this.pendingBiome.stage);
    }
  }

  resume() {
    this.ctx?.resume?.();
  }

  /** Independent persistent mix controls for soundtrack and effects. */
  setMusicVolume(value) {
    this.musicVolume = Math.max(0, Math.min(1, Number(value) || 0));
    if (this.musicMaster && this.ctx) this.musicMaster.gain.setTargetAtTime(this.musicMuted ? 0 : this.musicVolume, this.ctx.currentTime, 0.04);
    return this.musicVolume;
  }

  setSfxVolume(value) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(value) || 0));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.sfxMuted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.04);
    return this.sfxVolume;
  }

  setMusicMuted(muted) {
    this.musicMuted = !!muted;
    if (this.musicMaster && this.ctx) this.musicMaster.gain.setTargetAtTime(this.musicMuted ? 0 : this.musicVolume, this.ctx.currentTime, 0.04);
    return this.musicMuted;
  }

  setSfxMuted(muted) {
    this.sfxMuted = !!muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.sfxMuted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.04);
    return this.sfxMuted;
  }

  /** Switch every level's soundtrack between the rock and calm arrangements. */
  setMusicStyle(style = 'rock') {
    const next = style === 'calm' ? 'calm' : 'rock';
    if (next === this.musicStyle) return next;
    this.musicStyle = next;
    // Only restart a soundtrack that is actually playing right now.
    if (this.ctx && this.currentBiome && this.musicProfile) {
      const wasPaused = this.musicPaused;
      this.musicProfile = null;
      this.playBiomeMusic(this.currentBiome, this.currentStage);
      if (wasPaused) this.pauseMusic();
    }
    return next;
  }

  playBiomeMusic(biome, stage = 0) {
    if (!biome) return;
    this.currentBiome = biome;
    this.currentStage = stage;
    this.pendingBiome = { biome, stage };
    if (!this.ctx) return;
    const profile = this.musicProfileFor(biome, stage);
    if (this.musicProfile?.id === profile.id && this.musicTimer) return;

    this.clearMusicTimer();
    this.musicProfile = profile;
    this.musicPaused = false;
    this.musicStep = 0;
    this.musicNextTime = this.ctx.currentTime + 0.12;
    const previous = this.musicNode;
    const song = this.ctx.createGain();
    song.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    song.gain.linearRampToValueAtTime(0.28, this.ctx.currentTime + 1.4);
    song.connect(this.musicMaster);
    this.musicNode = song;
    if (previous) {
      previous.gain.cancelScheduledValues(this.ctx.currentTime);
      previous.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.35);
      window.setTimeout(() => previous.disconnect(), 1800);
    }
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 75);
  }

  musicProfileFor(biome, stage) {
    let hash = 0;
    for (const char of biome.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    hash = (hash + stage * 7919) >>> 0;
    const rock = this.musicStyle !== 'calm';
    const progressions = rock
      ? [
          [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]],
          [[0, 7, 12], [5, 10, 14], [8, 12, 15], [3, 7, 10]],
          [[0, 3, 7], [0, 3, 7], [5, 8, 12], [7, 10, 14]],
        ]
      : [
          [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
          [[0, 4, 7], [5, 9, 12], [7, 11, 14], [7, 11, 14]],
          [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]],
        ];
    return {
      id: `${biome.id}:${stage}:${this.musicStyle}`,
      style: this.musicStyle,
      root: (rock ? 40 : 48) + (hash % 12),
      bpm: rock ? 122 + (hash % 20) : 72 + (hash % 15),
      progression: progressions[hash % progressions.length],
      melodyOffset: (hash >>> 4) % 5,
      bassRegister: rock ? -12 : 12 * ((hash >>> 6) % 3 - 1),
    };
  }

  scheduleMusic() {
    if (!this.ctx || !this.musicNode || !this.musicProfile || this.musicPaused) return;
    const horizon = this.ctx.currentTime + 0.18;
    const profile = this.musicProfile;
    const song = this.musicNode;
    const eighth = 60 / profile.bpm / 2;
    while (this.musicNextTime < horizon) {
      this.scheduleMusicStep(profile, song, this.musicStep, this.musicNextTime, eighth);
      this.musicStep++;
      this.musicNextTime += eighth;
    }
  }

  scheduleMusicStep(profile, output, step, time, eighth) {
    if (profile.style === 'rock') {
      this.scheduleRockStep(profile, output, step, time, eighth);
      return;
    }
    const stepInBar = step % 8;
    const bar = Math.floor(step / 8) % 4;
    const chord = profile.progression[bar];
    if (stepInBar === 0) {
      for (const interval of chord) {
        this.playMusicNote(output, this.midiFrequency(profile.root + interval + 12), time, eighth * 7.6, 'triangle', 0.022, 1250);
      }
    }

    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    const melodyIndex = (stepInBar * 2 + bar + profile.melodyOffset) % scale.length;
    if (stepInBar !== 7 && (stepInBar % 2 === 0 || (bar + stepInBar) % 3 === 0)) {
      const note = profile.root + 24 + scale[melodyIndex];
      this.playMusicNote(output, this.midiFrequency(note), time, eighth * 1.7, 'triangle', 0.043, 2100);
    }

    if (stepInBar % 2 === 0) {
      const beat = stepInBar / 2;
      this.playMusicNote(output, this.midiFrequency(profile.root + chord[0] + profile.bassRegister), time, eighth * 1.8, 'triangle', 0.055, 520);
      if (beat === 0) this.playDrum(output, time, 'kick', 0.08);
      if (beat === 2) this.playDrum(output, time, 'snare', 0.035);
    }
    this.playDrum(output, time, 'hat', 0.009);
  }

  /** One bar of the rock arrangement: chugging power chords, lead, backbeat. */
  scheduleRockStep(profile, output, step, time, eighth) {
    const stepInBar = step % 8;
    const bar = Math.floor(step / 8) % 4;
    const chord = profile.progression[bar];
    if (stepInBar !== 6 || bar % 2 === 1) {
      this.playRockNote(output, this.midiFrequency(profile.root + 12 + chord[0]), time, eighth * 0.85, 0.05, 2400);
      this.playRockNote(output, this.midiFrequency(profile.root + 12 + chord[0] + 7), time, eighth * 0.85, 0.038, 2600);
    }
    if (stepInBar === 0 || stepInBar === 4) {
      const scale = [0, 3, 5, 7, 10, 12];
      const lead = scale[(bar * 2 + stepInBar / 4 + profile.melodyOffset) % scale.length];
      this.playRockNote(output, this.midiFrequency(profile.root + 24 + lead), time, eighth * 3.4, 0.036, 4200);
    }
    if (stepInBar % 2 === 0) {
      this.playMusicNote(output, this.midiFrequency(profile.root + chord[0] - 12), time, eighth * 1.6, 'sawtooth', 0.05, 460);
      this.playDrum(output, time, 'kick', 0.1);
    }
    if (stepInBar === 2 || stepInBar === 6) this.playDrum(output, time, 'snare', 0.075);
    if (stepInBar % 2 === 1) this.playDrum(output, time, 'hat', 0.018);
  }

  /** Detuned sawtooth through a distortion shaper: an electric guitar-ish voice. */
  playRockNote(output, frequency, start, duration, volume, cutoff = 2600) {
    if (!this.ctx || start + duration <= this.ctx.currentTime) return;
    const filter = this.ctx.createBiquadFilter();
    const shaper = this.ctx.createWaveShaper();
    const envelope = this.ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    filter.Q.value = 4;
    shaper.curve = this.distortionCurve(22);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    envelope.gain.setTargetAtTime(0.0001, start + Math.max(0.03, duration * 0.4), Math.max(0.03, duration * 0.3));
    filter.connect(shaper).connect(envelope).connect(output);
    for (const detune of [-8, 8]) {
      const oscillator = this.ctx.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.detune.setValueAtTime(detune, start);
      oscillator.connect(filter);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    }
  }

  distortionCurve(amount = 22) {
    if (this.curve && this.curveAmount === amount) return this.curve;
    const samples = 1024;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * Math.PI) / (180 * (Math.PI + amount * Math.abs(x)));
    }
    this.curve = curve;
    this.curveAmount = amount;
    return curve;
  }

  midiFrequency(note) {
    return 440 * 2 ** ((note - 69) / 12);
  }

  playMusicNote(output, frequency, start, duration, type, volume, cutoff) {
    if (!this.ctx || start + duration <= this.ctx.currentTime) return;
    const oscillator = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const envelope = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    envelope.gain.setTargetAtTime(0.0001, start + Math.max(0.04, duration * 0.45), Math.max(0.04, duration * 0.22));
    oscillator.connect(filter).connect(envelope).connect(output);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  playDrum(output, start, kind, volume) {
    if (!this.ctx || start <= this.ctx.currentTime) return;
    if (kind === 'kick') {
      const oscillator = this.ctx.createOscillator();
      const envelope = this.ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(105, start);
      oscillator.frequency.exponentialRampToValueAtTime(48, start + 0.14);
      envelope.gain.setValueAtTime(volume, start);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      oscillator.connect(envelope).connect(output);
      oscillator.start(start);
      oscillator.stop(start + 0.2);
      return;
    }
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * 0.045));
    const noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const envelope = this.ctx.createGain();
    source.buffer = noise;
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.setValueAtTime(kind === 'hat' ? 6500 : 2100, start);
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + (kind === 'hat' ? 0.045 : 0.11));
    source.connect(filter).connect(envelope).connect(output);
    source.start(start);
    source.stop(start + 0.12);
  }

  clearMusicTimer() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  pauseMusic() {
    if (!this.ctx || this.musicPaused) return;
    this.musicPaused = true;
    this.clearMusicTimer();
    this.musicNode?.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
  }

  resumeMusic() {
    if (!this.ctx || !this.musicProfile || !this.musicPaused) return;
    this.musicPaused = false;
    this.ctx.resume();
    this.musicNextTime = this.ctx.currentTime + 0.12;
    this.musicNode?.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.25);
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 75);
  }

  stopMusic() {
    this.clearMusicTimer();
    this.musicPaused = true;
    this.pendingBiome = null;
    this.musicProfile = null;
    if (this.ctx && this.musicNode) {
      const node = this.musicNode;
      node.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      window.setTimeout(() => node.disconnect(), 1500);
      this.musicNode = null;
    }
  }

  play(name, { rate = 1, gain = 1 } = {}) {
    if (!this.ctx) return;
    const buffer = this.buffers[name];
    if (!buffer) {
      this.synth(name, rate);
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start();
  }

  synth(name, rate = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const presets = {
      coin: { wave: 'triangle', from: 880, to: 1936, duration: 0.2, volume: 0.2, cutoff: 4200 },
      jump: { wave: 'sine', from: 320, to: 144, duration: 0.24, volume: 0.18, cutoff: 1800 },
      roll: { wave: 'sawtooth', from: 180, to: 620, duration: 0.32, volume: 0.13, cutoff: 1100 },
      dash: { wave: 'sawtooth', from: 720, to: 150, duration: 0.2, volume: 0.16, cutoff: 2400 },
      spin: { wave: 'triangle', from: 260, to: 1040, duration: 0.28, volume: 0.14, cutoff: 3000 },
      bounce: { wave: 'sine', from: 130, to: 780, duration: 0.34, volume: 0.19, cutoff: 2200 },
      crash: { wave: 'triangle', from: 190, to: 48, duration: 0.42, volume: 0.22, cutoff: 900 },
    };
    const sound = presets[name] || presets.jump;
    osc.type = sound.wave;
    osc.frequency.setValueAtTime(sound.from * rate, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, sound.to * rate), now + sound.duration);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(sound.cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, sound.cutoff * 0.35), now + sound.duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(sound.volume, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + sound.duration);
    osc.connect(filter).connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + sound.duration + 0.02);
  }
}
