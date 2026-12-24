// Help that stays out of the way (Alex, 2026-12-22):
//
// 1. Context keys on a cockpit device. A small panel under the left MFD (a
//    thing in the cockpit, never over the view; BODY-3) shows two or three
//    keys for what the pilot is doing now: parked, near a pad, in open flight,
//    quantum armed, spooling, mining. Each hint fades out for good once its
//    key has been used a few times while it was shown (counts kept in
//    localStorage); the Esc menu brings them back.
// 2. First-steps help only when stuck. On foot, after 45 s with no movement
//    and no key or button, the wristband peeks in at the lower left edge of
//    the view with a blinking light, and the visor shows one line «Tab —
//    браслет: что делать дальше». Opening the wristband stops it and opens
//    its «Задача» page (the next step is highlighted there). Never in the
//    first 45 s, at most once every 3 minutes.
import * as THREE from 'three';
import {EYE, facing} from './ship.mjs';
import {MODE} from './game/frames.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const KEY_PX = 62, TEXT_PX = 64, MIN_PX = 52;
const STORE = 'cascade-mvp-hints';
/** A hint is learned after this many uses while it was shown. */
export const LEARNED = 4;
/** Idle seconds on foot before the wristband peeks, and the shortest gap between two nudges. */
export const IDLE_S = 45;
export const NUDGE_GAP_S = 180;
/** How long a nudge waits for Tab before it gives up, s. */
const NUDGE_S = 90;

// The panel: on the dash's left wing, beside the left MFD and under the
// canopy's left post (az −46.5°, just above the MFD's top edge): 0.18 × 0.09 m
// at 0.8 m, in the default seat view at the default field of view (75°).
const PANEL = {az: -46.5, el: -6.8, d: 0.8, size: [0.18, 0.09], canvas: [720, 360]};
const ROWS = 3;

