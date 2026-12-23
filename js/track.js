const Track = (() => {
  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function buildTrack(data) {
    const pts = data.points, n = pts.length, samples = [], perSeg = 18;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let s = 0; s < perSeg; s++) {
        const t = s / perSeg;
        samples.push({ x: catmullRom(p0[0], p1[0], p2[0], p3[0], t), y: catmullRom(p0[1], p1[1], p2[1], p3[1], t) });
      }
    }
    const start = samples[0], next = samples[2];
    return { ...data, samples, startAngle: Math.atan2(next.y - start.y, next.x - start.x), halfWidth: data.roadWidth / 2 };
  }
  function closestInfo(track, x, y) {
    let bestDistSq = Infinity, bestIdx = 0;
    const samples = track.samples;
    for (let i = 0; i < samples.length; i++) {
      const dx = x - samples[i].x, dy = y - samples[i].y, d = dx * dx + dy * dy;
      if (d < bestDistSq) { bestDistSq = d; bestIdx = i; }
    }
    return { idx: bestIdx, dist: Math.sqrt(bestDistSq), point: samples[bestIdx] };
  }
  function drawWoodBackground(ctx, track) {
    if (track.dropEdges) {
      ctx.fillStyle = '#18120e';
      ctx.fillRect(-1000, -1000, track.worldWidth + 2000, track.worldHeight + 2000);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(88, 88, track.worldWidth - 128, track.worldHeight - 128);
      ctx.fillStyle = track.woodTint || '#5a3922';
      ctx.fillRect(60, 60, track.worldWidth - 120, track.worldHeight - 120);
      ctx.strokeStyle = '#3b2414'; ctx.lineWidth = 8;
      ctx.strokeRect(60, 60, track.worldWidth - 120, track.worldHeight - 120);
    } else {
      ctx.fillStyle = track.woodTint || '#7c5335';
      ctx.fillRect(-600, -600, track.worldWidth + 1200, track.worldHeight + 1200);
    }
    ctx.strokeStyle = 'rgba(42, 22, 8, 0.24)'; ctx.lineWidth = 4;
    const minY = track.dropEdges ? 60 : -600, maxY = track.dropEdges ? track.worldHeight - 60 : track.worldHeight + 600;
    const minX = track.dropEdges ? 60 : -600, maxX = track.dropEdges ? track.worldWidth - 60 : track.worldWidth + 600;
    for (let y = minY; y < maxY; y += 110) {
      ctx.beginPath(); ctx.moveTo(minX, y); ctx.lineTo(maxX, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 220, 170, 0.06)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(minX, y + 36); ctx.lineTo(maxX, y + 36); ctx.stroke();
      ctx.strokeStyle = 'rgba(42, 22, 8, 0.24)'; ctx.lineWidth = 4;
    }
  }
  function drawProp(ctx, p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle || 0); const s = p.scale || 1; ctx.scale(s, s);
    if (p.type === 'mug') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.arc(8, 12, 46, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#efe5d1'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(42, 0, 16, -Math.PI/2, Math.PI/2); ctx.stroke();
      ctx.fillStyle = '#f5efe4'; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f2212'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.arc(-10, -10, 12, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'ruler') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-130, -12, 270, 36);
      ctx.fillStyle = '#e5c78a'; ctx.strokeStyle = '#9c7838'; ctx.lineWidth = 2;
      ctx.fillRect(-135, -18, 270, 36); ctx.strokeRect(-135, -18, 270, 36);
      ctx.strokeStyle = '#4e3716'; ctx.lineWidth = 1.5;
      for (let x = -120; x <= 120; x += 12) { ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x, x % 60 === 0 ? -4 : -10); ctx.stroke(); }
    } else if (p.type === 'pencil') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-85, -4, 180, 14);
      ctx.fillStyle = p.color || '#e6b800'; ctx.fillRect(-90, -7, 150, 14);
      ctx.fillStyle = '#f2d3b1'; ctx.beginPath(); ctx.moveTo(60, -7); ctx.lineTo(86, 0); ctx.lineTo(60, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.moveTo(78, -2.5); ctx.lineTo(86, 0); ctx.lineTo(78, 2.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d98c8c'; ctx.fillRect(-102, -7, 12, 14);
    } else if (p.type === 'coin') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(3, 5, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d4a64a'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9e7222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
    } else if (p.type === 'eraser') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-28, -14, 62, 34);
      ctx.fillStyle = '#f2f0ea'; ctx.fillRect(-30, -17, 42, 34); ctx.fillStyle = '#3b73a8'; ctx.fillRect(12, -17, 18, 34);
    } else if (p.type === 'note') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-46, -42, 100, 96);
      ctx.fillStyle = '#fff394'; ctx.fillRect(-50, -48, 100, 96);
      ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(-50, -48, 100, 16);
    } else if (p.type === 'clip') {
      ctx.strokeStyle = '#d7dce0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-18, -7, 36, 14, 7); ctx.stroke();
    }
    ctx.restore();
  }
  function traceTrackPath(ctx, samples) {
    ctx.beginPath(); ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
    ctx.closePath();
  }
  function drawOilPuddle(ctx, oil) {
    const r = oil.r, seed = (oil.x * 13 + oil.y * 7) % 100;
    ctx.save(); ctx.translate(oil.x, oil.y); ctx.rotate((seed / 100) * Math.PI * 2);
    const traceBlob = (scale) => {
      const pts = 12; ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const wobble = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.cos(a * 5 - seed * 0.4);
        const px = Math.cos(a) * r * wobble * scale, py = Math.sin(a) * r * wobble * scale;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    traceBlob(1.1); ctx.fillStyle = 'rgba(20, 14, 10, 0.35)'; ctx.fill();
    traceBlob(1.0);
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
    grad.addColorStop(0, '#2e2a28'); grad.addColorStop(0.55, '#141110'); grad.addColorStop(1, '#0b0908');
    ctx.fillStyle = grad; ctx.fill();
    ctx.save(); traceBlob(0.86); ctx.clip();
    const sheen = ctx.createLinearGradient(-r, -r, r, r);
    sheen.addColorStop(0, 'rgba(56, 189, 248, 0.18)'); sheen.addColorStop(0.45, 'rgba(168, 85, 247, 0.16)');
    sheen.addColorStop(0.8, 'rgba(52, 211, 153, 0.14)'); sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sheen; ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4); ctx.restore();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'; ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.28, r * 0.24, r * 0.1, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141110'; ctx.beginPath();
    ctx.arc(r * 1.18, r * 0.28, r * 0.16, 0, Math.PI * 2);
    ctx.arc(-r * 1.05, r * 0.55, r * 0.12, 0, Math.PI * 2);
    ctx.arc(r * 0.42, -r * 1.12, r * 0.1, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
  }
  function draw(ctx, track) {
    drawWoodBackground(ctx, track);
    for (const p of (track.props || [])) drawProp(ctx, p);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.save(); ctx.translate(track.dropEdges ? 12 : 6, track.dropEdges ? 16 : 10);
    traceTrackPath(ctx, track.samples);
    ctx.strokeStyle = track.dropEdges ? 'rgba(0, 0, 0, 0.55)' : 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = track.roadWidth + (track.dropEdges ? 34 : 28); ctx.stroke(); ctx.restore();
    if (track.dropEdges) {
      traceTrackPath(ctx, track.samples); ctx.strokeStyle = '#1c1410'; ctx.lineWidth = track.roadWidth + 34; ctx.stroke();
      ctx.save(); traceTrackPath(ctx, track.samples); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = track.roadWidth + 24; ctx.setLineDash([24, 24]); ctx.stroke(); ctx.restore();
      traceTrackPath(ctx, track.samples); ctx.strokeStyle = '#2c1e16'; ctx.lineWidth = track.roadWidth + 6; ctx.stroke();
    } else {
      traceTrackPath(ctx, track.samples); ctx.strokeStyle = '#e8d7b7'; ctx.lineWidth = track.roadWidth + 26; ctx.stroke();
    }
    traceTrackPath(ctx, track.samples); ctx.strokeStyle = '#c4a47c'; ctx.lineWidth = track.roadWidth; ctx.stroke();
    ctx.save(); traceTrackPath(ctx, track.samples); ctx.strokeStyle = 'rgba(255, 248, 232, 0.55)'; ctx.lineWidth = 5; ctx.setLineDash([22, 24]); ctx.stroke(); ctx.restore();
    for (const h of (track.holes || [])) {
      ctx.save(); ctx.translate(h.x, h.y);
      ctx.fillStyle = '#0d0907'; ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a67b4b'; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(0, 0, h.r + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    const s0 = track.samples[0];
    ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(track.startAngle);
    const cols = 2, rows = 10, sq = track.roadWidth / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#fff9ed' : '#2d241c';
      ctx.fillRect((c - 1) * sq, -track.halfWidth + r * sq, sq, sq);
    }
    ctx.restore();
    for (const oil of (track.oils || [])) drawOilPuddle(ctx, oil);
    for (const j of (track.jumps || [])) {
      ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.angle);
      const grad = ctx.createLinearGradient(-32, 0, 32, 0);
      grad.addColorStop(0, '#8d6e4c'); grad.addColorStop(0.55, '#d4b483'); grad.addColorStop(1, '#fff3cd');
      ctx.fillStyle = grad; ctx.strokeStyle = '#4f351e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-30, -34, 60, 68, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d93829'; ctx.lineWidth = 4;
      for (const ox of [-10, 6]) { ctx.beginPath(); ctx.moveTo(ox - 6, -14); ctx.lineTo(ox + 6, 0); ctx.lineTo(ox - 6, 14); ctx.stroke(); }
      ctx.restore();
    }
    for (const b of (track.boosts || [])) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
      ctx.fillStyle = '#e67e22'; ctx.strokeStyle = '#fff4d6'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-28, -20, 56, 40, 8); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#fff9ed'; ctx.lineWidth = 4;
      for (const ox of [-10, 6]) { ctx.beginPath(); ctx.moveTo(ox - 6, -10); ctx.lineTo(ox + 6, 0); ctx.lineTo(ox - 6, 10); ctx.stroke(); }
      ctx.restore();
    }
  }
  return { buildTrack, closestInfo, draw };
})();
