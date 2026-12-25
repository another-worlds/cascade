// The jobs of a repairman by real keys, in Node without a picture (ADR 0107):
//   node tools/route-calls.mjs BUILD_DIR OUT_DIR [--only=job,road,wrong,talk,whole,ready]
// `job`: at the garage's board a truck that broke down is taken, a rover is
// rented, the case out of its cab filled off the shelf, by one and by three.
// `road`: beside the truck, the case out of the rover, mended, paid, it drives
// on. `wrong`: the spares of another machine, the case at the wrong side, a tape
// instead, a part of the pay, it limps. `talk`: the job is given up, taken with
// the driver himself, and he says again what is to be done. `whole`: all of it in
// one go, from the board over the road at the wheel to the pay, and the load comes.
// `ready`: the same with the rover and the case that the mechanic makes ready, the
// case through the open door: how many seconds the scene takes.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {openNodePage} from './node-page.mjs';
import {createPlayer} from '../demo/player.mjs';
import {kneel, lead} from '../demo/knee.mjs';
import {caseByDoor, caseOut, dockOf, drives, driver, fix, goBy, job, said, setCase, task, told} from './calls-kit.mjs';

const ALL = ['job', 'road', 'wrong', 'talk', 'whole', 'ready'];
const [build, outDir, ...rest] = process.argv.slice(2);
if (!build || !outDir) { console.error(`usage: node tools/route-calls.mjs BUILD_DIR OUT_DIR [--only=${ALL}]`); process.exit(2); }
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ALL;
mkdirSync(outDir, {recursive: true});
const page = await openNodePage(resolve(build), '?debug&fixed=1'), report = {ok: false, pass: {}, errors: [], numbers: {}};

