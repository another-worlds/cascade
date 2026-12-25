// Work in the world (stages 2–5 of the MVP Duet build): freight with the
// multitool's beam, mining and refining, crafting at the bench, repair at the
// service hatch, and the pirate on the short line. This hub keeps the core's
// state for the page, sends every action to the core with its executor's
// position (BODY-2) and logs it for the bot, and feeds the devices: the
// visor's two lines, the MFDs and the wristband (BODY-3).
import * as THREE from 'three';
import {createItems, CARGO_BUTTON, CARGO_BUTTON_IN} from './items.mjs';
import {createTerminals, PLACE_SHORT} from './terminals.mjs';
import {createMining} from './mining.mjs';
import {createPirates} from './pirate.mjs';
import {createFight} from './fight.mjs';
import {createGuns} from './guns.mjs';
import {buildBench, buildHatch} from './props.mjs';
import {add, sub, mad, dot, dist, len, norm, qrot, qunrot} from '../game/math.mjs';
import {MODE} from '../game/frames.mjs';
import {fmtDist} from '../mfd.mjs';
import {atcStep} from '../dock.mjs';

const HATCH = [4.6, 0, 1.0];
const HAND = 2.5;
const RECIPES = {
  power_block: {name: 'Силовой блок', metal: 26, parts: ['ячейки', 'корпус', 'контроллер', 'крепёж']},
  drive_a: {name: 'Привод А', metal: 40, parts: ['ротор', 'корпус', 'обмотка', 'крепёж']},
  drive_b: {name: 'Привод Б', metal: 54, parts: ['ротор', 'корпус', 'обмотка', 'крепёж']},
};

