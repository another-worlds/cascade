// Notes on the walls and tables: the hand takes the sheet and brings it before
// the eyes, a step or E puts it back. What is cut into a wall is read where it
// is. One sheet with a sharp picture serves the note that is nearest; the
// others are small pictures of the atlas.
import * as THREE from 'three';
import {CELL, material} from './models.mjs';
import {Kit} from '../things.mjs';
import {keysMove, K} from '../hands/moves.mjs';
import {POSES, handQ, V} from '../hands/rig.mjs';
import {withDark} from './dark.mjs';
import {dist, qmul} from '../../game/math.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif', HAND = '"Segoe Print", "Comic Sans MS", "Marker Felt", "DejaVu Sans", cursive';
const W = 1024, H = 1434;
/** The sheet's size, m; a tablet and a scratched wall lie across. */
const SIZE = {hand: [0.165, 0.231], order: [0.165, 0.231], child: [0.165, 0.231], tablet: [0.231, 0.165], scratch: [0.42, 0.30]};
const wide = (s) => s === 'tablet' || s === 'scratch';
const easeIO = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/** Draw the note's own words; what does not fit is written smaller. */
function draw(c, n) {
  const across = wide(n.style), w = across ? H : W, h = across ? W : H;
  c.width = w; c.height = h;
  const g = c.getContext('2d', {willReadFrequently: true}), M = n.style === 'scratch' ? 60 : 92;
  const ink = {hand: '#22304f', order: '#1d2226', child: '#2d5fb8', tablet: '#d8f3ff', scratch: 'rgba(236,240,240,0.86)'}[n.style] ?? '#1d2226';
  const face = n.style === 'order' || n.style === 'tablet' ? FONT : HAND, fat = n.style === 'order' || n.style === 'tablet' ? 600 : 500;
  g.clearRect(0, 0, w, h);
  if (n.style === 'hand') { g.fillStyle = '#f3ecd4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,110,170,0.20)'; g.lineWidth = 2; for (let y = 210; y < h - 40; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = 'rgba(120,80,30,0.05)'; g.beginPath(); g.arc(w * 0.82, h * 0.86, 120, 0, 7); g.fill(); }
  if (n.style === 'order') { g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d2226'; g.fillRect(0, 0, w, 26); }
  if (n.style === 'child') {
    g.fillStyle = '#fbf7ea'; g.fillRect(0, 0, w, h);
    const x = w * 0.80, y = h * 0.80; g.fillStyle = '#58a84e'; g.fillRect(x - 9, y, 18, 130); g.fillStyle = '#e0503a'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * 44, y - 30 + Math.sin(a) * 44, 28, 0, 7); g.fill(); } g.fillStyle = '#f2c230'; g.beginPath(); g.arc(x, y - 30, 26, 0, 7); g.fill(); g.fillStyle = '#a5663a'; g.fillRect(x - 62, y + 120, 124, 74);
  }
  if (n.style === 'tablet') { g.fillStyle = '#0b1418'; g.fillRect(0, 0, w, h); g.fillStyle = '#12262e'; g.fillRect(0, 0, w, 120); g.fillStyle = '#2f7f9c'; g.fillRect(0, 118, w, 4); }
  g.textBaseline = 'alphabetic'; g.fillStyle = ink;
  const wrap = (s, px) => { g.font = `${fat} ${px}px ${face}`; const out = []; let a = ''; for (const q of s.split(' ')) { const t = a ? `${a} ${q}` : q; if (g.measureText(t).width > w - M * 2 && a) { out.push(a); a = q; } else a = t; } out.push(a); return out; };
  let px = n.style === 'scratch' ? 74 : 62, rows = [];
  const top = n.style === 'tablet' ? 82 : n.style === 'scratch' ? 0 : 128;
  for (; px >= 44; px -= 3) { rows = n.lines.map((s) => wrap(s, px)); const need = top + rows.reduce((s, r) => s + r.length * px * 1.32 + px * 0.42, 0) + px * 2.6; if (need < h - 40) break; }
  if (n.style !== 'scratch') {
    let tp = n.style === 'tablet' ? 60 : 78; do { g.font = `${n.style === 'hand' || n.style === 'child' ? 700 : 800} ${tp}px ${face}`; tp -= 3; } while (g.measureText(n.title).width > w - M * 2 && tp > 40);
    g.fillStyle = n.style === 'tablet' ? '#7fe0ff' : n.style === 'child' ? '#c23f2c' : ink; g.fillText(n.title, M, n.style === 'tablet' ? 80 : 128);
  }
  g.fillStyle = ink;
  let y = top + (n.style === 'scratch' ? 110 : n.style === 'tablet' ? 100 : 96);
  g.font = `${fat} ${px}px ${face}`;
  for (const r of rows) { for (const s of r) { g.fillText(s, M, y); if (n.style === 'scratch') { g.save(); g.globalAlpha = 0.35; g.fillStyle = '#000'; g.fillText(s, M + 3, y + 4); g.restore(); } y += px * 1.32; } y += px * 0.42; }
  // The hand holds the lower right corner: a name stands on the left.
  if (n.sign) { g.font = `${n.style === 'order' || n.style === 'tablet' ? 700 : 600} ${Math.round(px * 0.92)}px ${face}`; const low = {child: 0, order: h - 330}[n.style] ?? h - 150, right = n.style === 'scratch' || (n.style === 'order' && y + px * 0.5 > low); g.textAlign = right ? 'right' : 'left'; g.fillText(n.sign, right ? w - M : M, Math.min(h - 58, Math.max(y + px * 0.5, right ? h - 150 : low))); g.textAlign = 'left'; }
  if (n.style === 'order') { g.save(); g.translate(230, h - 170); g.rotate(-0.16); g.globalAlpha = 0.5; g.strokeStyle = g.fillStyle = '#2f5fa8'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 106, 0, 7); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.stroke(); g.font = `800 38px ${FONT}`; g.textAlign = 'center'; g.fillText('ВЕРНО', 0, 14); g.restore(); }
}

