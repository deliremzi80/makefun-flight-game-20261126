/**
 * SkyFalcon 3D - Procedural World & Tactical Mission Environment
 * Supports Sortie 1 (Canyon Slalom), Sortie 2 (Wildfire Suppression), Sortie 3 (Naval Carrier Trap).
 */

import { Vec3 } from './aircraft.js';

export const SORTIE_TYPES = {
  CANYON_SLALOM: 'CANYON_SLALOM',
  WILDFIRE_BOMBER: 'WILDFIRE_BOMBER',
  CARRIER_LANDING: 'CARRIER_LANDING'
};

export class TargetRing {
  constructor(id, x, y, z, rotY = 0, radius = 28.0) {
    this.id = id;
    this.pos = new Vec3(x, y, z);
    this.rotY = rotY; // radians
    this.radius = radius;
    this.cleared = false;
    this.glowColor = '#00ffcc';
  }

  // Detect whether aircraft trajectory crossed the ring's plane within the ring aperture
  checkPass(prevPos, curPos) {
    if (this.cleared) return false;

    // Normal vector of the ring plane
    const nx = Math.sin(this.rotY);
    const nz = Math.cos(this.rotY);

    // Signed distances from ring plane
    const dPrev = (prevPos.x - this.pos.x) * nx + (prevPos.z - this.pos.z) * nz;
    const dCur = (curPos.x - this.pos.x) * nx + (curPos.z - this.pos.z) * nz;

    // Check if crossing plane
    if (dPrev * dCur <= 0 && Math.abs(dPrev - dCur) > 1e-4) {
      const t = Math.abs(dPrev) / (Math.abs(dPrev) + Math.abs(dCur));
      const ix = prevPos.x + (curPos.x - prevPos.x) * t;
      const iy = prevPos.y + (curPos.y - prevPos.y) * t;
      const iz = prevPos.z + (curPos.z - prevPos.z) * t;

      const distSq = (ix - this.pos.x) ** 2 + (iy - this.pos.y) ** 2 + (iz - this.pos.z) ** 2;
      if (distSq <= this.radius * this.radius) {
        this.cleared = true;
        return true;
      }
    }
    return false;
  }
}

export class WildfireFront {
  constructor(id, x, y, z, radius = 45.0) {
    this.id = id;
    this.pos = new Vec3(x, y, z);
    this.radius = radius;
    this.intensity = 100.0; // %
    this.smokeHeight = 220.0 + Math.random() * 80.0;
    this.extinguished = false;
  }

  applyRetardant(impactPos, dropRadius = 65.0, amount = 150.0) {
    if (this.extinguished) return 0;
    const dx = impactPos.x - this.pos.x;
    const dz = impactPos.z - this.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    if (dist <= this.radius + dropRadius) {
      const factor = Math.max(0.2, 1.0 - dist / (this.radius + dropRadius));
      const damage = (amount / 20.0) * factor;
      this.intensity = Math.max(0, this.intensity - damage);
      if (this.intensity <= 0) {
        this.extinguished = true;
      }
      return damage;
    }
    return 0;
  }
}

export class World {
  constructor(sortieType = SORTIE_TYPES.CANYON_SLALOM) {
    this.sortieType = sortieType;
    this.time = 0;

    // Sortie 1: Canyon Slalom Rings
    this.rings = [];
    this.ringsClearedCount = 0;

    // Sortie 2: Wildfire Fronts
    this.wildfires = [];
    this.containmentScore = 0;
    this.retardantImpacts = [];

    // Sortie 3: US Navy Carrier CVN-78 Specs
    this.carrier = {
      name: 'USS Gerald R. Ford (CVN-78)',
      pos: new Vec3(0, 8.0, 1950),
      length: 330,
      width: 75,
      deckHeight: 8.0,
      // 4 arrestor wires (cross-deck pendants) at z coordinates
      arrestorWires: [1900, 1930, 1960, 1990],
      // Optical Landing System (FLOLS "meatball")
      flols: {
        pos: new Vec3(-42, 18.0, 1950),
        glideAngleDeg: 3.5, // Standard 3.5-degree glideslope
        datumRange: 4500     // Visual beacon reach in meters
      },
      // ILS Beacon for Carrier Approach
      ils: {
        pos: new Vec3(0, 8.0, 1950),
        runwayHeadingDeg: 0,
        glideAngleDeg: 3.5
      }
    };

    // Initialize Active Sortie Environment
    this.initSortie(sortieType);
  }

  initSortie(type) {
    this.sortieType = type;
    this.rings = [];
    this.wildfires = [];
    this.retardantImpacts = [];
    this.ringsClearedCount = 0;
    this.containmentScore = 0;

    if (type === SORTIE_TYPES.CANYON_SLALOM) {
      this.initCanyonRings();
    } else if (type === SORTIE_TYPES.WILDFIRE_BOMBER) {
      this.initWildfires();
    } else if (type === SORTIE_TYPES.CARRIER_LANDING) {
      // Carrier ready at ocean coordinate (0, 8.0, 1950)
    }
  }

