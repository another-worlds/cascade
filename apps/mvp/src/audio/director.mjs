// What sounds now: each frame the director reads the game (the body, its
// frame and room, the ship, the quantum phase, the apartment, the city's
// train and traffic, work) and sets the continuous voices' targets, and
// fires one-shots on changes (a step, a door, the jump). It runs with or
// without an audio engine: without one (headless, ?fixed=1, before the first
// click) it still keeps the table of voices and events that
// window.__mvp.audio() shows, so checks see what would play.
//
// Sound design as Star Citizen's (decided by the agent, Лёша не смотрел):
// the city a low wind-and-drone bed with far clanks; rooms muffle it; the
// lift's glass car lets it in as it falls; the ship powers up when the pilot
// sits; the quantum drive spools 7 s, ticks through calibration, booms.
import {VOICES} from './voices.mjs';
import {SHOTS} from './shots.mjs';
import {Voice} from './engine.mjs';
import {MODE} from '../game/frames.mjs';
import {sub, qrot, qunrot, dist, clamp} from '../game/math.mjs';
import QUARTER from '../../models/quarter.json';

/** Surfaces under the feet (footsteps), by place and room kind. */
const SURFACE = {
  city: {apartment: 'wood', home_corridor: 'carpet', home_lobby: 'grate', hall: 'grate', passage: 'grate', works: 'grate', _: 'grate'},
  station: {hab: 'carpet', hall: 'metal', corridor: 'metal', storage: 'metal', hangar: 'grate', _: 'grate'},
  belt_station: {hab: 'carpet', hall: 'metal', refinery: 'metal', workshop: 'metal', hangar: 'grate', _: 'grate'},
  settlement: {_: 'dust', refinery: 'metal', workshop: 'metal', hangar: 'concrete', hangar_rec: 'concrete'},
  outpost: {_: 'dust', outpost_room: 'metal'},
};
/** Reverb sends (room, hall) by place and room kind. */
const VERB = {
  city: {apartment: [0.14, 0], home_corridor: [0.22, 0], home_lobby: [0.16, 0.06], hall: [0.08, 0.26], passage: [0.2, 0.05], works: [0.08, 0.3], lift: [0.05, 0.06], car: [0.12, 0], _: [0.02, 0.14]},
  station: {hab: [0.12, 0], corridor: [0.25, 0.02], hall: [0.1, 0.24], hangar: [0.04, 0.36], storage: [0.18, 0.05], works: [0.06, 0.2], car: [0.12, 0], _: [0.03, 0.26]},
  belt_station: {hab: [0.12, 0], hall: [0.1, 0.24], refinery: [0.12, 0.2], workshop: [0.16, 0.08], hangar: [0.04, 0.36], intake: [0.02, 0.3], _: [0.03, 0.26]},
  settlement: {refinery: [0.12, 0.2], workshop: [0.16, 0.08], hangar: [0.04, 0.3], hangar_rec: [0.04, 0.3], _: [0.02, 0.04]},
  outpost: {outpost_room: [0.2, 0.02], _: [0.01, 0.03]},
};

