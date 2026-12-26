// The navigator in the cab by real keys, in Node without a picture (ADR 0112):
//   node tools/route-nav.mjs BUILD_DIR OUT_DIR [--only=way,names,finger,second,any]
// `way`: a target of the wristband, the way along the roads, the distance and the
// minutes fall while one drives, the next turn is told by its road, it ends there.
// `names`: only who says his name is on the map, a raider is not, and nobody's
// goal or load is told. `finger`: the scale by a finger on the map itself, and it
// chooses again by itself. `second`: from the right seat of «Вол» he reads who is
// near, measures a silent one, passes one mark over, and reads it at the wheel. `any`: a player who presses what he likes for minutes:
// the screens never break and never say a number that is none.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {openNodePage} from './node-page.mjs';
import {createPlayer} from '../demo/player.mjs';

const ALL = ['way', 'names', 'finger', 'second', 'any'];
const [build, outDir, ...rest] = process.argv.slice(2);
if (!build || !outDir) { console.error(`usage: node tools/route-nav.mjs BUILD_DIR OUT_DIR [--only=${ALL}]`); process.exit(2); }
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ALL;
mkdirSync(outDir, {recursive: true});
const page = await openNodePage(resolve(build), '?debug&fixed=1'), report = {ok: false, pass: {}, errors: [], numbers: {}};
const M = () => globalThis.__mvp, wrist = () => M().game.g.devices.wrist;
/** The screens as they are drawn now. */
const told = (p) => { M().advance(0.12, {render: true}); return p.R.vehicles.riding.car.told; };
const lead = (node) => wrist().map.setTarget({...wrist().state.resolve({node}), kind: 'node'});
/** Every number of the page is one. */
function sound(v, path = 's') {
  if (typeof v === 'number') return Number.isFinite(v) ? null : `${path} = ${v}`;
  if (Array.isArray(v)) { for (let i = 0; i < Math.min(v.length, 6); i++) { const e = sound(v[i], `${path}[${i}]`); if (e) return e; } return null; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'roads' || k === 'nodes') continue; const e = sound(x, `${path}.${k}`); if (e) return e; }
  return null;
}

