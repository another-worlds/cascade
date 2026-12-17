// The middle level, a test bench: the page. Loads three.js, hands the canvas and the input to the scene
// (`manager-scene.mjs`). The menu (Esc) is the system menu (EX-1): the shop goes on behind it.
// Where the page may not lock the mouse (some frames refuse it), the view turns by dragging with the left
// button, and E chooses.
import * as THREE from './three.min.js';
import { run } from './manager-scene.mjs';

const $ = s => document.querySelector(s);
const canvas = $('#view');
// `immerse(on)`: the strategic view covers the whole field of view (Миша's decision for this bench, 16.12.2026,
// see manager-scene.mjs), so the DOM interface goes too: the crosshair and the key hints.
const ui = { cross(on) { $('#cross').hidden = !on; }, immerse(on) { $('#keys').hidden = on; if (on) $('#cross').hidden = true; }, day1: false, open(url) { location.href = url; } };
// «Первый день» is a page beside this one in the full build and absent in a one-file copy: the wall screen
// of the hab stand-in opens it only where it is there (a seam of the bench, see `journey-scene.mjs`).
try { fetch('./day1.html', {method: 'HEAD'}).then(r => { ui.day1 = r.ok; }, () => {}); } catch { /* no fetch here */ }
// The capital is the megacity of «Первый день», copied whole: `build.sh` takes it from `day1.html` with
// `capital-gen.mjs` and puts it beside the page. A build without the copy has no capital: the ship stays at the hub.
let capital = null;
try { const r = await fetch('./capital.json'); if (r.ok) capital = await r.json(); } catch { /* no copy here */ }
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// The page opens on the town already at work (`?live=1`, see manager-scene.mjs), unless the address says ?live=0.
const query = new URLSearchParams(location.search);
if (!query.has('live')) query.set('live', '1');
// The mode of the picture (`quality.mjs`): the one chosen last on this computer, else «Баланс»; ?q= in the address wins.
let savedQ = null;
try { savedQ = localStorage.getItem('cascade.manager.quality'); } catch { /* a frame without storage */ }
if (!query.has('q')) query.set('q', savedQ || 'balance');
const game = run({THREE, canvas, ui, size: () => [innerWidth, innerHeight], search: '?' + query,
  pixelRatio: globalThis.devicePixelRatio || 1, makeCanvas, capital});
globalThis.__manager = game.api;
// the choice of the mode in the menu (EX-1: a setting, the world goes on behind it), with the frames a second
const showQ = () => {
  const Qm = game.api.quality, cur = Qm.mode(), s = Qm.stats();
  for (const b of document.querySelectorAll('#qual button')) b.classList.toggle('on', b.dataset.q === cur);
  const n = s.fps % 100, word = n % 10 === 1 && n !== 11 ? 'кадр' : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? 'кадра' : 'кадров';
  $('#qNote').textContent = `${cur ? Qm.MODES[cur].note : ''}${s.fps ? ` · сейчас ${s.fps} ${word} в секунду` : ''}. В игре: G — следующий режим.`;
};
for (const b of document.querySelectorAll('#qual button')) b.onclick = () => { game.api.quality.set(b.dataset.q); showQ(); };
setInterval(() => { if (!$('#start').hidden) showQ(); }, 1000);
showQ();
addEventListener('resize', game.resize);
const loop = now => { game.frame(now); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

let started = false, dragging = false, lockWorks = false;
const locked = () => document.pointerLockElement === canvas;
const menu = () => { game.api.keys.clear(); $('#start').hidden = false; started = false; };
// The menu of the debug (Ё or F2): a bench tool beside the system menu (EX-1); the world goes on behind it. The mouse is
// free while it is open; the keys of the bench clock still work, the body stands.
let dbgOpen = false;
const TIME_KEYS = ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'BracketLeft', 'BracketRight', 'KeyT'];
{
  const all = game.api.debug.list();
  for (const g of [...new Set(all.map(a => a.g))]) {
    const row = document.createElement('div'); row.className = 'row';
    const h = document.createElement('b'); h.textContent = g; row.append(h);
    for (const a of all.filter(x => x.g === g)) {
      const b = document.createElement('button'); b.textContent = a.t;
      b.onclick = () => { const why = game.api.debug.run(a.id); $('#dbgOut').textContent = why || 'Сделано: ' + a.t; };
      row.append(b);
    }
    $('#dbgList').append(row);
  }
}
const debug = on => {
  dbgOpen = on; $('#dbg').hidden = !on; game.api.keys.clear(); $('#dbgOut').textContent = '';
  if (on) { if (locked()) document.exitPointerLock(); }
  else if (started) lock();
};
$('#dbgClose').onclick = () => debug(false);
document.addEventListener('keydown', e => {
  if (e.code === 'Backquote' || e.code === 'F2') { e.preventDefault(); debug(!dbgOpen); return; }
  if (dbgOpen) { if (e.code === 'Escape') debug(false); else if (TIME_KEYS.includes(e.code)) game.api.key(e.code, true); return; }
  if (!started) return;
  if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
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
// the wheel zooms the map of the strategic view toward the eyes; the page does not scroll while the map is live
addEventListener('wheel', e => { if (started && game.api.wheel(e.deltaY)) e.preventDefault(); }, {passive: false});
const lock = () => {
  try { const r = canvas.requestPointerLock?.(); if (r?.catch) r.catch(() => {}); } catch { /* the frame refuses: drag to look */ }
};
// The post is chosen once, at the first entry (bench only); after that the one button left only continues.
let entered = false;
const enter = post => {
  if (!entered && post === 'story') game.api.startStory();
  else if (!entered && post !== 'shop') game.api.setPost(post, {boss: new URLSearchParams(location.search).get('boss') || 'push'});
  entered = true;
  for (const id of ['#go', '#go2', '#go3', '#go4']) $(id).hidden = true;
  $('#go').hidden = false; $('#go').textContent = 'Продолжить'; $('#posts').hidden = true; $('#storyNote').hidden = true;
  started = true; $('#start').hidden = true; lock();
};
$('#go').onclick = () => enter('shop');
$('#go2').onclick = () => enter('mayor');
$('#go3').onclick = () => enter('worker');
$('#go4').onclick = () => enter('story');
{ // a post given in the address (?post=, ?story=1) leaves only its own button
  const post = game.api.story ? 'story' : game.api.district.d.post;
  if (post !== 'shop') for (const [id, p] of [['#go', 'shop'], ['#go2', 'mayor'], ['#go3', 'worker'], ['#go4', 'story']]) $(id).hidden = p !== post;
}
canvas.addEventListener('click', () => { if (started && lockWorks && !locked()) lock(); });
document.addEventListener('pointerlockchange', () => {
  if (locked()) { lockWorks = true; return; }
  if (started && !dbgOpen) menu();
});
