// ================= the hand tractor beam: the second way to move a platform, next to the dock arm and the cart =================
// G puts the emitter in the right hand. Aim at a platform, click: it lifts and floats where you look, heavier ones lag.
// The wheel pulls it in or pushes it out. While it hangs in the beam it turns see-through, so it never hides the view.
// A green outline shows where it will land: a hold row, the port lift, the hub rack; in the Ковш hangar also bare floor.
const TB = { on: false, load: null, from: null, d: 4.5, pos: V(), vel: V(), aim: null, spot: null, focus: null, used: { hub: false, port: false }, saved: [] };
const TBG = {};
{
  // the emitter in the right hand
  const g = new T.Group(); g.position.set(.25, -.24, -.48); g.visible = false; camera.add(g); TBG.hand = g;
  // the emitter and the glove holding it: capsules and tori only, no boxes this close to the eye
  const cap = (r, l, m, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const o = new T.Mesh(new T.CapsuleGeometry(r, l, 4, 10), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); par.add(o); return o; };
  const glove = new T.MeshStandardMaterial({ color: 0x2a2f35, roughness: .75, metalness: .05 });
  const knuck = new T.MeshStandardMaterial({ color: 0x3b4148, roughness: .5, metalness: .3 });
  const kick = new T.Group(); g.add(kick); TBG.kick = kick;   // everything that recoils
  cap(.034, .13, M.dark, 0, 0, -.01, Math.PI / 2, 0, 0, kick);                    // barrel
  cap(.026, .05, M.steel, 0, .028, .06, Math.PI / 2, 0, 0, kick);                 // rear cap
  const grip = cap(.022, .07, new T.MeshStandardMaterial({ color: 0x15191d, roughness: .8 }), 0, -.075, .05, -.25, 0, 0, kick);
  // the coil: three windings that warm up while the beam holds a load
  TBG.coilM = new T.MeshBasicMaterial({ color: 0xf0b22e });
  for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.TorusGeometry(.037, .006, 6, 18), TBG.coilM); c.position.z = -.035 - i * .022; kick.add(c); }
  const ring = new T.Mesh(new T.TorusGeometry(.04, .008, 8, 20), glow(0xf0b22e, 2.4)); ring.position.z = -.1; kick.add(ring); TBG.ring = ring;
  // the glove: palm round the grip, four fingers curled under the barrel, thumb along its side
  const palm = cap(.03, .035, glove, .012, -.08, .075, -.25, 0, .2, kick);
  for (let i = 0; i < 4; i++) cap(.0105, .028, i % 2 ? glove : knuck, -.016, -.045 - i * .021, .03 - i * .004, 0, 0, Math.PI / 2 - .15, kick);
  cap(.011, .04, glove, -.03, -.005, .045, Math.PI / 2 - .3, 0, 0, kick);
  cap(.04, .07, glove, .03, -.14, .14, -.6, 0, .25, kick);   // wrist and cuff
  const tip = new T.Object3D(); tip.position.z = -.12; kick.add(tip); TBG.tip = tip;
  // the beam itself: a hot core and a soft sleeve, stretched from the tip to the load every frame
  const add = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false });
  const geo = new T.CylinderGeometry(1, 1, 1, 10, 1, true); geo.translate(0, .5, 0); geo.rotateX(Math.PI / 2);
  TBG.core = new T.Mesh(geo, add(0xffc46a, .9)); TBG.sleeve = new T.Mesh(geo, add(0xf08a4b, .22));
  for (const m of [TBG.core, TBG.sleeve]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 7; scene.add(m); }
  // where it will land
  const eg = new T.EdgesGeometry(new T.BoxGeometry(2.2, 2.3, 4.6)); eg.translate(0, 1.15, 0);
  TBG.ghost = new T.LineSegments(eg, new T.LineBasicMaterial({ color: 0x7fd8a0, transparent: true, opacity: .9, depthTest: false }));
  TBG.ghost.visible = false; TBG.ghost.renderOrder = 8; scene.add(TBG.ghost);
}
PAL.forEach((p, i) => { p.rack = i; });

