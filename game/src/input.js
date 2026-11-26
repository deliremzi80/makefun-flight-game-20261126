// SkyFalcon 3D - input.js
// Flight Stick, Rudder, Throttle Keyboard & Mouse Controller

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.toggleQueue = {
      cam: false,
      flaps: false,
      gear: false,
      audio: false
    };

    this.mouseControl = {
      active: false,
      pitch: 0,
      roll: 0
    };

    this.initListeners();
  }

  initListeners() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);

      // Single-action triggers
      if (e.code === 'KeyC') this.toggleQueue.cam = true;
      if (e.code === 'KeyF') this.toggleQueue.flaps = true;
      if (e.code === 'KeyG') this.toggleQueue.gear = true;
      if (e.code === 'KeyM') this.toggleQueue.audio = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Mouse flight controls
    window.addEventListener('mousemove', (e) => {
      if (e.buttons & 1) { // Left mouse button dragged
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        this.mouseControl.active = true;
        this.mouseControl.roll = Math.max(-1, Math.min(1, (e.clientX - cx) / (cx * 0.75)));
        this.mouseControl.pitch = Math.max(-1, Math.min(1, (e.clientY - cy) / (cy * 0.75)));
      } else {
        this.mouseControl.active = false;
        this.mouseControl.pitch = 0;
        this.mouseControl.roll = 0;
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseControl.active = false;
      this.mouseControl.pitch = 0;
      this.mouseControl.roll = 0;
    });

    // Touch controls for mobile/tablet devices
    window.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        this.mouseControl.active = true;
        this.mouseControl.roll = Math.max(-1, Math.min(1, (touch.clientX - cx) / (cx * 0.75)));
        this.mouseControl.pitch = Math.max(-1, Math.min(1, (touch.clientY - cy) / (cy * 0.75)));
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        this.mouseControl.active = true;
        this.mouseControl.roll = Math.max(-1, Math.min(1, (touch.clientX - cx) / (cx * 0.75)));
        this.mouseControl.pitch = Math.max(-1, Math.min(1, (touch.clientY - cy) / (cy * 0.75)));
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      this.mouseControl.active = false;
      this.mouseControl.pitch = 0;
      this.mouseControl.roll = 0;
    });
  }

  getState() {
    // Pitch (Standard flight stick: W/Up pushes stick down -> pitch down; S/Down pulls stick up -> pitch up)
    let pitch = 0;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) pitch += 1.0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) pitch -= 1.0;

    // Roll (A rolls left, D rolls right)
    let roll = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) roll -= 1.0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) roll += 1.0;

    // Apply mouse flight input if active
    if (this.mouseControl.active) {
      pitch += this.mouseControl.pitch;
      roll += this.mouseControl.roll;
    }

    pitch = Math.max(-1.0, Math.min(1.0, pitch));
    roll = Math.max(-1.0, Math.min(1.0, roll));

    // Rudder Yaw (Q left, E right)
    let yaw = 0;
    if (this.keys.has('KeyQ')) yaw -= 1.0;
    if (this.keys.has('KeyE')) yaw += 1.0;

    // Throttle & Airbrake
    const throttleUp = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space');
    const throttleDown = this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const airbrake = this.keys.has('KeyB') || throttleDown;

    // Consume single triggers
    const toggleCam = this.toggleQueue.cam;
    this.toggleQueue.cam = false;

    const toggleFlaps = this.toggleQueue.flaps;
    this.toggleQueue.flaps = false;

    const toggleGear = this.toggleQueue.gear;
    this.toggleQueue.gear = false;

    const toggleAudio = this.toggleQueue.audio;
    this.toggleQueue.audio = false;

    return {
      pitch,
      roll,
      yaw,
      throttleUp,
      throttleDown,
      airbrake,
      toggleFlaps,
      toggleGear,
      toggleCam,
      toggleAudio
    };
  }
}
