// The sounds of the district's places themselves: a door that slides by, the
// air of a room, a clock, a kettle, an automat, the shaft that hums under the
// inn. One part for all places (GAMEPLAY.md): the doors come from
// view.built[place].doors, the air from the rooms of the data, the things from
// the look (`B.sounds = [{kind, p: [x, y, z], k}]`), kettles from its steam.
// Synthesized, quiet, no words (decided by the agent, Лёша не смотрел).
import {ramp} from '../audio/engine.mjs';
import {VOICES, kit} from '../audio/voices.mjs';
import {SHOTS, out, tone, burst, metal} from '../audio/shots.mjs';

Object.assign(VOICES, {
  /** The air of a room: a soft hush, the hum of its lamps. lp: how dull, deep: how much of it is felt rather than heard. */
  place_room: {bus: 'amb', make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 360, 0.6), deep = k.gain(0.4), hum = k.gain(0.06);
    k.chain(k.noise('pink'), lp, k.gain(0.55), g); k.chain(k.noise('brown'), k.filt('lowpass', 110), deep, g);
    k.chain(k.osc('sine', 100), hum, g); k.chain(k.osc('sine', 200.6), k.gain(0.35), hum); k.lfo(0.13, 60, lp.frequency);
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 360, t, 0.5, last, 'lp'); ramp(deep.gain, p.deep ?? 0.4, t, 0.5, last, 'd'); ramp(hum.gain, p.hum ?? 0.06, t, 0.5, last, 'h'); }};
  }},
  /** The shaft: air that moves up two hundred metres, machines far below. */
  place_shaft: {bus: 'amb', make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 900, 0.6), w = k.gain(0.35), wb = k.filt('bandpass', 260, 1.1); lp.connect(g);
    k.chain(k.noise('pink'), wb, w, lp); k.lfo(0.06, 0.22, w.gain); k.lfo(0.037, 90, wb.frequency);
    k.chain(k.noise('brown'), k.filt('lowpass', 120), k.gain(0.9), lp);
    for (const [f, a] of [[41.2, 0.30], [41.75, 0.26], [61.9, 0.12], [82.9, 0.05]]) k.chain(k.osc('sine', f), k.gain(a), lp);
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 900, t, 0.3, last, 'lp'); }};
  }},
  /** An automat or a cold cupboard: its motor, its glass that trembles. */
  place_cooler: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), m = k.gain(0.5);
    k.chain(k.osc('triangle', 50), k.filt('lowpass', 240, 0.8), m, g); k.chain(k.osc('sine', 100.3), k.gain(0.22), g); k.lfo(0.21, 0.14, m.gain);
    k.chain(k.noise('pink'), k.filt('bandpass', 420, 3), k.gain(0.10), g);
    return {sources: k.sources};
  }},
  /** Racks of machines: small fans. */
  place_rack: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    k.chain(k.noise('pink'), k.filt('bandpass', 760, 0.9), k.gain(0.5), g); k.chain(k.osc('sine', 418), k.gain(0.03), g); k.chain(k.osc('sine', 421.5), k.gain(0.03), g);
    k.chain(k.noise('brown'), k.filt('lowpass', 160), k.gain(0.35), g);
    return {sources: k.sources};
  }},
  /** Water that simmers. */
  place_boil: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), b = k.gain(0.3);
    k.chain(k.noise('white'), k.filt('bandpass', 1500, 1.4), k.gain(0.12), g); k.chain(k.noise('brown'), k.filt('bandpass', 310, 2.6), b, g); k.lfo(6.3, 0.2, b.gain); k.lfo(3.7, 0.12, b.gain);
    return {sources: k.sources};
  }},
});

