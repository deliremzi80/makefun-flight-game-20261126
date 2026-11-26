/**
 * 6-DOF Aircraft Flight Dynamics Engine
 * Features realistic aerodynamic forces, lift curves, induced drag,
 * dynamic pressure authority scaling, stall dynamics, and dual camera views.
 */

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }

  clone() {
    return new Vec3(this.x, this.y, this.z);
  }

  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }

  addScaled(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }

  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }

  scale(s) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }

  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  cross(v) {
    const x = this.y * v.z - this.z * v.y;
    const y = this.z * v.x - this.x * v.z;
    const z = this.x * v.y - this.y * v.x;
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  length() {
    return Math.sqrt(this.lengthSq());
  }

  normalize() {
    const len = this.length();
    if (len > 1e-6) {
      this.scale(1 / len);
    } else {
      this.set(0, 0, 0);
    }
    return this;
  }
}

export class Quat {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }

  set(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }

  copy(q) {
    this.x = q.x;
    this.y = q.y;
    this.z = q.z;
    this.w = q.w;
    return this;
  }

  clone() {
    return new Quat(this.x, this.y, this.z, this.w);
  }

  identity() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.w = 1;
    return this;
  }

  setFromEuler(pitch, yaw, roll) {
    // Pitch: X, Yaw: Y, Roll: Z (Aero convention)
    const c1 = Math.cos(pitch * 0.5);
    const s1 = Math.sin(pitch * 0.5);
    const c2 = Math.cos(yaw * 0.5);
    const s2 = Math.sin(yaw * 0.5);
    const c3 = Math.cos(roll * 0.5);
    const s3 = Math.sin(roll * 0.5);

    this.x = s1 * c2 * c3 - c1 * s2 * s3;
    this.y = c1 * s2 * c3 + s1 * c2 * s3;
    this.z = c1 * c2 * s3 - s1 * s2 * c3;
    this.w = c1 * c2 * c3 + s1 * s2 * s3;
    this.normalize();
    return this;
  }

  multiply(q) {
    const x = this.w * q.x + this.x * q.w + this.y * q.z - this.z * q.y;
    const y = this.w * q.y - this.x * q.z + this.y * q.w + this.z * q.x;
    const z = this.w * q.z + this.x * q.y - this.y * q.x + this.z * q.w;
    const w = this.w * q.w - this.x * q.x - this.y * q.y - this.z * q.z;
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }

  normalize() {
    let l = Math.hypot(this.x, this.y, this.z, this.w);
    if (l > 1e-6) {
      l = 1 / l;
      this.x *= l;
      this.y *= l;
      this.z *= l;
      this.w *= l;
    } else {
      this.identity();
    }
    return this;
  }

  transformVector(v, out = new Vec3()) {
    const vx = v.x, vy = v.y, vz = v.z;
    const qx = this.x, qy = this.y, qz = this.z, qw = this.w;

    const ix = qw * vx + qy * vz - qz * vy;
    const iy = qw * vy + qz * vx - qx * vz;
    const iz = qw * vz + qx * vy - qy * vx;
    const iw = -qx * vx - qy * vy - qz * vz;

    out.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    out.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    out.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return out;
  }

  toEuler() {
    const x = this.x, y = this.y, z = this.z, w = this.w;
    // Roll (z-axis rotation)
    const sinr_cosp = 2 * (w * z + x * y);
    const cosr_cosp = 1 - 2 * (y * y + z * z);
    const roll = Math.atan2(sinr_cosp, cosr_cosp);

    // Pitch (x-axis rotation)
    const sinp = 2 * (w * x - y * z);
    let pitch = 0;
    if (Math.abs(sinp) >= 1) {
      pitch = (Math.PI / 2) * Math.sign(sinp);
    } else {
      pitch = Math.asin(sinp);
    }

    // Yaw (y-axis rotation)
    const siny_cosp = 2 * (w * y + x * z);
    const cosy_cosp = 1 - 2 * (x * x + y * y);
    const yaw = Math.atan2(siny_cosp, cosy_cosp);

    return { pitch, yaw, roll };
  }
}

