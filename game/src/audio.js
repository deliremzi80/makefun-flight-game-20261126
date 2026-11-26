// SkyFalcon 3D - audio.js
// Procedural Web Audio API Sound Synthesizer (No external audio files needed)

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engineGain = null;
    this.afterburnerGain = null;
    this.windGain = null;
    this.warningGain = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();

      // Master output
      const master = this.ctx.createGain();
      master.gain.value = 0.75;
      master.connect(this.ctx.destination);

      // 1. Jet Engine Turbine (Filtered Noise + Harmonics)
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        output[i] = (b0 + b1 + b2) * 0.15;
      }

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'bandpass';
      this.engineFilter.frequency.value = 450;
      this.engineFilter.Q.value = 2.5;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.12;

      noiseSource.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(master);
      noiseSource.start();

      // 2. Jet Whine (High frequency sine oscillator)
      this.whineOsc = this.ctx.createOscillator();
      this.whineOsc.type = 'sawtooth';
      this.whineOsc.frequency.value = 850;

      this.whineFilter = this.ctx.createBiquadFilter();
      this.whineFilter.type = 'lowpass';
      this.whineFilter.frequency.value = 1200;

      this.whineGain = this.ctx.createGain();
      this.whineGain.gain.value = 0.04;

      this.whineOsc.connect(this.whineFilter);
      this.whineFilter.connect(this.whineGain);
      this.whineGain.connect(master);
      this.whineOsc.start();

      // 3. Afterburner Rumble (Sub-bass rumble)
      this.afterburnerOsc = this.ctx.createOscillator();
      this.afterburnerOsc.type = 'triangle';
      this.afterburnerOsc.frequency.value = 55;

      this.afterburnerGain = this.ctx.createGain();
      this.afterburnerGain.gain.value = 0.0;

      this.afterburnerOsc.connect(this.afterburnerGain);
      this.afterburnerGain.connect(master);
      this.afterburnerOsc.start();

      // 4. Wind Rush (High speed hiss)
      const windSource = this.ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'highpass';
      this.windFilter.frequency.value = 800;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.02;

      windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(master);
      windSource.start();

      this.initialized = true;
    } catch {
      // Audio context may require user gesture
    }
  }

  update(throttle, speedKnots, afterburnerActive, isStalling) {
    if (!this.initialized || !this.ctx || !this.enabled) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const t = this.ctx.currentTime;

    // Adjust engine sound based on throttle
    const normThrottle = Math.max(0.1, Math.min(1.0, throttle));
    this.engineFilter.frequency.setTargetAtTime(300 + normThrottle * 1200, t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.08 + normThrottle * 0.25, t, 0.05);
    this.whineOsc.frequency.setTargetAtTime(600 + normThrottle * 1600, t, 0.05);

    // Afterburner rumble
    const abGain = afterburnerActive ? 0.35 : 0.0;
    this.afterburnerGain.gain.setTargetAtTime(abGain, t, 0.04);

    // Wind speed
    const normSpeed = Math.min(1.0, speedKnots / 600);
    this.windGain.gain.setTargetAtTime(normSpeed * 0.22, t, 0.08);
    this.windFilter.frequency.setTargetAtTime(600 + normSpeed * 2000, t, 0.08);

    // Stall warning beep
    if (isStalling && Math.floor(t * 4) % 2 === 0) {
      this.playBeep(880, 0.1, 0.15);
    }
  }

  playRingChime() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.50]; // C-E-G-C major chord
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);

      gain.gain.setValueAtTime(0.2, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.55);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.6);
    });
  }

  playBeep(freq = 750, duration = 0.12, vol = 0.2) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.ctx) {
      if (this.enabled) this.ctx.resume();
      else this.ctx.suspend();
    }
    return this.enabled;
  }
}
