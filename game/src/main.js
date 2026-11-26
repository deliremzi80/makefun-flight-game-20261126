/**
 * SkyFalcon 3D Flight Simulator - Main Application Entrypoint & Game Loop
 */

import { Aircraft } from './aircraft.js';
import { TacticalHUD } from './hud.js';
import { Renderer } from './renderer.js';
import { FlightAudio } from './audio.js';
import { InputManager } from './input.js';
import { stageShot } from './shots.js';

class FlightSimulatorApp {
  constructor() {
    this.glCanvas = document.getElementById('webgl-canvas');
    this.hudCanvas = document.getElementById('hud-canvas');
    this.hudCtx = this.hudCanvas.getContext('2d');

    this.renderer = new Renderer(this.glCanvas);
    this.hud = new TacticalHUD();
    this.aircraft = new Aircraft({ x: 0, y: 180, z: 0, speed: 190 });
    this.input = new InputManager();
    this.audio = new FlightAudio();

    this.rings = [];
    this.activeRingIndex = 0;
    this.score = 0;
    this.ringsCompleted = 0;

    this.lastTime = performance.now();
    this.isRunning = false;

    this.initRings();
    this.bindEvents();
    this.handleUrlParameters();
  }

  initRings() {
    // Slalom rings through canyon and over islands
    const ringWaypoints = [
      { x: 0, y: 190, z: -450 },
      { x: 120, y: 220, z: -950 },
      { x: 380, y: 240, z: -1500 },
      { x: 250, y: 180, z: -2100 },
      { x: -140, y: 160, z: -2700 },
      { x: -380, y: 210, z: -3300 },
      { x: -150, y: 260, z: -3900 },
      { x: 0, y: 140, z: -4500 },
    ];

    this.rings = ringWaypoints.map((pt, idx) => ({
      id: idx + 1,
      position: pt,
      radius: 24.0,
      cleared: false,
    }));
    this.activeRingIndex = 0;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resizeCanvases());
    this.resizeCanvases();

    const startBtn = document.getElementById('btn-start');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        this.audio.init();
        document.getElementById('modal-briefing')?.classList.add('hidden');
        this.start();
      });
    }

    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        this.audio.toggleMute();
      });
    }

    const camBtn = document.getElementById('btn-camera');
    if (camBtn) {
      camBtn.addEventListener('click', () => {
        this.aircraft.toggleCamera();
      });
    }
  }

  resizeCanvases() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.glCanvas.width = w;
    this.glCanvas.height = h;
    this.hudCanvas.width = w;
    this.hudCanvas.height = h;
  }

  handleUrlParameters() {
    const urlParams = new URLSearchParams(window.location.search);
    const shotName = urlParams.get('shot');

    if (shotName) {
      console.log(`[FlightSimulatorApp] Staging deterministic screenshot: "${shotName}"`);
      const world = {
        activeRing: this.rings[this.activeRingIndex],
        environment: {},
        runway: { position: { x: 0, y: 0, z: -200 } },
      };
      stageShot(shotName, this.aircraft, world);

      // Render one high-fidelity frame and signal completion
      this.renderFrame();
      window.__shotReady = true;
      console.log('[FlightSimulatorApp] Deterministic screenshot ready. window.__shotReady = true');
    } else {
      this.start();
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  loop(currentTime) {
    if (!this.isRunning) return;

    const dt = Math.min(0.1, (currentTime - this.lastTime) / 1000);
    this.lastTime = currentTime;

    // 1. Process flight inputs
    this.input.update();
    const ctrl = this.input.getInputs();
    this.aircraft.setControls(ctrl);

    // 2. Physics integration
    this.aircraft.update(dt);

    // 3. Audio synthesis update
    this.audio.update(this.aircraft);

    // 4. Slalom ring proximity and pass detection
    this.checkRingInteractions();

    // 5. Render WebGL 3D scene & 2D Avionics HUD
    this.renderFrame();

    // 6. Update HTML UI badges
    this.updateUI();

    requestAnimationFrame((t) => this.loop(t));
  }

  checkRingInteractions() {
    if (this.activeRingIndex >= this.rings.length) return;

    const activeRing = this.rings[this.activeRingIndex];
    const dx = this.aircraft.position.x - activeRing.position.x;
    const dy = this.aircraft.position.y - activeRing.position.y;
    const dz = this.aircraft.position.z - activeRing.position.z;
    const dist = Math.hypot(dx, dy, dz);

    // If jet is within ring radius and passes the ring plane
    if (dist < activeRing.radius * 1.5 && Math.abs(dz) < 18) {
      if (!activeRing.cleared) {
        activeRing.cleared = true;
        this.ringsCompleted++;
        this.score += 500;
        this.audio.playRingChime();
        this.showRingNotification(`WAYPOINT ${activeRing.id} CLEARED! +500 PTS`);
        this.activeRingIndex++;
      }
    }
  }

  showRingNotification(msg) {
    const notifyEl = document.getElementById('ring-notification');
    if (notifyEl) {
      notifyEl.textContent = msg;
      notifyEl.classList.add('visible');
      clearTimeout(this._notifyTimeout);
      this._notifyTimeout = setTimeout(() => {
        notifyEl.classList.remove('visible');
      }, 2200);
    }
  }

  updateUI() {
    const scoreVal = document.getElementById('val-score');
    if (scoreVal) scoreVal.textContent = String(this.score).padStart(5, '0');

    const ringVal = document.getElementById('val-rings');
    if (ringVal) ringVal.textContent = `${this.ringsCompleted} / ${this.rings.length}`;
  }

  renderFrame() {
    const activeRing = this.rings[this.activeRingIndex] || null;

    // 3D Scene WebGL render
    this.renderer.render(this.aircraft, this.rings);

    // 2D Tactical HUD overlay render
    this.hudCtx.clearRect(0, 0, this.hudCanvas.width, this.hudCanvas.height);
    this.hud.render(this.hudCtx, this.aircraft, activeRing);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.flightApp = new FlightSimulatorApp();
});

export default FlightSimulatorApp;