export class Aircraft {
  constructor(options = {}) {
    // Spatial vectors
    this.position = new Vec3(options.x ?? 0, options.y ?? 250, options.z ?? 0);
    this.velocity = new Vec3(0, 0, -(options.speed ?? 180));
    this.orientation = new Quat();
    this.angularVelocity = new Vec3(0, 0, 0);
    this.euler = { pitch: 0, yaw: 0, roll: 0 };

    if (options.pitch || options.yaw || options.roll) {
      this.orientation.setFromEuler(options.pitch || 0, options.yaw || 0, options.roll || 0);
      this.euler = this.orientation.toEuler();
    }

    // Physical characteristics (F-16 Falcon class fighter)
    this.mass = options.mass || 10500; // kg
    this.wingArea = options.wingArea || 27.87; // m^2
    this.wingSpan = options.wingSpan || 9.45; // m
    this.aspectRatio = (this.wingSpan * this.wingSpan) / this.wingArea; // ~3.2
    this.maxMilitaryThrust = options.maxMilitaryThrust || 76000; // Newtons (~17,000 lbf)
    this.maxAfterburnerThrust = options.maxAfterburnerThrust || 128000; // Newtons (~29,000 lbf)

    // Aerodynamic tuning parameters
    this.cd0 = 0.021; // Parasitic profile drag
    this.oswaldEfficiency = 0.82;
    this.stallAoADeg = 18.5; // Critical stall angle of attack
    this.gravity = 9.80665;

    // Flight controls inputs (-1 to +1, or normalized)
    this.pitchInput = 0;
    this.rollInput = 0;
    this.yawInput = 0;
    this.throttle = options.throttle ?? 0.85; // 0.0 to 1.5 (1.0 - 1.5 is Afterburner)
    this.afterburner = false;
    this.airbrake = 0; // 0 (stowed) to 1 (deployed)
    this.flaps = 0; // 0 (retracted) to 1 (full)
    this.gear = options.gear ?? false;
    this.cameraMode = options.cameraMode || 'chase'; // 'chase' or 'cockpit'

    // Telemetry state
    this.speed = 180; // m/s
    this.speedKnots = 350;
    this.altitudeFt = 820;
    this.headingDeg = 0;
    this.pitchDeg = 0;
    this.rollRad = 0;
    this.aoa = 0; // Radians
    this.aoaDeg = 0;
    this.sideslip = 0;
    this.dynamicPressure = 0; // Pa
    this.gForce = 1.0;
    this.isStalling = false;
    this.thrustNewtons = 0;
    this.liftNewtons = 0;
    this.dragNewtons = 0;
    this.onGround = false;
  }

  /**
   * Set flight control inputs
   */
  setControls(ctrl = {}) {
    if (ctrl.pitch !== undefined) this.pitchInput = Math.max(-1, Math.min(1, ctrl.pitch));
    if (ctrl.roll !== undefined) this.rollInput = Math.max(-1, Math.min(1, ctrl.roll));
    if (ctrl.yaw !== undefined) this.yawInput = Math.max(-1, Math.min(1, ctrl.yaw));
    if (ctrl.throttle !== undefined) this.throttle = Math.max(0, Math.min(1.5, ctrl.throttle));
    if (ctrl.afterburner !== undefined) this.afterburner = !!ctrl.afterburner;
    if (ctrl.airbrake !== undefined) this.airbrake = Math.max(0, Math.min(1, ctrl.airbrake));
    if (ctrl.flaps !== undefined) this.flaps = Math.max(0, Math.min(1, ctrl.flaps));
    if (ctrl.gear !== undefined) this.gear = !!ctrl.gear;
    if (ctrl.cameraMode !== undefined) this.cameraMode = ctrl.cameraMode;
  }

  toggleCamera() {
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    return this.cameraMode;
  }

  getForwardVector() {
    return this.orientation.transformVector(new Vec3(0, 0, -1));
  }

  getRightVector() {
    return this.orientation.transformVector(new Vec3(1, 0, 0));
  }

  getUpVector() {
    return this.orientation.transformVector(new Vec3(0, 1, 0));
  }

