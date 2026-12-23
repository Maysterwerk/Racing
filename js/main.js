(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudLap = document.getElementById('hudLap');
  const hudTime = document.getElementById('hudTime');
  const hudBest = document.getElementById('hudBest');
  const toast = document.getElementById('toast');
  const countdownEl = document.getElementById('countdown');
  const menuOverlay = document.getElementById('menuOverlay');
  const previewOverlay = document.getElementById('previewOverlay');
  const previewCanvas = document.getElementById('previewCanvas');
  const previewTitle = document.getElementById('previewTitle');
  const previewMeta = document.getElementById('previewMeta');
  const finishOverlay = document.getElementById('finishOverlay');
  const touchControls = document.getElementById('touchControls');
  const trackListEl = document.getElementById('trackList');
  const typeListEl = document.getElementById('typeList');
  const colorListEl = document.getElementById('colorList');
  const optGhost = document.getElementById('optGhost');
  const optRelax = document.getElementById('optRelax');

  let rawTracks = [];
  let selectedIdx = 0;
  let selectedTypeId = localStorage.getItem('mw_car_type') || 'classic';
  let selectedColorId = localStorage.getItem('mw_car_color') || 'rot';

  let currentTrack = null;
  let car = null;
  let bestGhost = null;
  let recordedFrames = [];
  let lastSampleTime = 0;
  let skids = [];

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

  function showToast(msg, duration = 1.4) {
    toast.textContent = msg;
    toast.classList.remove('hidden');
    toastTimer = duration;
  }

  function renderTypeList() {
    typeListEl.innerHTML = '';
    const colorObj = Vehicles.getColor(selectedColorId);
    Vehicles.TYPES.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'type-item' + (t.id === selectedTypeId ? ' selected' : '');

      const c = document.createElement('canvas');
      c.width = 136;
      c.height = 72;
      c.className = 'type-icon';
      const cctx = c.getContext('2d');
      cctx.scale(1.8, 1.8);
      Vehicles.draw(cctx, 37.5, 20, 0, t.id, colorObj, { noShadow: true });

      const nameDiv = document.createElement('div');
      nameDiv.className = 'type-name';
      nameDiv.textContent = t.name;

      btn.appendChild(c);
      btn.appendChild(nameDiv);
      btn.addEventListener('click', () => {
        selectedTypeId = t.id;
        localStorage.setItem('mw_car_type', t.id);
        renderTypeList();
      });
      typeListEl.appendChild(btn);
    });
  }

  function renderColorList() {
    colorListEl.innerHTML = '';
    Vehicles.COLORS.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch' + (c.id === selectedColorId ? ' selected' : '');
      btn.style.backgroundColor = c.hex;
      btn.title = c.name;
      btn.setAttribute('aria-label', c.name);
      btn.addEventListener('click', () => {
        selectedColorId = c.id;
        localStorage.setItem('mw_car_color', c.id);
        renderColorList();
        renderTypeList();
      });
      colorListEl.appendChild(btn);
    });
  }

  function openTrackPreview(rawTrack) {
    const t = Track.buildTrack(rawTrack);
    previewTitle.textContent = t.name;
    previewMeta.textContent = `${t.difficulty} · ${t.laps} Runden${t.dropEdges ? ' · Offene Tischkante' : ''}`;

    const pctx = previewCanvas.getContext('2d');
    const pw = previewCanvas.width;
    const ph = previewCanvas.height;
    pctx.clearRect(0, 0, pw, ph);

    const pad = 22;
    const scale = Math.min((pw - pad * 2) / t.worldWidth, (ph - pad * 2) / t.worldHeight);
    const ox = (pw - t.worldWidth * scale) / 2;
    const oy = (ph - t.worldHeight * scale) / 2;

    pctx.save();
    pctx.translate(ox, oy);
    pctx.scale(scale, scale);

    // Hintergrund + Tischplatte
    if (t.dropEdges) {
      const m = t.tableMargin || 60;
      pctx.fillStyle = '#18120e';
      pctx.fillRect(0, 0, t.worldWidth, t.worldHeight);
      pctx.fillStyle = t.woodTint || '#5a3922';
      pctx.fillRect(m, m, t.worldWidth - m * 2, t.worldHeight - m * 2);
      pctx.strokeStyle = '#3b2414';
      pctx.lineWidth = 14;
      pctx.strokeRect(m, m, t.worldWidth - m * 2, t.worldHeight - m * 2);
    } else {
      pctx.fillStyle = t.woodTint || '#5c3d28';
      pctx.fillRect(0, 0, t.worldWidth, t.worldHeight);
    }

    // Normale Straße (ohne gelbe Warnkante)
    pctx.lineJoin = 'round';
    pctx.lineCap = 'round';
    const trace = () => {
      pctx.beginPath();
      pctx.moveTo(t.samples[0].x, t.samples[0].y);
      for (let i = 1; i < t.samples.length; i++) pctx.lineTo(t.samples[i].x, t.samples[i].y);
      pctx.closePath();
    };

    trace();
    pctx.strokeStyle = '#e8d7b7';
    pctx.lineWidth = t.roadWidth + 34;
    pctx.stroke();

    trace();
    pctx.strokeStyle = '#c4a47c';
    pctx.lineWidth = t.roadWidth;
    pctx.stroke();

    // Markierungen: Boost, Öl, Schanze, Loch, Start
    for (const b of (t.boosts || [])) {
      pctx.fillStyle = '#e67e22';
      pctx.beginPath(); pctx.arc(b.x, b.y, 44, 0, Math.PI * 2); pctx.fill();
    }
    for (const oil of (t.oils || [])) {
      pctx.fillStyle = '#141110';
      pctx.beginPath(); pctx.arc(oil.x, oil.y, Math.max(42, oil.r), 0, Math.PI * 2); pctx.fill();
    }
    for (const j of (t.jumps || [])) {
      pctx.fillStyle = '#d93829';
      pctx.beginPath(); pctx.arc(j.x, j.y, 48, 0, Math.PI * 2); pctx.fill();
    }
    for (const h of (t.holes || [])) {
      pctx.fillStyle = '#0d0907';
      pctx.strokeStyle = '#6b4c30';
      pctx.lineWidth = 14;
      pctx.beginPath(); pctx.arc(h.x, h.y, Math.max(40, h.r), 0, Math.PI * 2); pctx.fill(); pctx.stroke();
    }

    const s0 = t.samples[0];
    pctx.fillStyle = '#fff9ed';
    pctx.strokeStyle = '#2d241c';
    pctx.lineWidth = 18;
    pctx.beginPath(); pctx.arc(s0.x, s0.y, 50, 0, Math.PI * 2); pctx.fill(); pctx.stroke();

    pctx.restore();
    previewOverlay.classList.remove('hidden');
  }

  function renderTrackList() {
    trackListEl.innerHTML = '';
    rawTracks.forEach((t, idx) => {
      const pb = Ghost.loadBest(t.id);
      const row = document.createElement('div');
      row.className = 'track-row';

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

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'track-preview-btn';
      prevBtn.title = 'Strecken-Vorschau';
      prevBtn.setAttribute('aria-label', 'Strecken-Vorschau anzeigen');
      prevBtn.textContent = '🗺️';
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openTrackPreview(t);
      });

      row.appendChild(btn);
      row.appendChild(prevBtn);
      trackListEl.appendChild(row);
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
    previewOverlay.classList.add('hidden');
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
    previewOverlay.classList.add('hidden');
    finishOverlay.classList.add('hidden');
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    countdownEl.classList.add('hidden');
    renderTrackList();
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
      const vType = Vehicles.getType(selectedTypeId);
      const ev = Physics.update(car, Input.state, currentTrack, dt, optRelax.checked, vType);

      if (ev.hitBoost) { Sound.boost(); showToast('BOOST!', 0.7); }
      if (ev.hitJump) { Sound.jump(); showToast('SPRUNG!', 0.7); }
      if (ev.hitOil) { Sound.bump(); showToast('ÖL! SCHLEUDER!', 0.9); }
      if (ev.fell) { Sound.fall(); showToast('ABGESTÜRZT!', 0.85); }
      if (ev.offTrackWarn) { showToast('ZURÜCK AUF DIE STRECKE!', 0.95); }
      if (ev.offTrackReset) { Sound.bump(); showToast('ZURÜCKGESETZT', 0.8); }
      if (ev.bump) Sound.bump();

      if (ev.drift) {
        skids.push({ x: car.x, y: car.y, a: car.angle });
        if (skids.length > 200) skids.shift();
      }

      if (elapsedMs - lastSampleTime >= Ghost.SAMPLE_MS) {
        lastSampleTime = elapsedMs;
        recordedFrames.push([Math.round(car.x), Math.round(car.y), Number(car.angle.toFixed(2)), Math.round(car.z)]);
      }

      if (ev.lapCompleted) {
        if (car.lap >= currentTrack.laps) finishRace();
        else {
          car.lap += 1;
          Sound.lap();
          hudLap.textContent = `${car.lap}/${currentTrack.laps}`;
          showToast(`Runde ${car.lap}/${currentTrack.laps}`, 1.2);
        }
      }
      hudTime.textContent = Ghost.formatTime(elapsedMs);
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (currentTrack) {
      if (mode === 'menu') {
        const fitZoom = Math.min(vw / (currentTrack.worldWidth + 80), vh / (currentTrack.worldHeight + 80));
        cam.zoom += (fitZoom - cam.zoom) * 0.08;
        cam.x += (currentTrack.worldWidth / 2 - cam.x) * 0.08;
        cam.y += (currentTrack.worldHeight / 2 - cam.y) * 0.08;
      } else if (car) {
        const targetZoom = Math.min(1.05, Math.max(0.58, Math.min(vw, vh) / 560));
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

      for (const s of skids) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.a);
        ctx.fillStyle = 'rgba(40, 26, 16, 0.25)';
        ctx.fillRect(-4, -9, 8, 3);
        ctx.fillRect(-4, 6, 8, 3);
        ctx.restore();
      }

      if (optGhost.checked && bestGhost && (mode === 'racing' || mode === 'finished')) {
        const g = Ghost.sampleGhost(bestGhost, elapsedMs);
        if (g) Vehicles.draw(ctx, g.x, g.y, g.a, selectedTypeId, null, { isGhost: true, z: g.z });
      }

      if (car && mode !== 'menu') {
        const fallProgress = car.fallTimer > 0 ? Math.min(1, 1 - car.fallTimer / 0.75) : 0;
        const fallScale = car.fallTimer > 0 ? Math.max(0.05, 1 - fallProgress * fallProgress) : 1;
        const fallSpin = car.fallTimer > 0 ? fallProgress * Math.PI * 3.5 : 0;
        const blinkHide = car.offTrackTimer >= 1.5 && Math.floor(car.offTrackTimer * 10) % 2 === 0;
        if (!blinkHide) {
          Vehicles.draw(ctx, car.x, car.y, car.angle + fallSpin, selectedTypeId, Vehicles.getColor(selectedColorId), { z: car.z, fallScale });
        }
      }

      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  document.getElementById('btnStart').addEventListener('click', startRace);
  document.getElementById('btnAgain').addEventListener('click', startRace);
  document.getElementById('btnRestart').addEventListener('click', startRace);
  document.getElementById('btnMenu').addEventListener('click', openMenu);
  document.getElementById('btnBackMenu').addEventListener('click', openMenu);
  document.getElementById('btnClosePreview').addEventListener('click', () => previewOverlay.classList.add('hidden'));
  previewOverlay.addEventListener('click', (e) => {
    if (e.target === previewOverlay) previewOverlay.classList.add('hidden');
  });

  const btnSound = document.getElementById('btnSound');
  btnSound.addEventListener('click', () => {
    const next = !Sound.isEnabled();
    Sound.setEnabled(next);
    btnSound.textContent = next ? '🔊' : '🔇';
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  Input.init();
  renderTypeList();
  renderColorList();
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
