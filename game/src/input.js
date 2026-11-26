/**
 * Tactical Flight Control Input Manager
 * Handles Keyboard, Mouse Flight Stick, and Mobile Touch Gestures.
 */

export class InputManager {
  constructor() {
    // Current smoothed control state
    this.pitch = 0;
    this.roll = 0;
    this.yaw = 0;
    this.throttle = 0.85;
    this.airbrake = 0;
    this.flaps = 0;
    this.gear = false;
    this.cameraMode = 'chase';

    // Raw key tracking map
    this.keys = {};

    // Mouse flight stick state
    this.mouseActive = false;
    this.mouseDX = 0;
    this.mouseDY = 0;

    this.bindKeyboard();
    this.bindMouse();
    this.bindTouch();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      // Single action toggles
      if (e.code === 'KeyV') {
        this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
      }
      if (e.code === 'KeyG') {
        this.gear = !this.gear;
      }
      if (e.code === 'KeyF') {
        this.flaps = this.flaps > 0 ? 0 : 1.0;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  bindMouse() {
    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouseActive = true;
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseActive = false;
      this.mouseDX = 0;
      this.mouseDY = 0;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.mouseActive) {
        const cx = window.innerWidth * 0.5;
        const cy = window.innerHeight * 0.5;
        this.mouseDX = Math.max(-1, Math.min(1, (e.clientX - cx) / (cx * 0.65)));
        this.mouseDY = Math.max(-1, Math.min(1, (e.clientY - cy) / (cy * 0.65)));
      }
    });

    window.addEventListener('wheel', (e) => {
      if (e.deltaY < 0) {
        this.throttle = Math.min(1.5, this.throttle + 0.05);
      } else {
        this.throttle = Math.max(0.0, this.throttle - 0.05);
      }
    }, { passive: true });
  }

  bindTouch() {
    let startX = 0, startY = 0;
    window.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        this.roll = Math.max(-1, Math.min(1, dx / 120));
        this.pitch = Math.max(-1, Math.min(1, dy / 120));
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      this.pitch = 0;
      this.roll = 0;
    });
  }

  /**
   * Process raw inputs and return normalized controls
   */
  update() {
    // 1. Pitch (W / S or ArrowUp / ArrowDown)
    let targetPitch = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) targetPitch += 1; // Pitch down / forward
    if (this.keys['KeyS'] || this.keys['ArrowDown']) targetPitch -= 1; // Pitch up / pull back

    // 2. Roll (A / D or ArrowLeft / ArrowRight)
    let targetRoll = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) targetRoll -= 1; // Bank left
    if (this.keys['KeyD'] || this.keys['ArrowRight']) targetRoll += 1; // Bank right

    // Merge mouse stick inputs if active
    if (this.mouseActive) {
      targetRoll = this.mouseDX;
      targetPitch = this.mouseDY;
    }

    // Smooth control interpolation
    this.pitch += (targetPitch - this.pitch) * 0.22;
    this.roll += (targetRoll - this.roll) * 0.22;

    // 3. Yaw (Rudder: Q / E)
    let targetYaw = 0;
    if (this.keys['KeyQ']) targetYaw -= 1;
    if (this.keys['KeyE']) targetYaw += 1;
    this.yaw += (targetYaw - this.yaw) * 0.25;

    // 4. Throttle (Shift to increase / Ctrl to decrease)
    if (this.keys['ShiftLeft'] || this.keys['ShiftRight']) {
      this.throttle = Math.min(1.5, this.throttle + 0.012);
    }
    if (this.keys['ControlLeft'] || this.keys['ControlRight']) {
      this.throttle = Math.max(0.0, this.throttle - 0.012);
    }

    // 5. Airbrake (Space bar)
    this.airbrake = this.keys['Space'] ? 1.0 : 0.0;
  }

  getInputs() {
    return {
      pitch: this.pitch,
      roll: this.roll,
      yaw: this.yaw,
      throttle: this.throttle,
      afterburner: this.throttle > 1.0,
      airbrake: this.airbrake,
      flaps: this.flaps,
      gear: this.gear,
      cameraMode: this.cameraMode,
    };
  }
}

export default InputManager;
