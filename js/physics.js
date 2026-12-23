const Physics = (() => {
  function createCar(x, y, angle) {
    return {
      x, y, angle,
      vx: 0, vy: 0,
      speed: 0,
      boostTimer: 0,
      onOil: false,
      offTrack: false,
      lastIdx: 0,
      passedHalf: false,
      lap: 1
    };
  }

  function update(car, input, track, dt, relaxMode) {
    const scale = Math.min(dt, 0.05) * 60; // normalized to 60 fps

    // Check surface
    const info = Track.closestInfo(track, car.x, car.y);
    car.offTrack = info.dist > track.halfWidth - 6;

    car.onOil = false;
    for (const oil of (track.oils || [])) {
      const d = Math.hypot(car.x - oil.x, car.y - oil.y);
      if (d < oil.r + 10) {
        car.onOil = true;
        break;
      }
    }

    // Boost pads
    let hitBoost = false;
    for (const b of (track.boosts || [])) {
      if (Math.hypot(car.x - b.x, car.y - b.y) < 34) {
        if (car.boostTimer <= 0.15) hitBoost = true;
        car.boostTimer = 0.75;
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

    const accel = (relaxMode ? 0.36 : 0.42) * (car.boostTimer > 0 ? 1.55 : 1);
    const maxSpeed = (car.boostTimer > 0 ? 12.2 : (relaxMode ? 7.6 : 9.2)) * (car.offTrack ? 0.68 : 1);

    if (input.gas) vForward += accel * scale;
    if (input.brake) vForward -= (vForward > 0.5 ? 0.48 : 0.22) * scale;

    // Steering sensitivity
    const speedFactor = Math.min(1, Math.abs(vForward) / 3.0);
    const turnRate = (relaxMode ? 0.056 : 0.064) * speedFactor * (vForward >= -0.2 ? 1 : -1);
    if (input.left) car.angle -= turnRate * scale;
    if (input.right) car.angle += turnRate * scale;

    // Grip / Lateral friction (Drift-Gefühl)
    let lateralGrip = relaxMode ? 0.78 : 0.86;
    if (car.onOil) lateralGrip = 0.97;
    else if (car.offTrack) lateralGrip = 0.90;

    vLateral *= Math.pow(lateralGrip, scale);
    vForward *= Math.pow(car.offTrack ? 0.945 : 0.985, scale);

    if (vForward > maxSpeed) vForward += (maxSpeed - vForward) * 0.15;
    if (vForward < -3.2) vForward = -3.2;

    // Recombine velocity
    const nfX = Math.cos(car.angle);
    const nfY = Math.sin(car.angle);
    const nrX = -nfY;
    const nrY = nfX;
    car.vx = nfX * vForward + nrX * vLateral;
    car.vy = nfY * vForward + nrY * vLateral;

    car.x += car.vx * scale;
    car.y += car.vy * scale;

    // Soft outer boundary bounce
    const bump = info.dist > track.halfWidth + 28;
    if (bump) {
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

    // Lap / Checkpoint tracking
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

    return { hitBoost, bump, lapCompleted, drift: Math.abs(vLateral) > 2.2 && !car.offTrack };
  }

  return { createCar, update };
})();
