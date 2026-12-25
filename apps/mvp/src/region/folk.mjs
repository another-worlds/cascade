// The people of the places (ADR 0095, crates/cascade-core/src/mvp/region/folk.rs).
// The core knows who stands where, who is hurt and who is dead
// (`region_state().folk`); here they go down on their heels, fall and lie,
// and one day somebody else stands in their place.
//
//   R.folk.find(key)   the drawn one: `<place>/<spot>` or, in the crowds of the
//                      first places, `<place>/<decor>/<n>` (`w<n>`: one who walks)
//   R.folk.tell()      the core hears where those are who walk or stepped
//                      aside: before every shot, and while a weapon is out
//   R.folk.lying(id)   how the one lies whose things are in the body `id`
//   R.folk.hold(r, why), free(r, why)   a register's one stops walking for a
//                      reason of your own and goes on when no reason is left
//
// Nobody walks through the people of the district either: whoever stands, sits
// or strolls there stops the body, as the squads and the guards of the prison
// do for themselves. The crowds of the city and the station stop nobody.
import {crowds, DEAD, POSES} from '../people.mjs';
import {SHOTS, out as soundOut, tone, burst} from '../audio/shots.mjs';
import {dist} from '../game/math.mjs';
import './folk/wear.mjs';
import {createCarSense} from './folk/cars.mjs';

const TAU = Math.PI * 2, SIT = POSES.indexOf('sit');
/** So far round the eyes the core is told of those who move, m; so often while a weapon is out, s. */
const FAR = 75, EACH = 0.25;
const ARMED = new Set(['carbine', 'pistol', 'shotgun', 'smg', 'rifle', 'frag', 'stun', 'smoke']);
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

/** A body comes down: cloth, a soft low knock, an arm after it. */
SHOTS.folk_fall ??= (E, t, o) => {
  const d = soundOut(E, t, o, 0.1);
  burst(E, d, t, 'white', 'bandpass', 520, 300, 0.8, 0.26, 0.20, 0.05);
  tone(E, d, t + 0.02, 'sine', 84, 42, 0.20, 0.75, 0.006); burst(E, d, t + 0.02, 'white', 'lowpass', 520, 160, 0.7, 0.12, 0.5, 0.004);
  tone(E, d, t + 0.19, 'sine', 120, 70, 0.09, 0.26, 0.004); burst(E, d, t + 0.19, 'white', 'lowpass', 900, 260, 0.7, 0.07, 0.2, 0.004);
};

