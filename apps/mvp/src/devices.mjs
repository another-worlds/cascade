// Devices that carry every interface (BODY-3): the visor (the centre dot and
// at most two short lines at the bottom), the wristband on Tab (a screen on
// the left forearm, raised into view; the camera never moves), the ship's
// MFD pages fed from the core, and the system menu on Esc (EX-1). None of
// them pauses the world (WORLD-3).
import * as THREE from 'three';
import {fmtDist, fmtTime, groups} from './mfd.mjs';
import {drawSpaceSchematic} from './map.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

// ---------------------------------------------------------------- visor

export function createVisor() {
  const root = document.createElement('div');
  root.id = 'visor';
  Object.assign(root.style, {position: 'fixed', inset: '0', pointerEvents: 'none', fontFamily: FONT, color: '#eef3f6'});
  const dot = document.createElement('div');
  Object.assign(dot.style, {position: 'absolute', left: '50%', top: '50%', width: '4px', height: '4px', margin: '-2px 0 0 -2px', borderRadius: '50%', background: 'rgba(238,243,246,0.85)', boxShadow: '0 0 2px rgba(0,0,0,0.8)'});
  const lines = document.createElement('div');
  Object.assign(lines.style, {position: 'absolute', left: '0', right: '0', bottom: '42px', textAlign: 'center', fontSize: '22px', lineHeight: '30px', fontWeight: '600', textShadow: '0 1px 3px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.6)'});
  const l1 = document.createElement('div'), l2 = document.createElement('div');
  l2.style.color = '#b9c6cc';
  lines.append(l1, l2);
  root.append(dot, lines);
  document.body.appendChild(root);
  let shown = ['', ''];
  return {
    /** Two short lines (the second dimmer); empty strings hide them. */
    set(a = '', b = '') {
      if (a === shown[0] && b === shown[1]) return;
      shown = [a, b];
      l1.textContent = a;
      l2.textContent = b;
    },
    get lines() { return shown.slice(); },
    /**
     * In the seat the lines sit at the top of the canopy glass, far from the
     * MFDs below; on foot at the bottom of the view.
     */
    seated(v) {
      if (v) Object.assign(lines.style, {top: '11vh', bottom: 'auto'});
      else Object.assign(lines.style, {top: 'auto', bottom: '42px'});
    },
    /** Fade the lines (0..1): in the seat they fade out as the gaze goes down to the screens. */
    fade(k) { lines.style.opacity = String(Math.max(0, Math.min(1, k))); },
    dot(v) { dot.style.display = v ? '' : 'none'; },
  };
}

// ---------------------------------------------------------------- wristband

/**
 * The wristband: a forearm with a screen, raised into the lower left of the
 * view on Tab. It hangs in the camera's frame (it is on the body).
 */
