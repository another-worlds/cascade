// Things you can hold with the multitool's tractor beam (ТЗ 02, 04; SC 5.0
// freight): 1 SCU crates and boxed parts, drawn where the core says they are
// (on a place, in a cassette cell, on a truck, in the beam), the multitool in the right
// hand (key 1), the beam itself, the ghosts of free cells, and the cargo
// door's button at the stern. The page never moves a thing by itself: the
// beam's lag is only how it looks; the core takes `beam_grab` and
// `beam_release` with the eyes as the executor (BODY-2, 8 m).
import * as THREE from 'three';
import {CELLS, SCU} from '../ship.mjs';
import {model, glowing} from '../models.mjs';
import {add, sub, mad, norm, dist, qrot, qunrot, qmul, D2R} from '../game/math.mjs';

const BEAM_REACH = 8.0;
const BEAM_MIN = 1.6;
const SNAP_R = 0.8;
/** The cargo door's button, ship-local: on the stern beside the door, at eye height from the pad. */
export const CARGO_BUTTON = [1.92, -1.95, 8.88];
/** The same button inside the bay, for who has driven in. */
export const CARGO_BUTTON_IN = [-2.0, -1.25, 8.67];

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

function labelTexture(top, bottom, accent) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d', {willReadFrequently: true});
  x.fillStyle = '#d9dee2'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = accent; x.fillRect(0, 0, 256, 30); x.fillRect(0, 226, 256, 30);
  x.fillStyle = '#1d2024';
  x.font = `700 ${top.length > 5 ? 60 : 104}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(top, 128, 112);
  x.font = `600 38px ${FONT}`; x.fillStyle = '#3a4148';
  x.fillText(bottom, 128, 178);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The four label plates of a crate as one geometry: 0.62 m squares just before the model's plates. */
const labels = (() => {
  const pos = [], nor = [], uv = [], idx = [];
  const w = 0.31, z = 0.5885, y = 0.03;
  for (let q = 0; q < 4; q++) {
    const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q], k = q * 4;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(u * w * c + z * s, y + v * w, -u * w * s + z * c);
      nor.push(s, 0, c);
      uv.push((u + 1) / 2, (v + 1) / 2);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
})();

const looks = new Map(); // the same goods share a label and a colour
/** A 1 SCU crate (models/make_items.py): its straps in the cargo's colour, its name on four sides. */
export function crateMesh(label, sub, accent = '#e8752a') {
  const key = `${label}|${sub}|${accent}`;
  let l = looks.get(key);
  if (!l) looks.set(key, l = {accent: new THREE.MeshStandardMaterial({color: accent, roughness: 0.5, metalness: 0.05}), face: new THREE.MeshStandardMaterial({map: labelTexture(label, sub, accent), roughness: 0.55, metalness: 0.05})});
  const g = new THREE.Group();
  g.add(model('items', {accent: l.accent}).parts.crate);
  g.add(new THREE.Mesh(labels, l.face));
  return g;
}

function itemLabel(it) {
  if (it.kind === 'crate') return [it.name.replace('Ящик ', ''), '1 SCU', '#e8752a'];
  if (it.kind === 'power_block') return ['Блок', 'силовой', '#f2c230'];
  if (it.kind === 'drive_a') return ['Привод А', '1 SCU', '#4fd6ff'];
  if (it.kind === 'drive_b') return ['Привод Б', '1 SCU', '#4fd6ff'];
  if (it.kind === 'metal') return ['Металл', `${Math.round(it.mass_g / 1000)} кг`, '#9aa3ab'];
  if (it.kind === 'water') return ['Вода', `${Math.round(it.mass_g / 1000)} кг`, '#4fd6ff'];
  return [it.name, '', '#9aa3ab'];
}

export function createItems(W) {
  const {view, game} = W;
  const g = game.g;
  const root = new THREE.Group();
  root.name = 'work-items';
  view.scene.add(root);
  const meshes = new Map(); // id → {group, born, rise}

  // ---- the multitool in the right hand (camera frame)
  const tool = new THREE.Group();
  tool.name = 'multitool';
  const kit = model('items', {accent: new THREE.MeshStandardMaterial({color: 0xe8752a, roughness: 0.5}), lens: glowing(0.31, 0.84, 1, 1.5)});
  tool.add(kit.parts.tool, kit.parts.hand);
  tool.traverse((o) => { o.userData.noCast = true; });
  tool.visible = false;
  view.scene.add(tool);
  const TOOL_POSE = new THREE.Vector3(0.2, -0.185, -0.42);

  // ---- the beam: a thin glowing line from the tool's head to the thing
  const beamMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x4fd6ff).multiplyScalar(2.2), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false});
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 1, 8, 1, true), beamMat);
  beam.visible = false;
  view.scene.add(beam);

  // ---- ghosts of free cells (ship-local, on the ship group)
  // The scene is mixed in light (ADR 0070): a bright plate that is to look faint is far clearer than its look.
  const ghostMat = new THREE.MeshBasicMaterial({color: 0x5fe08a, transparent: true, opacity: 0.015, depthWrite: false});
  const ghostEdge = new THREE.LineBasicMaterial({color: 0x5fe08a, transparent: true, opacity: 0.25});
  const ghostLook = (m, hot) => { m.children[0].material.opacity = hot ? 0.035 : 0.015; m.children[1].material.opacity = hot ? 1 : 0.25; };
  const ghosts = CELLS.map((c) => {
    const gg = new THREE.Group();
    const s = SCU - 0.06;
    gg.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), ghostMat.clone()));
    gg.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)), ghostEdge.clone()));
    gg.position.set(c[0], c[1], c[2]);
    gg.visible = false;
    view.ship.group.add(gg);
    return gg;
  });

  // The same over the free cells of a truck.
  const carGhosts = Array.from({length: 6}, () => {
    const gg = new THREE.Group(), s = SCU - 0.06;
    gg.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), ghostMat.clone()));
    gg.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)), ghostEdge.clone()));
    gg.visible = false;
    view.scene.add(gg);
    return gg;
  });

  // ---- the cargo door's button on the stern
  {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 160;
    const x = c.getContext('2d', {willReadFrequently: true});
    x.fillStyle = '#1d2024'; x.fillRect(0, 0, 128, 160);
    x.fillStyle = '#f2c230'; x.fillRect(14, 14, 100, 92);
    x.fillStyle = '#1d2024'; x.fillRect(34, 34, 60, 52);
    x.fillStyle = '#f2c230'; x.fillRect(44, 44, 40, 32);
    x.fillStyle = '#eef3f6'; x.font = `700 34px ${FONT}`; x.textAlign = 'center'; x.fillText('ГРУЗ', 64, 146);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.5});
    const side = new THREE.MeshStandardMaterial({color: 0x1d2024, roughness: 0.5});
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.03), [side, side, side, side, face, side]);
    m.position.set(...CARGO_BUTTON);
    const inner = m.clone();
    inner.position.set(...CARGO_BUTTON_IN); inner.rotation.y = Math.PI;
    view.ship.group.add(m, inner);
  }

  // ---- the beam's state
  const held = {id: null, pos: null, dist: 4, rot: 0, snap: -1, car: null, kind: null};
  W.beam = held;

  function eyeAndDir() {
    const cam = game.camera();
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    return {eye: cam.eye, dir: [d.x, d.y, d.z]};
  }

  /** Where a thing is now, in the system frame (beam: its drawn position). */
  function itemPos(it) {
    if (it.id === held.id && held.pos) return held.pos;
    if (it.loc?.at === 'cell') return add(game.ship.pos, qrot(game.ship.q, CELLS[it.loc.cell]));
    if (it.loc?.at === 'place') return it.loc.pos;
    if (it.loc?.at === 'car') return W.region?.vehicles.cellPos?.(it.loc.car, it.loc.cell) ?? null;
    return null;
  }
  /** How a thing on a place is turned: with the place, on open ground level. */
  const standQ = (loc) => { const q = g.frames[loc.place]?.q, G = W.region?.geo; if (q || !G) return q ?? [1, 0, 0, 0]; return G.level(...G.xz(loc.pos)); };
  /** Where a thing stands and how it is turned (region/tare.mjs asks for the containers). */
  function poseOf(it) {
    const p = itemPos(it), at = it.loc?.at;
    return p && {p, q: at === 'cell' ? game.ship.q : at === 'car' ? W.region?.vehicles.byId(it.loc.car)?.q ?? [1, 0, 0, 0] : standQ(it.loc)};
  }
  const handsFree = () => !g.seated && !g.anim && !g.pose;

  /** The free cells of the vehicles around a point: [{car, cell, pos, q}]. */
  function carCells(p, r = 14) {
    const V = W.region?.vehicles, out = [];
    for (const c of V?.near?.(p, r) ?? []) {
      const s = V.st(c.id);
      if (!c.def.cells.length || !s || s.wreck || s.livery === 'water') continue;
      c.def.cells.forEach((_, i) => { if (!s.cells?.[i] && !s.load?.[i]) out.push({car: c.id, cell: i, pos: V.cellPos(c.id, i), q: c.q}); });
    }
    return out;
  }

  /** The thing under the gaze within the beam's reach. */
  function pick() {
    const {eye, dir} = eyeAndDir();
    let best = null;
    for (const it of W.st.items ?? []) {
      if (!['place', 'cell', 'car'].includes(it.loc?.at)) continue;
      const p = itemPos(it);
      if (!p) continue;
      const v = sub(p, eye);
      const along = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
      if (along < 0.3 || along > BEAM_REACH + 0.6) continue;
      const perp = dist(p, mad(eye, dir, along));
      if (perp > 0.85) continue;
      if (dist(p, eye) > BEAM_REACH) continue;
      if (!best || along < best.along) best = {it, along, p};
    }
    return best;
  }

  const freeCells = () => {
    const busy = new Set((W.st.items ?? []).filter((i) => i.loc?.at === 'cell').map((i) => i.loc.cell));
    return CELLS.map((_, i) => !busy.has(i));
  };

  function grab() {
    if (held.id) return false;
    const p = pick();
    if (!p) { W.toast('Луч: наведите на груз ближе 8 м'); return false; }
    const r = W.act('beam_grab', {item: p.it.id}, p.p, BEAM_REACH);
    if (!r.ok) return false;
    const {eye} = eyeAndDir();
    held.id = p.it.id; held.kind = p.it.kind; held.pos = p.p.slice(); held.dist = Math.max(BEAM_MIN, Math.min(BEAM_REACH - 0.3, dist(eye, p.p))); held.rot = 0; held.snap = -1; held.car = null;
    return true;
  }

  function release() {
    if (!held.id) return false;
    const S = game.ship;
    let pos = held.pos, rot;
    if (held.snap >= 0) {
      pos = add(S.pos, qrot(S.q, CELLS[held.snap]));
      rot = S.q.slice();
    } else if (held.car) {
      pos = held.car.pos; rot = held.car.q.slice();
    } else {
      rot = qmul(g.frame.q, [Math.cos(held.rot / 2), 0, Math.sin(held.rot / 2), 0]);
    }
    const r = W.act('beam_release', {pos, rot}, pos, BEAM_REACH);
    W.lastRelease = {pos: pos.slice(), ok: r.ok, rest: r.pos ?? null, cell: r.cell ?? null, car: r.car ?? null, t: g.t};
    if (!r.ok) return false;
    const id = held.id;
    held.id = null; held.pos = null; held.snap = -1; held.car = null;
    if (r.car) { W.region?.sfx('carDoor', {gain: 0.5, at: pos}); W.toast(`Кузов, место ${r.cell + 1}: груз закреплён`); }
    else if (r.cell != null) W.toast(`Ячейка ${'АБВ'[(r.cell / 2) | 0]}${(r.cell % 2) + 1}: груз закреплён`);
    if (r.receipt) W.onReceipt(r.receipt, id);
    return r;
  }

  function step(dt) {
    const S = game.ship;
    const on = W.tool === 'beam' && handsFree();
    const mouse = g.keys.has('Mouse0');
    if (on && mouse && !held.id && !W.lmbUsed) { W.lmbUsed = true; grab(); }
    if (!mouse) W.lmbUsed = false;
    if (held.id && (!mouse || !on)) release();
    if (held.id) {
      const {eye, dir} = eyeAndDir();
      const want = mad(eye, dir, held.dist);
      const k = Math.min(1, dt * 7);
      held.pos = add(held.pos, sub(want, held.pos).map((x) => x * k));
      // Snap toward a free cell near it (the cargo door must be open).
      held.snap = -1;
      if (S.mode === 0 && (g.cargoDoor ?? 0) > 0.5) {
        const lp = qunrot(S.q, sub(held.pos, S.pos));
        const free = freeCells();
        let bd = SNAP_R;
        for (let i = 0; i < 6; i++) {
          if (!free[i]) continue;
          const d = dist(lp, CELLS[i]);
          if (d < bd) { bd = d; held.snap = i; }
        }
      }
      held.car = null;
      if (held.snap < 0) {
        let bd = SNAP_R;
        for (const c of carCells(held.pos)) { const d = dist(c.pos, held.pos); if (d < bd) { bd = d; held.car = c; } }
      }
      if (dist(eye, held.pos) > BEAM_REACH + 1.2) { W.toast('Луч сорвался: груз дальше 8 м'); release(); }
    }
  }

  function wheel(d) {
    if (!held.id) return false;
    held.dist = Math.max(BEAM_MIN, Math.min(BEAM_REACH - 0.2, held.dist - d * 0.35));
    return true;
  }
  function rotate() { if (!held.id) return false; held.rot += Math.PI / 2; return true; }

  /** Draw: called after the view placed the world for the eyes. */
  function draw(camEye, camQ, dt) {
    const S = game.ship, T = W.region?.tare;
    const seen = new Set();
    T?.frame();
    for (const it of W.st.items ?? []) {
      const at = it.loc?.at;
      if (!['place', 'cell', 'beam', 'car'].includes(at)) continue;
      if (at === 'car' && W.region?.vehicles.byId(it.loc.car)?.livery === 'water') continue; // it is in the tank
      let p = itemPos(it);
      if (!p) continue;
      let q;
      if (at === 'cell') q = S.q;
      else if (at === 'car') q = W.region?.vehicles.byId(it.loc.car)?.q ?? [1, 0, 0, 0];
      else if (it.id === held.id) {
        if (held.snap >= 0) { q = S.q; p = add(p, sub(add(S.pos, qrot(S.q, CELLS[held.snap])), p).map((x) => x * 0.6)); }
        else if (held.car) { q = held.car.q; p = add(p, sub(held.car.pos, p).map((x) => x * 0.6)); }
        else q = qmul(g.frame.q, [Math.cos(held.rot / 2), 0, Math.sin(held.rot / 2), 0]);
      } else q = standQ(it.loc);
      // The lift brings new contract crates up through the plate.
      let lift = 0;
      if (at === 'place' && it.contract) {
        const c = W.st.contracts?.find((x) => x.id === it.contract);
        const k = c?.accepted_at != null ? Math.max(0, Math.min(1, (game.ship.t - c.accepted_at) / 2.5)) : 1;
        if (k < 1 && W.onLift(it)) lift = -1.5 * (1 - k * k * (3 - 2 * k));
      }
      const up = qrot(q, [0, 1, 0]);
      const pp = mad(p, up, lift);
      // The region's goods travel in containers of seven kinds (region/tare.mjs).
      if (T && it.good && W.region.data.goods[it.good]) { T.put(it, pp, q, camEye); continue; }
      seen.add(it.id);
      let m = meshes.get(it.id);
      if (!m) {
        m = {group: crateMesh(...itemLabel(it))};
        root.add(m.group);
        meshes.set(it.id, m);
      }
      m.group.position.set(pp[0] - camEye[0], pp[1] - camEye[1], pp[2] - camEye[2]);
      m.group.quaternion.set(q[1], q[2], q[3], q[0]);
      m.group.visible = dist(pp, camEye) < 3000;
    }
    for (const [id, m] of meshes) if (!seen.has(id)) { root.remove(m.group); meshes.delete(id); }
    T?.shown(dt);

    // The multitool and its beam.
    const show = W.tool === 'beam' && handsFree() && !W.region?.hands?.busy;
    tool.visible = show;
    if (show) {
      tool.position.copy(TOOL_POSE.clone().applyQuaternion(camQ));
      tool.quaternion.copy(camQ);
    }
    beam.visible = show && !!held.id;
    if (beam.visible) {
      const tip = new THREE.Vector3(0, 0.004, -0.2).applyQuaternion(camQ).add(tool.position);
      const tgt = new THREE.Vector3(held.pos[0] - camEye[0], held.pos[1] - camEye[1], held.pos[2] - camEye[2]);
      const mid = tip.clone().add(tgt).multiplyScalar(0.5);
      const L = tip.distanceTo(tgt);
      beam.position.copy(mid);
      beam.scale.set(1, L, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tgt.clone().sub(tip).normalize());
      beamMat.opacity = 0.55 + 0.25 * Math.sin(g.t * 18);
    }
    // Cell ghosts while a thing is in the beam near the ship.
    const near = held.id && S.mode === 0 && dist(held.pos, S.pos) < 14;
    const free = freeCells();
    for (let i = 0; i < 6; i++) {
      ghosts[i].visible = !!near && free[i];
      ghostLook(ghosts[i], held.snap === i);
    }
    const spots = held.id ? carCells(held.pos) : [];
    carGhosts.forEach((m, i) => {
      const c = spots[i];
      m.visible = !!c;
      if (!c) return;
      m.position.set(c.pos[0] - camEye[0], c.pos[1] - camEye[1], c.pos[2] - camEye[2]);
      m.quaternion.set(c.q[1], c.q[2], c.q[3], c.q[0]);
      ghostLook(m, held.car && held.car.car === c.car && held.car.cell === c.cell);
    });
  }

  return {carCells, step, draw, grab, release, wheel, rotate, pick, itemPos, poseOf, held, freeCells};
}

export {norm, D2R};
