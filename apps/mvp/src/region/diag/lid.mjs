// What lives in the lid of a diagnostic case besides the screen (ADR 0103): the
// sticker of «Север», on every case from the factory, and the clip at the side
// with the card «sign → cause» of who has earned it. The card is a thing
// (`faultcard`): it lies in the hand or under the clip, never in both.
import {addThing, dressThing, bbox, P as THING} from '../things.mjs';
import {addHold, handQ} from '../hands/rig.mjs';
import {THREE, PI, DEG, ease, line, once, Kit, C, solid} from '../nodes/common.mjs';
import {plate, FONT} from '../forge/kit.mjs';

/** The card, metres; under the clip it stands beside the screen, turned to the player a little. */
export const CARD = {w: 0.2, h: 0.262, x: 0.232, z: 0.166, turn: 14 * DEG};
const STICKER = {w: 0.3, h: 0.0215, z: 0.3148};
const PAPER = '#f3efe2', INK = '#1c2226', RED = '#b3362a', BLUE = '#1f5d7a';

const fit = (c, s, x, y, px, max, col, {weight = 700, align = 'left'} = {}) => {
  do c.font = `${weight} ${px}px ${FONT}`; while (c.measureText(s).width > max && --px > 12);
  c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
};

/** The card's face: every code, what the eyes see and the cause it speaks for. `D`: mvp-diag.json, `M`: the machines. */
function face(D, M) {
  const W = 800, H = 1048, p = plate(CARD.w, CARD.h, W, H), codes = Object.entries(D.codes);
  p.draw('card', (c) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H); c.fillStyle = '#e39a1f'; c.fillRect(0, 0, W, 74);
    fit(c, 'ПРИМЕТА → ПРИЧИНА', 26, 53, 44, 520, INK, {weight: 800}); fit(c, 'мехцех «Север»', W - 26, 51, 30, 220, INK, {align: 'right'});
    const y0 = 86, h = 124;
    codes.forEach(([id, q], i) => {
      const y = y0 + i * h, m = M[id];
      if (i % 2) { c.fillStyle = '#e6e0cd'; c.fillRect(0, y, W, h); }
      fit(c, q.code, 22, y + 48, 42, 130, RED, {weight: 800}); fit(c, m.name, 22, y + 84, 24, 160, INK); fit(c, q.ask.text.replace(':', ''), 22, y + 110, 20, 160, '#5d6468', {weight: 600});
      q.ask.answers.forEach((a, k) => {
        const best = Object.entries(q.causes).reduce((x, z) => ((z[1].eye[a.id] ?? 0) > (x[1].eye[a.id] ?? 0) ? z : x))[0], yy = y + 36 + k * 36;
        fit(c, a.name, 200, yy, 29, 170, BLUE); fit(c, '→', 384, yy, 28, 40, INK); fit(c, m.units.find((u) => u.id === best)?.name.toLowerCase() ?? '', 426, yy, 29, 356, INK);
      });
    });
    c.fillStyle = INK; c.fillRect(0, H - 84, W, 84); fit(c, 'Глаза, два щупа, потом руки.', 26, H - 48, 34, W - 52, '#ffffff', {weight: 800}); fit(c, 'Примета говорит первой, последнее слово за машиной.', 26, H - 16, 25, W - 52, '#d8dde0', {weight: 600});
  });
  return p.mesh;
}
let shared = null, tape = null;
/** One picture for the card in the hand and in every lid; it is drawn when the first one is seen. */
const cardMesh = (R) => { shared ??= face(R.data.diag, R.data.forge.machines); return new THREE.Mesh(shared.geometry, shared.material); };
function stickerMesh() {
  if (!tape) {
    tape = plate(STICKER.w, STICKER.h, 1200, 86);
    tape.draw('sticker', (c, w, h) => { c.fillStyle = '#e39a1f'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.fillRect(0, 0, 14, h); c.fillRect(w - 14, 0, 14, h); fit(c, '«СЕВЕР» УЧИТ ЧИНИТЬ · СПРОСИТЕ МЕХАНИКА', w / 2, 62, 54, w - 70, INK, {weight: 800, align: 'center'}); });
  }
  return new THREE.Mesh(tape.mesh.geometry, tape.mesh.material);
}
const back = () => { const K = new Kit(); K.box([-CARD.w / 2, -CARD.h / 2, -0.0016], [CARD.w / 2, CARD.h / 2, -0.0004], C.panel, 0.0004); return K.merge(); };
const clip = () => { const K = new Kit(); K.box([0.2265, -0.012, 0.10], [0.2365, 0.006, 0.235], C.steel, 0.002); K.box([0.2225, -0.014, 0.145], [0.2405, -0.009, 0.19], C.orange, 0.002); return K.merge(); };

addThing('faultcard', (k) => { k.add(bbox(CARD.w, 0.0016, CARD.h, 0.0006), THING.white, {p: [0, 0.0008, 0]}); return {size: [CARD.w, 0.002, CARD.h]}; });
/** Held up to be read: the palm looks at the eyes. */
addHold('faultcard', {type: 'palm', p: [0, 0, 0.05], drop: 0.036, yaw: 0.12, rest: {w: [0.15, -0.205, -0.36], q: handQ([-0.22, 0.76, -0.61], [0.1, -0.62, -0.78])}});

/** The things of a lid for the case `k` (kit.mjs): `pose(open)` once a frame, 0 … 1 of the way open. */
export function createLid(R, lid) {
  const add = (m) => { m.userData.noCast = true; lid.add(m); return m; };
  const label = add(stickerMesh()), hook = add(new THREE.Mesh(once('diagkit:clip', clip), solid())), leaf = new THREE.Group();
  label.position.set(0, -0.0034, STICKER.z); label.rotation.x = PI / 2;
  leaf.position.set(CARD.x, -0.008, CARD.z); lid.add(leaf);
  let card = null;
  return {
    /** `k`: how far the case is unfolded; `has`: a card is under the clip. */
    pose(k, has) {
      const on = k > 0.35;
      label.visible = hook.visible = on;
      if (has && !card) { card = cardMesh(R); card.userData.noCast = true; card.rotation.x = PI / 2; card.position.set(CARD.w / 2, 0, 0); const b = new THREE.Mesh(once('diagkit:cardback', back), solid()); b.userData.noCast = true; card.add(b); leaf.add(card); }
      if (card) card.visible = on && has;
      // Shut, it lies over the screen; it swings out as the lid comes up.
      const out = ease(line(k, 0.6, 1));
      leaf.rotation.z = -(PI - 0.02) * (1 - out) - CARD.turn * out;
    },
    free() { for (const m of [label, hook, leaf]) m.removeFromParent(); },
  };
}
/** The card that lies or is held shows its face too. */
export const dressCard = (R) => dressThing('faultcard', (group) => {
  if (group.userData.face) return;
  const m = group.userData.face = cardMesh(R); m.rotation.x = -PI / 2; m.position.y = 0.0018; m.userData.noCast = true; group.add(m);
});
