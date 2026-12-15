// The middle level, a test bench: the page. Loads three.js, hands the canvas and the input to the scene
// (`manager-scene.mjs`). The menu (Esc) is the system menu (EX-1): the shop goes on behind it.
// Where the page may not lock the mouse (some frames refuse it), the view turns by dragging with the left
// button, and E chooses.
import * as THREE from './three.min.js';
import { run } from './manager-scene.mjs';

const $ = s => document.querySelector(s);
const canvas = $('#view');
const ui = { cross(on) { $('#cross').hidden = !on; } };
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const game = run({THREE, canvas, ui, size: () => [innerWidth, innerHeight], search: location.search,
  pixelRatio: globalThis.devicePixelRatio || 1, makeCanvas});
globalThis.__manager = game.api;
addEventListener('resize', game.resize);
const loop = now => { game.frame(now); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

let started = false, dragging = false, lockWorks = false;
const locked = () => document.pointerLockElement === canvas;
const menu = () => { game.api.keys.clear(); $('#start').hidden = false; $('#go').textContent = 'Продолжить'; started = false; };
document.addEventListener('keydown', e => {
  if (!started) return;
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  if (e.code === 'Escape' && !locked()) { menu(); return; }
  game.api.key(e.code, true);
});
document.addEventListener('keyup', e => game.api.key(e.code, false));
document.addEventListener('mousemove', e => { if (locked() || (started && dragging)) game.api.look(e.movementX, e.movementY); });
canvas.addEventListener('mousedown', e => {
  if (locked()) game.api.use();
  else if (started && e.button === 0) dragging = true;
});
addEventListener('mouseup', () => { dragging = false; });
const lock = () => {
  try { const r = canvas.requestPointerLock?.(); if (r?.catch) r.catch(() => {}); } catch { /* the frame refuses: drag to look */ }
};
$('#go').onclick = () => { started = true; $('#start').hidden = true; lock(); };
canvas.addEventListener('click', () => { if (started && lockWorks && !locked()) lock(); });
document.addEventListener('pointerlockchange', () => {
  if (locked()) { lockWorks = true; return; }
  if (started) menu();
});
