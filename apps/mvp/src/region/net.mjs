// The living trade network on the page (GAMEPLAY.md, «Files»): the market, the
// board of jobs and the control desks as terminals, the loaders at the docks
// with their panels, and what the visor says while crates are moved. The
// trucks themselves are drawn by vehicles.mjs; which crate goes where and
// what it costs is decided by the core (region/net.rs, net/trade.rs).
import {dist} from '../game/math.mjs';
import {cap1, createKit, credits, crates, plural} from './net/kit.mjs';
import {marketPage} from './net/market.mjs';
import {boardPage} from './net/board.mjs';
import {plantPage} from './net/plant.mjs';
import {createLoaders} from './net/loaders.mjs';

const tanks = (n) => `${n} ${plural(n, 'бак', 'бака', 'баков')}`;

export function createNet(R) {
  const K = createKit(R), {g} = R;
  R.screen('market', marketPage(R, K));
  R.screen('jobs', boardPage(R, K));
  R.screen('plant', plantPage(R, K));
  const loaders = createLoaders(R, K);

  /** The panel of a dock's loader under the gaze. */
  function panel() {
    if (g.seated || g.anim || g.pose || !R.st.net) return null;
    const eye = R.game.eyeWorld(), near = loaders.panels.filter((p) => dist(p.sys, eye) < 5);
    return near.length ? R.gaze(near.map((p) => ({p: p.sys, r: 0.32, reach: 2.6, panel: p}))) : null;
  }
  const opAt = (place, dock) => (R.st.net?.ops ?? []).find((o) => o.place === place && o.dock === dock) ?? null;
  /** What the loader of a dock would do for the player now. */
  function offer(p) {
    const h = R.st.net?.here;
    if (!h || h.place !== p.place) return null;
    const lies = h.lies?.[p.dock] ?? 0, mine = h.dock === p.dock;
    if (!mine) return {why: p.filler ? 'Поставьте водовоз под налив' : 'Поставьте свою машину в этот док'};
    if (h.council) return h.council.n ? {text: `налить ${tanks(h.council.n)} воды`, sub: 'в водовоз, платит Совет «Купола»'} : {why: cap1(h.council.why)};
    if (lies && h.free) { const n = Math.min(lies, h.free); return {text: `погрузить ${crates(n)}`, sub: `в машину, ${credits(n * h.fee)}`}; }
    if (h.aboard) return {text: `выгрузить ${crates(h.aboard)}`, sub: `во двор, ${credits(h.aboard * h.fee)}`};
    return {why: lies ? 'В машине нет свободных ячеек' : 'Ни в машине, ни у дока нет ваших ящиков'};
  }

  const VERB = {buy: 'Погрузчик ставит в машину', job: 'Погрузка', council: 'Налив', shift: 'Погрузчик переставляет', sell: 'Погрузчик забирает', return: 'Погрузчик забирает'};
  function opLine(o) {
    const n = Math.min(o.all, o.all - o.left + 1), G = K.good(o.good);
    const verb = o.why === 'council' ? (o.to === 'store' ? 'Слив воды' : 'Налив воды') : o.why === 'job' && o.to === 'store' ? 'Разгрузка' : o.to === 'yard' ? 'Погрузчик выносит во двор' : VERB[o.why] ?? 'Погрузка';
    return [`${verb}: ${n} из ${o.all}${o.why === 'council' ? '' : ` · ${G.short}`}`, R.squares(Math.max(0, o.all - o.left + o.k) / o.all)];
  }

  return {
    K, loaders, panel, offer,
    step(dt) { loaders.step(dt); },
    draw(eye, camQ, dt) { loaders.draw(eye, camQ, dt); },
    voices(T, ear) { loaders.voices(T, ear); },
    press(code) {
      if (code !== 'KeyE') return false;
      const p = panel()?.panel;
      if (!p) return false;
      if (opAt(p.place, p.dock)) { R.toast('Погрузчик уже работает'); return true; }
      const o = offer(p);
      if (o?.why) { R.toast(o.why); R.sfx('ui', {kind: 'deny', gain: 0.4}); return true; }
      const r = R.act('net_loader', {dock: p.dock}, p.sys, 3.2);
      R.sfx('ui', {kind: r.ok ? 'ok' : 'deny', gain: 0.5});
      return true;
    },
    prompt() {
      const me = R.vehicles.riding;
      if (me) {
        const o = (R.st.net?.ops ?? []).find((x) => x.car === me.id);
        return o ? opLine(o) : null;
      }
      const p = panel()?.panel;
      if (!p) return null;
      const op = opAt(p.place, p.dock);
      if (op) return opLine(op);
      const o = offer(p);
      return o ? (o.why ? [`${K.dockName(p.dock)}: ${p.filler ? 'налив' : 'погрузчик'}`, o.why] : [`E — ${o.text}`, o.sub]) : null;
    },
    fact(f) {
      if (f.kind !== 'net_receipt') return;
      const d = f.data ?? f;
      if (d.kind === 'sold') R.toast(`Продано: ${K.good(d.good).short}, ${crates(d.units)}`, `+${credits(d.credits)}`, 5);
      else R.toast(d.cond < 100 ? `Груз довезён: ${d.cond} %` : 'Груз довезён целым', d.full > d.credits ? `+${credits(d.credits)} из ${credits(d.full)}${d.lost ? ` · не хватает: ${crates(d.lost)}` : ''}` : `+${credits(d.credits)}`, 6);
      R.sfx('ui', {kind: 'ok', gain: 0.6});
    },
    jumps: [
      {id: 'net-market', label: 'Биржа для водителей: 900 кредитов и грузовик в доке', group: 'district', scenario: 'trade', stage: 'market', at: {place: 'hub', terminal: 'hub_market_2'}},
      {id: 'net-jobs', label: 'Доска нарядов на «Перевале»', group: 'district', scenario: 'trade', stage: 'market', at: {place: 'hub', terminal: 'hub_jobs'}},
      {id: 'net-docks', label: 'Погрузка: пульт доков «Перевала»', group: 'district', scenario: 'trade', stage: 'market', at: {place: 'hub', terminal: 'hub_docks'}},
      {id: 'net-loader', label: 'Погрузчик у грузовика в доке', group: 'district', scenario: 'trade', stage: 'market', at: {place: 'hub', spot: 'loader_1'}},
      {id: 'net-plant', label: 'Пульт водозавода «Ледник»', group: 'district', scenario: 'trade', stage: 'filler', at: {place: 'icework', terminal: 'ice_plant'}},
      {id: 'net-filler', label: 'Водовоз под наливом, насос работает: E на пульте', group: 'stories', scenario: 'trade', stage: 'filler', at: {place: 'icework', spot: 'loader_1'}},
      {id: 'net-tanker', label: 'Полный водовоз в доке «Купола»', group: 'stories', scenario: 'trade', stage: 'tanker', at: {car: 'v_truck1', seat: 0}},
    ],
  };
}
