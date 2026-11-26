// SkyFalcon 3D - aircraft.js
// 6-DOF Aircraft flight physics, aerodynamics, and control surfaces

import { Vec3, Quat, Mat4 } from './math3d.js';

export class Aircraft {
  constructor() {
    this.reset();
  }

  reset() {
    // Spatial state
    this.pos = new Vec3(0, 450, -3200); // Start flying towards island
    this.vel = new Vec3(0, 0, 180);     // Initial forward speed ~350 knots
    this.rot = new Quat().fromEuler(0, 0, 0);

    // Coordinate axes in world space
    this.forward = new Vec3(0, 0, 1);
    this.up = new Vec3(0, 1, 0);
    this.right = new Vec3(1, 0, 0);

    // Flight controls & states
    this.throttle = 0.65; // 0.0 to 1.5 (above 1.0 is Afterburner)
    this.pitchRate = 0;
    this.rollRate = 0;
    this.yawRate = 0;

    this.flaps = false;
    this.airbrake = false;
    this.gear = false;
    this.cameraMode = 'chase'; // 'chase' or 'cockpit'

    // Telemetry & Avionics
    this.speedKnots = 350;
    this.altitudeFeet = 1500;
    this.headingDeg = 0;
    this.pitchDeg = 0;
    this.rollDeg = 0;
    this.gForce = 1.0;
    this.isStalling = false;
    this.aoaDeg = 0;

    // Aircraft model geometry specs
    this.wingspan = 12.0;
    this.length = 18.0;
    this.mass = 14000; // kg
    this.maxThrust = 160000; // Newtons
  }

