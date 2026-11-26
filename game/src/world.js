// SkyFalcon 3D - world.js
// Procedural Island, Airbase Runway & Slalom Target Rings Course

import { Vec3 } from './math3d.js';

export class Ring {
  constructor(id, x, y, z, rotY = 0) {
    this.id = id;
    this.pos = new Vec3(x, y, z);
    this.radius = 32.0;
    this.rotY = rotY; // Heading of the ring
    this.cleared = false;
    this.active = false;
  }

  checkPass(prevPos, curPos) {
    if (this.cleared) return false;
    // Check if path intersects the ring's plane within its radius
    const toCur = new Vec3().copy(curPos).sub(this.pos);
    const toPrev = new Vec3().copy(prevPos).sub(this.pos);

    // Ring normal vector based on rotY
    const normal = new Vec3(Math.sin(this.rotY), 0, Math.cos(this.rotY));
    const dotPrev = toPrev.dot(normal);
    const dotCur = toCur.dot(normal);

    // Crossed plane?
    if ((dotPrev <= 0 && dotCur >= 0) || (dotPrev >= 0 && dotCur <= 0)) {
      // Interpolate point of crossing
      const denom = (dotPrev - dotCur);
      const t = denom !== 0 ? Math.abs(dotPrev) / Math.abs(denom) : 0.5;
      const crossPoint = new Vec3().copy(prevPos).lerp(curPos, t);
      const distToCenter = crossPoint.sub(this.pos).length();

      if (distToCenter <= this.radius * 1.25) {
        this.cleared = true;
        return true;
      }
    }
    return false;
  }
}

export class World {
  constructor() {
    this.initRunway();
    this.initRings();
  }

  initRunway() {
    // Airbase runway parameters
    this.runway = {
      pos: new Vec3(0, 4.0, 2400),
      length: 2200,
      width: 80,
      headingDeg: 0, // Points along Z axis
      thresholdZ: 1300,
      endZ: 3500,
      lights: []
    };

    // Generate runway edge & centerline lights
    const halfW = this.runway.width / 2;
    for (let z = this.runway.thresholdZ; z <= this.runway.endZ; z += 60) {
      this.runway.lights.push(new Vec3(-halfW, 4.5, z)); // Left edge (white)
      this.runway.lights.push(new Vec3(halfW, 4.5, z));  // Right edge (white)
    }
  }

  initRings() {
    // 12 Target rings arranged in a thrilling aerobatic canyon & bay course
    this.rings = [
      new Ring(1,   0,   420, -2600, 0),             // 1. Entry gate
      new Ring(2,   80,  380, -2000, 0.1),           // 2. Canyon mouth
      new Ring(3,  320,  340, -1400, 0.35),          // 3. Banking right over mountain ridge
      new Ring(4,  650,  310,  -800, 0.55),          // 4. Slalom right
      new Ring(5,  750,  280,  -100, 0.15),          // 5. Valley descent
      new Ring(6,  450,  250,   600, -0.45),         // 6. Hard left canyon curve
      new Ring(7,    0,  220,  1100, -0.2),          // 7. Low-level valley pass
      new Ring(8, -420,  260,  1400, -0.65),         // 8. Banking left over coastal bay
      new Ring(9, -700,  320,  1800, -0.1),          // 9. Bay apex
      new Ring(10, -500, 260,  2300, 0.5),           // 10. Turnback toward runway approach
      new Ring(11, -180, 180,  2000, 0.75),          // 11. Final turn
      new Ring(12,    0, 110,  1500, 0.0),           // 12. Runway alignment outer marker
    ];

    if (this.rings.length > 0) {
      this.rings[0].active = true;
    }
  }

  getActiveRing() {
    for (const r of this.rings) {
      if (!r.cleared) return r;
    }
    return null;
  }

  getClearedCount() {
    return this.rings.filter(r => r.cleared).length;
  }

  getElevationAt(x, z) {
    // Procedural multi-frequency mountain island elevation
    // High mountain ridges on sides, open canyon corridor and ocean bay in center
    const r = Math.sqrt(x * x + z * z);
    if (r > 4200) return 0; // Deep ocean

    // Base island falloff
    const islandMask = Math.max(0, 1.0 - (r / 3800));

    // Valley mask preserving the runway & approach flight corridor
    const corridorMask = Math.min(1.0, (Math.abs(x) / 380));

    // Procedural noise mountains
    const n1 = Math.sin(x * 0.0022) * Math.cos(z * 0.0022);
    const n2 = Math.sin(x * 0.0051 + 1.2) * Math.cos(z * 0.0048);
    const n3 = Math.sin(x * 0.012 - 0.8) * Math.sin(z * 0.011 + 0.4);

    let height = (n1 * 260 + n2 * 140 + n3 * 60) * corridorMask * islandMask;

    // Runway plateau flattening
    if (Math.abs(x) < 180 && z > 1000 && z < 3700) {
      height = 4.0; // Runway elevation
    }

    return Math.max(0, height);
  }
}
