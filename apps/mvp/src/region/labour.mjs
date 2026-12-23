// Work at the machines of the chain (GAMEPLAY.md: the page's side of a part;
// the core's half is region/labour.rs). One file a machine in labour/: the
// hand drill at the veins, the scales of an intake, the small crucible of a
// furnace, the press, the planter. This file is their hub: the order of the
// keys, one line of help, what lies about after the work, the debugger's
// starts. Everything a machine shows is what the core said.
import * as THREE from 'three';
import {add, dist} from '../game/math.mjs';
import './labour/carry.mjs';
import {createDrill} from './labour/drill.mjs';
import {createMelt} from './labour/melt.mjs';
import {createScales} from './labour/scales.mjs';
import {createPress} from './labour/press.mjs';
import {createPlanter} from './labour/planter.mjs';
import {takeMove, placeMove} from './hands/moves.mjs';

/** What the hands gather with the drill still in them. */
const GATHER = new Set(['chunk', 'crystal', 'ingot', 'part', 'blank']);

const UP = new THREE.Vector3(0, 1, 0);

export async function createLabour(R) {
  const {g} = R;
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
    /** What the hand (or both) holds now. */
    held: () => R.st.person?.hands ?? R.st.person?.hand ?? null,
    /** How a thing stands in a place: its frame's turn and a yaw, rad. */
    turn: (f, yaw = 0) => new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)),
    /**
     * The hands take a thing from a machine, or put what they hold into it:
     * they go to the real point (`at()` → {p: system point, q: turn}), and
     * `run` tells the core at the moment of the touch.
     */
    fetch: (t, f, at, run) => move(takeMove, {kind: t.kind, data: t, up: new THREE.Vector3(...f.dirToSys([0, 1, 0])), at}, run),
    place: (t, f, to, run) => move(placeMove, {kind: t.kind, data: t, release: true, to}, run),
  };
  function move(make, o, run) {
    const rig = R.hands?.rig;
    if (rig?.cur) return true;
    const go = () => { run(); R.hands?.sync?.(); };
    if (rig) rig.play(make(rig, {...o, run: go})); else go();
    return true;
  }
  const drill = createDrill(R, L);
  await R.pause?.();
  const melt = createMelt(R, L);
  const scales = createScales(R, L);
  await R.pause?.();
  const press = createPress(R, L);
  const planter = createPlanter(R, L);
  const parts = [drill, melt, scales, press, planter];

  // ---- a chunk under the dot goes into the pack, the drill stays in the hand
  function chunkAt() {
    const world = R.st.person?.world;
    if (!world?.length) return null;
    const cands = [];
    const eye = R.game.eyeWorld(), up = R.game.frameUp(g.frame).map((x) => x * 0.07);
    for (const t of world) if (GATHER.has(t.kind) && t.pos && dist(t.pos, eye) < 3 && !R.hands?.store?.get(t.id)?.fly) cands.push({t, p: add(t.pos, up), r: 0.2, reach: 2.5});
    return cands.length ? R.gaze(cands) : null;
  }
  const name = (t) => t.name ?? (def.ores[t.good]?.name ?? 'Кусок руды');
  /** The left hand goes for it and brings it to the pack; the drill stays in the right one. */
  function gather(t) {
    if (R.hands?.busy) return true;
    const run = () => {
      const r = L.act('labour_pick', {thing: t.id}, t.pos, 2.5);
      if (!r.ok) return;
      drill.carry(t);
      R.sfx('lbThud', {gain: 0.35, k: 0.5});
      R.toast(`${name(t)} в ранце`, `занято ${String(r.vol).replace('.', ',')} из ${r.vol_max} л`, 2);
    };
    if (R.hands?.play) R.hands.play('take', {target: add(t.pos, R.game.frameUp(g.frame).map((x) => x * 0.06)), side: -1, s: 0.62, grab: 0.06, run, end: () => drill.carry(null)});
    else run();
    return true;
  }

  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };
  return {
    L, drill, melt, scales, handPress: press, planter,
    parts,
    step(dt) { for (const p of parts) p.step?.(dt); },
    draw(eye, camQ, dt) { for (const p of parts) p.draw?.(eye, camQ, dt); },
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
      {id: 'labour-furnace', label: 'Печь: четыре своих куска в ранце', group: 'district', scenario: 'story_forge', stage: 'furnace', at: {place: 'smelter', x: 0.8, z: -27.3, look: [0.82, 1.2, -29.1]}},
      {id: 'labour-press', label: 'Пресс «Севера»: норма на шесть деталей', group: 'district', scenario: 'story_forge', stage: 'press', at: {place: 'works', x: -13.3, z: -44.62, look: [-13, 1.45, -46.35]}},
      {id: 'labour-planter', label: 'Посадочный пост: шесть кассет рассады', group: 'district', scenario: 'story_forge', stage: 'planter', at: {place: 'farm', x: 7.9, z: -18.95, look: [8.7, 1.5, -20.7]}},
    ],
  };
}