export function createDirector({game, work, view, home, tram, hints, devices, places}) {
  const g = game.g;
  const W = work?.W;
  let eng = null;
  const sets = new WeakMap(); // engine → Map(name → Voice)
  const targets = {};
  const events = [];
  // A small seeded random (repeatable runs).
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const city = places.city;
  const vents = (city?.decor ?? []).find((d) => d.kind === 'steam');
  const cityLive = view.built.city?.group?.userData?.sound ?? null;
  const roomsOf = Object.fromEntries(Object.entries(places).filter(([, P]) => P?.rooms).map(([id, P]) => [id, P.rooms]));

  const st = {
    frameId: null, foot: null, stride: 0, nStep: 0, air: 0, grounded: true,
    anim: null, seated: false, powerK: 0, sitT: -1e9,
    mode: null, speed: 0, sel: -1, qtMode: false, coupled: true, gear: 1, gearTarget: 1,
    nextTick: 0, nextWarn: 0, rcsIn: 0, lastPuff: -1e9,
    parts: null, wristOpen: false, wristPage: 0, hintRows: 0, nudge: null,
    lift: null, door: 0, coffee: null, woke: false, trainDoors: {}, trainSaid: '',
    nextClank: 6, nextPa: -1, nextAnn: 20, inHall: false,
    mOn: false, pingT: null, power: null, firing: false, beam: null, collecting: null,
    hails: new Set(), bolts: new Set(), facts: [],
    prevD: {}, pitch: {},
    termLevel: 0, place: null, room: null, surface: null, verb: [0, 0], lastVerb: null,
  };

  // Facts of the core (work/index.mjs calls this for each new one).
  if (W) {
    W.onFact = (f) => { st.facts.push(f); if (st.facts.length > 64) st.facts.shift(); };
    W.sfx = (name, o = {}) => fire(name, o);
  }

  function voicesOf(e) {
    let m = sets.get(e);
    if (!m) { m = new Map(); for (const [k, def] of Object.entries(VOICES)) m.set(k, new Voice(e, k, def)); sets.set(e, m); }
    return m;
  }

  /** Play a one-shot now (or after o.delay s) and log it. */
  function fire(name, o = {}) {
    if (o.at && !o.pos) o = {...o, pos: toEar(o.at)};
    events.push({name, t: +g.t.toFixed(3), gain: +(o.gain ?? 1).toFixed(3), ...(o.kind ? {kind: o.kind} : {}), ...(o.surface ? {surface: o.surface} : {})});
    if (events.length > 80) events.shift();
    if (!eng || !SHOTS[name]) return;
    try { SHOTS[name](eng, eng.ac.currentTime + (o.delay ?? 0), o); } catch (err) { st.err = String(err); }
  }

  // ---- the listener
  let cq = [1, 0, 0, 0], eye = [0, 0, 0];
  const toEar = (p) => qunrot(cq, sub(p, eye));
  const shipPt = (local) => { const S = game.ship; const r = qrot(S.q, local); return [S.pos[0] + r[0], S.pos[1] + r[1], S.pos[2] + r[2]]; };
  /** Fall-off of a source with a reference distance and a cut at `far`. */
  const fall = (d, ref, far, p = 1.2) => (d > far ? 0 : Math.pow(ref / Math.max(ref, d), p) * clamp((far - d) / (far * 0.25), 0, 1));
  /** A Doppler-ish pitch for a moving source (by its range rate), smoothed. */
  function doppler(key, d, dt) {
    const prev = st.prevD[key];
    st.prevD[key] = d;
    if (prev == null || dt <= 0) return st.pitch[key] ?? 1;
    const vr = clamp((d - prev) / dt, -120, 120);
    const want = clamp(343 / (343 + vr), 0.75, 1.3);
    const p = (st.pitch[key] ?? 1) + (want - (st.pitch[key] ?? 1)) * Math.min(1, dt * 6);
    st.pitch[key] = p;
    return p;
  }

  function roomAt(placeId, p) {
    for (const r of roomsOf[placeId] ?? []) {
      if (p[0] >= r.min[0] - 0.2 && p[0] <= r.max[0] + 0.2 && p[1] >= r.min[1] - 0.5 && p[1] <= r.max[1] + 0.2 && p[2] >= r.min[2] - 0.2 && p[2] <= r.max[2] + 0.2) return r.kind;
    }
    return null;
  }

  function update(dt) {
    const S = game.ship;
    const cam = game.camera();
    eye = cam.eye; cq = [cam.q.w, cam.q.x, cam.q.y, cam.q.z];
    for (const k of Object.keys(targets)) delete targets[k];
    const T = targets;
    const f = g.frame;
    const seated = g.seated;
    const anim = g.anim?.kind ?? null;
    const inShip = f === g.shipFrame || seated || anim === 'sit' || anim === 'stand';
    const landedAt = S.mode === MODE.landed && S.landedPlace >= 0 ? g.order?.[S.landedPlace] : null;
    // A wagon of the line (tram.mjs) is a frame of its own that knows its place.
    const place = f.kind === 'place' ? f.id : f === g.shipFrame ? landedAt : f.place ?? null;
    const eyeL = f.kind === 'place' || f.place ? game.eyeLocal() : null;
    const inCar = !!home?.inCar?.();
    let room = eyeL ? roomAt(f.id, eyeL) : null;
    if (inCar) room = 'lift';
    if (f.id === 'tram') room = 'car';
    st.place = place; st.room = inShip ? (seated ? 'cockpit' : 'ship') : room;

    // ---- the place's reverb
    let verb = [0, 0];
    if (inShip) verb = seated ? [0.04, 0] : [0.12, 0];
    else if (place && VERB[place]) verb = VERB[place][room] ?? VERB[place]._;
    else if (place) verb = W?.region?.air?.verb(place, room) ?? verb;
    st.verb = verb;
    if (eng) {
      const key = verb.join(',');
      if (key !== st.lastVerb) { st.lastVerb = key; eng.setReverb(verb[0], verb[1]); }
      eng.levels();
    }

    // ---- the city bed and what muffles it
    let cityK = 0, cityLp = 6000;
    const nearCity = city && dist(S.pos, g.frames.city.origin) < 12_000;
    if (place === 'city' && !inShip) {
      if (room === 'apartment') { cityK = 0.35; cityLp = 380; }
      else if (room === 'home_corridor') { cityK = 0.2; cityLp = 260; }
      else if (room === 'lift') {
        const L = home?.st?.lift;
        const h = L ? clamp((L.y - 20) / 120, 0, 1) : 0;
        cityK = 0.55 + 0.45 * (1 - h); cityLp = 1300 + 4700 * (1 - h) ** 1.5;
      } else if (room === 'car') {
        const o = tram?.st.trains[tram.st.train]?.doors ?? 0;
        cityK = 0.32 + 0.4 * o; cityLp = 480 + 2600 * o;
      } else if (room === 'home_lobby') { cityK = 0.35; cityLp = 650; }
      else if (room === 'hall') { cityK = 0.3; cityLp = 900; }
      // Inside the machine the city is a low hum in the walls; the court has a slit to the sky.
      else if (room === 'passage') { cityK = 0.35; cityLp = 520; }
      else if (room === 'works') { cityK = 0.55; cityLp = 1100; }
      else { cityK = 1; cityLp = 6000; }
    } else if (inShip && nearCity && S.altitude < 3000) {
      const stairOpen = view.ship.state.stair ?? 0;
      cityK = (seated ? 0.28 : 0.3 + 0.25 * stairOpen) * clamp(1 - S.altitude / 2500, 0, 1);
      cityLp = seated ? 420 : 500 + 900 * stairOpen;
    }
    st.cityK = cityK;
    if (cityK > 0) T.city = {gain: 0.16 * cityK, lp: cityLp, tc: 0.4};
    if (place === 'city' && !inShip) {
      if (room === 'apartment') T.room = {gain: 0.05};
      else if (room === 'home_corridor') T.room = {gain: 0.035};
      else if (room === 'home_lobby') T.room = {gain: 0.025};
      if (room === 'hall') T.hall = {gain: 0.06, tc: 0.6};
      else if (room === 'works') T.hall = {gain: 0.045, tc: 0.6};
      else if (room === 'passage') T.room = {gain: 0.04};
    }
    // Far industrial clanks over the walls (city, outdoors or in the glass lift).
    if (place === 'city' && cityK >= 0.5 && g.t >= st.nextClank) {
      const a = rnd() * Math.PI * 2;
      const fpos = toEarDir([Math.cos(a), 0.15, Math.sin(a)]);
      fire('clank', {gain: (0.06 + 0.05 * rnd()) * cityK, pos: fpos, wet: 0.6, bus: 'amb', f: [95, 140, 180, 230][Math.floor(rnd() * 4)]});
      st.nextClank = g.t + 5 + 7 * rnd();
    }
    if (g.t < st.nextClank - 20) st.nextClank = g.t + 4; // time went back (a debug jump)
    // The spaceport's PA chime and a muffled announcement.
    const inHall = place === 'city' && room === 'hall' && !inShip;
    if (inHall && !st.inHall) st.nextPa = g.t + 2.5;
    st.inHall = inHall;
    if (inHall && st.nextPa > 0 && g.t >= st.nextPa) {
      fire('pa', {gain: 0.32, wet: 0.45, bus: 'amb'});
      fire('announce', {gain: 0.2, wet: 0.6, bus: 'amb', delay: 2.2});
      st.nextPa = g.t + 40 + 15 * rnd();
    }

    // ---- stations and the settlement
    if ((place === 'station' || place === 'belt_station') && !(seated && S.mode !== MODE.landed)) {
      const k = inShip ? 0.45 : 1;
      T.station = {gain: 0.11 * k * (place === 'belt_station' ? 0.85 : f.kind !== 'ship' && g.frames.station.toLocal(eye)[1] < -150 ? 0.3 : 1), tc: 0.6};
      if (room === 'hangar' || (inShip && landedAt && landedAt !== 'station')) T.hangar = {gain: (place === 'belt_station' ? 0.12 : 0.09) * k, tc: 0.6};
      if (g.t >= st.nextAnn) {
        if (!inShip) { fire('pa', {gain: 0.25, wet: 0.6, bus: 'amb'}); fire('announce', {gain: 0.16, wet: 0.7, bus: 'amb', delay: 2.2}); }
        st.nextAnn = g.t + 35 + 25 * rnd();
      }
    }
    if (g.t < st.nextAnn - 80) st.nextAnn = g.t + 15;
    if (place === 'settlement' && !(seated && S.mode !== MODE.landed)) T.settle = {gain: (room ? 0.1 : 0.05) * (inShip ? 0.5 : 1), tc: 0.6};

    // ---- the port: a steam vent, the train, the traffic
    if (place === 'city' && cityK > 0) {
      const cf = g.frames.city;
      if (vents && !inShip) {
        let best = null, bd = Infinity;
        // The leaks of steam in the port's rooms hiss too (stage 9).
        const leaks = (view.built.city?.anchors?.kits ?? []).flatMap((k) => k.jets ?? []);
        for (const [x, y, z] of leaks.length ? vents.list.concat(leaks) : vents.list) { const p = cf.toSys([x, y + 0.3, z]); const d = dist(p, eye); if (d < bd) { bd = d; best = p; } }
        const k = clamp(1 - bd / 28, 0, 1) ** 1.5;
        if (k > 0) T.vent = {gain: 0.13 * k * cityK, pos: toEar(best), lp: cityLp, d: +bd.toFixed(1)};
      }
      const tr = cityLive?.train;
      if (tr) {
        const p = cf.toSys([tr.x, tr.y, tr.z]);
        const d = dist(p, eye);
        const sp = clamp(Math.abs(tr.v) / 24, 0, 1);
        const k = fall(d, 18, 900, 1.25) * (0.25 + 0.75 * sp) * cityK;
        const pit = doppler('train', d, dt);
        if (k > 1e-4) T.train = {gain: 0.32 * k, pos: toEar(p), pitch: pit, speed: sp, lp: Math.min(cityLp, 300 + 6000 * Math.min(1, 50 / Math.max(50, d))), d: Math.round(d)};
      }
      const tf = cityLive?.traffic;
      if (tf) {
        const lp = cf.toLocal(eye);
        const n = tf.pos.length / 3;
        let i1 = -1, d1 = Infinity, i2 = -1, d2 = Infinity;
        for (let i = 0; i < n; i++) {
          const dx = tf.pos[i * 3] - lp[0], dy = tf.pos[i * 3 + 1] - lp[1], dz = tf.pos[i * 3 + 2] - lp[2];
          const d = Math.hypot(dx, dy, dz);
          if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; }
        }
        [[i1, d1, 'car'], [i2, d2, 'car2']].forEach(([i, d, key]) => {
          if (i < 0) return;
          if (st[key + 'Id'] !== i) { st[key + 'Id'] = i; delete st.prevD[key]; }
          const k = fall(d, 45, 900, 1.35) * cityK;
          const pit = doppler(key, d, dt);
          if (k > 1e-4) T[key] = {gain: 0.2 * k, pos: toEar(cf.toSys([tf.pos[i * 3], tf.pos[i * 3 + 1], tf.pos[i * 3 + 2]])), pitch: pit, lp: Math.min(cityLp, 600 + 6000 * Math.min(1, 80 / Math.max(80, d))), d: Math.round(d)};
        });
      }
    }

    // ---- the line of the place: «Кольцо 1» of the city, «Виток» of the station (tram.mjs)
    if (!inShip && (place === 'station' || (place === 'city' && cityK > 0))) {
      const cf = g.frames[place], ride = tram?.of(place), airK = place === 'city' ? cityK : 1, airLp = place === 'city' ? cityLp : 6000;
      // Inside a wagon its own hum, outside the nearest train.
      if (ride?.st.trains.length) {
        const V = ride.line, top = 72;
        if (room === 'car') {
          const q = ride.st.trains[ride.st.train], sp = clamp(q.v / top, 0, 1);
          T.tram = {gain: 0.05 + 0.17 * sp, speed: sp, lp: 1400 + 2200 * sp};
        } else {
          let best = null, bd = Infinity;
          for (const q of ride.st.trains) { const p = cf.toSys(V.pose(q.s).p), d = dist(p, eye); if (d < bd) { bd = d; best = {q, p}; } }
          const sp = clamp(best.q.v / top, 0, 1), k = fall(bd, 10, 500, 1.2) * (0.12 + 0.88 * sp) * airK, pit = doppler('tram', bd, dt);
          if (k > 1e-4) T.tramPass = {gain: 0.4 * k, pos: toEar(best.p), pitch: pit, speed: sp, lp: Math.min(airLp, 400 + 5200 * Math.min(1, 40 / Math.max(40, bd))), d: Math.round(bd)};
        }
        // The doors and the words at the stop one stands at or rides to.
        const mine = room === 'car' ? ride.st.trains[ride.st.train] : null;
        for (const s of V.stops) {
          const p = cf.toSys([s.origin[0], s.origin[1] + 2, s.origin[2]]), here = mine ? mine.stop === s.i : dist(p, eye) < 32;
          const c = mine && here ? mine : ride.st.trains.find((q) => q.stop === s.i), open = c ? (c.doors > 0.02 ? (c.left < 3 ? 2 : 1) : 0) : 0, was = st.trainDoors[s.i];
          if (here && was !== undefined && was !== open) {
            const pos = mine ? null : toEar(p);
            if (open === 1) { fire('chime', {gain: 0.3, wet: 0.3, pos}); fire('door', {gain: 0.4, dur: 0.9, pos}); }
            if (open === 2) fire('chime', {gain: 0.35, wet: 0.3, pos});
            if (open === 0 && was) fire('clunk', {gain: 0.3, pos});
          }
          st.trainDoors[s.i] = here ? open : undefined;
        }
        if (mine && ride.st.said !== st.trainSaid && !ride.st.said.startsWith('at')) { fire('pa', {gain: 0.2, wet: 0.15, bus: 'amb'}); fire('announce', {gain: 0.13, wet: 0.2, bus: 'amb', delay: 1.6}); }
        st.trainSaid = mine ? ride.st.said : '';
      }
    }

    // ---- the night city in the station's ring: its air, the crowd in its rooms, the music of the bar
    const inRing = place === 'station' && !inShip && g.frames.station.toLocal(eye)[1] < -150;
    if (inRing) {
      const car = room === 'car', shut = car || room === 'hall', doors = car ? tram?.st.trains[tram.st.train]?.doors ?? 0 : 0;
      T.city = {gain: car ? 0.05 + 0.06 * doors : shut ? 0.075 : 0.13, lp: car ? 500 + 2600 * doors : shut ? 900 : 5200, tc: 0.5};
      if (!car) T.hall = {gain: room === 'hall' ? 0.055 : 0.03, tc: 0.6};
      const p = g.frames.station.toSys(QUARTER.at.map((v, i) => v + [-12, 1.6, -20][i])), d = dist(p, eye), k = fall(d, 5, 60, 1.1) * (car ? 0.2 : 1), l = eyeL && !car ? sub(eyeL, QUARTER.at) : [0, 0, 0], inBar = l[0] > -14.6 && l[0] < -4 && l[2] > -25.2 && l[2] < -14.8;
      if (k > 0.004) T.club = {gain: (inBar ? 0.2 : 0.24) * k, pos: toEar(p), lp: inBar ? 5200 : 320 + 500 * k, d: +d.toFixed(1)};
    }

    // ---- the apartment: wake, coffee, door, the lift
    if (home?.st) {
      const H = home.st;
      const cf = g.frames.city;
      const hd = places.city.home;
      if (anim === 'wake' && !g.anim.hold && !st.woke) { st.woke = true; fire('rustle', {gain: 0.5}); }
      if (st.coffee != null && H.coffee !== st.coffee) {
        const p = toEar(cf.toSys(hd.coffee));
        if (H.coffee === 'brewing') fire('coffee', {gain: 0.75, pos: p});
        if (H.coffee === 'drunk') fire('clink', {gain: 0.6, pos: p});
      }
      st.coffee = H.coffee;
      if (H.doorTarget !== st.door) {
        const dp = cf.toSys([(hd.door.min[0] + hd.door.max[0]) / 2, hd.fy + 1.2, (hd.door.min[2] + hd.door.max[2]) / 2]);
        const k = fall(dist(dp, eye), 3, 40);
        if (k > 0.01) fire('door', {gain: 0.55 * k, pos: toEar(dp), dur: 0.8});
        st.door = H.doorTarget;
      }
      const L = H.lift;
      const car = hd.lift?.car;
      if (L && car) {
        const cp = cf.toSys([(car[0] + car[2]) / 2, L.y + 1.3, (car[1] + car[3]) / 2]);
        const k = inCar ? 1 : fall(dist(cp, eye), 4, 60);
        if (L.phase === 'moving' && k > 0.005) {
          const v = Math.abs(L.v) / 7;
          T.lift = {gain: (0.05 + 0.09 * v) * k, pitch: 0.8 + 0.5 * v};
        }
        if (st.lift && L.phase !== st.lift && k > 0.01) {
          if (L.phase === 'closing') fire('door', {gain: 0.35 * k, dur: 1.0, pos: inCar ? null : toEar(cp)});
          if (L.phase === 'opening') { fire('chime', {gain: 0.5 * k, pos: inCar ? null : toEar(cp)}); fire('door', {gain: 0.3 * k, dur: 1.0, delay: 0.25, pos: inCar ? null : toEar(cp)}); }
        }
        st.lift = L.phase;
      }
    }

    // ---- the floors of the hangars, the pallets and the lift to the boxes (hangars.mjs): the motor of a lift, lower
    const port = game.hangars?.heard(eye);
    if (port) {
      if (port.gain > Math.max(0.004, T.lift?.gain ?? 0)) T.lift = {gain: port.gain, pitch: port.pitch};
      for (const e of port.events) { const k = fall(dist(e.at, eye), 6, 90); if (k > 0.01) fire(e.name, {gain: e.gain * k, pos: toEar(e.at), dur: e.dur}); }
    }

    // ---- footsteps (on foot, grounded), a landing after a jump
    const B = g.body;
    if (!seated && !g.anim) {
      const fid = f.id;
      if (st.frameId !== fid || !st.foot) { st.foot = B.pos.slice(); st.frameId = fid; }
      const dx = B.pos[0] - st.foot[0], dz = B.pos[2] - st.foot[2];
      const h = Math.hypot(dx, dz);
      st.foot = B.pos.slice();
      const surface = inShip || inCar ? 'metal' : (W?.region?.surface?.(place, B.pos) ?? SURFACE[place]?.[room] ?? SURFACE[place]?._ ?? 'metal');
      st.surface = surface;
      const speed = dt > 0 ? h / dt : 0;
      if (B.grounded && h < 2 && speed > 0.4) {
        st.stride += h;
        const stride = 0.62 + 0.11 * speed;
        if (st.stride >= stride) {
          st.stride = 0;
          st.nStep++;
          const run = speed > 3.2;
          const side = st.nStep % 2 ? 1 : -1;
          fire('step', {surface, run, k: ((st.nStep * 0.618) % 1), gain: (run ? 0.55 : 0.42) * (surface === 'carpet' ? 0.8 : 1), pos: [side * 0.25, -1.4, -0.25]});
        }
      } else if (speed <= 0.4) st.stride = Math.max(st.stride, 0.45);
      if (!B.grounded) st.air += dt;
      else { if (!st.grounded && st.air > 0.3) fire('land', {surface, gain: 0.5, pos: [0, -1.5, -0.2]}); st.air = 0; }
      st.grounded = B.grounded;
    } else { st.foot = null; st.air = 0; }

    // ---- the seat and the ship's power
    if (anim !== st.anim) {
      if (anim === 'sit') fire('seat', {gain: 0.5});
      if (anim === 'stand') { fire('seat', {gain: 0.45}); if (S.powerOn && S.mode === MODE.landed) fire('powerDown', {gain: 0.6}); }
    }
    st.anim = anim;
    if (seated && !st.seated) { st.sitT = g.t; if (S.powerOn) fire('powerUp', {gain: 0.65}); }
    st.seated = seated;
    const flying = S.mode !== MODE.landed;
    const powerWant = S.powerOn && ((seated && g.t - st.sitT > 0.9) || flying) ? 1 : 0;
    st.powerK += clamp(powerWant - st.powerK, -dt / 1.5, dt / 2.4);
    const pk = st.powerK;
    if (inShip && S.powerOn) T.cabin = {gain: seated ? 0.045 : 0.05, tc: 0.5};

    // ---- engines, thrusters, air, brake
    const fl = g.flight;
    const travel = S.mode === MODE.travel;
    const thrIn = clamp(Math.max(Math.abs(fl[0]), Math.abs(fl[1]), Math.abs(fl[2])) + 0.4 * (fl[6] ?? 0), 0, 1.3);
    const thr = clamp(Math.max(view.ship.state.main ?? 0, thrIn * (flying ? 0.9 : 0)), 0, 1.3);
    const sp = clamp(Math.log10(1 + S.speed) / Math.log10(1201), 0, 1);
    const engP = shipPt([0, 0, 7]);
    const engD = dist(engP, eye);
    if (pk > 0.01) {
      const lp = seated ? 1500 + 1100 * clamp(thr, 0, 1) : inShip ? 1000 : 6000;
      const atten = inShip ? 1 : fall(engD, 8, 600, 1.2);
      const gain = pk * (0.08 + 0.2 * clamp(thr, 0, 1.3)) * (flying ? 1 : 0.7) * (travel ? 0.25 : 1) * atten;
      if (gain > 1e-4) T.engine = {gain, thr: clamp(thr, 0, 1), pitch: 0.85 + 0.25 * clamp(thr, 0, 1) + 0.7 * sp, lp, pos: toEar(engP), d: +engD.toFixed(1)};
      const vt = view.ship.state.vtol ?? 0;
      if (flying && !travel && vt > 0.02 && S.altitude < 20_000) T.vtol = {gain: pk * vt * 0.14 * clamp(1.4 - S.altitude / 5000, 0, 1) * (inShip ? 1 : fall(engD, 8, 400)), k: vt};
      const rcsIn = flying && !travel ? clamp(0.6 * (Math.abs(fl[3]) + Math.abs(fl[4]) + 0.6 * Math.abs(fl[5])) + 0.5 * (Math.abs(fl[0]) + 0.6 * Math.abs(fl[1])), 0, 1) : 0;
      // The jet stands on the side the ship is pushed from.
      if (rcsIn > 0.02) T.rcs = {gain: pk * rcsIn * 0.05, pos: [-fl[0] - 0.6 * fl[4], -fl[1], 0.6]};
      if (rcsIn > 0.25 && st.rcsIn <= 0.25 && g.t - st.lastPuff > 0.2) { st.lastPuff = g.t; fire('puff', {gain: 0.35 * pk, pos: [rcsIn > 0 && fl[4] < 0 ? 1 : -1, 0, 0.5]}); }
      st.rcsIn = rcsIn;
    }
    // Air over the hull: the planet's air only (exp scale height 8 km).
    const nearPlanet = Math.hypot(S.pos[0], S.pos[1], S.pos[2]) < 1_150_000;
    if (flying && !travel && nearPlanet) {
      const rho = Math.exp(-Math.max(0, S.altitude) / 8000);
      const k = rho * clamp((S.speed / 220) ** 1.6, 0, 1);
      if (k > 0.002) T.wind = {gain: 0.3 * k * (inShip ? 0.8 : 1), f: 250 + Math.min(S.speed, 1200) * 1.8, hiss: clamp(S.speed / 600, 0, 1)};
    }
    if (seated && S.mode === MODE.flight && fl[10] > 0.5 && S.speed > 0.3) T.brake = {gain: 0.07 * clamp(0.3 + S.speed / 60, 0, 1), f: 500 + Math.min(S.speed, 300) * 5};

    // ---- moving parts: gear, stair, cargo door (motors and their end stops)
    const ps = view.ship.state;
    const parts = {gear: ps.gear ?? 0, stair: ps.stair ?? 0, cargo: ps.cargoDoor ?? 0};
    if (st.parts) {
      const where = {gear: [0, -3.2, -1], stair: [0, -2.4, -6.8], cargo: [0, -1, 8.6]};
      const pitch = {gear: 1.25, stair: 1, cargo: 0.8};
      let loud = null, lk = 0;
      for (const k of Object.keys(parts)) {
        const moving = Math.abs(parts[k] - st.parts[k]) > 1e-4;
        const wasMoving = st.parts['m_' + k];
        const p = shipPt(where[k]);
        const a = inShip ? 0.8 : fall(dist(p, eye), 3, 80);
        if (moving && a > lk) { lk = a; loud = {k, p}; }
        if (!moving && wasMoving && a > 0.01) fire('clunk', {gain: 0.45 * a, pos: toEar(p)});
        parts['m_' + k] = moving;
      }
      if (loud) T.servo = {gain: 0.08 * lk, pitch: pitch[loud.k], pos: toEar(loud.p)};
    }
    st.parts = parts;
    if (st.mode === MODE.flight && S.mode === MODE.landed) fire('touch', {k: clamp(st.speed / 5, 0, 1), gain: 0.7});
    if (st.mode === MODE.landed && S.mode === MODE.flight) fire('relay', {gain: 0.5});

    // ---- the cockpit's devices
    if (seated) {
      if (g.sel !== st.sel && st.sel !== -1) fire('ui', {kind: 'select', gain: 0.8});
      if (g.qtMode !== st.qtMode) fire('ui', {kind: g.qtMode ? 'on' : 'off', gain: 0.8});
      if (g.coupled !== st.coupled) fire('ui', {kind: g.coupled ? 'on' : 'off', gain: 0.7});
      if (g.gearTarget !== st.gearTarget && !g.gearAuto) fire('ui', {kind: 'select', gain: 0.7});
    }
    st.sel = g.sel; st.qtMode = g.qtMode; st.coupled = g.coupled; st.gearTarget = g.gearTarget;
    const wr = devices.wrist;
    if (wr.open !== st.wristOpen) fire('wrist', {open: wr.open, gain: 0.7});
    else if (wr.open && wr.page !== st.wristPage) fire('ui', {kind: 'select', gain: 0.5});
    st.wristOpen = wr.open; st.wristPage = wr.page;
    const rows = hints?.rows?.length ?? 0;
    if (seated && rows > 0 && st.hintRows === 0) fire('soft', {gain: 0.6});
    st.hintRows = seated ? rows : 0;
    if (g.nudge && !st.nudge) fire('soft', {gain: 0.5});
    st.nudge = g.nudge;

    // ---- quantum: spool, calibration, the jump, the tunnel, the exit
    const m = S.mode;
    if (m === MODE.spool) {
      const k = S.spoolTotal > 0 ? clamp(S.spool / S.spoolTotal, 0, 1) : 0;
      T.qt = {gain: 0.08 + 0.1 * k, f: 160 + 1000 * k ** 1.4, sub: k, trem: 0, tc: 0.1};
    } else if (m === MODE.calib) {
      T.qt = {gain: 0.16, f: 1180 + 40 * Math.sin(g.t * 1.3), sub: 1, trem: S.aligned ? 0.12 : 0.4, tremF: S.aligned ? 9 : 5};
      if (g.t >= st.nextTick) { fire('tick', {f: S.aligned ? 2637 : 2093, gain: 0.6}); st.nextTick = g.t + (S.aligned ? 0.25 : 0.5); }
    } else if (m === MODE.travel) {
      T.tunnel = {gain: 0.13, tc: 1.0};
    }
    if (st.mode != null && m !== st.mode) {
      if (m === MODE.spool && st.mode === MODE.flight) fire('qtArm', {gain: 0.7});
      if (m === MODE.travel) fire('boom', {gain: 0.85});
      if (st.mode === MODE.travel) fire('qtExit', {gain: 0.75});
      if ((st.mode === MODE.spool || st.mode === MODE.calib) && m === MODE.flight) fire('qtCancel', {gain: 0.6, f: st.mode === MODE.calib ? 1180 : 500});
    }
    st.mode = m; st.speed = S.speed;

    // ---- work: beam, mining, crates, machines, the pirate
    if (work) {
      const M = work.mining.M;
      if (seated && M.on !== st.mOn) fire('ui', {kind: M.on ? 'on' : 'off', gain: 0.7});
      st.mOn = M.on;
      if (st.pingT != null && M.pingT !== st.pingT) fire('ping', {gain: 0.6});
      st.pingT = M.pingT;
      if (seated && M.on && st.power != null && M.power !== st.power) fire('ui', {kind: 'select', gain: 0.4});
      st.power = M.power;
      if (M.firing) {
        const e = S.laserEnergy;
        T.laser = {gain: 0.07 + 0.05 * M.power, f: 220 + 480 * M.power, heat: clamp((e - 40) / 50, 0, 1), energy: +e.toFixed(1)};
        if (e > 85 && g.t >= st.nextWarn) { fire('alarm', {gain: 0.6}); st.nextWarn = g.t + 0.3; }
        else if (e > 65 && g.t >= st.nextWarn) { fire('warn', {gain: 0.5}); st.nextWarn = g.t + 0.5; }
      }
      if (M.collecting) T.beam = {gain: 0.06, pitch: 0.62};
      const held = W?.beam?.id ?? null;
      if (held) T.beam = {gain: 0.055, pitch: 0.9 + 0.3 * clamp(1 - (W.beam.dist ?? 4) / 8, 0, 1)};
      if ((held ?? null) !== st.beam) { if (held && !st.beam) fire('beamToggle', {on: true, gain: 0.5}); if (!held && st.beam) fire('beamToggle', {on: false, gain: 0.4}); }
      st.beam = held;
      // Hand tools at the bench and the service hatch.
      const hk = work.hold?.key;
      if (hk && !work.hold.done && g.keys.has('KeyE')) T.tool = {gain: hk === 'bench' ? 0.06 : 0.05, pitch: hk === 'bench' ? 1 : 0.7};
      // The service hatch's door opens as the hands start on it.
      if (hk === 'hatch' && st.hold !== 'hatch') fire('door', {gain: 0.3, dur: 0.5, pos: toEar(shipPt([4.6, 0, 1]))});
      st.hold = hk ?? null;
      // The refinery's machine near a running job.
      if (f.kind === 'place') {
        const jobs = (W?.st?.jobs?.refinery ?? []).filter((j) => !['done', 'collected'].includes(j.status) && (!j.place || j.place === f.id));
        if (jobs.length) {
          for (const t of view.built[f.id]?.anchors?.terminals ?? []) {
            if (t.kind !== 'refinery') continue;
            const p = f.toSys(t.pos);
            const d = dist(p, eye);
            const k = fall(d, 5, 45);
            if (k > 1e-3) { T.refinery = {gain: 0.09 * k, pos: toEar(p), d: +d.toFixed(1)}; break; }
          }
        }
      }
      // Facts of the core.
      for (const fc of st.facts) {
        const dta = fc.data ?? {};
        if (fc.kind === 'moved') {
          const to = dta.to ?? {};
          if (to.at === 'cell') fire('lock', {gain: 0.7, pos: toEar(shipPt([0, -1, 5]))});
          else if (dta.from?.at === 'beam' && to.at === 'place') fire('clunk', {gain: 0.3, pos: to.pos ? toEar(to.pos) : null});
        }
        if (fc.kind === 'contract') fire('cargoLift', {gain: 0.45});
        if (fc.kind === 'receipt' || fc.kind === 'hold_accepted' || fc.kind === 'refine_done') fire('ui', {kind: 'confirm', gain: 0.7});
        if (fc.kind === 'refine_started' || fc.kind === 'craft_started') fire('machine', {gain: 0.6});
        if (fc.kind === 'power') { fire('relay', {gain: 0.6}); fire('ui', {kind: dta.on ? 'on' : 'off', gain: 0.6}); }
        if (fc.kind === 'tested') fire('ui', {kind: dta.ok ? 'confirm' : 'deny', gain: 0.7});
        if (fc.kind === 'diagnosed') fire('ui', {kind: 'confirm', gain: 0.5});
        if (fc.kind === 'scanned') fire('ui', {kind: 'confirm', gain: 0.6});
        if (fc.kind === 'fractured') fire('crack', {gain: 0.75});
        if (fc.kind === 'rock_burst') fire('burst', {gain: 0.8});
        if (fc.kind === 'hit') fire('hit', {shield: !!dta.absorbed, gain: 0.75});
        if (fc.kind === 'pirate' && dta.state === 'attack') fire('alarm', {gain: 0.6});
        if (fc.kind === 'interdicted') fire('alarm', {gain: 0.6, delay: 0.5});
        // The fight on foot and the space fight (showcase stage 5).
        if (fc.kind === 'npc_hit') fire('npcHit', {gain: 0.6, at: dta.at});
        if (fc.kind === 'npc_down') fire('npcDown', {gain: 0.6, at: dta.at});
        if (fc.kind === 'player_hit') fire('playerHit', {gain: 0.8, armour: dta.armour > 0 || dta.health === 100});
        if (fc.kind === 'outpost_alarm' && dta.on) fire('siren', {gain: 0.5});
        if (fc.kind === 'outpost_cleared') fire('cleared', {gain: 0.7});
        if (fc.kind === 'mission') fire('ui', {kind: 'confirm', gain: 0.7});
        if (fc.kind === 'death') fire('powerDown', {gain: 0.7});
      }
      st.facts.length = 0;
      // The pirate: its hail, its bolts.
      for (const p of work.pirates?.P?.list ?? []) {
        if (p.state === 'hail' && !st.hails.has(p.id)) { st.hails.add(p.id); fire('hail', {gain: 0.7}); }
        for (const b of p.bolts ?? []) {
          const id = `${p.id}:${b.id}`;
          if (st.bolts.has(id)) continue;
          st.bolts.add(id);
          if (st.bolts.size > 200) st.bolts.delete(st.bolts.values().next().value);
          const d = dist(b.from, eye);
          fire('bolt', {gain: 0.35 * Math.max(0.35, Math.sqrt(2000 / Math.max(2000, d))), pos: toEar(b.from)});
        }
      }
    }

    // ---- the outpost's klaxon while the alarm is on (one cycle every 2.4 s), from its mast
    const op = work?.fight?.F?.data?.outposts?.[0];
    const opf = g.frames.outpost;
    if (op?.alarm && !op.cleared && opf) {
      const mast = opf.toSys([-18, 20, -2]);
      const d = dist(mast, eye);
      if (d < 600 && g.t >= (st.nextSiren ?? 0)) { fire('siren', {gain: 0.45 * fall(d, 20, 600), pos: toEar(mast)}); st.nextSiren = g.t + 2.4; }
    }

    // ---- a terminal's hum (the nearest screen within 6 m)
    let near = Infinity, np = null;
    if (f.kind === 'place' && !seated) {
      for (const t of view.built[f.id]?.anchors?.terminals ?? []) {
        const c = t.screen?.center ?? t.pos;
        const d = Math.hypot(c[0] - eyeL[0], c[1] - eyeL[1], c[2] - eyeL[2]);
        if (d < near) { near = d; np = c; }
      }
    }
    st.termLevel = near < 6 ? (1 - near / 6) ** 1.5 : 0;
    if (st.termLevel > 0) T.term = {gain: 0.05 * st.termLevel, pos: toEar(f.toSys(np)), d: +near.toFixed(2)};

    // ---- the moon's district: its parts set their own voices (GAMEPLAY.md)
    W?.region?.voices?.(T, {eye, toEar, fall, doppler, dt, fire, inShip, eng: !!eng});

    // ---- apply
    if (eng) {
      const vs = voicesOf(eng);
      for (const [k, v] of vs) v.apply(T[k] ?? null, dt);
    }
  }

  /** A direction (system) to the listener's frame, for far sources with no point. */
  function toEarDir(d) { return qunrot(cq, d); }

  return {
    update, fire,
    /** Attach an engine (live or offline); returns the previous one. */
    attach(e) { const prev = eng; eng = e; st.lastVerb = null; return prev; },
    get engine() { return eng; },
    get hum() { return st.termLevel; },
    /** What plays now: voices with their gain and parameters, recent one-shots, the place's sound. */
    list(window = 3) {
      const voices = Object.entries(targets).filter(([, p]) => (p?.gain ?? 0) > 1e-4).map(([name, p]) => {
        const o = {name, bus: VOICES[name]?.bus ?? 'sfx', gain: +p.gain.toFixed(4)};
        for (const k of ['pitch', 'f', 'thr', 'lp', 'd', 'energy', 'speed']) if (p[k] != null) o[k] = +(+p[k]).toFixed(3);
        if (p.pos) o.pan = +(p.pos[0] / (Math.hypot(...p.pos) || 1)).toFixed(2);
        return o;
      });
      return {
        t: +g.t.toFixed(2), engine: eng ? (eng.ac.constructor?.name ?? 'ctx') : null, state: eng?.ac?.state ?? null,
        place: st.place, room: st.room, surface: st.surface, reverb: st.verb, city: +(st.cityK ?? 0).toFixed(2), power: +st.powerK.toFixed(2),
        voices, events: events.filter((e) => g.t - e.t <= window), error: st.err ?? null,
      };
    },
  };
}