export function createWristband() {
  const W = 720, H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const group = new THREE.Group();
  group.name = 'wristband';
  // The forearm runs down from the device out of view; the device sits on top of it.
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 16), new THREE.MeshStandardMaterial({color: 0x3a3f46, roughness: 0.7, metalness: 0.05}));
  arm.scale.set(1, 1, 0.7);
  arm.position.set(0.03, -0.19, -0.05);
  arm.rotation.z = 0.25;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.19, 0.016), new THREE.MeshStandardMaterial({color: 0x1d2024, roughness: 0.4, metalness: 0.3}));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1733), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
  screen.position.z = 0.0085;
  // A small status light on the band's top edge: it blinks when the
  // wristband has something to tell (the idle nudge, hints.mjs).
  const ledMat = new THREE.MeshBasicMaterial({color: 0x4fd6ff, toneMapped: false});
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.014), ledMat);
  led.position.set(0.09, 0.1, 0.006);
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 64;
  {
    const h = haloCanvas.getContext('2d');
    const gr = h.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(120,230,255,0.9)'); gr.addColorStop(0.35, 'rgba(79,214,255,0.45)'); gr.addColorStop(1, 'rgba(79,214,255,0)');
    h.fillStyle = gr; h.fillRect(0, 0, 64, 64);
  }
  const ledHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.07), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(haloCanvas), transparent: true, depthWrite: false, toneMapped: false}));
  ledHalo.position.set(0.09, 0.1, 0.016);
  const dev = new THREE.Group();
  dev.add(band, screen, led, ledHalo);
  group.add(arm, dev);
  // Raised pose (camera frame): 0.42 m ahead, left and low, tilted to the eye.
  const up = {pos: new THREE.Vector3(-0.15, -0.095, -0.42), rot: new THREE.Euler(0.1, 0.26, -0.09)};
  const down = {pos: new THREE.Vector3(-0.22, -0.5, -0.3), rot: new THREE.Euler(-0.9, 0.5, 0.3)};
  // Peeking: the forearm at the lower left edge of the view, the light in sight.
  const peekPose = {pos: new THREE.Vector3(-0.39, -0.335, -0.45), rot: new THREE.Euler(0.35, 0.42, -0.2)};
  let k = 0, target = 0, page = 0, pk = 0, peekOn = false, blink = 0;
  group.visible = false;
  return {
    group, canvas,
    get open() { return target > 0.5; },
    toggle(v) { target = (v ?? target < 0.5) ? 1 : 0; },
    /** Peek in at the edge of the view with the light blinking (true), or not. */
    peek(v) { peekOn = !!v; },
    get peeking() { return peekOn; },
    /** Follow the camera (at the scene origin) with its quaternion. */
    update(camQuat, dt) {
      k += Math.max(-dt * 4, Math.min(dt * 4, target - k));
      pk += Math.max(-dt * 3, Math.min(dt * 3, (peekOn && target < 0.5 ? 1 : 0) - pk));
      blink += dt;
      const lit = peekOn && target < 0.5 ? (blink % 1.0) < 0.55 : false;
      led.visible = lit || k > 0.5;
      ledMat.color.setHex(lit ? 0x4fd6ff : 0x1d3a44);
      ledHalo.visible = lit;
      group.visible = k > 0.01 || pk > 0.01;
      if (!group.visible) return;
      const s = k * k * (3 - 2 * k), sp = pk * pk * (3 - 2 * pk);
      const base = down.pos.clone().lerp(peekPose.pos, sp);
      const baseQ = new THREE.Quaternion().setFromEuler(down.rot).slerp(new THREE.Quaternion().setFromEuler(peekPose.rot), sp);
      const p = base.lerp(up.pos, s);
      const q = baseQ.slerp(new THREE.Quaternion().setFromEuler(up.rot), s);
      group.position.copy(p.applyQuaternion(camQuat));
      group.quaternion.copy(camQuat).multiply(q);
    },
    /** The page shown: 0 Задача, 1 Счёт, 2 Карта, 3 Груз, 4 Судно. */
    get page() { return page; },
    setPage(i) { page = ((i % PAGES.length) + PAGES.length) % PAGES.length; },
    /** Draw the open page from plain data (see drawWristPage). */
    draw(d) {
      drawWristPage(ctx, W, H, page, d);
      tex.needsUpdate = true;
    },
  };
}

export const PAGES = ['Задача', 'Счёт', 'Карта', 'Груз', 'Судно'];

/**
 * One page of the wristband (like mobiGlas): tabs 1–5 on top, the page body
 * below. Canvas 720 × 480; on the final 1920 × 1080 frame one canvas pixel is
 * about 0.6 px, so the smallest text here (32 px) lands near 19 px and the
 * working text (36–38 px) at 22–23 px.
 * d: {clock, where, sub, money, task: {title, steps: [{text, done}]},
 *     ledger: [{credits, why}], map: {...}, cargo: {...}, ship: {...}}
 */
