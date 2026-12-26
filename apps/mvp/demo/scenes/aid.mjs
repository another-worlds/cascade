// The repairman on call and the shelf of the garage (ADR 0106). The whole call
// from the garage's yard is played by tools/route-aid.mjs.
import {callByWrist, aidOf, talk} from '../../tools/aid-kit.mjs';

const look = ['apps/mvp/src/region/aid.mjs', 'apps/mvp/src/wrist/apps/ships.mjs', 'crates/cascade-core/src/mvp/region/aid.rs', 'crates/cascade-core/src/mvp/region/aid', 'crates/cascade-core/data/mvp-aid.json'];
export default {
  title: 'Ремонтник на вызов',
  s: 6,
  look,
  tests: [
    {
      id: 'aid-call', name: 'С браслета видно цену по частям, и по «Вызвать» машина гаража выезжает', start: 'aid', look,
      play(p) {
        p.given('ремонтник свободен', aidOf(p).phase === 'idle', aidOf(p).phase);
        const q = callByWrist(p);
        p.must('цена сложена из частей', q.most === q.base + q.road + q.work + q.spare, q);
        p.until('машина гаража тронулась', () => Math.abs(p.R.vehicles.byId('v_aid').v ?? 0) > 2, 12);
      },
    },
    {
      id: 'aid-work', name: 'Ремонтник выходит, чинит по шагам и берёт не больше обещанного', start: 'aid_work', look,
      play(p) {
        const a = () => aidOf(p), job = a().job, was = p.money();
        p.given('он едет', a().phase === 'ride' && job.most > 0, a().phase);
        p.until('ремонтник вышел из машины', () => !!p.R.aid.man.pos, 25);
        p.until('его кейс раскрыт у узла', () => [...p.R.diag.engine.kits.all.values()].some((k) => k.k === 1), 25);
        p.until('он закончил', () => ['back', 'home'].includes(a().phase), 110);
        p.R.refresh();
        const c = p.R.st.vehicles.find((v) => v.id === job.car);
        p.must('охлаждение как новое', (c.parts.cooler ?? 100) === 100, c.parts);
        p.must('лишнее вернулось', p.money() > was && p.money() <= was + job.most - job.base, `${p.money() - was} кр из залога ${job.most}`);
        p.must('он сказал, сколько взял', /Готово\. С вас \d+ кр/.test(talk(p)), talk(p));
      },
    },
    {
      id: 'aid-empty', name: 'Без деталей на складе полка пустая, и запасной не продают', start: 'aid_empty', look,
      play(p) {
        const F = p.R.aid;
        p.until('полка видна', () => !!F.shelf?.group.visible, 4);
        p.look({in: 'garage', at: [F.shelf.at[0] + 0.02, 1.15, F.shelf.at[2] + 0.4]}); p.wait(2.5); p.look({in: 'garage', at: [F.shelf.at[0] + 0.02, 1.15, F.shelf.at[2] + 0.4]});
        p.must('визор говорит, чего нет', /пусто: на складе «Купола» нет деталей/.test(p.visor().join(' ')), p.visor().join(' / '));
        p.must('на полке ни одной коробки', F.shelf.boxes.count === 0, F.shelf.boxes.count);
      },
    },
  ],
};
