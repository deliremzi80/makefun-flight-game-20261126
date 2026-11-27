/**
 * SkyFalcon 3D - Main Game Engine, Mission Controller & 3D WebGL Renderer
 */

import Aircraft, { Vec3 } from './aircraft.js';
import { World, SORTIE_TYPES } from './world.js';
import TacticalHUD from './hud.js';
import { stageShot } from './shots.js';

class FlightAudioEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.afterburnerNoise = null;
    this.afterburnerGain = null;
    this.stallOsc = null;
    this.stallGain = null;
    this.retardantGain = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();

      // Jet Engine Turbine Oscillator
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setValueAtTime(110, this.ctx.currentTime);

      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.setValueAtTime(380, this.ctx.currentTime);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();

      // Afterburner Noise Generator (Low rumble)
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      this.afterburnerNoise = this.ctx.createBufferSource();
      this.afterburnerNoise.buffer = noiseBuffer;
      this.afterburnerNoise.loop = true;

      const abFilter = this.ctx.createBiquadFilter();
      abFilter.type = 'bandpass';
      abFilter.frequency.setValueAtTime(180, this.ctx.currentTime);
      abFilter.Q.setValueAtTime(1.2, this.ctx.currentTime);

      this.afterburnerGain = this.ctx.createGain();
      this.afterburnerGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

      this.afterburnerNoise.connect(abFilter);
      abFilter.connect(this.afterburnerGain);
      this.afterburnerGain.connect(this.ctx.destination);
      this.afterburnerNoise.start();

      // Stall Warning Buzzer
      this.stallOsc = this.ctx.createOscillator();
      this.stallOsc.type = 'square';
      this.stallOsc.frequency.setValueAtTime(800, this.ctx.currentTime);
      this.stallGain = this.ctx.createGain();
      this.stallGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
      this.stallOsc.connect(this.stallGain);
      this.stallGain.connect(this.ctx.destination);
      this.stallOsc.start();

      this.initialized = true;
    } catch (e) {
      console.warn('AudioContext not allowed or not supported yet:', e);
    }
  }

  update(aircraft) {
    if (!this.initialized || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const t = this.ctx.currentTime;
    // Throttle modulates pitch and volume
    const baseFreq = 100 + aircraft.throttle * 140;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.05);

    const engVol = aircraft.isFlameout ? 0.0 : 0.04 + (aircraft.throttle / 1.5) * 0.12;
    this.engineGain.gain.setTargetAtTime(engVol, t, 0.05);

    // Afterburner rumble
    const abVol = aircraft.afterburner && !aircraft.isFlameout ? 0.22 : 0.0;
    this.afterburnerGain.gain.setTargetAtTime(abVol, t, 0.05);

    // Stall warning horn when AoA exceeds stall limit
    const isStalling = Math.abs(aircraft.aoaDeg) >= aircraft.stallAoADeg && aircraft.indicatedAirspeedKnots > 60;
    const stallVol = isStalling ? 0.15 : 0.0;
    this.stallGain.gain.setTargetAtTime(stallVol, t, 0.05);
  }
}

class SkyFalconGame {
  constructor() {
    this.glCanvas = document.getElementById('gl-canvas');
    this.hudCanvas = document.getElementById('hud-canvas');

    this.aircraft = new Aircraft();
    this.world = new World(SORTIE_TYPES.CANYON_SLALOM);
    this.hud = new TacticalHUD(this.hudCanvas);
    this.audio = new FlightAudioEngine();

    this.keys = {};
    this.missionStartTime = Date.now();
    this.isMissionCompleted = false;
    this.lastTime = performance.now();

    // 3D Scene components
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.jetMesh = null;
    this.carrierMesh = null;
    this.ringMeshes = [];
    this.fireMeshes = [];
    this.abFlameMesh = null;
    this.terrainMesh = null;

    this.initRenderer();
    this.setupInputs();
    this.setupUI();
    this.parseQueryParams();

    // Start Animation Loop
    requestAnimationFrame(this.loop.bind(this));
  }