export function drawWristPage(g, W, H, page, d = {}) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#05090b'; g.fillRect(0, 0, W, H);
  const t = (s, x, y, size = 36, col = '#eef3f6', w = 600, al = 'left') => {
    g.font = `${w} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(String(s), x, y);
  };
  const fit = (s, max, size, w = 600) => {
    g.font = `${w} ${size}px ${FONT}`;
    s = String(s);
    if (g.measureText(s).width <= max) return s;
    while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1);
    return s + '…';
  };
  // Tabs: the number and the name of the open page; the others as numbers.
  g.fillStyle = '#0b1418'; g.fillRect(0, 0, W, 60);
  let x = 12;
  for (let i = 0; i < PAGES.length; i++) {
    const open = i === page;
    const label = open ? `${i + 1} ${PAGES[i]}` : `${i + 1}`;
    g.font = `700 32px ${FONT}`;
    const w = g.measureText(label).width + 26;
    g.fillStyle = open ? '#16323c' : '#0f1d22';
    g.fillRect(x, 8, w, 46);
    if (open) { g.fillStyle = '#4fd6ff'; g.fillRect(x, 50, w, 4); }
    t(label, x + 13, 42, 32, open ? '#eef3f6' : '#7f939b', 700);
    x += w + 8;
  }
  t(d.clock ?? '', W - 16, 42, 32, '#b9c6cc', 600, 'right');
  g.fillStyle = '#ff5fd2'; g.fillRect(0, 58, W, 2);
  const y0 = 108;
  if (page === 0) {
    const task = d.task ?? {};
    t(fit(task.title ?? 'Свободная игра', W - 48, 38, 700), 24, y0, 38, '#eef3f6', 700);
    // The next step is always marked: the first one not done, if none says it is now.
    const steps = (task.steps ?? []).slice(0, 6);
    if (!steps.some((x) => x.now)) { const n = steps.find((x) => !x.done); if (n) n.now = true; }
    steps.forEach((st, i) => {
      const y = y0 + 58 + i * 50;
      const col = st.done ? '#5fe08a' : st.now ? '#4fd6ff' : '#b9c6cc';
      t(st.done ? '✓' : st.now ? '›' : '·', 30, y, 36, col, 700);
      t(fit(st.text, W - 96, 36), 66, y, 36, col);
    });
    if (task.vitals) {
      // The suit during a fight: health, armour, the carbine's charge.
      const v = task.vitals, y = H - 70;
      const barAt = (x, label, k, col, num) => {
        t(label, x, y + 8, 32, '#9fb2ba', 700);
        g.fillStyle = '#0b1418'; g.fillRect(x + 36, y - 10, 110, 16);
        g.fillStyle = col; g.fillRect(x + 36, y - 8, 110 * Math.max(0, Math.min(1, k)), 12);
        t(num, x + 156, y + 8, 32, col, 700);
      };
      barAt(24, '♥', v.health / 100, v.health < 35 ? '#ff6a5e' : '#eef3f6', String(v.health));
      barAt(254, '◆', v.armour / 20, '#4fd6ff', String(v.armour));
      t(`⚡ ${v.battery} · +${v.spares}`, W - 24, y + 8, 32, v.battery < 3 ? '#ff6a5e' : '#7ff0ff', 700, 'right');
    }
    if (task.hint) t(fit(task.hint, W - 48, 32), 24, H - 22, 32, '#7f939b');
  } else if (page === 1) {
    t('Кредиты', 24, y0, 36, '#7f939b');
    t(groups(d.money ?? 0) + ' кр', W - 24, y0, 42, '#5fe08a', 700, 'right');
    g.fillStyle = '#24363e'; g.fillRect(24, y0 + 20, W - 48, 2);
    const rows = (d.ledger ?? []).slice(0, 6);
    if (!rows.length) t('Платежей ещё не было', 24, y0 + 74, 36, '#7f939b');
    rows.forEach((r, i) => {
      const y = y0 + 74 + i * 50;
      const plus = r.credits > 0;
      t(fit(r.why, W - 210, 34), 24, y, 34, '#b9c6cc');
      t(`${plus ? '+' : '−'}${groups(Math.abs(r.credits))}`, W - 24, y, 36, plus ? '#5fe08a' : '#ffb53d', 700, 'right');
    });
  } else if (page === 2) {
    // The map (map.mjs): the place's plan on foot, the system schematic in flight.
    if (d.mapDraw) d.mapDraw(g, W, H, t, d.map ?? {});
    else drawSpaceSchematic(g, W, H, d.map ?? {}, t);
  } else if (page === 3) {
    const c = d.cargo ?? {};
    t('Кассета', 24, y0, 34, '#7f939b');
    const cw = 104, ch = 58;
    for (let i = 0; i < 6; i++) {
      const lane = i % 2, row = (i / 2) | 0;
      const cx = 24 + row * (cw + 8), cy = y0 + 16 + lane * (ch + 8);
      const cell = c.cells?.[i];
      g.fillStyle = cell ? 'rgba(95,224,138,0.22)' : '#0b1418'; g.fillRect(cx, cy, cw, ch);
      g.strokeStyle = cell ? '#5fe08a' : '#24363e'; g.lineWidth = 2; g.strokeRect(cx + 1, cy + 1, cw - 2, ch - 2);
      t(cell ? fit(cell, cw - 10, 30) : '—', cx + cw / 2, cy + 40, 30, cell ? '#eef3f6' : '#7f939b', 600, 'center');
    }
    const sx = 24 + 3 * (cw + 8) + 18;
    t('Добыча', sx, y0, 34, '#7f939b');
    const f = Math.max(0, Math.min(1, (c.storageKg ?? 0) / 1000));
    g.fillStyle = '#0b1418'; g.fillRect(sx, y0 + 16, W - 24 - sx, 30);
    g.fillStyle = f > 0.9 ? '#ffb53d' : '#5fe08a'; g.fillRect(sx, y0 + 20, (W - 24 - sx) * f, 22);
    t(`${groups(c.storageKg ?? 0)} из 1 000 кг`, sx, y0 + 86, 32, '#eef3f6');
    g.fillStyle = '#24363e'; g.fillRect(24, y0 + 158, W - 48, 2);
    t(fit(c.storeTitle ?? 'Склад здесь', W - 48, 34), 24, y0 + 202, 34, '#7f939b');
    const st = (c.store ?? []).slice(0, 4);
    if (!st.length) t('пусто', 24, y0 + 250, 34, '#7f939b');
    st.forEach((s, i) => t(fit(s, W - 48, 34), 24, y0 + 250 + i * 44, 34, '#eef3f6'));
  } else if (page === 4) {
    const s = d.ship ?? {};
    (s.parts ?? []).slice(0, 5).forEach((p, i) => {
      const y = y0 + i * 52;
      const v = Math.max(0, Math.min(1, p.health / 100));
      const col = v < 0.6 ? '#ff4b4b' : v < 0.8 ? '#ffb53d' : '#5fe08a';
      t(p.name, 24, y, 34, '#b9c6cc');
      g.fillStyle = '#0b1418'; g.fillRect(300, y - 26, 300, 26);
      g.fillStyle = col; g.fillRect(300, y - 22, 300 * v, 18);
      t(p.installed === false ? 'снят' : `${p.health}`, W - 24, y, 34, p.installed === false ? '#ffb53d' : col, 700, 'right');
    });
    const sy = y0 + 5 * 52 + 8;
    g.fillStyle = '#24363e'; g.fillRect(24, sy - 30, W - 48, 2);
    (s.symptoms ?? []).slice(0, 2).forEach((line, i) => t(fit(line, W - 48, 34), 24, sy + 14 + i * 46, 34, '#ffb53d', 700));
    if (!(s.symptoms ?? []).length) t('Симптомов нет', 24, sy + 14, 34, '#5fe08a');
  }
}

// ---------------------------------------------------------------- menu (EX-1)

export function createMenu(settings, onChange) {
  const root = document.createElement('div');
  Object.assign(root.style, {position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: '600px', padding: '22px 26px',
    background: 'rgba(8,12,14,0.86)', border: '1px solid #24363e', borderRadius: '8px', color: '#eef3f6', fontFamily: FONT, fontSize: '22px', display: 'none', zIndex: 10});
  const row = (label, input) => {
    const r = document.createElement('label');
    Object.assign(r.style, {display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '12px 0', gap: '18px'});
    const s = document.createElement('span'); s.textContent = label;
    r.append(s, input);
    root.append(r);
    return r;
  };
  const title = document.createElement('div');
  title.textContent = 'Меню · мир не стоит';
  Object.assign(title.style, {fontSize: '24px', fontWeight: '700', marginBottom: '8px'});
  root.append(title);
  const range = (key, min, max, step) => {
    const i = document.createElement('input');
    Object.assign(i, {type: 'range', min, max, step, value: settings[key]});
    i.style.width = '200px';
    const out = document.createElement('span');
    out.textContent = settings[key];
    out.style.width = '56px';
    const wrap = document.createElement('span');
    Object.assign(wrap.style, {display: 'flex', alignItems: 'center', gap: '10px'});
    wrap.append(i, out);
    i.addEventListener('input', () => { settings[key] = Number(i.value); out.textContent = i.value; onChange(key); });
    return wrap;
  };
  const check = (key) => {
    const i = document.createElement('input');
    i.type = 'checkbox'; i.checked = !!settings[key];
    i.style.transform = 'scale(1.5)';
    i.addEventListener('change', () => { settings[key] = i.checked; onChange(key); });
    return i;
  };
  row('Поле зрения, °', range('fov', 60, 100, 1));
  row('Чувствительность мыши', range('sens', 0.3, 3, 0.1));
  row('Инверсия по вертикали', check('invertY'));
  row('Облегчённый режим', check('lite'));
  row('Громкость, %', range('volume', 0, 100, 5));
  row('Музыка и эмбиент, %', range('volAmb', 0, 100, 5));
  row('Эффекты, %', range('volSfx', 0, 100, 5));
  const resetBtn = document.createElement('button');
  resetBtn.textContent = 'Показать снова';
  Object.assign(resetBtn.style, {font: `600 20px ${FONT}`, color: '#eef3f6', background: '#16323c', border: '1px solid #4fd6ff', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer'});
  resetBtn.addEventListener('click', (e) => { e.preventDefault(); onChange('hints-reset'); resetBtn.textContent = 'Подсказки вернутся'; setTimeout(() => { resetBtn.textContent = 'Показать снова'; }, 2500); });
  row('Подсказки клавиш в кабине', resetBtn);
  const info = document.createElement('div');
  Object.assign(info.style, {fontSize: '20px', color: '#b9c6cc', marginTop: '14px', lineHeight: '28px'});
  root.append(info);
  const hint = document.createElement('div');
  hint.textContent = 'Щелчок по игре — вернуться';
  Object.assign(hint.style, {fontSize: '20px', color: '#7f939b', marginTop: '10px'});
  root.append(hint);
  document.body.appendChild(root);
  return {
    root,
    get open() { return root.style.display !== 'none'; },
    show(v) { root.style.display = v ? '' : 'none'; },
    info(text) { info.textContent = text; },
    /** Press the «show the hints again» button (tests). */
    resetHints() { resetBtn.click(); },
  };
}

// ---------------------------------------------------------------- MFD data

const MODE_LABEL = ['ПАРК', 'SCM', 'QT', 'QT', 'QT', 'SCM'];

export function shipPage(s, gearDown, nav) {
  return {
    mode: s.mode === 1 && nav ? 'NAV' : MODE_LABEL[s.mode] ?? 'SCM',
    speed: s.mode === 4 ? s.qtSpeed : s.speed,
    altitude: s.altitude < 150_000 ? Math.max(0, s.altitude) : null,
    power: s.power / 100, fuel: 1, qtFuel: s.fuel / 160_000, gear: gearDown,
    wear: [], alarm: s.powerOn ? null : 'ПИТАНИЕ ВЫКЛ',
  };
}

export function routePage(dests, selected, s, reason, qtMode) {
  const phase = s.mode === 2 ? 'spool' : s.mode === 3 ? 'calib' : s.mode === 4 ? 'travel' : 'idle';
  return {
    dests, selected, phase, reason: qtMode || phase !== 'idle' ? reason : null,
    spool: s.spoolTotal > 0 && s.mode >= 2 ? s.spool / s.spoolTotal : 0,
    calib: s.mode >= 3 ? s.calib / 5 : 0,
    travel: s.mode === 4 ? s.progress : 0,
  };
}

export {fmtDist, fmtTime};