export function createHints({game, work, view, devices, persist = true}) {
  const g = game.g;
  let counts = {};
  if (persist) { try { counts = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}; } catch { counts = {}; } }
  const save = () => { if (persist) { try { localStorage.setItem(STORE, JSON.stringify(counts)); } catch { /* private mode */ } } };

  // ---- the cockpit panel
  const [CW, CH] = PANEL.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH;
  const ctx = canvas.getContext('2d', {willReadFrequently: true}); // drawn by the processor (work/terminals.mjs)
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const f = facing(PANEL.az, PANEL.el, PANEL.d);
  const panel = new THREE.Group();
  panel.name = 'hint-panel';
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(PANEL.size[0] + 0.024, PANEL.size[1] + 0.02, 0.02), new THREE.MeshStandardMaterial({color: 0x2f343a, roughness: 0.55, metalness: 0.15}));
  bezel.position.z = -0.011;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(...PANEL.size), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
  glass.userData.cls = 'console';
  // A stem down to the dash, so the panel stands on it.
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.02), bezel.material);
  stem.position.set(0, -PANEL.size[1] / 2 - 0.045, -0.03);
  panel.add(bezel, glass, stem);
  panel.position.set(...f.pos);
  panel.quaternion.copy(f.quaternion);
  view.ship.group.add(panel);

  // ---- which keys fit the moment (seated)
  function situation() {
    const S = game.ship;
    if (!g.seated) return {id: 'foot', hints: []};
    if (S.mode === MODE.travel) return {id: 'travel', hints: []};
    if (S.mode === MODE.spool || S.mode === MODE.calib) return {id: 'spool', hints: [{code: 'Aim', key: 'Мышь', text: 'нос на метку'}, {code: 'KeyB', key: 'B', text: 'отмена'}]};
    if (work?.mining?.M?.on) {
      const M = work.mining.M;
      const first = M.pinged?.length ? {code: 'Mouse0', key: 'ЛКМ', text: 'лазер'} : {code: 'KeyR', key: 'R', text: 'импульс'};
      return {id: 'mining', hints: [first, {code: 'Wheel', key: 'Колесо', text: 'мощность'}, {code: 'KeyG', key: 'G', text: 'сбор'}]};
    }
    if (g.qtMode) return {id: 'quantum', hints: [{code: 'Wheel', key: 'Колесо', text: 'цель'}, {code: 'KeyB', key: 'B', text: 'держать: прыжок'}]};
    // Down in the port's storey of boxes there is no taking off: T is the word to its lifts (hangars.mjs).
    const down = game.hangars?.where();
    if (down) return {id: `port-${down.key}`, hints: [{code: 'KeyT', key: 'T', text: down.key}, {code: 'KeyY', key: 'Y', text: 'встать'}]};
    if (S.mode === MODE.landed) {
      const pending = work?.pendingCrates?.().length > 0;
      return {id: 'landed', hints: [...(pending ? [{code: 'KeyF', key: 'F', text: 'принять трюм'}] : []), {code: 'Space', key: 'Space', text: 'взлёт'}, {code: 'KeyY', key: 'Y', text: 'встать'}, {code: 'KeyB', key: 'B', text: 'квант'}].slice(0, ROWS)};
    }
    const near = game.heightOverLanding() < 250 && S.speed < 120;
    if (near) return {id: 'approach', hints: [{code: 'KeyN', key: 'N', text: 'шасси'}, {code: 'KeyX', key: 'X', text: 'тормоз'}, {code: 'KeyV', key: 'V', text: 'вниз'}, {code: 'KeyG', key: 'G', text: 'помощь посадки'}, {code: 'Wheel', key: 'Колесо', text: 'предел скорости'}]};
    return {id: 'flight', hints: [{code: 'KeyB', key: 'B', text: 'квант'}, {code: 'KeyX', key: 'X', text: 'тормоз'}, {code: 'KeyC', key: 'C', text: g.coupled ? 'свободный полёт' : 'связанный полёт'}, {code: 'Wheel', key: 'Колесо', text: 'предел скорости'}, {code: 'Digit1', key: '1 2 3', text: 'питание'}]};
  }

  const learned = (code) => (counts[code] ?? 0) >= LEARNED;
  /** Shown rows: {code, key, text, a (alpha)}; a learned hint fades out over a second. */
  let rows = [];
  let sitId = '';
  let lastWheel = -1e9;

  function used(code) {
    if (code === 'KeyM') idle.on = false; // he asks for the map: the band does not turn to its first page
    if (!g.seated) return;
    const row = rows.find((r) => r.code === code && r.a > 0.2);
    if (!row) return;
    if (code === 'Wheel') { if (g.t - lastWheel < 0.6) { lastWheel = g.t; return; } lastWheel = g.t; }
    counts[code] = (counts[code] ?? 0) + 1;
    save();
  }

  let drawn = '';
  function drawPanel() {
    const key = rows.map((r) => `${r.key}|${r.text}|${r.a.toFixed(2)}`).join(';');
    if (key === drawn) return;
    drawn = key;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05090b'; ctx.fillRect(0, 0, CW, CH);
    const rh = CH / ROWS;
    rows.forEach((r, i) => {
      if (r.a <= 0.01) return;
      ctx.globalAlpha = r.a;
      const y = i * rh + rh / 2;
      ctx.font = `800 ${KEY_PX}px ${FONT}`;
      const kw = Math.max(80, ctx.measureText(r.key).width + 34);
      const kh = rh - 22;
      ctx.fillStyle = '#16323c';
      ctx.beginPath(); ctx.roundRect(12, y - kh / 2, kw, kh, 12); ctx.fill();
      ctx.strokeStyle = '#4fd6ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(14, y - kh / 2 + 2, kw - 4, kh - 4, 10); ctx.stroke();
      ctx.fillStyle = '#eef3f6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(r.key, 12 + kw / 2, y + 3);
      // The action: shrink the letters to fit, then cut.
      const max = CW - kw - 40 - 100; // from the seat the frame of the left screen stands before the right edge
      let px = TEXT_PX;
      ctx.font = `600 ${px}px ${FONT}`;
      while (px > MIN_PX && ctx.measureText(r.text).width > max) { px -= 2; ctx.font = `600 ${px}px ${FONT}`; }
      let s = r.text;
      while (s.length > 1 && ctx.measureText(s).width > max) s = s.slice(0, -2) + '…';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#eef3f6';
      ctx.fillText(s, kw + 30, y + 3);
    });
    ctx.globalAlpha = 1;
    tex.needsUpdate = true;
  }

  // ---- idle on foot: the wristband peeks and blinks
  const idle = {last: 0, lastNudge: -1e9, on: false, since: 0, opened: false, pos: null};
  function activity() { idle.last = g.t; }

  function step(dt) {
    // Panel rows: the situation's hints that are not learned; a learned one fades out.
    const sit = situation();
    const sid = `${sit.id}:${sit.hints.map((h) => h.code).join(',')}`;
    if (sid !== sitId) {
      sitId = sid;
      rows = sit.hints.filter((h) => !learned(h.code)).slice(0, ROWS).map((h) => ({...h, a: 0}));
    } else {
      // Same situation: keep the rows (their texts may change), fade learned ones.
      for (const h of sit.hints) { const r = rows.find((x) => x.code === h.code); if (r) { r.key = h.key; r.text = h.text; } }
    }
    for (const r of rows) r.a = Math.max(0, Math.min(1, r.a + (learned(r.code) ? -dt : dt * 4)));
    rows = rows.filter((r) => !(learned(r.code) && r.a <= 0));
    if (g.seated || g.anim) drawPanel();

    // Idle tracking (on foot, game running, wristband down).
    const p = g.body.pos;
    if (idle.pos && Math.hypot(p[0] - idle.pos[0], p[1] - idle.pos[1], p[2] - idle.pos[2]) > 0.05) activity();
    idle.pos = p.slice();
    if (g.seated || g.anim || g.pose || g.handsFull || g.urgent || g.awaitClick || g.menuOpen) activity();
    if (devices.wrist.open) {
      activity();
      if (idle.on) { idle.on = false; idle.opened = true; devices.wrist.setPage(0); game.updateDevices(0, true); }
    }
    if (!idle.on && g.t - idle.last >= IDLE_S && g.t - idle.lastNudge >= NUDGE_GAP_S) {
      idle.on = true; idle.since = g.t; idle.lastNudge = g.t;
      g.checks.log.push({t: +g.t.toFixed(2), ev: 'wrist-nudge'});
    }
    if (idle.on && (g.seated || g.t - idle.since > NUDGE_S)) idle.on = false;
    devices.wrist.peek(idle.on);
    g.nudge = idle.on ? 'Tab — браслет: что делать дальше' : null;
  }

  return {
    panel, canvas, step, used, activity,
    get rows() { return rows.map((r) => ({key: r.key, text: r.text, a: +r.a.toFixed(2)})); },
    get counts() { return {...counts}; },
    get nudging() { return idle.on; },
    idle,
    /** Bring every hint back (the Esc menu). */
    reset() { counts = {}; save(); sitId = ''; drawn = ''; },
    /** The panel's centre in the ship frame (for pictures and checks). */
    center: f.pos, eye: EYE,
  };
}
