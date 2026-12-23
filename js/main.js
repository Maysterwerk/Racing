(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const hud = document.getElementById('hud');
  const hudLap = document.getElementById('hudLap');
  const hudTime = document.getElementById('hudTime');
  const hudBest = document.getElementById('hudBest');
  const toast = document.getElementById('toast');
  const countdownEl = document.getElementById('countdown');
  const menuOverlay = document.getElementById('menuOverlay');
  const finishOverlay = document.getElementById('finishOverlay');
  const touchControls = document.getElementById('touchControls');
  const trackListEl = document.getElementById('trackList');
  const optGhost = document.getElementById('optGhost');
  const optRelax = document.getElementById('optRelax');

  let rawTracks = [];
  let selectedIdx = 0;
  let currentTrack = null;
  let car = null;
  let bestGhost = null;
  let recordedFrames = [];
  let lastSampleTime = 0;
  let skids = [];

  // Game states: 'menu' | 'countdown' | 'racing' | 'finished'
  let mode = 'menu';
  let elapsedMs = 0;
  let countdownTimer = 0;
  let lastCountdownNum = 0;
  let lastTs = 0;
  let cam = { x: 0, y: 0, zoom: 1 };
  let toastTimer = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function showToast(msg, duration = 1.6) {
    toast.textContent = msg;
    toast.classList.remove('hidden');
    toastTimer = duration;
  }

  function renderTrackList() {
    trackListEl.innerHTML = '';
    rawTracks.forEach((t, idx) => {
      const pb = Ghost.loadBest(t.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-item' + (idx === selectedIdx ? ' selected' : '');
      btn.innerHTML = `
        <div>
          <div class="track-name">${t.name}</div>
          <div class="track-meta">${t.difficulty} · ${t.laps} Runden</div>
        </div>
        <div class="track-pb">${pb ? Ghost.formatTime(pb.timeMs) : 'NEU'}</div>
      `;
      btn.addEventListener('click', () => {
        selectedIdx = idx;
        renderTrackList();
        currentTrack = Track.buildTrack(rawTracks[selectedIdx]);
        cam.x = currentTrack.worldWidth / 2;
        cam.y = currentTrack.worldHeight / 2;
      });
      trackListEl.appendChild(btn);
    });
  }

  function startRace() {
    Sound.unlock();
    Input.reset();
    currentTrack = Track.buildTrack(rawTracks[selectedIdx]);
    const s = currentTrack.samples[0];
    car = Physics.createCar(s.x, s.y, currentTrack.startAngle);
    bestGhost = Ghost.loadBest(currentTrack.id);
    recordedFrames = [];
    lastSampleTime = 0;
    skids = [];
    elapsedMs = 0;
    countdownTimer = 2.8;
    lastCountdownNum = 4;
    mode = 'countdown';

    cam.x = car.x;
    cam.y = car.y;

    menuOverlay.classList.add('hidden');
    finishOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    touchControls.classList.remove('hidden');
    countdownEl.classList.remove('hidden');

    hudLap.textContent = `1/${currentTrack.laps}`;
    hudTime.textContent = Ghost.formatTime(0);
    hudBest.textContent = bestGhost ? Ghost.formatTime(bestGhost.timeMs) : '--:--.--';
  }

  function finishRace() {
    mode = 'finished';
    Sound.finish();
    touchControls.classList.add('hidden');

    const prevBest = Ghost.loadBest(currentTrack.id);
    const isRecord = !prevBest || elapsedMs < prevBest.timeMs;
    if (isRecord) {
      Ghost.saveBest(currentTrack.id, elapsedMs, recordedFrames);
      bestGhost = { timeMs: elapsedMs, frames: recordedFrames };
    }

    document.getElementById('resTime').textContent = Ghost.formatTime(elapsedMs);
    document.getElementById('resBest').textContent = Ghost.formatTime(bestGhost ? bestGhost.timeMs : elapsedMs);
    document.getElementById('resRecordMsg').classList.toggle('hidden', !isRecord);
    finishOverlay.classList.remove('hidden');
    renderTrackList();
  }

  function openMenu() {
    mode = 'menu';
    menuOverlay.classList.remove('hidden');
    finishOverlay.classList.add('hidden');
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    countdownEl.classList.add('hidden');
    renderTrackList();
  }

  function drawCar(x, y, angle, isGhost = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (isGhost) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#38d2ff';
      ctx.strokeStyle = '#d9f7ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -12, 44, 24, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Schatten
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(-20, -9, 44, 24, 7);
    ctx.fill();

    // Reifen
    ctx.fillStyle = '#222';
    ctx.fillRect(-16, -15, 11, 5);
    ctx.fillRect(-16, 10, 11, 5);
    ctx.fillRect(6, -15, 11, 5);
    ctx.fillRect(6, 10, 11, 5);

    // Karosserie (Spielzeugauto rot mit Cremestreifen)
    ctx.fillStyle = '#d93829';
    ctx.beginPath();
    ctx.roundRect(-22, -12, 44, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#fff5db';
    ctx.fillRect(-22, -2.5, 44, 5);

    // Cockpit
    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.roundRect(-8, -9, 18, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.roundRect(-5, -6, 11, 12, 3);
    ctx.fill();

    // Scheinwerfer
    ctx.fillStyle = '#fff6b3';
    ctx.fillRect(19, -9, 3, 5);
    ctx.fillRect(19, 4, 3, 5);

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toast.classList.add('hidden');
    }

    if (mode === 'countdown') {
      countdownTimer -= dt;
      const num = Math.ceil(countdownTimer);
      if (num !== lastCountdownNum && num > 0) {
        lastCountdownNum = num;
        countdownEl.textContent = String(num);
        Sound.countdown(false);
      }
      if (countdownTimer <= 0) {
        countdownEl.textContent = 'LOS!';
        Sound.countdown(true);
        mode = 'racing';
        setTimeout(() => countdownEl.classList.add('hidden'), 500);
      }
    } else if (mode === 'racing' && car && currentTrack) {
      elapsedMs += dt * 1000;
      const ev = Physics.update(car, Input.state, currentTrack, dt, optRelax.checked);

      if (ev.hitBoost) {
        Sound.boost();
        showToast('BOOST!', 0.7);
      }
      if (ev.bump) Sound.bump();

      if (ev.drift) {
        skids.push({ x: car.x, y: car.y, a: car.angle, life: 1.0 });
        if (skids.length > 180) skids.shift();
      }

      if (elapsedMs - lastSampleTime >= Ghost.SAMPLE_MS) {
        lastSampleTime = elapsedMs;
        recordedFrames.push([Math.round(car.x), Math.round(car.y), Number(car.angle.toFixed(2))]);
      }

      if (ev.lapCompleted) {
        if (car.lap >= currentTrack.laps) {
          finishRace();
        } else {
          car.lap += 1;
          Sound.lap();
          hudLap.textContent = `${car.lap}/${currentTrack.laps}`;
          showToast(`Runde ${car.lap}/${currentTrack.laps}`, 1.2);
        }
      }

      hudTime.textContent = Ghost.formatTime(elapsedMs);
    }

    // Camera follow
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (currentTrack) {
      if (mode === 'menu') {
        const fitZoom = Math.min(vw / (currentTrack.worldWidth + 80), vh / (currentTrack.worldHeight + 80));
        cam.zoom += (fitZoom - cam.zoom) * 0.08;
        cam.x += (currentTrack.worldWidth / 2 - cam.x) * 0.08;
        cam.y += (currentTrack.worldHeight / 2 - cam.y) * 0.08;
      } else if (car) {
        const targetZoom = Math.min(1.05, Math.max(0.62, Math.min(vw, vh) / 560));
        cam.zoom += (targetZoom - cam.zoom) * 0.1;
        cam.x += (car.x - cam.x) * 0.12;
        cam.y += (car.y - cam.y) * 0.12;
      }

      ctx.save();
      ctx.clearRect(0, 0, vw, vh);
      ctx.translate(vw / 2, vh / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      Track.draw(ctx, currentTrack);

      // Reifenspuren
      for (const s of skids) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.a);
        ctx.fillStyle = 'rgba(40, 26, 16, 0.25)';
        ctx.fillRect(-4, -9, 8, 3);
        ctx.fillRect(-4, 6, 8, 3);
        ctx.restore();
      }

      // Ghost
      if (optGhost.checked && bestGhost && (mode === 'racing' || mode === 'finished')) {
        const g = Ghost.sampleGhost(bestGhost, elapsedMs);
        if (g) drawCar(g.x, g.y, g.a, true);
      }

      // Spieler-Auto
      if (car && mode !== 'menu') {
        drawCar(car.x, car.y, car.angle, false);
      }

      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  // Event listeners
  document.getElementById('btnStart').addEventListener('click', startRace);
  document.getElementById('btnAgain').addEventListener('click', startRace);
  document.getElementById('btnRestart').addEventListener('click', startRace);
  document.getElementById('btnMenu').addEventListener('click', openMenu);
  document.getElementById('btnBackMenu').addEventListener('click', openMenu);

  const btnSound = document.getElementById('btnSound');
  btnSound.addEventListener('click', () => {
    const next = !Sound.isEnabled();
    Sound.setEnabled(next);
    btnSound.textContent = next ? '🔊' : '🔇';
  });

  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Init
  Input.init();
  fetch('./tracks.json')
    .then((r) => r.json())
    .then((data) => {
      rawTracks = data;
      currentTrack = Track.buildTrack(rawTracks[0]);
      cam.x = currentTrack.worldWidth / 2;
      cam.y = currentTrack.worldHeight / 2;
      cam.zoom = 0.6;
      renderTrackList();
      requestAnimationFrame(loop);
    });
})();
