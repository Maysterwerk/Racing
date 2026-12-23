const Input = (() => {
  const state = { left: false, right: false, gas: false, brake: false };

  function bindKey(e, down) {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') state.left = down;
    else if (k === 'arrowright' || k === 'd') state.right = down;
    else if (k === 'arrowup' || k === 'w') state.gas = down;
    else if (k === 'arrowdown' || k === 's' || k === ' ') state.brake = down;
    else return;
    e.preventDefault();
  }

  function bindTouch(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      state[key] = true;
      el.classList.add('active');
      if (window.Sound) Sound.unlock();
    };
    const off = (e) => {
      e.preventDefault();
      state[key] = false;
      el.classList.remove('active');
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }

  function init() {
    window.addEventListener('keydown', (e) => bindKey(e, true), { passive: false });
    window.addEventListener('keyup', (e) => bindKey(e, false), { passive: false });
    bindTouch('touchLeft', 'left');
    bindTouch('touchRight', 'right');
    bindTouch('touchGas', 'gas');
    bindTouch('touchBrake', 'brake');
  }

  function reset() {
    state.left = state.right = state.gas = state.brake = false;
  }

  return { init, reset, state };
})();
