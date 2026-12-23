const Ghost = (() => {
  const PREFIX = 'mw_racing_pb_v2_';
  const SAMPLE_MS = 50;

  function loadBest(trackId) {
    try {
      const raw = localStorage.getItem(PREFIX + trackId);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveBest(trackId, timeMs, frames) {
    try {
      localStorage.setItem(PREFIX + trackId, JSON.stringify({ timeMs, frames }));
    } catch {
      // ignore
    }
  }

  function formatTime(ms) {
    if (ms == null || !isFinite(ms)) return '--:--.--';
    const totalSec = ms / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = Math.floor(totalSec % 60);
    const hundredths = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
  }

  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  }

  function sampleGhost(best, elapsedMs) {
    if (!best || !best.frames || best.frames.length < 2) return null;
    const idxFloat = elapsedMs / SAMPLE_MS;
    const idx = Math.floor(idxFloat);
    if (idx >= best.frames.length - 1) {
      const last = best.frames[best.frames.length - 1];
      return { x: last[0], y: last[1], a: last[2], z: last[3] || 0 };
    }
    const f1 = best.frames[Math.max(0, idx)];
    const f2 = best.frames[Math.max(0, idx + 1)];
    const t = Math.max(0, Math.min(1, idxFloat - idx));
    return {
      x: f1[0] + (f2[0] - f1[0]) * t,
      y: f1[1] + (f2[1] - f1[1]) * t,
      a: lerpAngle(f1[2], f2[2], t),
      z: (f1[3] || 0) + ((f2[3] || 0) - (f1[3] || 0)) * t
    };
  }

  return { SAMPLE_MS, loadBest, saveBest, formatTime, sampleGhost };
})();
