const Physics = (() => {
  function createCar(x, y, angle) {
    return {
      x, y, angle,
      vx: 0, vy: 0,
      z: 0, vz: 0,
      speed: 0,
      boostTimer: 0,
      fallTimer: 0,
      onOil: false,
      offTrack: false,
      lastIdx: 0,
      passedHalf: false,
      lap: 1
    };
  }

  function respawn(car, track) {
    const safeIdx = Math.max(0, (car.lastIdx - 4 + track.samples.length) % track.samples.length);
    const p = track.samples[safeIdx];
    const pNext = track.samples[(safeIdx + 2) % track.samples.length];
    car.x = p.x;
    car.y = p.y;
    car.angle = Math.atan2(pNext.y - p.y, pNext.x - p.x);
    car.vx = 0;
    car.vy = 0;
    car.z = 0;
    car.vz = 0;
    car.fallTimer = 0;
  }

  function update(car, input, track, dt, relaxMode, vehicleType) {
    const scale = Math.min(dt, 0.05) * 60;

    // Wenn das Auto gerade herunterfällt
    if (car.fallTimer > 0) {
      car.fallTimer -= dt;
      if (car.fallTimer <= 0) {
        respawn(car, track);
      }
      return { hitBoost: false, hitJump: false, fell: false, bump: false, lapCompleted: false, drift: false };
    }

    const vType = vehicleType || { accel: 0.42, maxSpeed: 9.2, turnRate: 0.064, grip: 0.86 };

    // Sprung-Physik (z-Achse)
    if (car.z > 0 || car.vz > 0) {
      car.z += car.vz * dt;
      car.vz -= 210 * dt;
      if (car.z <= 0) {
        car.z = 0;
        car.vz = 0;
      }
    }
    const airborne = car.z > 2;

    const info = Track.closestInfo(track, car.x, car.y);
    car.offTrack = !airborne && (info.dist > track.halfWidth - 6);

    // Seitliches Runterfallen auf Strecken mit dropEdges
    let fell = false;
    if (!airborne && track.dropEdges && info.dist > track.halfWidth + 34) {
      car.fallTimer = 0.75;
      car.vx *= 0.25;
      car.vy *= 0.25;
      return { hitBoost: false, hitJump: false, fell: true, bump: false, lapCompleted: false, drift: false };
    }

    // Löcher (nur wenn nicht in der Luft!)
    if (!airborne) {
      for (const h of (track.holes || [])) {
        if (Math.hypot(car.x - h.x, car.y - h.y) < h.r - 4) {
          car.fallTimer = 0.75;
          car.vx *= 0.2;
          car.vy *= 0.2;
          return { hitBoost: false, hitJump: false, fell: true, bump: false, lapCompleted: false, drift: false };
        }
      }
    }

    // Öl
    car.onOil = false;
    if (!airborne) {
      for (const oil of (track.oils || [])) {
        if (Math.hypot(car.x - oil.x, car.y - oil.y) < oil.r + 10) {
          car.onOil = true;
          break;
        }
      }
    }

    // Schanzen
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

    // Boost pads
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

    // Steering & Acceleration
    const forwardX = Math.cos(car.angle);
    const forwardY = Math.sin(car.angle);
    const rightX = -forwardY;
    const rightY = forwardX;

    let vForward = car.vx * forwardX + car.vy * forwardY;
    let vLateral = car.vx * rightX + car.vy * rightY;

    const baseAccel = relaxMode ? Math.min(vType.accel, 0.38) : vType.accel;
    const accel = baseAccel * (car.boostTimer > 0 ? 1.55 : 1);
    const offTrackFactor = vType.offTrackBonus ? 0.85 : 0.68;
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
    if (car.onOil) lateralGrip = 0.97;
    else if (car.offTrack) lateralGrip = 0.90;

    if (!airborne) {
      vLateral *= Math.pow(lateralGrip, scale);
      vForward *= Math.pow(car.offTrack ? 0.945 : 0.985, scale);
    }

    if (vForward > maxSpeed) vForward += (maxSpeed - vForward) * 0.15;
    if (vForward < -3.2) vForward = -3.2;

    const nfX = Math.cos(car.angle);
    const nfY = Math.sin(car.angle);
    const nrX = -nfY;
    const nrY = nfX;
    car.vx = nfX * vForward + nrX * vLateral;
    car.vy = nfY * vForward + nrY * vLateral;

    car.x += car.vx * scale;
    car.y += car.vy * scale;

    // Banden-Bounce (nur auf Strecken ohne dropEdges)
    let bump = false;
    if (!track.dropEdges && !airborne && info.dist > track.halfWidth + 28) {
      bump = true;
      const dx = car.x - info.point.x;
      const dy = car.y - info.point.y;
      const d = Math.hypot(dx, dy) || 1;
      const clamp = track.halfWidth + 26;
      car.x = info.point.x + (dx / d) * clamp;
      car.y = info.point.y + (dy / d) * clamp;
      car.vx *= 0.6;
      car.vy *= 0.6;
    }

    car.speed = Math.hypot(car.vx, car.vy);

    const total = track.samples.length;
    if (info.idx > total * 0.4 && info.idx < total * 0.65) {
      car.passedHalf = true;
    }
    let lapCompleted = false;
    if (car.passedHalf && car.lastIdx > total * 0.75 && info.idx < total * 0.25) {
      car.passedHalf = false;
      lapCompleted = true;
    }
    car.lastIdx = info.idx;

    return { hitBoost, hitJump, fell, bump, lapCompleted, drift: !airborne && Math.abs(vLateral) > 2.2 && !car.offTrack };
  }

  return { createCar, update };
})();