export function createWork({core, game, view, devices}) {
  const g = game.g;
  g.cargoDoor = 0;
  const W = {
    core, game, view, g, devices,
    st: JSON.parse(core.state()), stT: -1, qtLog: JSON.parse(core.log()),
    tool: null, toastFn: game.toast, newFacts: [], lastSeq: 0, ledger: [], log: [], fmtDist,
    LIFT_REACH: 7.0, RECIPES, ambushKnown: false, lmbUsed: false, autoLaser: null,
  };
  W.lastSeq = W.st.facts?.length ? W.st.facts[W.st.facts.length - 1].seq : 0;

  // ---- helpers for the modules
  W.toast = (a, b = '', s = 3) => game.toast(a, b, s);
  W.refresh = () => { W.st = JSON.parse(core.state()); W.stT = g.t; };
  /** The ports and the boats between them (mvp/lanes.rs): asked once a second, and only while a board or the band shows them. */
  let lanes = null, lanesT = -9;
  W.lanes = (now = false) => { if (!lanes || now || Math.abs(g.t - lanesT) >= 1) { lanes = JSON.parse(core.lanes()); lanesT = g.t; } return lanes; };
  W.placeQ = (place) => g.frames[place]?.q ?? [1, 0, 0, 0];
  W.termPos = (t) => g.frames[t.place].toSys(t.pos);
  /** Where the hand is at a cargo lift and how far it reaches: the plate of the own hangar is wide, there it is at the screen. */
  W.liftHand = (t) => (t.plate ? [g.frames[t.place].toSys(t.center), 2.6] : [W.termPos(t), W.LIFT_REACH]);
  W.part = (key) => W.st.ship?.parts?.find((p) => p.key === key);
  W.storageKg = () => Math.round((W.st.ship?.storage?.used_g ?? 0) / 1000);
  W.shipPlace = () => { const S = game.ship; return S.mode === MODE.landed && S.landedPlace >= 0 ? game.g.order?.[S.landedPlace] ?? orderOf(S.landedPlace) : null; };
  const order = Object.keys(g.frames).sort();
  const orderOf = (i) => order[i];
  /** A thing resting on the plate of a cargo terminal t (place-local test as the core's). */
  W.onPlate = (it, t) => {
    const f = g.frames[t.place];
    const l = f.toLocal(it.loc.pos);
    return Math.abs(l[0] - t.pos[0]) <= 1.6 && Math.abs(l[2] - t.pos[2]) <= 1.6 && Math.abs(l[1] - t.pos[1]) <= 2;
  };
  W.onLift = (it) => {
    const terms = terminals.list.filter((t) => t.kind === 'cargo' && t.place === it.loc?.place);
    return !!it.contract && terms.some((t) => W.onPlate(it, t));
  };

  /**
   * Send an action to the core. The executor is the body's eyes, or the ship
   * for its own tools. `target` and `reach` are logged for the BODY-2 check.
   */
  W.act = (kind, extra = {}, target = null, reach = 0, actor = 'body', target2 = null) => {
    const actorPos = actor === 'ship' ? game.ship.pos.slice() : game.eyeWorld();
    const r = JSON.parse(core.act(JSON.stringify({kind, actor_pos: actorPos, ...extra})));
    W.refresh();
    lanesT = -9;
    const tgt = target2 ?? target;
    const d = tgt ? dist(actorPos, tgt) : null;
    W.log.push({t: +g.t.toFixed(2), kind, actor, ok: !!r.ok, reason: r.reason ?? null, d: d == null ? null : +d.toFixed(3), reach,
      money_sum: W.st.money_sum, wallet: W.st.wallet});
    if (W.log.length > 2000) W.log.shift();
    if (!r.ok && r.reason && actor === 'body') W.toast(r.reason);
    takeFacts();
    return r;
  };
  W.test = (target) => {
    const r = W.act('repair_test', {}, target, HAND);
    if (r.ok) W.toast(r.passed ? `Проверка пройдена: блок ${r.power_block}` : `Проверка: блок ${r.power_block}, нужна замена`, r.passed ? 'тяга ×1, раскрутка 7 с' : '');
    return r;
  };
  W.onReceipt = (rc) => {
    W.toast(rc.late ? 'Сдано с опозданием: без оплаты' : `Сдано: +${rc.paid} кр`, rc.done ? 'контракт выполнен · Tab — Счёт' : 'положите остальные ящики', 5);
  };

  /** Hear the core's facts now, not at the next look at its state (0.2 s). */
  W.hear = () => { W.refresh(); takeFacts(); };
  function takeFacts() {
    const facts = W.st.facts ?? [];
    const fresh = facts.filter((f) => f.seq > W.lastSeq);
    if (fresh.length) W.lastSeq = fresh[fresh.length - 1].seq;
    for (const f of fresh) {
      W.newFacts.push(f);
      W.onFact?.(f); // the sound's director (sound.mjs) hears the core's facts
      W.region?.fact(f); // and the parts of the moon's district
      if (f.kind === 'money' && (f.data.from === 'player' || f.data.to === 'player')) {
        W.ledger.unshift({credits: f.data.to === 'player' ? f.data.credits : -f.data.credits, why: f.data.why, t: f.t});
        if (W.ledger.length > 40) W.ledger.pop();
      }
    }
  }

  const items = createItems(W);
  const terminals = createTerminals(W);
  const mining = createMining(W);
  const pirates = createPirates(W);
  W.items = items; W.terminals = terminals; W.miningApi = mining; W.pirateApi = pirates;
  // The fight on foot at the outpost and the ship's guns (showcase stage 5).
  const fight = createFight(W);
  const guns = createGuns(W);
  W.fightApi = fight; W.gunsApi = guns;

  // ---- props: benches and the service hatch
  const benches = [];
  for (const [placeId, b] of Object.entries(view.built)) {
    for (const t of b.anchors?.terminals ?? []) {
      if (t.kind !== 'bench') continue;
      const bench = buildBench(t);
      b.group.add(bench.group);
      benches.push({place: placeId, t, bench});
    }
  }
  const hatch = buildHatch(view.ship);
  const hold = {key: null, t: 0, need: 0, done: false};
  let removedAt = -1e9, removedItem = null;

  // ---- gaze targets of the hands (system frame): hatch, cargo button, bench
  function gaze() {
    if (g.seated || g.anim) return null;
    const cam = game.camera();
    const d3 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    const dir = [d3.x, d3.y, d3.z], eye = cam.eye;
    const S = game.ship;
    const cands = [];
    const toSys = (p) => add(S.pos, qrot(S.q, p));
    if (S.mode === MODE.landed) {
      cands.push({kind: 'hatch', p: toSys(HATCH), r: 0.45, reach: HAND});
      const within = g.frame === g.shipFrame && g.body.pos[2] < 8.8;
      cands.push({kind: 'cargo-door', p: toSys(within ? CARGO_BUTTON_IN : CARGO_BUTTON), r: 0.22, reach: 2.2});
    }
    for (const b of benches) {
      const craft = (W.st.jobs?.bench ?? []).find((c) => c.place === b.place && !c.done);
      if (!craft) continue;
      cands.push({kind: 'bench', p: g.frames[b.place].toSys(b.bench.cradle), r: 0.4, reach: 2.2, craft, bench: b});
    }
    let best = null;
    for (const c of cands) {
      const v = sub(c.p, eye);
      const along = dot(v, dir);
      if (along < 0.2 || len(v) > c.reach) continue;
      const perp = dist(c.p, mad(eye, dir, along));
      if (perp > c.r + along * Math.tan(5 * Math.PI / 180)) continue;
      if (!best || along < best.along) best = {...c, along, d: len(v)};
    }
    return best;
  }
  let target = null;

  function storeHere(kind, except = null) {
    const place = W.shipPlace();
    return (W.st.items ?? []).find((i) => i.kind === kind && i.id !== except && i.loc?.at === 'storage' && i.loc.place === place);
  }

  /** What the hatch offers now: {label, hold (s) | 0, run}. */
  function hatchAction() {
    const pb = W.part('power_block');
    const on = W.st.ship?.power_on;
    const p = add(game.ship.pos, qrot(game.ship.q, HATCH));
    if (pb?.installed && on) return {label: 'E — выключить питание у люка', hold: 0, run: () => W.act('power_off', {}, p, HAND)};
    if (pb?.installed && !on) return {label: 'E — проверка · держать E — снять блок', hold: 1.2, tap: () => W.test(p), run: () => { const r = W.act('remove_power_block', {}, p, HAND); if (r.ok) { removedAt = g.t; removedItem = r.item; W.toast(`Блок снят: износ ${r.health}`, 'на складе станции · история сохранена'); } return r; }};
    const spare = storeHere('power_block');
    if (spare) return {label: 'Держать E — поставить блок со склада', hold: 1.5, run: () => { const r = W.act('install_power_block', {item: spare.id}, p, HAND); if (r.ok) W.toast(`Блок установлен: ${r.health}`, 'E — проверка'); return r; }};
    return {label: 'Держать E — новый блок с установкой · 70 кр', hold: 1.5, run: () => { const r = W.act('install_power_block', {buy: true}, p, HAND); if (r.ok) W.toast(`Блок установлен: ${r.health}`, 'E — проверка'); return r; }};
  }

  function benchStep(c) {
    const t = c.bench.t;
    const r = W.act('craft_step', {craft: c.craft.id}, g.frames[c.bench.place].toSys(t.pos), HAND);
    if (r.ok) W.toast(r.item ? `Готово: ${RECIPES[c.craft.recipe].name}` : `Шаг ${r.step}: ${r.part} на месте`, r.item ? 'изделие на складе станции' : 'следующая деталь в держателе');
    return r;
  }

  // ---- keys
  function press(code) {
    if (devices.wrist.open && /^Digit[1-5]$/.test(code)) { devices.wrist.setPage(Number(code.slice(5)) - 1); game.updateDevices(0, true); return true; }
    if (fight.press(code)) return true;
    if (g.seated) {
      if (code === 'KeyM') return mining.toggle();
      if (code === 'KeyR') return !!mining.ping();
      if (code === 'KeyF') return acceptHold();
      return false;
    }
    if (code === 'Digit1' && !W.region?.hands?.tools) { W.tool = W.tool === 'beam' ? null : 'beam'; if (!W.tool && items.held.id) items.release(); W.toast(W.tool ? 'Мультитул: луч' : 'Мультитул убран', W.tool ? 'ЛКМ (держать) — взять · колесо — дальше/ближе · R — повернуть' : ''); return true; }
    if (code === 'KeyR') return items.rotate();
    if (code === 'ArrowUp') return terminals.arrow(-1);
    if (code === 'ArrowDown') return terminals.arrow(1);
    if (code === 'Enter') return terminals.press();
    if (code === 'KeyE' || code === 'Mouse0') {
      if (code === 'Mouse0' && W.tool === 'beam') return false;
      if (terminals.focus) { if (code === 'Mouse0') W.lmbUsed = true; return terminals.press(); }
      const tg = gaze();
      if (!tg || code !== 'KeyE') return false;
      if (tg.kind === 'cargo-door') { g.cargoDoor = g.cargoDoor > 0.5 ? 0 : 1; W.toast(g.cargoDoor ? 'Грузовая дверь: рампа выходит' : 'Грузовая дверь закрывается'); return true; }
      if (tg.kind === 'hatch') {
        const a = hatchAction();
        if (!a.hold) { a.run(); return true; }
        hold.key = 'hatch'; hold.t = 0; hold.need = a.hold; hold.done = false; hold.tap = a.tap; hold.run = a.run; g.toast = null;
        return true;
      }
      if (tg.kind === 'bench') { g.toast = null; hold.key = 'bench'; hold.t = 0; hold.need = 1.2; hold.done = false; hold.tap = null; hold.run = () => benchStep(tg); return true; }
    }
    return false;
  }
  function release(code) {
    if (code === 'KeyE' && hold.key) {
      if (!hold.done && hold.t < 0.35 && hold.tap) hold.tap();
      hold.key = null;
    }
  }
  function wheel(d) {
    if (devices.wrist.open && !g.seated && !items.held.id) { devices.wrist.setPage(devices.wrist.page + Math.sign(d)); game.updateDevices(0, true); return true; }
    if (items.wheel(d)) return true;
    if (mining.wheel(d)) return true;
    return false;
  }

  function acceptHold() {
    const pending = pendingCrates();
    if (!pending.length) { W.toast('Принимать нечего: в кассете нет новых ящиков'); return true; }
    const r = W.act('hold_accept', {}, game.ship.pos, 12);
    if (r.ok) W.toast(`Трюм принят: +${r.paid_for.length * contractOf(r.paid_for[0])?.load_pay} кр за погрузку`, 'ящики закреплены · можно лететь', 4);
    return true;
  }
  const contractOf = (itemId) => {
    const it = W.st.items?.find((i) => i.id === itemId);
    return W.st.contracts?.find((c) => c.id === it?.contract);
  };
  function pendingCrates() {
    return (W.st.items ?? []).filter((i) => i.loc?.at === 'cell' && i.contract && !(W.st.contracts.find((c) => c.id === i.contract)?.loaded ?? []).includes(i.id));
  }

  // ---- the frame
  function step(dt) {
    if (g.t - W.stT > 0.2) { W.refresh(); }
    if (g.t - (W.qtT ?? -1) > 0.25) { W.qtLog = JSON.parse(core.log()); W.qtT = g.t; }
    takeFacts();
    const S = game.ship;
    if (!g.seated && W.tool !== 'beam' && items.held.id) items.release();
    items.step(dt);
    terminals.step(dt);
    mining.step(dt);
    pirates.step(dt);
    fight.step(dt);
    guns.step(dt);
    W.impacts?.step(dt); // what shots did (cockpit/impacts.mjs)
    target = gaze();
    // Holds of E.
    if (hold.key) {
      const still = g.keys.has('KeyE') && target && target.kind === hold.key;
      if (!still) { if (!g.keys.has('KeyE')) release('KeyE'); else hold.key = null; }
      else if (!hold.done) {
        hold.t += dt;
        if (hold.t >= hold.need) { hold.done = true; hold.run(); }
      }
    }
    // Wear news from flight (a hard landing, a collision).
    for (const f of W.newFacts) {
      if (f.kind === 'wear' && !String(f.data.cause).startsWith('попадание') && f.data.part === 'power_block') W.toast(`Износ: силовой блок ${f.data.health}`, f.data.cause);
    }
    W.newFacts = [];
  }

  function draw(camEye, camQ, dt) {
    items.draw(camEye, camQ, dt);
    mining.draw(camEye);
    pirates.draw(camEye);
    fight.draw(camEye, camQ);
    guns.draw(camEye);
    animate(dt);
  }

  /**
   * The props' moving parts (the hatch door and block, the benches, the
   * ship's cells and cargo door) follow world time, drawn or not, so a frame
   * drawn after a run without drawing shows them where they are.
   */
  function animate(dt) {
    const S = game.ship;
    const pb = W.part('power_block');
    hatch.set({installed: !!pb?.installed, powerOn: !!W.st.ship?.power_on, landed: S.mode === MODE.landed,
      oldOnStand: g.t - removedAt < 60 && S.mode === MODE.landed, newOnStand: !pb?.installed && !!storeHere('power_block', g.t - removedAt < 60 ? removedItem : null)}, dt);
    for (const b of benches) {
      const crafts = (W.st.jobs?.bench ?? []).filter((c) => c.place === b.place);
      const craft = crafts.find((c) => !c.done) ?? crafts.filter((c) => c.done).pop();
      const recent = craft && (!craft.done || g.t - (W.lastCraftDone?.[craft.id] ?? g.t) < 8);
      if (craft?.done && !(W.lastCraftDone ??= {})[craft.id]) W.lastCraftDone[craft.id] = g.t;
      const placeT = hold.key === 'bench' && target?.bench === b ? Math.min(1, hold.t / hold.need) : 0;
      b.bench.set(recent ? craft : null, g.t, placeT);
    }
    // The ship shows its cells and its cargo door.
    const cells = [0, 1, 2, 3, 4, 5].map((i) => (W.st.items ?? []).some((it) => it.loc?.at === 'cell' && it.loc.cell === i));
    view.ship.set({cells}, dt);
  }

  // ---- devices
  /** The visor's two lines for work, or null. */
  function prompt() {
    if (g.seated) {
      if (mining.M.on) {
        const M = mining.M;
        if (M.collecting) return ['Сбор: тяговый луч держит осколок', `добыча ${W.storageKg()} из 1 000 кг`];
        if (M.firing) {
          const e = game.ship.laserEnergy;
          return [e > 65 ? 'Энергия выше зелёной зоны: меньше мощности' : e >= 45 ? `Зелёная зона: ${game.ship.laserGreen.toFixed(1).replace('.', ',')} из 4 с` : 'Набор энергии: держите ЛКМ', 'колесо — мощность · выше 85 разорвёт'];
        }
        if (M.scan) return ['Скан: держите нос на камне', ''];
        return ['Добыча: R — импульс · ЛКМ — лазер · G — сбор', 'колесо — мощность · M — выход'];
      }
      if (pendingCrates().length && game.ship.mode === MODE.landed) return ['F — принять трюм', `в кассете ${pendingCrates().length} новых ящика`];
      return null;
    }
    const fp = fight.prompt();
    if (fp) return fp;
    if (items.held.id) {
      if (items.held.snap >= 0) return [`Отпустите ЛКМ — в ячейку ${'АБВ'[(items.held.snap / 2) | 0]}${(items.held.snap % 2) + 1}`, 'колесо — дальше/ближе · R — повернуть'];
      const S = game.ship;
      if (S.mode === MODE.landed && dist(items.held.pos, S.pos) < 16 && g.cargoDoor < 0.5) return ['Откройте грузовую дверь: кнопка «ГРУЗ» у кормы', 'отпустите ЛКМ — поставить'];
      return ['Луч держит груз · колесо — дальше/ближе', 'отпустите ЛКМ — поставить · R — повернуть'];
    }
    const tp = terminals.prompt();
    if (tp) return tp;
    if (target) {
      if (target.kind === 'cargo-door') return [g.cargoDoor > 0.5 ? 'E — закрыть грузовую дверь' : 'E — открыть грузовую дверь', ''];
      if (target.kind === 'hatch') {
        const a = hatchAction();
        const k = hold.key === 'hatch' ? Math.min(1, hold.t / hold.need) : 0;
        return [a.label, k > 0 ? `${'■'.repeat(Math.round(k * 10))}${'□'.repeat(10 - Math.round(k * 10))}` : `Силовой блок · износ ${W.part('power_block')?.health ?? '—'}`];
      }
      if (target.kind === 'bench') {
        const part = RECIPES[target.craft.recipe].parts[target.craft.step];
        const k = hold.key === 'bench' ? Math.min(1, hold.t / hold.need) : 0;
        return [`Держать E — поставить: ${part}`, k > 0 ? `${'■'.repeat(Math.round(k * 10))}${'□'.repeat(10 - Math.round(k * 10))}` : `шаг ${target.craft.step + 1} из ${target.craft.steps}`];
      }
    }
    if (W.tool === 'beam') {
      const p = items.pick();
      return p ? [`ЛКМ (держать) — взять: ${p.it.name}`, `${p.p ? dist(p.p, game.eyeWorld()).toFixed(1).replace('.', ',') : ''} м`] : null;
    }
    return null;
  }

  /** MFD additions. */
  function mfd() {
    const S = game.ship;
    const pb = W.part('power_block');
    const sh = W.part('shield');
    const out = {left: {}, right: {}, bottom: {}, top: {blips: []}};
    out.left.power = pb?.installed ? pb.health / 100 : 0;
    out.left.shield = sh ? sh.health / 100 : 1;
    if (pb && !pb.installed) out.left.alarm = 'НЕТ СИЛОВОГО БЛОКА';
    else if (pb && pb.health < 60) out.left.symptom = 'тяга ×0,75 · раскрутка +3 с';
    const cells = [0, 1, 2, 3, 4, 5].map((i) => {
      const it = (W.st.items ?? []).find((x) => x.loc?.at === 'cell' && x.loc.cell === i);
      return it ? {label: it.name.replace('Ящик ', ''), fill: 1} : null;
    });
    const md = mining.devices();
    out.bottom = {cells, storage: (W.st.ship?.storage?.used_g ?? 0) / 1e6, accept: pendingCrates().length > 0, ...md.bottom};
    const pd = pirates.devices();
    // The dispatcher of berth Д1 (dock.mjs): its call on the right screen, its line on the visor once.
    const atc = atcStep(game, W.st.atc);
    if (atc.said) {
      g.toast = {a: atc.said[0], b: atc.said[1], until: g.t + 6};
      W.sfx?.(atc.tone === 'ok' ? 'comm' : 'alarm', {gain: 0.5}); // the dispatcher's call tone (sound.mjs)
    }
    if (pd.hail) out.right.hail = pd.hail;
    else if (md.scan) out.right.hail = {...md.scan, color: 'cyan'};
    else if (atc.hail) out.right.hail = atc.hail;
    if (mining.M.on && !pd.hail) out.right.laser = md.bottom.laser;
    const toLocal = (c) => qunrot(S.q, sub(c, S.pos));
    for (const b of [...(md.blips ?? []), ...(pd.blips ?? [])]) { const l = toLocal(b.center); out.top.blips.push({x: l[0], y: l[1], z: l[2], kind: b.kind}); }
    if (md.blips?.length) {
      const nearest = Math.min(...md.blips.map((b) => dist(b.center, S.pos)));
      out.top.range = md.range ?? (nearest < 1800 ? 2000 : nearest < 7000 ? 8000 : 14000);
    } else if (md.range) out.top.range = md.range;
    if (pd.blips?.length) out.top.range = Math.max(out.top.range ?? 0, 6000);
    out.marker = md.marker;
    out.lit = [...(mining.M.on ? ['ЛАЗ'] : []), ...(g.cargoDoor > 0.5 ? ['ГРУЗ'] : [])];
    return out;
  }

  /** The wristband's data for its five pages. */
  function wrist() {
    const S = game.ship;
    const st = W.st;
    const near = nearPlace();
    const placeHere = g.frame.kind === 'place' ? g.frame.id : g.frame.place ?? W.shipPlace();
    const store = (st.items ?? []).filter((i) => i.loc?.at === 'storage' && i.loc.place === placeHere)
      .map((i) => `${i.name}${['metal', 'water', 'batch'].includes(i.kind) ? ` · ${Math.round(i.mass_g / 1000)} кг` : ''}`);
    const travel = S.mode === MODE.travel ? S.progress : 0;
    const sel = W.qtLog?.selected;
    return {
      task: task(),
      money: st.wallet,
      ledger: W.ledger.slice(0, 6),
      map: {near: near.id, k: near.k, travel, from: W.lastFrom, to: sel, label: near.label, ambushKnown: W.ambushKnown},
      cargo: {cells: [0, 1, 2, 3, 4, 5].map((i) => (st.items ?? []).find((x) => x.loc?.at === 'cell' && x.loc.cell === i)?.name.replace('Ящик ', '') ?? null),
        storageKg: W.storageKg(), storeTitle: placeHere ? `Склад · ${PLACE_SHORT[placeHere] ?? placeHere}` : 'Склад: только на станции', store},
      ship: {parts: (st.ship?.parts ?? []).filter((p) => ['shield', 'hull', 'power_block', 'gear', 'laser'].includes(p.key)).map((p) => ({name: p.name, health: p.health, installed: p.installed})),
        symptoms: [...(W.part('power_block')?.health < 60 ? ['Силовой блок слаб: тяга ×0,75', 'Раскрутка кванта 10 с вместо 7'] : []), ...(!st.ship?.power_on ? ['Питание выключено'] : [])]},
    };
  }

  function nearPlace() {
    const S = game.ship;
    const pos = g.frame.kind === 'place' || g.frame.place ? g.frame.toSys(g.body.pos) : S.pos;
    let best = null, bd = Infinity;
    for (const [id, f] of Object.entries(g.frames)) { const d = dist(f.origin, pos); if (d < bd) { bd = d; best = id; } }
    if (S.mode !== MODE.travel) W.lastFrom = bd < 60_000 ? best : W.lastFrom;
    if (bd < 60_000) return {id: best, label: `${PLACE_SHORT[best]} · ${fmtDist(bd)}`};
    const dp = len(pos) - 1_000_000, dm = dist(pos, [0, 60_000_000, 0]) - 300_000;
    const k = Math.max(0, Math.min(1, pos[1] / 60_000_000));
    return {id: 'space', k, label: dp < dm ? `Над планетой · ${fmtDist(dp)}` : `У Луны · ${fmtDist(dm)}`};
  }

  /** The current task as steps (wristband page 1). */
  function task() {
    const ft = fight.task();
    if (ft) return ft;
    const st = W.st;
    const c = (st.contracts ?? []).find((x) => x.status === 'accepted');
    if (c) {
      const ids = c.items;
      const inCells = ids.filter((id) => st.items.some((i) => i.id === id && i.loc?.at === 'cell')).length;
      const delivered = c.delivered.length;
      const landedTo = W.shipPlace() === c.to;
      return {title: `Перевозка → ${PLACE_SHORT[c.to]}`, steps: [
        {text: 'Контракт взят на доске', done: true},
        {text: `Ящики в кассете: ${inCells + delivered} из ${ids.length}`, done: inCells + delivered === ids.length, now: inCells + delivered < ids.length},
        {text: `Трюм принят (F в кресле): ${c.loaded.length} из ${ids.length}`, done: c.loaded.length === ids.length},
        {text: `Долететь: ${PLACE_SHORT[c.to]}`, done: landedTo || delivered > 0},
        {text: `На лифте получателя: ${delivered} из ${ids.length}`, done: delivered === ids.length, now: landedTo},
      ], hint: '1 — мультитул · кнопка «ГРУЗ» у кормы'};
    }
    const jobs = (st.jobs?.refinery ?? []).filter((j) => j.status !== 'collected');
    if (mining.M.on || W.storageKg() > 0 || jobs.length) {
      return {title: 'Добыча и переработка', steps: [
        {text: 'R — импульс, нос на камне 2 с — скан', done: W.storageKg() > 0 || jobs.length > 0},
        {text: 'ЛКМ: 4 с в зелёной зоне 45–65', done: W.storageKg() > 0 || jobs.length > 0},
        {text: `G — собрать: ${W.storageKg()} из 1 000 кг`, done: jobs.length > 0, now: mining.M.on},
        {text: 'Сесть у станции, разгрузить и заказать', done: jobs.length > 0},
        {text: 'Забрать по квитанции', done: false, now: jobs.some((j) => j.status === 'done')},
      ], hint: 'Поле в 8 км от прибытия к поясной станции'};
    }
    const craft = (st.jobs?.bench ?? []).find((x) => !x.done);
    if (craft) {
      return {title: `Верстак: ${RECIPES[craft.recipe].name}`, steps: RECIPES[craft.recipe].parts.map((p, i) => ({text: `Поставить: ${p}`, done: i < craft.step, now: i === craft.step})), hint: 'Держатель подаёт деталь, ставите вы: E'};
    }
    const pb = W.part('power_block');
    if (pb && (!pb.installed || pb.health < 60)) {
      return {title: 'Ремонт: силовой блок', steps: [
        {text: 'Диагностика у терминала ремонта · 20 кр', done: false},
        {text: 'Выключить питание', done: !st.ship.power_on},
        {text: 'Снять блок у люка (правый борт)', done: !pb.installed},
        {text: 'Поставить новый блок', done: false, now: !pb.installed},
        {text: 'Проверка', done: false},
      ], hint: 'Блок за люком на правой гондоле'};
    }
    const morning = W.morning?.();
    if (morning) return morning;
    return {title: 'Работа', steps: [
      {text: 'Перевозка: доска контрактов', done: (st.contracts ?? []).some((x) => x.status === 'done')},
      {text: 'Добыча: поле у поясной станции', done: (st.jobs?.refinery ?? []).length > 0},
      {text: 'Крафт: верстак (металл)', done: (st.jobs?.bench ?? []).some((x) => x.done)},
      {text: 'Ремонт: когда блок износится', done: false},
    ], hint: 'Tab — браслет · 1–5 — страницы'};
  }

  return {W, step, draw, animate, press, release, wheel, prompt, mfd, wrist, setMorning: (f) => { W.morning = f; }, gaze: () => target, items, terminals, mining, pirates, fight, guns, benches, hatch, hold, pendingCrates, hatchAction};
}