const START = {job: 'call_board', road: 'call_road', wrong: 'call_wrong', talk: 'call_road', whole: 'call_board', ready: 'call_board'};
const PARTS = {
  job(p) {
    p.wait(1);
    p.button('garage_jobs', '«Вол» встал'); p.button('garage_jobs', 'Взять');
    p.must('наряд взят с доски гаража', job(p)?.status === 'taken', job(p));
    if (!p.R.st.vehicles.some((v) => v.mine)) told(p, 'кейса нет', /Взять диагностический кейс/);
    // A rover of the garage: its case lies in the cab.
    if (!p.R.st.vehicles.find((v) => v.id === 'v_rover1').rented) {
      p.goTo([12.7, -1.3], {near: 0.4}); const cash = p.money(), at = p.R.screens.pointOf('garage_desk', 'rent:v_rover1');
      p.must('на стойке есть вездеход', !!at, p.R.screens.buttons('garage_desk')); p.look(at); p.press('KeyE'); p.wait(0.6);
      p.must('вездеход взят', p.money() < cash, p.visor().join(' / '));
    }
    told(p, 'кейс есть, запасные не те', /Взять в кейс запасные для Б-11/);
    caseOut(p, 'v_rover1');
    // By one, then the rest of the machine at once.
    const F = p.R.aid, S = F.shelf, col = 1, see = (row) => { const w = 0.48; p.look({in: 'garage', at: [S.at[0] - 3.36 / 2 + (col + 0.5) * w, 0.34 + (row + 0.5) * 0.52, S.at[2] + 0.4]}); };
    p.goTo([-7.9, -7.0], {near: 0.4}); see(0); p.wait(0.4);
    p.must('полка предлагает положить в кейс', p.says(/E — в кейс: \d+ кр/), p.visor().join(' / '));
    let was = p.money(); p.press('KeyE'); p.wait(0.6);
    const nests = () => { p.R.refresh(); return p.hand()?.module?.nests ?? []; };
    p.must('в кейсе одна деталь от Б-11', nests().filter((n) => /^battery\//.test(n)).length === 1 && p.money() <= was, nests());
    see(0); was = p.money(); p.press('KeyE', 0.9); p.wait(0.6);
    p.must('в кейсе все три от Б-11', nests().filter((n) => /^battery\//.test(n)).length === 3, `${nests()} / ${p.visor().join(' / ')}`);
    // A word of a crate that warms up may stand in the visor for its 3.5 s.
    p.until('полка говорит, что всё взято', () => { see(0); return p.says(/уже в кейсе/); }, 5);
    told(p, 'кейс собран', /Доехать до «Вола»/);
  },
  whole(p) {
    PARTS.job(p);
    const V = p.R.vehicles, j = job(p), car = 'v_rover1', c = V.byId(car), t0 = p.g.t;
    goBy(p, car, -2.0, 0.1, 0.5); p.use(V.toSys(c, [-1.05, 1.15, -0.1]), /за руль/); p.until('игрок сел с кейсом', () => !!V.riding, 6); p.wait(1.2);
    p.use(dockOf(p, car), /E — поставить/); p.until('кейс на месте в кабине', () => !p.hand(), 6); p.still();
    told(p, 'кейс в кабине', /Доехать до «Вола»/);
    const [x, z] = p.R.geo.xz(V.toSys(V.byId(j.car), [0.3, 0, 17]));
    p.must('за рулём можно ехать', V.autoTo({x, z}, {speed: 16}));
    const gap = () => Math.hypot(...V.byId(j.car).pos.map((v, i) => v - c.pos[i]));
    p.until('вездеход доехал до «Вола»', () => gap() < 26 && Math.abs(c.v) < 0.2, 420);
    V.autoStop(); p.wait(0.5); report.numbers.way_s = Math.round(p.g.t - t0);
    told(p, 'подъехал', /Принести диагностический кейс к узлу Б-11/);
    p.until('водитель заговорил', () => { p.R.refresh(); return /Кейс с собой/.test(said(p)); }, 15);
    p.use(dockOf(p, car), /E — взять/); p.until('кейс в руке', () => p.hand()?.kind === 'diagkit', 6); p.still();
    p.press('KeyY'); p.until('игрок вышел', () => !V.riding && !p.g.anim, 8); p.wait(0.6);
    const was = p.money(); setCase(p); fix(p, 'battery'); drives(p, j.car, was, j.pay);
    p.until('груз довезён, водитель пишет об этом', () => { p.R.refresh(); return /Довёз/.test(said(p)); }, 700); report.numbers.all_s = Math.round(p.g.t - t0);
  },
  ready(p) {
    p.wait(1); const t0 = p.g.t, N = report.numbers.ready = {}, V = p.R.vehicles, car = 'v_rover1', mark = (k) => { N[k] = Math.round(p.g.t - t0); };
    p.button('garage_jobs', '«Вол» встал'); p.button('garage_jobs', 'соберёт механик'); const j = job(p);
    p.must('наряд взят вместе с вездеходом', j?.status === 'taken', j);
    goBy(p, car, -2.0, 0.1, 0.5); p.until('механик собрала кейс', () => /Доехать до «Вола»/.test(task(p)), 12); mark('вездеход готов');
    const c = V.byId(car); p.use(V.toSys(c, [-1.05, 1.15, -0.1]), /за руль/); p.until('игрок сел', () => !!V.riding && !p.g.anim, 6);
    const [x, z] = p.R.geo.xz(V.toSys(V.byId(j.car), [0.3, 0, 13])); p.must('за рулём можно ехать', V.autoTo({x, z}, {speed: 19}));
    const gap = () => Math.hypot(...V.byId(j.car).pos.map((v, i) => v - c.pos[i])); p.until('доехал', () => gap() < 24 && Math.abs(c.v) < 0.2, 420); V.autoStop(); mark('доехал');
    p.press('KeyY'); p.until('вышел', () => !V.riding && !p.g.anim, 8); const was = p.money(); caseByDoor(p, car); setCase(p); fix(p, 'battery'); drives(p, j.car, was, j.pay); mark('«Вол» уехал');
  },
  road(p) {
    const j = job(p), was = p.money();
    told(p, 'приехал', /Принести диагностический кейс к узлу О-21/, /Кейс с собой/);
    caseOut(p); told(p, 'достал кейс', /Поставить кейс у узла О-21/, /Неси кейс к О-21/, 45);
    setCase(p); told(p, 'раскрыл у узла', /Починить О-21/, /ждёт груз/, 45);
    fix(p, 'cooler');
    drives(p, j.car, was, j.pay);
    p.must('он поблагодарил', /Заработало/.test(said(p)), said(p));
    p.must('наряда больше нет', !p.R.st.calls.jobs.some((x) => x.id === j.id));
  },
  wrong(p) {
    const j = job(p), was = p.money(), L = p.R.diag.engine;
    caseOut(p);
    // At the other side first: on the ground behind the truck's right flank.
    goBy(p, j.car, 3.0, 6.4, 0.8); goBy(p, j.car, 3.2, 1.0, 0.5); p.look(p.R.vehicles.toSys(p.R.vehicles.byId(j.car), [3.4, 0, -0.6])); p.press('KeyF'); p.wait(2);
    told(p, 'поставил не с той стороны', /Сложить кейс \(F\) и поставить у узла О-21/, /Отсюда не дотянешься/, 45);
    const e = p.R.hands.store.list.find((x) => x.kind === 'diagkit' && x.where !== 'hand' && x.sys && x.data.module?.open);
    p.look(L.kits.sys(L.kits.get(e.id), L.kits.at.body())); p.press('KeyF'); p.wait(1.4); p.take(e.id, 'сложенный кейс');
    const x = setCase(p); told(p, 'запасные не те', /Запасные не от О-21/, /запасные не от этого узла/, 45);
    kneel(p, 'cooler', {tries: 6}); const k = L.kits.get(e.id);
    p.use(L.kits.sys(k, L.kits.at.tape()), /скрутк/i); p.wait(0.6); lead(p, () => L.middle(x), 'обмотать скруткой');
    p.until('скрутка держит', () => { p.R.refresh(); return (p.R.st.vehicles.find((v) => v.id === j.car).parts.cooler ?? 0) >= 40; }, 40);
    p.press('KeyC', 0.2); p.wait(1.2);
    const part = Math.floor(j.pay * 0.35); p.until('водитель заплатил за скрутку', () => p.money() !== was, 10);
    p.must('за скрутку платят часть', p.money() === was + part, `${p.money() - was} кр из ${j.pay}`);
    const V = p.R.vehicles, from = V.byId(j.car).pos.slice(); p.until('«Вол» ползёт', () => Math.hypot(...V.byId(j.car).pos.map((v, i) => v - from[i])) > 30, 60);
    p.must('ползёт, а не едет', Math.abs(V.byId(j.car).v ?? 0) < 8, V.byId(j.car).v);
  },
  talk(p) {
    const j = job(p); p.wait(8);
    const drop = p.R.act('call_drop', {id: j.id}); p.must('от наряда можно отказаться', drop.ok, drop.reason); p.wait(1);
    const d = driver(p); goBy(p, j.car, -3.4, -2.6, 0.6); p.goTo(d.at, {near: 1.6}); p.wait(0.4);
    p.use(driver(p).head, /взяться за починку: \d+ кр/); p.wait(0.5);
    p.must('наряд взят со слов водителя', job(p)?.status === 'taken', job(p));
    p.use(driver(p).head, /E — спросить/); p.wait(0.6);
    p.must('он повторяет, что делать', /О-21/.test(said(p)), said(p));
  },
};
for (const part of only) {
  const M = globalThis.__mvp, t = Date.now(); page.errors.length = 0;
  let p = null;
  try {
    if (!M.debug.jump(START[part])) throw new Error(`no start ${START[part]}`);
    p = createPlayer(); p.wait(0.4); M.game.g.toast = null;
    PARTS[part](p); p.after();
    if (page.errors.length) throw new Error(page.errors[0]);
    report.pass[part] = true;
  } catch (e) { report.pass[part] = false; report.errors.push(`${part}: ${e.message}${e.more == null ? '' : ` (${typeof e.more === 'string' ? e.more : JSON.stringify(e.more)})`} ${JSON.stringify(p?.scene?.() ?? {})} ${e.more == null && !e.whose ? e.stack?.split('\n').slice(1, 4).join(' ') : ''}`); }
  console.log(part, report.pass[part] ? 'ok' : 'NOT', `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(report.numbers), p ? `${task(p)} | ${said(p)}`.slice(0, 500) : '');
}
report.ok = only.every((x) => report.pass[x]) && !report.errors.length;
writeFileSync(join(outDir, 'route-calls.json'), JSON.stringify(report, null, 1));
console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 4).join('\n'));
process.exit(report.ok ? 0 : 1);
