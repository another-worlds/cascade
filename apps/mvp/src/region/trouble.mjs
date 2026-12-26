// A trouble is seen where it is (docs/world/game.md, part 3): a furnace that
// has no water or no ore goes dark, slowly, as iron cools; the beds of the
// greenhouse hang their leaves when the water is out, dry up when it was out
// for long, and come up small when they were sown again; the water of «Ледник»
// stands in a glass on every tank. Nothing is decided here: the core's lines and
// stores say how it is (region/net.rs, region/life.rs).
import * as THREE from 'three';
import {register, clamp} from './pieces.mjs';
import {mover} from './parts.mjs';
import {placeUniforms} from '../places.mjs';

let R = null;
/** The page's own region: the bodies are built without it. */
export const troubleLink = (region) => { R = region; };
const line = (node, id) => R?.st?.net?.nodes?.[node]?.lines?.find((l) => l.id === id) ?? null;
/** Works, or stands only for want of room: then it is warm and green all the same. */
const well = (l) => !l || l.state === 'run' || l.state === 'full';

// ---- the furnaces: the two of «Горн», 1 iron, 2 titanium
const HEATS = 45, COOLS = 210, EMBERS = 0.05;
/** How hot each of them is, 0…1. */
export const heat = [1, 1];
let seenT = null;
function furnaces() {
  const t = R?.now?.(); if (t === undefined || !R.st?.net) return;
  // Come from afar, or another start: as it has long been.
  const dt = seenT === null || t < seenT || t - seenT > 30 ? 1e3 : t - seenT; seenT = t;
  ['smelt_fe', 'smelt_ti'].forEach((id, i) => {
    const l = line('smelter', id), to = well(l) ? 1 : l.state === 'broken' ? 0 : EMBERS, k = heat[i];
    heat[i] = to > k ? Math.min(to, k + dt / HEATS) : Math.max(to, k - dt / COOLS);
  });
  placeUniforms.uHot.value.set(heat[0] ** 1.6, heat[1] ** 1.6);
}

// ---- the beds
const WILTS = 240;
function beds(B) {
  const list = Object.entries(B.parts ?? {}).filter(([n]) => n.startsWith('plants_')).map(([n, m]) => ({m, id: n === 'plants_herbs' ? 'herbs' : 'grow', M: m.instanceMatrix.array.slice(), C: m.instanceColor?.array.slice() ?? null, shown: -1}));
  if (!list.length) return;
  const by = {grow: {wilt: 0, dead: 0, up: 1}, herbs: {wilt: 0, dead: 0, up: 1}}, A = new THREE.Matrix4(), T = new THREE.Matrix4(); let last = null;
  B.K.moving.push(() => {
    const t = R?.now?.(); if (t === undefined || B.near > 170) return;
    const dt = last === null || t < last || t - last > 30 ? 1e3 : t - last; last = t;
    for (const [id, q] of Object.entries(by)) {
      const l = line('farm', id), dry = l?.state === 'no_input', gone = l?.state === 'broken';
      if (gone) { q.dead = Math.min(1, q.dead + dt / 120); q.wilt = 1; q.up = 0; } else {
        if (q.dead > 0 && dt < 30) { q.dead = 0; q.up = 0.12; } else if (q.dead > 0) { q.dead = 0; q.up = 1; } // sown anew: small ones
        q.up = Math.min(1, q.up + dt / 600); q.wilt = clamp(q.wilt + (dry ? dt / WILTS : -dt / 60));
      }
    }
    for (const o of list) {
      const q = by[o.id], key = Math.round(q.wilt * 24) * 100 + Math.round(q.dead * 12) * 7 + Math.round(q.up * 30) * 10000; if (key === o.shown) continue; o.shown = key;
      // The leaves hang: lower and a little wider; dry ones are brown.
      const size = q.dead > 0 ? 0.8 : 0.25 + 0.75 * q.up, low = size * (1 - 0.5 * q.wilt - 0.18 * q.dead), wide = size * (1 + 0.12 * q.wilt);
      T.makeScale(wide, low, wide);
      for (let i = 0; i < o.m.count; i++) {
        A.fromArray(o.M, i * 16).multiply(T); A.toArray(o.m.instanceMatrix.array, i * 16);
        if (o.C) { const r = o.C[i * 3], k = 0.55 * q.wilt + 0.45 * q.dead; o.m.instanceColor.array[i * 3] = r * (1 + 0.35 * k); o.m.instanceColor.array[i * 3 + 1] = o.C[i * 3 + 1] * (1 - 0.32 * k); o.m.instanceColor.array[i * 3 + 2] = o.C[i * 3 + 2] * (1 - 0.45 * k); }
      }
      o.m.instanceMatrix.needsUpdate = true; if (o.C) o.m.instanceColor.needsUpdate = true;
    }
  });
}

