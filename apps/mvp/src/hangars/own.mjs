// What belongs to the pilot under the port (ADR 0099): the gate of the storey to
// the room that rides (deep.mjs), the panes of the hall's windows, the cabinets
// of the ship terminals, and the pilot's other ships, each in its own paint. The
// core says how far a gate is open and where a ship stands (`hangar_poses()`, `own_poses()`); the screens
// of the terminals are terminal.mjs. Metres of the place `city`.
import * as THREE from 'three';
import PLAN from '../../../../crates/cascade-core/data/mvp-hangars.json';
import STOREY from '../../models/storey.json';
import {painter} from '../cockpit/geo.mjs';
import {FONT, canvasTexture} from '../places.mjs';
import {buildShell} from '../ship.mjs';
import {MODE} from '../game/frames.mjs';
import {dist, qrot} from '../game/math.mjs';

export const HOME = PLAN.private, OWN = STOREY.own;
const FLOOR = PLAN.floor, G = HOME.gate, PARTS = 4;
/** The middle of the stand, x. */
export const STAND = PLAN.grid.x0 + (HOME.stand[0] - PLAN.grid.col0) * PLAN.grid.pitch;
const DARK = 0x23282d, SIDE = 0x31373c, STEEL = 0x767e84, PLATE = 0x59626a, ORANGE = 0xe8752a, YELLOW = 0xd9a322;
/** The screen of a ship terminal, metres. */
export const SCREEN = [1.6, 1];

/** A gate: four leaves behind each other that go up into the beam, the lowest one the whole way. `s`: the side the pilot sees it from. */
function buildGate(name, z, s) {
  const group = new THREE.Group(), mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.2}), h = G.h / PARTS, w = G.w + 0.24;
  group.name = `own:${name}`; group.userData.keep = true;
  const leaves = Array.from({length: PARTS}, (_, k) => {
    const p = painter(), lit = painter();
    p.box(k % 2 ? PLATE : SIDE, [w, h, 0.07], [0, h / 2, 0]);
    for (const f of [-1, 1]) {
      p.box(DARK, [w, 0.09, 0.05], [0, 0.05, f * 0.045]).box(DARK, [w, 0.09, 0.05], [0, h - 0.05, f * 0.045]);
      for (let i = 0; i <= 8; i++) p.box(STEEL, [0.12, h - 0.2, 0.04], [(i / 8 - 0.5) * (w - 0.3), h / 2, f * 0.045]);
      if (!k) for (let i = 0; i < 26; i++) p.box(i % 2 ? YELLOW : DARK, [w / 26, 0.26, 0.03], [(i + 0.5) * w / 26 - w / 2, 0.24, f * 0.062]);
      if (k === 1) lit.box(0xffb060, [w - 1.2, 0.05, 0.02], [0, h - 0.3, f * 0.075]);
    }
    const m = new THREE.Mesh(p.build(), mat);
    m.receiveShadow = m.castShadow = true;
    m.position.z = s * (k - 1.5) * 0.15;
    if (k === 1) m.add(new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false})));
    group.add(m);
    return m;
  });
  group.position.set(STAND, FLOOR, z);
  return {group, z, set(k) { leaves.forEach((m, i) => { m.position.y = i * h + k * (PARTS - i) * h; }); group.visible = k < 0.999; }};
}

/** Clear glass across a window of the model: [x0, x1, y0, y1] on the line z. */
function buildPane([x0, x1, y0, y1], z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshStandardMaterial({color: 0x6d8794, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide}));
  m.position.set((x0 + x1) / 2, FLOOR + (y0 + y1) / 2, z);
  m.name = 'own:glass'; m.userData.keep = true; m.renderOrder = 2;
  return m;
}

