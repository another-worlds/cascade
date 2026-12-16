// Hangar T-3: the page. Loads three.js and the world core, then hands the
// canvas, the input and the few screen elements to the scene
// (`hangar-scene.mjs`). The menu (Esc) is the system menu: the shift goes on
// behind it.
import * as THREE from './three.min.js';
import init, { ServiceHall } from './pkg/cascade_web.js';
import { run } from './hangar-scene.mjs';

const $ = s => document.querySelector(s);
const canvas = $('#view');
let storage = null;
try { storage = globalThis.localStorage; storage.getItem('probe'); } catch { storage = null; }
// hard conditions of the bay raise its install profile a step (ADR 0050): ?frontier is a damaged bay, ?zerog a
// bay without gravity. Such a shift is not saved, so the port's own shift stays as it was.
const query = new URLSearchParams(location.search);
const conditions = query.has('frontier') ? {bay_damaged: true} : query.has('zerog') ? {zero_g: true} : null;
if (conditions) storage = null;

const ui = {
  focus(text, on) {
    const f = $('#focus');
    f.hidden = !text;
    f.textContent = text;
    $('#cross').className = on ? 'cross on' : 'cross';
  },
  notice(text) {
    const n = $('#notice');
    n.hidden = !text;
    n.textContent = text;
  }
};

try {
  await init();
  const game = await run({THREE, ServiceHall, canvas, ui, storage, conditions, size: () => [innerWidth, innerHeight]});
  globalThis.__hangar = game.api;
  const start = $('#start');
  const begun = () => !!storage?.getItem('cascade.hangar-t3.v1') && storage.getItem('cascade.hangar-t3.v1') !== '[]';
  if (begun()) { $('#go').textContent = 'Продолжить смену'; $('#anew').hidden = false; }
  const lock = () => { const r = canvas.requestPointerLock?.(); if (r?.catch) r.catch(() => {}); };
  $('#go').onclick = () => { start.hidden = true; lock(); };
  $('#anew').onclick = () => { game.restart(); location.reload(); };
  canvas.addEventListener('click', () => { if (document.pointerLockElement !== canvas && start.hidden) lock(); });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) return;
    // the mouse is free: the menu is open, the world keeps going (WORLD-3)
    game.release();
    start.hidden = false;
    $('#go').textContent = 'Продолжить смену';
    $('#anew').hidden = false;
  });
  const playing = () => document.pointerLockElement === canvas;
  addEventListener('keydown', e => {
    if (!playing()) return;
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    game.key(e.code, true);
  });
  addEventListener('keyup', e => game.key(e.code, false));
  addEventListener('mousemove', e => { if (playing()) game.look(e.movementX, e.movementY); });
  canvas.addEventListener('mousedown', e => { if (playing() && e.button === 0) game.key('Mouse0', true); });
  addEventListener('mouseup', e => { if (e.button === 0) game.key('Mouse0', false); });
  addEventListener('blur', game.release);
  addEventListener('resize', game.fit);
  const loop = now => { game.frame(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
} catch (e) {
  const err = $('#err');
  err.hidden = false;
  err.textContent = 'Сцена не запустилась: ' + (e?.message || e);
  console.error(e);
}
