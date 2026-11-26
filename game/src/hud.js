/**
 * Tactical Avionics HUD (Heads-Up Display)
 * High-definition roll-stabilized collimated vector avionics display.
 * 
 * Features:
 * - Collimated optical vector green (#00ff66) with tactical glow filters
 * - Dynamic roll-stabilized pitch ladder (-60 deg to +60 deg) with horizon line
 * - Calibrated Indicated Airspeed (IAS) tape with continuous scrolling ticks
 * - Mean Sea Level (MSL) altitude tape with dynamic pressure indexing
 * - 360-degree heading compass tape with cardinal markers (N, E, S, W)
 * - Real-time specific load factor (G-force), throttle, and control surface telemetry
 * - 3D-to-2D perspective projected waypoint slalom targeting box with range readout
 * - Flashing optical stall warning alert with recovery cues
 */
export class TacticalHUD {
  constructor(options = {}) {
    this.primaryColor = options.primaryColor || '#00ff66';
    this.warningColor = options.warningColor || '#ff2233';
    this.cautionColor = options.cautionColor || '#ffaa00';
    this.fontFamily = options.fontFamily || '"Consolas", "Courier New", monospace';
    this.glow = options.glow !== undefined ? options.glow : true;
    this.flashTimer = 0;
  }

  /**
   * Main render call for HUD overlay
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} aircraft Flight dynamics model
   * @param {Object} [targetRing] Active slalom/waypoint ring
   * @param {Object} [camera] Active camera configuration
   */
  render(ctx, aircraft, targetRing = null, camera = null) {
    if (!ctx) return;
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.save();
    this.flashTimer = (this.flashTimer + 0.05) % (Math.PI * 2);

    // Apply glowing vector look
    ctx.strokeStyle = this.primaryColor;
    ctx.fillStyle = this.primaryColor;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (this.glow) {
      ctx.shadowColor = this.primaryColor;
      ctx.shadowBlur = 6;
    }

    // Extract aircraft telemetry with robust fallbacks
    const speedKnots = Math.round(
      aircraft.speedKnots ?? (aircraft.speed ? aircraft.speed * 1.94384 : 0)
    );
    const altitudeFt = Math.round(
      aircraft.altitudeFt ?? (aircraft.position ? aircraft.position.y * 3.28084 : 0)
    );
    const headingDeg = Math.round(
      aircraft.headingDeg ?? (aircraft.euler ? ((aircraft.euler.yaw * 180 / Math.PI) % 360 + 360) % 360 : 0)
    );
    const pitchDeg = aircraft.pitchDeg ?? (aircraft.euler ? aircraft.euler.pitch * 180 / Math.PI : 0);
    const rollRad = aircraft.rollRad ?? (aircraft.euler ? aircraft.euler.roll : 0);
    const gForce = aircraft.gForce !== undefined ? aircraft.gForce : 1.0;
    const aoaDeg = aircraft.aoaDeg !== undefined ? aircraft.aoaDeg : (aircraft.aoa ? aircraft.aoa * 180 / Math.PI : 0);
    const throttlePct = Math.round((aircraft.throttle !== undefined ? aircraft.throttle : 0.8) * 100);
    const isAfterburner = !!(aircraft.afterburner || (aircraft.throttle && aircraft.throttle > 1.0));
    const flaps = aircraft.flaps ?? 0;
    const airbrake = aircraft.airbrake ?? 0;
    const gear = aircraft.gear ?? false;
    const isStalling = !!(aircraft.isStalling || aoaDeg > 18 || (speedKnots < 70 && altitudeFt > 50));

    // 1. Central Boresight Reticle & Aircraft Reference Symbol
    this.drawBoresight(ctx, cx, cy);

    // 2. Roll-Stabilized Pitch Ladder & Horizon Bar
    this.drawPitchLadder(ctx, cx, cy, pitchDeg, rollRad, h);

    // 3. Airspeed Tape (Left)
    this.drawAirspeedTape(ctx, cx - 260, cy, speedKnots);

    // 4. Altitude Tape (Right)
    this.drawAltitudeTape(ctx, cx + 260, cy, altitudeFt);

    // 5. Compass Heading Tape (Top)
    this.drawCompassTape(ctx, cx, 55, headingDeg);

    // 6. Tactical Telemetry Panel (Bottom Left)
    this.drawTelemetryPanel(ctx, 40, h - 140, {
      gForce,
      throttlePct,
      isAfterburner,
      flaps,
      airbrake,
      gear,
      aoaDeg,
    });

    // 7. Active Slalom Target Ring Marker (3D to 2D projection)
    if (targetRing) {
      this.drawTargetMarker(ctx, cx, cy, aircraft, targetRing, camera, w, h);
    }

    // 8. Stall Warning Banner (Flashing Red)
    if (isStalling) {
      this.drawStallWarning(ctx, cx, cy - 140);
    }

    ctx.restore();
  }

