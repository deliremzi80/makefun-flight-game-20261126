/**
 * SkyFalcon 3D - Tactical Avionics HUD (Head-Up Display)
 * Authentic military collimated vector symbology: roll-stabilized pitch ladder,
 * airspeed/altitude scrolling tapes, compass tape, energy-maneuverability cluster,
 * fuel telemetry, retardant payload gauge, and carrier ILS/FLOLS meatball overlay.
 */

export default class TacticalHUD {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.greenPrimary = '#00ff66';
    this.greenGlow = 'rgba(0, 255, 102, 0.4)';
    this.amberWarning = '#ffaa00';
    this.redAlert = '#ff2233';
  }

  resize() {
    if (this.canvas.width !== window.innerWidth || this.canvas.height !== window.innerHeight) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
  }

  render(aircraft, world) {
    this.resize();
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.font = 'bold 12px "Courier New", monospace';

    // 1. Center Flight Path Vector (Boresight & Velocity Vector)
    this.drawBoresight(ctx, cx, cy);
    this.drawFlightPathMarker(ctx, cx, cy, aircraft);

    // 2. Roll-Stabilized Pitch Ladder & Horizon Line
    this.drawPitchLadder(ctx, cx, cy, aircraft);

    // 3. Left Airspeed Tape
    this.drawAirspeedTape(ctx, cx - 220, cy, aircraft);

    // 4. Right Altitude & VSI Tape
    this.drawAltitudeTape(ctx, cx + 220, cy, aircraft);

    // 5. Top Compass Heading Tape
    this.drawCompassTape(ctx, cx, 65, aircraft);

    // 6. Tactical Telemetry & Engine Cluster (Bottom Left)
    this.drawEngineCluster(ctx, 40, h - 80, aircraft);

    // 7. Fuel & Structural Integrity System (Bottom Center-Left)
    this.drawFuelSystem(ctx, cx - 180, h - 45, aircraft);

    // 8. Payload Status (Retardant for Sortie 2)
    if (world && world.sortieType === 'WILDFIRE_BOMBER') {
      this.drawPayloadGauge(ctx, cx + 50, h - 45, aircraft, world);
    }

    // 9. Annunciator Panel (Gear, Flaps, Airbrake, Hook)
    this.drawAnnunciatorPanel(ctx, w - 190, h - 140, aircraft);

    // 10. Carrier Landing Aids: ILS Glideslope needles & FLOLS Meatball
    if (world && world.carrier) {
      this.drawCarrierLandingAids(ctx, cx, cy, aircraft, world);
    }

    // 11. Over-G Alert Banner
    if (aircraft.overGWarning) {
      this.drawOverGBanner(ctx, cx, cy - 120, aircraft);
    }

    ctx.restore();
  }

  drawBoresight(ctx, cx, cy) {
    ctx.strokeStyle = this.greenPrimary;
    ctx.lineWidth = 1.8;
    ctx.shadowColor = this.greenGlow;
    ctx.shadowBlur = 8;

    // Small inverted 'T' crosshair at gun boresight center
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx - 4, cy);
    ctx.moveTo(cx + 4, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx, cy - 2);
    ctx.stroke();
  }

  drawFlightPathMarker(ctx, cx, cy, aircraft) {
    // Flight Path Marker (Velocity Vector) deflected by AoA and Sideslip
    const px = cx + aircraft.sideslipDeg * 14.0;
    const py = cy + aircraft.aoaDeg * 12.0;

    ctx.strokeStyle = this.greenPrimary;
    ctx.lineWidth = 2.0;
    ctx.shadowColor = this.greenGlow;
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.moveTo(px - 14, py);
    ctx.lineTo(px - 6, py);
    ctx.moveTo(px + 6, py);
    ctx.lineTo(px + 14, py);
    ctx.moveTo(px, py - 6);
    ctx.lineTo(px, py - 12);
    ctx.stroke();
  }

  drawPitchLadder(ctx, cx, cy, aircraft) {
    const roll = aircraft.euler.roll;
    const pitchDeg = (aircraft.euler.pitch * 180) / Math.PI;
    const pixelsPerDeg = 8.0;

    ctx.save();
    ctx.translate(cx, cy);
    // Roll rotates the pitch ladder counter to aircraft bank
    ctx.rotate(-roll);

    ctx.strokeStyle = this.greenPrimary;
    ctx.fillStyle = this.greenPrimary;
    ctx.lineWidth = 1.6;

    // Center Horizon Line (0 deg)
    const horizonOffset = pitchDeg * pixelsPerDeg;
    ctx.beginPath();
    ctx.moveTo(-140, horizonOffset);
    ctx.lineTo(-30, horizonOffset);
    ctx.moveTo(30, horizonOffset);
    ctx.lineTo(140, horizonOffset);
    ctx.stroke();

    // Rung steps: +/- 10, 20, 30, 45, 60, 75
    const rungs = [-75, -60, -45, -30, -20, -10, 10, 20, 30, 45, 60, 75];
    rungs.forEach(deg => {
      const y = (pitchDeg - deg) * pixelsPerDeg;
      if (Math.abs(y) > 280) return; // cull off-screen rungs

      const isPositive = deg > 0;
      const rungWidth = Math.abs(deg) >= 45 ? 55 : 40;

      ctx.beginPath();
      if (isPositive) {
        // Solid line with downward ticks for climb
        ctx.moveTo(-rungWidth, y);
        ctx.lineTo(-18, y);
        ctx.lineTo(-18, y + 6);

        ctx.moveTo(18, y + 6);
        ctx.lineTo(18, y);
        ctx.lineTo(rungWidth, y);
      } else {
        // Dashed lines with upward ticks for dive
        ctx.setLineDash([4, 4]);
        ctx.moveTo(-rungWidth, y);
        ctx.lineTo(-18, y);
        ctx.setLineDash([]);
        ctx.lineTo(-18, y - 6);

        ctx.moveTo(18, y - 6);
        ctx.lineTo(18, y);
        ctx.setLineDash([4, 4]);
        ctx.lineTo(rungWidth, y);
        ctx.setLineDash([]);
      }
      ctx.stroke();

      // Pitch angle numerals
      ctx.fillText(Math.abs(deg).toString(), rungWidth + 6, y + 4);
      ctx.fillText(Math.abs(deg).toString(), -rungWidth - 22, y + 4);
    });

    ctx.restore();
  }

  drawAirspeedTape(ctx, x, cy, aircraft) {
    const kts = aircraft.indicatedAirspeedKnots;
    const tapeHeight = 260;
    const pixelsPerKnot = 1.2;

    ctx.strokeStyle = this.greenPrimary;
    ctx.fillStyle = this.greenPrimary;
    ctx.lineWidth = 1.5;

    // Outer framing bracket
    ctx.strokeRect(x - 55, cy - tapeHeight * 0.5, 55, tapeHeight);

    // Scrolling tick marks every 10 knots
    const baseKnot = Math.floor(kts / 10) * 10;
    for (let k = baseKnot - 50; k <= baseKnot + 50; k += 10) {
      if (k < 0) continue;
      const y = cy - (k - kts) * pixelsPerKnot;
      if (y < cy - tapeHeight * 0.5 || y > cy + tapeHeight * 0.5) continue;

      ctx.beginPath();
      const isMajor = k % 50 === 0;
      ctx.moveTo(x, y);
      ctx.lineTo(x - (isMajor ? 14 : 7), y);
      ctx.stroke();

      if (isMajor) {
        ctx.fillText(k.toString(), x - 42, y + 4);
      }
    }

    // Digital Airspeed Readout Box at center
    ctx.fillStyle = 'rgba(0, 20, 10, 0.85)';
    ctx.fillRect(x - 62, cy - 14, 58, 28);
    ctx.strokeStyle = this.greenPrimary;
    ctx.strokeRect(x - 62, cy - 14, 58, 28);
    ctx.fillStyle = this.greenPrimary;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(Math.round(kts).toString().padStart(3, ' '), x - 54, cy + 5);

    // Mach number readout
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText(`M ${aircraft.mach.toFixed(2)}`, x - 50, cy + tapeHeight * 0.5 + 20);
  }

  drawAltitudeTape(ctx, x, cy, aircraft) {
    const altFeet = aircraft.altitudeMSL * 3.28084;
    const tapeHeight = 260;
    const pixelsPerFoot = 0.35;

    ctx.strokeStyle = this.greenPrimary;
    ctx.fillStyle = this.greenPrimary;
    ctx.lineWidth = 1.5;

    // Outer framing bracket
    ctx.strokeRect(x, cy - tapeHeight * 0.5, 65, tapeHeight);

    // Scrolling tick marks every 100 feet
    const baseAlt = Math.floor(altFeet / 100) * 100;
    for (let a = baseAlt - 400; a <= baseAlt + 400; a += 100) {
      if (a < 0) continue;
      const y = cy - (a - altFeet) * pixelsPerFoot;
      if (y < cy - tapeHeight * 0.5 || y > cy + tapeHeight * 0.5) continue;

      ctx.beginPath();
      const isMajor = a % 500 === 0;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (isMajor ? 16 : 8), y);
      ctx.stroke();

      if (isMajor) {
        ctx.fillText((a / 100).toFixed(0), x + 20, y + 4);
      }
    }

    // Digital Altitude Readout Box at center
    ctx.fillStyle = 'rgba(0, 20, 10, 0.85)';
    ctx.fillRect(x + 4, cy - 14, 66, 28);
    ctx.strokeStyle = this.greenPrimary;
    ctx.strokeRect(x + 4, cy - 14, 66, 28);
    ctx.fillStyle = this.greenPrimary;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(Math.round(altFeet).toString().padStart(4, ' '), x + 10, cy + 5);

    // Radar Altimeter / Vertical Speed Indicator
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText(`VS ${Math.round(aircraft.verticalSpeedFPM)}`, x + 4, cy + tapeHeight * 0.5 + 20);
  }

  drawCompassTape(ctx, cx, y, aircraft) {
    let headingDeg = (aircraft.euler.yaw * (180 / Math.PI)) % 360;
    if (headingDeg < 0) headingDeg += 360;

    const tapeWidth = 320;
    const pixelsPerDeg = 2.8;

    ctx.strokeStyle = this.greenPrimary;
    ctx.fillStyle = this.greenPrimary;
    ctx.lineWidth = 1.5;

    // Top border bracket
    ctx.strokeRect(cx - tapeWidth * 0.5, y - 22, tapeWidth, 32);

    // Lubber line indicator
    ctx.beginPath();
    ctx.moveTo(cx, y + 10);
    ctx.lineTo(cx - 5, y + 18);
    ctx.lineTo(cx + 5, y + 18);
    ctx.closePath();
    ctx.fill();

    // Compass tick labels
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    const baseHdg = Math.floor(headingDeg / 5) * 5;

    for (let d = baseHdg - 40; d <= baseHdg + 40; d += 5) {
      let normD = (d % 360 + 360) % 360;
      const x = cx + (d - headingDeg) * pixelsPerDeg;
      if (x < cx - tapeWidth * 0.5 || x > cx + tapeWidth * 0.5) continue;

      const isTen = normD % 10 === 0;
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x, y - 22 + (isTen ? 10 : 5));
      ctx.stroke();

      if (isTen) {
        const text = cardinal[normD] || (normD / 10).toString().padStart(2, '0');
        ctx.fillText(text, x - 7, y + 2);
      }
    }

    // Digital Heading Box
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.fillText(`HDG ${Math.round(headingDeg).toString().padStart(3, '0')}°`, cx - 30, y - 30);
  }

  drawEngineCluster(ctx, x, y, aircraft) {
    ctx.fillStyle = this.greenPrimary;
    ctx.font = 'bold 12px "Courier New", monospace';

    // G-Force and Peak-G
    ctx.fillText(`G: ${aircraft.gForce.toFixed(1)}`, x, y);
    ctx.fillText(`MAX G: ${aircraft.peakG.toFixed(1)}`, x + 65, y);

    // Angle of Attack (AoA)
    ctx.fillText(`AoA: ${aircraft.aoaDeg.toFixed(1)}°`, x, y + 18);

    // Throttle & Military / Afterburner Annunciator
    const thrPct = Math.round((aircraft.throttle / 1.5) * 100);
    const abState = aircraft.afterburner ? 'AB ON' : 'MIL';
    ctx.fillStyle = aircraft.afterburner ? this.amberWarning : this.greenPrimary;
    ctx.fillText(`THR: ${thrPct}% [${abState}]`, x, y + 36);
  }

  drawFuelSystem(ctx, x, y, aircraft) {
    const fuel = aircraft.fuel;
    let fuelColor = this.greenPrimary;
    let alertText = '';

    if (fuel <= 10.0) {
      fuelColor = this.redAlert;
      // Flashing alert
      if (Math.floor(Date.now() / 350) % 2 === 0) {
        alertText = ' ! BINGO FUEL ! ';
      }
    } else if (fuel <= 25.0) {
      fuelColor = this.amberWarning;
      alertText = ' LOW FUEL ';
    }

    ctx.strokeStyle = fuelColor;
    ctx.fillStyle = fuelColor;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText(`FUEL: ${fuel.toFixed(1)}% ${alertText}`, x, y);

    // Fuel meter bar
    ctx.strokeRect(x, y + 6, 120, 8);
    ctx.fillRect(x, y + 6, (fuel / 100) * 120, 8);
  }

  drawPayloadGauge(ctx, x, y, aircraft, world) {
    const gallons = aircraft.retardantGallons;
    const maxGal = aircraft.retardantMaxGallons;
    const pct = (gallons / maxGal) * 100;

    ctx.strokeStyle = '#00e5ff';
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 12px "Courier New", monospace';

    const dropping = aircraft.isDroppingRetardant ? ' [RELEASE]' : '';
    ctx.fillText(`RETARDANT: ${Math.round(gallons)} GAL${dropping}`, x, y);
    ctx.fillText(`CONTAINMENT: ${Math.round(world.containmentScore)}%`, x + 160, y);

    // Retardant payload bar
    ctx.strokeRect(x, y + 6, 130, 8);
    ctx.fillRect(x, y + 6, (pct / 100) * 130, 8);
  }

  drawAnnunciatorPanel(ctx, x, y, aircraft) {
    ctx.font = 'bold 11px "Courier New", monospace';

    const gearText = aircraft.gear ? 'GEAR: DOWN' : 'GEAR: UP';
    const flapsText = aircraft.flaps > 0 ? `FLAPS: ${Math.round(aircraft.flaps * 100)}%` : 'FLAPS: UP';
    const brakeText = aircraft.airbrake > 0 ? 'BRAKE: OPEN' : 'BRAKE: RET';
    const hookText = aircraft.hook ? (aircraft.trappedWire ? 'HOOK: TRAP!' : 'HOOK: DOWN') : 'HOOK: STOW';

    ctx.fillStyle = aircraft.gear ? this.amberWarning : this.greenPrimary;
    ctx.fillText(gearText, x, y);

    ctx.fillStyle = aircraft.flaps > 0 ? this.amberWarning : this.greenPrimary;
    ctx.fillText(flapsText, x, y + 16);

    ctx.fillStyle = aircraft.airbrake > 0 ? this.amberWarning : this.greenPrimary;
    ctx.fillText(brakeText, x, y + 32);

    ctx.fillStyle = aircraft.hook ? (aircraft.trappedWire ? '#00ffff' : this.amberWarning) : this.greenPrimary;
    ctx.fillText(hookText, x, y + 48);
  }

  drawCarrierLandingAids(ctx, cx, cy, aircraft, world) {
    const meatball = world.getMeatballStatus(aircraft.position);
    if (!meatball.inCone) return;

    // ILS Glideslope Crossbars
    ctx.strokeStyle = 'rgba(0, 255, 102, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);

    // Horizontal Glideslope bar
    const barY = cy + meatball.ballOffset * 60;
    ctx.beginPath();
    ctx.moveTo(cx - 80, barY);
    ctx.lineTo(cx + 80, barY);
    ctx.stroke();

    // Reset dash
    ctx.setLineDash([]);

    // FLOLS Meatball Widget (Optical Landing Aid) in Cockpit Mode
    const flolsX = cx - 180;
    const flolsY = cy - 40;

    // Datum reference green lights
    ctx.fillStyle = '#00ff66';
    ctx.fillRect(flolsX - 25, flolsY - 2, 20, 4);
    ctx.fillRect(flolsX + 5, flolsY - 2, 20, 4);

    // Yellow / Red Meatball indicator
    const ballPos = flolsY + meatball.ballOffset * 30;
    const ballColor = meatball.ballOffset > 0.8 ? this.redAlert : '#ffea00';
    ctx.fillStyle = ballColor;
    ctx.shadowColor = ballColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(flolsX, ballPos, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // FLOLS caption
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillStyle = this.greenPrimary;
    ctx.fillText('FLOLS 3.5°', flolsX - 25, flolsY - 20);
  }

  drawOverGBanner(ctx, cx, y, aircraft) {
    ctx.save();
    ctx.fillStyle = this.redAlert;
    ctx.strokeStyle = this.redAlert;
    ctx.font = 'bold 20px "Courier New", monospace';
    const text = `OVER-G WARNING: ${aircraft.gForce.toFixed(1)}G`;
    const tw = ctx.measureText(text).width;

    ctx.strokeRect(cx - tw * 0.5 - 12, y - 22, tw + 24, 32);
    ctx.fillText(text, cx - tw * 0.5, y);
    ctx.restore();
  }
}