Object.assign(SHOTS, {
  /** A leaf that slides: a small motor, air, a rubber stop. o.big: a gate; o.shut: it closes. */
  place_door(E, t, o) {
    const d = out(E, t, o), s = o.big ? 1.6 : 0.42, f = o.big ? 0.62 : 1;
    burst(E, d, t, 'white', 'highpass', 2600, 1900, 0.8, 0.018, 0.10, 0.001);
    tone(E, d, t, 'triangle', (o.shut ? 176 : 132) * f, (o.shut ? 128 : 184) * f, s, 0.09, 0.05); burst(E, d, t, 'pink', 'bandpass', (o.shut ? 900 : 480) * f, (o.shut ? 420 : 980) * f, 1.2, s * 0.95, 0.30, 0.07);
    tone(E, d, t + s, 'sine', 92 * f, 54 * f, o.big ? 0.24 : 0.10, o.big ? 0.55 : 0.30, 0.003); burst(E, d, t + s, 'brown', 'lowpass', 340 * f, 160, 0.7, o.big ? 0.2 : 0.07, o.big ? 0.6 : 0.35, 0.003);
  },
  /** A locked one: the bolt answers. */
  place_locked(E, t, o) { const d = out(E, t, o); for (const q of [0, 0.13]) { tone(E, d, t + q, 'square', 196, 188, 0.055, 0.045, 0.004); tone(E, d, t + q, 'sine', 118, 86, 0.07, 0.22, 0.003); } },
  /** The clock on the wall. */
  place_tick(E, t, o) { const d = out(E, t, o); metal(E, d, t, o.odd ? 1750 : 2150, 0.035, 0.10, [1, 1.62, 2.4]); burst(E, d, t, 'white', 'bandpass', 3200, 2600, 3, 0.012, 0.18, 0.001); },
  /** Something far below: a gate, a crane, a train. */
  place_far(E, t, o) { const d = out(E, t, o); metal(E, d, t, 88 + 40 * (o.f ?? 0), 1.7, 0.30, [1, 1.51, 2.38, 3.2]); burst(E, d, t, 'brown', 'lowpass', 260, 90, 0.8, 1.4, 0.6, 0.03); },
});

/** What a room sounds like by its kind: [gain, lp, deep, hum]; its answer to a sound: [room, hall]. */
const AIR = {room: [0.05, 340, 0.45, 0.07], airlock: [0.045, 820, 0.25, 0.05], hall: [0.05, 520, 1.1, 0.03], vault: [0.05, 700, 0.6, 0.03]};
const VERB = {room: [0.13, 0], airlock: [0.22, 0], hall: [0.08, 0.26], vault: [0.07, 0.2]};
/** Things that sound: the voice, its gain, where it is at full strength and where it ends, metres. */
const KIND = {cooler: ['place_cooler', 0.075, 0.9, 7], rack: ['place_rack', 0.06, 1.1, 8], boil: ['place_boil', 0.05, 0.6, 4.5]};
/** These places bring their own air. */
const OWN = new Set(['prison']);

