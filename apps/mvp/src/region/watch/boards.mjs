// The rule of a place, read on its wall (ADR 0094): a board with two signs that
// need no words (a pistol in the hand: crossed out; a weapon on the back, or in
// a bag: yes) and under them the rule, the seconds and the fine. Drawn here
// from shapes; the numbers are the core's own (mvp-watch.json, mvp-law.json).
import * as THREE from 'three';
import {COL, FONT} from '../../ui/panel.mjs';
import {Kit, bbox, solidMaterial, P} from '../things.mjs';
import {wallBasis} from './eyes.mjs';

const INK = '#16191c', PAPER = '#f3efe6', NO = '#d8372a', YES = '#2e8f57';

/** A pistol that points left: its middle at 0, about 100 units long. */
function pistol(c) {
  c.beginPath();
  for (const [x, y] of [[-52, -24], [44, -24], [50, -18], [50, -2], [40, 4], [46, 46], [18, 46], [10, 12], [-6, 12], [-10, 4], [-52, 2]]) c.lineTo(x, y);
  c.closePath(); c.fill();
  c.lineWidth = 5; c.beginPath(); c.arc(0, 10, 13, 0.1, Math.PI * 0.95); c.stroke();
}
/** A fist round its grip, the forearm behind it. */
function fist(c, ink) {
  c.save(); c.fillStyle = PAPER; c.strokeStyle = ink; c.lineWidth = 6; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(12, 14); c.lineTo(54, 6); c.lineTo(66, 16); c.lineTo(112, 34); c.lineTo(100, 74); c.lineTo(56, 54); c.lineTo(20, 52); c.closePath(); c.fill(); c.stroke();
  for (const y of [24, 34, 44]) { c.beginPath(); c.moveTo(16, y); c.lineTo(38, y - 3); c.stroke(); }
  c.restore();
}
/** A long weapon, muzzle up, its middle at 0, 200 units long. */
function rifle(c) {
  c.beginPath();
  for (const [x, y] of [[-4, -100], [4, -100], [4, -44], [10, -44], [10, 6], [24, 26], [16, 32], [9, 22], [9, 44], [18, 96], [-8, 100], [-10, 10], [-10, -44], [-4, -44]]) c.lineTo(x, y);
  c.closePath(); c.fill();
}
/** Somebody's back with a weapon across it. */
function carrier(c, ink) {
  c.fillStyle = ink;
  c.beginPath(); c.arc(0, -82, 24, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(-48, -44); c.quadraticCurveTo(0, -64, 48, -44); c.lineTo(58, 40); c.lineTo(38, 44); c.lineTo(34, 0); c.lineTo(32, 100); c.lineTo(4, 100); c.lineTo(0, 48); c.lineTo(-4, 100); c.lineTo(-32, 100); c.lineTo(-34, 0); c.lineTo(-38, 44); c.lineTo(-58, 40); c.closePath(); c.fill();
  c.save(); c.translate(2, -10); c.rotate(0.62); c.scale(0.72, 0.72);
  c.lineWidth = 16; c.strokeStyle = PAPER; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -100); c.lineTo(0, 100); c.stroke();
  c.fillStyle = PAPER; c.save(); c.scale(1.5, 1.08); rifle(c); c.restore(); c.fillStyle = ink; rifle(c); c.restore();
}
/** A bag with a weapon in it. */
function bag(c, ink) {
  c.strokeStyle = ink; c.lineWidth = 11; c.lineJoin = 'round';
  c.beginPath(); c.arc(0, -36, 28, Math.PI, 0); c.stroke();
  c.fillStyle = ink; c.beginPath(); c.roundRect(-78, -38, 156, 112, 16); c.fill();
  c.fillStyle = PAPER; c.strokeStyle = PAPER; c.save(); c.translate(4, 14); c.scale(0.98, 0.98); pistol(c); c.restore();
}
/** The cupboard with a weapon on its hooks. */
function cupboard(c, ink) {
  c.fillStyle = ink; c.beginPath(); c.roundRect(-62, -96, 124, 192, 10); c.fill();
  c.fillStyle = PAPER; c.fillRect(-46, -80, 92, 160);
  c.fillStyle = ink; c.save(); c.translate(-14, 0); c.scale(0.7, 0.7); rifle(c); c.restore();
  c.save(); c.translate(24, 0); c.scale(0.7, 0.7); rifle(c); c.restore();
}
/** A round sign of `r`: red with a slash, or green. */
function round(c, x, y, r, no, draw) {
  c.save(); c.translate(x, y);
  c.fillStyle = PAPER; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, r * 0.88, 0, Math.PI * 2); c.clip(); c.scale(r / 128, r / 128); c.fillStyle = INK; c.strokeStyle = INK; draw(c); c.restore();
  c.lineWidth = r * 0.15; c.strokeStyle = no ? NO : YES; c.beginPath(); c.arc(0, 0, r * 0.925, 0, Math.PI * 2); c.stroke();
  if (no) { c.beginPath(); c.moveTo(-r * 0.65, -r * 0.65); c.lineTo(r * 0.65, r * 0.65); c.stroke(); }
  c.restore();
}
const inHand = (c) => { c.save(); c.translate(-18, -6); c.scale(1.08, 1.08); pistol(c); fist(c, INK); c.restore(); };
const onBack = (c) => { c.save(); c.translate(0, 8); c.scale(0.92, 0.92); carrier(c, INK); c.restore(); };
const inBag = (c) => { c.save(); c.translate(0, 6); c.scale(1.02, 1.02); bag(c, INK); c.restore(); };
const inBox = (c) => { c.save(); c.scale(0.98, 0.98); cupboard(c, INK); c.restore(); };

