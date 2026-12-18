
// ---------- the test bay's moves (v4.3): the glass gate, the cart, the hoist between the cradle and the cart ----------
// «НА СТЕНД»: the gate rises, the cart rolls to the shop, the hoist lifts the accepted gun off the cradle onto the cart's
// socket ring, the cart rolls to its firing place, the gate comes down. «НА СТАПЕЛЬ» is the same way back. A test or a
// proof asked for while the gun is on the cradle runs «НА СТЕНД» first. The gun fires only with the gate down, nobody in
// the bay, and the port open; the port closes after the shot.
S.shutter = 0; S.shutterT = 0; S.shutterView = 0;
const onStand = () => { const w = S.wpn.ship; return !!(w && w.group && w.group.parent === BAY.mount); };
const inPost = () => P.x > BOOTH.x0 && P.x < BOOTH.x1 && P.z > BOOTH.z0 && P.z < BOOTH.z1;
const inBay = () => P.x > ROOM.x1 - .6 && !inPost();   // in the bay or in the gate's way
function shutterTo(open, then) {
  const t = open ? 1 : 0; if (S.shutter === t && S.shutterT === t) return then && then();
  S.shutterT = t; sfx('hiss'); const snd = loop('door'); after(2.0, () => { snd.stop(); S.shutter = t; sfx('thud'); if (then) then(); });
}
function cartTo(x, then) { BAY.go = { x, then }; if (!BAY.snd) BAY.snd = loop('hoist'); }
function bayTick(dt) {
  const c = BAY.go;
  if (c) { const d = c.x - BAY.cartX, st = dt * 1.8; if (Math.abs(d) <= st) { BAY.cartX = c.x; BAY.go = null; if (BAY.snd) { BAY.snd.stop(); BAY.snd = null; } sfx('thud'); if (c.then) c.then(); } else BAY.cartX += Math.sign(d) * st; BAY.cart.position.x = BAY.cartX; }
  for (let i = 0; i < BAY.gateRings.length; i++) { BAY.flash[i] = Math.max(0, BAY.flash[i] - dt * 2.5); BAY.gateRings[i].material.emissiveIntensity = .35 + BAY.flash[i] * 4; }
  // the gate opens for a person walking up to it, from either side, when nothing is moving or firing in the bay
  if (!S.bayBusy && !(S.ship && S.ship.busy) && !BAY.go && S.doorT === 0 && S.shutter === S.shutterT) { const near = Math.abs(P.x - 12.05) < 1.4 && P.z > -3.9 && P.z < 2.9; if (near !== (S.shutterT === 1)) shutterTo(near); }
  S.shutterView = lerp(S.shutterView, S.shutterT, Math.min(1, dt * 1.5)); bayDoor.position.y = 2.5 + S.shutterView * 4.95;
  BAY.port.position.y = 2.5 + (S.doorView || 0) * 4.3;
}
// the hoist carries the whole gun: it takes it where it stands and sets it in `parent` at local `p`, then goes back up
function hoistGun(w, parent, p, done) {
  const g = w.group; g.updateMatrixWorld(true); const src = g.getWorldPosition(new T.Vector3()), top = 4.6;
  crane.anim = [{ x: src.x, z: src.z, y: top }, { x: src.x, z: src.z, y: Math.min(top, src.y + 1.2), then: () => {
    craneLoad.attach(g); crane.load = { mesh: g, gun: true }; sfx('snap_heavy'); bayPylon();
    const off = g.getWorldPosition(new T.Vector3()).sub(craneHook.position); parent.updateMatrixWorld(true); const to = parent.localToWorld(p.clone());
    crane.anim.push({ x: src.x, z: src.z, y: top }, { x: to.x - off.x, z: to.z - off.z, y: top }, { x: to.x - off.x, z: to.z - off.z, y: to.y - off.y, then: () => {
      parent.attach(g); g.position.copy(p); g.rotation.set(0, 0, 0); g.scale.setScalar(1); crane.load = null; sfx('snap_heavy'); bayPylon();
      crane.anim.push({ x: to.x - off.x, z: to.z - off.z, y: top, then: done }); } });
  } }];
}
// the pylon reaches from the socket ring to the gun's lowest point
function bayPylon() { const on = onStand(); BAY.pylon.visible = on; if (!on) return; const g = S.wpn.ship.housing.mesh; g.updateMatrixWorld(true); const b = new T.Box3().setFromObject(g), h = Math.max(.05, b.min.y - BAY.y - .01); BAY.pylon.scale.y = h; BAY.pylon.position.y = BAY.y + h / 2; }
const gunRest = w => new T.Vector3(0, housingDef('ship', w.housing.p.size).dims[1] * 1.95, 0);
function bayMount(then) {
  const w = S.wpn.ship, it = shipGun();
  if (onStand()) return then ? then() : say('Орудие уже на стенде створа: ИСПЫТАНИЕ.');
  if (S.bayBusy || craneBusy()) return say('Створ занят: дождись конца переноса.', 'error');
  if (!w.housing) return say('На стапеле нет орудия: собери его или поставь модель со стенда.', 'error');
  if (!it) return say(w.item ? 'Сборка изменилась после приёмки: войди в стапель и нажми «Принять орудие» заново.' : 'Орудие не принято: войди в стапель и нажми «Принять орудие».', 'error');
  if (STRIP.on || REV.on) return say('Дождись конца разбора или отката.', 'error');
  if (S.mode === 'ship') exitBench();
  // the table goes home before the hoist takes the gun
  BV.swivel = 0; cradleHead.rotation.y = 0; TABLE.ship.pl = null; TABLE.ship.hist = [];
  S.bayBusy = true; S.ship = Object.assign(S.ship || {}, { item: it, busy: false, phase: 'Перенос на стенд' }); it.where = 'на тали'; mark('ship');
  say(`${it.name}: таль переносит орудие на тележку створа.`);
  shutterTo(true, () => cartTo(BAY.load, () => hoistGun(w, BAY.mount, gunRest(w), () => cartTo(BAY.park, () => shutterTo(false, () => {
    S.bayBusy = false; it.where = 'на стенде створа'; S.ship.phase = 'На стенде'; flag('ship_on_stand'); mark('ship', 'course', 'goal');
    say(`${it.name} в гнезде стенда, как на корабле. Стекло опущено. ИСПЫТАНИЕ — огонь по остову.`); if (then) then(); })))));
}
function bayBack() {
  const w = S.wpn.ship, it = w.item;
  if (!onStand()) return say('На стенде створа нет орудия.');
  if (S.bayBusy || craneBusy() || (S.ship && S.ship.busy)) return say('Створ занят: дождись конца.', 'error');
  S.bayBusy = true; if (S.ship) S.ship.phase = 'Перенос на стапель'; mark('ship'); say('Таль возвращает орудие на стапель.');
  shutterTo(true, () => cartTo(BAY.load, () => hoistGun(w, benchMed, gunRest(w), () => cartTo(BAY.park, () => shutterTo(false, () => {
    S.bayBusy = false; bayPylon(); if (it) it.where = 'на стапеле'; if (S.ship) S.ship.phase = 'На стапеле'; TABLE.ship.n = -1; flag('ship_back'); mark('ship', 'goal'); say('Орудие на стапеле.'); })))));
}
// a shot: the gate is down, nobody in the bay, the port opens; `fire` runs with the port open, the port closes after
function bayFire(fire) {
  if (inBay()) return say('Стреляют только из поста испытаний или из цеха, при опущенном стекле: зайди в пост или выйди из створа.', 'error'), false;
  shutterTo(false, () => doorTo(true, fire)); return true;
}
// the light gates light up as the shot passes them
function bayGates(vel, mz) { BAY.gates.forEach((x, i) => after(Math.max(.02, (x - mz.x) / Math.max(vel, 300)) + i * .03, () => { BAY.flash[i] = 1; })); }