/** A pane across the hall's window to the shaft of the room: [z0, z1, y0, y1] on the line `OWN.line`. */
function buildSight([z0, z1, y0, y1]) {
  const m = buildPane([z0, z1, y0, y1], 0);
  m.rotation.y = Math.PI / 2; m.position.set(OWN.line, FLOOR + (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

/** The cabinet of a ship terminal, it stands on the floor: a foot, a plate round the screen, a hood with a lamp, a shelf, the word over it. */
function buildCabinet(q) {
  const [w, h] = SCREEN, group = new THREE.Group(), p = painter(), lit = painter();
  group.name = `ships:${q.id}`; group.userData.keep = true;
  const low = -h / 2 - 0.12, foot = 1.4 + low;
  p.slab(DARK, [w + 0.22, h + 0.6, 0.1], [0, 0.03, -0.06], [0, 0, 0], 0.03).slab(SIDE, [w + 0.14, h + 0.5, 0.36], [0, 0.03, -0.28], [0, 0, 0], 0.04);
  p.slab(SIDE, [w + 0.02, foot, 0.34], [0, low - foot / 2, -0.24], [0, 0, 0], 0.03).slab(DARK, [w + 0.14, 0.12, 0.44], [0, -1.34, -0.22], [0, 0, 0], 0.02).box(ORANGE, [w - 0.3, 0.02, 0.01], [0, -1.12, -0.066]);
  for (let i = 0; i < 5; i++) p.box(DARK, [w - 0.5, 0.025, 0.012], [0, low - 0.24 - i * 0.055, -0.066]);
  for (const s of [-1, 1]) p.box(ORANGE, [0.035, h + 0.02, 0.05], [s * (w / 2 + 0.035), 0, 0.005]);
  p.box(SIDE, [w + 0.1, 0.05, 0.06], [0, h / 2 + 0.03, 0.005]).box(SIDE, [w + 0.1, 0.05, 0.06], [0, -h / 2 - 0.03, 0.005]);
  p.slab(SIDE, [w + 0.2, 0.05, 0.2], [0, -h / 2 - 0.16, 0.06], [0.25, 0, 0], 0.012).slab(SIDE, [w + 0.22, 0.05, 0.24], [0, h / 2 + 0.31, 0.05], [0, 0, 0], 0.012);
  lit.box(0xffe2b8, [w - 0.1, 0.012, 0.05], [0, h / 2 + 0.28, 0.13]);
  const word = canvasTexture(1024, 144, (g, W, H) => { g.fillStyle = '#171c20'; g.fillRect(0, 0, W, H); g.fillStyle = '#eef2f0'; g.font = `800 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ТЕРМИНАЛ КОРАБЛЕЙ', W / 2, H / 2 + 6, W * 0.96); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.214), new THREE.MeshBasicMaterial({map: word, toneMapped: false, color: 0xd8d8d8}));
  sign.position.set(0, h / 2 + 0.17, 0.002);
  group.add(new THREE.Mesh(p.build(), new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.2})), new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false})), sign);
  group.position.set(...q.pos); group.rotation.y = Math.atan2(q.face[0], q.face[2]);
  return group;
}

/** The still and the moving parts of the hangar; `root` is the storey's, `deck` what stands on the floor above. */
export function buildOwn(root, deck) {
  const front = buildGate('front', HOME.front, 1);
  root.add(front.group, buildPane(OWN.pane, HOME.front), ...OWN.sight.map((q) => buildSight(q)));
  for (const q of HOME.posts) (q.pos[1] > 0 || q.pos[1] < -60 ? deck : root).add(buildCabinet(q));
  return {front};
}

/** The name of a ship on both of its pods. */
function plate(group) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d', {willReadFrequently: true}), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({map: tex, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.4875), mat); m.name = 'ship-name'; m.position.set(s * 4.625, -0.38, -3.1); m.rotation.y = s * Math.PI / 2; m.userData.noCast = true; group.add(m); }
  return (name, light) => { g.clearRect(0, 0, 512, 96); g.fillStyle = light ? '#e9edec' : '#22282d'; g.font = `800 72px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name.toUpperCase(), 256, 52, 492); tex.needsUpdate = true; };
}
/** Is a paint so dark that the letters on it have to be light? */
const dark = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 120; };

/**
 * The pilot's ships: `step(under)` puts each where the core has it, the one that lives gets its paint on the ship of the
 * view. `swapped()` is called when another one lives.
 */
export function createOwn({core, game, view, region, swapped}) {
  const {g} = game, list = HOME.own.map((o, k) => {
    const s = buildShell(), name = plate(s.group);
    s.paint(o.hull, o.accent); name(o.name, dark(o.hull));
    s.group.name = `own-ship:${o.name}`; s.group.visible = false;
    s.group.userData = {keep: true, at: {pos: [0, 0, 0], q: [1, 0, 0, 0]}};
    view.moored.add(s.group);
    return {...o, k, shell: s.group, at: 0, lives: false, pos: [0, 0, 0], q: [1, 0, 0, 0]};
  });
  const name = plate(view.ship.group);
  const st = {active: -1, tucked: false};
  function step(storey) {
    const P = core.own_poses(), n = P[0], eye = game.eyeWorld();
    for (let k = 0; k < n; k++) {
      const s = list[k], o = 1 + k * 9;
      s.at = P[o]; s.lives = P[o + 1] > 0.5;
      s.pos = [P[o + 2], P[o + 3], P[o + 4]]; s.q = [P[o + 5], P[o + 6], P[o + 7], P[o + 8]];
      if (s.lives && st.active !== k) {
        const first = st.active < 0;
        st.active = k; g.shipNo = k;
        view.ship.paint(s.hull, s.accent); name(s.name, dark(s.hull));
        // It was a hull with its stair up and its doors shut a moment ago: so it is now.
        if (!first) { g.stairTarget = 0; g.cargoDoor = 0; g.gearTarget = 1; view.ship.set({stair: 0, cargoDoor: 0, gear: 1}); swapped?.(k); }
      }
      s.shell.userData.at = s;
      // Those under the deck are seen only from there.
      const d = dist(s.pos, eye);
      s.shell.visible = !s.lives && (s.at ? storey && d < 190 : d < 3_000);
    }
  }
  /** A hull that was left outside is hard for the body, on whatever ground it stands. */
  region?.ground?.addColliders((x0, z0, x1, z1, f) => {
    let out = null;
    for (const s of list) {
      if (s.lives || s.at) continue;
      const p = f.toLocal(s.pos);
      if (p[0] < x0 - 10 || p[0] > x1 + 10 || p[2] < z0 - 10 || p[2] > z1 + 10 || Math.abs(p[1]) > 1e4) continue;
      const a = f.toLocal(s.pos.map((v, i) => v + qrot(s.q, [0, 0, -1])[i])), yaw = Math.atan2(p[0] - a[0], p[2] - a[2]);
      (out ??= []).push({type: 'obb', x: p[0], z: p[2], hx: 4.6, hz: 8.8, cos: Math.cos(yaw), sin: Math.sin(yaw), y0: p[1] - 3.4, y1: p[1] + 2.4, id: 'own_ship'});
    }
    return out;
  });
  return {
    list, step,
    get active() { return st.active; },
    /** The stair comes up when the pallet goes with nobody aboard, and down again where the ship has come to its pilot: on the stand, on the floor of a hangar. */
    stair(rolls, stands) {
      if (game.ship.mode !== MODE.landed || g.frame === g.shipFrame || g.seated || g.anim) { st.tucked = false; return; }
      if (rolls) { g.stairTarget = 0; g.cargoDoor = 0; st.tucked = true; } else if (stands && st.tucked) { g.stairTarget = 1; st.tucked = false; }
    },
  };
}
