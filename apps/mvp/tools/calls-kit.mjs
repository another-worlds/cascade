// A truck that broke down on the road, mended by the hands of the test player
// (ADR 0107): the job from the board, from the wristband or from the driver, the
// spares off the shelf, the case out of the cab, the machine, the pay. For the
// bot route-calls.mjs and the demo scene `calls`.
import {kneel, mend} from '../demo/knee.mjs';

/** The job as the core has it: the taken one first. */
export const job = (p) => { p.R.refresh(); const l = p.R.st.calls?.jobs ?? []; return l.find((j) => j.status === 'taken') ?? l[0] ?? null; };
export const task = (p) => job(p)?.steps?.[0]?.text ?? '';
const says = (p) => (p.R.st.story.says ?? []).filter((s) => s.who === 'Водитель «Вола»');
export const said = (p) => says(p).slice(-3).map((s) => s.text).join(' | ') || 'молчит';
/** The task on the wristband says so, and the driver says something like that within `s` seconds. */
export function told(p, what, todo, words = null, s = 20) {
  const since = says(p).at(-1)?.t ?? 0;
  p.until(`${what}: задание на браслете говорит, что делать`, () => todo.test(task(p)), 5);
  const line = p.g.devices.wrist.model?.tasks?.().find((t) => t.src === 'call' && t.group === 'active');
  if (line) p.must(`${what}: у задания есть место`, !!line.target, line.now?.text);
  if (!words) return;
  let heard = null;
  try { p.until(what, () => { p.R.refresh(); heard = says(p).find((x) => x.t >= since && words.test(x.text)); return !!heard; }, s); } catch { /* told below with what he did say */ }
  p.must(`${what}: водитель это видит и говорит`, !!heard, `задание «${task(p)}», его слова: ${said(p)}`);
}
/** A system point as the feet know it: far from the settlement the ground counts from another corner. */
export const here = (p, sys) => { const l = p.g.frame.toLocal(sys); return [l[0], l[2]]; };
/** To a point of a vehicle's own metres: right, back. */
export function goBy(p, car, x, z, near = 0.4) {
  const V = p.R.vehicles, goal = () => V.toSys(V.byId(car), [x, 0, z]);
  // The ground may take another corner while one walks: then the rest of the way is counted anew.
  for (let i = 0; i < 4; i++) { p.goTo(here(p, goal()), {near}); const l = here(p, goal()); if (p.far(l[0], l[1]) < near + 0.6) return; }
}
const mine = (p) => p.R.st.vehicles.find((v) => v.mine && v.kind === 'rover' && /на выезде/.test(v.name))?.id;
export const dockOf = (p, car) => p.R.cabin.at(car, 'dock');
/** The case out of the dock through the open door, without sitting down. */
export function caseByDoor(p, car = mine(p)) {
  p.given('рядом вездеход игрока', !!car); goBy(p, car, -1.75, 0.15, 0.3);
  p.use(dockOf(p, car), /E — взять/); p.until('кейс из кабины в руке', () => p.hand()?.kind === 'diagkit', 6); p.still();
}
/** Into a rover by the driver's door, the case out of its dock, out again. */
export function caseOut(p, car = mine(p)) {
  const V = p.R.vehicles; p.given('рядом вездеход игрока', !!car);
  const c = V.byId(car);
  goBy(p, car, -2.0, 0.1, 0.5);
  p.use(V.toSys(c, [-1.05, 1.15, -0.1]), /за руль/); p.until('игрок сел', () => !!V.riding, 6); p.wait(1.2);
  p.use(dockOf(p, car), /E — взять/); p.until('кейс из кабины в руке', () => p.hand()?.kind === 'diagkit', 6); p.still();
  p.press('KeyY'); p.until('игрок вышел', () => !V.riding && !p.g.anim, 8); p.wait(0.6);
}
const SIDE = {cooler: [-2.5, null], battery: [2.5, null], wheel_ml: [-2.6, null], wheel_mr: [2.6, null], motor: [-2.5, null], computer: [null, 6.0], steer: [null, -5.6]};
/** On foot to the machine of the job, round the truck. */
export function toMachine(p) {
  const L = p.R.diag.engine, V = p.R.vehicles, j = job(p), id = `${j.car}/${j.part}`;
  p.until('узел «Вола» нарисован', () => !!L.all.get(id), 8);
  const c = V.byId(j.car), at = p.R.vehicles.partPoint(j.car, j.part)?.local ?? null, l = at ?? [0, 1, 0], s = SIDE[j.part];
  // Which side he stands at now: round the tail, if it is the other one.
  const me = p.R.eyeDir().eye, f = V.toSys(c, [0, 0, 0]), r = V.toSys(c, [1, 0, 0]).map((v, i) => v - f[i]), x = me.map((v, i) => v - f[i]).reduce((a, v, i) => a + v * r[i], 0);
  if (s[0] != null && x * s[0] < 0) { goBy(p, j.car, Math.sign(x) * 3.2, 6.2, 0.8); goBy(p, j.car, Math.sign(s[0]) * 3.2, 6.2, 0.8); }
  goBy(p, j.car, s[0] ?? l[0], s[1] ?? l[2], 0.4);
  return {id, x: L.all.get(id)};
}
/** The case beside the machine, unfolded. */
export function setCase(p) {
  const {id, x} = toMachine(p), L = p.R.diag.engine;
  p.until('узел «Вола» рядом', () => !!L.all.get(id)?.rig, 6);
  p.use(L.middle(x), /поставить кейс рядом/); p.wait(2.4);
  p.must('кейс раскрыт у узла', !!L.deskOf(id), p.visor().join(' / '));
  return x;
}
/** Down on a knee and mended to the end; up again. */
export function fix(p, kind) { const x = kneel(p, kind, {tries: 6}); mend(p, x, {max: 80}); p.press('KeyC', 0.2); p.wait(1.6); }
/** Paid so much, and the truck drives away. */
export function drives(p, car, was, pay) {
  p.until('водитель заплатил', () => p.money() !== was, 8);
  p.must('заплачено, сколько обещано', p.money() === was + pay, `${p.money() - was} кр вместо ${pay}`);
  const V = p.R.vehicles, from = V.byId(car).pos.slice(), gap = () => Math.hypot(...V.byId(car).pos.map((v, i) => v - from[i]));
  p.until('«Вол» снова едет', () => gap() > 30, 45);
}
/** The driver: the eyes on his head. */
export function driver(p) {
  const m = [...p.R.calls.men.values()][0]; p.must('водитель стоит у машины', !!m?.w.M.pos);
  const [x, z] = p.R.geo.xz(m.w.M.pos), up = p.R.geo.axes(x, z)[1];
  return {at: here(p, m.w.M.pos), head: m.w.M.pos.map((v, i) => v + up[i] * 1.4)};
}