function tbMass(p) { return p.back ? 5 : p.cs.length * 6.1; }
function tbStation() { return S.clamped ? S.where : null; }
// what may be lifted, and why not
function tbCanLift(p) {
  const st = tbStation();
  if (!st) return 'Луч работает в доке, когда корабль в захватах';
  if (p.where === 'cart' || p.where === 'arm') return 'Платформа уже на тележке или в манипуляторе';
  if (p.where === 'plant' || p.where === 'hub' || p.where === 'port') return null;
  if (st === 'hub') {
    if (p.back || S.trip !== 'out' || S.landed) return 'Здесь луч не нужен';
    if (S.manifest !== 2) return 'Сначала заказ и накладная на браслете';
    if (ARM.busy || (S.loading === 1 && !S.beamLoad)) return 'Манипулятор уже грузит';
    if (S.loading >= 2) return 'Груз в трюме. Подпиши приёмку, тогда ответственность на борту';
    return '';
  }
  if (p.where === 'lift' && S.lift.busy) return 'Лифт в работе';
  if (p.where === 'hold' && !p.back && S.trip !== 'out') return null;
  return '';
}
function tbSpots(p) {
  const st = tbStation(), out = [];
  if (!st) return out;
  SHIP.updateMatrixWorld();
  for (const i of [0, 1]) if (holdFree(i)) {
    const ok = st === 'hub' ? !p.back : (p.back || S.trip === 'out');
    if (ok) out.push({ k: 'hold', i, w: SHIP.localToWorld(HOLD[i].clone()) });
  }
  if (st === 'port' && !p.back && !S.lift.busy && !S.lift.load && Math.abs(S.lift.y) < .02 && CART.s >= 3) out.push({ k: 'lift', w: PORT_AT.clone().add(V(15, .65, 22)) });
  if (st === 'hub' && !p.back) for (const i of [0, 1]) if (!PAL.some(q => q !== p && q.where === 'stack' && q.rack === i)) out.push({ k: 'stack', i, w: STACK[i].clone() });
  return out;
}
function tbFloorAt(pos) {
  // bare hangar floor at the Ковш, clear of the ship and the lift shaft
  if (tbStation() !== 'port') return null;
  const l = pos.clone().sub(PORT_AT);
  if (l.x < -19 - PW || l.x > 19 + PW || l.z < PG.z0 + 3 || l.z > 27) return null;
  const s = SHIP.worldToLocal(pos.clone());
  if (V2ON ? (s.x > -24.5 && s.x < 24.5 && s.z > -51 && s.z < 43) : (s.x > -8 && s.x < 8 && s.z > -20 && s.z < 18)) return null;   // under the ship (v2: its nacelles too)
  if (l.x > 12.5 && l.x < 17.5 && l.z > 18.5 && l.z < 25.5) return null;
  return V(pos.x, PORT_AT.y, pos.z);
}
function tbMinY(pos) {
  if (S.clamped) { const s = SHIP.worldToLocal(pos.clone()); if (s.x > -3.7 && s.x < 3.7 && s.z > -2 && s.z < 12) return SHIP.position.y + 1.3; }
  const f = floorUnder(pos); return f > -1e8 ? f + .1 : P.pos.y;
}
function tbSee(p, on) {
  if (on) {
    TB.saved = [];
    p.g.traverse(o => { if (!o.isMesh) return; TB.saved.push([o, o.material]);
      const ghost = m => { const c = m.clone(); c.transparent = true; c.opacity = Math.min(c.opacity, .32); c.depthWrite = false; return c; };
      o.material = Array.isArray(o.material) ? o.material.map(ghost) : ghost(o.material); });
  } else { for (const [o, m] of TB.saved) o.material = m; TB.saved = []; }
}
function tbToggle() {
  if (P.mode !== 'walk') return;
  if (TB.load) return say('Сначала поставь платформу: клик у зелёного контура');
  TB.on = !TB.on; TBG.hand.visible = TB.on; play(TB.on ? 'mag' : 'click');
  if (TB.on) say('Тяговый луч в руке. Клик по платформе: поднять. Колесо: ближе, дальше. G: убрать');
  else { TB.aim = null; TB.focus = null; }
}
function tbOff() { if (TB.load) return false; TB.on = false; TBG.hand.visible = false; TB.aim = null; TB.focus = null; return true; }
function tbClick() {
  if (TB.load) return tbDrop();
  const p = TB.aim; if (!p) { play('deny'); return say('Наведи луч на платформу'); }
  const why = tbCanLift(p); if (why !== '') { play('deny'); return say(why || 'Эту платформу луч здесь не берёт'); }
  tbGrab(p);
}
function tbGrab(p) {
  const st = tbStation();
  TB.from = { where: p.where, slot: p.slot };
  if (p.where === 'lift') S.lift.load = null;
  if (st === 'hub' && S.loading === 0) {
    S.loading = 1; S.beamLoad = true;
    radio('dock', 'Док 2: К-12, грузишь своим лучом? Ставь платформы в ряды трюма, манипулятор не трогаю.');
  }
  const w = wpos(p.g); putAt(p, scene, w); p.where = 'beam'; p.slot = -1;
  TB.load = p; TB.pos.copy(w); TB.vel.set(0, 0, 0); TB.used[st] = true;
  TB.d = clamp(camera.position.distanceTo(w.clone().add(V(0, 1.1, 0))), 3, 8);
  tbSee(p, true); play('mag', w); TB.kick = 1; redrawAll();
}
function tbDrop() {
  const p = TB.load, s = TB.spot;
  if (!s) { play('deny'); return say(tbStation() === 'port' ? 'Ставь в ряд трюма, на лифт или на свободный пол ангара' : 'Ставь в свободный ряд трюма или обратно на стеллаж'); }
  tbSee(p, false); TB.load = null; play('clunk', wpos(p.g)); TB.kick = .7;
  if (s.k === 'hold') {
    putAt(p, SHIP, HOLD[s.i]); p.where = 'hold'; p.slot = s.i;
    if (p.back) { S.backLoaded++; say(S.backLoaded >= 2 ? 'Обе платформы в трюме. В кабину: R, выход' : 'Первая платформа в трюме. Следующая: кнопка лифта'); }
    else if (tbStation() === 'hub') {
      const n = PAL.filter(q => q.where === 'hold').length;
      if (n >= 2) { S.loading = 2; radio('dock', 'Док 2: обе платформы в трюме, замки рядов закрыты. Подпиши приёмку на пульте.'); }
      else say('Платформа в ряду, замки щёлкнули. Вторая на стеллаже');
    } else say('Платформа вернулась в ряд трюма');
  } else if (s.k === 'lift') {
    p.where = 'lift'; S.lift.load = p; putAt(p, PORT, V(15, S.lift.y + .65, 22));
    say('Платформа на лифте. Кнопка на стойке спустит её на склад');
  } else if (s.k === 'stack') {
    putAt(p, HUB, STACK[s.i]); p.where = 'stack'; p.rack = s.i; p.slot = -1;
    if (S.beamLoad && S.loading === 1 && !PAL.some(q => q.where === 'hold')) { S.loading = 0; S.beamLoad = false; }
  } else if (s.k === 'floor') {
    putAt(p, PORT, s.w.clone().sub(PORT_AT)); p.where = 'floor'; p.slot = -1;
    say('Платформа на полу ангара. Отсюда её возьмёт только луч');
  }
  redrawAll();
}
const _tbRay = new T.Raycaster();
function tbTick(dt) {
  const show = TB.on && P.mode === 'walk';
  if (TB.on && P.mode !== 'walk' && !TB.load) tbOff();
  TBG.hand.visible = show;
  TB.spot = null; TB.aim = null;
  const fwd = V(0, 0, -1).applyQuaternion(camera.quaternion);
  if (show && !TB.load) {
    _tbRay.set(camera.position, fwd); _tbRay.far = 14; _tbRay.camera = camera;
    const list = PAL.concat(BACK).filter(p => p.g.parent && shown(p.g)).map(p => p.g);
    for (const g of list) g.updateWorldMatrix(true, true);
    const h = _tbRay.intersectObjects(list, true)[0];
    if (h) { let o = h.object; while (o && !list.includes(o)) o = o.parent; TB.aim = PAL.concat(BACK).find(p => p.g === o) || null; }
    const why = TB.aim ? tbCanLift(TB.aim) : null;
    TB.focus = TB.aim ? { id: 'tb', name: why === '' ? 'Луч: поднять ' + (TB.aim.back ? 'картриджи' : 'платформу ' + (TB.aim.k + 1)) + ' · ' + tbMass(TB.aim).toFixed(1).replace('.', ',') + ' т' : (why || 'Луч: не поднять'), obj: null } : { id: 'tb', name: 'Луч: наведи на платформу', obj: null };
  }
  let tip = null;
  if (TB.load) {
    const p = TB.load, m = tbMass(p);
    // the beam holds the sled's middle on the line of sight; a heavier load lags and swings
    const want = camera.position.clone().add(fwd.clone().multiplyScalar(TB.d)).add(V(0, -1.1, 0));
    want.y = clamp(want.y, tbMinY(want), tbMinY(want) + 4.5);
    const k = 26 / (1 + m / 4), c = 2 * Math.sqrt(k) * .8;
    TB.vel.add(want.clone().sub(TB.pos).multiplyScalar(k * dt)).multiplyScalar(Math.exp(-c * dt));
    TB.pos.add(TB.vel.clone().multiplyScalar(dt));
    TB.pos.y = Math.max(TB.pos.y, tbMinY(TB.pos));
    p.g.position.copy(TB.pos).add(V(0, Math.sin(now * 2.1) * .02, 0));
    p.g.rotation.set(clamp(-TB.vel.z * .015, -.06, .06), 0, clamp(TB.vel.x * .015, -.06, .06));
    // nearest landing spot
    let best = null, bd = 1.7;
    for (const s of tbSpots(p)) { const dh = Math.hypot(s.w.x - TB.pos.x, s.w.z - TB.pos.z); if (dh < bd && Math.abs(s.w.y - TB.pos.y) < 2.6) { bd = dh; best = s; } }
    if (!best) { const f = tbFloorAt(TB.pos); if (f) best = { k: 'floor', w: f }; }
    TB.spot = best;
    TB.focus = { id: 'tb', name: best ? ({ hold: 'Клик: поставить в ряд ' + ((best.i || 0) + 1), lift: 'Клик: поставить на лифт', stack: 'Клик: вернуть на стеллаж', floor: 'Клик: поставить на пол' })[best.k] : 'Неси к зелёному контуру · колесо: ближе, дальше', obj: null };
    tip = TBG.tip.getWorldPosition(V());
    const end = TB.pos.clone().add(V(0, 1.1, 0)), len = tip.distanceTo(end);
    for (const [mesh, r] of [[TBG.core, .012], [TBG.sleeve, .06 + .02 * Math.sin(now * 9)]]) {
      mesh.visible = true; mesh.position.copy(tip); mesh.lookAt(end); mesh.scale.set(r, r, len);
    }
  }
  if (!tip) TBG.core.visible = TBG.sleeve.visible = false;
  TBG.ring.material.color.set(TB.load ? 0x7fd8a0 : 0xf0b22e).multiplyScalar(TB.load ? 3 : 2.2);
  // recoil on grab and drop (a short kick back and up), the coil glowing with the load's mass
  TB.kick = Math.max(0, (TB.kick || 0) - dt * 7);
  const kk = TB.kick * TB.kick; TBG.kick.position.set(0, .006 * kk, .035 * kk); TBG.kick.rotation.x = .16 * kk;
  TB.heat = lerp(TB.heat || 0, TB.load ? clamp(.5 + tbMass(TB.load) / 30, .5, 1) : TB.on ? .12 : 0, 1 - Math.exp(-dt * 4));
  TBG.coilM.color.set(0xff8a2a).multiplyScalar(.25 + 3.2 * TB.heat * (1 + .12 * Math.sin(now * 23)));
  if (TB.spot) { TBG.ghost.visible = true; TBG.ghost.position.copy(TB.spot.w); TBG.ghost.material.color.set(TB.spot.k === 'floor' ? 0xf0b22e : 0x7fd8a0); }
  else TBG.ghost.visible = false;
}
if (!TEST) addEventListener('wheel', e => { if (TB.load) TB.d = clamp(TB.d - Math.sign(e.deltaY) * .5, 2.5, 9); }, { passive: true });