export function createPlaceSounds(R) {
  const {g, view, places} = R, was = new Map(), told = new Set();
  let place = null, list = [], nextTick = 0, odd = false, nextFar = 0, seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const inBox = (z, p, e) => p.every((v, i) => v > z.min[i] - e && v < z.max[i] + e);
  const roomOf = (P, p) => P.rooms?.find((r) => inBox(r, p, 0.2)) ?? null;
  /** The air that carries a sound at a point, 0…1: a chamber has its own (locks.mjs). */
  const airy = (P, p, id) => R.locks?.airAt(id, p) ?? (P.zones?.some((z) => z.kind === 'air' && inBox(z, p, 0.3)) ? 1 : 0);
  /** The place the feet are in, if it is one of the district's, and the eyes in its metres. */
  const here = () => { const f = g.frame, P = f?.kind === 'place' ? places[f.id] : null; return P?.region && !g.seated ? {id: f.id, f, P, B: view.built[f.id], eye: R.game.eyeLocal()} : null; };
  /** What sounds in it: the look's list, kettles by their steam, automats by their screens. */
  function thingsOf(q) {
    const L = q.B?.look, all = [...(L?.sounds ?? [])];
    for (const s of L?.steams ?? []) all.push({kind: 'boil', p: s.p});
    for (const t of q.P.terminals ?? []) if (t.kind === 'vend') all.push({kind: 'cooler', p: [t.pos[0], 0.9, t.pos[2]]});
    return all;
  }

  return {
    step() {
      const q = here();
      if (!q) { place = null; return; }
      if (place !== q.id) { place = q.id; list = thingsOf(q); was.clear(); told.clear(); }
      const air = airy(q.P, q.eye, q.id);
      for (const [id, d] of Object.entries(q.B?.doors ?? {})) {
        const s = d.spot, k0 = was.get(id), k = d.k ?? 0;
        was.set(id, k);
        if (k0 === undefined || !s?.min) continue;
        const c = s.min.map((v, i) => (v + s.max[i]) / 2), r = near(c, q.eye), big = Math.max(s.max[0] - s.min[0], s.max[2] - s.min[2]) > 3;
        if (r > 24) continue;
        // Without air only the ground and the suit carry it.
        const gain = (big ? 0.75 : 0.42) * (0.3 + 0.7 * air) * Math.min(1, 3 / Math.max(3, r)) ** 1.2;
        if ((k0 === 0 && k > 0) || (k0 === 1 && k < 1)) R.sfx('place_door', {gain, big, shut: k < k0, at: q.f.toSys(c), wet: big ? 0.2 : 0});
        // Who walks up to a locked one hears its bolt, once.
        if (r > 3.5) told.delete(id); else if ((d.lock || d.hold === 'shut') && !R.locks?.minds(d) && r < 1.7 && k === 0 && !told.has(id)) { told.add(id); R.sfx('place_locked', {gain: 0.5 * (0.4 + 0.6 * air), at: q.f.toSys(c)}); }
      }
      // The clock, once a second; from below now and then a far blow of metal.
      if (g.t > nextTick || nextTick > g.t + 2) { nextTick = g.t + 1; odd = !odd; for (const s of list) if (s.kind === 'tick' && air > 0.3) { const r = near(s.p, q.eye); if (r < 6) R.sfx('place_tick', {gain: 0.16 * (1 - r / 6) + 0.02, odd, at: q.f.toSys(s.p)}); } }
      const deep = list.find((s) => s.kind === 'shaft');
      if (deep && (g.t > nextFar || nextFar > g.t + 60)) { if (nextFar) R.sfx('place_far', {gain: (roomOf(q.P, q.eye) ? 0.05 : 0.11) * (0.6 + rnd() * 0.6), f: rnd(), wet: 0.8, at: q.f.toSys(deep.p)}); nextFar = g.t + 14 + 22 * rnd(); }
    },
    voices(T, ear) {
      const q = here();
      if (!q) return;
      const room = roomOf(q.P, q.eye), air = airy(q.P, q.eye, q.id), own = OWN.has(q.id);
      if (room && air && !own) { const a = AIR[room.kind] ?? AIR.room, v = (room.max[0] - room.min[0]) * (room.max[2] - room.min[2]); T.place_room = {gain: a[0] * air, lp: a[1] * (v < 80 ? 1 : 1.25), deep: a[2], hum: a[3], tc: 0.5}; }
      const best = {};
      for (const s of list) {
        const r = near(s.p, q.eye);
        if (s.kind === 'shaft') { const gain = (room ? 0.055 : 0.17) * (s.k ?? 1) * ear.fall(r, 9, 60); if (gain > (T.place_shaft?.gain ?? 0)) T.place_shaft = {gain, lp: room ? 210 : 900, tc: 0.45}; continue; }
        const d = KIND[s.kind];
        if (d && air && r < d[3] && r < (best[s.kind]?.r ?? 1e9)) best[s.kind] = {r, d, s};
      }
      for (const {r, d, s} of Object.values(best)) T[d[0]] = {gain: d[1] * (s.k ?? 1) * ear.fall(r, d[2], d[3]), pos: ear.toEar(q.f.toSys(s.p)), tc: 0.15};
    },
    /** How a room of the district answers to a sound: [room, hall] for the director, null elsewhere. */
    verb: (id, kind) => (places[id]?.region ? VERB[kind] ?? [0, 0] : null),
  };
}
