/**
 * Deterministic Screenshot Staging Engine
 * Sets up iconic cinematic vignettes for camera captures.
 */

/**
 * Configure aircraft and world environment for a specific named screenshot
 * @param {string} name 'chase' | 'cockpit' | 'rings' | 'runway'
 * @param {Object} aircraft 6-DOF Aircraft instance
 * @param {Object} world Simulation world & environment
 * @returns {Object} Staged shot parameters and description
 */
export function stageShot(name, aircraft, world = {}) {
  console.log(`[stageShot] Configuring deterministic staging scenario: "${name}"`);

  switch (name) {
    case 'chase': {
      // Supersonic jet banked gracefully over island canyon with afterburner glowing
      aircraft.cameraMode = 'chase';
      aircraft.position.set(1450, 680, -920);
      aircraft.velocity.set(120, 15, -340); // ~360 m/s (~Mach 1.15)
      aircraft.orientation.setFromEuler(
        (9 * Math.PI) / 180,   // +9 deg pitch climb
        (-25 * Math.PI) / 180, // heading 335 deg
        (38 * Math.PI) / 180   // +38 deg graceful bank
      );
      aircraft.euler = aircraft.orientation.toEuler();
      aircraft.throttle = 1.45; // Max Afterburner
      aircraft.afterburner = true;
      aircraft.airbrake = 0;
      aircraft.flaps = 0;
      aircraft.gear = false;
      aircraft.speed = 360;
      aircraft.speedKnots = 700;
      aircraft.gForce = 2.4;
      aircraft.isStalling = false;

      if (world.environment) {
        world.environment.sunElevation = 24; // Golden canyon light
        world.environment.sunAzimuth = 195;
        world.environment.cloudDensity = 0.28;
      }
      return {
        name: 'chase',
        description: 'Supersonic jet banked gracefully over island canyon with afterburner glowing',
        camera: aircraft.getChaseCamera(),
      };
    }

    case 'cockpit': {
      // First-person cockpit view with luminous HUD instruments aligned on target ring
      aircraft.cameraMode = 'cockpit';
      aircraft.position.set(0, 320, -500);
      aircraft.velocity.set(0, 0, -220); // ~220 m/s (~430 KT)
      aircraft.orientation.setFromEuler(0, 0, 0); // Level flight
      aircraft.euler = aircraft.orientation.toEuler();
      aircraft.throttle = 0.88;
      aircraft.afterburner = false;
      aircraft.airbrake = 0;
      aircraft.flaps = 0;
      aircraft.gear = false;
      aircraft.speed = 220;
      aircraft.speedKnots = 428;
      aircraft.gForce = 1.0;
      aircraft.isStalling = false;

      // Position target ring directly ahead in the reticle crosshair
      if (world.activeRing) {
        world.activeRing.position = { x: 0, y: 320, z: -1100 };
      }
      return {
        name: 'cockpit',
        description: 'First-person cockpit view with luminous HUD instruments aligned on target ring',
        camera: aircraft.getCockpitCamera(),
      };
    }

    case 'rings': {
      // Steep 48-degree high-G bank through glowing neon target ring
      aircraft.cameraMode = 'chase';
      aircraft.position.set(380, 240, -1820);
      aircraft.velocity.set(-145, 20, -210); // High-rate turning velocity
      aircraft.orientation.setFromEuler(
        (12 * Math.PI) / 180,  // +12 deg pitch pull
        (-40 * Math.PI) / 180, // heading 320 deg
        (-48 * Math.PI) / 180  // -48 deg steep high-G bank
      );
      aircraft.euler = aircraft.orientation.toEuler();
      aircraft.throttle = 1.25;
      aircraft.afterburner = true;
      aircraft.airbrake = 0;
      aircraft.flaps = 0;
      aircraft.gear = false;
      aircraft.speed = 260;
      aircraft.speedKnots = 505;
      aircraft.gForce = 5.2; // 5.2G pull
      aircraft.isStalling = false;

      // Position neon ring directly framing the aircraft pass
      if (world.activeRing) {
        world.activeRing.position = { x: 375, y: 242, z: -1830 };
        world.activeRing.radius = 28;
        world.activeRing.color = '#00ffff';
      }
      return {
        name: 'rings',
        description: 'Steep 48-degree high-G bank through glowing neon target ring',
        camera: aircraft.getChaseCamera(),
      };
    }

    case 'runway': {
      // Precision naval airbase runway approach attitude, flaps down, gear down
      aircraft.cameraMode = 'chase';
      aircraft.position.set(0, 52, 650); // Final approach glide path
      aircraft.velocity.set(0, -3.8, -72); // ~72 m/s (~140 KT approach speed)
      aircraft.orientation.setFromEuler(
        (5.5 * Math.PI) / 180, // 5.5 deg nose-up landing flare attitude
        0,
        0
      );
      aircraft.euler = aircraft.orientation.toEuler();
      aircraft.throttle = 0.48; // Approach power
      aircraft.afterburner = false;
      aircraft.airbrake = 0.35; // Spoilers partially deployed
      aircraft.flaps = 1.0; // Full flaps
      aircraft.gear = true; // Landing gear locked down
      aircraft.speed = 72;
      aircraft.speedKnots = 140;
      aircraft.altitudeFt = 170;
      aircraft.gForce = 1.0;
      aircraft.isStalling = false;

      if (world.runway) {
        world.runway.position = { x: 0, y: 0, z: -200 };
      }
      return {
        name: 'runway',
        description: 'Precision naval airbase runway approach attitude, flaps down, gear down',
        camera: aircraft.getChaseCamera(),
      };
    }

    default:
      console.warn(`[stageShot] Unknown shot profile name: "${name}"`);
      return {
        name,
        description: 'Custom staging configuration',
        camera: aircraft.getCameraView(),
      };
  }
}

export default stageShot;
