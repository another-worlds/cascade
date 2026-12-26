// A death on the road and the way back for one's things, by real keys, in Node
// without a picture (ADR 0117):
//   node tools/route-fell.mjs BUILD_DIR OUT_DIR [--only=whole,half]
// `whole`: the suit runs out of air on the road, the player wakes in the inn with
// nothing, walks to the garage, rents a rover, the wristband and the screen of the
// cab lead back, everything is taken, and it is the same as before. `half`: he
// takes a part, walks off, comes back for the rest, and gives the point up.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {openNodePage} from './node-page.mjs';
import {createPlayer} from '../demo/player.mjs';
import {goBy, here} from './calls-kit.mjs';
import {FIELD, TOWN} from './route-town.mjs';

const ALL = ['whole', 'half'];
const [build, outDir, ...rest] = process.argv.slice(2);
if (!build || !outDir) { console.error(`usage: node tools/route-fell.mjs BUILD_DIR OUT_DIR [--only=${ALL}]`); process.exit(2); }
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ALL;
mkdirSync(outDir, {recursive: true});
const page = await openNodePage(resolve(build), '?debug&fixed=1'), report = {ok: false, pass: {}, errors: [], numbers: {}};
const M = () => globalThis.__mvp, wrist = () => M().game.g.devices.wrist;

/** All that is on the body: id → where. */
function on(p) {
  p.R.refresh();
  const q = p.R.st.person, out = {};
  for (const k of ['hand', 'hands', 'sling', 'sling2', 'hip', 'back']) if (q[k]) out[q[k].id] = q[k].name;
  for (const t of [...(q.belt ?? []), ...(q.back?.items ?? [])]) if (t) out[t.id] = t.name;
  return out;
}
const mark = (p) => { p.R.refresh(); return p.R.st.fell?.[0] ?? null; };
const task = () => wrist().state.tasks().find((t) => t.src === 'fell') ?? null;
const lying = (p, names) => p.R.st.person.world.filter((t) => names.includes(t.name)).sort((a, b) => (b.kind === 'backpack') - (a.kind === 'backpack'));
/** Up to it on foot, E, and put away: G. */
function pick(p, t) {
  const [x, z] = here(p, t.pos);
  if (p.far(x, z) > 1.5) p.goTo([x, z], {near: 1.1, run: false});
  try { p.take(t.id, t.name); } catch (e) { const V = p.R.vehicles, c = V.byId('v_rover1'); e.more = {why: e.more, visor: p.visor(), riding: V.riding?.car?.id, focus: p.R.hands.focus?.e?.id, want: t.id, me: p.R.geo.xz(M().game.eyeWorld()), at: p.R.geo.xz(t.pos), car: p.R.geo.xz(c.pos)}; throw e; }
  p.press('KeyG'); p.still(); p.wait(0.3); p.R.refresh();
  p.must(`${t.name}: убрано на своё место`, !p.hand() && !!on(p)[t.id], p.visor().join(' / '));
}

