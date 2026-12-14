// Installed by the local debugger before the scene creates its render loop.
(() => {
  const request = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const errors = [];
  const notifications = [];
  let frame;
  let pending = null;
  let running = false;
  let time;
  let lastWall;

  function draw(dt) {
    if (!frame) return;
    const callback = frame;
    frame = undefined;
    time = (time ?? performance.now()) + dt;
    callback(time);
  }
  function schedule() {
    if (!running || pending !== null || !frame) return;
    pending = request(wall => {
      pending = null;
      const elapsed = lastWall === undefined ? 1000 / 60 : Math.min(50, wall - lastWall);
      lastWall = wall;
      draw(elapsed);
      schedule();
    });
  }

  window.requestAnimationFrame = callback => {
    frame = callback;
    schedule();
    return 1;
  };
  window.cascadeDebugFrame = {
    errors,
    notifications,
    pause() {
      running = false;
      lastWall = undefined;
      if (pending !== null) cancel(pending);
      pending = null;
      window.__greybox?.keys.clear();
    },
    resume() {
      running = true;
      schedule();
    },
    draw,
  };

  window.addEventListener('DOMContentLoaded', () => {
    const toast = document.getElementById('toast');
    if (!toast) return;
    new MutationObserver(() => {
      if (toast.hidden || !toast.textContent) return;
      notifications.push({message: toast.textContent, seconds: window.__greybox?.S.clock ?? null});
      if (notifications.length > 40) notifications.shift();
    }).observe(toast, {attributes: true, attributeFilter: ['hidden'], childList: true, characterData: true, subtree: true});
  });

  function capture(value, source) {
    errors.push({message: String(value?.message ?? value), stack: value?.stack ?? null, source});
    if (errors.length > 40) errors.shift();
  }
  window.addEventListener('error', event => capture(event.error ?? event.message ?? 'Resource failed', event.filename || event.target?.src), true);
  window.addEventListener('unhandledrejection', event => capture(event.reason, 'promise'));
})();