export function createFolk(R) {
  const {g, view, game, core, places} = R;
  const all = new Map(), byPlace = new Map(), crowdOf = new Map();
  for (const c of crowds) for (const p of c.list ?? []) crowdOf.set(p, c);
  /** One more person of a place; `crowd`: who draws him, when it was made later than this part. */
  const add = (place, key, p, y, spot = null, crowd = null) => {
    if (!g.frames[place] || !p) return;
    if (crowd) crowdOf.set(p, crowd);
    const r = {key, place, p, y, spot, x0: p.x, z0: p.z, yaw0: p.yaw, pose0: p.pose, amp0: p.amp, way0: p.way ?? null, sit: p.pose === SIT, no: 0, hurt: false, yaw: 0, land: 0, why: new Set()};
    all.set(key, r);
    if (!byPlace.has(place)) byPlace.set(place, {f: g.frames[place], far: 0, list: []});
    const l = byPlace.get(place), ends = r.way0 ? [r.way0.a, r.way0.b] : [[p.x, p.z]];
    l.list.push(r); l.far = Math.max(l.far, ...ends.map((e) => Math.hypot(e[0], y, e[1])));
  };
  for (const [place, b] of Object.entries(view.built)) for (const [id, q] of Object.entries(b?.people?.byId ?? {})) add(place, `${place}/${id}`, q.person, q.y ?? q.spot.pos[1], q);
  // The crowds of the city, the station and the moon town: by their number among the place's decor.
  for (const [place, P] of Object.entries(places)) (P?.decor ?? []).forEach((d, n) => {
    if (d.kind !== 'people') return;
    const c = crowds.find((x) => x.d === d), stand = d.stand?.length ?? 0;
    c?.list?.forEach((p, k) => add(place, `${place}/${n}/${k < stand ? k : `w${k - stand}`}`, p, d.y ?? 0));
  });

  // ---- the core hears of those who are not where their place is
  let told = -1e9;
  function tell() {
    told = g.t;
    const eye = game.eyeWorld(), near = [];
    for (const {f, far, list} of byPlace.values()) {
      if (dist(f.origin, eye) > far + FAR) continue;
      const e = f.toLocal(eye);
      for (const r of list) {
        const p = r.p, low = (p.duck ?? 0) > 0.5;
        if (p.dead || p.gone || r.spot?.off) continue;
        if (!p.way && !low && Math.hypot(p.x - r.x0, p.z - r.z0) < 0.12) continue;
        const d = Math.hypot(p.x - e[0], r.y + 1 - e[1], p.z - e[2]);
        if (d < FAR) near.push([d, r.key, +p.x.toFixed(2), r.y, +p.z.toFixed(2), +p.yaw.toFixed(2), +(low ? (r.sit ? 0.95 : 1.02) : r.sit ? 1.28 : 1.74 * p.k).toFixed(2)]);
      }
    }
    if (!near.length) return 0;
    near.sort((a, b) => a[0] - b[0]);
    return JSON.parse(core.act(JSON.stringify({kind: 'folk_here', actor_pos: eye, list: near.slice(0, 64).map((o) => o.slice(1))}))).seen ?? 0;
  }

  // ---- what the core says of them
  /** One who walks stops where he is, for a reason: hurt, dead, on the phone. */
  function hold(r, why) {
    const p = r.p;
    r.why.add(why);
    if (p.way) { r.t0 = crowdOf.get(p)?.t ?? 0; r.way = p.way; p.way = null; p.run = false; p.amp = 0; }
  }
  /** No reason is left: he goes on from where he stopped. */
  function free(r, why) {
    const p = r.p;
    r.why.delete(why);
    if (!r.way || r.why.size) return;
    p.at -= ((crowdOf.get(p)?.t ?? 0) - r.t0) / (p.leg + p.rest);
    p.way = r.way; p.amp = 1; r.way = null;
  }
  /** Is there a table before one who sits? */
  function table(r) {
    const f = g.frames[r.place], s = Math.sin(r.p.yaw), c = Math.cos(r.p.yaw), x = r.p.x - s * 0.55, z = r.p.z - c * 0.55;
    const l = f.colliders(x - 0.15, z - 0.15, x + 0.15, z + 0.15) ?? [];
    return l.some((b) => b.type === 'box' && b.max[1] > r.y + 0.6 && b.max[1] < r.y + 0.95 && x > b.min[0] - 0.14 && x < b.max[0] + 0.14 && z > b.min[2] - 0.14 && z < b.max[2] + 0.14);
  }
  const hear = (r, name, gain, far, h = 1) => { const p = g.frames[r.place].toSys([r.p.x, r.y + h, r.p.z]), d = dist(p, game.eyeWorld()); if (d < far) R.sfx(name, {gain: gain * Math.min(1, 7 / Math.max(7, d)), at: p}); };
  function dies(r, w, ago) {
    const p = r.p, low = p.duck ?? 0;
    hold(r, 'dead');
    r.hurt = false; r.why.delete('hurt'); r.why.delete('call'); r.thing = w.body; p.gone = false; p.duck = 0; p.run = false;
    p.x = w.at[0]; p.z = w.at[2]; r.yaw = w.yaw;
    p.dead = w.sit ? (table(r) ? DEAD.slump : DEAD.droop) : w.face ? DEAD.face : DEAD.down;
    // Who sat on the heels has not far to fall; who fell long ago lies.
    p.fall = ago > 2 ? 1 : 0.4 * low;
    if (p.fall >= 1) p.yaw = w.yaw; else { r.land = g.t + (w.sit ? 0.45 : 0.72) * (1 - p.fall * 0.6); hear(r, 'lawHurt', 0.55, 60, 1.5); }
  }
  /** He is there again: well, or somebody else. */
  function stands(r) {
    const p = r.p;
    if (!p.dead && !p.gone) return;
    p.dead = 0; p.gone = false; p.fall = 0; p.duck = 0; r.thing = null; r.land = 0;
    p.yaw = r.yaw0; p.pose = r.pose0;
    if (r.way) free(r, 'dead'); else { r.why.delete('dead'); p.x = r.x0; p.z = r.z0; p.amp = r.amp0; }
  }
  function hurt(r, on) {
    if (on === r.hurt || r.p.dead || r.p.gone) return;
    r.hurt = on;
    if (on) hold(r, 'hurt'); else free(r, 'hurt');
  }
  const who = (r, no) => { if (r.no !== no) { r.no = no; crowdOf.get(r.p)?.redress(r.p, no); } };
  let seen = -1;
  const touched = new Set();
  function sync() {
    if (seen === R.stT) return;
    seen = R.stT;
    const l = R.st.folk?.who ?? [], now = R.st.t ?? 0;
    if (!l.length && !touched.size) return;
    const live = new Set();
    for (const w of l) {
      const r = all.get(w.key);
      if (!r) continue;
      live.add(w.key); touched.add(w.key);
      who(r, w.no ?? 0);
      if (w.dead == null) { stands(r); hurt(r, w.hurt != null); } else if (!w.body) { hold(r, 'dead'); r.p.gone = true; r.thing = null; } else if (!r.p.dead || r.thing !== w.body) dies(r, w, now - w.dead);
    }
    for (const k of touched) if (!live.has(k)) { const r = all.get(k); stands(r); hurt(r, false); who(r, 0); touched.delete(k); }
  }

  // ---- how somebody lies, for the dot and for what is laid out beside him
  const ownerOf = (id) => R.st.folk?.bodies?.find((b) => b[0] === id)?.[1] ?? null;
  /** {feet: system point, to: system direction along the body, sit} of a body; null: unknown. */
  function lying(id) {
    sync();
    const of = ownerOf(id), r = of && all.get(of);
    if (r) {
      const f = g.frames[r.place], s = r.p.dead === DEAD.down ? 1 : -1;
      return {feet: f.toSys([r.p.x, r.y, r.p.z]), to: f.dirToSys([Math.sin(r.yaw) * s, 0, Math.cos(r.yaw) * s]), sit: r.sit};
    }
    if (!of) return null;
    // Somebody of another part: that part draws him.
    const [part, name] = [of.slice(0, of.indexOf(':')), of.slice(of.indexOf(':') + 1)];
    return (part === 'squad' ? R.squads?.people?.lying?.(name) : part === 'guard' ? R.prison?.guards?.lying?.(name) : part === 'npc' ? R.W?.fight?.lying?.(name) : part === 'aid' ? R.aid?.lying?.() : part === 'road' ? R.calls?.lying(name) : part === 'out' ? R.calls?.lying(of) : null) ?? null;
  }

  // ---- nobody walks through those of the district
  const out = [];
  R.ground.addColliders((x0, z0, x1, z1, f) => {
    const l = byPlace.get(f.id), b = g.body.pos;
    if (!l || !l.list[0].spot) return null;
    out.length = 0;
    for (const r of l.list) {
      const {x, z} = r.p, y = r.spot ? r.spot.spot.pos[1] : 1e9;
      if (r.p.dead || r.p.gone || x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1) continue;
      // One who is in it already gets out.
      if (g.frame === f && Math.abs(x - b[0]) < 0.52 && Math.abs(z - b[2]) < 0.52 && Math.abs(y - b[1]) < 2) continue;
      const w = r.sit ? 0.2 : 0.22;
      out.push({type: 'box', min: [x - w, y, z - w], max: [x + w, y + (r.sit ? 1.3 : 1.78), z + w], id: 'folk'});
    }
    return out;
  });

  const road = createCarSense(R, {byPlace, hold, free});
  const at = (place, x, z, look, hint = 0) => ({place, x, z, look, hint});
  return {
    all, add, tell, lying, sync, hold, free, road,
    find: (key, id = null) => all.get(id == null ? key : `${key}/${id}`) ?? all.get(id) ?? null,
    step(dt) {
      sync();
      road.step(dt);
      const h = R.hands?.held?.();
      if ((ARMED.has(h?.kind) || R.vehicles?.riding) && g.t - told > EACH) tell();
      if (!touched.size) return;
      for (const k of touched) {
        const r = all.get(k), p = r.p;
        if (r.hurt) p.duck = Math.min(1, (p.duck ?? 0) + dt * 6);
        if (p.dead && p.fall < 1) p.yaw += wrap(r.yaw - p.yaw) * Math.min(1, dt * 7); else if (p.dead) p.yaw = r.yaw;
        if (r.land && g.t > r.land) { r.land = 0; hear(r, 'folk_fall', r.sit ? 0.4 : 0.75, 40, 0.2); }
      }
    },
    fact(f) {
      const d = f.data;
      if (f.kind !== 'person_hit' && f.kind !== 'person_down') return;
      if (d.at) R.dust?.emit({p: d.at, v: [0, 0, 0], n: 7, spread: 0.7, size: 0.05, life: 0.5});
      if (f.kind === 'person_hit') { const r = all.get(d.key); if (r) hear(r, 'lawHurt', 0.6, 60, 1.4); }
    },
    jumps: [
      {id: 'folk_hall', label: 'Люди: карабин в руках в зале «Перевала»', group: 'district', scenario: 'folk', stage: 'hall', at: at('hub', -59.4, -16.2, [-61.2, 1.5, -20.2])},
      {id: 'folk_body', label: 'Люди: тело в раздевалке «Перевала», обыск', group: 'district', scenario: 'folk', stage: 'body', at: at('hub', -70.6, -18.0, [-70.7, 0.2, -16.4])},
      {id: 'folk_court', label: 'Люди: двор города, толпа', group: 'district', scenario: 'folk', stage: 'court', at: at('city', 39.6, -38.6, [42.1, 21.5, -35.9], 20)},
    ],
  };
}