  initRenderer() {
    if (typeof THREE === 'undefined') {
      console.warn('Three.js not loaded, running headless HUD simulation');
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7da4d4);
    this.scene.fog = new THREE.FogExp2(0x8faecd, 0.00018);

    this.camera = new THREE.PerspectiveCamera(65, w / h, 0.5, 25000);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.glCanvas, antialias: true, alpha: false });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    // Environmental Lights
    const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x334433, 0.7);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffaed, 1.2);
    dirLight.position.set(1200, 2400, 1600);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    // Build 3D Entities
    this.buildTerrain();
    this.buildAircraftModel();
    this.buildCarrierModel();
    this.buildSortieObjects();

    window.addEventListener('resize', () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    });
  }

  buildTerrain() {
    const size = 16000;
    const segs = 128;
    const geom = new THREE.PlaneGeometry(size, size, segs, segs);
    geom.rotateX(-Math.PI / 2);

    const posAttr = geom.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = this.world.getElevationAt(vx, vz);
      posAttr.setY(i, vy);
    }
    geom.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      color: 0x3d5a36,
      wireframe: false,
      flatShading: true
    });
    this.terrainMesh = new THREE.Mesh(geom, mat);
    this.scene.add(this.terrainMesh);

    // Ocean Surface Plane
    const oceanGeom = new THREE.PlaneGeometry(size * 1.5, size * 1.5);
    oceanGeom.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshPhongMaterial({
      color: 0x1b3b5a,
      shininess: 90,
      specular: 0x6688aa,
      transparent: true,
      opacity: 0.88
    });
    const oceanMesh = new THREE.Mesh(oceanGeom, oceanMat);
    oceanMesh.position.y = 1.0;
    this.scene.add(oceanMesh);
  }

  buildAircraftModel() {
    this.jetMesh = new THREE.Group();

    // Fuselage
    const fuseGeom = new THREE.ConeGeometry(1.4, 15, 12);
    fuseGeom.rotateX(Math.PI / 2);
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.75 });
    const fuselage = new THREE.Mesh(fuseGeom, fuseMat);
    this.jetMesh.add(fuselage);

    // Cockpit Canopy Glass
    const canopyGeom = new THREE.SphereGeometry(1.0, 16, 12);
    canopyGeom.scale(0.8, 0.9, 2.6);
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffaa00,
      transmission: 0.6,
      opacity: 0.9,
      transparent: true,
      roughness: 0.1
    });
    const canopy = new THREE.Mesh(canopyGeom, canopyMat);
    canopy.position.set(0, 0.9, 1.8);
    this.jetMesh.add(canopy);

    // Delta / Swept Wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 2.0);
    wingShape.lineTo(4.8, -3.5);
    wingShape.lineTo(4.4, -4.5);
    wingShape.lineTo(0, -2.5);
    wingShape.lineTo(-4.4, -4.5);
    wingShape.lineTo(-4.8, -3.5);
    wingShape.closePath();

    const wingGeom = new THREE.ExtrudeGeometry(wingShape, { depth: 0.18, bevelEnabled: false });
    wingGeom.rotateX(Math.PI / 2);
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
    const wings = new THREE.Mesh(wingGeom, wingMat);
    wings.position.y = 0.1;
    this.jetMesh.add(wings);

    // Twin Vertical Stabilizers
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(-1.2, 2.4);
    finShape.lineTo(-2.2, 2.4);
    finShape.lineTo(-2.5, 0);
    finShape.closePath();

    const finGeom = new THREE.ExtrudeGeometry(finShape, { depth: 0.1, bevelEnabled: false });
    const finLeft = new THREE.Mesh(finGeom, wingMat);
    finLeft.position.set(-1.1, 0.4, -4.5);
    finLeft.rotation.z = -0.15;
    this.jetMesh.add(finLeft);

    const finRight = new THREE.Mesh(finGeom, wingMat);
    finRight.position.set(1.1, 0.4, -4.5);
    finRight.rotation.z = 0.15;
    this.jetMesh.add(finRight);

    // Afterburner Jet Cone
    const flameGeom = new THREE.ConeGeometry(0.8, 6.0, 12);
    flameGeom.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x00ccff,
      transparent: true,
      opacity: 0.85
    });
    this.abFlameMesh = new THREE.Mesh(flameGeom, flameMat);
    this.abFlameMesh.position.set(0, 0, -8.0);
    this.abFlameMesh.visible = false;
    this.jetMesh.add(this.abFlameMesh);

    this.scene.add(this.jetMesh);
  }

  buildCarrierModel() {
    this.carrierMesh = new THREE.Group();
    const c = this.world.carrier;

    // Carrier Flight Deck
    const deckGeom = new THREE.BoxGeometry(c.width, 10, c.length);
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x242b35, roughness: 0.8 });
    const deck = new THREE.Mesh(deckGeom, deckMat);
    deck.position.set(0, 4.0, 0);
    this.carrierMesh.add(deck);

    // Runway Centerline Stripe
    const stripeGeom = new THREE.PlaneGeometry(3.5, c.length * 0.85);
    stripeGeom.rotateX(-Math.PI / 2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const stripe = new THREE.Mesh(stripeGeom, stripeMat);
    stripe.position.set(-6.0, 9.1, 0);
    this.carrierMesh.add(stripe);

    // Island Tower Superstructure
    const towerGeom = new THREE.BoxGeometry(16, 26, 45);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const tower = new THREE.Mesh(towerGeom, towerMat);
    tower.position.set(30, 18, 20);
    this.carrierMesh.add(tower);

    // 4 Arrestor Wires (Cross-deck steel cables)
    c.arrestorWires.forEach(wireZ => {
      const wireGeom = new THREE.CylinderGeometry(0.12, 0.12, 55, 6);
      wireGeom.rotateZ(Math.PI / 2);
      const wireMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
      const wireMesh = new THREE.Mesh(wireGeom, wireMat);
      wireMesh.position.set(-5, 9.2, wireZ - c.pos.z);
      this.carrierMesh.add(wireMesh);
    });

    this.carrierMesh.position.set(c.pos.x, 0, c.pos.z);
    this.scene.add(this.carrierMesh);
  }

  buildSortieObjects() {
    // Clear old rings and fires
    this.ringMeshes.forEach(m => this.scene.remove(m));
    this.fireMeshes.forEach(m => this.scene.remove(m));
    this.ringMeshes = [];
    this.fireMeshes = [];

    if (this.world.sortieType === SORTIE_TYPES.CANYON_SLALOM) {
      this.world.rings.forEach(ring => {
        const geom = new THREE.TorusGeometry(ring.radius, 1.2, 12, 36);
        const mat = new THREE.MeshBasicMaterial({ color: 0x00ffcc, wireframe: false });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(ring.pos.x, ring.pos.y, ring.pos.z);
        mesh.rotation.y = ring.rotY;
        this.scene.add(mesh);
        this.ringMeshes.push({ mesh, ring });
      });
    } else if (this.world.sortieType === SORTIE_TYPES.WILDFIRE_BOMBER) {
      this.world.wildfires.forEach(fire => {
        const fireGroup = new THREE.Group();
        // Fire orange glow core
        const coreGeom = new THREE.SphereGeometry(fire.radius * 0.45, 12, 10);
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });
        const core = new THREE.Mesh(coreGeom, coreMat);
        fireGroup.add(core);

        // Towering smoke column
        const smokeGeom = new THREE.CylinderGeometry(fire.radius * 0.9, fire.radius * 0.3, fire.smokeHeight, 10);
        smokeGeom.translate(0, fire.smokeHeight * 0.5, 0);
        const smokeMat = new THREE.MeshLambertMaterial({
          color: 0x332211,
          transparent: true,
          opacity: 0.65
        });
        const smoke = new THREE.Mesh(smokeGeom, smokeMat);
        fireGroup.add(smoke);

        fireGroup.position.set(fire.pos.x, fire.pos.y, fire.pos.z);
        this.scene.add(fireGroup);
        this.fireMeshes.push({ group: fireGroup, fire });
      });
    }
  }

  setupInputs() {
    window.addEventListener('keydown', e => {
      this.keys[e.key.toLowerCase()] = true;
      this.audio.init();

      // Controls
      if (e.key === 'c' || e.key === 'C') {
        this.aircraft.cameraMode = this.aircraft.cameraMode === 'chase' ? 'cockpit' : 'chase';
      } else if (e.key === 'g' || e.key === 'G') {
        this.aircraft.gear = !this.aircraft.gear;
      } else if (e.key === 'h' || e.key === 'H') {
        this.aircraft.hook = !this.aircraft.hook;
      } else if (e.key === 'f' || e.key === 'F') {
        this.aircraft.flaps = this.aircraft.flaps > 0 ? 0 : 1.0;
      } else if (e.key === 'b' || e.key === 'B') {
        this.aircraft.airbrake = this.aircraft.airbrake > 0 ? 0 : 1.0;
      }
    });

    window.addEventListener('keyup', e => {
      this.keys[e.key.toLowerCase()] = false;
    });
  }

  setupUI() {
    const btnCanyon = document.getElementById('btn-sortie-canyon');
    const btnWildfire = document.getElementById('btn-sortie-wildfire');
    const btnCarrier = document.getElementById('btn-sortie-carrier');
    const briefingModal = document.getElementById('briefing-modal');
    const btnStart = document.getElementById('btn-start-sortie');

    if (btnCanyon) {
      btnCanyon.addEventListener('click', () => this.selectSortie(SORTIE_TYPES.CANYON_SLALOM));
    }
    if (btnWildfire) {
      btnWildfire.addEventListener('click', () => this.selectSortie(SORTIE_TYPES.WILDFIRE_BOMBER));
    }
    if (btnCarrier) {
      btnCarrier.addEventListener('click', () => this.selectSortie(SORTIE_TYPES.CARRIER_LANDING));
    }
    if (btnStart) {
      btnStart.addEventListener('click', () => {
        if (briefingModal) briefingModal.style.display = 'none';
        this.audio.init();
      });
    }
  }

  selectSortie(type) {
    this.world.initSortie(type);
    this.buildSortieObjects();
    this.resetAircraftForSortie(type);
    this.missionStartTime = Date.now();
    this.isMissionCompleted = false;

    const debrief = document.getElementById('debrief-modal');
    if (debrief) debrief.style.display = 'none';
  }

  resetAircraftForSortie(type) {
    if (type === SORTIE_TYPES.CARRIER_LANDING) {
      this.aircraft = new Aircraft({ x: 0, y: 75.0, z: 950, vx: 0, vy: -3.0, vz: 75 });
      this.aircraft.gear = true;
      this.aircraft.hook = true;
      this.aircraft.flaps = 1.0;
    } else if (type === SORTIE_TYPES.WILDFIRE_BOMBER) {
      this.aircraft = new Aircraft({ x: -350, y: 320, z: 800, vx: 0, vy: 0, vz: 140 });
      this.aircraft.retardantGallons = 3000;
    } else {
      // Canyon Slalom
      this.aircraft = new Aircraft({ x: 0, y: 400, z: 0, vx: 0, vy: 0, vz: 180 });
    }
  }

  parseQueryParams() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      stageShot(shot, this.aircraft, this.world);
      this.buildSortieObjects();
      // Hide modals in shot mode
      const briefing = document.getElementById('briefing-modal');
      const debrief = document.getElementById('debrief-modal');
      if (briefing) briefing.style.display = 'none';
      if (debrief) debrief.style.display = 'none';
      window.__shotReady = true;
    }
  }

  processControls(dt) {
    // Pitch (W/S)
    let pitch = 0;
    if (this.keys['w'] || this.keys['arrowup']) pitch -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) pitch += 1;
    this.aircraft.pitchInput = pitch;

    // Roll (A/D)
    let roll = 0;
    if (this.keys['a'] || this.keys['arrowleft']) roll -= 1;
    if (this.keys['d'] || this.keys['arrowright']) roll += 1;
    this.aircraft.rollInput = roll;

    // Yaw (Q/E)
    let yaw = 0;
    if (this.keys['q']) yaw -= 1;
    if (this.keys['e']) yaw += 1;
    this.aircraft.yawInput = yaw;

    // Throttle (Shift to increase, Ctrl to decrease)
    if (this.keys['shift']) {
      this.aircraft.throttle = Math.min(1.5, this.aircraft.throttle + 0.35 * dt);
    }
    if (this.keys['control']) {
      this.aircraft.throttle = Math.max(0.0, this.aircraft.throttle - 0.35 * dt);
    }

    // Retardant Release (Space bar)
    this.aircraft.isDroppingRetardant = !!this.keys[' '];
  }

  checkMissionObjectives() {
    if (this.isMissionCompleted) return;

    let completed = false;
    let score = 85;
    let grade = 'A';

    if (this.world.sortieType === SORTIE_TYPES.CANYON_SLALOM) {
      if (this.world.ringsClearedCount >= this.world.rings.length) {
        completed = true;
        score = 98;
        grade = 'S';
      }
    } else if (this.world.sortieType === SORTIE_TYPES.WILDFIRE_BOMBER) {
      if (this.world.containmentScore >= 90) {
        completed = true;
        score = 95;
        grade = 'S';
      }
    } else if (this.world.sortieType === SORTIE_TYPES.CARRIER_LANDING) {
      if (this.aircraft.trappedWire && this.aircraft.velocity.length() < 0.5) {
        completed = true;
        score = Math.max(70, Math.round(100 - this.aircraft.damage));
        grade = score >= 90 ? 'S' : score >= 80 ? 'A' : 'B';
      }
    }

    if (completed) {
      this.isMissionCompleted = true;
      this.showDebriefModal(grade, score);
    }
  }

  showDebriefModal(grade, score) {
    const debrief = document.getElementById('debrief-modal');
    const gradeElem = document.getElementById('debrief-grade');
    const scoreElem = document.getElementById('debrief-score');
    const metricsElem = document.getElementById('debrief-metrics');

    if (debrief && gradeElem && scoreElem && metricsElem) {
      gradeElem.textContent = grade;
      scoreElem.textContent = `${score}/100`;

      const durationSec = Math.round((Date.now() - this.missionStartTime) / 1000);
      metricsElem.innerHTML = `
        <li>Mission Flight Time: ${durationSec}s</li>
        <li>Peak Sensed Load: ${this.aircraft.peakG.toFixed(1)}G</li>
        <li>Fuel Remaining: ${this.aircraft.fuel.toFixed(1)}%</li>
        <li>Airframe Health: ${Math.max(0, 100 - Math.round(this.aircraft.damage))}%</li>
      `;
      debrief.style.display = 'block';
    }
  }

  loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) * 0.001, 0.05);
    this.lastTime = timestamp;

    // Controls & Physics Integration
    this.processControls(dt);
    this.aircraft.update(dt, this.world);
    this.world.update(dt, this.aircraft);
    this.audio.update(this.aircraft);
    this.checkMissionObjectives();

    // Sync 3D Graphics
    if (this.scene && this.jetMesh) {
      // Sync Aircraft Transform
      this.jetMesh.position.set(this.aircraft.position.x, this.aircraft.position.y, this.aircraft.position.z);
      this.jetMesh.quaternion.set(
        this.aircraft.orientation.x,
        this.aircraft.orientation.y,
        this.aircraft.orientation.z,
        this.aircraft.orientation.w
      );

      // Afterburner plume visualization
      if (this.abFlameMesh) {
        this.abFlameMesh.visible = this.aircraft.afterburner && !this.aircraft.isFlameout;
        if (this.abFlameMesh.visible) {
          const jitter = 0.9 + Math.random() * 0.25;
          this.abFlameMesh.scale.set(jitter, jitter, jitter * 1.4);
        }
      }

      // Sync Ring Visual Cleared State
      this.ringMeshes.forEach(item => {
        if (item.ring.cleared) {
          item.mesh.material.color.setHex(0x555555);
        }
      });

      // Sync Fire Intensity Visuals
      this.fireMeshes.forEach(item => {
        if (item.fire.extinguished) {
          item.group.visible = false;
        } else {
          const scale = item.fire.intensity / 100.0;
          item.group.scale.set(scale, scale, scale);
        }
      });

      // Camera Positioning
      const camPos = new Vec3();
      const camTarget = new Vec3();
      if (this.aircraft.cameraMode === 'cockpit') {
        this.aircraft.getCockpitCamera(camPos, camTarget);
        this.jetMesh.visible = false; // Hide external jet in cockpit view
      } else {
        this.aircraft.getChaseCamera(camPos, camTarget, 26.0, 5.5);
        this.jetMesh.visible = true;
      }

      this.camera.position.set(camPos.x, camPos.y, camPos.z);
      this.camera.lookAt(camTarget.x, camTarget.y, camTarget.z);
      this.renderer.render(this.scene, this.camera);
    }

    // Render 2D Vector Tactical HUD
    this.hud.render(this.aircraft, this.world);

    requestAnimationFrame(this.loop.bind(this));
  }
}

// Instantiate on DOM Load
window.addEventListener('DOMContentLoaded', () => {
  window.__game = new SkyFalconGame();
});
