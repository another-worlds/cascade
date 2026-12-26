// The district «Купол» on the page (GAMEPLAY.md): one hub over its parts.
// It reads the core's fixed part once (`region()`), the changing part about
// five times a second (`region_state()`), sends every action with the eyes'
// position (BODY-2) and gives each part the same few helpers. The parts draw
// and take keys; what they show is always what the core said.
import * as THREE from 'three';
import {add, sub, mad, dot, len, dist, qrot, qunrot, D2R} from '../game/math.mjs';
import {createGeo} from './geo.mjs';
import {createScreens} from './screens.mjs';
import {createGround} from './ground.mjs';
import {createDust} from './dust.mjs';
import {createRoads} from './roads.mjs';
import {createVehicles} from './vehicles.mjs';
import {createHands} from './hands.mjs';
import {createFree} from './hands/free.mjs';
import {createRest} from './rest.mjs';
import {createSeats} from './seats.mjs';
import {createVending} from './vending.mjs';
import {createDaily} from './daily.mjs';
import {createAboard} from './aboard.mjs';
import {createLean} from './lean.mjs';
import {createFolk} from './folk.mjs';
import {createNet} from './net.mjs';
import {createPiles} from './net/piles.mjs';
import {createTare} from './tare.mjs';
import {createLabour} from './labour.mjs';
import {createShift} from './shift.mjs';
import {createForge} from './forge.mjs';
import {createArms} from './arms.mjs';
import {createShops} from './shops.mjs';
import {createStores} from './stores.mjs';
import {createGunkit} from './gunkit.mjs';
import {createDiag} from './diag.mjs';
import {createCabin} from './cabin.mjs';
import {createLaw} from './law.mjs';
import {createWatch} from './watch.mjs';
import {createPrison} from './prison.mjs';
import {createSquads} from './squads.mjs';
import {createStory} from './story.mjs';
import {createHelper} from './helper.mjs';
import {createAid} from './aid.mjs';
import {createBay} from './bay.mjs';
import {createFell} from './fell.mjs';
import {createCalls} from './calls.mjs';
import {severOf, severLink} from './sever.mjs';
import {troubleLink} from './trouble.mjs';
import {createCrew} from './crew.mjs';
import {createPlaceSounds} from './place-sounds.mjs';
import {createLocks} from './locks.mjs';
import {JUMPS as VIEWS} from './look2.mjs';
import {JUMPS as HALLS, dark as DARK_ROOMS} from './air.mjs';

