// Work at the machines of the chain (GAMEPLAY.md: the page's side of a part;
// the core's half is region/labour.rs). One file a machine in labour/: the
// hand drill at the veins, the scales of an intake, the small crucible of a
// furnace, the press, the planter. This file is their hub: the order of the
// keys, one line of help, what lies about after the work, the debugger's
// starts. Everything a machine shows is what the core said.
import * as THREE from 'three';
import {add, sub, dist} from '../game/math.mjs';
import {chunkMesh} from './labour/kit.mjs';
import {createDrill} from './labour/drill.mjs';
import {createMelt} from './labour/melt.mjs';
import {createScales} from './labour/scales.mjs';

/** What the hands gather with the drill still in them. */
const GATHER = new Set(['chunk', 'crystal', 'ingot', 'part', 'blank']);

export function createLabour(R) {
  const {g, view} = R;
  const def = R.data.labour;
  if (!def) return {};
  const L = {
    def,
    /** One act of the work: the eyes' position goes with it; no word over the view when it is refused quietly. */
    act: (kind, extra, target, reach, o) => R.act(kind, extra, target, reach, o),
    kg: (grams, n = 1) => (grams / 1000).toFixed(n).replace('.', ','),
    station: (place, spot) => R.st.labour?.stations?.find((s) => s.place === place && s.spot === spot) ?? null,
    /** The things of the pack, the hands and the ground near a point. */
    things() {
      const p = R.st.person ?? {};
      return [...(p.hand ? [p.hand] : []), ...(p.hands ? [p.hands] : []), ...(p.back?.items ?? [])];
    },
  };
  const drill = createDrill(R, L);
  const melt = createMelt(R, L);
  const scales = createScales(R, L);
  const parts = [drill, melt, scales];

  // ---- until the hands draw the things: chunks and ingots that lie about
  const lying = new Map();
  const own = () => !R.hands?.held;
  function sync() {
    const world = R.st.person?.world ?? [];
    // What is still in the air is drawn by the drill, not by the one who draws the world.
    if (drill.isFlying && world.some((t) => drill.isFlying(t.id))) R.st.person.world = world.filter((t) => !drill.isFlying(t.id));
    if (!own()) { if (lying.size) { for (const m of lying.values()) view.scene.remove(m.mesh); lying.clear(); } return; }
    const seen = new Set();
    for (const t of R.st.person?.world ?? []) {
      if (t.kind !== 'chunk' && t.kind !== 'crystal') continue;
      if (!t.pos) continue;
      seen.add(t.id);
      if (!lying.has(t.id)) { const mesh = chunkMesh(t); view.scene.add(mesh); lying.set(t.id, {mesh, pos: t.pos}); }
      lying.get(t.id).pos = t.pos;
    }
    for (const [id, m] of lying) if (!seen.has(id)) { view.scene.remove(m.mesh); lying.delete(id); }
  }

  // ---- a chunk under the dot goes into the pack, the drill stays in the hand
  function chunkAt() {
    const world = R.st.person?.world;
    if (!world?.length) return null;
    const cands = [];
    const eye = R.game.eyeWorld();
    for (const t of world) if (GATHER.has(t.kind) && t.pos && dist(t.pos, eye) < 3) cands.push({t, p: add(t.pos, [0, 0.08, 0]), r: 0.2, reach: 2.5});
    return cands.length ? R.gaze(cands) : null;
  }
  const name = (t) => t.name ?? (def.ores[t.good]?.name ?? 'Кусок руды');
  function gather(t) {
    const r = L.act('labour_pick', {thing: t.id}, t.pos, 2.5);
    if (r.ok) {
      R.hands?.play?.('take', {target: t.pos, s: 0.5});
      R.sfx('lbThud', {gain: 0.35, k: 0.5});
      R.toast(`${name(t)} в ранце`, `занято ${String(r.vol).replace('.', ',')} из ${r.vol_max} л`, 2);
    }
    return true;
  }

  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };
  return {
    L, drill, melt, scales,
    parts,
    step(dt) { sync(); for (const p of parts) p.step?.(dt); },
    draw(eye, camQ, dt) {
      for (const p of parts) p.draw?.(eye, camQ, dt);
      for (const m of lying.values()) m.mesh.position.set(m.pos[0] - eye[0], m.pos[1] - eye[1], m.pos[2] - eye[2]);
    },
    animate(dt) { for (const p of parts) p.animate?.(dt); },
    press(code) {
      if (g.seated || g.pose) return false;
      if (code === 'KeyE' && drill.holds()) { const c = chunkAt(); if (c) return gather(c.t); }
      return !!first('press', code);
    },
    release(code) { for (const p of parts) p.release?.(code); },
    wheel(d) { return !!first('wheel', d); },
    prompt() {
      if (g.seated || g.pose) return null;
      if (drill.holds()) { const c = chunkAt(); if (c && !drill.D.on) return [`E — ${name(c.t)} · ${L.kg(c.t.g)} кг в ранец`, c.t.quality != null ? `чистота ${c.t.quality} из 1000` : null]; }
      return first('prompt');
    },
    fact(f) { for (const p of parts) p.fact?.(f); },
    voices(T, ear) { for (const p of parts) p.voices?.(T, ear); },
    jumps: [
      {id: 'labour-vein', label: 'Забой: у жилы с буром в руках', group: 'district', scenario: 'story_forge', stage: 'vein', at: {place: 'camp', spot: 'face_5', d: 1.75}},
      {id: 'labour-scale', label: 'Весы лагеря: три куска соли в ранце', group: 'district', scenario: 'story_forge', stage: 'scale', at: {place: 'camp', x: 18.2, z: -38.55, look: [18.2, 1.75, -40.7]}},
      {id: 'labour-furnace', label: 'Печь: четыре своих куска в ранце', group: 'district', scenario: 'story_forge', stage: 'furnace', at: {place: 'smelter', x: 0.75, z: -27.75, look: [0.4, 1.25, -29.1]}},
    ],
    helpers: {sub, THREE},
  };
}