  update(dt, input) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1);

    // 1. Update Direction Vectors from Orientation
    this.rot.rotateVector(new Vec3(0, 0, 1), this.forward);
    this.rot.rotateVector(new Vec3(0, 1, 0), this.up);
    this.rot.rotateVector(new Vec3(1, 0, 0), this.right);

    // 2. Airspeed & Velocity Components
    const speedMs = this.vel.length();
    this.speedKnots = speedMs * 1.94384;
    this.altitudeFeet = this.pos.y * 3.28084;

    // Heading calculation (0 to 359 degrees)
    let heading = Math.atan2(this.forward.x, this.forward.z) * (180 / Math.PI);
    if (heading < 0) heading += 360;
    this.headingDeg = heading;

    // Pitch and Roll angles
    this.pitchDeg = Math.asin(Math.max(-1, Math.min(1, this.forward.y))) * (180 / Math.PI);
    this.rollDeg = Math.atan2(this.right.y, this.up.y) * (180 / Math.PI);

    // 3. Process Input Controls
    // Throttle
    if (input.throttleUp) this.throttle = Math.min(1.5, this.throttle + dt * 0.4);
    if (input.throttleDown) this.throttle = Math.max(0.1, this.throttle - dt * 0.4);

    // Flaps & Airbrake toggles
    this.airbrake = input.airbrake;
    if (input.toggleFlaps) this.flaps = !this.flaps;
    if (input.toggleGear) this.gear = !this.gear;
    if (input.toggleCam) this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';

    // Control authority scales with dynamic pressure (speed)
    const dynamicPressure = Math.min(1.5, Math.max(0.2, speedMs / 120));

    // Pitch (W / S / Up / Down)
    const targetPitchRate = input.pitch * 1.8 * dynamicPressure;
    this.pitchRate += (targetPitchRate - this.pitchRate) * Math.min(1.0, dt * 6.0);

    // Roll (A / D / Left / Right)
    const targetRollRate = input.roll * 3.2 * dynamicPressure;
    this.rollRate += (targetRollRate - this.rollRate) * Math.min(1.0, dt * 8.0);

    // Yaw (Q / E)
    const targetYawRate = input.yaw * 0.8 * dynamicPressure;
    this.yawRate += (targetYawRate - this.yawRate) * Math.min(1.0, dt * 5.0);

    // 4. Apply Rotations (Local Aircraft Axes)
    const pitchDelta = new Quat().fromEuler(-this.pitchRate * dt, 0, 0);
    const yawDelta = new Quat().fromEuler(0, this.yawRate * dt, 0);
    const rollDelta = new Quat().fromEuler(0, 0, -this.rollRate * dt);

    this.rot.multiply(pitchDelta);
    this.rot.multiply(yawDelta);
    this.rot.multiply(rollDelta);
    this.rot.normalize();

    // 5. Aerodynamic Forces: Thrust, Lift, Drag, Gravity
    // Thrust (Forward force)
    const thrustMag = this.throttle * this.maxThrust;
    const thrustVec = new Vec3().copy(this.forward).scale(thrustMag / this.mass);

    // Angle of Attack (Angle between velocity and forward vector)
    let aoa = 0;
    if (speedMs > 5) {
      const velNorm = new Vec3().copy(this.vel).normalize();
      const dot = Math.max(-1, Math.min(1, this.forward.dot(velNorm)));
      aoa = Math.acos(dot);
      // Determine sign using up vector
      if (this.up.dot(velNorm) > 0) aoa = -aoa;
    }
    this.aoaDeg = aoa * (180 / Math.PI);

    // Stall check
    this.isStalling = Math.abs(this.aoaDeg) > 22 || (this.speedKnots < 110 && this.pos.y > 10);

    // Lift force (acts perpendicular to velocity, generally aligned with this.up)
    let liftCoeff = Math.sin(aoa * 2.0);
    if (this.flaps) liftCoeff += 0.35;
    if (this.isStalling) liftCoeff *= 0.25;

    const liftMag = 0.5 * 1.225 * speedMs * speedMs * 45.0 * liftCoeff; // Wing area 45m2
    const liftDir = new Vec3().copy(this.up);
    const liftVec = liftDir.scale(liftMag / this.mass);

    // Drag force (opposes velocity)
    let dragCoeff = 0.02 + 0.04 * (liftCoeff * liftCoeff);
    if (this.airbrake) dragCoeff += 0.12;
    if (this.flaps) dragCoeff += 0.05;
    if (this.gear) dragCoeff += 0.06;

    const dragMag = 0.5 * 1.225 * speedMs * speedMs * 45.0 * dragCoeff;
    const dragVec = speedMs > 0.1 ? new Vec3().copy(this.vel).normalize().scale(-dragMag / this.mass) : new Vec3();

    // Gravity
    const gravityVec = new Vec3(0, -9.81, 0);

    // Total Acceleration
    const totalAccel = new Vec3()
      .add(thrustVec)
      .add(liftVec)
      .add(dragVec)
      .add(gravityVec);

    // G-Force estimate
    const normalAccel = liftMag / this.mass;
    this.gForce = (normalAccel + 9.81 * Math.cos(this.pitchDeg * (Math.PI / 180))) / 9.81;

    // 6. Integrate Position & Velocity
    this.vel.addScaled(totalAccel, dt);

    // Natural speed alignment (aircraft weathervaning into velocity vector)
    if (speedMs > 20) {
      const alignFactor = Math.min(1.0, dt * 2.5);
      const targetVel = new Vec3().copy(this.forward).scale(speedMs);
      this.vel.lerp(targetVel, alignFactor);
    }

    this.pos.addScaled(this.vel, dt);

    // Ground & Water Floor limits
    if (this.pos.y < 3.0) {
      this.pos.y = 3.0;
      if (this.vel.y < 0) this.vel.y = 0;
    }
  }

  getCameraPosition(out = new Vec3()) {
    if (this.cameraMode === 'cockpit') {
      // Cockpit pilot eye position
      return out.copy(this.pos)
        .addScaled(this.forward, 3.2)
        .addScaled(this.up, 1.25);
    } else {
      // Chase Camera behind and above aircraft
      return out.copy(this.pos)
        .addScaled(this.forward, -24.0)
        .addScaled(this.up, 6.5);
    }
  }

  getCameraTarget(out = new Vec3()) {
    if (this.cameraMode === 'cockpit') {
      return out.copy(this.pos)
        .addScaled(this.forward, 80.0)
        .addScaled(this.up, 1.25);
    } else {
      return out.copy(this.pos)
        .addScaled(this.forward, 15.0)
        .addScaled(this.up, 1.0);
    }
  }
}