  /**
   * Primary physics integration step
   * @param {number} dt Delta time in seconds
   */
  update(dt = 1 / 60) {
    dt = Math.max(0.001, Math.min(0.1, dt));

    const fwd = this.getForwardVector();
    const right = this.getRightVector();
    const up = this.getUpVector();

    this.speed = this.velocity.length();
    this.speedKnots = this.speed * 1.94384;
    this.altitudeFt = this.position.y * 3.28084;

    // Atmospheric density based on barometric formula
    const airDensity = 1.225 * Math.exp(-Math.max(0, this.position.y) / 8500);
    this.dynamicPressure = 0.5 * airDensity * (this.speed * this.speed);

    // Aerodynamic local velocity decomposition
    let localVelX = 0, localVelY = 0, localVelZ = 0;
    if (this.speed > 0.1) {
      localVelX = this.velocity.dot(right);
      localVelY = this.velocity.dot(up);
      localVelZ = this.velocity.dot(fwd);

      // Angle of Attack (AoA)
      this.aoa = Math.atan2(-localVelY, Math.max(1.0, -localVelZ));
      this.aoaDeg = (this.aoa * 180) / Math.PI;

      // Sideslip angle (Beta)
      this.sideslip = Math.atan2(localVelX, Math.max(1.0, -localVelZ));
    } else {
      this.aoa = 0;
      this.aoaDeg = 0;
      this.sideslip = 0;
    }

    // Stall calculation
    const criticalAoA = (this.stallAoADeg * Math.PI) / 180;
    const isAoAStall = Math.abs(this.aoa) > criticalAoA;
    const isSpeedStall = this.speed < 45 && this.position.y > 10;
    this.isStalling = isAoAStall || isSpeedStall;

    // Lift coefficient (Cl) curve with post-stall decay
    let cl = 0;
    if (Math.abs(this.aoa) <= criticalAoA) {
      // Linear thin-airfoil lift slope ~ 2 * PI * AoA
      cl = 5.2 * this.aoa;
    } else {
      // Post-stall lift cliff
      const sign = Math.sign(this.aoa);
      const stallDrop = Math.cos((Math.abs(this.aoa) - criticalAoA) * 2.5);
      cl = sign * 5.2 * criticalAoA * Math.max(0.2, stallDrop);
    }
    // Flaps augment lift coefficient
    cl += this.flaps * 0.45;

    // Drag coefficient (Cd): Parasitic + Induced + Control Devices
    const kInduced = 1 / (Math.PI * this.aspectRatio * this.oswaldEfficiency);
    let cd = this.cd0 + kInduced * (cl * cl);
    cd += this.airbrake * 0.085;
    cd += (this.gear ? 0.045 : 0.0);
    cd += this.flaps * 0.035;

    // Forces calculation
    this.liftNewtons = this.dynamicPressure * this.wingArea * cl;
    this.dragNewtons = this.dynamicPressure * this.wingArea * cd;

    // Engine Thrust calculation (Military vs Afterburner)
    this.afterburner = this.throttle > 1.0 || (this.afterburner && this.throttle > 0.8);
    if (this.throttle <= 1.0) {
      this.thrustNewtons = this.throttle * this.maxMilitaryThrust;
    } else {
      const abFactor = (this.throttle - 1.0) / 0.5;
      this.thrustNewtons =
        this.maxMilitaryThrust + abFactor * (this.maxAfterburnerThrust - this.maxMilitaryThrust);
    }

    // Acceleration vector assembly
    const totalForce = new Vec3();

    // 1. Thrust along aircraft nose
    totalForce.addScaled(fwd, this.thrustNewtons);

    // 2. Drag opposing relative wind
    if (this.speed > 0.1) {
      const velNorm = this.velocity.clone().normalize();
      totalForce.addScaled(velNorm, -this.dragNewtons);
    }

    // 3. Lift perpendicular to velocity and right axis
    if (this.speed > 0.1) {
      const liftDir = this.velocity.clone().cross(right).normalize();
      totalForce.addScaled(liftDir, this.liftNewtons);
    } else {
      totalForce.addScaled(up, this.liftNewtons);
    }

    // 4. Gravity (downward Z/Y)
    totalForce.y -= this.mass * this.gravity;

    // Linear motion integration
    const acceleration = totalForce.scale(1 / this.mass);
    this.velocity.addScaled(acceleration, dt);
    this.position.addScaled(this.velocity, dt);

    // Aerodynamic control surface authority scaling with dynamic pressure
    const dynamicAuthority = Math.min(1.2, Math.max(0.08, this.dynamicPressure / 16000));

    // Torque & angular damping
    const pitchRate = this.pitchInput * 2.8 * dynamicAuthority;
    const rollRate = this.rollInput * 4.6 * dynamicAuthority;
    const yawRate = this.yawInput * 1.2 * dynamicAuthority;

    const rotDelta = new Quat();
    rotDelta.setFromEuler(pitchRate * dt, yawRate * dt, -rollRate * dt);
    this.orientation.multiply(rotDelta);
    this.orientation.normalize();

    // Centrifugal G-Force calculation
    const normalAccel = this.liftNewtons / this.mass;
    this.gForce = (normalAccel + up.y * this.gravity) / this.gravity;

    // Ground clamping & collision handling
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.onGround = true;
      if (this.velocity.y < 0) this.velocity.y = 0;
      // Ground friction
      this.velocity.x *= 0.98;
      this.velocity.z *= 0.98;
    } else {
      this.onGround = false;
    }

    // Update Euler angles
    this.euler = this.orientation.toEuler();
    this.pitchDeg = (this.euler.pitch * 180) / Math.PI;
    this.rollRad = this.euler.roll;
    this.headingDeg = (((this.euler.yaw * 180) / Math.PI) % 360 + 360) % 360;
  }

  /**
   * Cockpit camera view vectors
   */
  getCockpitCamera() {
    const fwd = this.getForwardVector();
    const up = this.getUpVector();
    // Pilot eye position (offset from CG)
    const eye = this.position.clone().addScaled(fwd, 2.1).addScaled(up, 0.95);
    const target = eye.clone().addScaled(fwd, 150);
    return { eye, target, up };
  }

  /**
   * Chase camera view vectors
   */
  getChaseCamera() {
    const fwd = this.getForwardVector();
    const up = this.getUpVector();
    // Trailing behind and slightly elevated above jet
    const eye = this.position.clone().addScaled(fwd, -28.0).addScaled(up, 6.8);
    const target = this.position.clone().addScaled(fwd, 40.0);
    return { eye, target, up };
  }

  /**
   * Active camera view depending on cameraMode
   */
  getCameraView(mode = this.cameraMode) {
    return mode === 'cockpit' ? this.getCockpitCamera() : this.getChaseCamera();
  }
}

export default Aircraft;