const START = {whole: 'fell_air', half: 'fell_road'};
const PARTS = {
  whole(p) {
    const V = p.R.vehicles, had = on(p), where = p.R.geo.xz(M().game.eyeWorld()), t0 = p.g.t;
    p.given('у игрока рюкзак и оружие', Object.keys(had).length > 6, had);
    p.until('без воздуха игрок гибнет', () => p.g.pose?.kind === 'lie' && p.g.frame.id === 'hostel', 25);
    p.must('на койке у него ничего нет', !Object.keys(on(p)).length, on(p));
    const m = mark(p), at = p.R.geo.xz(m.at);
    p.must('точка там, где он упал', Math.hypot(at[0] - where[0], at[1] - where[1]) < 3, [at, where]);
    p.until('браслет пишет, где вещи', () => wrist().state.messages(5).some((x) => /остались там, где вы упали: Главный тракт/.test(x.text)), 5);
    p.must('задание «Ваши вещи» ведёт туда', wrist().state.trackedTask()?.src === 'fell' || !!task()?.target, task());
    // The map of the district has it too, whatever job the band leads to.
    const W = wrist(); p.press('Tab'); p.wait(0.6); p.press('KeyM'); p.wait(0.6);
    W.map.openBase('district'); p.wait(0.8); p.must('точка есть и на карте округа', W.map.items.some((x) => x.kind === 'fell'), W.map.items.map((x) => x.kind).slice(0, 12));
    p.press('Tab'); p.wait(5);
    p.press('KeyE'); p.until('он встал', () => !p.g.pose && !p.g.anim, 6);
    p.walk([[-2.6, 1], [-1.2, -0.4], [1.6, -0.4], [3.2, 1.6], [1.9, 3.4]].map(([x, z]) => ({frame: 'hostel', p: [x, 0, z]})), {tol: 0.25});
    const at3 = (frame) => ([x, z]) => ({frame, p: [x, 0, z]});
    p.walk([...[...TOWN, ...FIELD].map(at3('settlement')), ...[[3.2, 14], [3.2, 4]].map(at3('garage'))], {tol: 0.6, run: true, max: 300, from: 30});
    p.goTo([12.7, -1.3], {near: 0.4});
    const rent = p.R.screens.pointOf('garage_desk', 'rent:v_rover1'), cash = p.money();
    p.must('на стойке есть вездеход', !!rent, p.R.screens.buttons('garage_desk')); p.look(rent); p.press('KeyE'); p.wait(0.6);
    p.must('без вещей вездеход всё равно дают', p.money() < cash, p.visor().join(' / '));
    const car = 'v_rover1', c = V.byId(car);
    goBy(p, car, -2.0, 0.1, 0.5); p.use(V.toSys(c, [-1.05, 1.15, -0.1]), /за руль/); p.until('игрок сел', () => !!V.riding, 6); p.wait(1.2);
    report.numbers.walk_s = Math.round(p.g.t - t0);
    M().advance(0.12, {render: true});
    p.must('карта в кабине ведёт к вещам', /вещи/i.test(c.told?.dest?.name ?? ''), c.told?.dest);
    // Not onto the things: eighteen metres before them.
    const from = p.R.geo.xz(c.pos), long = Math.hypot(at[0] - from[0], at[1] - from[1]), k = 1 - 18 / long;
    p.must('можно ехать', V.autoTo({x: from[0] + (at[0] - from[0]) * k, z: from[1] + (at[1] - from[1]) * k}, {speed: 16}));
    const gap = () => { const q = p.R.geo.xz(c.pos); return Math.hypot(q[0] - at[0], q[1] - at[1]); };
    p.until('вездеход доехал', () => gap() < 40 && Math.abs(c.v) < 0.2, 420); V.autoStop(); p.must('он встал рядом, а не на вещах', gap() > 5, gap());
    p.press('KeyY'); p.until('игрок вышел', () => !V.riding && !p.g.anim, 8); p.wait(0.6);
    report.numbers.back_s = Math.round(p.g.t - t0); p.R.refresh();
    const list = lying(p, m.names).filter((t) => had[t.id]);
    p.must('всё лежит, как упало', list.length === m.names.length, [list.map((t) => t.name), m.names]);
    for (const t of list) pick(p, t);
    const now = on(p), lost = Object.keys(had).filter((id) => !now[id]);
    p.must('при нём снова всё, что было', !lost.length, lost.map((id) => had[id]));
    p.wait(1);
    p.must('точка погасла', !mark(p) && !task(), mark(p));
    p.must('браслет сказал об этом', wrist().state.messages(5).some((x) => /забраны/.test(x.text)));
    report.numbers.all_s = Math.round(p.g.t - t0);
  },
  half(p) {
    const m = mark(p), all = lying(p, m.names).filter((t) => Math.hypot(...t.pos.map((v, i) => v - m.at[i])) < 3);
    p.given('у дороги лежит несколько вещей', all.length >= 5, all.map((t) => t.name));
    pick(p, all[0]); pick(p, all[1]);
    p.must('точка светится, пока там что-то есть', mark(p)?.names.length === m.names.length - 2, mark(p));
    // Away and back: nobody took the rest, and the band still knows.
    const far = () => Math.hypot(...M().game.eyeWorld().map((v, i) => v - m.at[i])), way = p.R.geo.xz(M().game.eyeWorld());
    for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { if (far() > 45) break; p.look(p.R.geo.point(way[0] + x * 300, way[1] + z * 300, 1.6)); p.hold(['KeyW', 'ShiftLeft'], 14); }
    p.wait(0.5);
    p.must('ушёл', Math.hypot(...M().game.eyeWorld().map((v, i) => v - m.at[i])) > 42, far());
    p.until('браслет снова ведёт к оставшемуся', () => wrist().state.target?.task === task()?.id, 5);
    for (let i = 0; i < 12 && far() > 3; i++) { p.look(m.at); p.hold(far() > 9 ? ['KeyW', 'ShiftLeft'] : 'KeyW', far() > 9 ? 2 : 0.6); }
    p.must('вернулся по браслету', far() < 4, far());
    pick(p, lying(p, mark(p).names).filter((x) => x.id !== all[0].id)[0]);
    const left = mark(p)?.names.length; p.must('ещё одной вещью меньше', left === m.names.length - 3, {was: m.names, now: mark(p)?.names, on: on(p)});
    // The rest he does not want: the band is told so, twice, on its own page.
    const {kind, ...a} = task().drop; p.must('от точки можно отказаться', p.R.act(kind, a, null, 0).ok);
    p.R.refresh(); p.must('точки нет, вещи лежат дальше', !mark(p) && lying(p, m.names).length >= left, p.R.st.fell);
  },
};

for (const part of only) {
  const t = Date.now(); page.errors.length = 0;
  try {
    if (!M().debug.jump(START[part])) throw new Error(`no start ${START[part]}`);
    const p = createPlayer(); p.wait(0.4); M().game.g.toast = null;
    PARTS[part](p); p.after();
    if (page.errors.length) throw new Error(page.errors[0]);
    report.pass[part] = true;
  } catch (e) { report.pass[part] = false; report.errors.push(`${part}: ${e.message}${e.more == null ? '' : ` (${typeof e.more === 'string' ? e.more : JSON.stringify(e.more)})`}`.slice(0, 900)); }
  console.log(part, report.pass[part] ? 'ok' : 'NOT', `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(report.numbers));
}
report.ok = only.every((x) => report.pass[x]) && !report.errors.length;
writeFileSync(join(outDir, 'route-fell.json'), JSON.stringify(report, null, 1));
console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 5).join('\n'));
process.exit(report.ok ? 0 : 1);
