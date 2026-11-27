/**
 * SkyFalcon 3D - Advanced Flight Dynamics & Systems Simulation Engine
 * High-fidelity 6-DOF aerodynamic modeling, fuel system, payload, and carrier arrestor wire physics.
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

  lerp(v, alpha) {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    this.z += (v.z - this.z) * alpha;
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
    const c1 = Math.cos(yaw * 0.5);
    const s1 = Math.sin(yaw * 0.5);
    const c2 = Math.cos(pitch * 0.5);
    const s2 = Math.sin(pitch * 0.5);
    const c3 = Math.cos(roll * 0.5);
    const s3 = Math.sin(roll * 0.5);

    this.x = s2 * c1 * c3 + c2 * s1 * s3;
    this.y = c2 * s1 * c3 - s2 * c1 * s3;
    this.z = c2 * c1 * s3 - s2 * s1 * c3;
    this.w = c2 * c1 * c3 + s2 * s1 * s3;
    return this.normalize();
  }

  multiply(q) {
    const ax = this.x, ay = this.y, az = this.z, aw = this.w;
    const bx = q.x, by = q.y, bz = q.z, bw = q.w;

    this.x = aw * bx + ax * bw + ay * bz - az * by;
    this.y = aw * by - ax * bz + ay * bw + az * bx;
    this.z = aw * bz + ax * by - ay * bx + az * bw;
    this.w = aw * bw - ax * bx - ay * by - az * bz;
    return this.normalize();
  }

  normalize() {
    const len = Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
    if (len > 1e-6) {
      const inv = 1 / len;
      this.x *= inv;
      this.y *= inv;
      this.z *= inv;
      this.w *= inv;
    } else {
      this.identity();
    }
    return this;
  }

  transformVector(v, out = new Vec3()) {
    const qx = this.x, qy = this.y, qz = this.z, qw = this.w;
    const vx = v.x, vy = v.y, vz = v.z;

    const ix = qw * vx + qy * vz - qz * vy;
    const iy = qw * vy + qz * vx - qx * vz;
    const iz = qw * vz + qx * vy - qy * vx;
    const iw = -qx * vx - qy * vy - qz * vz;

    out.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    out.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    out.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return out;
  }

  toEuler(out = { pitch: 0, yaw: 0, roll: 0 }) {
    const x = this.x, y = this.y, z = this.z, w = this.w;
    const sinr_cosp = 2 * (w * z + x * y);
    const cosr_cosp = 1 - 2 * (y * y + z * z);
    out.roll = Math.atan2(sinr_cosp, cosr_cosp);

    const sinp = 2 * (w * x - y * z);
    if (Math.abs(sinp) >= 1) {
      out.pitch = Math.copySign ? Math.copySign(Math.PI / 2, sinp) : (sinp > 0 ? Math.PI / 2 : -Math.PI / 2);
    } else {
      out.pitch = Math.asin(sinp);
    }

    const siny_cosp = 2 * (w * y + z * x);
    const cosy_cosp = 1 - 2 * (x * x + y * y);
    out.yaw = Math.atan2(siny_cosp, cosy_cosp);
    return out;
  }
}

export default class Aircraft {
  constructor(options = {}) {
    // Spatial 6-DOF
    this.position = new Vec3(options.x || 0, options.y || 450, options.z || 0);
    this.velocity = new Vec3(options.vx || 0, options.vy || 0, options.vz || 180);
    this.orientation = new Quat();
    if (options.pitch || options.yaw || options.roll) {
      this.orientation.setFromEuler(options.pitch || 0, options.yaw || 0, options.roll || 0);
    }
    this.angularVelocity = new Vec3(0, 0, 0);
    this.euler = { pitch: 0, yaw: 0, roll: 0 };

    // Flight Controls & Actuators
    this.pitchInput = 0;   // [-1, 1]
    this.rollInput = 0;    // [-1, 1]
    this.yawInput = 0;     // [-1, 1]
    this.throttle = 0.65;  // [0.0, 1.5] (>1.0 activates Afterburner)
    this.afterburner = false;
    this.airbrake = 0.0;   // [0, 1]
    this.flaps = 0.0;      // [0, 1]
    this.gear = false;
    this.hook = false;     // Tailhook state
    this.cameraMode = 'chase'; // 'chase' | 'cockpit'

    // Aircraft Physical Properties (Modern multi-role airframe like F/A-18 & Rafale)
    this.baseDryMass = 10500; // kg
    this.mass = 10500;        // kg (dynamically adjusted with retardant load)
    this.wingArea = 27.87;    // m^2
    this.wingSpan = 9.45;     // m
    this.aspectRatio = (this.wingSpan * this.wingSpan) / this.wingArea; // ~3.2
    this.oswaldEfficiency = 0.82;
    this.maxMilitaryThrust = 76000;    // N (76 kN)
    this.maxAfterburnerThrust = 128000;// N (128 kN)
    this.stallAoADeg = 18.5;  // deg
    this.gravity = 9.80665;   // m/s^2

    // Fuel System
    this.fuel = 100.0; // percent
    this.isFlameout = false;

    // Structural Integrity & G-Forces
    this.gForce = 1.0;
    this.peakG = 1.0;
    this.damage = 0.0; // [0, 100]
    this.overGWarning = false;

    // Aerial Firefighting Water/Retardant Drop System
    this.retardantMaxGallons = 3000;
    this.retardantGallons = 3000; // 100%
    this.isDroppingRetardant = false;
    this.retardantKgPerGallon = 1.6; // ~1.6 kg / gallon density

    // Carrier Deck Arrestor Gear Physics
    this.trappedWire = false;
    this.arrestTime = 0;
    this.arrestDuration = 1.8; // Arrest wire pulls jet to 0 in 1.8s
    this.touchdownSpeed = 0;

    // Diagnostic & HUD Metrics
    this.mach = 0.55;
    this.dynamicPressure = 0;
    this.altitudeMSL = this.position.y;
    this.indicatedAirspeedKnots = 350;
    this.verticalSpeedFPM = 0;
    this.aoaDeg = 0;
    this.sideslipDeg = 0;

    // Temporary scratch vectors to prevent GC allocations in loop
    this._forward = new Vec3();
    this._up = new Vec3();
    this._right = new Vec3();
    this._relWind = new Vec3();
    this._liftVec = new Vec3();
    this._dragVec = new Vec3();
    this._thrustVec = new Vec3();
    this._accel = new Vec3();
  }

  get effectiveMass() {
    return this.baseDryMass + this.retardantGallons * this.retardantKgPerGallon;
  }

  update(dt, world) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1); // clamp to prevent physics explosion

    // 1. Fuel Burn & Engine Flameout Logic
    if (this.fuel > 0 && !this.isFlameout) {
      this.afterburner = this.throttle > 1.0;
      const burnMultiplier = this.afterburner ? 4.0 : 1.0;
      const burnRate = 0.05 * this.throttle * burnMultiplier; // % per sec
      this.fuel = Math.max(0, this.fuel - burnRate * dt);
      if (this.fuel <= 0) {
        this.isFlameout = true;
        this.throttle = 0;
        this.afterburner = false;
      }
    } else {
      this.throttle = 0;
      this.afterburner = false;
    }

    // 2. Retardant Water Drop System
    if (this.isDroppingRetardant && this.retardantGallons > 0) {
      const dropRate = 450; // gal/s
      const dropped = Math.min(this.retardantGallons, dropRate * dt);
      this.retardantGallons -= dropped;
      if (world && typeof world.recordRetardantDrop === 'function') {
        world.recordRetardantDrop(this.position, dropped);
      }
    }
    this.mass = this.effectiveMass;

    // 3. Orientation & Unit Frame Vectors
    this.orientation.transformVector(new Vec3(0, 0, 1), this._forward);
    this.orientation.transformVector(new Vec3(0, 1, 0), this._up);
    this.orientation.transformVector(new Vec3(1, 0, 0), this._right);
    this.orientation.toEuler(this.euler);

    // 4. Atmosphere & Dynamic Pressure
    const altitude = Math.max(0, this.position.y);
    this.altitudeMSL = altitude;
    // Standard barometric atmosphere formula: rho = rho0 * exp(-alt / 8500)
    const airDensity = 1.225 * Math.exp(-altitude / 8500.0);
    const speed = this.velocity.length();
    this.dynamicPressure = 0.5 * airDensity * speed * speed;

    // Speed of sound: a = sqrt(gamma * R * T) approx 340 m/s at sea level down to 295 m/s at 11,000m
    const tempK = Math.max(216.65, 288.15 - 0.0065 * altitude);
    const speedOfSound = Math.sqrt(1.4 * 287.05 * tempK);
    this.mach = speed / speedOfSound;
    this.indicatedAirspeedKnots = speed * 1.94384;
    this.verticalSpeedFPM = this.velocity.y * 196.85;

    // 5. Aerodynamic Angles: AoA & Sideslip
    if (speed > 2.0) {
      const velNorm = this.velocity.clone().normalize();
      const dotFwd = Math.max(-1, Math.min(1, velNorm.dot(this._forward)));
      const dotUp = velNorm.dot(this._up);
      const dotRight = velNorm.dot(this._right);

      this.aoaDeg = Math.atan2(-dotUp, dotFwd) * (180 / Math.PI);
      this.sideslipDeg = Math.asin(Math.max(-1, Math.min(1, dotRight))) * (180 / Math.PI);
    } else {
      this.aoaDeg = 0;
      this.sideslipDeg = 0;
    }

    // 6. Carrier Arrestor Wire Deceleration Interception
    if (this.trappedWire) {
      this.arrestTime += dt;
      const progress = Math.min(1.0, this.arrestTime / this.arrestDuration);
      const decelFactor = Math.pow(1.0 - progress, 2);
      this.velocity.scale(decelFactor);
      this.angularVelocity.scale(0.8);
      if (progress >= 1.0) {
        this.velocity.set(0, 0, 0);
        this.angularVelocity.set(0, 0, 0);
      }
      this.position.addScaled(this.velocity, dt);
      return;
    }

    // Check Carrier Deck Trapping Wire Contact
    // Deck Wire Zone: z between 1850 and 2050, x between -35 and 35, altitude <= 8.8m
    if (this.hook && !this.trappedWire && this.gear) {
      if (this.position.z >= 1850 && this.position.z <= 2050 &&
          Math.abs(this.position.x) <= 35 &&
          this.position.y <= 8.8 && this.position.y >= 7.0 &&
          speed > 15) {
        this.trappedWire = true;
        this.touchdownSpeed = speed;
        this.arrestTime = 0;
      }
    }

    // 7. Aerodynamic Lift, Drag & Moments
    // Lift curve: linear region up to stallAoA, then sharp stall cliff
    const aoaRad = (this.aoaDeg * Math.PI) / 180;
    const stallRad = (this.stallAoADeg * Math.PI) / 180;
    let cl = 0;
    if (Math.abs(aoaRad) < stallRad) {
      cl = 2 * Math.PI * aoaRad;
    } else {
      // Post-stall cliff
      const sign = Math.sign(aoaRad);
      cl = sign * 2 * Math.PI * stallRad * Math.exp(-4.5 * (Math.abs(aoaRad) - stallRad));
    }
    // Flaps augment lift coefficient
    cl += this.flaps * 0.45;

    // Induced drag: cd_i = cl^2 / (pi * AR * e)
    const cdInduced = (cl * cl) / (Math.PI * this.aspectRatio * this.oswaldEfficiency);
    // Parasitic base drag + control surface deploy penalties
    let cdParasitic = 0.021;
    if (this.airbrake > 0) cdParasitic += this.airbrake * 0.085;
    if (this.gear) cdParasitic += 0.045;
    if (this.flaps > 0) cdParasitic += this.flaps * 0.035;

    // Wave drag rise near Mach 1.0
    if (this.mach > 0.85) {
      const machOver = Math.max(0, this.mach - 0.85);
      cdParasitic += Math.pow(machOver * 3.5, 2) * 0.09;
    }

    const totalCd = cdParasitic + cdInduced;

    // Aerodynamic force magnitudes
    const liftMag = cl * this.dynamicPressure * this.wingArea;
    const dragMag = totalCd * this.dynamicPressure * this.wingArea;

    // Direction vectors for lift (perpendicular to relative wind and wings) and drag (opposing velocity)
    const liftDir = this._up.clone();
    this._liftVec.copy(liftDir).scale(liftMag);

    if (speed > 1e-3) {
      this._dragVec.copy(this.velocity).normalize().scale(-dragMag);
    } else {
      this._dragVec.set(0, 0, 0);
    }

    // 8. Engine Thrust
    let thrustN = 0;
    if (!this.isFlameout && this.fuel > 0) {
      if (this.throttle <= 1.0) {
        thrustN = this.throttle * this.maxMilitaryThrust;
      } else {
        const abRatio = (this.throttle - 1.0) / 0.5;
        thrustN = this.maxMilitaryThrust + abRatio * (this.maxAfterburnerThrust - this.maxMilitaryThrust);
      }
    }
    this._thrustVec.copy(this._forward).scale(thrustN);

    // 9. Gravity
    const gravityForce = new Vec3(0, -this.mass * this.gravity, 0);

    // 10. Net Forces and Acceleration
    this._accel.set(0, 0, 0)
      .add(this._thrustVec)
      .add(this._liftVec)
      .add(this._dragVec)
      .add(gravityForce)
      .scale(1.0 / this.mass);

    // G-Force Calculation (Sensed normal load factor)
    // Sensed acceleration = (Lift + Thrust normal components) / (mass * g)
    const sensedLiftAccel = liftMag / this.mass;
    this.gForce = (sensedLiftAccel / this.gravity) * Math.cos(this.euler.roll) + Math.sin(this.euler.pitch);
    if (Math.abs(this.gForce) > this.peakG) {
      this.peakG = Math.abs(this.gForce);
    }

    // Structural Integrity & Over-G Damage
    if (Math.abs(this.gForce) > 7.5) {
      this.overGWarning = true;
      const excessG = Math.abs(this.gForce) - 7.5;
      this.damage = Math.min(100, this.damage + excessG * 4.5 * dt);
    } else {
      this.overGWarning = false;
    }

    // Integrate Linear Velocity & Position
    this.velocity.addScaled(this._accel, dt);
    this.position.addScaled(this.velocity, dt);

    // 11. Rotational Dynamics & Control Authority
    // Control surface effectiveness scales with dynamic pressure q / qRef
    const qRef = 0.5 * 1.225 * 160 * 160; // baseline at ~160 m/s (~310 kts)
    const dynamicAuthority = Math.max(0.15, Math.min(1.4, this.dynamicPressure / qRef));

    // Pitch, Roll, Yaw rates
    const pitchRate = this.pitchInput * 2.2 * dynamicAuthority;
    const rollRate = this.rollInput * 3.8 * dynamicAuthority;
    const yawRate = this.yawInput * 0.9 * dynamicAuthority;

    // Pitch damping and natural stability
    const pitchDamping = -this.angularVelocity.x * 2.5;
    const rollDamping = -this.angularVelocity.z * 3.0;
    const yawDamping = -this.angularVelocity.y * 2.0;

    this.angularVelocity.x += (pitchRate + pitchDamping) * dt * 8.0;
    this.angularVelocity.y += (yawRate + yawDamping) * dt * 8.0;
    this.angularVelocity.z += (rollRate + rollDamping) * dt * 8.0;

    // Delta rotation quaternion from angular velocity
    const rotSpeed = this.angularVelocity.length();
    if (rotSpeed > 1e-5) {
      const axis = this.angularVelocity.clone().normalize();
      const halfAngle = (rotSpeed * dt) * 0.5;
      const sinA = Math.sin(halfAngle);
      const cosA = Math.cos(halfAngle);
      // Local angular rotation transformed to aircraft space
      const localDeltaQuat = new Quat(axis.x * sinA, axis.y * sinA, axis.z * sinA, cosA);
      this.orientation.multiply(localDeltaQuat);
    }

    // Ground & Sea level collision boundary
    const minAlt = 1.0;
    if (world && typeof world.getElevationAt === 'function') {
      const terrainElev = world.getElevationAt(this.position.x, this.position.z);
      if (this.position.y < terrainElev + minAlt) {
        this.position.y = terrainElev + minAlt;
        if (this.velocity.y < -5.0 && !this.trappedWire) {
          // Hard impact
          this.damage = 100;
        }
        this.velocity.y = Math.max(0, this.velocity.y);
      }
    } else if (this.position.y < minAlt) {
      this.position.y = minAlt;
      this.velocity.y = Math.max(0, this.velocity.y);
    }
  }

  // Tactical Camera Systems
  getCockpitCamera(outPos = new Vec3(), outTarget = new Vec3()) {
    // Pilot eye point: 0.6m up, 2.8m forward from CG
    this.orientation.transformVector(new Vec3(0, 0.75, 2.8), outPos);
    outPos.add(this.position);

    // Look target along aircraft forward vector
    this.orientation.transformVector(new Vec3(0, 0.70, 50.0), outTarget);
    outTarget.add(this.position);
    return { position: outPos, target: outTarget };
  }

  getChaseCamera(outPos = new Vec3(), outTarget = new Vec3(), distance = 24.0, height = 5.2) {
    // Camera is behind (-z) and slightly above (+y)
    this.orientation.transformVector(new Vec3(0, height, -distance), outPos);
    outPos.add(this.position);

    // Target is slightly ahead of aircraft CG
    this.orientation.transformVector(new Vec3(0, 1.2, 8.0), outTarget);
    outTarget.add(this.position);
    return { position: outPos, target: outTarget };
  }
}