const START = {way: 'car-truck', names: 'car-truck', finger: 'car-truck', second: 'car-truck', any: 'car-truck'};
const PARTS = {
  way(p) {
    let s = told(p);
    p.must('без цели карта есть, и назван ближний посёлок', !!s.map && !s.dest && !!s.map.near?.name, s.map?.near);
    lead('smelter'); s = told(p);
    p.must('цель на экране: имя, метры, минуты', /Горн/.test(s.dest?.name) && s.dest.dist > 2000 && s.map.eta > 60, [s.dest, s.map.eta]);
    p.must('путь идёт по дорогам', s.map.route?.length > 100);
    p.must('поворот назван дорогой', s.map.turnRoad === 'Литейная дорога', [s.dest.next, s.map.turnRoad]);
    p.must('заряда хватает, и видно сколько уйдёт', s.map.enough && s.map.need > 0 && s.map.need < 40, s.map.need);
    const V = p.R.vehicles; V.park(false); V.autoTo({node: 'smelter'});
    let last = s.dest.dist, up = 0, near = null;
    const t0 = p.g.t, eta = s.map.eta;
    for (let i = 0; i < 90 && !V.auto?.done; i++) {
      p.wait(5); s = told(p);
      const bad = sound(s); p.must('на экране нет пустых чисел', !bad, bad);
      if (!s.dest) break; // there: the wristband has taken the target off
      if (s.dest.dist > last + 25) up++;
      last = s.dest.dist;
      if (last < 200) near ??= s.map.step;
    }
    report.numbers.drive_s = Math.round(p.g.t - t0); report.numbers.eta_s = Math.round(eta);
    p.must('метры до цели только падают', up === 0, up);
    p.must('доехали, осталось мало', last < 120, last);
    p.must('перед местом карта ближе', near === 0, near);
    p.must('время было сказано верно', Math.abs(p.g.t - t0 - eta) < eta * 0.6, [p.g.t - t0, eta]);
  },
  names(p) {
    p.until('кто-то назвал себя', () => told(p).map.cars.length > 0, 90); const s = told(p), all = p.R.st.vehicles, by = (id) => all.find((v) => v.id === id);
    for (const h of [...s.map.cars, ...s.map.lost]) {
      p.must('у имени есть машина, и она не «Ржавых»', by(h.id) && by(h.id).owner !== 'raiders', h);
      p.must('не сказано, куда и с чем', !Object.keys(h).some((k) => ['to', 'goal', 'good', 'load', 'node'].includes(k)), Object.keys(h));
    }
    const foes = all.filter((v) => v.owner === 'raiders');
    p.must('машины «Ржавых» есть, а на карте их нет', foes.length > 0 && !foes.some((v) => s.map.cars.some((h) => h.id === v.id)), foes.length);
    // Radio: a truck that broke down is on the map, wherever it stands.
    for (let i = 0; i < 40 && !told(p).map.broken.length; i++) p.wait(20);
    p.must('вставший «Вол» отмечен по радио', told(p).map.broken.length > 0);
  },
  finger(p) {
    const V = p.R.vehicles, c = V.riding.car, r = c.m.screens.find((x) => x.id === 'main'), f = r.s;
    let s = told(p); const was = s.map.step;
    p.must('масштаб выбран сам', !s.map.manual);
    // The middle of the map on the glass.
    const y = 10 / 1020 + (r.h * 1020 / r.w - 78) / 2 / 1020, up = f.h / 2 - y * f.w, at = f.c.map((v, i) => v + f.y[i] * up);
    const press = () => { p.look(V.toSys(c, at)); told(p); p.press('KeyE'); p.wait(0.8); return told(p).map; };
    const seen = [press(), press(), press()].map((m) => [m.step, m.manual]);
    p.must('палец меняет масштаб: двор, дорога, округ', JSON.stringify(seen) === '[[0,true],[1,true],[2,true]]', seen);
    const back = press(); p.must('ещё раз, и масштаб снова сам', !back.manual && back.step === was, [back.step, was]);
  },
  second(p) {
    const V = p.R.vehicles, c = V.riding.car, tap = (what) => { const at = p.R.cabin.spot(c.id, what); p.must(`на экране есть ${what}`, !!at); p.look(at); told(p); p.press('KeyE'); p.wait(0.9); told(p); return c.second; };
    told(p); p.must('за рулём правых экранов не нажать', !p.R.cabin.pick()?.id?.includes(':near:') && !!c.pod);
    V.changeSeat(1); p.wait(2.5); told(p); p.must('игрок пересел направо', V.riding.seat === 1);
    p.until('рядом кто-то есть', () => { told(p); return c.second.rows.some((o) => o.hot > 0); }, 120);
    // One of them falls silent: his name goes, his warmth stays.
    const core = M().core, was = core.region_state, quiet = c.second.rows.find((o) => o.hot > 0 && o.dist < 1500) ?? c.second.rows.find((o) => o.hot > 0);
    core.region_state = function () { const s = JSON.parse(was.call(core)); s.voice.heard = s.voice.heard.filter((h) => h.id !== quiet.key); s.voice.warm = s.voice.warm.map((w) => (w.n === quiet.n ? {...w, named: false} : w)); return JSON.stringify(s); };
    try {
      p.wait(1.2); told(p);
      const key = `w${quiet.n}`, row = () => c.second.rows.find((o) => o.key === key);
      p.must('молчащий стоит первым, без имени и без метров', c.second.rows[0].key === key && row().name === 'без имени' && row().dist === null, c.second.rows);
      tap(`near:row:${key}`); p.must('стекло наведено на него', c.second.one.key === key && c.second.view.px > 0, c.second.view);
      const S = tap('near:range'); p.must('дальномер дал метры', row().dist > 0, S.rows);
      p.must('стекло говорит не больше, чем в нём точек', c.second.view.sure === c.second.view.px >= 39, c.second.view);
      tap('near:pass'); const m = c.told.mark; p.must('водителю ушла одна отметка: без имени, с метрами', m?.name === 'без имени' && m.dist > 0, m);
      p.wait(13); told(p); p.must('метры дальномера держатся недолго', row() ? row().dist === null : true, row());
      tap('heat:air'); p.must('эфир открыт', c.second.page === 'air'); tap('heat:heat'); p.must('и снова тепло', c.second.page === 'heat');
      V.changeSeat(0); p.wait(2.5); told(p); p.must('за рулём отметка на малом экране', c.told.mark?.age > 10 && V.riding.seat === 0, c.told.mark);
      tap('side:mark'); p.must('водитель убрал её', !c.told.mark);
      p.must('и видит свою машину: ход, груз, корпус', c.told.range > 0 && Number.isFinite(c.told.cargo_t), [c.told.range, c.told.cargo_t]);
    } finally { core.region_state = was; }
  },
  any(p) {
    let k = 20261226; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
    const KEYS = ['KeyW', 'KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS', 'Space', 'KeyL', 'KeyR', 'KeyE'], places = ['smelter', 'hub', 'farm', 'works', 'camp', 'icework'];
    p.R.vehicles.park(false);
    for (let i = 0; i < 260; i++) {
      if (!p.R.vehicles.riding) break;
      if (rnd() < 0.06) lead(places[Math.floor(rnd() * places.length)]);
      if (rnd() < 0.03) wrist().map.clearTarget();
      if (rnd() < 0.05) p.R.vehicles.nav.zoom();
      if (rnd() < 0.04) p.R.vehicles.changeSeat(rnd() < 0.5 ? 1 : 0);
      p.press(KEYS[Math.floor(rnd() * KEYS.length)], 0.2 + rnd() * 1.6);
      const s = told(p); if (!s) break;
      const bad = sound(s); p.must('экран цел, что бы игрок ни делал', !bad && !!s.map, bad);
    }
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
  } catch (e) { report.pass[part] = false; report.errors.push(`${part}: ${e.message}${e.more == null ? '' : ` (${typeof e.more === 'string' ? e.more : JSON.stringify(e.more)})`}`.slice(0, 700)); }
  console.log(part, report.pass[part] ? 'ok' : 'NOT', `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(report.numbers));
}
report.ok = only.every((x) => report.pass[x]) && !report.errors.length;
writeFileSync(join(outDir, 'route-nav.json'), JSON.stringify(report, null, 1));
console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 5).join('\n'));
process.exit(report.ok ? 0 : 1);
