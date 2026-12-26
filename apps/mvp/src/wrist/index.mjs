// The wristband (BODY-3): Tab raises the left forearm, the band projects a
// large panel over it and the world goes on behind (WORLD-3). While it is up
// the mouse moves the panel's cursor, the left button and E press, the wheel
// scrolls or zooms, 1–8 open the apps; the legs keep walking, slowly.
//
//   createWristband()        the device, made before the world (main.mjs)
//   wrist.attach({...})      gives it the hubs it reads (nav.mjs does it)
//   wrist.route              {to, base, pts: [[x, z], …], len, eta, …} or null (map/route.mjs)
//   wrist.guide()            {name, dist, turn} for the dashboards
//
// A page is drawn only when something on it changed: hover, a press, or the
// page's signature (`sig()`), and then only what differs is painted
// (ui/sheet.mjs); the cursor and the arm are meshes.
import {createPanel} from '../ui/panel.mjs';
import {Shape} from '../ui/sheet.mjs';
import {MODE} from '../game/frames.mjs';
import {PW, PH, RAIL, HEAD, FOOT, BODY, C, T, icon, groups, alpha} from './style.mjs';
import {buildBand, FACE_W, FACE_H} from './model.mjs';
import {createModel} from './state.mjs';
import {createRoutes} from './map/route.mjs';
import {createTowns} from './map/town.mjs';
import {createMapApp} from './apps/map.mjs';
import {createHomeApp} from './apps/home.mjs';
import {createTasksApp} from './apps/tasks.mjs';
import {createNetApp} from './apps/net.mjs';
import {createThingsApp} from './apps/things.mjs';
import {createShipsApp} from './apps/ships.mjs';
import {createLawApp} from './apps/law.mjs';
import {createCommApp} from './apps/comm.mjs';