/** `pause(words)`: before each part, so the page answers while the world is being made (main.mjs). */
export async function createRegion({core, game, view, devices, work, places, pause}) {
  const g = game.g;
  const data = JSON.parse(core.region());
  if (!data) return null;
  const R = {
    core, game, view, devices, g, places, W: work.W, work, data, st: JSON.parse(core.region_state()), stT: -1,
    screens: null, parts: [], log: [],
  };
  R.geo = createGeo(places.settlement.frame, view.moon);

  // ---- helpers of the parts
  R.toast = (a, b = '', s = 3) => game.toast(a, b, s);
  R.sfx = (name, o) => R.W.sfx?.(name, o);
  R.refresh = () => { R.st = JSON.parse(core.region_state()); R.stT = g.t; };
  /** The world's own time now: the page's clock does not know what the core has lived through alone. */
  R.now = () => (R.st.t ?? 0) + Math.max(0, Math.min(1, g.t - R.stT));
  /** Send an action to the core, the eyes as its executor. `target` (system point) and `reach` go to the bot's log. */
  R.act = (kind, extra = {}, target = null, reach = 2.5, {quiet = false} = {}) => {
    const eye = game.eyeWorld();
    const r = JSON.parse(core.act(JSON.stringify({kind, actor_pos: eye, ...extra})));
    R.refresh(); R.W.refresh();
    R.log.push({t: +g.t.toFixed(2), kind, ok: !!r.ok, reason: r.reason ?? null, d: target ? +dist(eye, target).toFixed(3) : null, reach});
    if (R.log.length > 3000) R.log.shift();
    if (!r.ok && r.reason && !quiet) R.toast(r.reason[0].toUpperCase() + r.reason.slice(1));
    return r;
  };
  R.frameOf = (place) => g.frames[place];
  R.wallet = () => R.W.st.wallet ?? 0;
  /** Every spot of a kind with its system position: [{place, spot, sys}]. */
  const spotCache = new Map();
  R.spots = (kind) => {
    if (!spotCache.has(kind)) {
      const out = [];
      for (const [id, P] of Object.entries(places)) {
        for (const s of P?.spots ?? []) if (s.kind === kind) out.push({place: id, spot: s, sys: g.frames[id].toSys(s.pos)});
      }
      spotCache.set(kind, out);
    }
    return spotCache.get(kind);
  };
  R.spot = (place, id) => { const s = places[place]?.spots?.find((x) => x.id === id); return s ? {place, spot: s, sys: g.frames[place].toSys(s.pos)} : null; };
  /** The eyes and the way they look (system frame). */
  R.free = createFree(R);
  R.eyeDir = () => {
    const cam = game.camera();
    const d = R.free.ray(cam.q) ?? new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q); // the free mouse of a knee: the dot is not in the middle
    return {eye: cam.eye, dir: [d.x, d.y, d.z]};
  };
  /**
   * What the dot is on: the nearest of `cands` ({p: system point, r: its
   * radius, reach}) whose centre is within r (and 4° more) of the ray. Parts
   * whose things can be close to each other name themselves (`who`): then the
   * nearer of their finds has the key and the line of the visor (`R.mine`), not
   * the part that happens to be asked first.
   */
  const claims = new Map();
  R.mine = (who) => { const own = claims.get(who); return own == null || [...claims.values()].every((s) => s >= own); };
  R.claim = (who, score) => claims.set(who, score);
  R.gaze = (cands, who = null) => {
    const {eye, dir} = R.eyeDir();
    let best = null;
    for (const c of cands) {
      const v = sub(c.p, eye);
      const L = len(v);
      if (L > (c.reach ?? 2.5) + 0.05) continue;
      const along = dot(v, dir);
      if (along < 0.05) continue;
      const perp = dist(c.p, mad(eye, dir, along));
      const over = perp - c.r;
      if (over > along * Math.tan(4 * D2R)) continue;
      // Straight on the thing counts for more than beside it.
      const score = along + Math.max(0, perp) * 1.5 + (c.bias ?? 0);
      if (!best || score < best.score) best = {...c, along, d: L, score};
    }
    if (who && best) claims.set(who, best.score);
    return best;
  };

  // ---- holding E: one hold at a time, filled by time
  const hold = {id: null, t: 0, need: 1, run: null, tap: null, done: false, keep: null};
  R.holdState = hold;
  /** Start holding E on `id` for `need` seconds, then `run()`; a short press runs `tap()`. `keep()` must stay true. */
  R.hold = (id, need, run, {tap = null, keep = null} = {}) => { Object.assign(hold, {id, need, run, tap, keep, t: 0, done: false}); g.toast = null; return true; };
  R.holdK = (id) => (hold.id === id && !hold.done ? Math.min(1, hold.t / hold.need) : 0);
  /** Ten small squares for the visor's second line. */
  R.squares = (k) => `${'■'.repeat(Math.round(k * 10))}${'□'.repeat(10 - Math.round(k * 10))}`;
  function stepHold(dt) {
    if (!hold.id) return;
    if (!g.keys.has('KeyE')) { if (!hold.done && hold.t < 0.35) hold.tap?.(); hold.id = null; return; }
    if (hold.done) return;
    if (hold.keep && !hold.keep()) { hold.id = null; return; }
    hold.t += dt;
    if (hold.t >= hold.need) { hold.done = true; hold.run?.(); }
  }

  // ---- the parts; after each the card gets the programs of what is new (game/prepare.mjs)
  R.pause = pause; // a long part has a pause or two inside (`await R.pause?.()`)
  const part = async (name, words, make) => { await pause?.(words); R[name] = await make(R); view.prepare?.(); };
  R.screens = createScreens(R);
  R.screen = R.screens.add;
  await part('ground', 'Дороги', createGround);
  R.dust = createDust(R);
  R.roads = createRoads(R);
  await part('vehicles', 'Машины', createVehicles);
  await part('hands', 'Вещи', createHands);
  R.rest = createRest(R);
  R.rest.bind?.();
  R.seats = createSeats(R);
  R.vending = createVending(R);
  await part('daily', 'Быт', createDaily);
  // The air of a room goes dark with its light.
  if (R.daily) DARK_ROOMS.of = (id) => { const out = [], place = id.split(':')[0]; for (const r of R.daily.rooms.values()) if (r.k > 0.002 && r.place === place) out.push(r); return out; };
  R.lean = createLean(R);
  R.aboard = createAboard(R);
  R.folk = createFolk(R);
  R.net = createNet(R);
  R.piles = createPiles(R);
  await part('tare', 'Контейнеры', createTare);
  await part('labour', 'Забои и печи', createLabour);
  await part('shift', 'Сортировка', createShift);
  R.forge = createForge(R);
  await pause?.();
  R.arms = createArms(R);
  R.stores = createStores(R);
  R.gunkit = createGunkit(R);
  R.diag = createDiag(R);
  R.cabin = createCabin(R);
  await part('shops', 'Лавки', createShops);
  R.law = createLaw(R);
  R.watch = createWatch(R);
  await part('prison', 'Каторга «Тишина»', createPrison);
  await part('squads', 'Люди', createSquads);
  R.story = createStory(R);
  R.helper = createHelper(R);
  R.aid = createAid(R);
  R.bay = createBay(R);
  R.fell = createFell(R);
  R.calls = createCalls(R);
  R.sever = severOf(R); severLink(R); troubleLink(R);
  R.crew = createCrew(R);
  await part('locks', 'Шлюзы', createLocks);
  R.air = createPlaceSounds(R);
  // Keys go through the parts in this order, prompts too.
  R.parts = [R.screens, R.diag, R.cabin, R.vehicles, R.prison, R.law, R.folk, R.watch, R.squads, R.gunkit, R.arms, R.shops, R.forge, R.shift, R.labour, R.rest, R.seats, R.vending, R.hands, R.stores, R.daily, R.aboard, R.net, R.piles, R.tare, R.lean, R.helper, R.aid, R.bay, R.fell, R.calls, R.crew, R.story, R.roads, R.ground, R.locks, R.air, R.diag.last];
  // The parts' own starts for the debugger (GAMEPLAY.md, `jumps`).
  R.jumpList = () => [...R.parts.flatMap((p) => (typeof p?.jumps === 'function' ? p.jumps() : p?.jumps) ?? []), ...VIEWS, ...HALLS];
  /** What is under the feet there, for the footsteps: null when it is not ours. */
  R.surface = (place, pos) => {
    if (g.frame.kind === 'ground') return 'dust';
    const P = places[place];
    if (!P?.region) return null;
    const own = view.built[place]?.underfoot?.(pos); // a rug, a wooden floor (look2.mjs)
    if (own) return own;
    for (const z of P.zones ?? []) if (z.kind === 'air' && pos.every((v, i) => v > z.min[i] - 0.4 && v < z.max[i] + 0.4)) return 'metal';
    return pos[1] > 0.12 ? 'concrete' : 'dust';
  };
  // A part with `ahead` is asked before the others: a wheel to change is smaller than the door above it.
  const asked = [...R.parts].sort((a, b) => (b?.ahead ?? 0) - (a?.ahead ?? 0));
  /** The line of the first part that has one. */
  const line = () => { if (R.arms?.throws?.busy) { const v = R.arms.prompt(); if (v) return v; } for (const p of asked) { const v = p?.prompt?.(); if (v) { R.asker = p; R.askedT = g.t; return v; } } R.asker = null; return null; };
  const first = (fn, ...a) => { for (const p of asked) { const v = p?.[fn]?.(...a); if (v) return v; } return null; };

  /** Tell the core where the person is (needs, law, fights). */
  function report() {
    const e = game.eyeWorld();
    const mode = g.seated ? 1 : g.pose?.kind === 'ride' ? 2 : g.pose?.kind === 'lie' ? 4 : g.pose?.kind === 'lean' ? 5 : g.pose ? 3 : 0;
    const run = mode === 0 && (g.keys.has('ShiftLeft') || g.running) && Math.hypot(g.body.vel[0], g.body.vel[2]) > 2.5 ? 1 : 0;
    core.set_person(new Float64Array([e[0], e[1], e[2], mode, run, g.body.crouch ? 1 : 0, g.frame === g.shipFrame ? 1 : 0, ...(game.tram?.platform() ?? [])]));
  }

  return Object.assign(R, {
    /** Before the core's step: the driver's input. */
    before(dt) { R.vehicles.before?.(dt); },
    step(dt) {
      report();
      if (g.t - R.stT > 0.2 || g.t < R.stT) R.refresh();
      claims.clear();
      for (const p of R.parts) p?.step?.(dt);
      stepHold(dt);
    },
    draw(eye, camQ, dt) { for (const p of R.parts) p?.draw?.(eye, camQ, dt); R.animate(dt); },
    animate(dt) { for (const p of R.parts) p?.animate?.(dt); },
    press(code) { const c = R.free.press(code); return c === true || !!first('press', c ?? code); },
    release(code) { const c = R.free.release(code) ?? code; for (const p of R.parts) p?.release?.(c); },
    wheel(d) { return !!first('wheel', d); },
    /** The line for the visor, asked in the same order as the key: what is written is what E does. */
    prompt() { const v = line(); const h = R.free.hint; return !h ? v : !v ? [h, ''] : [v[0], v[1] ? `${v[1]} · ${h}` : h]; },
    /** A new fact of the core, for every part that listens (`fact(f)`). */
    fact(f) { for (const p of R.parts) p?.fact?.(f); },
    /** The sound's director asks each frame: a part sets continuous voices in T (`voices(T, ear)`). */
    voices(T, ear) { for (const p of R.parts) p?.voices?.(T, ear); },
    helpers: {add, sub, qrot, qunrot},
  });
}