  initCanyonRings() {
    // 12 aerial neon gates through canyon corridors and coastal bay
    const waypoints = [
      { x: 0, y: 380, z: 300, rotY: 0 },
      { x: -180, y: 320, z: 750, rotY: -0.3 },
      { x: -380, y: 260, z: 1250, rotY: -0.5 },
      { x: -450, y: 220, z: 1800, rotY: -0.2 },
      { x: -280, y: 190, z: 2350, rotY: 0.3 },
      { x: 50, y: 210, z: 2850, rotY: 0.6 },
      { x: 420, y: 240, z: 3350, rotY: 0.4 },
      { x: 650, y: 290, z: 3900, rotY: 0.1 },
      { x: 550, y: 330, z: 4500, rotY: -0.4 },
      { x: 220, y: 310, z: 5050, rotY: -0.6 },
      { x: -120, y: 260, z: 5550, rotY: -0.2 },
      { x: 0, y: 220, z: 6100, rotY: 0 }
    ];

    waypoints.forEach((wp, idx) => {
      this.rings.push(new TargetRing(idx + 1, wp.x, wp.y, wp.z, wp.rotY, 28.0));
    });
  }

  initWildfires() {
    // 6 wildfire fronts clustered along the eastern mountain ridge and pine valley
    const fireLocations = [
      { x: -350, z: 1200 },
      { x: -500, z: 1650 },
      { x: -280, z: 2100 },
      { x: 380, z: 2600 },
      { x: 520, z: 3150 },
      { x: 210, z: 3800 }
    ];

    fireLocations.forEach((loc, idx) => {
      const y = this.getElevationAt(loc.x, loc.z) + 2.0;
      this.wildfires.push(new WildfireFront(idx + 1, loc.x, y, loc.z, 45.0));
    });
  }

  recordRetardantDrop(aircraftPos, gallonsDropped) {
    // Retardant trajectory drops under gravity to terrain
    const impactZ = aircraftPos.z + 40;
    const impactX = aircraftPos.x;
    const impactY = this.getElevationAt(impactX, impactZ);
    const impactPos = new Vec3(impactX, impactY, impactZ);

    this.retardantImpacts.push({
      pos: impactPos,
      time: this.time,
      radius: 50.0
    });

    // Check each wildfire front
    let totalExtinguishEffect = 0;
    this.wildfires.forEach(wf => {
      totalExtinguishEffect += wf.applyRetardant(impactPos, 60.0, gallonsDropped);
    });
    this.containmentScore = Math.min(100, this.containmentScore + totalExtinguishEffect * 0.4);
  }

  update(dt, aircraft) {
    this.time += dt;

    if (this.sortieType === SORTIE_TYPES.CANYON_SLALOM) {
      const prevPos = aircraft.position.clone().sub(aircraft.velocity.clone().scale(dt));
      const curPos = aircraft.position;

      this.rings.forEach(ring => {
        if (ring.checkPass(prevPos, curPos)) {
          this.ringsClearedCount++;
        }
      });
    }

    // Clean up old retardant splash markers (> 20s)
    if (this.retardantImpacts.length > 50) {
      this.retardantImpacts.shift();
    }
  }

  // Realistic Procedural Island & Mountain Terrain Elevation
  getElevationAt(x, z) {
    // Ocean basin outer boundary
    const distFromOrigin = Math.sqrt(x * x + z * z);
    if (distFromOrigin > 8500) return 0; // open ocean

    // Runway plateau near origin (x between -60 and 60, z between -100 and 1500)
    if (Math.abs(x) < 80 && z >= -200 && z <= 1200) {
      return 15.0; // Runway coastal plateau
    }

    // Canyon cut through center
    const canyonFactor = Math.sin(z * 0.0015) * 350.0;
    const distToCanyonCenter = Math.abs(x - canyonFactor);

    // Multi-octave mountain ridges
    const ridge1 = Math.sin(x * 0.002) * Math.cos(z * 0.0018) * 380;
    const ridge2 = Math.sin((x + 1200) * 0.004) * Math.sin((z - 800) * 0.0035) * 190;
    const ridge3 = Math.cos(x * 0.008 + z * 0.007) * 65;

    let elevation = 120 + ridge1 + ridge2 + ridge3;

    // Carve canyon riverbed
    if (distToCanyonCenter < 280) {
      const carve = (1.0 - distToCanyonCenter / 280.0) * 260.0;
      elevation = Math.max(10.0, elevation - carve);
    }

    // Island coast attenuation
    const edgeFade = Math.max(0, Math.min(1, (8500 - distFromOrigin) / 1800.0));
    return Math.max(0, elevation * edgeFade);
  }

  // Carrier FLOLS (Fresnel Lens Optical Landing System) Ball Calculation
  // Returns: { ballOffset: number (-1 = too low, 0 = on glidepath, +1 = too high), inCone: boolean }
  getMeatballStatus(aircraftPos) {
    const flolsPos = this.carrier.flols.pos;
    const dx = aircraftPos.x - flolsPos.x;
    const dy = aircraftPos.y - flolsPos.y;
    const dz = aircraftPos.z - flolsPos.z;

    // Approaching carrier landing deck from -z towards +z
    const range = -dz;
    if (range < 50 || range > 4500) {
      return { ballOffset: 0, inCone: false };
    }

    // Nominal glideslope altitude at this range: range * tan(3.5 deg)
    const nominalAlt = flolsPos.y + range * Math.tan((3.5 * Math.PI) / 180.0);
    const altError = aircraftPos.y - nominalAlt;

    // Normalizing error to ball offset: +/- 1.0 corresponds to +/- 18 meters error at 1000m range
    const allowableError = Math.max(8.0, range * 0.02);
    const ballOffset = Math.max(-1.5, Math.min(1.5, altError / allowableError));

    // Lateral alignment cone: +/- 6 degrees
    const lateralAngleDeg = Math.abs(Math.atan2(dx, range)) * (180 / Math.PI);
    const inCone = lateralAngleDeg <= 6.0;

    return { ballOffset, inCone, range, altError };
  }
}
