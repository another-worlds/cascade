// A machine under its own cover on a vehicle (ADR 0097). It hangs there whole
// and broken in the same shape; on its cover are a small lamp and one line of
// small print. One opens it whenever one wants, with the hands: E holds a
// handle, the mouse moves it, let go it springs back; nothing moves by itself
// but what a gas strut would move. Units come out into the hand (loose.mjs).
// The probes, the tape, the spares and the laptop belong to the diagnostic
// case that stands near by (kit.mjs).
//
// From afar all machines of a vehicle but its wheels are one body; near by
// each is its own, and the few nearest ones have their moving pieces.
//
// The core knows the order of the motions, the cause and the program's shares
// (region/forge/repair.rs, region/diag.rs); a case of a machine that is well
// and shut does not exist there: `blank` stands for it.
import {THREE, PI, DEG, clamp, lerp, ease, placeOf, flatten, inPieces, solid, lit, once, coated, dress, Kit} from '../nodes/common.mjs';
import {coatOf} from '../cars/surfaces.mjs';
import {plate, FONT} from '../forge/kit.mjs';
import {KINDS, makeNode, motionsOf, faces, placeOn, seat, eyesOf} from '../nodes.mjs';
import {createSigns, bandGeo} from '../nodes/signs.mjs';
import {CUES, KICK} from '../nodes/sounds.mjs';
import {createKnee, STEPS, RISE} from '../gunkit/knee.mjs';
import {createLead} from '../hands/lead.mjs';
import {surfaceBelow} from '../hands/ray.mjs';
import {outline} from '../hands/free.mjs';
import {createLoose} from './loose.mjs';
import {skin} from './skin.mjs';
import {createStand} from './stand.mjs';
import {outlineOf} from './kit.mjs';
import {createWords, word, done, out, news, fresh, barred, seatOpen, bare} from './words.mjs';
import {dist, qmul, qrot, qunrot, qYawPitch, sub, mad} from '../../game/math.mjs';

/** Metres: a vehicle is furnished, its wheels too, its lamps burn, its machines are bodies of their own, one of them has its moving pieces, a hand reaches. */
const SEEN = 120, WHEELS = 60, LAMPS = 24, SPLIT = 9, NEAR = 5, REACH = 2.6;
/** So many machines at once have their moving pieces, besides those that are ill or open. */
const AWAKE = 3;
/** Where the case stands beside a machine: to the right of who faces it, out from its face, metres; its turn, degrees. */
const DESK = [-0.62, 0.455, 50];
/** The angle of the eyes on the knee: at the machine, at the laptop, degrees. */
const VIEW = 64, READ = 46;
const TINT = {ok: 0x62e08a, bad: 0xff6a55, warn: 0xffb347, calm: 0x7fe0ff};
/** Which machine a part of a vehicle is. */
const wheelOf = (part) => (part.startsWith('wheel') ? 'wheel' : part);
/** Metal sticks before it goes. */
const stick = (p) => (p < 0.08 ? p * 0.3 : lerp(0.024, 1, (p - 0.08) / 0.92));

