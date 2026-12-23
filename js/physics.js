const Physics = (() => {
  function createCar(x, y, angle) {
    return {
      x, y, angle, vx: 0, vy: 0, z: 0, vz: 0, speed: 0,
      boostTimer: 0, fallTimer: 0,
      onOil: false, oilSpinTimer: 0, oilCooldown: 0,
      offTrack: false, offTrackTimer: 0, exitIdx: 0, exitWarned: false,
      propHopCooldown: 0,
      lastIdx: 0, passedHalf: false, lap: 1
    };
  }

  function respawnAtIdx(car, track, idx) {
    const len = track.samples.length;
    const safeIdx = ((idx % len) + len) % len;
    const p = track.samples[safeIdx];
    const pNext = track.samples[(safeIdx + 2) % len];
    car.x = p.x;
    car.y = p.y;
    car.angle = Math.atan2(pNext.y - p.y, pNext.x - p.x);
    car.vx = 0;
    car.vy = 0;
    car.z = 0;
    car.vz = 0;
    car.speed = 0;
    car.fallTimer = 0;
    car.oilSpinTimer = 0;
    car.offTrack = false;
    car.offTrackTimer = 0;
    car.exitWarned = false;
    car.lastIdx = safeIdx;
  }

  function respawn(car, track) {
    respawnAtIdx(car, track, car.lastIdx - 4);
  }

  function resolveCircleProp(car, px, py, pr, carRadius) {
    const dx = car.x - px;
    const dy = car.y - py;
    const dist = Math.hypot(dx, dy);
    const minDist = pr + carRadius;
    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      car.x = px + nx * minDist;
      car.y = py + ny * minDist;
      const vn = car.vx * nx + car.vy * ny;
      if (vn < 0) {
        car.vx -= 1.45 * vn * nx;
        car.vy -= 1.45 * vn * ny;
      }
      car.vx *= 0.65;
      car.vy *= 0.65;
      return true;
    }
    return false;
  }

  function resolveBoxProp(car, px, py, angle, halfW, halfH, carRadius) {
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const dx = car.x - px;
    const dy = car.y - py;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    const cx = Math.max(-halfW, Math.min(halfW, lx));
    const cy = Math.max(-halfH, Math.min(halfH, ly));
    const dlx = lx - cx;
    const dly = ly - cy;
    const dist = Math.hypot(dlx, dly);

    if (dist < carRadius) {
      let lnx = 0, lny = 0;
      if (dist > 0.001) {
        lnx = dlx / dist;
        lny = dly / dist;
      } else {
        const pxPen = halfW - Math.abs(lx);
        const pyPen = halfH - Math.abs(ly);
        if (pxPen < pyPen) lnx = lx >= 0 ? 1 : -1;
        else lny = ly >= 0 ? 1 : -1;
      }
      const push = carRadius - dist;
      const nlx = lx + lnx * push;
      const nly = ly + lny * push;

      const wcos = Math.cos(angle);
      const wsin = Math.sin(angle);
      car.x = px + nlx * wcos - nly * wsin;
      car.y = py + nlx * wsin + nly * wcos;

      const wnx = lnx * wcos - lny * wsin;
      const wny = lnx * wsin + lny * wcos;
      const vn = car.vx * wnx + car.vy * wny;
      if (vn < 0) {
        car.vx -= 1.45 * vn * wnx;
        car.vy -= 1.45 * vn * wny;
      }
      car.vx *= 0.65;
      car.vy *= 0.65;
      return true;
    }
    return false;
  }

  function checkFlatPropOverlap(car, p) {
    const s = p.scale || 1;
    const cos = Math.cos(-(p.angle || 0));
    const sin = Math.sin(-(p.angle || 0));
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    if (p.type === 'note') {
      return Math.abs(lx) < 50 * s && Math.abs(ly) < 48 * s;
    }
    if (p.type === 'clip') {
      return Math.abs(lx) < 22 * s && Math.abs(ly) < 12 * s;
    }
    return false;
  }

  function update(car, input, track, dt, relaxMode, vehicleType) {
    const scale = Math.min(dt, 0.05) * 60;
    let fell = false;
    let bump = false;
    let hitOil = false;
    let offTrackWarn = false;
    let offTrackReset = false;

    if (car.fallTimer > 0) {
      car.fallTimer -= dt;
      if (car.fallTimer <= 0) respawn(car, track);
      return { hitBoost: false, hitJump: false, hitOil: false, fell: false, bump: false, lapCompleted: false, drift: false, offTrackWarn: false, offTrackReset: false };
    }

    if (car.oilCooldown > 0) car.oilCooldown = Math.max(0, car.oilCooldown - dt);
    if (car.propHopCooldown > 0) car.propHopCooldown = Math.max(0, car.propHopCooldown - dt);

    const vType = vehicleType || { accel: 0.42, maxSpeed: 9.2, turnRate: 0.064, grip: 0.86 };
    if (car.z > 0 || car.vz > 0) {
      car.z += car.vz * dt;
      car.vz -= 210 * dt;
      if (car.z <= 0) { car.z = 0; car.vz = 0; }
    }

    const airborne = car.z > 2;
    const info = Track.closestInfo(track, car.x, car.y);
    const wasOffTrack = car.offTrack;
    car.offTrack = !airborne && (info.dist > track.halfWidth - 4);

    // Einheitliches Verhalten außerhalb der Strecke: 1.5s warnen (blinken), nach 1 weiteren Sekunde zurücksetzen
    if (car.offTrack) {
      if (!wasOffTrack) {
        car.exitIdx = car.lastIdx;
        car.offTrackTimer = 0;
        car.exitWarned = false;
      }
      car.offTrackTimer += dt;
      if (car.offTrackTimer >= 1.5 && !car.exitWarned) {
        car.exitWarned = true;
        offTrackWarn = true;
      }
      if (car.offTrackTimer >= 2.5) {
        respawnAtIdx(car, track, car.exitIdx);
        offTrackReset = true;
        return { hitBoost: false, hitJump: false, hitOil: false, fell: false, bump: false, lapCompleted: false, drift: false, offTrackWarn: false, offTrackReset };
      }
    } else if (!airborne) {
      car.offTrackTimer = 0;
      car.exitWarned = false;
    }

    // Echter Tischkanten-Absturz
    if (!airborne && track.dropEdges) {
      const m = track.tableMargin || 60;
      const offTable =
        car.x < m ||
        car.x > track.worldWidth - m ||
        car.y < m ||
        car.y > track.worldHeight - m;
      if (offTable) {
        car.fallTimer = 0.75;
        car.vx *= 0.25;
        car.vy *= 0.25;
        fell = true;
        return { hitBoost: false, hitJump: false, hitOil: false, fell, bump: false, lapCompleted: false, drift: false, offTrackWarn: false, offTrackReset: false };
      }
    }

    // Löcher auf dem Tisch
    if (!airborne) {
      for (const h of (track.holes || [])) {
        if (Math.hypot(car.x - h.x, car.y - h.y) < h.r - 4) {
          car.fallTimer = 0.75;
          car.vx *= 0.2;
          car.vy *= 0.2;
          fell = true;
          return { hitBoost: false, hitJump: false, hitOil: false, fell, bump: false, lapCompleted: false, drift: false, offTrackWarn: false, offTrackReset: false };
        }
      }
    }

    // Öl-Flecken: 360°-Drehung + fast auf Stillstand abbremsen
    car.onOil = false;
    if (!airborne && car.oilSpinTimer <= 0 && car.oilCooldown <= 0) {
      for (const oil of (track.oils || [])) {
        if (Math.hypot(car.x - oil.x, car.y - oil.y) < oil.r + 8) {
          car.onOil = true;
          car.oilSpinTimer = 0.75;
          car.oilCooldown = 1.4;
          hitOil = true;
          break;
        }
      }
    }

    if (car.oilSpinTimer > 0) {
      car.oilSpinTimer -= dt;
      // Ca. 360° in 0.75s
      car.angle += ((Math.PI * 2) / 0.75) * dt;
      car.vx *= Math.pow(0.89, scale);
      car.vy *= Math.pow(0.89, scale);
      car.x += car.vx * scale;
      car.y += car.vy * scale;
      car.speed = Math.hypot(car.vx, car.vy);
      if (car.oilSpinTimer <= 0) car.oilSpinTimer = 0;
      return { hitBoost: false, hitJump: false, hitOil, fell: false, bump: false, lapCompleted: false, drift: true, offTrackWarn, offTrackReset };
    }

    let hitJump = false;
    if (!airborne) {
      for (const j of (track.jumps || [])) {
        if (Math.hypot(car.x - j.x, car.y - j.y) < 38 && car.speed > 2.2) {
          car.vz = 95 + Math.min(45, car.speed * 4);
          car.z = 3;
          car.boostTimer = Math.max(car.boostTimer, 0.35);
          hitJump = true;
          break;
        }
      }
    }

    let hitBoost = false;
    if (!airborne) {
      for (const b of (track.boosts || [])) {
        if (Math.hypot(car.x - b.x, car.y - b.y) < 34) {
          if (car.boostTimer <= 0.15) hitBoost = true;
          car.boostTimer = 0.75;
        }
      }
    }

    if (car.boostTimer > 0) car.boostTimer = Math.max(0, car.boostTimer - dt);

    const forwardX = Math.cos(car.angle), forwardY = Math.sin(car.angle);
    const rightX = -forwardY, rightY = forwardX;
    let vForward = car.vx * forwardX + car.vy * forwardY;
    let vLateral = car.vx * rightX + car.vy * rightY;

    const baseAccel = relaxMode ? Math.min(vType.accel, 0.38) : vType.accel;
    const accel = baseAccel * (car.boostTimer > 0 ? 1.55 : 1);
    const offTrackFactor = vType.offTrackBonus ? 0.56 : 0.44;
    const baseMax = relaxMode ? vType.maxSpeed * 0.84 : vType.maxSpeed;
    const maxSpeed = (car.boostTimer > 0 ? baseMax * 1.32 : baseMax) * (car.offTrack ? offTrackFactor : 1);

    if (!airborne) {
      if (input.gas) vForward += accel * scale;
      if (input.brake) vForward -= (vForward > 0.5 ? 0.48 : 0.22) * scale;
    }

    const speedFactor = Math.min(1, Math.abs(vForward) / 3.0);
    const turnRate = (relaxMode ? vType.turnRate * 0.88 : vType.turnRate) * speedFactor * (vForward >= -0.2 ? 1 : -1) * (airborne ? 0.35 : 1);
    if (input.left) car.angle -= turnRate * scale;
    if (input.right) car.angle += turnRate * scale;

    let lateralGrip = relaxMode ? Math.min(vType.grip, 0.78) : vType.grip;
    if (car.offTrack) lateralGrip = 0.90;

    if (!airborne) {
      vLateral *= Math.pow(lateralGrip, scale);
      vForward *= Math.pow(car.offTrack ? 0.915 : 0.985, scale);
    }

    if (vForward > maxSpeed) vForward += (maxSpeed - vForward) * 0.15;
    if (vForward < -3.2) vForward = -3.2;

    const nfX = Math.cos(car.angle), nfY = Math.sin(car.angle);
    const nrX = -nfY, nrY = nfX;
    car.vx = nfX * vForward + nrX * vLateral;
    car.vy = nfY * vForward + nrY * vLateral;
    car.x += car.vx * scale;
    car.y += car.vy * scale;

    // Gegenstände auf dem Tisch: solide Hindernisse vs. flache Deko mit leichtem Hüpfer
    if (!airborne) {
      const carRadius = 15;
      for (const p of (track.props || [])) {
        const s = p.scale || 1;
        if (p.type === 'mug') {
          if (resolveCircleProp(car, p.x, p.y, 44 * s, carRadius)) bump = true;
        } else if (p.type === 'coin') {
          if (resolveCircleProp(car, p.x, p.y, 19 * s, carRadius)) bump = true;
        } else if (p.type === 'ruler') {
          if (resolveBoxProp(car, p.x, p.y, p.angle || 0, 135 * s, 18 * s, carRadius)) bump = true;
        } else if (p.type === 'pencil') {
          if (resolveBoxProp(car, p.x, p.y, p.angle || 0, 92 * s, 8 * s, carRadius)) bump = true;
        } else if (p.type === 'eraser') {
          if (resolveBoxProp(car, p.x, p.y, p.angle || 0, 30 * s, 17 * s, carRadius)) bump = true;
        } else if (p.type === 'note' || p.type === 'clip') {
          if (car.propHopCooldown <= 0 && Math.hypot(car.vx, car.vy) > 1.8 && checkFlatPropOverlap(car, p)) {
            car.vz = 42;
            car.z = 2.5;
            car.propHopCooldown = 0.65;
          }
        }
      }
    }

    car.speed = Math.hypot(car.vx, car.vy);

    // Runden-Check nur, wenn man nicht gerade im Off-Track-Reset hängt
    const total = track.samples.length;
    if (!car.offTrack) {
      if (info.idx > total * 0.4 && info.idx < total * 0.65) car.passedHalf = true;
      let lapCompleted = false;
      if (car.passedHalf && car.lastIdx > total * 0.75 && info.idx < total * 0.25) {
        car.passedHalf = false;
        lapCompleted = true;
      }
      car.lastIdx = info.idx;
      return { hitBoost, hitJump, hitOil, fell, bump, lapCompleted, drift: !airborne && Math.abs(vLateral) > 2.2, offTrackWarn, offTrackReset };
    }

    return { hitBoost, hitJump, hitOil, fell, bump, lapCompleted: false, drift: false, offTrackWarn, offTrackReset };
  }

  return { createCar, update };
})();