export function createNotes(R, all) {
  const {g} = R, data = R.data.daily?.notes ?? {}, list = all.filter((x) => x.use === 'note' && data[x.spot.note]);
  // ---- the small pictures
  const geos = {};
  for (const s of ['hand', 'order', 'child', 'tablet']) {
    const k = new Kit(), [w, h] = SIZE[s];
    if (s === 'tablet') { k.add(new THREE.BoxGeometry(w + 0.016, h + 0.016, 0.010), {c: 0x2b3036, r: 0.5, m: 0.2}, {p: [0, 0, -0.006]}); k.label(CELL.tablet, w, h, {p: [0, 0, 0]}, {c: 0xffffff, r: 0.3, g: 0.9}); } else { k.label(CELL[s], w, h, {p: [0, 0, 0]}, {c: 0xffffff, r: 0.85}); k.add(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 12), {c: 0xc8402f, r: 0.4}, {p: [0, h / 2 - 0.013, 0.003], r: [Math.PI / 2, 0, 0]}); }
    geos[s] = k.merge();
  }
  for (const x of list) {
    const n = data[x.spot.note]; x.note = n; x.size = SIZE[n.style] ?? SIZE.hand;
    const flat = x.top, base = new THREE.Quaternion(x.q[1], x.q[2], x.q[3], x.q[0]);
    if (flat) base.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.12)));
    x.lq = base; x.lp = flat ? [x.spot.pos[0], x.foot[1] + 0.004, x.spot.pos[2]] : [0, 1, 2].map((i) => x.spot.pos[i] - x.outL[i] * (n.style === 'tablet' ? 0.006 : 0.014));
    if (n.style !== 'scratch') { x.sheet = new THREE.Mesh(geos[n.style], material()); x.sheet.position.set(...x.lp); x.sheet.quaternion.copy(base); x.sheet.name = `daily:note:${x.spot.note}`; x.sheet.userData.noCast = true; x.group.add(x.sheet); }
    // In the frame of the world: the turn of the sheet, its middle.
    const fq = qmul(x.f.q, [base.w, base.x, base.y, base.z]);
    x.wq = new THREE.Quaternion(fq[1], fq[2], fq[3], fq[0]); x.wp = x.f.toSys(x.lp);
  }

  // ---- the sharp sheet
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const tex = {}, live = {};
  for (const s of ['paper', 'across', 'wall']) {
    const cv = document.createElement('canvas'); cv.width = s === 'paper' ? W : H; cv.height = s === 'paper' ? H : W; cv.getContext('2d', {willReadFrequently: true});
    const t = tex[s] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = s === 'wall' ? new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: true}) : new THREE.MeshStandardMaterial({map: t, roughness: s === 'across' ? 0.3 : 0.88, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: s === 'across' ? 0.85 : 0.26, side: THREE.DoubleSide});
    if (s !== 'wall') { m.onBeforeCompile = (sh) => { withDark(sh); }; m.customProgramCacheKey = () => 'daily-sheet'; }
    const geo = new THREE.PlaneGeometry(1, 1, 8, 8);
    if (s === 'paper') { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.022 * (x * x * 2 - 0.4) + (y < -0.3 ? 0.05 * (y + 0.3) ** 2 : 0)); } geo.computeVertexNormals(); }
    const q = live[s] = new THREE.Mesh(geo, m);
    q.name = `daily:sheet:${s}`; q.visible = false; q.frustumCulled = false; q.renderOrder = s === 'wall' ? 2 : 0; q.userData.noCast = true;
    R.view.scene.add(q);
  }
  const kindOf = (n) => (n.style === 'scratch' ? 'wall' : n.style === 'tablet' ? 'across' : 'paper');
  let near = null; const drawn = {};
  /** Its words on the sharp sheet (once, when it comes near). */
  function show(x) {
    const s = kindOf(x.note);
    if (drawn[s] === x) return s;
    drawn[s] = x; draw(tex[s].image, x.note); tex[s].needsUpdate = true;
    return s;
  }

  const read = {x: null, k: 0, want: 0, seen: 0};
  const P = V(), Q = new THREE.Quaternion(), P1 = V(), Q1 = new THREE.Quaternion(), camI = new THREE.Quaternion();
  const TIPS = V(-0.034, -0.073, -0.110);
  /** The hand takes it off the wall and holds it before the eyes. */
  function take(x, ctx) {
    const side = ctx.held ? -1 : 1, [w, h] = x.size, corner = () => { const p = V(...POS(x)), q = TURN; return p.add(V(side * (w / 2 - 0.022), -h / 2 + 0.026, 0.002).applyQuaternion(q)); };
    const qHold = handQ([-0.42 * side, 0.52, -0.74], [0.78 * side, -0.10, 0.62]), tips = side > 0 ? TIPS : V(-TIPS.x, TIPS.y, TIPS.z);
    const wrist = (p, q) => V().copy(tips).applyQuaternion(q).negate().add(p);
    const qWall = handQ([-0.20 * side, 0.12, -0.97], [0.55 * side, 0.80, 0.2]), wall = {q: qWall, w: () => { const c0 = ctx.rig.toCam(x.wp, V()); return wrist(c0.add(V(side * (w / 2 - 0.02), -h / 2 + 0.03, 0)), qWall); }, pose: POSES.pinch, k: 1};
    const hold = {q: qHold, w: () => wrist(corner(), qHold), pose: POSES.pinch, k: 1};
    read.x = x; read.want = 0; read.k = 0; read.seen = 0; read.t0 = g.t;
    show(x);
    ctx.leanFor(x.wp, 0.6);
    const m = keysMove({
      clip: 'read', s: 1.15, at: 0.62, [side > 0 ? 'R' : 'L']: [{t: 0, rest: true}, {t: 0.26, ...wall}, {t: 0.32, ...wall}, {t: 0.60, ...hold}, {t: 0.72, ...hold}, {t: 1, rest: true}],
      loop: () => read.want === 1 && read.x === x,
      step: (p) => { if (p > 0.28 && read.want === 0 && !read.gone) { read.want = 1; read.gone = true; R.sfx('daily_paper', {gain: 0.5}); const r = R.act('use_note', {place: x.place, spot: x.spot.id}, x.sys, 2.6); if (!r.ok) read.want = 0; } },
      end: () => { read.want = 0; },
    });
    read.gone = false;
    return ctx.play(m);
  }
  const POS = (x) => (wide(x.note.style) ? [0, -0.012, -0.305] : [0, -0.022, -0.300]), TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.10, 0, 0));
  function back() { if (read.x && read.want) { read.want = 0; R.sfx('daily_paper', {gain: 0.35}); } }

  return {
    list, take, back, read,
    get reading() { return !!read.x && read.want === 1; },
    step(dt) {
      if (!read.x) return;
      read.k = Math.max(0, Math.min(1, read.k + (read.want ? dt : -dt) / 0.34));
      if (read.want && read.x) { const e = R.game.eyeWorld(); if (dist(e, read.x.wp) > 3.0 || g.seated) back(); }
      if (!read.want && read.k === 0 && read.gone) { read.x = null; }
    },
    draw(eye, camQ) {
      // The nearest note within three metres gets the sharp sheet.
      let best = null, d0 = 3.2;
      for (const x of list) { const d = dist(x.wp, eye); if (d < (x.note.style === 'scratch' ? 6 : d0) && (!best || d < best.d)) best = {x, d}; }
      near = read.x ?? best?.x ?? null;
      for (const s of ['paper', 'across', 'wall']) live[s].visible = false;
      for (const x of list) if (x.sheet) x.sheet.visible = x !== near;
      if (!near) return;
      const s = show(near), m = live[s], [w, h] = near.size;
      m.visible = true; m.scale.set(w, h, s === 'paper' ? Math.max(0.03, near === read.x ? read.k : 0) : 1); // flat on the wall, bent in the hand
      P.set(near.wp[0] - eye[0], near.wp[1] - eye[1], near.wp[2] - eye[2]); Q.copy(near.wq);
      if (near === read.x && read.k > 0) {
        const k = easeIO(read.k); camI.copy(camQ);
        P1.set(...POS(near)).applyQuaternion(camI); Q1.copy(camI).multiply(TURN);
        P.lerp(P1, k); Q.slerp(Q1, k);
      } else { P1.set(0, 0, s === 'wall' ? 0.006 : 0.002).applyQuaternion(Q); P.add(P1); }
      m.position.copy(P); m.quaternion.copy(Q);
    },
  };
}
void K;
