// The fight on foot at the captured outpost (showcase stage 5, ТЗ 11 at
// shallow depth; SC 5.0's PvE bunker missions): the carbine in the hands
// (key 2; LMB fire, RMB aim, R reload), the gunmen as clean low-poly figures
// with a visible rifle and a red visor, their telegraphed bolts, impacts,
// the suit's health and armour on the visor's edge and the wristband, the
// outpost's lights (alarm, the mast going green) and death (the body wakes
// in the settlement). The core holds the fight (`core.fight()`); the page
// draws it, aims and sends every shot with the eyes and the direction.
import * as THREE from 'three';
import {add, sub, mad, dist, norm, len, qrot} from '../game/math.mjs';
import {MODE} from '../game/frames.mjs';
import {glowSprite} from '../outpost.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const BOLT_VIS = 260; // the player's bolt as drawn, m/s (the hit itself is at once)

// ---------------------------------------------------------------- the carbine

/** The carbine in the hands: −z forward, metres, origin at the grip. */
function buildCarbine() {
  const g = new THREE.Group();
  g.name = 'carbine';
  const graphite = new THREE.MeshStandardMaterial({color: 0x2b2f35, roughness: 0.42, metalness: 0.45});
  const light = new THREE.MeshStandardMaterial({color: 0xc9ced3, roughness: 0.45, metalness: 0.2});
  const orange = new THREE.MeshStandardMaterial({color: 0xe8752a, roughness: 0.5, metalness: 0.1});
  const glove = new THREE.MeshStandardMaterial({color: 0x24282d, roughness: 0.8, metalness: 0.05});
  const box = (w, h, d, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  box(0.062, 0.1, 0.36, graphite, 0, 0.03, -0.12);          // receiver
  box(0.066, 0.03, 0.3, light, 0, 0.088, -0.16);           // top cover
  box(0.05, 0.05, 0.3, light, 0, 0.02, -0.42);             // shroud
  box(0.054, 0.012, 0.3, orange, 0, 0.051, -0.42);         // the accent stripe
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.16, 10), graphite);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -0.64); g.add(barrel);
  const ringMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x6fe6ff).multiplyScalar(2), toneMapped: false});
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.005, 6, 16), ringMat);
  ring.position.set(0, 0.02, -0.7); g.add(ring);
  box(0.05, 0.11, 0.05, graphite, 0, -0.06, 0.0, 0.25);    // grip
  box(0.05, 0.075, 0.2, graphite, 0, 0.0, 0.16);           // stock
  box(0.03, 0.02, 0.06, graphite, 0, 0.115, -0.06);        // sight
  const dotMat = new THREE.MeshBasicMaterial({color: 0xff5a3a, toneMapped: false});
  const sightDot = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.004), dotMat);
  sightDot.position.set(0, 0.128, -0.04); g.add(sightDot);
  // The battery: under the receiver, slides out on reload.
  const battery = new THREE.Group();
  const bat = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.09, 0.07), graphite);
  const batBand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.072), orange);
  batBand.position.y = -0.03;
  battery.add(bat, batBand);
  battery.position.set(0, -0.05, -0.2);
  g.add(battery);
  // Hands: one on the grip, one under the shroud.
  box(0.07, 0.06, 0.09, glove, -0.012, -0.07, 0.02, 0.25);
  box(0.075, 0.055, 0.11, glove, 0.0, -0.025, -0.4);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.3, 10), glove);
  sleeve.rotation.x = 1.2; sleeve.position.set(0.02, -0.16, 0.14); g.add(sleeve);
  // The charge counter: a small screen on the back of the receiver, toward the eye.
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.026), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
  screen.position.set(-0.032, 0.05, 0.02);
  screen.rotation.y = -Math.PI / 2 + 0.55;
  g.add(screen);
  let shown = '';
  function counter(battery, spares, reloading) {
    const key = `${battery}|${spares}|${reloading}`;
    if (key === shown) return;
    shown = key;
    const x = cv.getContext('2d');
    x.fillStyle = '#071014'; x.fillRect(0, 0, 128, 64);
    x.fillStyle = reloading ? '#ffb53d' : battery <= 9 ? '#ff6a5e' : '#7ff0ff';
    x.font = `700 46px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillText(reloading ? '··' : String(battery), 8, 34);
    x.fillStyle = '#b9c6cc'; x.font = `600 24px ${FONT}`; x.textAlign = 'right';
    x.fillText(`+${spares}`, 122, 36);
    tex.needsUpdate = true;
  }
  const flash = glowSprite(new THREE.Color(0x9ff4ff), 0.22, 1);
  flash.position.set(0, 0.02, -0.74);
  flash.visible = false;
  g.add(flash);
  for (const o of g.children) o.renderOrder = 4;
  return {group: g, battery, flash, ringMat, counter, muzzle: [0, 0.02, -0.74]};
}

// ---------------------------------------------------------------- a gunman

/**
 * A gunman, −z forward, feet at 0, 1.8 m: graphite suit with dark red
 * armour plates, a helmet with a glowing red visor, a rifle with a red
 * emitter. Parts: hips (legs), upper (torso, head, arms, rifle).
 */
function buildGunman() {
  const g = new THREE.Group();
  g.name = 'gunman';
  const suit = new THREE.MeshStandardMaterial({color: 0x2e3238, roughness: 0.6, metalness: 0.2});
  const plate = new THREE.MeshStandardMaterial({color: 0x7a2622, roughness: 0.45, metalness: 0.25});
  const dark = new THREE.MeshStandardMaterial({color: 0x1b1e22, roughness: 0.45, metalness: 0.4});
  const visorMat = new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.2, 0.12).multiplyScalar(2.2), toneMapped: false});
  const flashMat = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false});
  const box = (parent, w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.12, 0.92, 0); g.add(hip);
    box(hip, 0.15, 0.46, 0.17, suit, 0, -0.23, 0);
    box(hip, 0.16, 0.2, 0.05, plate, 0, -0.2, -0.1);
    const knee = new THREE.Group(); knee.position.set(0, -0.46, 0); hip.add(knee);
    box(knee, 0.13, 0.44, 0.15, suit, 0, -0.22, 0);
    box(knee, 0.14, 0.12, 0.24, dark, 0, -0.42, -0.04);
    legs.push({hip, knee});
  }
  const upper = new THREE.Group(); upper.position.set(0, 0.92, 0); g.add(upper);
  box(upper, 0.36, 0.2, 0.22, suit, 0, 0.1, 0);                 // belly
  box(upper, 0.42, 0.34, 0.26, suit, 0, 0.37, 0);               // chest
  box(upper, 0.38, 0.28, 0.06, plate, 0, 0.4, -0.15);           // chest plate
  box(upper, 0.3, 0.36, 0.16, dark, 0, 0.36, 0.2);              // pack
  for (const s of [-1, 1]) box(upper, 0.14, 0.1, 0.24, plate, s * 0.26, 0.55, 0); // shoulder pads
  const head = new THREE.Group(); head.position.set(0, 0.66, 0); upper.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), suit);
  helmet.scale.set(1, 1.08, 1.05); helmet.position.y = 0.1; head.add(helmet);
  const visor = box(head, 0.2, 0.05, 0.04, visorMat, 0, 0.11, -0.12);
  // Arms and the rifle, raised as one (pitch about the shoulders).
  const arms = new THREE.Group(); arms.position.set(0, 0.5, -0.05); upper.add(arms);
  box(arms, 0.1, 0.1, 0.34, suit, -0.2, -0.05, -0.15);
  box(arms, 0.1, 0.1, 0.34, suit, 0.18, -0.08, -0.12);
  const rifle = new THREE.Group(); rifle.position.set(0.04, -0.04, -0.32); arms.add(rifle);
  box(rifle, 0.07, 0.1, 0.62, dark, 0, 0, -0.08);
  box(rifle, 0.05, 0.04, 0.3, plate, 0, 0.05, -0.2);
  const emitMat = new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.25, 0.1).multiplyScalar(1.5), toneMapped: false});
  box(rifle, 0.04, 0.04, 0.04, emitMat, 0, 0, -0.41);
  const glow = glowSprite(new THREE.Color(1, 0.3, 0.12), 0.5, 0);
  glow.position.set(0, 0, -0.44); rifle.add(glow);
  // A white flash shell when hit: the same boxes, drawn over.
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.85, 0.4), flashMat);
  shell.position.y = 0.92; g.add(shell);
  return {group: g, legs, upper, head, arms, rifle, visorMat, emitMat, glow, flashMat};
}

// ---------------------------------------------------------------- the module

export function createFight(W) {
  const {core, game, view, devices} = W;
  const g = game.g;
  const F = {
    data: null, carbine: false, draw: 0, aim: 0, recoil: 0, reloadAnim: 0, lastShotT: -1e9,
    figures: new Map(), shots: 0, refused: 0, lastHit: null, deaths: 0, hitsTaken: 0, log: [],
  };
  W.fight = F;
  const place = view.built.outpost;
  const frame = () => g.frames.outpost;

  // ---- the carbine in the camera's frame
  const cb = buildCarbine();
  cb.group.visible = false;
  view.scene.add(cb.group);

  // ---- the gunmen in the outpost's group
  const root = new THREE.Group();
  root.name = 'gunmen';
  place?.group.add(root);
  function figure(n) {
    let f = F.figures.get(n.id);
    if (!f) {
      f = buildGunman();
      f.group.rotation.order = 'YXZ';
      f.crouch = 0; f.yaw = Math.atan2(-n.face[0], -n.face[2]); f.fall = 0; f.flash = 0; f.aimK = 0; f.hitKick = 0;
      root.add(f.group);
      // The aim's telegraph: a thin red line from the muzzle to where he aims.
      const lm = new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.18, 0.12).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending});
      f.line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 5, 1, true), lm);
      f.line.visible = false;
      root.add(f.line);
      F.figures.set(n.id, f);
    }
    return f;
  }

  // ---- bolts, impacts and sparks (system frame, placed each frame)
  const fx = new THREE.Group();
  fx.name = 'fight-fx';
  view.scene.add(fx);
  const pBoltGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8);
  pBoltGeo.rotateX(Math.PI / 2);
  const pBoltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x8ff6ff).multiplyScalar(3), toneMapped: false});
  const nBoltGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8);
  nBoltGeo.rotateX(Math.PI / 2);
  const nBoltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.32, 0.12).multiplyScalar(3), toneMapped: false});
  const live = []; // {kind, from, to, t0, t1, mesh, glow, after}
  const flashes = []; // {pos, t0, life, sprite, vel}
  function addFlash(pos, color, size, life = 0.25, sparks = 0) {
    const s = glowSprite(color, size, 1);
    fx.add(s);
    flashes.push({pos: pos.slice(), t0: g.t, life, sprite: s, size, vel: null});
    for (let i = 0; i < sparks; i++) {
      const sp = glowSprite(color, size * 0.18, 1);
      fx.add(sp);
      const r = () => (Math.random() * 2 - 1);
      const up = frame() ? frame().dirToSys([0, 1, 0]) : [0, 1, 0];
      const v = add([r() * 2.4, r() * 2.4, r() * 2.4], up.map((u) => u * 1.6));
      flashes.push({pos: pos.slice(), t0: g.t, life: 0.45, sprite: sp, size: size * 0.18, vel: v, up});
    }
  }
  function addBolt(kind, from, to, t0, t1, extra = {}) {
    const mesh = new THREE.Mesh(kind === 'player' ? pBoltGeo : nBoltGeo, kind === 'player' ? pBoltMat : nBoltMat);
    const gl = glowSprite(kind === 'player' ? new THREE.Color(0x8ff6ff) : new THREE.Color(1, 0.35, 0.15), kind === 'player' ? 0.6 : 1.1, 0.9);
    fx.add(mesh, gl);
    live.push({kind, from, to, t0, t1, mesh, glow: gl, ...extra});
  }

  // ---- the visor's edge: health and armour (a small suit readout), the hit vignette
  const edge = document.createElement('div');
  Object.assign(edge.style, {position: 'fixed', left: '34px', bottom: '34px', width: '232px', pointerEvents: 'none', fontFamily: FONT, color: '#dfe8ec', fontSize: '20px', fontWeight: '600', opacity: '0', transition: 'opacity 0.4s', textShadow: '0 1px 3px rgba(0,0,0,0.9)'});
  const bar = (label, color) => {
    const row = document.createElement('div');
    Object.assign(row.style, {display: 'flex', alignItems: 'center', gap: '10px', margin: '6px 0'});
    const l = document.createElement('div'); Object.assign(l.style, {width: '30px', color: '#9fb2ba', fontSize: '20px'}); l.textContent = label;
    const track = document.createElement('div'); Object.assign(track.style, {flex: '1', height: '6px', background: 'rgba(20,30,34,0.7)', borderRadius: '3px', overflow: 'hidden'});
    const fill = document.createElement('div'); Object.assign(fill.style, {height: '100%', width: '100%', background: color, borderRadius: '3px'});
    track.append(fill);
    const v = document.createElement('div'); Object.assign(v.style, {width: '40px', textAlign: 'right'});
    row.append(l, track, v);
    edge.append(row);
    return {fill, v};
  };
  const hpBar = bar('♥', '#e9f2f4');
  const arBar = bar('◆', '#4fd6ff');
  document.body.appendChild(edge);
  const vignette = document.createElement('div');
  Object.assign(vignette.style, {position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0', background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(190,20,12,0.55) 100%)'});
  document.body.appendChild(vignette);
  let vignetteK = 0;

  // ---- input
  function toggle(v) {
    if (g.seated) return false;
    F.carbine = v ?? !F.carbine;
    if (F.carbine && W.tool === 'beam') { if (W.items.held.id) W.items.release(); }
    W.tool = F.carbine ? 'carbine' : null;
    W.toast(F.carbine ? 'Карабин в руках' : 'Карабин убран', F.carbine ? 'ЛКМ — огонь · ПКМ — прицел · R — перезарядка' : '', 2.5);
    W.sfx?.(F.carbine ? 'draw' : 'holster', {gain: 0.6});
    return true;
  }
  function press(code) {
    if (g.seated) return false;
    if (code === 'Digit2') return toggle();
    if (code === 'Digit1' && F.carbine) { F.carbine = false; return false; } // the multitool takes the hands
    if (!F.carbine) return false;
    if (code === 'Mouse0') { tryFire(); return true; }
    if (code === 'KeyR') { reload(); return true; }
    return false;
  }
  function reload() {
    const r = W.act('carbine_reload', {}, game.eyeWorld(), 0);
    if (r.ok) { F.reloadAnim = 1e-3; W.sfx?.('reload', {gain: 0.7}); }
    return r;
  }
  let dryUntil = -1e9;
  function tryFire() {
    const fi = F.data?.fighter;
    if (!fi || !F.carbine || F.draw < 0.8 || F.reloadAnim > 0) return null;
    const now = game.ship.t;
    if (now + 1e-6 < fi.next_shot) return null;
    if (fi.battery < 3) {
      if (g.t > dryUntil) { W.toast('Батарея пуста', fi.spares > 0 ? 'R — перезарядка' : 'запасных батарей нет'); W.sfx?.('dry', {gain: 0.6}); dryUntil = g.t + 0.6; }
      return null;
    }
    const cam = game.camera();
    const d3 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    const dir = [d3.x, d3.y, d3.z];
    const eye = game.eyeWorld();
    const r = W.act('carbine_fire', {dir}, eye, 40);
    if (!r.ok) { F.refused++; return r; }
    F.shots++;
    F.lastShotT = g.t;
    F.recoil = 1;
    cb.flash.visible = true;
    // The bolt leaves the drawn muzzle and flies to where the core says it hit.
    const muzzleSys = add(eye, qrotTHREE(cam.q, add(carbinePose(), cb.muzzle)));
    const to = r.to;
    const d = dist(muzzleSys, to);
    addBolt('player', muzzleSys, to, g.t, g.t + d / BOLT_VIS, {hit: r.hit, solid: r.solid});
    F.log.push({t: +g.t.toFixed(2), hit: r.hit ?? null, d: +r.distance_m.toFixed(1), battery: r.battery});
    if (F.log.length > 200) F.log.shift();
    W.sfx?.('carbine', {gain: 0.8});
    return r;
  }
  function qrotTHREE(q, v) {
    const x = new THREE.Vector3(v[0], v[1], v[2]).applyQuaternion(q);
    return [x.x, x.y, x.z];
  }
  /** The carbine's pose in the camera's frame (hip → aim → holstered). */
  function carbinePose() {
    const hip = [0.15, -0.165, -0.34], ads = [0, -0.118, -0.27], down = [0.22, -0.62, -0.2];
    const a = F.aim, k = F.draw;
    const p = hip.map((v, i) => v + (ads[i] - v) * a);
    return p.map((v, i) => down[i] + (v - down[i]) * k);
  }

  // ---- the frame
  let lastFighter = null;
  function step(dt) {
    // The body's eyes for the gunmen (none in the seat or a transition).
    if (!g.seated && !g.anim) core.set_body(new Float64Array(game.eyeWorld()));
    else core.set_body(new Float64Array(0));
    try { F.data = JSON.parse(core.fight()); } catch { F.data = null; }
    if (g.seated && F.carbine) { F.carbine = false; if (W.tool === 'carbine') W.tool = null; }
    if (W.tool !== 'carbine' && F.carbine) F.carbine = false;
    const fi = F.data?.fighter;
    // Hold the left button: fire at the carbine's rate.
    if (F.carbine && g.keys.has('Mouse0') && !g.seated) tryFire();
    // Facts: hits on the gunmen and on the player, the alarm, clearing, pay, death.
    for (const f of W.newFacts) {
      const d = f.data ?? {};
      if (f.kind === 'npc_hit') {
        const fig = F.figures.get(d.npc);
        if (fig) { fig.flash = 1; fig.hitKick = 1; }
        addFlash(d.at, new THREE.Color(1, 0.85, 0.6), 0.9, 0.2, 6);
      }
      if (f.kind === 'npc_down') W.toast('Противник нейтрализован', `осталось: ${Math.max(0, (F.data?.outposts?.[0]?.left ?? 1))}`, 2.5);
      if (f.kind === 'player_hit') {
        vignetteK = 1;
        F.hitsTaken++;
        F.lastHit = {t: g.t, damage: d.damage, armour: d.armour, health: d.health};
      }
      if (f.kind === 'outpost_cleared') W.toast('Аванпост «Рудный-7» свободен', 'связь восстановлена · мачта зелёная', 6);
      if (f.kind === 'mission' && d.status === 'done') W.toast(`Контракт выполнен: +${d.paid} кр`, 'Tab — Счёт', 6);
      if (f.kind === 'mission' && d.status === 'accepted') W.toast('Контракт взят: освободить «Рудный-7»', 'квант: «Аванпост «Рудный-7»» · 2 — карабин', 6);
      if (f.kind === 'death') onDeath(d);
    }
    // Reload: the battery comes back after the core's 1.6 s.
    if (F.reloadAnim > 0) { F.reloadAnim += dt; if (!fi?.reload_until && F.reloadAnim > 0.3) F.reloadAnim = 0; }
    if (lastFighter && fi && fi.battery > lastFighter.battery && lastFighter.reload_until) W.sfx?.('reloadDone', {gain: 0.6});
    lastFighter = fi;
    // The outpost's lights.
    const o = F.data?.outposts?.[0];
    place?.anchors?.outpost?.set({alarm: !!o?.alarm, cleared: !!o?.cleared});
    // Draw / aim / recoil.
    const want = F.carbine ? 1 : 0;
    F.draw += Math.max(-dt * 3.5, Math.min(dt * 3.5, want - F.draw));
    const aimWant = F.carbine && g.keys.has('Mouse2') && F.reloadAnim === 0 ? 1 : 0;
    F.aim += Math.max(-dt * 6, Math.min(dt * 6, aimWant - F.aim));
    F.recoil = Math.max(0, F.recoil - dt * 9);
    if (g.t - F.lastShotT > 0.05) cb.flash.visible = false;
    vignetteK = Math.max(0, vignetteK - dt * 2.2);
    animate(dt);
  }

  /** Death: the body wakes in the settlement (counted, like SC's respawn). */
  function onDeath(d) {
    F.deaths++;
    F.carbine = false;
    if (W.tool === 'carbine') W.tool = null;
    const f = g.frames.settlement;
    if (f) {
      g.seated = false; g.anim = null;
      g.frame = f;
      const sp = f.data.spawn;
      g.body.pos = [sp[0], sp[1] - 1.8, sp[2]];
      g.body.vel = [0, 0, 0];
      g.body.yaw = 0; g.body.pitch = -0.05;
      g.stairTarget = 1;
    }
    g.lastEye = null;
    g.checks.deaths = (g.checks.deaths ?? 0) + 1;
    g.checks.log.push({t: +g.t.toFixed(2), ev: 'respawn', deaths: d.deaths, ship_claimed: d.ship_claimed});
    W.toast('Вы очнулись в «Куполе»', d.ship_claimed ? 'судно возвращено страховкой на Площадку 1' : 'костюм восстановлен', 7);
  }

  // ---- drawing (and the animation that runs drawn or not)
  function animate(dt) {
    const o = F.data?.outposts?.[0];
    if (!o) return;
    for (const n of o.npcs) {
      const f = figure(n);
      const down = n.state === 'down';
      const crouch = n.standing ? 0 : 1;
      f.crouch += Math.max(-dt * 4, Math.min(dt * 4, crouch - f.crouch));
      const yaw = Math.atan2(-n.face[0], -n.face[2]);
      let dy = yaw - f.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      f.yaw += dy * Math.min(1, dt * 6);
      f.fall += Math.max(-dt * 2, Math.min(dt * 1.6, (down ? 1 : 0) - f.fall));
      f.flash = Math.max(0, f.flash - dt * 7);
      f.hitKick = Math.max(0, f.hitKick - dt * 5);
      const aiming = n.state === 'alert' && n.phase === 'aim';
      const raised = n.state === 'idle' ? 0.25 : n.standing ? 1 : 0.35;
      f.aimK += (raised - f.aimK) * Math.min(1, dt * 8);
      // Pose.
      const c = f.crouch;
      f.group.position.set(n.post[0], n.post[1], n.post[2]);
      f.group.rotation.set(0, f.yaw, 0);
      const fallK = f.fall * f.fall * (3 - 2 * f.fall);
      f.group.rotation.x = fallK * (Math.PI / 2 - 0.05) - f.hitKick * 0.25 * (1 - fallK);
      f.group.position.y = n.post[1] + fallK * 0.18;
      for (const L of f.legs) { L.hip.rotation.x = -c * 1.3; L.knee.rotation.x = c * 2.1; L.hip.position.y = 0.92 - c * 0.38; }
      f.upper.position.y = 0.92 - c * 0.42;
      f.upper.rotation.x = c * 0.25;
      // The rifle: down at rest, up at the shoulder when standing in a fight; aimed at the target.
      let pitch = 0;
      if (aiming && n.aim) {
        const m = n.muzzle;
        const dx = n.aim[0] - m[0], dz = n.aim[2] - m[2];
        pitch = Math.atan2(n.aim[1] - m[1], Math.hypot(dx, dz));
      }
      f.arms.rotation.x = -0.9 * (1 - f.aimK) + pitch * f.aimK - f.upper.rotation.x;
      // The telegraph: the emitter and its glow, the visor and the line.
      const k = aiming ? n.phase_k : 0;
      f.glow.material.opacity = down ? 0 : aiming ? 0.25 + 0.75 * k : 0.08;
      f.glow.scale.setScalar(0.4 + 1.2 * k);
      f.visorMat.color.setRGB(1, 0.2, 0.12).multiplyScalar(down ? 0.15 : 2.2 + 2.5 * k);
      f.flashMat.opacity = f.flash * 0.75;
      if (aiming && n.aim && !down) {
        const m = n.muzzle;
        const v = sub(n.aim, m);
        const L = len(v);
        f.line.visible = true;
        f.line.position.set(m[0] + v[0] / 2, m[1] + v[1] / 2, m[2] + v[2] / 2);
        f.line.scale.set(1, L, 1);
        f.line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(v[0] / L, v[1] / L, v[2] / L));
        f.line.material.opacity = 0.15 + 0.6 * k;
      } else f.line.visible = false;
    }
    // New bolts of the gunmen.
    for (const b of o.bolts ?? []) {
      const id = `n${b.npc}:${b.id}`;
      if (seenBolts.has(id)) continue;
      seenBolts.add(id);
      if (seenBolts.size > 300) seenBolts.delete(seenBolts.values().next().value);
      const coreT = game.ship.t;
      // Core time → page time: the bolt left (coreT − t0) ago.
      const t0 = g.t - (coreT - b.t0), t1 = g.t + (b.t1 - coreT);
      addBolt('npc', b.from, b.to, t0, t1, {blocked: b.blocked});
      W.sfx?.('npcShot', {gain: 0.7, at: b.from});
    }
  }
  const seenBolts = new Set();

  function draw(camEye, camQ) {
    // The carbine.
    const show = F.draw > 0.01 && !g.seated;
    cb.group.visible = show;
    if (show) {
      const p = carbinePose();
      const kick = F.recoil * F.recoil;
      const rl = F.reloadAnim > 0 ? Math.sin(Math.min(1, F.reloadAnim / 1.6) * Math.PI) : 0;
      const local = new THREE.Vector3(p[0], p[1] - rl * 0.05, p[2] + kick * 0.035);
      cb.group.position.copy(local.applyQuaternion(camQ));
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(kick * 0.08 - rl * 0.35, F.aim > 0.5 ? 0 : 0.05 * (1 - F.aim), rl * 0.4));
      cb.group.quaternion.copy(camQ).multiply(tilt);
      cb.battery.position.y = -0.05 - rl * 0.16;
      const fi = F.data?.fighter;
      if (fi) cb.counter(fi.battery, fi.spares, !!fi.reload_until);
      cb.ringMat.color.setRGB(0.44, 0.9, 1).multiplyScalar(fi && fi.battery >= 3 ? 2 : 0.3);
    }
    // Bolts.
    const now = g.t;
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      const span = Math.max(1e-3, b.t1 - b.t0);
      let k = (now - b.t0) / span;
      const dir = norm(sub(b.to, b.from));
      // An unblocked gunman's bolt flies on past its aim for a while.
      const over = b.kind === 'npc' && !b.blocked ? 1.6 : 1;
      if (k >= over || k < -0.5) {
        if (b.kind === 'player' || b.blocked) {
          const c = b.kind === 'player' ? new THREE.Color(0x9ff4ff) : new THREE.Color(1, 0.45, 0.2);
          if (!(b.kind === 'player' && b.hit)) addFlash(b.to, c, b.kind === 'player' ? 0.7 : 1.0, 0.22, 5);
          if (b.kind === 'player' && !b.hit) W.sfx?.('impact', {gain: 0.4, at: b.to});
          if (b.kind === 'npc') W.sfx?.('impact', {gain: 0.55, at: b.to});
        }
        fx.remove(b.mesh, b.glow);
        live.splice(i, 1);
        continue;
      }
      k = Math.max(0, k);
      const L = dist(b.from, b.to);
      const p = mad(b.from, dir, L * k);
      b.mesh.position.set(p[0] - camEye[0], p[1] - camEye[1], p[2] - camEye[2]);
      b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dir[0], dir[1], dir[2]));
      b.glow.position.copy(b.mesh.position);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      const a = (now - f.t0) / f.life;
      if (a >= 1) { fx.remove(f.sprite); flashes.splice(i, 1); continue; }
      if (f.vel) {
        const dt = now - f.t0;
        const p = add(f.pos, f.vel.map((v, j) => v * dt - f.up[j] * 0.81 * dt * dt));
        f.sprite.position.set(p[0] - camEye[0], p[1] - camEye[1], p[2] - camEye[2]);
      } else f.sprite.position.set(f.pos[0] - camEye[0], f.pos[1] - camEye[1], f.pos[2] - camEye[2]);
      f.sprite.material.opacity = 1 - a;
      f.sprite.scale.setScalar(f.size * (f.vel ? 1 : 0.6 + 0.8 * a));
    }
    // The visor's edge.
    const fi = F.data?.fighter;
    const inFight = F.carbine || (fi && (fi.health < 100 || fi.armour < 20)) || (F.lastHit && g.t - F.lastHit.t < 8);
    edge.style.opacity = !g.seated && fi && inFight ? '1' : '0';
    if (fi) {
      hpBar.fill.style.width = `${fi.health}%`;
      hpBar.fill.style.background = fi.health < 35 ? '#ff6a5e' : '#e9f2f4';
      hpBar.v.textContent = String(fi.health);
      arBar.fill.style.width = `${fi.armour / 20 * 100}%`;
      arBar.v.textContent = String(fi.armour);
    }
    const low = fi && !g.seated && fi.health < 35 ? 0.35 + 0.15 * Math.sin(g.t * 4) : 0;
    vignette.style.opacity = String(Math.min(1, Math.max(vignetteK, low)));
  }

  /** The wristband's suit data (page 1 during the contract). */
  function vitals() {
    const fi = F.data?.fighter;
    if (!fi) return null;
    return {health: fi.health, armour: fi.armour, battery: fi.battery, spares: fi.spares};
  }
  /** The contract's task for the wristband, or null. */
  function task() {
    const m = F.data?.missions?.find((x) => x.status === 'accepted');
    if (!m) return null;
    const o = F.data.outposts.find((x) => x.place === m.target);
    const total = o?.npcs.length ?? 4, left = o?.left ?? total;
    const S = game.ship;
    const there = g.frame.id === 'outpost' || (S.mode === MODE.landed && S.landedPlace >= 0 && g.order[S.landedPlace] === 'outpost');
    return {title: 'Освободить «Рудный-7» · 180 кр', vitals: vitals(), steps: [
      {text: 'Контракт взят на доске «Купола»', done: true},
      {text: 'Квант или полёт: аванпост, 6,5 км', done: there},
      {text: '2 — карабин · ЛКМ — огонь · R — заряд', done: F.carbine || total - left > 0, now: there && !F.carbine},
      {text: `Противники: ${total - left} из ${total}`, done: left === 0, now: there && F.carbine},
      {text: 'Оплата на браслет', done: m.status === 'done'},
    ], hint: 'Укрытия: ящики 1,25 м и бетонные экраны'};
  }
  /** The visor's line for the carbine, or null. */
  function prompt() {
    if (!F.carbine || g.seated) return null;
    const fi = F.data?.fighter;
    if (!fi) return null;
    if (fi.reload_until) return ['Перезарядка…', ''];
    if (fi.battery < 3) return ['Батарея пуста', fi.spares > 0 ? 'R — перезарядка' : 'запасных батарей нет'];
    return null;
  }
  /** Distances of the gunmen still up from the eyes (for the bot and checks). */
  function targets() {
    const o = F.data?.outposts?.[0];
    const f = frame();
    if (!o || !f) return [];
    return o.npcs.filter((n) => n.state !== 'down').map((n) => {
      const h = n.standing ? 1.3 : 0.75;
      const chest = f.toSys([n.post[0], n.post[1] + h, n.post[2]]);
      return {id: n.id, state: n.state, phase: n.phase, standing: n.standing, chest, d: dist(chest, game.eyeWorld())};
    });
  }

  return {F, step, draw, animate, press, toggle, tryFire, reload, vitals, task, prompt, targets, carbinePose, get carbineOn() { return F.carbine; }};
}

export {qrot};
