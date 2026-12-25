// The repairs on the road (ADR 0107): a truck of the network breaks down, the
// player mends it. The shelf by hand, the wrong spares and the driver's word are
// played by tools/route-calls.mjs.
import {caseOut, drives, fix, job, said, setCase, told} from '../../tools/calls-kit.mjs';

const look = ['apps/mvp/src/region/calls.mjs', 'apps/mvp/src/region/walker.mjs', 'apps/mvp/src/region/net/board.mjs', 'crates/cascade-core/src/mvp/region/calls.rs', 'crates/cascade-core/data/mvp-calls.json'];
export default {
  title: 'Ремонт на дороге',
  s: 14,
  look,
  tests: [
    {
      id: 'calls-board', name: 'На доске гаража есть наряд на вставший грузовик, браслет говорит первый шаг', start: 'call_board', look,
      play(p) {
        p.wait(1); p.given('грузовик сети стоит сломанный', job(p)?.status === 'open', job(p));
        p.button('garage_jobs', '«Вол» встал'); p.button('garage_jobs', 'Взять');
        p.must('наряд взят', job(p)?.status === 'taken', job(p));
        told(p, 'кейса нет', /Взять диагностический кейс/);
      },
    },
    {
      id: 'calls-road', name: 'Игрок чинит «Вол» на дороге, водитель платит, и груз едет дальше', start: 'call_road', look,
      play(p) {
        const j = job(p), was = p.money();
        p.given('наряд взят, грузовик стоит гружёный', j?.status === 'taken' && /Груз:/.test(j.text), j);
        told(p, 'приехал', /Принести диагностический кейс к узлу О-21/, /Кейс с собой/);
        caseOut(p); setCase(p); fix(p, 'cooler');
        drives(p, j.car, was, j.pay);
        p.must('водитель поблагодарил', /Заработало/.test(said(p)), said(p));
      },
    },
  ],
};