const FONT = 'Bahnschrift, "Segoe UI", Inter, Roboto, "DejaVu Sans", Arial, sans-serif';
/** Milliseconds of a frame a changed page may take for painting. */
const PAINT = 5;
/** Panel units one step of the mouse moves the cursor. */
const GAIN = 1.35;
const RISE = 0.24, FALL = 0.2;
/** Keys the panel takes while it is up: everywhere, and besides on foot (so a hand does nothing by mistake). */
const TAKES = new Set(['KeyE', 'Enter', 'Mouse0', 'Mouse2', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyR', 'KeyF', 'KeyM', ...'12345678'.split('').map((d) => `Digit${d}`)]);
const ON_FOOT = new Set(['KeyG', 'KeyX', 'KeyQ', 'KeyI', 'KeyT', 'KeyB', 'KeyH', 'KeyZ', 'KeyV', 'Digit9', 'Digit0']);

export function createWristband() {
  const panel = createPanel({w: PW, h: PH, bg: null, font: FONT});
  const band = buildBand(panel.canvas);
  panel.onto(band.screen, band.tex);
  const X = {panel, holo: band.holo, dev: null, m: null, park: (id) => { parked = id; dirty = true; }, dirty: () => { dirty = true; }};
  let apps = [], page = 0, target = 0, k = 0, on = 0, pk = 0, peekOn = false, glance = 0, blink = 0, bob = 0;
  let dirty = true, parked = null, cursor = [PW * 0.55, PH * 0.45], hoverId = null, sig = '', drawnAt = 0, faceAt = -1, faceKey = '', closedAt = -1e9, tickAt = 0, history = [];
  let figure = null; // what hangs over the glass now (holo.mjs)
  let ctx = null; // {game, view, work, region, places, devices}

  const dev = {
    group: band.group, canvas: panel.canvas, panel, band,
    get open() { return target > 0.5; },
    get peeking() { return peekOn; },
    get k() { return k; },
    /** The open page: 0 Главная, 1 Задания, 2 Карта, 3 Сеть, 4 Вещи, 5 Транспорт, 6 Допуск, 7 Связь. */
    get page() { return page; },
    get app() { return apps[page]; },
    get cursor() { return cursor.slice(); },
    get route() { return X.m?.route ?? null; },
    get target() { return X.m?.target ?? null; },
    /** What the band knows (state.mjs): for the bots. */
    get state() { return X.m; },
    toggle(v) {
      const want = (v ?? target < 0.5) ? 1 : 0;
      if (want === target) return;
      target = want;
      if (!want) { closedAt = X.m?.t ?? 0; apps[page]?.release?.(); return; }
      ctx?.game.g.keys.delete('Mouse0'); ctx?.game.g.keys.delete('Mouse2'); // the arm goes up: the aim and the trigger go down
      if ((X.m?.t ?? 0) - closedAt > 90) { page = 0; history = []; }
      if (page === 0) cursor = [PW * 0.5, PH * 0.42];
      apps[page]?.open?.({byKey: page === 2, keep: true});
      dirty = true;
    },
    /** Peek in at the edge of the view with the lamp blinking (true), or not (hints.mjs). */
    peek(v) { peekOn = !!v; },
    setPage(i, o = {}) {
      const n = Math.max(1, apps.length);
      const next = ((i % n) + n) % n;
      if (next !== page) { apps[page]?.release?.(); if (!o.back) history.push(page); if (history.length > 12) history.shift(); }
      const news = next !== page || o.byKey || ['target', 'id', 'node', 'good', 'key', 'filter', 'ware'].some((k) => o[k] !== undefined);
      page = next;
      if (news) apps[page]?.open?.(o);
      dirty = true;
    },
    /** The devices' clock asks for a fresh page now and then (play.mjs); the panel decides itself when to draw. */
    draw() { dirty = dirty || panel.at(cursor)?.id !== hoverId; },
  };
  X.dev = dev;

  // ---------------------------------------------------------------- the hubs
  dev.attach = (o) => {
    ctx = o;
    const {game, view, work, region, places, devices} = o;
    const m = createModel({core: o.core, game, work, region, places}), towns = createTowns({m, view});
    Object.assign(X, {
      m, game, view, work, region, places, devices, towns, routes: createRoutes(m, towns),
      sfx: (kind) => (region?.sfx ? region.sfx('ui', {kind, gain: 0.55}) : work?.W?.sfx?.('ui', {kind, gain: 0.55})),
      toast: (a, b = '', s = 3) => { game.toast(a, b, s); dirty = true; },
      act: (kind, extra = {}) => { const r = region?.act ? region.act(kind, extra) : work.W.act(kind, extra); dirty = true; X.sfx(r?.ok ? 'press' : 'deny'); return r; },
      // A change of the page has its own sound (audio/director.mjs).
      go: (id, p = {}) => { const i = apps.findIndex((a) => a.id === id), was = page; if (i >= 0) { dev.setPage(i, p); if (page === was) X.sfx('select'); } },
      take: (t) => apps[1].take(t),
      /** The data of the vehicle the player rides now, or null on foot. */
      riding: () => { const v = region?.vehicles?.riding; return v ? m.data.vehicles?.[v.kind] ?? null : null; },
      /** Where the reader is on the ground of a route: [x, z] of the district, [x, z, y] of a place without roads, null when he is not there. */
      at: (r) => {
        if (!r) return null;
        const g = game.g, S = game.ship;
        if (r.base === 'district') return m.xz(game.eyeWorld());
        const place = g.frame.kind === 'place' ? g.frame.id : g.frame.place ?? (S.mode === MODE.landed && S.landedPlace >= 0 ? g.order[S.landedPlace] : null);
        if (place !== r.base) return null;
        const l = g.frames[place].toLocal(game.eyeWorld());
        return [l[0], l[2], l[1] - 1.7];
      },
      /** What is left of the route from here (route.mjs, `rest`), or null when the reader is not on its ground. */
      rest: () => { const r = m.route, p = X.at(r); return p ? X.routes.rest(r, X.routes.along(r, p, r.at ?? 0), X.riding()) : null; },
      /** Metres left on the route from here. */
      left: () => { const r = m.route; return r ? X.rest()?.len ?? m.distTo(m.target) ?? r.len : 0; },
      /** Is the reader on the ground the route lies on? From orbit or from elsewhere only the straight distance means something. */
      onWay: () => !!X.at(m.route),
      /** How far a target is: along the way when the band leads right there, else straight. */
      wayTo: (t) => (!t ? null : m.route && !m.route.via && m.target?.id === t.id ? X.left() : m.distTo(t)),
      /** Has the player chosen a quantum destination that still matters? */
      jumping: () => !!m.jump || game.g.qtMode || (game.ship.mode >= MODE.spool && game.ship.mode <= MODE.travel),
      button, card: cardBox,
    });
    apps = [createHomeApp(X), createTasksApp(X), createMapApp(X), createNetApp(X), createThingsApp(X), createShipsApp(X), createLawApp(X), createCommApp(X)];
    dev.apps = apps; dev.model = m; dev.map = apps[2]; dev.X = X;
    m.onMessage = (msg) => { if (['bad', 'warn'].includes(msg.tone) || msg.kind === 'task') glance = Math.max(glance, 2.6); dirty = true; };
    return dev;
  };

  // ---------------------------------------------------------------- input
  /** Mouse motion while the panel is up: true when it was taken. */
  dev.look = (dx, dy) => {
    if (target < 0.5) return false;
    const s = GAIN * (ctx?.game ? ctx.settings?.sens ?? 1 : 1);
    const ux = dx * s, uy = dy * s;
    cursor = [Math.max(8, Math.min(PW - 8, cursor[0] + ux)), Math.max(8, Math.min(PH - 8, cursor[1] + uy))];
    parked = null;
    apps[page]?.drag?.(ux, uy);
    hoverNow();
    return true;
  };
  function hoverNow() {
    const id = panel.at(cursor)?.id ?? null;
    if (id === hoverId) return;
    const h = panel.at(cursor);
    if (h?.onPress && h.hint && X.m && X.m.t - tickAt > 0.05) { tickAt = X.m.t; if (h.id !== 'map') X.region?.sfx?.('ui', {kind: 'select', gain: 0.10}); }
    dirty = true;
  }
  /** Draw at once if anything waits: a press must hit what the reader sees. */
  function sync() { if (dirty || parked) redraw(); }
  /** A key while the panel is up (or the one that opens the map). True: taken. */
  dev.press = (code) => {
    const g = ctx?.game.g;
    if (!g) return false;
    if (target < 0.5) {
      if (code !== 'KeyM' || g.seated || g.anim || g.awaitClick) return false;
      page = 2; closedAt = X.m?.t ?? 0; dev.toggle(true); apps[2].open({byKey: true}); // the map, however long the band was down
      return true;
    }
    const foot = !g.seated && g.pose?.kind !== 'ride';
    if (!TAKES.has(code) && !(foot && ON_FOOT.has(code))) return false;
    g.keys.delete(code);
    if (/^Digit[1-8]$/.test(code)) { dev.setPage(Number(code[5]) - 1, {byKey: true}); return true; }
    if (code === 'KeyM') { dev.setPage(2, {byKey: true}); return true; }
    if (code === 'Mouse2') { if (apps[page]?.grip?.(cursor)) grip = true; else back(); return true; }
    if (!TAKES.has(code)) return true;
    sync();
    if (code === 'KeyE' || code === 'Enter' || code === 'Mouse0') {
      if (panel.press()) dirty = true; else if (code !== 'Mouse0') X.sfx('deny');
      sync();
      return true;
    }
    if (apps[page]?.press?.(code)) { dirty = true; return true; }
    // R leads to what the page is about: the task's step, the message's place, the machine, the node.
    if (code === 'KeyR') { const t = apps[page]?.leadTo?.(); if (t) dev.map.setTarget({...t}); else X.sfx('deny'); dirty = true; return true; }
    if (code.startsWith('Arrow')) { if (panel.move(code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : 1)) { dirty = true; } }
    return true;
  };
  function back() {
    dirty = true;
    if (apps[page]?.back?.()) { X.sfx('select'); return; }
    if (history.length) dev.setPage(history.pop(), {back: true, keep: true}); else if (page !== 0) dev.setPage(0, {back: true}); else dev.toggle(false);
  }
  dev.back = back;
  /** A mouse button is let go. The right one, held and moved over the map, slides it; only pressed, it means «back». */
  let grip = false;
  dev.release = (button = 0) => {
    const held = grip; if (button === 2) grip = false;
    if (target < 0.5) return;
    if (button === 0) apps[page]?.release?.(); else if (held && !apps[page]?.ungrip?.()) back();
  };
  if (typeof addEventListener === 'function') addEventListener('mouseup', (e) => { if (e.button === 0 || e.button === 2) dev.release(e.button); });
  dev.wheel = (d) => {
    if (target < 0.5) return false;
    sync();
    d = Math.sign(d);
    if (!apps[page]?.wheel?.(d, cursor)) panel.wheel(d);
    dirty = true;
    return true;
  };

  // ---------------------------------------------------------------- each frame
  /** The state side: messages, the way to the target, arrival (nav.mjs calls it once a frame). */
  dev.step = () => { X.m?.step(); };
  /** Follow the camera (at the scene's origin) with its quaternion. */
  dev.update = (camQuat, dt) => {
    const cam = ctx?.view?.camera;
    const want = target > 0.5;
    if (want) { k = Math.min(1, k + dt / RISE); if (k > 0.5) on = Math.min(1, on + dt / 0.17); } else { on = Math.max(0, on - dt / 0.11); if (on < 0.5) k = Math.max(0, k - dt / FALL); }
    glance = Math.max(0, glance - dt);
    const g = ctx?.game.g;
    const arms = ctx?.region?.hands?.rig, busy = !!(arms?.two || arms?.leftOn || arms?.seat || arms?.cur?.both || arms?.cur?.side < 0); // the left hand is taken: no third arm
    const look = !want && !busy && !ctx?.region?.hands?.quiet && (peekOn || (glance > 0 && g && !g.seated && !g.anim && !g.pose));
    pk += Math.max(-dt * 3.4, Math.min(dt * 3.4, (look ? 1 : 0) - pk));
    blink += dt;
    bob += dt * (g && !g.seated ? Math.min(3, Math.hypot(g.body?.vel?.[0] ?? 0, g.body?.vel?.[2] ?? 0)) : 0) * 2.6;
    const news = (X.m?.unread ?? 0) > 0;
    band.lamp(peekOn || news ? ((blink % 1.05) < 0.55 ? 1 : 0.06) : 0);
    band.layout({camQuat, k, pk, on, fov: cam?.fov ?? 75, aspect: cam?.aspect ?? 16 / 9, sway: Math.sin(bob), bare: !!(arms?.cur?.both && arms.cur.loop)}); // in cuffs or with the hands up
    if (!ctx) return;
    apps[2].prepare(dt === 0 ? 5 : want ? 2.4 : 1.0) && page === 2 && (dirty = true);
    if (k > 0 || pk > 0) face();
    const app = apps[page], fig = want ? app.figure?.() ?? null : null;
    if (fig !== figure && (fig || on <= 0 || want)) { figure = fig; band.holo.set(fig); }
    band.holo.update(dt, on);
    apps[2].stage(page === 2 ? on : 0);
    if (!want && on <= 0) return;
    // Again only when something moved or changed, and never faster than the page needs.
    let quick = false;
    if (app.animate?.(dt)) { dirty = true; quick = true; }
    const s = signature();
    if (s !== sig) { sig = s; dirty = true; }
    const now = performance.now(), gap = dt === 0 ? 0 : quick ? 30 : app.fast ? 80 : 95;
    // A page that moves is painted whole at once, or its parts would move apart; a new page comes in over a few frames.
    if ((dirty || parked) && now - drawnAt >= gap) redraw(dt === 0 || quick); else if (panel.waits) panel.paint(dt === 0 ? Infinity : PAINT);
    band.cursorAt(want ? cursor : null);
  };
  /** What the visor has to say now goes to the footer, but not the law's line on a page that tells it itself. */
  function word() {
    const {toast: t, t: now} = ctx.game.g;
    return t && now < t.until && !(t.law && apps[page].tellsLaw) ? t : null;
  }
  const turn = () => Math.floor(ctx.game.g.t / 2.4) % 2 === 1;
  function signature() {
    const m = X.m, t = word();
    return `${page}|${m.clock}|${m.wallet}|${m.unread}|${t ? t.a + t.b + turn() : ''}|${apps[page].sig?.() ?? Math.floor(m.t * 2)}`;
  }
  function redraw(whole = true) {
    drawnAt = performance.now(); dirty = false;
    panel.draw(chrome, {cursor, t: X.m.t, lazy: true});
    if (parked) {
      const h = panel.hots.find((r) => r.id === parked);
      parked = null;
      if (h) { cursor = [h.x + h.w / 2, h.y + h.h / 2]; panel.draw(chrome, {cursor, t: X.m.t, lazy: true}); }
    }
    hoverId = panel.at(cursor)?.id ?? null;
    panel.paint(whole ? Infinity : PAINT);
    dev.draws = (dev.draws ?? 0) + 1;
  }
  dev.redraw = redraw;
  /** For the checks: how many points of the open page differ from the same page painted whole. */
  dev.compare = () => panel.compare(chrome, {cursor, t: X.m.t});

  // ---------------------------------------------------------------- the frame of every page
  const glass = new Shape(), inner = new Shape();
  glass.roundRect(5, 5, PW - 10, PH - 10, 30); inner.roundRect(10, 10, PW - 20, PH - 20, 26);
  function chrome(ui) {
    const c = ui.ctx, app = apps[page];
    c.save(); c.clip(glass);
    const gr = c.createLinearGradient(0, 0, PW * 0.25, PH);
    gr.addColorStop(0, C.glassTop); gr.addColorStop(1, C.glassLow);
    c.fillStyle = gr; c.fillRect(0, 0, PW, PH);
    app.draw(ui, BODY);
    // The rail of apps.
    ui.rect(0, 0, RAIL, PH, 'rgba(6,16,22,0.94)');
    ui.line([[RAIL, 0], [RAIL, PH]], C.line, 1.5);
    mark(ui, RAIL / 2, 46);
    const h = (PH - HEAD - 22) / apps.length;
    apps.forEach((a, i) => {
      const y = HEAD + 8 + i * h, cur = i === page;
      const hv = ui.hot({id: `app:${a.id}`, x: 0, y, w: RAIL, h: h - 4, onPress: () => { if (i !== page) dev.setPage(i); }, hint: a.title});
      if (cur) { ui.rect(0, y, RAIL, h - 4, C.cyanSoft); ui.rect(0, y + 8, 5, h - 20, C.cyan, 2); } else if (hv) ui.rect(0, y, RAIL, h - 4, C.card2);
      const col = cur ? C.cyan : hv ? C.text : C.soft;
      icon(c, a.icon, RAIL / 2, y + 38, 44, col, 1.6);
      ui.text(a.title, RAIL / 2, y + h - 22, T.xs, col, {align: 'center', weight: cur ? 650 : 500, max: RAIL - 6});
      ui.text(String(i + 1), 12, y + 32, T.xs, cur ? C.cyan : C.faint, {weight: 500});
      const n = a.badge?.() ?? 0;
      if (n > 0) { const s = n > 9 ? '9+' : String(n), bw = Math.max(34, ui.measure(s, T.xs, 700) + 16); ui.rect(RAIL / 2 + 36 - bw / 2, y + 4, bw, 34, C.cyan, 17); ui.text(s, RAIL / 2 + 36, y + 31, T.xs, C.ink, {align: 'center', weight: 700}); }
    });
    header(ui, app); footer(ui, app);
    c.restore();
    // The edge of the glass: a thin light line, brighter at the corners.
    c.strokeStyle = C.cyanLine; c.lineWidth = 2; c.stroke(glass);
    c.strokeStyle = 'rgba(190,240,255,0.07)'; c.lineWidth = 6; c.stroke(inner);
    c.strokeStyle = C.cyan; c.lineWidth = 4; c.lineCap = 'round';
    for (const [x, y, sx, sy] of [[5, 5, 1, 1], [PW - 5, 5, -1, 1], [5, PH - 5, 1, -1], [PW - 5, PH - 5, -1, -1]]) { c.beginPath(); c.moveTo(x, y + sy * 64); c.lineTo(x, y + sy * 30); c.arcTo(x, y, x + sx * 30, y, 30); c.lineTo(x + sx * 64, y); c.stroke(); }
  }
  /** The band's mark: three steps going down, a cascade. */
  function mark(ui, x, y) {
    const c = ui.ctx;
    c.strokeStyle = C.cyan; c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 3; i++) { c.globalAlpha = 1 - i * 0.27; c.beginPath(); c.moveTo(x - 20 + i * 5, y - 15 + i * 14); c.lineTo(x + i * 5 - 2, y - 7 + i * 14); c.lineTo(x + 16 + i * 5, y - 15 + i * 14); c.stroke(); }
    c.globalAlpha = 1;
  }
  function header(ui, app) {
    const m = X.m, x = RAIL + 28;
    ui.rect(RAIL, 0, PW - RAIL, HEAD, 'rgba(6,16,22,0.94)');
    ui.line([[RAIL, HEAD], [PW, HEAD]], C.cyanLine, 1.5);
    const w = m.where(), law = m.law();
    ui.field(RAIL, 0, PW - RAIL, HEAD, () => {
      let rx = PW - 34;
      rx -= ui.text(m.clock, rx, 57, T.l, C.text, {align: 'right', weight: 600}) + 30;
      const money = groups(m.wallet);
      rx -= ui.text(money, rx, 55, T.m, C.text, {align: 'right', weight: 600}) + 10;
      icon(ui.ctx, 'credit', rx - 14, 43, 30, C.cyan, 1.9); rx -= 58;
      const p = m.person();
      for (const [ic, v, low] of [['air', p.air === null ? null : p.breathing === 'room' ? 1 : p.air / p.airMax, 0.2], ['water', p.water === null ? null : p.water / 100, 0.25]]) {
        if (v === null) continue;
        const bad = v < low;
        ui.rect(rx - 60, 36, 60, 12, C.track, 6); ui.rect(rx - 60, 36, Math.max(6, 60 * Math.min(1, v)), 12, bad ? C.amber : C.cyan, 6);
        icon(ui.ctx, ic, rx - 82, 42, 30, bad ? C.amber : C.soft, 1.9); rx -= 122;
      }
      if (law.wanted || ['arrest', 'transport', 'prison'].includes(law.status)) {
        // A fine alone: nobody looks for the player, it only waits to be paid or worked off.
        const due = law.status === 'free' && law.wanted?.level < 2, col = due ? C.amber : C.red;
        const s = law.status === 'prison' ? 'Под стражей' : due ? 'Штраф' : law.wanted ? `Розыск ${'!'.repeat(Math.max(1, law.wanted.level))}` : 'Арест';
        const tw = ui.measure(s, T.xs, 700) + 58;
        ui.rect(rx - tw, 20, tw, 46, alpha(col, 0.16), 9); ui.frame(rx - tw, 20, tw, 46, alpha(col, 0.7), 1.5, 9);
        icon(ui.ctx, 'law', rx - tw + 26, 43, 28, col, 2); ui.text(s, rx - 16, 53, T.xs, col, {align: 'right', weight: 700}); rx -= tw + 20;
      }
      const tw = ui.text(app.title, x, 57, T.l, C.text, {weight: 650});
      const room = rx - (x + tw + 40);
      if (room > 120 && app.id !== 'home') { ui.line([[x + tw + 20, 26], [x + tw + 20, 60]], C.line, 2); ui.text(w.title, x + tw + 40, 54, T.s, C.dim, {weight: 500, max: room - 10}); }
    });
  }
  function footer(ui, app) {
    const y = PH - FOOT;
    ui.rect(RAIL, y, PW - RAIL, FOOT, 'rgba(6,16,22,0.94)');
    ui.line([[RAIL, y], [PW, y]], C.line, 1.5);
    ui.field(RAIL, y, PW - RAIL, FOOT, () => {
      const t = word(), right = 'Tab — убрать';
      const rw = ui.text(right, PW - 40, y + 37, T.xs, C.dim, {align: 'right', weight: 500});
      const max = PW - RAIL - 28 - rw - 90;
      if (t) {
        ui.circle(RAIL + 36, y + 28, 7, C.cyan);
        // Two lines too long for one stand by turns.
        const wa = ui.measure(t.a, T.xs, 650), both = !t.b || wa + 22 + ui.measure(t.b, T.xs, 500) < max - 30, second = !both && turn();
        if (!second) ui.text(t.a, RAIL + 56, y + 38, T.xs, C.text, {weight: 650, max: max - 30});
        if (t.b && (both || second)) ui.text(t.b, RAIL + 56 + (both ? wa + 22 : 0), y + 38, T.xs, C.soft, {weight: 500, max: max - 30});
      } else {
        const to = app.leadTo?.();
        ui.text(app.hints?.() ?? (to ? `E — нажать · R — вести: ${X.m.shortOf(to)} · правая — назад` : 'E или левая кнопка — нажать · правая — назад'), RAIL + 28, y + 37, T.xs, C.dim, {weight: 500, max});
      }
    });
  }

  // ---------------------------------------------------------------- shared pieces
  /** A button: `main` is the filled one, one on a card. */
  function button(ui, {id, x, y, w, h = 54, text, main = false, onPress, disabled = false, icon: ic = null, size = T.xs, danger = false}) {
    const live = !!onPress && !disabled;
    const hv = live && ui.hot({id, x, y, w, h, onPress, hint: text});
    const col = danger ? C.red : C.cyan;
    if (main && live) ui.rect(x, y, w, h, hv ? '#a5ecff' : col, 9);
    else { ui.rect(x, y, w, h, hv ? C.cyanHot : C.card2, 9); ui.frame(x, y, w, h, live ? (hv ? col : alpha(col, 0.45)) : C.line, 1.5, 9); }
    const fg = !live ? C.dim : main ? C.ink : hv ? C.text : col;
    const tw = Math.min(w - 24 - (ic ? 40 : 0), ui.measure(text, size, 650));
    const tx = x + w / 2 + (ic ? 19 : 0);
    if (ic) icon(ui.ctx, ic, tx - tw / 2 - 23, y + h / 2, size, fg, 2.1);
    ui.field(x, y, w, h, () => ui.text(text, tx, y + h / 2 + size * 0.36, size, fg, {align: 'center', weight: 650, max: w - 18 - (ic ? 40 : 0)}));
    return hv;
  }
  /** A card with a quiet title; returns the y its content starts at. */
  function cardBox(ui, {x, y, w, h, title = null, icon: ic = null, right = null, rightColor = C.dim, id = null, onPress = null, tint = null}) {
    const hv = onPress && ui.hot({id: id ?? `card:${title}`, x, y, w, h, onPress, hint: title});
    ui.rect(x, y, w, h, hv ? C.card2 : C.card, 16);
    ui.frame(x, y, w, h, tint ? alpha(tint, 0.5) : hv ? C.cyanLine : C.hair, 1.5, 16);
    if (!title) return y + 24;
    if (ic) icon(ui.ctx, ic, x + 38, y + 36, 29, tint ?? C.cyan, 1.9);
    ui.text(title, x + (ic ? 64 : 24), y + 46, T.xs, C.dim, {weight: 600, max: w - 90 - (right ? ui.measure(right, T.xs, 600) + 30 : 0)});
    if (right) ui.text(right, x + w - 24, y + 46, T.xs, rightColor, {align: 'right', weight: 600});
    return y + 66;
  }

  // ---------------------------------------------------------------- the band's own face
  function face() {
    const m = X.m, p = m.person(), news = m.unread > 0;
    const key = `${m.clock}|${p.water === null ? '' : Math.round(p.water)}|${p.air === null ? '' : Math.round(p.air / 60)}|${p.breathing}|${Math.round(p.health)}|${news}|${target}|${peekOn}`;
    const now = performance.now();
    if (key === faceKey || now - faceAt < 200) return;
    faceKey = key; faceAt = now;
    const c = band.faceCanvas.getContext('2d', {willReadFrequently: true}), W = FACE_W, H = FACE_H;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#050c10'; c.fillRect(0, 0, W, H);
    const t = (s, x, y, size, col, al = 'left', w = 650) => { c.font = `${w} ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
    t(m.clock, 26, 98, 92, '#f2fbff', 'left', 600);
    if (news || peekOn) { c.fillStyle = C.cyan; c.beginPath(); c.roundRect(W - 116, 30, 92, 66, 14); c.fill(); icon(c, 'comm', W - 70, 63, 50, C.ink, 2.1); }
    c.fillStyle = 'rgba(120,200,225,0.22)'; c.fillRect(26, 122, W - 52, 3);
    const cell = (x, ic, k2, s, bad, unit = '') => {
      const col = bad ? C.amber : '#dff4fb';
      icon(c, ic, x + 26, 168, 50, bad ? C.amber : C.cyan, 2);
      t(s, x + 60, 186, 50, col);
      if (unit) { const w = c.measureText(s).width; t(unit, x + 67 + w, 186, 30, col, 'left', 550); }
      c.fillStyle = 'rgba(120,200,225,0.18)'; c.fillRect(x, 216, 172, 14);
      c.fillStyle = bad ? C.amber : C.cyan; c.fillRect(x, 216, 172 * Math.max(0.03, Math.min(1, k2)), 14);
    };
    if (p.water !== null) cell(26, 'water', p.water / 100, `${Math.round(p.water)}%`, p.water < 25); else cell(26, 'heart', p.health / 100, `${Math.round(p.health)}`, p.health < 35);
    if (p.air !== null) { const room = p.breathing === 'room'; cell(222, 'air', room ? 1 : p.air / p.airMax, room ? 'есть' : String(Math.round(p.air / 60)), !room && p.air / p.airMax < 0.2, room ? '' : 'мин'); } else if (p.battery !== null) cell(222, 'bolt', Math.min(1, p.battery / 24), String(p.battery), p.battery < 3);
    band.faceTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- for the dashboards
  /**
   * What a driver needs: {name, dist (m along the way), turn: {dir: 'left' |
   * 'right' | 'ahead' | 'arrive', in (m), angle}, at: [x, z] of the target,
   * eta (s), road}; null without a target.
   */
  dev.guide = () => {
    const m = X.m, t = m?.target;
    if (!t) return null;
    const p = m.xz(ctx.game.eyeWorld());
    if (m.route?.base !== 'district' || !p) { const d = m.distTo(t); return d === null ? null : {name: t.name, dist: d, turn: {dir: 'ahead', in: d, angle: 0}, at: t.xz ?? null, eta: null, road: null}; }
    const via = m.route.via; // the target is on another world: the road leads to the ship
    const at = X.routes.along(m.route, p, m.route.at ?? 0);
    const turn = X.routes.turn(m.route, p, at.i) ?? {dir: at.left < 400 ? 'arrive' : 'ahead', in: at.left, angle: 0};
    // The road after the turn, by its name.
    const on = turn.angle ? X.routes.ahead(m.route, p, at.i, turn.in + 45) : null, turnRoad = on ? m.nearRoad(on, 20)?.road.name ?? null : null;
    return {name: via ? 'Ваше судно' : t.name, dist: at.left, turn, at: via ? m.route.pts[m.route.pts.length - 1] : t.xz, eta: X.routes.time({len: at.left, off: Math.min(m.route.off, at.left)}, X.riding()), road: m.nearRoad(p, 20)?.road.name ?? null, off: at.d, pts: m.route.pts, i: at.i, turnRoad}; // pts, i: for the map of the navigator (region/cars/nav.mjs)
  };

  // ---------------------------------------------------------------- for the checks (tools/wrist-check.mjs) and the bots
  dev.find = (name) => { sync(); return panel.find(name); };
  /** Move the cursor as the mouse does until it stands on an area, then press the left button. */
  dev.click = (name) => {
    const p = dev.find(name);
    if (!p) return false;
    const s = GAIN * (ctx.settings?.sens ?? 1);
    dev.look((p[0] - cursor[0]) / s, (p[1] - cursor[1]) / s);
    sync();
    const ok = dev.press('Mouse0');
    dev.release();
    return ok;
  };
  dev.hover = (x, y) => { cursor = [x, y]; parked = null; dirty = true; sync(); return panel.at(cursor)?.id ?? null; };
  return dev;
}
/** The pages by their number (the keys 1–8). */
export const PAGE = {home: 0, tasks: 1, map: 2, net: 3, things: 4, ships: 5, law: 6, comm: 7};
