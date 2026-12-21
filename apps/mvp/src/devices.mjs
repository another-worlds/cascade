// Devices that carry every interface (BODY-3): the visor (the centre dot and
// at most two short lines at the bottom), the wristband on Tab (a screen on
// the left forearm, raised into view; the camera never moves), the ship's
// MFD pages fed from the core, and the system menu on Esc (EX-1). None of
// them pauses the world (WORLD-3).
import * as THREE from 'three';
import {fmtDist, fmtTime, groups} from './mfd.mjs';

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
    /** In the seat the lines sit just above the dash, clear of the MFDs. */
    seated(v) { lines.style.bottom = v ? '38vh' : '42px'; },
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
  const ctx = canvas.getContext('2d');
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
  const dev = new THREE.Group();
  dev.add(band, screen);
  group.add(arm, dev);
  // Raised pose (camera frame): 0.42 m ahead, left and low, tilted to the eye.
  const up = {pos: new THREE.Vector3(-0.15, -0.095, -0.42), rot: new THREE.Euler(0.1, 0.26, -0.09)};
  const down = {pos: new THREE.Vector3(-0.22, -0.5, -0.3), rot: new THREE.Euler(-0.9, 0.5, 0.3)};
  let k = 0, target = 0;
  group.visible = false;
  return {
    group, canvas,
    get open() { return target > 0.5; },
    toggle(v) { target = (v ?? target < 0.5) ? 1 : 0; },
    /** Follow the camera (at the scene origin) with its quaternion. */
    update(camQuat, dt) {
      k += Math.max(-dt * 4, Math.min(dt * 4, target - k));
      group.visible = k > 0.01;
      if (!group.visible) return;
      const s = k * k * (3 - 2 * k);
      const p = down.pos.clone().lerp(up.pos, s);
      const q = new THREE.Quaternion().setFromEuler(down.rot).slerp(new THREE.Quaternion().setFromEuler(up.rot), s);
      group.position.copy(p.applyQuaternion(camQuat));
      group.quaternion.copy(camQuat).multiply(q);
    },
    /** Draw the pages from plain data. */
    draw(d) {
      const g = ctx;
      g.fillStyle = '#05090b'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#0b1418'; g.fillRect(0, 0, W, 64);
      g.fillStyle = '#ff5fd2'; g.fillRect(0, 62, W, 2);
      const t = (s, x, y, size = 34, col = '#eef3f6', w = 600, al = 'left') => {
        g.font = `${w} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
      };
      t('БРАСЛЕТ', 24, 46, 34, '#7f939b', 700);
      t(d.clock ?? '', W - 24, 46, 34, '#eef3f6', 600, 'right');
      t(d.where ?? '', 24, 124, 46, '#eef3f6', 700);
      t(d.sub ?? '', 24, 176, 36, '#b9c6cc');
      g.fillStyle = '#24363e'; g.fillRect(24, 204, W - 48, 2);
      t('Кредиты', 24, 262, 36, '#7f939b');
      t(groups(d.money ?? 0) + ' ¤', W - 24, 262, 40, '#5fe08a', 700, 'right');
      t('Прыжок А→Г', 24, 322, 36, '#7f939b');
      t(d.jump ?? '—', W - 24, 322, 38, '#eef3f6', 600, 'right');
      g.fillStyle = '#24363e'; g.fillRect(24, 352, W - 48, 2);
      (d.lines ?? []).slice(0, 2).forEach((line, i) => t(line, 24, 408 + i * 48, 34, i === 0 ? '#4fd6ff' : '#b9c6cc'));
      tex.needsUpdate = true;
    },
  };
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
  const info = document.createElement('div');
  Object.assign(info.style, {fontSize: '20px', color: '#b9c6cc', marginTop: '14px', lineHeight: '28px'});
  root.append(info);
  const hint = document.createElement('div');
  hint.textContent = 'Щелчок по игре — вернуться';
  Object.assign(hint.style, {fontSize: '20px', color: '#7f939b', marginTop: '10px'});
  root.append(hint);
  document.body.appendChild(root);
  return {
    get open() { return root.style.display !== 'none'; },
    show(v) { root.style.display = v ? '' : 'none'; },
    info(text) { info.textContent = text; },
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
