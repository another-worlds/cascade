// The repairman on call from the garage's yard to the broken rover and home
// again, in Node without a picture (ADR 0106):
//   node tools/route-aid.mjs BUILD_DIR OUT_DIR [--only=call,shelf]
// `call`: by the wristband, he drives the whole way by the road, never jumps,
// never goes through a vehicle, mends, gives the rest of the money back and
// comes home. `shelf`: a spare is bought into the case at the garage, the shelf
// has one less; the empty cell refuses and says why.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {openNodePage} from './node-page.mjs';
import {createPlayer} from '../demo/player.mjs';
import {aidOf, callByWrist, talk} from './aid-kit.mjs';

const [build, outDir, ...rest] = process.argv.slice(2);
if (!build || !outDir) { console.error('usage: node tools/route-aid.mjs BUILD_DIR OUT_DIR [--only=call,shelf]'); process.exit(2); }
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ['call', 'shelf'];
mkdirSync(outDir, {recursive: true});
const page = await openNodePage(resolve(build), '?debug&fixed=1'), report = {ok: false, pass: {}, errors: [], numbers: {}};
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const PARTS = {
  call(p) {
    const V = p.R.vehicles, truck = () => V.byId('v_aid'), a = () => aidOf(p), was = p.money(), start = truck().pos.slice(), q = callByWrist(p);
    let last = truck().pos.slice(), most = 0, way = 0; const t0 = p.g.t;
    p.until('ремонтник доехал', () => a().phase !== 'ride', q.eta_s * 1.6 + 40, () => { const at = truck().pos, d = gap(at, last); most = Math.max(most, d); way += d; last = at.slice(); });
    p.must('приехал, а не отказался', a().phase === 'walk', `${a().phase}: ${talk(p)}`);
    p.must('он ехал, а не появился', most < 5.5 && way > 0.8 * gap(start, last), {most, way});
    report.numbers.ride_s = Math.round(p.g.t - t0); report.numbers.told_s = q.eta_s;
    p.until('он закончил и сел в машину', () => a().phase === 'home', 150, () => {
      const m = p.R.aid.man.pos, G = p.R.geo;
      if (m) for (const c of [truck(), V.byId(q.car)]) { const a1 = G.xz(m), b = G.xz(c.pos); p.must('он обходит машины', Math.hypot(a1[0] - b[0], a1[1] - b[1]) > 0.9, c.id); }
    });
    p.R.refresh();
    const car = p.R.st.vehicles.find((v) => v.id === q.car);
    p.must('охлаждение как новое', (car.parts.cooler ?? 100) === 100, car.parts);
    const paid = was - p.money();
    p.must('взял не больше обещанного и не меньше выезда', paid <= q.most && paid >= q.base + q.road, `${paid} кр, обещал до ${q.most}`);
    report.numbers.paid = paid; report.numbers.most = q.most;
    p.until('он вернулся к гаражу', () => a().phase === 'idle', q.eta_s * 1.6 + 60);
    p.must('его машина стоит на своём месте', gap(truck().pos, start) < 14, gap(truck().pos, start));
  },
  shelf(p) {
    const cells = () => aidOf(p).shelf.cells, F = p.R.aid, K = p.R.diag.engine.kits, sum = () => Object.values(cells()).reduce((s, k) => s + k, 0);
    p.start('aid_shelf'); p.wait(2);
    p.until('полка видна', () => !!F.shelf?.group.visible, 4);
    p.must('на полке столько коробок, сколько деталей', F.shelf.boxes.count === sum(), `${F.shelf.boxes.count} и ${sum()}`);
    const nest = (id) => {
      p.start(id); p.wait(1.5);
      const k = [...K.all.values()][0]; p.given('кейс раскрыт у батареи', !!k && k.k === 1);
      const at = K.sys(k, K.at.spare(2)); for (let i = 0; i < 24 && !p.says(/ячейка/i); i++) { p.look(at); p.wait(0.3); }
      return k;
    };
    let k = nest('aid_shop'); const was = {...cells()}, money = p.money();
    p.must('визор предлагает обменять запасной', p.says(/E — обменять: ячейка батареи/), p.visor().join(' / '));
    p.press('KeyE'); p.wait(0.6);
    p.must('ячейка ушла с полки в кейс', cells()['battery/cell'] === was['battery/cell'] - 1 && K.nests(k)[2]?.machine === 'battery', {n: cells()['battery/cell'], nest: K.nests(k)[2]});
    p.must('отданный датчик лёг на полку', cells()['cooler/sensor'] === was['cooler/sensor'] + 1, cells()['cooler/sensor']);
    p.must('взята только доплата', money - p.money() === 26 - 14, `${money - p.money()} кр`);
    k = nest('aid_bare'); const cash = p.money();
    p.must('пустая полка не продаёт и говорит почему', p.says(/на полке пусто/), p.visor().join(' / '));
    p.press('KeyE'); p.wait(0.6);
    p.must('деньги целы, в гнезде прежняя деталь', p.money() === cash && K.nests(k)[2]?.machine === 'cooler', K.nests(k)[2]);
  },
};
for (const part of only) {
  const M = globalThis.__mvp, t = Date.now(); page.errors.length = 0;
  let p = null;
  try {
    if (!M.debug.jump('aid')) throw new Error('no start `aid`');
    p = createPlayer(); p.wait(0.4); M.game.g.toast = null;
    PARTS[part](p); p.after();
    if (page.errors.length) throw new Error(page.errors[0]);
    report.pass[part] = true;
  } catch (e) { report.pass[part] = false; report.errors.push(`${part}: ${e.message}${e.more == null ? '' : ` (${typeof e.more === 'string' ? e.more : JSON.stringify(e.more)})`} ${JSON.stringify(p?.scene?.() ?? {})}`); }
  console.log(part, report.pass[part] ? 'ok' : 'NOT', `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(report.numbers), p ? talk(p).slice(0, 700) : '');
}
report.ok = only.every((x) => report.pass[x]) && !report.errors.length;
writeFileSync(join(outDir, 'route-aid.json'), JSON.stringify(report, null, 1));
console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 3));
process.exit(report.ok ? 0 : 1);