  /**
   * Boresight reference crosshair & waterline symbol
   */
  drawBoresight(ctx, cx, cy) {
    ctx.save();
    ctx.beginPath();
    // Gun cross
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx - 5, cy);
    ctx.moveTo(cx + 5, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx, cy - 5);
    ctx.moveTo(cx, cy + 5);
    ctx.lineTo(cx, cy + 14);

    // Waterline wings (aircraft reference)
    ctx.moveTo(cx - 38, cy);
    ctx.lineTo(cx - 18, cy);
    ctx.lineTo(cx - 14, cy + 5);
    ctx.moveTo(cx + 38, cy);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx + 14, cy + 5);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Roll-stabilized pitch ladder with positive (solid) & negative (dashed) rungs
   */
  drawPitchLadder(ctx, cx, cy, pitchDeg, rollRad, screenHeight) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-rollRad);

    const pixelsPerDegree = 8.5;
    const rungs = [
      { deg: 60, solid: true },
      { deg: 45, solid: true },
      { deg: 30, solid: true },
      { deg: 20, solid: true },
      { deg: 10, solid: true },
      { deg: 0, solid: true, horizon: true },
      { deg: -10, solid: false },
      { deg: -20, solid: false },
      { deg: -30, solid: false },
      { deg: -45, solid: false },
      { deg: -60, solid: false },
    ];

    ctx.font = `11px ${this.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (const rung of rungs) {
      const dy = -(rung.deg - pitchDeg) * pixelsPerDegree;
      if (Math.abs(dy) > screenHeight * 0.42) continue; // Screen clipping

      if (rung.horizon) {
        // World Horizon Line
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.lineWidth = 2.2;
        ctx.moveTo(-160, dy);
        ctx.lineTo(-45, dy);
        ctx.moveTo(45, dy);
        ctx.lineTo(160, dy);
        ctx.stroke();
        ctx.lineWidth = 1.8;
      } else {
        const rungWidth = 65;
        const tickHeight = rung.solid ? 7 : -7;

        if (rung.solid) {
          ctx.setLineDash([]);
        } else {
          ctx.setLineDash([6, 4]);
        }

        ctx.beginPath();
        // Left rung
        ctx.moveTo(-rungWidth - 30, dy + tickHeight);
        ctx.lineTo(-rungWidth - 30, dy);
        ctx.lineTo(-35, dy);

        // Right rung
        ctx.moveTo(35, dy);
        ctx.lineTo(rungWidth + 30, dy);
        ctx.lineTo(rungWidth + 30, dy + tickHeight);
        ctx.stroke();

        // Degrees label
        ctx.setLineDash([]);
        ctx.fillText(String(Math.abs(rung.deg)), -rungWidth - 34, dy);
        ctx.save();
        ctx.textAlign = 'left';
        ctx.fillText(String(Math.abs(rung.deg)), rungWidth + 34, dy);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /**
   * Airspeed tape with calibrated knots ladder
   */
  drawAirspeedTape(ctx, x, cy, speedKnots) {
    ctx.save();
    const tapeHeight = 260;
    const pxPerKnot = 1.6;

    // Tape bounding frame
    ctx.beginPath();
    ctx.moveTo(x - 55, cy - tapeHeight * 0.5);
    ctx.lineTo(x, cy - tapeHeight * 0.5);
    ctx.lineTo(x, cy + tapeHeight * 0.5);
    ctx.lineTo(x - 55, cy + tapeHeight * 0.5);
    ctx.stroke();

    // Scrolling tick marks
    ctx.font = `11px ${this.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const minSpeed = Math.floor((speedKnots - 80) / 10) * 10;
    const maxSpeed = Math.ceil((speedKnots + 80) / 10) * 10;

    for (let k = minSpeed; k <= maxSpeed; k += 10) {
      if (k < 0) continue;
      const dy = cy - (k - speedKnots) * pxPerKnot;
      if (dy < cy - tapeHeight * 0.5 || dy > cy + tapeHeight * 0.5) continue;

      const isMajor = k % 20 === 0;
      const tickLen = isMajor ? 14 : 7;

      ctx.beginPath();
      ctx.moveTo(x, dy);
      ctx.lineTo(x - tickLen, dy);
      ctx.stroke();

      if (isMajor) {
        ctx.fillText(String(k), x - tickLen - 4, dy);
      }
    }

    // Readout box pointer
    ctx.fillStyle = 'rgba(0, 20, 10, 0.75)';
    ctx.beginPath();
    ctx.moveTo(x + 5, cy);
    ctx.lineTo(x - 6, cy - 12);
    ctx.lineTo(x - 58, cy - 12);
    ctx.lineTo(x - 58, cy + 12);
    ctx.lineTo(x - 6, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.primaryColor;
    ctx.font = `bold 13px ${this.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${speedKnots} KT`, x - 30, cy + 1);

    ctx.restore();
  }

  /**
   * Altitude tape with MSL altitude ladder
   */
  drawAltitudeTape(ctx, x, cy, altitudeFt) {
    ctx.save();
    const tapeHeight = 260;
    const pxPerFoot = 0.32;

    // Tape bounding frame
    ctx.beginPath();
    ctx.moveTo(x + 58, cy - tapeHeight * 0.5);
    ctx.lineTo(x, cy - tapeHeight * 0.5);
    ctx.lineTo(x, cy + tapeHeight * 0.5);
    ctx.lineTo(x + 58, cy + tapeHeight * 0.5);
    ctx.stroke();

    // Scrolling tick marks
    ctx.font = `11px ${this.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const minAlt = Math.floor((altitudeFt - 400) / 50) * 50;
    const maxAlt = Math.ceil((altitudeFt + 400) / 50) * 50;

    for (let a = minAlt; a <= maxAlt; a += 50) {
      if (a < 0) continue;
      const dy = cy - (a - altitudeFt) * pxPerFoot;
      if (dy < cy - tapeHeight * 0.5 || dy > cy + tapeHeight * 0.5) continue;

      const isMajor = a % 100 === 0;
      const tickLen = isMajor ? 14 : 7;

      ctx.beginPath();
      ctx.moveTo(x, dy);
      ctx.lineTo(x + tickLen, dy);
      ctx.stroke();

      if (isMajor) {
        ctx.fillText(String(a), x + tickLen + 4, dy);
      }
    }

    // Readout box pointer
    ctx.fillStyle = 'rgba(0, 20, 10, 0.75)';
    ctx.beginPath();
    ctx.moveTo(x - 5, cy);
    ctx.lineTo(x + 6, cy - 12);
    ctx.lineTo(x + 62, cy - 12);
    ctx.lineTo(x + 62, cy + 12);
    ctx.lineTo(x + 6, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.primaryColor;
    ctx.font = `bold 13px ${this.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${altitudeFt} FT`, x + 34, cy + 1);

    ctx.restore();
  }

  /**
   * Heading tape with cardinal markers
   */
  drawCompassTape(ctx, cx, y, headingDeg) {
    ctx.save();
    const tapeWidth = 380;
    const pxPerDeg = 3.2;

    // Horizon frame
    ctx.beginPath();
    ctx.moveTo(cx - tapeWidth * 0.5, y + 16);
    ctx.lineTo(cx + tapeWidth * 0.5, y + 16);
    ctx.stroke();

    // Center index marker (downward triangle)
    ctx.beginPath();
    ctx.moveTo(cx, y + 18);
    ctx.lineTo(cx - 6, y + 26);
    ctx.lineTo(cx + 6, y + 26);
    ctx.closePath();
    ctx.fillStyle = this.primaryColor;
    ctx.fill();

    ctx.font = `11px ${this.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    for (let deg = -180; deg <= 540; deg += 5) {
      const diff = ((deg - headingDeg + 540) % 360) - 180;
      const dx = cx + diff * pxPerDeg;
      if (dx < cx - tapeWidth * 0.5 || dx > cx + tapeWidth * 0.5) continue;

      const normDeg = (deg % 360 + 360) % 360;
      const isMajor = normDeg % 10 === 0;
      const tickH = isMajor ? 10 : 5;

      ctx.beginPath();
      ctx.moveTo(dx, y + 16);
      ctx.lineTo(dx, y + 16 - tickH);
      ctx.stroke();

      if (normDeg % 30 === 0) {
        let label = String(normDeg / 10).padStart(2, '0');
        if (normDeg === 0) label = 'N';
        else if (normDeg === 90) label = 'E';
        else if (normDeg === 180) label = 'S';
        else if (normDeg === 270) label = 'W';

        ctx.fillText(label, dx, y + 16 - tickH - 2);
      }
    }

    // Digital Heading Box
    ctx.fillStyle = 'rgba(0, 20, 10, 0.75)';
    ctx.strokeRect(cx - 32, y - 26, 64, 18);
    ctx.fillRect(cx - 32, y - 26, 64, 18);
    ctx.fillStyle = this.primaryColor;
    ctx.font = `bold 12px ${this.fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(`HDG ${String(headingDeg).padStart(3, '0')}°`, cx, y - 17);

    ctx.restore();
  }

  /**
   * Flight telemetry panel
   */
  drawTelemetryPanel(ctx, x, y, data) {
    ctx.save();
    ctx.font = `12px ${this.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const bgW = 160;
    const bgH = 110;
    ctx.fillStyle = 'rgba(0, 18, 8, 0.65)';
    ctx.strokeStyle = 'rgba(0, 255, 102, 0.4)';
    ctx.fillRect(x, y, bgW, bgH);
    ctx.strokeRect(x, y, bgW, bgH);

    // G-Force
    const gText = `G-LOAD : ${data.gForce >= 0 ? '+' : ''}${data.gForce.toFixed(1)} G`;
    if (data.gForce > 6.0 || data.gForce < -1.5) {
      ctx.fillStyle = this.warningColor;
    } else {
      ctx.fillStyle = this.primaryColor;
    }
    ctx.fillText(gText, x + 10, y + 10);

    // Throttle & Afterburner
    ctx.fillStyle = this.primaryColor;
    if (data.isAfterburner) {
      ctx.fillStyle = this.cautionColor;
      ctx.fillText(`PWR    : MAX AB (${data.throttlePct}%)`, x + 10, y + 28);
    } else {
      ctx.fillText(`PWR    : ${data.throttlePct}%`, x + 10, y + 28);
    }

    // Control surfaces
    ctx.fillStyle = this.primaryColor;
    const flapState = data.flaps > 0.5 ? 'FULL' : (data.flaps > 0 ? 'TAKEOFF' : 'UP');
    ctx.fillText(`FLAPS  : ${flapState}`, x + 10, y + 46);

    const brakeState = data.airbrake > 0 ? 'DEPLOYED' : 'RETRACTED';
    ctx.fillText(`BRAKE  : ${brakeState}`, x + 10, y + 64);

    const gearState = data.gear ? 'DOWN & LOCKED' : 'STOWED';
    ctx.fillText(`GEAR   : ${gearState}`, x + 10, y + 82);

    ctx.restore();
  }

  /**
   * 3D Target Slalom Ring Projected Reticle
   */
  drawTargetMarker(ctx, cx, cy, aircraft, targetRing, camera, screenW, screenH) {
    ctx.save();
    let sx = cx;
    let sy = cy;
    let distanceFt = 0;
    let inFront = true;

    const ringPos = targetRing.position || targetRing;
    const acPos = aircraft.position || { x: 0, y: 0, z: 0 };

    const dx = ringPos.x - acPos.x;
    const dy = ringPos.y - acPos.y;
    const dz = ringPos.z - acPos.z;
    const distMeters = Math.hypot(dx, dy, dz);
    distanceFt = Math.round(distMeters * 3.28084);

    if (camera && typeof camera.project === 'function') {
      const p = camera.project(ringPos);
      sx = p.x;
      sy = p.y;
      inFront = p.z > 0;
    } else if (aircraft.orientation) {
      // Perspective projection using forward & right vectors
      const fwd = aircraft.getForwardVector ? aircraft.getForwardVector() : { x: 0, y: 0, z: -1 };
      const right = aircraft.getRightVector ? aircraft.getRightVector() : { x: 1, y: 0, z: 0 };
      const up = aircraft.getUpVector ? aircraft.getUpVector() : { x: 0, y: 1, z: 0 };

      const dotFwd = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      inFront = dotFwd > 1.0;
      if (inFront) {
        const dotRight = dx * right.x + dy * right.y + dz * right.z;
        const dotUp = dx * up.x + dy * up.y + dz * up.z;
        const fovScale = (screenH * 0.5) / Math.tan((60 * Math.PI) / 360);
        sx = cx + (dotRight / dotFwd) * fovScale;
        sy = cy - (dotUp / dotFwd) * fovScale;
      }
    }

    if (inFront && sx >= 20 && sx <= screenW - 20 && sy >= 20 && sy <= screenH - 20) {
      // Draw Target Acquisition Diamond
      const size = 18;
      ctx.strokeStyle = '#00ffff';
      ctx.fillStyle = '#00ffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy - size);
      ctx.lineTo(sx + size, sy);
      ctx.lineTo(sx, sy + size);
      ctx.lineTo(sx - size, sy);
      ctx.closePath();
      ctx.stroke();

      // Outer targeting brackets
      const bSize = 26;
      ctx.beginPath();
      // top-left
      ctx.moveTo(sx - bSize, sy - bSize + 8);
      ctx.lineTo(sx - bSize, sy - bSize);
      ctx.lineTo(sx - bSize + 8, sy - bSize);
      // top-right
      ctx.moveTo(sx + bSize - 8, sy - bSize);
      ctx.lineTo(sx + bSize, sy - bSize);
      ctx.lineTo(sx + bSize, sy - bSize + 8);
      // bottom-right
      ctx.moveTo(sx + bSize, sy + bSize - 8);
      ctx.lineTo(sx + bSize, sy + bSize);
      ctx.lineTo(sx + bSize - 8, sy + bSize);
      // bottom-left
      ctx.moveTo(sx - bSize + 8, sy + bSize);
      ctx.lineTo(sx - bSize, sy + bSize);
      ctx.lineTo(sx - bSize, sy + bSize - 8);
      ctx.stroke();

      // Target Range Tag
      ctx.font = `bold 11px ${this.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(`TGT ${distanceFt} FT`, sx, sy + size + 16);
    }
    ctx.restore();
  }

  /**
   * Flashing Stall Warning Banner
   */
  drawStallWarning(ctx, cx, y) {
    if (Math.sin(this.flashTimer * 6) < 0) return; // Blinking frequency

    ctx.save();
    const boxW = 220;
    const boxH = 46;

    ctx.fillStyle = 'rgba(180, 0, 0, 0.4)';
    ctx.strokeStyle = this.warningColor;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = this.warningColor;
    ctx.shadowBlur = 12;

    ctx.fillRect(cx - boxW * 0.5, y - boxH * 0.5, boxW, boxH);
    ctx.strokeRect(cx - boxW * 0.5, y - boxH * 0.5, boxW, boxH);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 16px ${this.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STALL WARNING', cx, y - 7);

    ctx.font = `bold 10px ${this.fontFamily}`;
    ctx.fillStyle = this.warningColor;
    ctx.fillText('REDUCE AOA / APPLY POWER', cx, y + 11);

    ctx.restore();
  }
}

export default TacticalHUD;
