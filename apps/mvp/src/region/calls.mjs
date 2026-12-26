// Trucks that break down on the road, for the one who mends them (ADR 0107):
// the driver stands by his cab, he is spoken to by E and gives the job, or says
// again what is to be done. Which truck broke, of what, who pays and what the
// next step is: all of it is the core's (region/calls.rs). The jobs are on the
// boards (net/board.mjs) and on the wristband (wrist/state.mjs).
import {dist} from '../game/math.mjs';
import {makeWalker} from './walker.mjs';

export function createCalls(R) {
  const {g} = R, S = () => R.st.calls, men = new Map(), spare = [];
  let aim = null;
  const able = () => !g.seated && !g.anim && !g.pose && !R.diag?.engine?.knee?.on && !R.diag?.engine?.hold;
  /** His head, in the system frame. */
  const head = (w) => { const [x, z] = R.geo.xz(w.M.pos), up = R.geo.axes(x, z)[1]; return w.M.pos.map((v, i) => v + up[i] * 1.4); };
  const beside = (r) => ({xz: r.xz, look: r.look});
  return {
    men,
    /** Asked before the hands: with a case in the hand one can talk to him too. */
    ahead: 1,
    lying: (id) => men.get(id)?.w.lying() ?? null,
    step(dt) {
      const list = S()?.men ?? [];
      for (const [id, x] of men) if (!list.some((m) => m.id === id)) { x.w.see(null, dt); spare.push(x.w); men.delete(id); }
      aim = null;
      const cands = [];
      for (const m of list) {
        let x = men.get(m.id);
        if (!x) men.set(m.id, x = {w: spare.pop() ?? makeWalker(R, `calls:${men.size}`, 'docker+suit')});
        x.w.see(m, dt); x.m = m;
        if (m.act !== 'down' && !m.gone && dist(x.w.M.pos, R.eyeDir().eye) < 5) cands.push({p: head(x.w), r: 0.34, reach: 3.2, m});
      }
      if (cands.length && able()) aim = R.gaze(cands, 'calls');
    },
    press(code) {
      if (code !== 'KeyE' || !aim || !R.mine('calls')) return false;
      const v = R.act('call_talk', {id: aim.m.id}, R.eyeDir().eye, 3.4);
      if (v.ok) { R.sfx(v.text ? 'forgeTake' : 'soft', {gain: 0.4}); R.refresh(); }
      return true;
    },
    prompt() {
      if (!aim || !R.mine('calls')) return null;
      const m = aim.m;
      return ['Водитель «Вола»', m.status === 'open' ? `E — взяться за починку: ${m.pay} кр` : 'E — спросить'];
    },
    draw(eye) { for (const x of men.values()) x.w.draw(eye); },
    fact(f) { if (f.kind === 'driver_hit') { const x = men.get(f.call); if (x?.w.M.pos) R.sfx('soft', {gain: 0.6, at: x.w.M.pos}); } },
    jumps: [
      {id: 'call_board', label: 'Поломка на дороге: наряд на доске гаража', stage: 'board', at: {place: 'garage', x: -10.5, z: -6.6, look: [-10.5, 1.45, -8.95]}},
      {id: 'call_road', label: 'Поломка на дороге: «Вол» встал, кейс в вездеходе', stage: 'road', at: beside},
      {id: 'truck_stands', label: 'Чужой «Вол» стоит: выгнать водителя, вынуть деталь', stage: 'stands', at: beside},
      {id: 'call_wrong', label: 'Поломка на дороге: в кейсе не те запасные', stage: 'wrong', at: beside},
    ].map((j) => ({group: 'roads', scenario: 'calls', after: () => R.refresh(), ...j})),
  };
}
