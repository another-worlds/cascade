// The four screens of the cockpit: which page each shows, when it turns to
// another by itself, how often it is drawn, how it starts and how it fails.
// ship.mjs hangs the screens and draws its own pages (mfd.mjs); this module
// stands between the page's data and the glass, so play.mjs goes on handing
// its data to the screens as before.
//
// A page turns by itself with what happens (a pad near: landing; the
// dispatcher speaks: his page; a fight: the target). The pilot's choice
// (5–8, or a look and a click) holds until that changes again.
import {PAGING, COL, MFD_W, MFD_H, text} from '../mfd.mjs';
import {MODE} from '../game/frames.mjs';
import {sub, dot, norm, dist, qunrot, clamp} from '../game/math.mjs';
import {leadPoint} from '../work/guns.mjs';
import {drawSelf, drawDiag, drawComms, drawTarget, drawCargo, drawRadar3, drawLanding} from './pages.mjs';

const SHIELD_DOWN = 55; // pirate.rs
const HIDDEN = 512; // FLAG.hidden of region/vehicles.mjs
const round = (v, k = 1) => Math.round(v * k) / k;
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;
export const ORDER = ['left', 'top', 'right', 'bottom'];

export function createScreens({game, view, work, C}) {
  const g = game.g, W = work.W;
  const foe = () => W.pirates?.list?.find((q) => !['idle', 'destroyed'].includes(q.state)) ?? null;

  // ---- what each page is told
  const self = () => {
    const S = game.ship, Y = W.st.systems, age = S.t - Y.struck.t;
    return {hull: Y.hull, shield: Y.shield.map((v) => Math.round(v)), struck: {age: age < 0.5 ? 0 : 9, sector: Y.struck.sector, absorbed: Y.struck.absorbed},
      pips: S.pips, gain: Y.gain, boost: Math.round(S.boost), heat: Math.round(S.heat), spent: S.spent, hot: S.hot, lit: C.pipLit};
  };
  const diag = () => ({
    parts: (W.st.ship?.parts ?? []).map((p) => ({key: p.key, name: p.name, health: p.installed ? p.health : 0, installed: p.installed})),
    cost: W.st.systems.service.cost, shieldDown: SHIELD_DOWN, off: !game.ship.powerOn,
  });
  const comms = () => {
    const a = W.st.atc, t = game.ship.t, b = C.traffic.info?.berth, ban = Math.max(0, a.ban_until - t);
    return {phase: a.phase, number: a.number, left: Math.max(0, Math.ceil(a.deadline - t)), ban, banText: mmss(ban), gate: [b?.w ?? 26, b?.h ?? 16],
      near: a.distance_m < 1400 && !a.beyond, x: round(a.x, 2), v: round(a.v, 2), out: round(a.out), s: round(a.s / 4) * 4, length: a.length, distance: round(a.distance_m, a.distance_m < 1000 ? 0.2 : 1),
      violations: a.violations, debt: a.debt, assist: game.ship.assist, dock: true};
  };
  const target = () => {
    const S = game.ship, q = foe();
    if (!q) return {target: null, near: [...g.dests].sort((a, b) => a.distance - b.distance).slice(0, 5).map((d) => ({name: d.name, d: Number(d.distance.toPrecision(3))}))};
    const l = norm(qunrot(S.q, sub(leadPoint(S.pos, S.vel, q.pos, q.vel), S.pos)));
    return {target: {name: q.name, d: Number(dist(q.pos, S.pos).toPrecision(3)), shield: q.shield_pct ?? 0, hull: q.hull_pct ?? 0,
      rate: Math.round(-dot(sub(q.vel, S.vel), norm(sub(q.pos, S.pos)))), aim: Math.round(Math.acos(clamp(-l[2], -1, 1)) * 57.3)}};
  };
  const cargo = () => {
    const items = W.st.items ?? [], Y = W.st.systems;
    const cells = [0, 1, 2, 3, 4, 5].map((i) => { const it = items.find((x) => x.loc?.at === 'cell' && x.loc.cell === i); return it ? {name: it.name.replace('Ящик ', ''), kg: Math.round((it.mass_g ?? 0) / 1000)} : null; });
    return {cells, kg: Math.round(Y.load_g / 1000), storage: W.storageKg(), load: Y.gain.load};
  };
  const radar = () => {
    const d = X.top.data ?? {range: 2000, blips: [], heading: 0}, S = game.ship, F = C.flight;
    const at = (l, kind, label) => ({x: round(l[0]), y: round(l[1] ?? 0), z: round(l[2]), kind, label});
    const blips = d.blips.map((b) => at([b.x, b.y, b.z], b.kind, b.kind === 'hostile' ? undefined : b.label));
    C.traffic.around?.(S, d.range, blips);
    // The district's vehicles: the nearest ten, a wreck and a parked one alike.
    if (S.mode !== MODE.travel) {
      const near = [];
      for (const c of W.region?.vehicles?.cars ?? []) { if (!c || c.flags & HIDDEN) continue; const m = dist(c.pos, S.pos); if (m < d.range) near.push([m, c]); }
      for (const [, c] of near.sort((a, b) => a[0] - b[0]).slice(0, 10)) blips.push(at(game.shipLocal(c.pos), 'car'));
    }
    for (const b of blips) if (b.kind === 'hostile') { const m = Math.hypot(b.x, b.y, b.z); b.label = m < 1000 ? String(Math.round(m)) : `${(m / 1000).toFixed(1).replace('.', ',')}к`; }
    return {range: d.range, heading: Math.round(F.heading ?? d.heading), blips, count: blips.filter((b) => b.kind === 'hostile').length};
  };
  const landing = () => {
    const S = game.ship, F = C.flight, P = F.padNear;
    let outline = null, inside = false;
    if (P) {
      outline = P.corners.map((p) => { const l = game.shipLocal(p); return [round(l[0], 10), round(l[2], 10)]; });
      const c = outline.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]);
      inside = Math.hypot(...c) < 30 && [[-3.6, -4.6], [3.6, -4.6], [-3.6, 5], [3.6, 5]].every((q) => outline.every((a, i) => { const b = outline[(i + 1) % 4]; return Math.sign((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) === Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); }));
    }
    const h = F.height == null ? null : Math.max(0, F.height);
    return {pad: P?.number ?? null, height: h == null ? null : round(h, h < 10 ? 10 : 1), vs: round(F.vs, 10), vx: round(F.v[0], 20), vz: round(F.v[2], 20), ax: round(F.a[0], 5), az: round(F.a[2], 5),
      tilt: Math.round(F.tilt), gear: g.gearTarget > 0.5, assist: S.assist, landed: S.mode === MODE.landed, outline, inside,
      free: S.free.map((v) => (v > 60 ? null : round(v, v < 10 ? 10 : 1)))};
  };

  const PAGES = {
    left: [{id: 'self', rate: 0.15, draw: drawSelf, data: self}, {id: 'diag', rate: 0.5, draw: drawDiag, data: diag}, {id: 'ship'}],
    top: [{id: 'radar', rate: 0.2, draw: drawRadar3, data: radar}, {id: 'landing', rate: 0.1, draw: drawLanding, data: landing}],
    right: [{id: 'route'}, {id: 'comms', rate: 0.2, draw: drawComms, data: comms}, {id: 'target', rate: 0.2, draw: drawTarget, data: target}],
    bottom: [{id: 'modules'}, {id: 'cargo', rate: 0.5, draw: drawCargo, data: cargo}],
  };

  // ---- which page fits the moment
  let landUntil = -1;
  const AUTO = {
    left: () => (game.ship.powerOn ? 0 : 1),
    top: () => {
      const S = game.ship, F = C.flight;
      const near = S.mode === MODE.flight && (C.near.tight || (F.height != null && F.height < 250 && S.speed < 120 && (F.padNear || g.gearTarget > 0.5)));
      if (near) landUntil = g.t + 5;
      return !foe() && (near || (g.t < landUntil && landUntil - g.t < 6)) ? 1 : 0;
    },
    right: () => {
      const S = game.ship, d = X.right.data ?? {}, q = foe(), a = W.st.atc;
      if (d.armed || d.laser) return 0;
      if (q) return q.state === 'dogfight' ? 2 : 0;
      if (d.hail && !d.hail.from?.startsWith('Диспетчер')) return 0;
      if (a && a.distance_m < 15_000 && (['cleared', 'corridor', 'warned', 'withdrawn'].includes(a.phase) || (['landed', 'departing'].includes(a.phase) && S.t - a.since < 12))) return 1;
      return 0;
    },
    bottom: () => (game.ship.mode === MODE.landed && g.cargoDoor > 0.5 ? 1 : 0),
  };

  // ---- one screen
  const X = {};
  for (const name of ORDER) {
    const scr = view.ship.screens[name];
    X[name] = {name, scr, pages: PAGES[name], base: {show: scr.show, offer: scr.offer, flush: scr.flush}, data: null, page: 0, auto: -1, hand: null, shown: '', key: '', t: -9, mess: 0, messKey: ''};
    scr.show = (d) => { X[name].data = d; paint(X[name], true); };
    scr.offer = (d) => { X[name].data = d; if (!X[name].pages[X[name].page].draw && X[name].shown === X[name].pages[X[name].page].id) X[name].base.offer(d); };
    scr.flush = () => paint(X[name], false);
  }
  // The columns of buttons between the screens: what works now is lit.
  for (const side of ['left', 'right']) {
    const b = view.ship.screens[`buttons_${side}`], base = b.light;
    b.light = (lit = []) => {
      const S = game.ship;
      if (!S.powerOn || C.boot < 0.1) return base([]);
      const more = side === 'left' ? [...(g.gearTarget > 0.5 && S.mode !== MODE.landed ? ['ФАР'] : []), ...(view.ship.state.stair > 0.5 ? ['ДВР'] : [])] : work.mining.M.collecting ? ['ЛУЧ'] : [];
      return base([...lit, ...more]);
    };
  }
  /** Turn to the page that fits; true when it changed. */
  function choose(x) {
    const a = AUTO[x.name]();
    if (a !== x.auto) { x.auto = a; x.hand = null; }
    const p = x.hand ?? a;
    if (p === x.page) return false;
    x.page = p;
    return true;
  }
  function next(name, d = 1) {
    const x = X[name];
    x.hand = (x.page + d + x.pages.length) % x.pages.length;
    choose(x);
    W.sfx?.('cockpit', {kind: 'page', gain: 0.35});
    return true;
  }

  /** Draw the screen if there is a reason; true when it was drawn. */
  function paint(x, force) {
    const at = C.screenOn(x.name);
    if (at <= 0) return blank(x);
    if (at < 1) return boot(x, at);
    choose(x);
    const p = x.pages[x.page];
    PAGING.index = x.page; PAGING.count = x.pages.length;
    let drawn = false;
    if (!W.st.systems) return false;
    if (x.mess > 0) return static_(x);
    if (!p.draw) {
      if (force || x.shown !== p.id) { if (x.data) { x.base.show(x.data); drawn = true; } x.shown = p.id; x.key = ''; } else drawn = x.base.flush();
    } else if (force || x.shown !== p.id || g.t - x.t >= p.rate || g.t < x.t) {
      x.t = g.t;
      const d = p.data(), key = JSON.stringify(d);
      if (force || key !== x.key || x.shown !== p.id) { x.key = key; x.shown = p.id; x.scr.draw((c, w, h) => p.draw(c, w, h, d)); drawn = true; }
    }
    PAGING.count = 0;
    return drawn;
  }
  function blank(x) {
    if (x.shown === 'off') return false;
    x.shown = 'off'; x.key = '';
    x.scr.draw((c, w, h) => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#020405'; c.fillRect(0, 0, w, h); });
    return true;
  }
  const WHAT = {left: ['СУДНО', 'корпус · щит · питание'], top: ['РАДАР', 'антенны · отклик'], right: ['НАВИГАЦИЯ', 'маяки · диспетчер'], bottom: ['МОДУЛИ', 'трюм · лазер']};
  function boot(x, k) {
    const step = Math.floor(k * 12);
    if (x.shown === 'boot' && x.key === String(step)) return false;
    x.shown = 'boot'; x.key = String(step);
    x.scr.draw((c, w, h) => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = COL.bg; c.fillRect(0, 0, w, h);
      c.scale(w / MFD_W, h / MFD_H);
      text(c, WHAT[x.name][0], MFD_W / 2, 150, {size: 52, align: 'center', weight: 800, color: COL.cyan});
      text(c, WHAT[x.name][1], MFD_W / 2, 200, {size: 32, align: 'center', color: COL.dim});
      for (let i = 0; i < 12; i++) { c.fillStyle = i < step ? COL.cyan : COL.line; c.fillRect(76 + i * 30, 236, 24, 12); }
      text(c, step > 9 ? 'ГОТОВ' : 'ПРОВЕРКА', MFD_W / 2, 300, {size: 34, align: 'center', color: step > 9 ? COL.green : COL.white});
    });
    return true;
  }

  // ---- how a screen fails: torn lines, then a moment of black
  function static_(x) {
    const k = Math.floor(g.t * 12);
    if (x.messKey === k) return false;
    x.messKey = k; x.key = ''; x.shown = 'static';
    const dark = x.mess > 1;
    x.scr.draw((c, w, h) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (dark) { c.fillStyle = '#020405'; c.fillRect(0, 0, w, h); }
      for (let i = 0; i < 7; i++) {
        const y = Math.random() * h, q = 8 + Math.random() * 46, s = (Math.random() - 0.5) * 120;
        if (!dark) c.drawImage(c.canvas, 0, y, w, q, s, y, w, q);
        c.fillStyle = `rgba(${dark ? '90,140,160' : '180,230,255'},${(0.05 + Math.random() * (dark ? 0.12 : 0.22)).toFixed(2)})`;
        c.fillRect(0, y, w, 2 + Math.random() * 5);
      }
    });
    return true;
  }
  /** What is wrong behind a screen, 0…1. */
  function trouble(name) {
    const S = game.ship, Y = W.st.systems, part = (k) => W.part(k)?.health ?? 100;
    const base = S.power < 30 ? 0.7 : S.power < 60 ? 0.25 : 0;
    const own = name === 'top' ? 40 - Math.min(Y.hull[0], Y.hull[4]) : name === 'right' ? 50 - part('quantum') : name === 'bottom' ? 50 - part('laser') : 0;
    return clamp(base + Math.max(0, own) / 60, 0, 1);
  }
  const until = {left: 0, top: 0, right: 0, bottom: 0}, nextMess = {left: 4, top: 6, right: 8, bottom: 5};
  /** A jolt: every screen tears for a moment. */
  function jolt(s = 0.3) { for (const n of ORDER) until[n] = Math.max(until[n], g.t + s * (0.6 + 0.8 * Math.random())); }
  function step() {
    if (!W.st.systems) return;
    for (const n of ORDER) {
      const x = X[n], bad = trouble(n);
      if (until[n] > g.t + 5) until[n] = 0; // the time went back (a debugger's jump)
      if (nextMess[n] > g.t + 20) nextMess[n] = g.t + 3;
      if (bad > 0 && g.t > nextMess[n]) { until[n] = g.t + 0.2 + bad * (0.4 + Math.random()); nextMess[n] = g.t + 2 + (1.2 - bad) * 9 * Math.random(); x.black = Math.random() < bad * 0.8; }
      const was = x.mess;
      x.mess = g.t < until[n] ? (x.black && until[n] - g.t < 0.6 ? 2 : 1) : 0;
      if (was && !x.mess) { x.key = ''; x.shown = ''; x.black = false; }
    }
  }
  return {X, next, step, jolt, trouble, page: (n) => X[n].pages[X[n].page].id, redraw() { for (const n of ORDER) { X[n].key = ''; X[n].shown = ''; } }};
}
