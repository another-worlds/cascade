// Somebody else's truck by real keys, in Node without a picture (ADR 0108, 0109):
//   node tools/route-truck.mjs BUILD_DIR OUT_DIR [--only=wait,fuse,oust,armed,own]
// `fuse`: the current of its battery off and the fuse out, as Alex did it on 25
// December: it stands, dark, the driver says so, and when nobody is at it he puts
// it back and drives on. `oust`: the driver is pulled out by hand, stands there and
// tells of it, the player drives the truck away with its load. `armed`: with the
// carbine in the hands he obeys at once. `own`: the player's own rover without its
// battery does not go and its screens are black. `wait`: behind one's rover that
// shuts the lane others wait, go round or shove, nobody drives through it.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {openNodePage} from './node-page.mjs';
import {createPlayer} from '../demo/player.mjs';
import {lead} from '../demo/knee.mjs';
import {caseOut, goBy} from './calls-kit.mjs';

const ALL = ['wait', 'fuse', 'oust', 'armed', 'own'];
const [build, outDir, ...rest] = process.argv.slice(2);
if (!build || !outDir) { console.error(`usage: node tools/route-truck.mjs BUILD_DIR OUT_DIR [--only=${ALL}]`); process.exit(2); }
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ALL;
mkdirSync(outDir, {recursive: true});
const page = await openNodePage(resolve(build), '?debug&fixed=1'), report = {ok: false, pass: {}, errors: [], numbers: {}};
const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const says = (p) => { p.R.refresh(); return (p.R.st.story.says ?? []).slice(-6).map((s) => s.text).join(' | '); };
const st = (p, id) => { p.R.refresh(); return p.R.st.vehicles.find((v) => v.id === id); };
const FL = (p) => p.R.vehicles.FLAG;
/** The truck of the start, whole and standing. */
function truck(p) {
  const V = p.R.vehicles, e = p.R.eyeDir().eye, t = V.near(e, 60).filter((c) => c.kind === 'truck')[0];
  p.given('рядом стоит чужой «Вол»', !!t && Math.abs(t.v) < 0.2 && t.driver === 1, t && [t.id, t.v, t.driver]);
  return t;
}
const mine = (p) => p.R.st.vehicles.find((v) => v.mine && v.kind === 'rover' && /на выезде/.test(v.name)).id;
/** At a machine that is well: the case beside it, down on a knee, its current off. */
function dead(p, car, kind, side) {
  const L = p.R.diag.engine, id = `${car}/${kind}`, x = () => L.all.get(id);
  goBy(p, car, side, p.R.vehicles.partPoint(car, kind).local[2], 0.4);
  p.until('узел нарисован', () => !!x()?.rig, 8);
  p.use(L.middle(x()), /поставить кейс рядом/); p.wait(2.4);
  for (let i = 0; i < 6 && !L.knee.on; i++) { p.look(L.middle(x())); p.wait(0.2); p.press('KeyE'); p.wait(0.6); }
  p.until('игрок присел к узлу', () => L.knee.ready && !L.knee.moving, 5); p.wait(0.4);
  lead(p, () => L.markSys(x(), x().rig.B.grip.power), 'выключить ток');
  p.R.refresh(); p.must('ток узла снят', L.stateOf(x()).live === false, L.stateOf(x()));
  return x();
}
const PARTS = {
  fuse(p) {
    const t = truck(p), V = p.R.vehicles; caseOut(p);
    dead(p, t.id, 'battery', 2.5);
    p.until('«Вол» погас', () => !!(V.byId(t.id).flags & FL(p).dark), 4);
    const at = V.byId(t.id).pos.slice(); p.wait(90);
    p.must('без батареи он стоит, сколько ни жди', gap(at, V.byId(t.id).pos) < 1, gap(at, V.byId(t.id).pos));
    p.must('водитель вышел и говорит об этом', /Кто вынул деталь/.test(says(p)), says(p));
    p.press('KeyC', 0.2); p.wait(1.5); goBy(p, t.id, 9, 12, 1);
    p.until('водитель вернул деталь и поехал', () => gap(at, V.byId(t.id).pos) > 25, 70);
    p.must('он сказал, что поставил сам', /Поставил обратно сам/.test(says(p)), says(p));
  },
  oust(p, armed = false) {
    const t = truck(p), V = p.R.vehicles, door = () => V.toSys(V.byId(t.id), [-1.42, 1.55, V.byId(t.id).def.seats[0].exit[2]]);
    const load = (st(p, t.id).load ?? []).filter(Boolean).length;
    goBy(p, t.id, -2.3, V.byId(t.id).def.seats[0].exit[2], 0.35);
    if (armed) { p.press('Digit2'); p.wait(1.4); p.given('карабин в руках', p.R.law.armed, p.R.st.person?.hand); }
    p.look(door()); for (let i = 0; i < 12 && !p.says(/E держать — выгнать водителя/); i++) { p.wait(0.25); p.look(door()); }
    p.must('визор предлагает выгнать водителя и говорит, чем это грозит', p.says(armed ? /это угроза/ : /это нападение/), p.visor().join(' / '));
    p.press('KeyE', 0.2); p.wait(0.3); p.must('короткое нажатие его не трогает', V.byId(t.id).driver === 1);
    // A driver put out in an earlier part may still stand by his own truck: this one is new.
    const old = new Set(p.R.calls.men.keys()), out = () => [...p.R.calls.men].find(([k]) => k.startsWith('out:') && !old.has(k))?.[1];
    p.look(door()); p.press('KeyE', armed ? 0.6 : 1.2); p.wait(0.6);
    p.until('водитель вышел', () => V.byId(t.id).driver === 0 && !!out(), 4);
    p.wait(7); const man = out();
    p.must('он стоит рядом', gap(man.w.M.pos, V.byId(t.id).pos) < 16, gap(man.w.M.pos, V.byId(t.id).pos));
    p.must('и говорит, что думает', armed ? /всё видел/.test(says(p)) : /патруль вызову/.test(says(p)), says(p));
    p.R.refresh(); p.must('груз остался на нём', (st(p, t.id).cells ?? []).filter(Boolean).length === load && load > 0, [load, st(p, t.id).cells]);
    if (armed) return;
    p.use(door(), /угнать чужой грузовик/); p.until('игрок за рулём', () => !!V.riding, 7); p.wait(1);
    const from = V.byId(t.id).pos.slice(); p.hold('KeyW', 9);
    p.must('«Вол» едет с игроком', gap(from, V.byId(t.id).pos) > 18, gap(from, V.byId(t.id).pos));
  },
  armed(p) { PARTS.oust(p, true); },
  own(p) {
    const id = mine(p), V = p.R.vehicles; caseOut(p, id);
    dead(p, id, 'battery', 2.2); p.press('KeyC', 0.2); p.wait(1.4);
    goBy(p, id, 0, 5, 0.8); goBy(p, id, -2.0, 0.1, 0.4);
    p.use(V.toSys(V.byId(id), [-1.05, 1.15, -0.1]), /за руль/); p.until('игрок сел', () => !!V.riding, 6); p.wait(1);
    p.until('экраны чёрные', () => V.byId(id).told?.dark === true, 4, () => p.M.liveFrame());
    const at = V.byId(id).pos.slice(); p.hold('KeyW', 4);
    p.must('без батареи вездеход не едет', gap(at, V.byId(id).pos) < 1.5, gap(at, V.byId(id).pos));
  },
  wait(p) {
    // The rover across the lane before the truck; the truck wants to go on after its while.
    const t = truck(p), id = mine(p), V = p.R.vehicles; goBy(p, id, -2.0, 0.1, 0.4);
    p.use(V.toSys(V.byId(id), [-1.05, 1.15, -0.1]), /за руль/); p.until('игрок сел', () => !!V.riding, 6); p.wait(0.8);
    const [x, z] = p.R.geo.xz(V.toSys(V.byId(t.id), [-3.6, 0, -13])); V.autoTo({x, z}, {speed: 8}); p.until('вездеход впереди «Вола»', () => !!V.auto?.done || Math.abs(V.byId(id).v) < 0.1 && gap(V.byId(id).pos, V.byId(t.id).pos) < 17, 40);
    V.autoStop(); p.press('Space', 1); p.press('KeyY'); p.until('игрок вышел', () => !V.riding && !p.g.anim, 8); goBy(p, id, -7, 0, 1);
    const box = (c) => { const f = V.toSys(c, [0, 0, -1]), o = V.toSys(c, [0, 0, 0]), a = p.R.geo.xz(o), b = p.R.geo.xz(f), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return {a, f: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], hw: c.def.wid / 2, hl: c.def.len / 2}; };
    const inside = (A, B) => { let least = 9; for (const n of [A.f, [A.f[1], -A.f[0]], B.f, [B.f[1], -B.f[0]]]) { const r = (Q) => Q.hl * Math.abs(Q.f[0] * n[0] + Q.f[1] * n[1]) + Q.hw * Math.abs(Q.f[1] * n[0] - Q.f[0] * n[1]), d = r(A) + r(B) - Math.abs((A.a[0] - B.a[0]) * n[0] + (A.a[1] - B.a[1]) * n[1]); least = Math.min(least, d); } return Math.max(0, least); };
    let worst = 0; const from = V.byId(t.id).pos.slice();
    p.until('«Вол» уехал дальше', () => gap(from, V.byId(t.id).pos) > 60, 260, () => { for (const c of V.cars) if (c && c.id !== id && !(c.flags & FL(p).hidden) && gap(c.pos, V.byId(id).pos) < 14) worst = Math.max(worst, inside(box(c), box(V.byId(id)))); });
    report.numbers.deepest_m = +worst.toFixed(2);
    p.must('никто не проехал сквозь вездеход', worst < 0.25, worst);
  },
};
for (const part of only) {
  const M = globalThis.__mvp, t = Date.now(); page.errors.length = 0;
  let p = null;
  try {
    if (!M.debug.jump('truck_stands')) throw new Error('no start truck_stands');
    p = createPlayer(); p.wait(0.4); M.game.g.toast = null;
    PARTS[part](p); p.after();
    if (page.errors.length) throw new Error(page.errors[0]);
    report.pass[part] = true;
  } catch (e) { report.pass[part] = false; report.errors.push(`${part}: ${e.message}${e.more == null ? '' : ` (${typeof e.more === 'string' ? e.more : JSON.stringify(e.more)})`} ${JSON.stringify(p?.scene?.() ?? {})} ${e.more == null && !e.whose ? e.stack?.split('\n').slice(1, 4).join(' ') : ''}`); }
  console.log(part, report.pass[part] ? 'ok' : 'NOT', `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(report.numbers), p ? says(p).slice(0, 300) : '');
}
report.ok = only.every((x) => report.pass[x]) && !report.errors.length;
writeFileSync(join(outDir, 'route-truck.json'), JSON.stringify(report, null, 1));
console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 5).join('\n'));
process.exit(report.ok ? 0 : 1);
