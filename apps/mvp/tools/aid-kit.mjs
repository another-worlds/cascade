// The call of a repairman by the hands of the test player (ADR 0106): for the
// bot route-aid.mjs and the demo scene `aid`.

export const aidOf = (p) => { p.R.refresh(); return p.R.st.aid; };
/** All that was said to the player lately, in one line. */
export const talk = (p) => (p.R.st.story?.says ?? []).slice(-8).map((s) => s.text).join(' | ');

/** Up with the wristband, «Транспорт», the vehicle that stands here, «Ремонтник», «Вызвать». The price that was shown. */
export function callByWrist(p) {
  const w = p.g.devices.wrist, press = (id, what) => { p.must(what, !!w.find(id), w.panel.hots.map((h) => h.id).slice(0, 24)); w.click(id); p.wait(0.4); };
  if (!w.open) p.press('Tab'); p.wait(0.8);
  p.must('браслет поднят', w.open, 'рука внизу');
  press('app:ships', 'на браслете есть «Транспорт»');
  const car = p.R.st.vehicles.filter((v) => v.mine && Object.values(v.parts ?? {}).some((n) => n < 60))[0];
  p.given('рядом своя сломанная машина', !!car);
  press(`veh:${car.id}`, 'в списке есть своя машина');
  press('car:aid', 'у сломанной машины есть кнопка «Ремонтник»');
  const q = aidOf(p).quote;
  p.must('названа цена', !!q, aidOf(p).no);
  const was = p.money();
  press('aid:call', 'есть кнопка «Вызвать»');
  p.must('ремонтник принял вызов', aidOf(p).phase === 'ride', aidOf(p).no || aidOf(p).phase);
  p.must('в залог взято ровно то, что названо', p.money() === was - q.most, `${was - p.money()} кр вместо ${q.most}`);
  if (w.open) p.press('Tab'); p.wait(0.6);
  return q;
}
