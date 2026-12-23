// The vending machine (terminal kind `vend`): big cards with the things
// themselves, prices that follow the shortage of the node, and a tray under
// the screen into which the bought thing really falls. Big things come out
// through the hatch at the floor. The core sells (person.rs, `vend_buy`).
import * as THREE from 'three';
import {Kit, bbox, solidMaterial, thingSize, P} from '../things.mjs';
import {createShots} from './shots.mjs';
import {COL, FONT} from '../../ui/panel.mjs';
import {add, mad, cross, norm, dist, clamp} from '../../game/math.mjs';

/** The tray's floor under the middle of the screen (the core puts the bought thing there). */
const TRAY = -0.74;
const CARDS = 3, GAP = 14, CARD = [396, 288];
const HATCH = {c: 0x14181b, r: 0.9}, SHELL = {c: 0xd3d6d4, r: 0.5, m: 0.02};
/** The face of the cabinet lies this far behind the screen (looks/common.mjs, terminal): the module goes back to it. */
const BACK = -0.058;

/** The tray, its hood over it and the hatch at the floor; x along the wall, y from the tray's floor, z out of the wall. */
function trayGeo(floor) {
  const k = new Kit();
  // The hood round the mouth.
  const hd = 0.106 - BACK, hz = (0.106 + BACK) / 2;
  k.add(bbox(0.66, 0.040, hd, 0.008), SHELL, {p: [0, 0.200, hz]});
  for (const s of [-1, 1]) k.add(bbox(0.055, 0.262, hd, 0.008), SHELL, {p: [s * 0.302, 0.088, hz]});
  k.add(bbox(0.55, 0.19, 0.008, 0.002), {c: 0x05080a, r: 0.95}, {p: [0, 0.09, -0.004]});
  k.add(bbox(0.66, 0.008, 0.012, 0.003), P.orange, {p: [0, 0.178, 0.107]});
  // The tray: floor with a ribbed mat, sides, a lip.
  k.add(bbox(0.64, 0.024, 0.315 - BACK, 0.008), SHELL, {p: [0, -0.017, (0.315 + BACK) / 2]});
  k.add(bbox(0.545, 0.006, 0.270, 0.002), {c: 0x6c7781, r: 0.85}, {p: [0, -0.0035, 0.160]});
  for (let i = 0; i < 9; i++) k.add(bbox(0.535, 0.003, 0.007, 0.001), {c: 0x55606a, r: 0.85}, {p: [0, 0.0, 0.048 + i * 0.028]});
  for (const s of [-1, 1]) k.add(bbox(0.028, 0.085, 0.225, 0.008), SHELL, {p: [s * 0.300, 0.026, 0.208]});
  k.add(bbox(0.64, 0.085, 0.026, 0.009), SHELL, {p: [0, 0.026, 0.318]});
  k.add(bbox(0.60, 0.006, 0.014, 0.0025), P.orange, {p: [0, 0.070, 0.318]});
  // Two brackets carry it.
  for (const s of [-1, 1]) { k.add(bbox(0.030, 0.150, 0.024 - BACK, 0.004), P.steel, {p: [s * 0.22, -0.095, (0.024 + BACK) / 2]}); k.add(bbox(0.024, 0.020, 0.250, 0.004), P.steel, {p: [s * 0.22, -0.085, 0.120], r: [-0.50, 0, 0]}); }
  // The hatch at the floor: a frame and rubber strips.
  const y0 = floor, H = 0.50, fd = 0.041 - BACK, fz = (0.041 + BACK) / 2;
  for (const s of [-1, 1]) k.add(bbox(0.05, H + 0.05, fd, 0.008), SHELL, {p: [s * 0.395, y0 + (H + 0.05) / 2, fz]});
  k.add(bbox(0.84, 0.05, fd, 0.008), SHELL, {p: [0, y0 + H + 0.03, fz]});
  k.add(bbox(0.74, H, 0.008, 0.002), {c: 0x050708, r: 0.95}, {p: [0, y0 + H / 2, -0.004]});
  for (let i = 0; i < 9; i++) k.add(bbox(0.076, H - 0.015, 0.007, 0.002), HATCH, {p: [-0.328 + i * 0.082, y0 + H / 2, 0.010 + (i % 2) * 0.006]});
  k.add(bbox(0.74, 0.012, 0.030, 0.003), P.yellow, {p: [0, y0 + 0.008, 0.032]});
  return k.merge();
}
function flapGeo() {
  // Hinged at its upper edge.
  const k = new Kit();
  k.add(bbox(0.540, 0.150, 0.010, 0.003), {c: 0xaeb5b9, r: 0.45, m: 0.1}, {p: [0, -0.075, 0]});
  k.add(bbox(0.430, 0.014, 0.012, 0.004), P.steel, {p: [0, -0.128, 0.006]});
  return k.merge();
}
function signTex(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.fillStyle = '#d3d6d4'; c.fillRect(0, 0, 512, 96);
  c.fillStyle = '#22292e'; c.font = `800 62px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 52);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function createVend(ctx) {
  const {R, store, g} = ctx, defs = R.data?.things ?? {};
  const shots = createShots(R.view.renderer);
  const sold = Object.entries(defs).filter(([, d]) => d.price > 0).map(([kind, d]) => [kind, {ml: d.ml, name: d.name, charge: d.class === 'ammo' ? 100 : undefined}]);
  R.view.prepare.later(() => shots.order(sold), () => { for (const [kind, d] of sold) shots.take(kind, d); shots.done(); });

  // ---- the trays
  const mat = solidMaterial({key: 'vend'}), sign = new THREE.MeshStandardMaterial({map: signTex('ВЫДАЧА'), roughness: 0.6});
  const flapG = flapGeo(), stripG = new THREE.BoxGeometry(0.50, 0.010, 0.014), signG = new THREE.PlaneGeometry(0.30, 0.056);
  const list = R.screens.list.filter((t) => t.kind === 'vend').map((t) => {
    const n = norm(t.n), x = norm(cross([0, 1, 0], n)), base = [t.pos[0], t.pos[1] + TRAY, t.pos[2]];
    const root = new THREE.Group(), flap = new THREE.Mesh(flapG, mat);
    root.name = 'vend-tray:' + t.id;
    root.position.set(...base);
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)));
    const body = new THREE.Mesh(trayGeo(-(t.pos[1] + TRAY - Math.round((t.pos[1] - 1.45) * 100) / 100)), mat);
    const strip = new THREE.Mesh(stripG, new THREE.MeshBasicMaterial({color: 0x9fdcf2, toneMapped: false}));
    const label = new THREE.Mesh(signG, sign);
    flap.position.set(0, 0.178, 0.050); strip.position.set(0, 0.174, 0.086); label.position.set(0, 0.026, 0.3316);
    for (const m of [body, flap]) { m.castShadow = m.receiveShadow = true; }
    root.add(body, flap, strip, label);
    R.view.built[t.place].group.add(root);
    return {t, n, x, base, root, flap, strip, swing: 0, v: 0, open: 0, items: 0, floor: t.pos[1] - 1.45};
  });
  const trayOf = (t) => list.find((q) => q.t === t);
  const sysPos = (t) => g.frames[t.place].toSys(t.pos);

  /** What lies in the tray and before the hatch. */
  function inTray(q) {
    let n = 0;
    const c = g.frames[q.t.place].toSys(mad(q.base, q.n, 0.17));
    for (const e of store.list) if (e.sys && dist(e.sys, c) < 0.36) n++;
    return n;
  }

  function buy(t, card) {
    const q = trayOf(t), r = R.act('vend_buy', {thing: card.kind}, sysPos(t), 2.8, {quiet: true});
    if (!r.ok) return r;
    R.sfx('hand_vend', {at: sysPos(t), gain: 0.8});
    ctx.adopt(); store.sync();
    fall(q, r.thing, card.kind);
    R.screens.note(t, `Куплено: ${card.name} — ${r.tray === false || big(card.kind) ? 'внизу, у люка' : 'в лотке'}`, true, 5);
    return r;
  }
  const big = (kind) => Math.max(...thingSize(kind, defs[kind] ?? {})) > 0.34;
  /** The thing falls out of the mouth into the tray, or slides out of the hatch. */
  function fall(q, id, kind) {
    const e = store.get(id), f = g.frames[q.t.place];
    if (!e?.sys) return;
    const to = f.toLocal(e.sys), low = to[1] < q.base[1] - 0.2, path = [], dt = 1 / 60;
    if (low) {
      const from = mad(to, q.n, -0.52), T = 0.85, n = Math.round(T / dt);
      for (let i = 0; i <= n; i++) { const k = i / n, s = k * k * (3 - 2 * k); path.push(f.toSys([0, 1, 2].map((j) => from[j] + (to[j] - from[j]) * s))); }
    } else {
      const h = 0.115, G = 5.5, T = Math.sqrt(2 * h / G), all = T + 0.16, n = Math.round(all / dt), from = mad(to, q.n, -0.150);
      for (let i = 0; i <= n; i++) {
        const s = i / n * all, k = clamp(s / (T * 1.1), 0, 1), y = s < T ? h - G * s * s / 2 : 0.016 * Math.sin(Math.PI * clamp((s - T) / 0.16, 0, 1));
        path.push(f.toSys([from[0] + (to[0] - from[0]) * k, to[1] + y, from[2] + (to[2] - from[2]) * k]));
      }
    }
    const wait = low ? 0.45 : 0.55;
    store.fly(id, path, dt, () => R.sfx('hand_set', {kind, gain: low ? 0.5 : 0.7, at: e.sys}), {wait, spin: low ? 0 : 2.2});
    if (!low) q.open = wait - 0.02;
  }

  // ---- the page
  const price = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const about = (c) => (c.cap ? `на ${c.cap} л` : c.ml > 0 ? `${price(c.ml)} мл` : c.class === 'food' ? 'сытость на час' : c.class === 'air' ? '45 минут' : c.class === 'med' ? 'лечит раны' : `${ctx.litres(c.vol)} · ${ctx.kg(c.g)}`);
  R.screen('vend', {
    title: (t) => (t.place === 'hostel' ? 'Автомат · общежитие' : t.place === 'hub' ? 'Автомат · Купол' : t.place === 'garrison' ? 'Автомат · гарнизон' : t.place === 'prison' ? 'Автомат · шахта' : 'Автомат'), reach: 2.8,
    build(ui, t) {
      const v = R.st.person?.vends?.[t.place];
      if (!v) { ui.text('Автомат запускается…', 60, 380, 50, COL.dim); return; }
      const money = R.wallet(), rows = Math.ceil(v.cards.length / CARDS), x0 = (1280 - CARDS * CARD[0] - (CARDS - 1) * GAP) / 2 - (rows > 2 ? 8 : 0), top = 114, hh = 596;
      const total = rows * (CARD[1] + GAP) - GAP + 6;
      ui.scroll('goods', 0, top, 1280, hh, total, (y0) => {
        v.cards.forEach((c, i) => {
          const x = x0 + (i % CARDS) * (CARD[0] + GAP), y = y0 + 3 + Math.floor(i / CARDS) * (CARD[1] + GAP);
          if (y > top + hh || y + CARD[1] < top) return;
          const can = c.price <= money, up = c.price > c.base * 1.12;
          const on = ui.hot({id: 'buy:' + c.kind, x, y, w: CARD[0], h: CARD[1], hint: `купить: ${c.name}, ${price(c.price)} кр`, onPress: () => buy(t, c)});
          ui.rect(x, y, CARD[0], CARD[1], on ? COL.hot : COL.panel, 14);
          const gr = ui.ctx.createLinearGradient(0, y, 0, y + 182);
          gr.addColorStop(0, on ? '#2a6478' : '#17394a'); gr.addColorStop(1, on ? '#1b4a5a' : '#0f2530');
          ui.rect(x + 8, y + 8, 186, 178, gr, 10);
          const pic = shots.get(c.kind);
          if (pic) { ui.ctx.globalAlpha = can ? 1 : 0.45; ui.ctx.drawImage(pic, x + 14, y + 10, 174, 174); ui.ctx.globalAlpha = 1; }
          if (on) ui.frame(x + 1.5, y + 1.5, CARD[0] - 3, CARD[1] - 3, COL.cyan, 3, 14);
          ui.text(price(c.price), x + CARD[0] - 22, y + 84, 76, !can ? COL.faint : up ? COL.amber : COL.green, {align: 'right', weight: 700});
          ui.text('кр', x + CARD[0] - 22, y + 126, 38, can ? COL.dim : COL.faint, {align: 'right'});
          if (up) ui.text(`было ${price(c.base)}`, x + CARD[0] - 22, y + 172, 38, COL.dim, {align: 'right'});
          else if (!can) ui.text('не хватает', x + CARD[0] - 22, y + 172, 36, COL.faint, {align: 'right'});
          ui.text(c.name, x + 20, y + 230, ui.measure(c.name, 41, 700) > CARD[0] - 36 ? 36 : 41, can ? COL.text : COL.dim, {max: CARD[0] - 36, weight: 700});
          ui.text(about(c), x + 20, y + 272, 36, COL.dim, {max: CARD[0] - 36});
        });
      }, CARD[1] + GAP);
      // Why it costs what it costs: the stock of the node.
      ui.rect(0, 716, 1280, 84, '#0b1a21'); ui.rect(0, 716, 1280, 2, COL.line);
      const part = (x, name, k) => {
        if (k == null) return;
        const col = k < 0.15 ? COL.red : k < 0.35 ? COL.amber : COL.green;
        const w = ui.text(name, x, 770, 40, COL.text);
        ui.bar(x + w + 18, 744, 190, 26, k, col);
        ui.text(k < 0.15 ? 'почти нет' : `${Math.round(k * 100)} %`, x + w + 226, 770, 40, col, {weight: 700});
      };
      part(34, 'Вода', v.full.water);
      part(620, 'Еда', v.full.food);
      const q = trayOf(t);
      if (q?.items) ui.text(`в лотке: ${q.items}`, 1246, 770, 40, COL.amber, {align: 'right', weight: 700});
    },
  });

  return {
    list, shots, buy, trayOf,
    step(dt) {
      for (const q of list) {
        const near = dist(sysPos(q.t), R.game.eyeWorld()) < 14;
        if (!near) continue;
        q.items = inTray(q);
        // The flap: knocked open by what falls, swings and comes to rest.
        if (q.open > 0) { q.open -= dt; if (q.open <= 0) q.v = 11; }
        if (q.v || q.swing) {
          q.v += (-q.swing * 95 - q.v * 5.5) * dt; q.swing += q.v * dt;
          if (q.swing < 0) { q.swing = 0; q.v = Math.abs(q.v) > 0.5 ? -q.v * 0.3 : 0; }
          q.flap.rotation.x = -q.swing;
        }
        const k = q.items ? 0.55 + 0.45 * Math.sin(g.t * 5) : 0;
        q.strip.material.color.setHex(0x9fdcf2);
        if (q.items) q.strip.material.color.setRGB(1.0, 0.62 * (0.5 + 0.5 * k), 0.16 * k + 0.05);
      }
    },
  };
}
void add;
