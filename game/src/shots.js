// SkyFalcon 3D - shots.js
// Deterministic screenshot stages matching competition criteria

import { Vec3, Quat } from './math3d.js';

export function stageShot(name, aircraft, world) {
  world.initRunway();
  world.initRings();
  aircraft.reset();

  if (name === 'chase' || name === 'start') {
    // Shot 1: Dramatic chase view over canyon archipelago with fighter jet banked gracefully
    aircraft.cameraMode = 'chase';
    aircraft.pos = new Vec3(180, 360, -1700);
    aircraft.vel = new Vec3(40, -5, 210);
    aircraft.throttle = 1.25; // Afterburner active
    aircraft.speedKnots = 420;
    aircraft.altitudeFeet = 1180;
    aircraft.headingDeg = 15;
    aircraft.pitchDeg = -4;
    aircraft.rollDeg = 24; // Banked turn
    aircraft.gForce = 2.4;

    aircraft.rot = new Quat().fromEulerDeg(-4, 15, 24);
    aircraft.rot.rotateVector(new Vec3(0, 0, 1), aircraft.forward);
    aircraft.rot.rotateVector(new Vec3(0, 1, 0), aircraft.up);
    aircraft.rot.rotateVector(new Vec3(1, 0, 0), aircraft.right);

    // Active ring 3 ahead
    world.rings[0].cleared = true;
    world.rings[1].cleared = true;
    world.rings[2].active = true;

    return { title: 'CANYON FLIGHT SLALOM', ringsCleared: 2, score: 2500 };
  }

  if (name === 'cockpit') {
    // Shot 2: First-person tactical cockpit view with illuminated instruments and vector HUD
    aircraft.cameraMode = 'cockpit';
    aircraft.pos = new Vec3(420, 325, -1100);
    aircraft.vel = new Vec3(25, -2, 195);
    aircraft.throttle = 0.85;
    aircraft.speedKnots = 385;
    aircraft.altitudeFeet = 1060;
    aircraft.headingDeg = 28;
    aircraft.pitchDeg = 2;
    aircraft.rollDeg = -12;
    aircraft.gForce = 1.2;

    aircraft.rot = new Quat().fromEulerDeg(2, 28, -12);
    aircraft.rot.rotateVector(new Vec3(0, 0, 1), aircraft.forward);
    aircraft.rot.rotateVector(new Vec3(0, 1, 0), aircraft.up);
    aircraft.rot.rotateVector(new Vec3(1, 0, 0), aircraft.right);

    world.rings[0].cleared = true;
    world.rings[1].cleared = true;
    world.rings[2].cleared = true;
    world.rings[3].active = true;

    return { title: 'COCKPIT TACTICAL HUD', ringsCleared: 3, score: 3800 };
  }

  if (name === 'rings') {
    // Shot 3: High-G aerobatic slalom banking right through neon glowing Target Ring 5
    aircraft.cameraMode = 'chase';
    aircraft.pos = new Vec3(720, 285, -160);
    aircraft.vel = new Vec3(-30, -5, 205);
    aircraft.throttle = 1.35; // Maximum afterburner
    aircraft.speedKnots = 440;
    aircraft.altitudeFeet = 935;
    aircraft.headingDeg = 350;
    aircraft.pitchDeg = -2;
    aircraft.rollDeg = 48; // Steep 48-degree high-G turn
    aircraft.gForce = 3.8;

    aircraft.rot = new Quat().fromEulerDeg(-2, 350, 48);
    aircraft.rot.rotateVector(new Vec3(0, 0, 1), aircraft.forward);
    aircraft.rot.rotateVector(new Vec3(0, 1, 0), aircraft.up);
    aircraft.rot.rotateVector(new Vec3(1, 0, 0), aircraft.right);

    for (let i = 0; i < 4; i++) world.rings[i].cleared = true;
    world.rings[4].active = true;

    return { title: 'AERIAL RING SLALOM', ringsCleared: 4, score: 5400 };
  }

  if (name === 'runway' || name === 'end') {
    // Shot 4: Precision naval airbase runway approach, flaps extended, gear down
    aircraft.cameraMode = 'chase';
    aircraft.pos = new Vec3(0, 110, 1150); // Approaching runway threshold at Z=1300
    aircraft.vel = new Vec3(0, -6, 85);
    aircraft.throttle = 0.45;
    aircraft.flaps = true;
    aircraft.gear = true;
    aircraft.speedKnots = 165;
    aircraft.altitudeFeet = 360;
    aircraft.headingDeg = 0;
    aircraft.pitchDeg = 3.5; // Landing flare attitude
    aircraft.rollDeg = 0;
    aircraft.gForce = 1.0;

    aircraft.rot = new Quat().fromEulerDeg(3.5, 0, 0);
    aircraft.rot.rotateVector(new Vec3(0, 0, 1), aircraft.forward);
    aircraft.rot.rotateVector(new Vec3(0, 1, 0), aircraft.up);
    aircraft.rot.rotateVector(new Vec3(1, 0, 0), aircraft.right);

    // All rings completed, lining up with runway
    for (let i = 0; i < 12; i++) world.rings[i].cleared = true;

    return { title: 'RUNWAY FINAL APPROACH', ringsCleared: 12, score: 14500 };
  }

  return { title: 'AIR COURSE SLALOM', ringsCleared: 0, score: 0 };
}
