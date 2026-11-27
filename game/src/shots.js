/**
 * SkyFalcon 3D - Deterministic Screenshot Staging Engine
 * Sets up aircraft state, mission scenario, camera position, and flight attitude
 * for the 4 required iconic competition captures.
 */

import { SORTIE_TYPES } from './world.js';

export function stageShot(name, aircraft, world) {
  if (!aircraft || !world) return;

  switch (name) {
    case 'carrier': {
      // 1. CARRIER: Naval carrier 3-wire trap final approach attitude
      // Positioned on a 3.5-degree glideslope directly aligned with CVN-78 flight deck (deck at z=1950)
      world.initSortie(SORTIE_TYPES.CARRIER_LANDING);
      aircraft.position.set(0, 38.0, 1480);
      aircraft.velocity.set(0, -3.2, 72); // ~140 knots on-speed approach
      // Nose-up attitude for high AoA carrier approach (approx 7.5 deg pitch up)
      aircraft.orientation.setFromEuler(0.13, 0, 0);
      aircraft.gear = true;
      aircraft.flaps = 1.0;
      aircraft.hook = true;
      aircraft.airbrake = 0.0;
      aircraft.throttle = 0.72; // on-speed approach power
      aircraft.cameraMode = 'chase';
      aircraft.fuel = 65.0;
      break;
    }

    case 'wildfire': {
      // 2. WILDFIRE: Low-level mountain pass retardant drop over blazing forest wildfire
      world.initSortie(SORTIE_TYPES.WILDFIRE_BOMBER);
      const targetFire = world.wildfires[1] || { pos: { x: -500, y: 180, z: 1650 } };
      aircraft.position.set(targetFire.pos.x, targetFire.pos.y + 65.0, targetFire.pos.z - 80.0);
      aircraft.velocity.set(0, 0, 110);
      aircraft.orientation.setFromEuler(-0.04, 0, 0);
      aircraft.gear = false;
      aircraft.flaps = 0.5;
      aircraft.isDroppingRetardant = true;
      aircraft.retardantGallons = 2400;
      aircraft.throttle = 0.85;
      aircraft.cameraMode = 'chase';
      aircraft.fuel = 82.0;

      // Seed immediate retardant drop impact
      world.recordRetardantDrop(aircraft.position, 150);
      break;
    }

    case 'cockpit': {
      // 3. COCKPIT: First-person cockpit view with luminous HUD pitch ladder, fuel gauge, ILS crosshairs centered
      world.initSortie(SORTIE_TYPES.CANYON_SLALOM);
      aircraft.position.set(0, 350.0, 450.0);
      aircraft.velocity.set(0, -2.0, 160.0);
      aircraft.orientation.setFromEuler(0.02, 0, 0);
      aircraft.cameraMode = 'cockpit';
      aircraft.throttle = 0.90;
      aircraft.flaps = 0.0;
      aircraft.gear = false;
      aircraft.fuel = 78.5;
      aircraft.retardantGallons = 3000;
      break;
    }

    case 'slalom': {
      // 4. SLALOM: High-G supersonic 45-degree bank through glowing canyon slalom ring with full afterburner
      world.initSortie(SORTIE_TYPES.CANYON_SLALOM);
      const targetRing = world.rings[2] || { pos: { x: -380, y: 260, z: 1250 } };
      aircraft.position.set(targetRing.pos.x + 15, targetRing.pos.y - 2, targetRing.pos.z - 45);
      aircraft.velocity.set(-30, 10, 240); // high speed
      // 45-degree aggressive tactical bank angle (roll ~0.785 rad, pitch ~0.15 rad)
      aircraft.orientation.setFromEuler(0.15, -0.4, 0.785);
      aircraft.throttle = 1.45; // Afterburner active!
      aircraft.afterburner = true;
      aircraft.gear = false;
      aircraft.flaps = 0.0;
      aircraft.gForce = 5.8;
      aircraft.peakG = 6.4;
      aircraft.cameraMode = 'chase';
      aircraft.fuel = 54.0;
      break;
    }

    default:
      console.warn(`[stageShot] Unknown shot identifier: ${name}`);
      break;
  }

  // Force one physics step sync
  aircraft.update(0.001, world);
}