// ---- the glass on the tanks
function gauges(B) {
  const K = B.K, tanks = (B.P.solids ?? []).filter((q) => q.style === 'tank' && q.good === 'water'); if (!tanks.length) return;
  const Y0 = 1.1, Y1 = 8.6, fills = [], reds = [];
  K.out('out');
  tanks.forEach((s, i) => {
    const x = (s.min[0] + s.max[0]) / 2 - 1.55, r = (s.max[0] - s.min[0]) / 2, z = (s.min[2] + s.max[2]) / 2 + Math.sqrt(Math.max(0, (r * 0.95) ** 2 - 1.55 ** 2)) + 0.16;
    K.set({c: 0x2a2f35, r: 0.5, m: 0.4}); for (const y of [Y0 - 0.12, Y1]) K.box([x - 0.17, y, z - 0.24], [x + 0.17, y + 0.12, z + 0.12], {bevel: 0.02, faces: 'NSEWTB'}); K.box([x - 0.16, Y0, z - 0.1], [x + 0.16, Y1, z - 0.06], {faces: 'NSEW'});
    K.set({c: 0xe9ece8, r: 0.6}); for (let j = 0; j <= 10; j++) K.box([x + 0.11, Y0 + (Y1 - Y0) * j / 10 - 0.012, z - 0.06], [x + (j % 5 ? 0.16 : 0.22), Y0 + (Y1 - Y0) * j / 10 + 0.012, z - 0.045], {faces: 'S'});
    const f = mover(B, `level_${i}`, (k) => k.set({c: 0x49b4e6, r: 0.25, g: 0.55}).cyl([0, 0, 0], [0, 1, 0], 0.085, 0.085, 14), {lit: 0.6, noCast: true}); f.position.set(x, Y0, z); fills.push(f);
    const l = mover(B, `empty_${i}`, (k) => k.set({c: 0xff4a34, g: 3}).cyl([0, 0, 0], [0, 0.2, 0], 0.13, 0.1, 14), {lit: 1, noCast: true}); l.position.set(x, Y1 + 0.13, z); reds.push(l);
  });
  let shown = 0.6, clock = 0;
  B.K.moving.push((dt) => {
    const n = R?.st?.net?.nodes?.icework, g = n?.goods?.water ?? null, have = g?.stock ?? g?.have ?? n?.stock?.water, cap = g?.cap ?? n?.cap?.water; clock += dt;
    if (!Number.isFinite(have) || !cap || B.near > 260) return;
    shown += (clamp(have / cap) - shown) * Math.min(1, dt * 0.8);
    for (const f of fills) f.scale.y = Math.max(0.004, shown) * (Y1 - Y0);
    for (const l of reds) l.visible = have < 1 && clock % 1.2 < 0.7;
  });
}

register({after(B) {
  if (B.id === 'farm') beds(B);
  if (B.id === 'icework') gauges(B);
  if (B.id === 'smelter') B.K.moving.push(furnaces);
}});
