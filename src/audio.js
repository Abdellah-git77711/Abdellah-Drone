// All sounds are synthesized at runtime with Web Audio API.
// No external .wav/.mp3 files are required.

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
  }

  // Must be called from a user gesture (mobile browsers)
  async init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.ctx.destination);

    // For recording
    this.recordDest = this.ctx.createMediaStreamDestination();
    this.master.connect(this.recordDest);

    // ── Drone motor hum ────────────────────────────────
    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 90;
    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'square';
    this.droneOsc2.frequency.value = 91;

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 500;
    this.droneFilter.Q.value = 2;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain).connect(this.master);

    this.droneOsc1.start();
    this.droneOsc2.start();

    // ── Wind noise ─────────────────────────────────────
    this.noiseBuffer = this._makeNoise(2.0);
    this.windSrc = this.ctx.createBufferSource();
    this.windSrc.buffer = this.noiseBuffer;
    this.windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 400;
    this.windFilter.Q.value = 0.8;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;

    this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.windSrc.start();

    // ── Water ambience (low rumble) ────────────────────
    this.waterSrc = this.ctx.createBufferSource();
    this.waterSrc.buffer = this.noiseBuffer;
    this.waterSrc.loop = true;
    this.waterFilter = this.ctx.createBiquadFilter();
    this.waterFilter.type = 'lowpass';
    this.waterFilter.frequency.value = 300;
    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.02;
    this.waterSrc.connect(this.waterFilter).connect(this.waterGain).connect(this.master);
    this.waterSrc.start();

    this.ready = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _makeNoise(duration) {
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * duration), sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // throttle: -1..1, speed: m/s
  update(throttle, speed) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const mag = Math.min(Math.abs(throttle), 1);

    // Motor pitch & volume
    const freq = 90 + mag * 160;
    this.droneOsc1.frequency.setTargetAtTime(freq, t, 0.08);
    this.droneOsc2.frequency.setTargetAtTime(freq * 1.01, t, 0.08);

    const vol = 0.03 + mag * 0.09;
    this.droneGain.gain.setTargetAtTime(vol, t, 0.1);
    this.droneFilter.frequency.setTargetAtTime(400 + mag * 1400, t, 0.1);

    // Wind by speed
    const wvol = Math.min(speed * 0.008, 0.2);
    this.windGain.gain.setTargetAtTime(wvol, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(300 + speed * 25, t, 0.15);
  }

  // Impact / crash sound
  impact(strength = 1) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(200, now + 0.3);

    const gain = this.ctx.createGain();
    const peak = Math.min(strength, 1) * 0.5;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    src.connect(filter).connect(gain).connect(this.master);
    src.start(now);
    src.stop(now + 0.4);

    // Low "thud" body
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(peak * 0.8, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(og).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  // Camera shutter / UI click
  click() {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Get a MediaStream of audio for combining with video
  getAudioStream() {
    return this.recordDest ? this.recordDest.stream : null;
  }
}