export function createModules(R, makeKits) {
  const {g} = R, ctx = R.hands.ctx, F = R.data.forge, nodes = F.nodes, T = F.repair, D = R.data.diag;
  const all = new Map(), signs = createSigns(R), knee = createKnee(R), lead = createLead(R);
  let then = null, setDown = null, fov0 = 75, narrow = false;
  const list = () => R.st.forge?.repairs ?? [], carOf = (x) => R.vehicles.byId(x.car);
  /** What the other files of this part see: the look of the dot, the motion that is made, what is in the hand. */
  const E = {R, ctx, D, T, all, knee, stick, look: null, act: null, hold: null, cur: null, kits: null, loose: null, words: null, legs: true};
  const caseOf = (x) => list().find((r) => r.id === x.id) ?? null, stateOf = E.stateOf = (x) => caseOf(x) ?? x.blank;
  E.now = () => (R.st.forge?.t ?? 0) + Math.max(0, g.t - R.stT);

  // ------------------------------------------------------------ on the vehicles
  const protos = new Map(), fleet = new Map(), ready = new Set();
  /** One of a kind that hangs nowhere: its marks and the drawings of its units. */
  const proto = E.proto = (kind) => {
    if (!protos.has(kind)) protos.set(kind, bareNode(kind));
    return protos.get(kind);
  };
  const shape = E.shape = (kind, unit, bad) => proto(kind).B.units[unit].shape(bad);
  const kits = E.kits = makeKits(shape), loose = E.loose = createLoose(E), words = E.words = createWords(E);
  const still = (M) => ({k: M.map(() => 0), on: 1, l: [0, 0, 0, 0], u: {}, hurt: 0, live: true, t: 0, flow: 1});
  /** A machine that is well and shut, in one body, only its outside (skin.mjs); the same with all but the wheels of a vehicle. */
  const skins = new Map(), skinOf = (kind) => {
    if (!skins.has(kind)) { const y = proto(kind); y.pose(still(motionsOf(nodes.kinds[kind]))); y.B.root.removeFromParent(); y.B.root.updateMatrixWorld(true); skins.set(kind, skin(flatten(kind, () => y.B.root), y.def.flat)); }
    return skins.get(kind);
  }, farGeo = (kind) => skinOf(kind).done();
  const allGeo = (kind) => once(`diag:all:${kind}`, () => {
    const K = new Kit(), o = new THREE.Object3D();
    for (const [part, place] of Object.entries(nodes.places[kind])) if (part !== 'wheel' && F.machines[part]) { const q = farGeo(part).clone(); seat(o, KINDS[part], place); q.applyMatrix4(o.matrix); K.list.push(q); }
    return K.merge();
  });
  const lampGeo = () => once('diag:lamp', () => new THREE.CircleGeometry(0.0062, 18)), lampMat = new Map();
  const glow = (tone) => { if (!lampMat.has(tone)) lampMat.set(tone, new THREE.MeshBasicMaterial({color: TINT[tone], toneMapped: false})); return lampMat.get(tone); };
  /** Where the small lamp is: at the left end of the line of print. */
  const lampAt = ({p, w}) => [p[0] - w / 2 + 0.014, p[1], p[2] + 0.0006];
  // What is not drawn yet is made little by little: the pieces of each machine and its dead units, then the whole of it.
  const bareNode = (kind) => makeNode(kind, F.machines[kind], {p: [0, 0, 0], yaw: 180, s: 1});
  const todo = Object.keys(D.codes).flatMap((id) => [...inPieces(() => { for (const U of Object.values(bareNode(id).B.units)) U.shape(true); }), ...skin.SIDES.map((_, i) => () => skinOf(id).jobs[i]()), () => { farGeo(id); ready.add(id); }]);
  /** The paints of the vehicle that a machine hangs on. */
  const coats = new Map(), coat = (c) => { const k = `${c.kind}/${c.m.livery}`; if (!coats.has(k)) coats.set(k, coatOf(c.kind, c.m.livery)); return coats.get(k); };
  let beat = 0;
  function prepare() { if (todo.length && ++beat % 2 === 0) todo.shift()(); }

  /** A vehicle near by: what its machines are drawn as from afar. */
  function furnish(c) {
    let f = fleet.get(c.id);
    if (f && f.body === c.m.group) return f;
    if (f) f.all.removeFromParent();
    f = {id: c.id, body: c.m.group, all: new THREE.Mesh(coated(allGeo(c.kind), coat(c)), solid()), split: false}; f.all.name = `diag-all-${c.id}`; c.m.group.add(f.all); fleet.set(c.id, f);
    return f;
  }
  /** The steered hub of a wheel; none while the column's men change that wheel whole (squads/convoy.rs). */
  const pivotOf = (c, part) => (part === 'wheel_fr' && R.st.squads?.convoy?.trucks?.some((t) => t.hurt && t.car === c.id) ? null : c.m.parts?.[part]?.node ?? null);
  function hang(c, part, place, pivot) {
    const kind = wheelOf(part), m = F.machines[kind], node = nodes.kinds[kind], M = motionsOf(node), P = proto(kind), far = new THREE.Mesh(coated(farGeo(kind), coat(c)), solid());
    far.name = `diag-node-${c.id}-${part}`; seat(far, P.def, place); c.m.group.add(far);
    const lamp = new THREE.Mesh(lampGeo(), glow('ok')); P.pose(still(M)); lamp.position.set(...placeOf(P.B.root, P.strip.on, [0, 0, 0], lampAt(P.strip))); lamp.userData.noCast = true;
    const mark = seat(new THREE.Group(), P.def, place); mark.add(lamp); c.m.group.add(mark); // the lamp is seen farther than the machine is a body of its own
    if (P.def.flat) lamp.quaternion.setFromEuler(P.strip.on.parent.rotation); // it lies on a slope
    let o = 0;
    const groups = node.steps.map((step, i) => { const q = {step, i, o, n: step.n}; o += step.n; return q; }), id = `${c.id}/${part}`;
    const x = {id, car: c.id, body: c.m.group, part, kind, pivot, m, node, M, groups, place, s: place.s ?? 1, far, mark, lamp, mat: far.matrix.clone(), rig: null, d: 99, speed: 0, vel: null, on: M.map(() => false), S: still(M), kick: null, last: {}, tried: 0, bands: [], ways: {}, ill: null, sig: {kind, rig: {smoke: P.smoke, spark: P.spark, s: place.s ?? 1}, d: 99, speed: 0},
      blank: {id, machine: kind, car: c.id, part, cause: '', live: true, steps: node.steps.map(() => 0), bolts: 0, units: {}, health: 100, code: '', a: null, b: null, eye: null, advice: [], none: true}};
    all.set(id, x);
    return x;
  }
  /** A wheel steers and springs, its hub goes along. */
  function follow(x) {
    if (!x.pivot) return;
    x.place = placeOn(nodes, carOf(x).kind, x.part, x.pivot); seat(x.far, proto(x.kind).def, x.place); seat(x.mark, proto(x.kind).def, x.place); x.mat.copy(x.far.matrix);
    if (x.root) seat(x.root, x.rig.def, x.place);
  }
  /** Its moving pieces, while the eyes are near. */
  function wake(x) {
    x.rig = makeNode(x.kind, x.m, x.place); x.root = dress(x.rig.root, coat(carOf(x)));
    const {on, p: at, w, h} = x.rig.strip, p = plate(w, h, 416, Math.round(416 * h / w));
    p.mesh.position.set(...at); p.mesh.userData.noCast = true; on.add(p.mesh); x.strip = p;
    x.lamp1 = new THREE.Mesh(lampGeo(), glow('ok')); x.lamp1.position.set(...lampAt(x.rig.strip)); x.lamp1.userData.noCast = true; on.add(x.lamp1);
    x.S.l = x.rig.B.grip.locks.map(() => 0); x.body.add(x.root);
    for (const u of x.m.units) x.ways[u.id] = 0;
    count(x, stateOf(x)); x.on.forEach((v, j) => { x.S.k[j] = v ? 1 : 0; });
  }
  function sleep(x) {
    if (!x.rig) return;
    if (E.act?.x === x) letGo(true);
    x.root.removeFromParent(); x.strip.mesh.material.map.dispose(); x.strip.mesh.material.dispose(); x.strip.mesh.geometry.dispose();
    x.bands = []; x.rig = x.root = x.whole = null;
  }
  function drop(x) { if (E.hold?.x === x) loose.back(true); sleep(x); x.far.removeFromParent(); x.mark.removeFromParent(); all.delete(x.id); if (E.cur === x) E.cur = null; }

  // ------------------------------------------------------------ frames
  const V = new THREE.Vector3(), P1 = new THREE.Vector3(), Z1 = new THREE.Vector3(0, 0, 1), pt = [0, 0, 0];
  const sysOf = E.sysOf = (x, v) => R.vehicles.toSys(x.car, [v.x, v.y, v.z]);
  /** A point of the machine in the system frame. */
  const sysAt = E.sysAt = (x, p) => sysOf(x, V.set(p[0], p[1], p[2]).applyMatrix4(x.mat));
  const markCar = E.markCar = (x, grip, to = V) => { placeOf(x.rig.B.root, grip.o, pt); return to.set(pt[0], pt[1], pt[2]).applyMatrix4(x.mat); };
  const markSys = E.markSys = (x, grip) => sysOf(x, markCar(x, grip));
  const toCar = E.toCar = (x, p, to) => { const c = carOf(x), v = qunrot(c.q, sub(p, c.pos)); return to.set(v[0], v[1], v[2]); };
  E.turnOf = (x, o, to) => { to.identity(); for (let q = o; q && q !== x.rig.B.root; q = q.parent) to.premultiply(q.quaternion); return to.premultiply(x.far.quaternion); };
  const wellOf = (x, r) => !r.cause || fresh(x, r);
  /** The turn of the case in the vehicle's frame. */
  E.kitTurn = (x, k, to) => { const c = carOf(x); return to.set(c.q[1], c.q[2], c.q[3], c.q[0]).invert().multiply(k.e.q); };
  const middle = (x) => sysAt(x, proto(x.kind).def.look);
  /** The case whose cables reach this machine: the core says which; the nearest one, before the core was asked. */
  const kitOf = E.kitOf = (x) => {
    const id = caseOf(x)?.desk, p = middle(x);
    if (id) return kits.get(id);
    let best = null, d1 = D.kit.near;
    for (const k of kits.all.values()) { const d = dist(k.e.sys, p); if (kits.isOpen(k.e) && d < d1) { d1 = d; best = k; } }
    return best;
  };
  /** The core counts the turned valves, the hand knows which one it turned. */
  function count(x, r) {
    for (const q of x.groups) {
      const n = r.steps[q.i] ?? 0; let have = 0;
      for (let j = q.o; j < q.o + q.n; j++) have += x.on[j] ? 1 : 0;
      for (let j = q.o; have < n && j < q.o + q.n; j++) if (!x.on[j]) { x.on[j] = true; have++; }
      for (let j = q.o + q.n - 1; have > n && j >= q.o; j--) if (x.on[j]) { x.on[j] = false; have--; }
    }
  }

  // ------------------------------------------------------------ what the dot is on
  function targets(x, r, to) {
    const G = x.rig.B.grip, h = E.hold, full = (q) => (r.steps[q.i] ?? 0) >= q.n, none = (q) => !(r.steps[q.i] > 0);
    const put = (grip, e) => { if (grip) to.push({p: markSys(x, grip), r: (grip.r ?? 0.05) * x.s, reach: REACH, x, grip, ...e}); };
    const whole = (what, bias = 0.5) => to.push({p: middle(x), r: x.rig.def.size * x.s, reach: REACH, x, what, bias});
    if (r.test || r.patch) { whole('wait', 0); return; }
    if (ctx.held?.kind === D.kit.thing && !kitOf(x)) { whole('stand', -0.2); return; }
    if (h?.what === 'probe') { if (bare(x, r, h.which)) for (const w of ['a', 'b']) put(G[w], {what: 'socket', which: w}); else whole('hidden', 0); return; }
    if (h?.what === 'tape') { whole('tape', 0); return; }
    if (h) { if (out(r, h.item.unit)) put(x.rig.B.units[h.item.unit].seat, {what: 'put', unit: h.item.unit, bias: -0.08}); return; }
    // Where two handles are close to each other the next move has the dot.
    const next = words.shown(x, r, kitOf(x)), add = (grip, e, bias = 0) => put(grip, {...e, bias: bias - (!next.secret && ['what', 'j', 'i', 'unit'].every((q) => next[q] === e[q]) ? 0.08 : 0)});
    for (const q of x.groups) for (let j = q.o; j < q.o + q.n; j++) if (x.on[j] ? x.groups.slice(q.i + 1).every(none) : x.groups.slice(0, q.i).every(full)) add(G.steps[j], {what: x.on[j] ? 'back' : 'step', j});
    add(G.power, {what: 'power'});
    for (const w of ['a', 'b']) if (loose.plugged(x, w)) add(G[w], {what: 'unplug', which: w}, -0.03);
    for (const u of x.m.units) {
      const U = x.rig.B.units[u.id], unit = u.id;
      if (!seatOpen(x, r, unit)) continue;
      if (out(r, unit)) add(U.seat, {what: 'empty', unit}); else if (r.units[unit] === 'new') add(U.hold, {what: 'new', unit}, 0.03);
      else if (u.bolts > r.bolts) { add(G.locks[r.bolts], {what: 'lock', i: r.bolts}, -0.06); add(U.hold, {what: 'held', unit}); } else add(U.hold, {what: 'pull', unit}, -0.02);
    }
    if (!knee.on) whole('module');
  }
  /**
   * Of the handles, units and sockets of the machines the one that the dot is
   * nearest to on the picture: a socket that is a hand's breadth nearer to the
   * eyes does not cover the one that is looked at. Two at one spot: the next
   * move, or the way that the hand went last.
   */
  function sharp(list, eye, dir) {
    let best = null, a1 = 1e9;
    for (const c of list) if (c.grip) {
      const v = sub(c.p, eye), L = Math.hypot(v[0], v[1], v[2]), along = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
      if (along < 0.05) continue;
      const a = Math.acos(clamp(along / L)) + (c.bias ?? 0) * 0.15 + (c.what === 'back' || c.what === 'step' ? (c.what === c.x.went ? -0.004 : 0) : 0);
      if (a < a1) { a1 = a; best = c; }
    }
    return list.filter((c) => !c.grip || c === best);
  }
  /** What of the case the hand can take or press: of the small things that lie side by side the one that the dot is nearest to. */
  function desk(k, x, eye, dir, all1) {
    if (k.k < 1) return;
    const to = [];
    lay(k, x, eye, dir, to);
    let best = null, d1 = 1e9;
    for (const l of to) if (l.small) { const v = sub(l.p, eye), a = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], d = dist(l.p, mad(eye, dir, a)); if (d < d1) { d1 = d; best = l; } }
    for (const l of to) if (!l.small || l === best) all1.push(l);
  }
  function lay(k, x, eye, dir, to) {
    const h = E.hold?.what, put = (p, rad, e) => to.push({p: kits.sys(k, p), r: rad, reach: D.kit.reach, kit: k, x, ...e});
    const s = kits.onScreen(k, eye, dir), b = s && !h ? k.screen.hit(...s) : null;
    if (b) { put(kits.at.screen(...s), 0.02, {what: 'button', button: b.id, bias: -0.6}); return; }
    if (s) { put(kits.at.screen(...s), 0.02, {what: 'case', bias: -0.3}); return; }
    if (h === 'unit') put(kits.at.tray(), 0.13, {what: 'tray', bias: -0.1});
    else if (h) put(h === 'probe' ? kits.at.probe(E.hold.which) : kits.at.tape(), 0.09, {what: 'dock', bias: -0.1});
    else {
      if (x) for (const w of ['a', 'b']) if (loose.wands[w].at === 'dock' && !k.busy[w]) { const p = kits.at.probe(w); put([p[0], p[1], p[2] + 0.05], 0.03, {what: 'probe', which: w, bias: -0.1, small: true}); }
      if (x && !k.busy.tape) put(kits.at.tape(), 0.045, {what: 'roll', bias: -0.08, small: true});
      kits.nests(k).forEach((q, nest) => {
        if (k.busy[nest] || (q && !x)) return;
        // Its own unit is taken; an empty nest, or one of another machine, is filled for this one in a workshop.
        const own = q && q.machine === x.kind, u = own || !x ? q : x.m.units[nest];
        if (own || !x || u) put(kits.at.spare(nest), 0.05, {what: own ? 'spare' : 'fill', nest, unit: u?.id, name: u?.name ?? '', has: q, bias: -0.08, small: true});
      });
      for (const it of loose.items) if (it.at === 'tray' && it.kit === k) put(kits.at.old(it.i), 0.045, {what: 'old', item: it, bias: -0.09, small: true});
    }
    if (!h && (kits.hasCard(k) || carriesCard()) && kits.before(k, eye)) put(kits.at.card(k), kits.hasCard(k) ? 0.09 : 0.06, {what: 'card', has: kits.hasCard(k), bias: -0.12});
    put(kits.at.body(), 0.2, {what: 'case', bias: 0.25});
  }
  const carriesCard = () => { const p = R.st.person ?? {}; return [p.hand, ...(p.belt ?? []), ...(p.back?.items ?? [])].some((t) => t?.kind === 'faultcard'); };

  // ------------------------------------------------------------ a motion led by the hand
  /** The machine as it would stand for a moment: where a handle of it is then. */
  function tryPose(x, set, grip) {
    const {S} = x, was = {k: S.k.slice(), on: S.on, l: S.l.slice()};
    set(S); x.rig.pose(S); const at = markSys(x, grip);
    Object.assign(S, was); x.rig.pose(S);
    return at;
  }
  /** `o`: as hands/lead.mjs says; run: what follows. */
  function begin(x, l, o) {
    const a = E.act = lead.begin({x, what: l.what, j: l.j, i: l.i, unit: l.unit, item: l.item, ci: 0, gas: 9, ...o});
    g.toast = null;
    if (!o.kept) loose.reach(() => a.aim(a.p), () => E.act === a, o.grab);
    return true;
  }
  function work(dt) {
    const a = E.act;
    if (!a) return;
    if (!all.has(a.x.id) || !a.x.rig || !knee.on || knee.moving) { letGo(true); return; }
    const was = a.p;
    if (a.auto) a.p = clamp(a.p + dt / a.auto); else if (g.keys.has('KeyE')) lead.push(a, lead.moved(a), dt); else { lead.back(a); letGo(); return; }
    a.v = Math.abs(a.p - was) / Math.max(dt, 1e-3) * a.min;
    const at = a.aim(a.p); lead.follow(a, at, dt);
    if (a.limit < 1 && a.p >= a.limit - 1e-3) { E.act = null; a.run(); a.x.kick = {j: a.j ?? null, t: 0}; refuse(a.x, at); if (a.item) loose.moveTo(a.item, 'hand'); return; }
    while (a.cues && a.ci < a.cues.length && a.p >= a.cues[a.ci][0]) { const [, name, gain] = a.cues[a.ci++]; R.sfx(name, {gain, at, back: a.what === 'back'}); }
    if (a.p >= 0.985) { E.act = null; a.run(); }
  }
  /** The hand lets go: a strut takes it on, anything else springs back. */
  function letGo(quick = false) {
    const a = E.act;
    if (!a) return;
    if (!quick && a.p >= a.gas) { a.auto = 0.75; return; }
    E.act = null;
    if (a.item) { if (quick) loose.back(true); else loose.moveTo(a.item, 'hand'); }
  }
  /** The machine does not yield: a small start and a kick back. */
  function refuse(x, p) {
    R.sfx(KICK[x.kind], {gain: 0.7, at: p});
    const [kind, n] = {cooler: ['steam', 5], steer: ['water', 6], battery: ['spark', 8], motor: ['spark', 8], gun: ['spark', 8]}[x.kind] ?? [];
    if (!kind) return;
    const o = sysAt(x, [0, 0.5, 1]), z = sysAt(x, [0, 0, 0]);
    R.dust?.emit?.({p, v: [0, 1, 2].map((i) => (o[i] - z[i]) / x.s * 0.9), n, spread: kind === 'spark' ? 1.1 : 0.35, size: {spark: 0.02, steam: 0.09, water: 0.016}[kind], life: kind === 'steam' ? 0.7 : 0.5, kind});
  }
  const go = (x, kind, extra = {}) => R.act(kind, {id: x.id, ...extra}, sysAt(x, [0, 0, 0.08]), 3.2);

  /** E on a place of the machine. */
  function start(l) {
    const {x} = l, r = stateOf(x), {node} = x, cue = (id) => CUES[x.kind]?.[id], anyOut = x.m.units.some((u) => out(r, u.id));
    switch (l.what) {
      case 'step': case 'back': {
        const shut = l.what === 'back', s = x.M[l.j].step, c = cue(s.id);
        return begin(x, l, {aim: (p) => tryPose(x, (S) => { S.k[l.j] = shut ? 1 - stick(p) : stick(p); }, l.grip), min: Math.max(0.22, s.s * 0.36), cues: shut ? c?.back : c?.there, voice: c?.voice, gas: x.rig.def.feel[s.id] === 'strut' ? 0.55 : 9, limit: barred(s, r) || (shut && anyOut) ? 0.13 : 1,
          run() { x.on[l.j] = !shut; if (!go(x, 'forge_repair_step', {step: s.id, back: shut}).ok) x.on[l.j] = shut; else x.went = l.what; count(x, stateOf(x)); }});
      }
      case 'power': {
        const on = !r.live, c = cue('power');
        return begin(x, l, {aim: (p) => tryPose(x, (S) => { S.on = on ? stick(p) : 1 - stick(p); }, l.grip), min: 0.22, cues: on ? c?.back : c?.there, voice: c?.voice, limit: on && (anyOut || x.on.some((v, j) => v && x.M[j].step.power === 'off')) ? 0.13 : 1, run: () => go(x, 'forge_repair_power', {on})});
      }
      case 'lock': return begin(x, l, {aim: (p) => tryPose(x, (S) => { S.l[l.i] = p; }, l.grip), along: [0, 1], travel: 300, min: 0.4, cues: cue('lock')?.there, limit: r.live ? 0.13 : 1, run: () => go(x, 'forge_repair_bolt')});
      case 'pull': return begin(x, l, {aim: (p) => loose.fistAtMouth(x, l.unit, stick(p)), min: 0.3, grab: 0.014, cues: [[0.03, 'nodeGrip', 0.5], [0.12, 'nodeFree', 0.6]], limit: r.live ? 0.13 : 1,
        run() {
          const v = go(x, 'forge_repair_pull', {unit: l.unit});
          if (!v.ok) return;
          x.ways[l.unit] = 0; loose.out(x, l.unit, v.bad);
          R.sfx('forgeTake', {gain: 0.8, at: sysAt(x, [0, 0, 0.1])}); R.toast(v.bad ? `${v.name}: вот причина` : `${v.name}: целый`, v.bad ? 'возьмите новый из кейса' : 'верните на место', 3.5);
        }});
      case 'put': {
        const it = E.hold.item; loose.moveTo(it, 'hand');
        return begin(x, {...l, item: it}, {aim: (p) => loose.fistAtMouth(x, it.unit, 1 - stick(p)), min: 0.3, kept: true, cues: [[0.5, 'nodeGrip', 0.3]], run() {
          const v = go(x, 'forge_repair_put', {unit: it.unit, how: it.kind});
          if (!v.ok) { loose.moveTo(it, 'hand'); return; }
          loose.free(it); R.sfx('forgeSeat', {gain: 0.7, at: sysAt(x, [0, 0, 0.1])});
        }});
      }
      case 'tape': {
        const run = () => { if (go(x, 'forge_repair_patch').ok) { R.sfx('nodeTape', {gain: 0.7, at: sysAt(x, [0, 0, 0.1])}); loose.back(); } };
        if (done(r) > 0 || r.patched || r.health >= T.patch_to) { run(); return true; }
        const {w, d, at = [0, 0, 0]} = x.rig.def.tape, flat = x.rig.def.flat, aim = (p) => {
          const i = Math.min(2, Math.floor(p * 3)), f = p * 3 - i, u = lerp(-w, w, i % 2 ? 1 - f : f) * 0.93;
          if (!flat) return sysAt(x, [at[0] + u, at[1] + (1 - i) * 0.085, at[2] + d + 0.025]);
          const a = -i * 1.05; return sysAt(x, [at[0] + u * Math.cos(a), at[1] + d + 0.025, at[2] + u * Math.sin(a)]);
        };
        return begin(x, l, {aim, along: [1, 0], travel: 900, min: 1.1, kept: true, tape: true, cues: [[0.02, 'nodeTape', 0.5]], run});
      }
      default: return false;
    }
  }

  // ------------------------------------------------------------ keys
  function kneel(x, l = null) {
    fov0 = Math.max(60, R.view.camera?.fov ?? 75);
    if (!knee.down(x.id, sysAt(x, eyesOf(proto(x.kind).def, x.s)), l?.p ?? middle(x))) { R.toast('Подойдите ближе'); return true; }
    then = l;
    return true;
  }
  /** The work goes on at the machine beside: the knee is before that one now. */
  function beside(x) { if (knee.id() !== x.id) knee.shift(x.id, sysAt(x, eyesOf(proto(x.kind).def, x.s)), middle(x)); }
  /** The case out of the hand to its place beside the machine, and up on its legs. */
  function standBy(x) {
    // `desk` of the data, the same way as the core counts it (region/nodes.rs).
    const [right, away, turn] = nodes.places[carOf(x).kind][x.kind].desk ?? DESK, a = x.place.yaw * DEG, f = g.frame, c = carOf(x), {p: o} = x.place;
    const at = [o[0] - Math.cos(a) * right - Math.sin(a) * away, o[2] + Math.sin(a) * right - Math.cos(a) * away];
    const l = f.toLocal(R.vehicles.toSys(x.car, [at[0], 0.35, at[1]])), y = surfaceBelow(f, l, 0.2, 2);
    if (y == null || ctx.rig.cur) return true;
    const p = f.toSys([l[0], y, l[2]]), q = qmul(c.q, qYawPitch(a + PI + turn * DEG, 0)), pl = f === g.shipFrame ? null : R.ground.placeAt(p, 0), w = qunrot(pl ? pl.frame.q : f.q, qrot(q, [0, 0, 1]));
    setDown = {id: ctx.held.id, t: g.t};
    return ctx.put({p, q: new THREE.Quaternion(q[1], q[2], q[3], q[0]), yaw: Math.atan2(w[0], w[2]), ok: true});
  }
  /** Up on its legs, or down again and shut. */
  function unfold(e, on) {
    if (ctx.rig.cur) return true;
    if (!on && !loose.pack(e.id)) { R.toast('На лотке целый узел', 'сначала верните его на место'); return true; }
    ctx.leanFor(e.sys, 0.8);
    const k = kits.get(e.id), at = on || !k ? mad(e.sys, R.game.frameUp(g.frame), 0.12) : kits.sys(k, kits.at.body());
    return ctx.play(ctx.clip('reach', {target: at, s: 0.6, at: 0.42, side: ctx.held ? -1 : 1, low: on, run: () => {
      if (on) kits.opens(e.id);
      if (R.act('diag_open', {kit: e.id, on, legs: E.legs}, e.sys, D.kit.reach).ok) { if (!on) loose.sweep(e.id); R.sfx('gkCase', {gain: 0.5, at: e.sys}); R.sfx('gkLid', {gain: 0.4, at: e.sys, delay: 0.25}); }
      ctx.store.sync();
    }}));
  }
  /** With the case in the hand: does it stand on its tripod when it is put down? */
  function tripod() { E.legs = !E.legs; R.sfx('nodeLock', {gain: 0.35, at: R.game.eyeWorld()}); return true; }
  const stand = createStand(R, (car) => [...all.values()].filter((x) => x.car === car));
  /** A finger on the laptop's screen. */
  function button({x, kit, button: id, p}) {
    if (!ctx.rig.cur) ctx.play(ctx.clip('press', {target: p, s: 0.34, at: 0.34, side: ctx.held ? -1 : 1}));
    R.sfx('ui', {kind: 'select', gain: 0.4});
    if (id === 'swap') { const v = go(x, 'forge_repair_swap'); if (v.ok) R.toast('Стоит новый узел', `${v.paid} кр`, 4); } else R.act('diag_answer', {id: x.id, answer: id.slice(7)}, middle(x), 3.2);
    return true;
  }
  /** The dot may be on a neighbour that is nearer: then the key is not for here. */
  /** A door is a broad place beside the machines: it has the dot when its handle is nearer to the middle of the look. */
  const aside = (l) => Math.acos(clamp(l.along / l.d)); E.yields = (h) => !!h && aside(h) < aside(E.look);
  const mine = () => knee.on || !!E.hold || !!E.act || (!!E.look && !E.yields(R.vehicles.doorAt) && (idle() || R.mine('diag')));
  /** Only a look at what is well and shut, with no case in the hand: a man, a thing or a crate before it goes first. */
  const idle = () => !!E.look?.x && !E.look.kit && !knee.on && !E.hold && !E.act && !!stateOf(E.look.x).none && ctx.held?.kind !== D.kit.thing;
  const HANDS = ['KeyE', 'KeyF', 'KeyX', 'KeyG'];
  function press(code, last = false) {
    if (idle() !== last) return false;
    if (knee.on && STEPS.includes(code)) return true; // the knee moves by them, whatever the hands hold
    if (knee.on && RISE.includes(code)) { letGo(true); if (E.hold) loose.back(); knee.up(); return true; }
    if ((knee.on && knee.moving) || E.act) return HANDS.includes(code);
    if (code === 'KeyX' && E.hold) { loose.back(); return true; }
    const l = E.look;
    if (!l) return code === 'KeyE' && !!E.hold;
    if (!mine()) return false;
    if (code === 'KeyR' && l.what === 'stand') return tripod();
    if (code === 'KeyF') return l.kit ? unfold(l.kit.e, false) : false;
    if (code !== 'KeyE') return false;
    if (ctx.held && ctx.two(ctx.held.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    const {x} = l, sound = (name, gain = 0.5) => R.sfx(name, {gain, at: l.p});
    switch (l.what) {
      case 'stand': return standBy(x);
      case 'module': return kneel(x);
      case 'step': case 'back': case 'power': case 'lock': case 'pull': case 'put': case 'tape': if (!knee.on) return kneel(x, l); beside(x); return start(l);
      case 'hidden': R.toast('Гнёзда под крышкой', `X — вернуть щуп, потом: ${x.M[x.on.indexOf(false)].step.open}`, 3); return true;
      case 'held': R.toast(x.m.units.find((u) => u.id === l.unit).name, `сначала: ${x.node.lock.open}`, 2.5); return true;
      case 'empty': { const it = loose.lying(x, l.unit); if (it) loose.take(it); else loose.out(x, l.unit, caseOf(x)?.cause === l.unit); return true; }
      case 'socket': {
        const w = E.hold.which;
        if (l.which !== w) { R.toast(`Это гнездо ${l.which === 'a' ? 'А' : 'Б'}`, w === 'a' ? 'жёлтый щуп — в А' : 'синий щуп — в Б', 2.5); sound('nodeDead'); return true; }
        E.hold = null; loose.send(w, 'socket'); sound('nodeLock', 0.4); return true;
      }
      case 'unplug': loose.pickProbe(x, l.which, loose.wands[l.which].kit); return true;
      case 'probe': loose.pickProbe(x, l.which, l.kit); return true;
      case 'roll': loose.takeRoll(x, l.kit); sound('nodeGrip'); return true;
      case 'spare': loose.takeSpare(x, l.kit, l.nest); sound('forgeTake'); return true;
      case 'fill': { if (!x) return true; const v = R.act('diag_fill', {kit: l.kit.id, machine: x.kind, nest: l.nest}, l.p, D.kit.reach); if (v.ok) { sound('forgeSeat'); R.toast(l.name, v.paid > 0 ? `${v.paid} кр` : 'обменяли без доплаты', 2.5); } return true; }
      case 'old': loose.take(l.item); sound('forgeTake'); return true;
      case 'tray': case 'dock': loose.back(); return true;
      case 'button': return button(l);
      case 'card': { const v = R.act('diag_card', {kit: l.kit.id}, l.p, D.kit.reach); if (v.ok) sound(v.on ? 'gkClamp' : 'forgeTake', 0.4); return true; }
      default: return true;
    }
  }

  // ------------------------------------------------------------ each step
  const spring = (v, to, k, dt) => (Math.abs(to - v) < 1e-3 ? to : v + (to - v) * (1 - Math.exp(-dt * k)));
  /** What the eyes find at a machine with this cause: the answer the program thinks the likeliest. */
  const seen = new Map();
  function signOf(kind, cause) {
    const key = `${kind}/${cause}`, {ask, causes} = D.codes[kind], eye = causes[cause]?.eye ?? {};
    if (!seen.has(key)) seen.set(key, ask.answers.reduce((a, q) => ((eye[q.id] ?? 0) > (eye[a.id] ?? 0) ? q : a)).flow);
    return seen.get(key);
  }
  function pose(x, r, dt) {
    const {S} = x, a = E.act?.x === x ? E.act : null, p = a ? stick(a.p) : 0;
    S.t += dt; S.live = r.live;
    for (let j = 0; j < S.k.length; j++) S.k[j] = a?.j === j ? (a.what === 'back' ? 1 - p : p) : spring(S.k[j], x.on[j] ? 1 : 0, 11, dt);
    S.on = a?.what === 'power' ? (r.live ? 1 - p : p) : spring(S.on, r.live ? 1 : 0, 14, dt);
    for (let i = 0; i < S.l.length; i++) S.l[i] = a?.what === 'lock' && a.i === i ? a.p : spring(S.l[i], i < r.bolts ? 1 : 0, 10, dt);
    // The same shape, only a little bent while it is broken and shut.
    S.hurt = spring(S.hurt, r.code && !r.patched && done(r) === 0 && a?.what !== 'step' ? 0.45 : 0, 5, dt);
    S.flow = wellOf(x, r) ? 1 : signOf(x.kind, r.cause);
    if (x.kick && (x.kick.t += dt / 0.32) >= 1) x.kick = null;
    const j = x.kick?.j ?? null, was = j != null ? S.k[j] : 0;
    if (j != null) S.k[j] = clamp(was + (was > 0.5 ? -1 : 1) * Math.sin(PI * x.kick.t) * 0.07 * (1 - x.kick.t));
    x.rig.pose(S);
    if (j != null) S.k[j] = was;
    const open = S.k.some((v) => v > 0.02);
    for (const {id} of x.m.units) {
      const U = x.rig.B.units[id], w = x.ways[id] = a?.what === 'pull' && a.unit === id ? p : spring(x.ways[id], 0, 16, dt), geo = U.shape(r.cause === id && r.units[id] !== 'new');
      U.mesh.position.set(U.p[0] + U.way[0] * w, U.p[1] + U.way[1] * w, U.p[2] + U.way[2] * w); U.mesh.visible = open && !out(r, id);
      if (U.mesh.geometry !== geo) U.mesh.geometry = geo;
    }
    // The tape goes on band by band under the hand, then it hardens.
    const tape = a?.tape ? a.p : r.patch || (r.patched && done(r) === 0) ? 1 : 0;
    if (tape > 0 && !x.bands.length) { const {w, d, at = [0, 0, 0]} = x.rig.def.tape; for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bandGeo(w, d), solid()); b.position.set(...at); if (x.rig.def.flat) b.rotation.set(-PI / 2, 0, i * 1.05); else { b.position.y += (1 - i) * 0.085; b.rotation.z = (i - 1) * 0.09; } b.userData.noCast = true; x.root.add(b); x.bands.push(b); } }
    x.bands.forEach((b, i) => { const k = ease(clamp(tape * 3 - i)); b.visible = k > 0.02; b.scale.set(Math.max(k, 1e-3), 1, Math.max(k, 1e-3)); });
  }
  function face(x, r) {
    const [text, tone] = word(r); x.lamp.material = glow(tone);
    if (!x.rig) return;
    x.lamp1.material = glow(tone); x.lamp1.visible = (tone !== 'bad' && !r.test) || Math.floor(g.t * 2.5) % 2 === 0;
    x.strip.draw(`${text}|${tone}`, (c, w, h) => {
      let px = Math.min(48, Math.round(h * 0.54)); c.font = `700 ${px}px ${FONT}`; while (c.measureText(text).width > w - 100 && px > 24) c.font = `700 ${--px}px ${FONT}`;
      c.fillStyle = '#11181d'; c.fillRect(0, 0, w, h); c.fillStyle = {ok: '#b9d8c4', bad: '#ff9d8f', warn: '#ffd08a', calm: '#a8e6fb'}[tone]; c.textBaseline = 'middle'; c.fillText(text, 88, h / 2 + 2);
    });
  }

  // The place of the next move blinks for who has the laptop open beside him.
  const ring = new THREE.Mesh(once('node:hint', () => { const k = new Kit(); k.z([[0.85, 0], [1, 0], [1, 0.05], [0.85, 0.05], [0.85, 0]], {c: 0x7fe0ff, r: 0.4, g: 2.0}, 0, [0, 0], 40); return k.merge(); }), solid());
  ring.userData.noCast = true; ring.visible = false;
  /** Where a planned move is, in the vehicle's frame. */
  function spotOf(x, q, k) {
    const G = x.rig.B.grip, U = x.rig.B.units[q.unit], on = (p) => (k ? toCar(x, kits.sys(k, p), new THREE.Vector3()) : null), mark = (m) => (m ? markCar(x, m, new THREE.Vector3()) : null);
    switch (q.what) {
      case 'step': case 'back': return mark(G.steps[q.j]);
      case 'power': return mark(G.power);
      case 'lock': return mark(G.locks[q.i]);
      case 'pull': return mark(U.hold);
      case 'put': return mark(U.seat);
      case 'probe': { const p = kits.at.probe(q.which); return E.hold?.which === q.which ? mark(G[q.which]) : loose.wands[q.which].at === 'dock' ? on([p[0], p[1], p[2] + 0.05]) : null; }
      case 'spare': case 'fill': return on(kits.at.spare(q.nest));
      case 'roll': return on(kits.at.tape());
      case 'tray': return on(kits.at.tray());
      case 'old': return loose.lying(x, q.unit)?.mesh.position.clone() ?? null;
      default: return null;
    }
  }
  function hint(x) {
    const r = x?.rig && stateOf(x), k = r && kitOf(x), q = k && !E.act && knee.on && !knee.moving && r.cause ? words.shown(x, r, k) : null, p = q && !q.secret ? spotOf(x, q, k) : null;
    ring.visible = !!p && Math.sin(g.t * 6) > -0.35;
    if (!p) return;
    if (ring.parent !== x.body) x.body.add(ring);
    toCar(x, R.eyeDir().eye, P1).sub(p).normalize(); ring.position.copy(p).addScaledVector(P1, 0.03); ring.quaternion.setFromUnitVectors(Z1, P1); ring.scale.setScalar(0.034 * (1 + 0.06 * Math.sin(g.t * 6)));
  }
  let hot = null;
  /** What the dot is on lights up. */
  function lights() {
    const l = E.act || !mine() ? null : E.look, m = l?.grip && !['put', 'empty', 'new'].includes(l.what) && l.grip.mesh.isMesh ? l.grip.mesh : null;
    if (hot && hot !== m) hot.material = solid();
    if (m) m.material = lit();
    hot = m;
    for (const k of kits.all.values()) k.hot = l?.kit === k ? {spare: `spare:${l.nest}`, probe: `probe:${l.which}`, roll: 'tape'}[l.what] ?? null : null;
  }

  /** The free mouse: the machine with its cover open and the case beside it are both whole in the picture. */
  function freely(x, dt) {
    if (!x?.rig) return false;
    const k = kitOf(x), {S} = x, was = S.k;
    if (!x.whole) { S.k = was.map(() => 1); x.rig.pose(S); x.whole = [...outline([x.rig.B.root], x.body)]; S.k = was.map(() => 0); x.rig.pose(S); x.whole.push(...outline([x.rig.B.root], x.body)); S.k = was; x.rig.pose(S); }
    if (k && k.k >= 1 && !k.whole) { const u = k.e.group.userData.thing; k.whole = outline([k.top, u.body, u.lid], k.e.group); }
    const pts = x.whole.map((p) => sysOf(x, V.set(...p))); if (k?.whole && k.k >= 1) pts.push(...k.whole.map((p) => kits.raw(k, p)));
    return R.free.frame({key: `${x.id}:${k?.id ?? ''}`, home: knee.home, pts}, dt);
  }

  /** Something goes on at it: it keeps its moving pieces. */
  const busy = (x, r) => !!r.cause || !r.live || done(r) > 0 || E.act?.x === x || E.hold?.x === x || knee.id() === x.id || x.S.k.some((v) => v > 0.002) || x.on.includes(true) || ['a', 'b'].some((w) => loose.plugged(x, w));
  const able = () => !g.seated && !g.anim && !R.screens.focus && !R.vehicles.riding && !R.devices.wrist?.open && !ctx.pack?.on && (!g.pose || (knee.on && !knee.moving));
  function step(dt) {
    const {eye, dir} = R.eyeDir(), hidden = R.vehicles.FLAG.hidden, wreck = R.vehicles.FLAG.wreck, cands = [], ok = able();
    let best = null, make = 1;
    const went = knee.went;
    E.look = null; knee.step(dt, !E.act); kits.step(dt); prepare();
    for (const c of R.vehicles.cars) {
      const places = c?.m?.group && nodes.places[c.kind], d = places && !(c.flags & hidden) ? dist(c.pos, eye) : 1e9;
      if (d > SEEN) continue;
      // A shape that is not made yet costs a moment: one in a frame.
      const lack = Object.keys(places).filter((p) => F.machines[p] && !ready.has(p));
      if (lack.length) { if (make-- > 0) { farGeo(lack[0]); ready.add(lack[0]); } continue; }
      const f = furnish(c); f.split = d < SPLIT + (f.split ? 1 : 0); f.all.visible = !f.split;
      for (const part in places) if (part !== 'wheel' && !all.has(`${c.id}/${part}`)) hang(c, part, places[part], null);
      if (d < WHEELS) for (const part in c.m.parts) if (part.startsWith('wheel') && !all.has(`${c.id}/${part}`) && pivotOf(c, part)) hang(c, part, placeOn(nodes, c.kind, part, pivotOf(c, part)), pivotOf(c, part));
    }
    for (const f of [...fleet.values()]) { const c = R.vehicles.byId(f.id); if (!c || c.m?.group !== f.body || c.flags & hidden || dist(c.pos, eye) > SEEN + 10) { f.all.removeFromParent(); fleet.delete(f.id); } }
    const near = [];
    for (const x of [...all.values()]) {
      const c = carOf(x), d = c && !(c.flags & hidden) ? dist(c.pos, eye) : 1e9;
      if (d > (x.pivot ? WHEELS : SEEN) + 10 || c.m.group !== x.body || (x.pivot && pivotOf(c, x.part) !== x.pivot) || !fleet.has(x.car)) { drop(x); continue; }
      follow(x);
      x.d = d < SPLIT + 4 ? dist(middle(x), eye) : d; x.speed = Math.abs(c.v ?? 0); x.vel = c.vel;
      if (x.d < NEAR + (x.rig ? 2 : 0)) near.push(x); else sleep(x);
    }
    near.sort((a, b) => a.d - (a.rig ? 0.3 : 0) - b.d + (b.rig ? 0.3 : 0));
    near.forEach((x, i) => { if (i < AWAKE || busy(x, stateOf(x))) { if (!x.rig) wake(x); } else sleep(x); });
    for (const x of all.values()) {
      const r = stateOf(x), c = carOf(x);
      x.far.visible = !x.rig && (!!x.pivot || fleet.get(x.car).split); x.mark.visible = !x.rig && x.d < LAMPS;
      if (x.rig && E.act?.x !== x) count(x, r);
      if (x.rig && x.d < 3 && x.speed < 0.4 && !(c.flags & wreck)) { if (ok && !E.act && (knee.on || faces(x.mat, x.rig.def.flat, toCar(x, eye, V)))) targets(x, r, cands); if (!best || x.d < best.d) best = x; }
      if (r.code && !r.patched && done(r) === 0 && x.d < 34) { Object.assign(x.sig, {d: x.d, speed: x.speed, vel: x.vel}); signs.step(x.sig, r, dt, (q) => sysAt(x, q)); if (x.ill === '') signs.burst(x.sig, (q) => sysAt(x, q)); }
      x.ill = r.code ?? '';
      if (x.d < LAMPS) face(x, r);
    }
    // Who moves along a vehicle on his knee comes to the next machine of it.
    if (knee.ready && knee.went > went && !E.act && !E.hold && best && best.d < (all.get(knee.id())?.d ?? 99) - 0.2) beside(best);
    const cur = E.cur = E.act?.x ?? (knee.on ? all.get(knee.id()) : null) ?? best;
    for (const k of kits.all.values()) {
      // The laptop speaks of the machine that is worked at, or of the nearest one; what is broken goes before what is well.
      let d1 = D.kit.near; k.x = null;
      if (knee.on && cur?.rig && kitOf(cur) === k) k.x = cur;
      else for (const x of all.values()) if (x.rig) { const d = dist(middle(x), k.e.sys); if (d < D.kit.near && d - (stateOf(x).cause ? 1 : 0) < d1) { d1 = d - (stateOf(x).cause ? 1 : 0); k.x = x; } }
      if (ok && !E.act) desk(k, k.x, eye, dir, cands);
    }
    if (cands.length) E.look = R.gaze(sharp(cands, eye, dir));
    if (E.look && !idle()) R.claim('diag', E.look.score - Math.max(0, E.look.bias ?? 0)); // one that is idle stands in nobody's way
    // E held all the way down goes on as the work.
    if (then && knee.ready) { then = null; if (g.keys.has('KeyE') && E.look?.grip) press('KeyE'); } else if (!knee.on) then = null;
    const h = E.hold;
    if (h && (!all.has(h.x.id) || !h.x.rig || h.x.d > 3.6 || (h.kit && !kits.get(h.kit.id)))) loose.back(true);
    work(dt);
    for (const x of all.values()) if (x.rig) pose(x, stateOf(x), dt);
    loose.step(dt);
    for (const k of kits.all.values()) if (k.k > 0.4) words.report(k, k.x);
    hint(cur); lights();
    // The case that was just put down rises.
    if (setDown) { const e = ctx.store.get(setDown.id); if (e?.where === 'world' && !ctx.rig.cur && !e.settle) { setDown = null; unfold(e, true); } else if (g.t - setDown.t > 4) setDown = null; }
    // The eyes come nearer to what is small: the machine, more so the screen.
    if (knee.ready && freely(cur, dt)) narrow = true;
    else if (knee.on) { const to = E.look?.kit && kits.onScreen(E.look.kit, eye, dir) ? READ : VIEW; g.fovAdd = lerp(g.fovAdd ?? 0, Math.min(0, to - fov0), 1 - Math.exp(-dt * 5)); narrow = true; } else if (narrow) { narrow = false; g.fovAdd = 0; }
  }

  // The folded case as a thing: F unfolds it where it stands.
  ctx.addFocus((eye, to) => {
    for (let i = to.length - 1; i >= 0; i--) {
      const o = to[i], e = o.e;
      if (o.kind !== 'thing' || e?.kind !== D.kit.thing || e.where !== 'world') continue;
      if (kits.get(e.id)) { to.splice(i, 1); continue; }
      o.keys = ['KeyF']; o.lines = () => [`${e.data.name} · ${ctx.kg(e.data.g)}`, 'E — взять · F — раскрыть'];
      o.press = (c) => (c === 'KeyF' ? unfold(e, true) : c === 'KeyE' ? ctx.soon(() => ctx.takeThing(e)) : false);
    }
  });

  return Object.assign(E, {
    step, press, middle, prompt: (last = false) => (mine() && idle() === last ? words.prompt() : null),
    /** The case is in the hand: down with it here, and up on its legs. */
    setHere() { if (ctx.rig.cur) return true; setDown = {id: ctx.held.id, t: g.t}; return ctx.put(); },
    tripod,
    /** Where the case in the hand would stand on a vehicle, and what is shown of it before. */
    spotFor(d, turn) { if (d.kind !== D.kit.thing) return null; const s = stand.onCar(g.body.yaw + (g.pose ? g.head.yaw : 0) + turn, E.legs); return s && {...s, shape: outlineOf(E.legs)}; },
    outline: (d) => (d?.kind === D.kit.thing ? outlineOf(E.legs) : null),
    /** For the bots: the next move, where it is, the way the mouse goes. */
    next(id) {
      const x = all.get(id);
      if (!x?.rig) return null;
      const k = kitOf(x), q = words.plan(x, stateOf(x), k), p = spotOf(x, q, k);
      return {...q, p: p ? sysOf(x, p) : null, kit: k?.id ?? null, hold: E.hold?.what ?? null};
    },
    /** For the bots: what the player is told of the next move, by the laptop and the visor. */
    told: (id) => { const x = all.get(id); return x?.rig ? words.shown(x, stateOf(x), kitOf(x)).say.toLowerCase() : ''; },
    deskOf: (id) => { const x = all.get(id); return x?.rig ? kitOf(x) : null; },
    fact(f) {
      const d = f.data ?? f, x = all.get(d.id);
      if (!x) return;
      const at = sysAt(x, [0, 0, 0.1]), code = D.codes[x.kind]?.code ?? '';
      if (f.kind === 'repair_test') R.sfx('forgeStart', {gain: 0.45, at});
      else if (f.kind === 'repair_done') { x.tried = 0; R.sfx('forgeFine', {gain: 0.7, at}); R.toast(d.how === 'patch' ? 'Скрутка держит' : `${x.m.name}: норма`, d.how === 'patch' ? '40 %, до мастерской доедет' : `код ${code} снят`, 5); } else if (f.kind === 'repair_tested' && !d.ok) { x.tried = news(stateOf(x)); R.sfx('forgeProbe', {gain: 0.7, at, bad: true}); R.toast(`Код ${code} остался`, 'причина в другом узле', 4); }
    },
    voices(A, ear) {
      const a = E.act, x = E.cur;
      if (a?.voice && a.v > 0.01) A[a.voice] = {gain: 0.34 * clamp(a.v + 0.2), k: clamp(a.v), pos: ear.toEar(a.aim(a.p))};
      if (!x?.rig || x.d > 8) return;
      const r = stateOf(x), pos = ear.toEar(middle(x)), near = ear.fall(x.d, 1, 8);
      if (r.live && x.kind === 'cooler') A.nodeFlow = {gain: 0.13 * near, k: x.S.flow, pos};
      if (r.live && r.code) A.nodeIll = {gain: 0.08 * near, pos};
    },
  });
}
