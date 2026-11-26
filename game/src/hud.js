// SkyFalcon 3D - hud.js
// High-Definition Tactical Avionics & Vector HUD (Heads-Up Display)

export class TacticalHUD {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.green = '#33ff77';
    this.greenDim = 'rgba(51, 255, 119, 0.4)';
    this.greenGlow = 'rgba(51, 255, 119, 0.2)';
    this.amber = '#ffaa22';
    this.red = '#ff3344';
  }

  resize(width, height) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  render(aircraft, world, score, gameTime, isGameOver) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    // Save initial state
    ctx.save();

    // Set font style
    ctx.font = '14px "Courier New", monospace';
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = this.green;
    ctx.fillStyle = this.green;
    ctx.shadowColor = 'rgba(0, 20, 10, 0.9)';
    ctx.shadowBlur = 3;

    // 1. Center Reticle / Boresight Crosshair
    this.drawBoresight(ctx, cx, cy);

    // 2. Pitch Ladder & Horizon Line (rotated by roll angle)
    this.drawPitchLadder(ctx, cx, cy, aircraft);

    // 3. Airspeed Tape (Left side)
    this.drawAirspeedTape(ctx, cx - 220, cy, aircraft);

    // 4. Altitude Tape & VVI (Right side)
    this.drawAltitudeTape(ctx, cx + 220, cy, aircraft);

    // 5. Compass Heading Tape (Top Center)
    this.drawHeadingTape(ctx, cx, 65, aircraft);

    // 6. G-Force, Throttle, Flaps, Gear Status (Bottom Left)
    this.drawFlightStatus(ctx, 40, h - 80, aircraft);

    // 7. Active Target Ring Cue Box & Distance
    this.drawTargetCue(ctx, w, h, aircraft, world);

    // 8. Stall Warning Overlay if stalling
    if (aircraft.isStalling) {
      this.drawStallWarning(ctx, cx, cy + 90, gameTime);
    }

    ctx.restore();
  }

  drawBoresight(ctx, cx, cy) {
    ctx.save();
    ctx.strokeStyle = this.green;
    ctx.lineWidth = 2;

    // Center crosshair with open circle
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.stroke();

    // Wings
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx - 10, cy);
    ctx.moveTo(cx + 10, cy);
    ctx.lineTo(cx + 24, cy);
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx, cy - 8);
    ctx.stroke();

    ctx.restore();
  }

  drawPitchLadder(ctx, cx, cy, aircraft) {
    ctx.save();
    ctx.translate(cx, cy);
    // Rotate canvas by negative roll angle to align with world horizon
    const rollRad = (aircraft.rollDeg * Math.PI) / 180;
    ctx.rotate(-rollRad);

    const pitchPxPerDeg = 5.0;
    const pitchOffset = aircraft.pitchDeg * pitchPxPerDeg;

    // Horizon line
    ctx.beginPath();
    ctx.moveTo(-160, pitchOffset);
    ctx.lineTo(-40, pitchOffset);
    ctx.moveTo(40, pitchOffset);
    ctx.lineTo(160, pitchOffset);
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.green;
    ctx.stroke();

    // Pitch rungs at +/- 10, 20, 30, 45, 60 degrees
    const rungs = [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60];
    ctx.font = '11px "Courier New", monospace';
    ctx.lineWidth = 1.5;

    for (const deg of rungs) {
      const y = pitchOffset - deg * pitchPxPerDeg;
      if (Math.abs(y) > 180) continue; // Clip to HUD window

      const isPositive = deg > 0;
      const rungWidth = 60;
      const tick = isPositive ? 6 : -6;

      ctx.beginPath();
      if (isPositive) {
        // Solid ladder for positive pitch (climb)
        ctx.setLineDash([]);
        ctx.moveTo(-rungWidth, y + tick);
        ctx.lineTo(-rungWidth, y);
        ctx.lineTo(-25, y);

        ctx.moveTo(25, y);
        ctx.lineTo(rungWidth, y);
        ctx.lineTo(rungWidth, y + tick);
      } else {
        // Dashed ladder for negative pitch (dive)
        ctx.setLineDash([6, 4]);
        ctx.moveTo(-rungWidth, y + tick);
        ctx.lineTo(-rungWidth, y);
        ctx.lineTo(-25, y);

        ctx.moveTo(25, y);
        ctx.lineTo(rungWidth, y);
        ctx.lineTo(rungWidth, y + tick);
      }
      ctx.stroke();

      // Pitch angle numerals
      ctx.fillText(Math.abs(deg).toString(), rungWidth + 6, y + 4);
      ctx.fillText(Math.abs(deg).toString(), -rungWidth - 22, y + 4);
    }

    ctx.restore();
  }

  drawAirspeedTape(ctx, x, cy, aircraft) {
    ctx.save();
    const speed = Math.round(aircraft.speedKnots);
    const boxW = 60;
    const boxH = 26;

    // Current Speed Box
    ctx.fillStyle = 'rgba(0, 20, 10, 0.65)';
    ctx.fillRect(x - boxW, cy - boxH / 2, boxW, boxH);
    ctx.strokeStyle = this.green;
    ctx.strokeRect(x - boxW, cy - boxH / 2, boxW, boxH);

    ctx.fillStyle = this.green;
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(speed.toString(), x - 8, cy + 5);

    // Label
    ctx.font = '10px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('IAS KTS', x - boxW / 2, cy - boxH / 2 - 6);

    // Speed Ladder
    ctx.strokeStyle = this.greenDim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, cy - 140);
    ctx.lineTo(x, cy + 140);
    ctx.stroke();

    const pxPerKnot = 1.6;
    const startSpd = Math.floor((speed - 70) / 20) * 20;
    const endSpd = Math.ceil((speed + 70) / 20) * 20;

    ctx.font = '10px "Courier New", monospace';
    ctx.textAlign = 'right';
    for (let s = startSpd; s <= endSpd; s += 20) {
      if (s < 0) continue;
      const y = cy - (s - speed) * pxPerKnot;
      if (y < cy - 140 || y > cy + 140) continue;

      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillText(s.toString(), x - 14, y + 4);
    }

    ctx.restore();
  }

  drawAltitudeTape(ctx, x, cy, aircraft) {
    ctx.save();
    const alt = Math.round(aircraft.altitudeFeet);
    const boxW = 75;
    const boxH = 26;

    // Current Altitude Box
    ctx.fillStyle = 'rgba(0, 20, 10, 0.65)';
    ctx.fillRect(x, cy - boxH / 2, boxW, boxH);
    ctx.strokeStyle = this.green;
    ctx.strokeRect(x, cy - boxH / 2, boxW, boxH);

    ctx.fillStyle = this.green;
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(alt.toString(), x + 8, cy + 5);

    // Label
    ctx.font = '10px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ALT FT', x + boxW / 2, cy - boxH / 2 - 6);

    // Altitude Ladder
    ctx.strokeStyle = this.greenDim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, cy - 140);
    ctx.lineTo(x, cy + 140);
    ctx.stroke();

    const pxPerFt = 0.35;
    const startAlt = Math.floor((alt - 350) / 100) * 100;
    const endAlt = Math.ceil((alt + 350) / 100) * 100;

    ctx.font = '10px "Courier New", monospace';
    ctx.textAlign = 'left';
    for (let a = startAlt; a <= endAlt; a += 100) {
      if (a < 0) continue;
      const y = cy - (a - alt) * pxPerFt;
      if (y < cy - 140 || y > cy + 140) continue;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10, y);
      ctx.stroke();
      ctx.fillText(a.toString(), x + 14, y + 4);
    }

    ctx.restore();
  }

  drawHeadingTape(ctx, cx, y, aircraft) {
    ctx.save();
    const hdg = Math.round(aircraft.headingDeg) % 360;
    const boxW = 55;
    const boxH = 22;

    // Current Heading Box
    ctx.fillStyle = 'rgba(0, 20, 10, 0.65)';
    ctx.fillRect(cx - boxW / 2, y + 10, boxW, boxH);
    ctx.strokeStyle = this.green;
    ctx.strokeRect(cx - boxW / 2, y + 10, boxW, boxH);

    const hdgStr = hdg.toString().padStart(3, '0');
    ctx.fillStyle = this.green;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(hdgStr, cx, y + 26);

    // Heading Compass Tape
    ctx.strokeStyle = this.green;
    ctx.beginPath();
    ctx.moveTo(cx - 150, y);
    ctx.lineTo(cx + 150, y);
    ctx.stroke();

    // Center caret pointing up
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx - 5, y + 8);
    ctx.lineTo(cx + 5, y + 8);
    ctx.closePath();
    ctx.fillStyle = this.green;
    ctx.fill();

    const pxPerDeg = 4.0;
    ctx.font = '11px "Courier New", monospace';
    ctx.textAlign = 'center';

    for (let d = -40; d <= 40; d += 5) {
      const markHdg = (hdg + d + 360) % 360;
      const markX = cx + d * pxPerDeg;

      if (markHdg % 10 === 0) {
        ctx.beginPath();
        ctx.moveTo(markX, y);
        ctx.lineTo(markX, y - 8);
        ctx.stroke();

        let label = (markHdg / 10).toString().padStart(2, '0');
        if (markHdg === 0) label = 'N';
        else if (markHdg === 90) label = 'E';
        else if (markHdg === 180) label = 'S';
        else if (markHdg === 270) label = 'W';

        ctx.fillText(label, markX, y - 12);
      } else {
        ctx.beginPath();
        ctx.moveTo(markX, y);
        ctx.lineTo(markX, y - 4);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawFlightStatus(ctx, x, y, aircraft) {
    ctx.save();
    ctx.font = '12px "Courier New", monospace';
    ctx.fillStyle = this.green;

    // G-meter
    const gVal = aircraft.gForce.toFixed(1);
    ctx.fillText(`G-FORCE: ${gVal} G`, x, y);

    // Throttle gauge
    const thPct = Math.min(100, Math.round((aircraft.throttle / 1.0) * 100));
    const isAb = aircraft.throttle > 1.0;
    const thText = isAb ? 'MIL-AB 125%' : `THR: ${thPct}%`;
    ctx.fillStyle = isAb ? this.amber : this.green;
    ctx.fillText(thText, x, y + 18);

    // Flaps & Brake status
    ctx.fillStyle = aircraft.flaps ? this.amber : this.greenDim;
    ctx.fillText(`FLAPS: ${aircraft.flaps ? 'EXT' : 'UP'}`, x, y + 36);

    ctx.fillStyle = aircraft.airbrake ? this.amber : this.greenDim;
    ctx.fillText(`A-BRAKE: ${aircraft.airbrake ? 'ON' : 'OFF'}`, x + 100, y + 36);

    ctx.restore();
  }

  drawTargetCue(ctx, w, h, aircraft, world) {
    const targetRing = world.getActiveRing();
    if (!targetRing) return;

    ctx.save();
    // Distance calculation
    const dx = targetRing.pos.x - aircraft.pos.x;
    const dy = targetRing.pos.y - aircraft.pos.y;
    const dz = targetRing.pos.z - aircraft.pos.z;
    const distM = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const distFt = Math.round(distM * 3.28084);

    // Project 3D ring target position onto HUD screen
    // Dot product with forward vector
    const toTarget = { x: dx, y: dy, z: dz };
    const fwdDist = toTarget.x * aircraft.forward.x + toTarget.y * aircraft.forward.y + toTarget.z * aircraft.forward.z;

    if (fwdDist > 20) {
      // In front of aircraft
      const rightDist = toTarget.x * aircraft.right.x + toTarget.y * aircraft.right.y + toTarget.z * aircraft.right.z;
      const upDist = toTarget.x * aircraft.up.x + toTarget.y * aircraft.up.y + toTarget.z * aircraft.up.z;

      const fovRad = (aircraft.throttle > 1.0 ? 68 : 60) * (Math.PI / 180);
      const fovScale = (h * 0.5) / Math.tan(fovRad * 0.5);
      const screenX = w * 0.5 + (rightDist / fwdDist) * fovScale;
      const screenY = h * 0.5 - (upDist / fwdDist) * fovScale;

      if (screenX > 50 && screenX < w - 50 && screenY > 50 && screenY < h - 50) {
        // Draw target tracking diamond / square
        const boxSize = Math.max(24, Math.min(60, (1200 / fwdDist) * 30));
        ctx.strokeStyle = this.green;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(screenX - boxSize / 2, screenY - boxSize / 2, boxSize, boxSize);

        // Target Info Box
        ctx.font = '11px "Courier New", monospace';
        ctx.fillStyle = this.green;
        ctx.textAlign = 'center';
        ctx.fillText(`GATE ${targetRing.id}`, screenX, screenY - boxSize / 2 - 6);
        ctx.fillText(`${distFt} FT`, screenX, screenY + boxSize / 2 + 14);
      }
    }

    ctx.restore();
  }

  drawStallWarning(ctx, cx, y, time) {
    if (Math.floor(time * 4) % 2 === 0) {
      ctx.save();
      ctx.fillStyle = this.red;
      ctx.strokeStyle = this.red;
      ctx.lineWidth = 2;

      const bw = 160;
      const bh = 34;
      ctx.strokeRect(cx - bw / 2, y - bh / 2, bw, bh);
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STALL WARNING', cx, y + 7);
      ctx.restore();
    }
  }
}
