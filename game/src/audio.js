/**
 * Procedural Web Audio API Flight Sound Synthesizer
 * Synthesizes jet turbine pink/white noise, engine whine, afterburner rumble,
 * aerodynamic wind rush, waypoint chime chords, and stall warning tones without audio files.
 */

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.isMuted = false;

    // Audio nodes
    this.masterGain = null;
    this.engineGain = null;
    this.whineOsc = null;
    this.whineGain = null;
    this.noiseNode = null;
    this.noiseFilter = null;
    this.afterburnerGain = null;
    this.afterburnerFilter = null;
    this.windGain = null;
    this.windFilter = null;

    this.stallOsc = null;
    this.stallGain = null;
    this.lastStallTime = 0;
  }

  init() {
    if (this.initialized) return;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();

      // Master output
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // 1. Procedural Turbine Noise (Pink/White noise generator buffer)
      this.setupTurbineNoise();

      // 2. High-RPM Compressor Whine Oscillator
      this.setupEngineWhine();

      // 3. Afterburner Deep Rumble Sub-bass
      this.setupAfterburnerRumble();

      // 4. Aerodynamic Slipstream Wind Hiss
      this.setupWindHiss();

      this.initialized = true;
      console.log('[FlightAudio] Procedural Web Audio Engine Initialized');
    } catch (e) {
      console.warn('[FlightAudio] Web Audio initialization deferred or unsupported:', e.message);
    }
  }

  createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 2.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // 3-pole pinking filter approximation
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      data[i] = (b0 + b1 + b2 + white * 0.1) * 0.28;
    }
    return buffer;
  }

  setupTurbineNoise() {
    const noiseBuffer = this.createNoiseBuffer();
    this.noiseNode = this.ctx.createBufferSource();
    this.noiseNode.buffer = noiseBuffer;
    this.noiseNode.loop = true;

    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = 'lowpass';
    this.noiseFilter.frequency.setValueAtTime(380, this.ctx.currentTime);
    this.noiseFilter.Q.setValueAtTime(2.2, this.ctx.currentTime);

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.setValueAtTime(0.35, this.ctx.currentTime);

    this.noiseNode.connect(this.noiseFilter);
    this.noiseFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.noiseNode.start(0);
  }

  setupEngineWhine() {
    this.whineOsc = this.ctx.createOscillator();
    this.whineOsc.type = 'sawtooth';
    this.whineOsc.frequency.setValueAtTime(620, this.ctx.currentTime);

    const whineFilter = this.ctx.createBiquadFilter();
    whineFilter.type = 'bandpass';
    whineFilter.frequency.setValueAtTime(800, this.ctx.currentTime);
    whineFilter.Q.setValueAtTime(3.8, this.ctx.currentTime);

    this.whineGain = this.ctx.createGain();
    this.whineGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    this.whineOsc.connect(whineFilter);
    whineFilter.connect(this.whineGain);
    this.whineGain.connect(this.masterGain);
    this.whineOsc.start(0);
  }

  setupAfterburnerRumble() {
    const abBuffer = this.createNoiseBuffer();
    const abSource = this.ctx.createBufferSource();
    abSource.buffer = abBuffer;
    abSource.loop = true;

    this.afterburnerFilter = this.ctx.createBiquadFilter();
    this.afterburnerFilter.type = 'lowpass';
    this.afterburnerFilter.frequency.setValueAtTime(140, this.ctx.currentTime);
    this.afterburnerFilter.Q.setValueAtTime(4.5, this.ctx.currentTime);

    this.afterburnerGain = this.ctx.createGain();
    this.afterburnerGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    abSource.connect(this.afterburnerFilter);
    this.afterburnerFilter.connect(this.afterburnerGain);
    this.afterburnerGain.connect(this.masterGain);
    abSource.start(0);
  }

  setupWindHiss() {
    const windBuffer = this.createNoiseBuffer();
    const windSource = this.ctx.createBufferSource();
    windSource.buffer = windBuffer;
    windSource.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'highpass';
    this.windFilter.frequency.setValueAtTime(1200, this.ctx.currentTime);

    this.windGain = this.ctx.createGain();
    this.windGain.gain.setValueAtTime(0.12, this.ctx.currentTime);

    windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSource.start(0);
  }

  /**
   * Continuous acoustic frame modulation
   */
  update(aircraft) {
    if (!this.initialized || this.isMuted) return;

    const t = this.ctx.currentTime;
    const throttle = aircraft.throttle !== undefined ? aircraft.throttle : 0.8;
    const speed = aircraft.speed !== undefined ? aircraft.speed : 180;
    const isAfterburner = !!(aircraft.afterburner || throttle > 1.0);

    // 1. Modulate engine noise filter cutoff and volume
    const engineFreq = 220 + throttle * 750;
    this.noiseFilter.frequency.setTargetAtTime(engineFreq, t, 0.1);
    this.engineGain.gain.setTargetAtTime(0.18 + throttle * 0.28, t, 0.1);

    // 2. Modulate high-pitch compressor whine
    const whineFreq = 480 + throttle * 1400;
    this.whineOsc.frequency.setTargetAtTime(whineFreq, t, 0.15);
    this.whineGain.gain.setTargetAtTime(0.03 + throttle * 0.1, t, 0.1);

    // 3. Modulate Afterburner rumble
    if (isAfterburner) {
      this.afterburnerGain.gain.setTargetAtTime(0.65, t, 0.08);
      this.afterburnerFilter.frequency.setTargetAtTime(160 + (throttle - 1.0) * 120, t, 0.1);
    } else {
      this.afterburnerGain.gain.setTargetAtTime(0.0, t, 0.18);
    }

    // 4. Modulate dynamic wind hiss with airspeed
    const windLevel = Math.min(0.5, (speed / 380) * 0.42);
    this.windGain.gain.setTargetAtTime(windLevel, t, 0.1);
    this.windFilter.frequency.setTargetAtTime(800 + (speed / 400) * 2200, t, 0.15);

    // 5. Stall warning audio alert
    if (aircraft.isStalling && t - this.lastStallTime > 0.45) {
      this.playStallBeep();
      this.lastStallTime = t;
    }
  }

  playRingChime() {
    if (!this.initialized || this.isMuted) return;

    // Harmonic arpeggio chord: F#5 (740Hz), A#5 (932Hz), C#6 (1108Hz), F#6 (1480Hz)
    const freqs = [739.99, 932.33, 1108.73, 1479.98];
    const now = this.ctx.currentTime;

    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);

      gain.gain.setValueAtTime(0.0, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.24, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.75);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.8);
    });
  }

  playStallBeep() {
    if (!this.initialized || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now); // A5 alerting tone

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.75, this.ctx.currentTime);
    }
    return this.isMuted;
  }
}

export default FlightAudio;