export function createBoards(R, D) {
  const {g, view} = R, law = R.data.law?.crimes ?? {}, mat = solidMaterial({key: 'watch'}), list = [];
  const fine = (id) => (Array.isArray(law) ? law.find((x) => x.id === id) : law[id])?.fine ?? 0;
  const fit = (c, s, w, px, weight = 800) => { do c.font = `${weight} ${px}px ${FONT}`; while (c.measureText(s).width > w && --px > 18); return px; };
  function canvas(w, h, px) {
    const cv = document.createElement('canvas'); cv.width = Math.round(w * px); cv.height = Math.round(h * px);
    const c = cv.getContext('2d', {willReadFrequently: true});
    c.textBaseline = 'middle'; c.textAlign = 'center';
    return {c, W: cv.width, H: cv.height, cv};
  }
  const N = D.numbers;
  /** Two signs over three lines, as tall as a door's upper half. */
  function tall(s) {
    const {c, W, H, cv} = canvas(s.w, s.h, Math.max(620, 590 / s.w)), m = W * 0.045;
    c.fillStyle = '#0f1518'; c.fillRect(0, 0, W, H);
    c.fillStyle = PAPER; c.beginPath(); c.roundRect(m, m, W - m * 2, H * 0.52 - m, 14); c.fill();
    const r = Math.min((W - m * 2) * 0.235, H * 0.215), y = m + (H * 0.52 - m) * 0.5;
    round(c, W * 0.27, y, r, true, inHand);
    round(c, W * 0.73, y, r, false, s.kind === 'packed' ? inBag : onBack);
    c.fillStyle = '#fff8ea';
    const a = s.kind === 'packed' ? 'ОРУЖИЕ — В СУМКЕ' : 'ОРУЖИЕ — НА РЕМНЕ';
    fit(c, a, W - m * 2, Math.round(H * 0.105), 900); c.fillText(a, W / 2, H * 0.625);
    c.fillStyle = COL.amber; const b = 'не в руке и не на людей'; fit(c, b, W - m * 2.4, Math.round(H * 0.072), 700); c.fillText(b, W / 2, H * 0.735);
    c.fillStyle = '#c9d3d8';
    const rows = [`Достали — уберите за ${N.putaway_s} секунд. Дальше ${fine('brandish')} кр`, s.frame ? 'Рамка видит сумку: покажите, что спросят' : 'Камеры смотрят. Запись снимут за штраф'];
    rows.forEach((t, i) => { fit(c, t, W - m * 2.4, Math.round(H * 0.05), 600); c.fillText(t, W / 2, H * (0.845 + i * 0.075)); });
    return cv;
  }
  /** One line over a passage: not on view here, but in a bag. */
  function wide(s) {
    const {c, W, H, cv} = canvas(s.w, s.h, s.w > 2 ? 420 : 560), r = H * 0.43;
    c.fillStyle = '#0f1518'; c.fillRect(0, 0, W, H);
    c.fillStyle = NO; c.fillRect(0, H * 0.955, W, H * 0.045);
    const x0 = r * 4.5, w = W - x0 - r * 0.4;
    round(c, r * 1.18, H * 0.48, r, true, onBack); round(c, r * 3.3, H * 0.48, r, false, inBag);
    c.textAlign = 'left';
    const a = 'ДАЛЬШЕ — БЕЗ ОРУЖИЯ НА ВИДУ', b = 'в сумку, в чехол или в шкаф в вестибюле';
    c.fillStyle = '#fff8ea'; fit(c, a, w, Math.round(H * 0.36), 900); c.fillText(a, x0, H * 0.34);
    c.fillStyle = COL.amber; fit(c, b, w, Math.round(H * 0.25), 700); c.fillText(b, x0, H * 0.70);
    return cv;
  }
  /** On the leaf of a cupboard (gates.mjs): what it is for. */
  function plate(l) {
    const leaf = l.w / 2 - 0.035, w = leaf - 0.19, h = Math.min(w * 1.2, l.h * 0.44), {c, W, H, cv} = canvas(w, h, 760);
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    c.strokeStyle = INK; c.lineWidth = W * 0.012; c.strokeRect(W * 0.03, W * 0.03, W * 0.94, H - W * 0.06);
    round(c, W / 2, H * 0.36, Math.min(W * 0.36, H * 0.28), false, inBox);
    c.fillStyle = INK; fit(c, 'ОРУЖИЕ', W * 0.84, Math.round(H * 0.17), 900); c.fillText('ОРУЖИЕ', W / 2, H * 0.755);
    fit(c, 'сдать · забрать', W * 0.84, Math.round(H * 0.11), 700); c.fillText('сдать · забрать', W / 2, H * 0.885);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, color: new THREE.Color(0.7, 0.7, 0.7), toneMapped: false}));
    m.position.set(-leaf / 2 + 0.035, l.h * 0.31 - h / 2 - 0.02, 0.0195); m.userData.noCast = true;
    l.hinge.add(m);
  }
  for (const s0 of D.signs) {
    const b = view.built[s0.place]?.group;
    if (!b || !g.frames[s0.place]) continue;
    const s = {...s0, h: s0.h || +(s0.w * 1.16).toFixed(3)}, m = wallBasis(s.at, s.yaw), k = new Kit();
    // A board on a wall, or a double one that hangs over a passage: words on both sides.
    k.add(bbox(s.w + 0.05, s.h + 0.05, 0.035, 0.008), P.graph, {p: [0, 0, 0.018]});
    k.add(bbox(s.w + 0.02, 0.018, 0.06, 0.004), P.orange, {p: [0, s.h / 2 + 0.03, 0.03]});
    const body = new THREE.Mesh(k.merge().applyMatrix4(m), mat); body.name = `watch:${s.id}`; body.receiveShadow = true;
    const t = new THREE.CanvasTexture(s.wide ? wide(s) : tall(s)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.0365)).applyMatrix4(m), new THREE.MeshBasicMaterial({map: t, color: new THREE.Color(0.86, 0.86, 0.86), toneMapped: false}));
    face.userData.noCast = true;
    b.add(body, face); list.push({...s, body, face, sys: g.frames[s.place].toSys(s.at)});
  }
  return {list, plate};
}
