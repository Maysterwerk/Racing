const Sound = (() => {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function beep(freq = 440, duration = 0.12, type = 'triangle', gainVal = 0.12) {
    const c = ensureCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    g.gain.setValueAtTime(gainVal, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration);
  }

  return {
    unlock: () => ensureCtx(),
    setEnabled: (v) => { enabled = v; },
    isEnabled: () => enabled,
    countdown: (go = false) => beep(go ? 780 : 390, go ? 0.25 : 0.12, 'triangle', 0.16),
    boost: () => {
      beep(520, 0.12, 'sawtooth', 0.08);
      setTimeout(() => beep(780, 0.18, 'triangle', 0.09), 50);
    },
    jump: () => {
      beep(340, 0.1, 'triangle', 0.12);
      setTimeout(() => beep(640, 0.16, 'triangle', 0.1), 50);
    },
    fall: () => {
      beep(320, 0.15, 'sawtooth', 0.1);
      setTimeout(() => beep(160, 0.28, 'sawtooth', 0.09), 110);
    },
    bump: () => beep(120, 0.1, 'square', 0.08),
    lap: () => {
      beep(523, 0.1, 'triangle', 0.12);
      setTimeout(() => beep(659, 0.14, 'triangle', 0.12), 90);
    },
    finish: () => {
      beep(523, 0.12, 'triangle', 0.14);
      setTimeout(() => beep(659, 0.12, 'triangle', 0.14), 100);
      setTimeout(() => beep(784, 0.26, 'triangle', 0.16), 200);
    }
  };
})();
