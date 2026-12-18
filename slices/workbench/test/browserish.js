// Runs the page's browser path with stubbed DOM, WebGL and audio, to catch errors in drawing, PiP, panels and input code.
const fs = require('fs'), vm = require('vm'), path = require('path');
const page = path.join(__dirname, '..', 'page');
global.window = global; global.self = global;
const U = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : U, apply: () => U, construct: () => U, set: () => true });
const calls = {};
const ctx2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : (calls[k] = (calls[k] || 0) + 1, () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const handlers = {};
const rect = { left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 };
function el(id) { const e = { id, textContent: '', innerHTML: '', className: '', style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener(t, f) { (handlers[id + ':' + t] = handlers[id + ':' + t] || []).push(f); }, remove() {}, prepend() {}, clientWidth: 1280, clientHeight: 720,
  getBoundingClientRect: () => id.startsWith('pip') ? { left: 900, top: 20, right: 1260, bottom: 290, width: 360, height: 270 } : rect, requestPointerLock() { throw new Error('no lock'); }, getContext: () => ctx2d, width: 300, height: 200, checked: false,
  querySelector: () => el(id + '-q') }; return e; }
const els = {};
global.document = { getElementById: id => els[id] || (els[id] = el(id)), createElement: t => el('new-' + t), addEventListener(t, f) { (handlers['doc:' + t] = handlers['doc:' + t] || []).push(f); }, pointerLockElement: null, exitPointerLock() {} };
global.addEventListener = (t, f) => { (handlers['win:' + t] = handlers['win:' + t] || []).push(f); };
global.devicePixelRatio = 2; global.AudioContext = function () { return U; };
let raf = []; global.requestAnimationFrame = f => raf.push(f);
global.setTimeout = (f) => f();
vm.runInThisContext(fs.readFileSync(path.join(page, 'three.min.js'), 'utf8'));
let renders = 0, pipRenders = 0, scissor = false;
THREE.WebGLRenderer = class { constructor() { this.shadowMap = {}; } setPixelRatio() {} setSize() {} render(sc) { if (sc) sc.updateMatrixWorld(); renders++; if (scissor) pipRenders++; } setScissorTest(v) { scissor = v; } setViewport() {} setScissor() {} };
THREE.PMREMGenerator = class { fromScene() { return { texture: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(page, 'weapons.js'), 'utf8'), { filename: 'weapons.js' });
const G = window.__SLICE, S = G.S;
let now = 0; const frames = n => { for (let i = 0; i < n; i++) { now += 16.7; const q = raf; raf = []; q.forEach(f => f(now)); } };
const btn = ds => ({ closest: () => ({ dataset: ds }), dataset: ds });
const fire = (k, e) => (handlers[k] || []).forEach(f => f(Object.assign({ preventDefault() {}, stopPropagation() {}, button: 0, clientX: 640, clientY: 360, movementX: 0, movementY: 0, code: '', repeat: false, shiftKey: false, target: { checked: true, closest: () => null, dataset: {} } }, e)));
// a machine run is a wait: 30 real frames keep the browser path (render, PiP, panels) under test, the rest of the wait
// goes through the game's own update without drawing; the same logic, without repeating the same frame thousands of times
const machineWait = sec => { frames(30); G.tick(Math.max(0, sec - .5)); frames(5); };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m, S.log.slice(-2)); } else console.log('ok  ', m); };
// the stage's own mode classes must not collide with a panel's class: '.bench{display:none}' once hid the whole game at the bench
{ const html = fs.readFileSync(path.join(page, 'index.html'), 'utf8'), css = html.slice(html.indexOf('<style>'), html.indexOf('</style>')), js = fs.readFileSync(path.join(page, 'weapons.js'), 'utf8');
  const cls = [...js.matchAll(/(?:\$\('stage'\)|stage)\.classList\.(?:add|toggle|remove)\('([\w-]+)'/g)].map(m => m[1]);
  const clash = cls.filter(c => new RegExp('(^|[\\s,}>])\\.' + c + '(?![\\w-])').test(css.replace(/\.stage\.[\w-]+/g, '')));
  ok(cls.length >= 3 && !clash.length, 'stage mode classes have no standalone CSS rule: ' + cls.join(',') + (clash.length ? ' CLASH ' + clash : '')); }
// the bench card once carried the mode as a bare class ('bench show hand') and so picked up every '.hand' rule of the
// «В руках» card: in v3 '.stage.atbench .hand{display:none}' hid the whole bench card. Mode classes now carry a prefix.
{ const js0 = fs.readFileSync(path.join(page, 'weapons.js'), 'utf8'); ok(js0.includes("'bench show m-' + S.mode"), 'bench card mode class is prefixed'); }
frames(3);
fire('go:click'); frames(5);
fire('view:mousedown', {}); fire('doc:pointerlockerror'); frames(2);
fire('win:keydown', { code: 'KeyW' }); frames(30); fire('win:keyup', { code: 'KeyW' });
fire('win:mousemove', { clientX: 700, clientY: 300 }); fire('view:mousedown', { button: 2 }); fire('win:mousemove', { clientX: 760, clientY: 320 }); fire('win:mouseup', { button: 2 });
fire('all:change'); frames(2);
// the wheel must never scroll the page during play: over the shop, the bench panel or a panel at its end
{ let pd = 0; const pdf = () => pd++;
  fire('stage:wheel', { deltaY: 120, preventDefault: pdf });
  fire('stage:wheel', { deltaY: 120, preventDefault: pdf, target: { closest: () => ({ scrollHeight: 900, clientHeight: 400, scrollTop: 500 }) } });
  let pd2 = 0; fire('stage:wheel', { deltaY: 120, preventDefault: () => pd2++, target: { closest: () => ({ scrollHeight: 900, clientHeight: 400, scrollTop: 100 }) } });
  ok(pd === 2 && pd2 === 0, 'wheel stays in the game (panel scrolls itself until its end)');
  fire('win:keydown', { code: 'KeyJ' }); ok(G.ledgerOpen && G.ledgerOpen(), 'J opens passports and journal'); fire('win:keydown', { code: 'Escape' }); ok(!G.ledgerOpen(), 'Esc closes them');
  fire('ledgerBtn:click'); ok(G.ledgerOpen(), 'button opens them'); fire('ledgerX:click'); ok(!G.ledgerOpen(), 'close button');
  let kd = 0; fire('win:keydown', { code: 'PageDown', preventDefault: () => kd++ }); fire('win:keydown', { code: 'End', preventDefault: () => kd++ }); ok(kd === 2, 'page keys do not scroll the page'); }
// machine panel through its buttons
G.takeBin('steel', 1); G.openMachine('mill_s'); frames(2); ok(S.panel && S.panel.mid === 'mill_s', 'machine panel open');
fire('mpanel:click', { target: btn({ o: 'size:1' }) }); fire('mpanel:input', { target: { dataset: { r: 'x' }, value: 1, max: 2 } }); fire('mpanel:click', { target: btn({ go: '1' }) });
ok(G.machines.mill_s.job, 'machine started from panel'); machineWait(14);
G.takeMachinePart(G.machines.mill_s.out[0].uid); frames(3);
// lathe barrel via a range slider
G.takeBin('steel', 1); G.openMachine('lathe_s'); fire('mpanel:click', { target: btn({ t: 'barrel' }) }); frames(1);
fire('mpanel:input', { target: { dataset: { r: 'len' }, value: .14, max: .26 } }); fire('mpanel:click', { target: btn({ go: '1' }) }); machineWait(12);
ok(G.machines.lathe_s.out.length, 'barrel made'); G.takeMachinePart(G.machines.lathe_s.out[0].uid); G.takeShelf('mag9');
G.takeBin('steel', 1); G.openMachine('mill_s'); fire('mpanel:click', { target: btn({ t: 'action' }) }); fire('mpanel:click', { target: btn({ go: '1' }) }); machineWait(12); G.takeMachinePart(G.machines.mill_s.out[0].uid);
// bench: click through the real raycaster
G.benchAct('hand'); frames(30); ok(S.mode === 'hand', 'bench mode');
const W = S.wpn.hand, tray = S.tray.hand;
G.benchClickTray(tray.find(p => p.type === 'housing').uid); frames(20);
for (const ty of ['barrel', 'action', null]) { const pt = tray.find(p => ty ? p.type === ty : p.std); G.benchClickTray(pt.uid); frames(3); const sock = Object.keys(W.rings)[0]; G.installTo(sock); frames(30); }
ok(Object.keys(W.parts).length === 3, 'three parts in');
frames(60);   // the camera turns to a three-quarter view after parts change (critique §4.2); let it settle before aiming
// hold the mouse on a screw: aim the cursor at it by projecting its world position
function clickAt(obj, button = 0, hold = 0) { const v = obj.getWorldPosition(new THREE.Vector3()).project(G.camera); fire('win:mousemove', { clientX: (v.x + 1) / 2 * 1280, clientY: (1 - v.y) / 2 * 720 }); frames(4); console.log('   pick at screw:', G.pick(), 'mouse', G.mouse.x.toFixed(2), G.mouse.y.toFixed(2)); fire('view:mousedown', { button, clientX: (v.x + 1) / 2 * 1280, clientY: (1 - v.y) / 2 * 720 }); frames(hold); fire('win:mouseup', { button }); frames(2); }

const bar = W.parts.barrel; clickAt(bar.screws[0].mesh, 0, 58); console.log('   screw after hold', bar.screws[0].state, bar.screws[0].t.toFixed(2));
ok(bar.screws[0].state !== 'out', 'mouse hold turned the screw');
ok(pipRenders > 0, 'lens PiP rendered ' + pipRenders);
for (const k in W.parts) W.parts[k].screws.forEach((s, i) => { if (s.state !== 'ok') G.torque(W.parts[k].uid, i, G.holdFor('hand', .87)); });
fire('win:keydown', { code: 'KeyH' }); frames(5); fire('win:keydown', { code: 'KeyH' }); fire('win:keydown', { code: 'KeyA' }); frames(10);
fire('bench:click', { target: btn({ b: 'off' }) }); frames(5); ok(S.hand.length && S.hand[S.hand.length - 1].kind === 'weapon', 'took off by panel button');
G.go(-13.3, 3); G.aim(-38.6, 1.4, 3);
for (let i = 0; i < 6; i++) { fire('view:mousedown', { clientX: 640, clientY: 360 }); frames(3); fire('win:mouseup'); frames(20); }
const it = S.hand[S.hand.length - 1].item; ok(it.measured, 'pistol measured via mouse');
const p0 = pipRenders; frames(5); ok(pipRenders > p0, 'range PiP renders');
G.go(-10.4, 5.8); G.proofAct(); G.proofFire(); frames(160); G.proofAct(); G.stampAct(); ok(it.stamp, 'stamped');
fire('all:change'); frames(3);
// laser with cables via the port clicks, logic select, beam
G.returnHand();
const mk = (mid, ty, p, mat) => { G.takeBin(mat, 1); G.openMachine(mid); G.runMachine(mid, ty, p); machineWait(30); return G.machines[mid].out[0] && (G.takeMachinePart(G.machines[mid].out[0].uid), S.hand[S.hand.length - 1].part); };
const h2 = mk('mill_s', 'housing', { size: 2 }, 'steel'), em = mk('wind_s', 'emitter', { turns: 6 }, 'copper'), co = mk('mill_s', 'cooler', { fins: 8 }, 'copper'), lg = mk('wind_s', 'logic', {}, 'copper'); G.takeShelf('cell');
G.benchAct('hand'); frames(5); const W2 = S.wpn.hand; G.benchClickTray(h2.uid); frames(20);
for (const [pt, sock] of [[em, 'barrel'], [co, 'cool'], [lg, 'logic'], [S.tray.hand.find(p => p.std === 'cell'), 'power']]) { G.benchClickTray(pt.uid); frames(2); G.installTo(sock); frames(30); }
for (const k in W2.parts) W2.parts[k].screws.forEach((s, i) => { if (s.state !== 'ok') G.torque(W2.parts[k].uid, i, G.holdFor('hand', .87)); }); frames(30);
const cell = W2.parts.power;
G.portClick(cell.uid, 'pout'); frames(5); G.portClick(em.uid, 'pin'); G.portClick(W2.housing.uid, 'trig'); G.portClick(lg.uid, 'sin'); G.portClick(lg.uid, 'sout'); G.portClick(em.uid, 'sig'); G.portClick(em.uid, 'hout'); G.portClick(co.uid, 'hin'); frames(5);
fire('bench:change', { target: { dataset: { l: 'cut' }, value: 80 } }); frames(3);
ok(W2.cables.length === 4 && W2.logic.cut === 80, 'cables and logic set');
fire('win:keydown', { code: 'KeyE' }); frames(5); G.go(-13.3, 3); G.aim(-38.6, 1.4, 3);
fire('view:mousedown'); frames(400); fire('win:mouseup'); frames(60); fire('view:mousedown'); frames(200); fire('win:mouseup'); frames(30);
ok(S.hand[S.hand.length - 1].item.measured, 'laser measured; cutoff ' + !!S.flags.cutoff_fired);
fire('nopip:change', { target: { checked: true } }); frames(3); fire('course:click', { target: btn({ c: 'min' }) }); fire('course:click', { target: btn({ c: 'skip' }) }); frames(3);
// ship: everything open
G.returnHand(); frames(2);
const sh = (mid, ty, p) => { G.takeBin('steel', 1); G.openMachine(mid); G.runMachine(mid, ty, p); machineWait(60); G.takeMachinePart(G.machines[mid].out[0].uid); frames(60 * 25); };
sh('lathe_b', 'housing', { size: 1 }); sh('lathe_b', 'barrel', { cal: 1, len: 2.6 }); sh('lathe_b', 'action', { kind: 1 }); G.takeHeavyStd('belt'); frames(60 * 25);
G.benchAct('ship'); frames(10); const WS = S.wpn.ship;
G.benchClickTray(S.tray.ship.find(p => p.type === 'housing').uid); frames(60);
for (const sel of [p => p.type === 'barrel', p => p.type === 'action', p => p.std]) { const pt = S.tray.ship.find(sel); G.benchClickTray(pt.uid); frames(2); G.installTo(Object.keys(WS.rings)[0]); frames(60 * 12); }
ok(Object.keys(WS.parts).length === 3, 'ship parts in: ' + Object.keys(WS.parts));
for (const k in WS.parts) WS.parts[k].screws.forEach((s, i) => G.torque(WS.parts[k].uid, i, G.holdFor('ship', .87))); frames(60);
fire('win:keydown', { code: 'KeyE' }); frames(5); fire('win:keydown', { code: 'Escape' }); frames(5);
// v4.3: test and proof run in the test bay: the hoist and the cart take the gun there first
const bayWait = () => { let k = 0; while ((G.S.bayBusy || (G.S.ship && G.S.ship.busy) || G.crane.load || (G.crane.anim && G.crane.anim.length) || G.BAY.go || G.S.doorT !== G.S.door || G.S.shutterT !== G.S.shutter) && k++ < 60 * 90) frames(1); frames(30); };
G.pultAct('pult_test'); bayWait(); G.pultAct('pult_proof'); bayWait(); G.pultAct('pult_stamp'); frames(30);
ok(WS.item && WS.item.stamp, 'ship stamped');
console.log('renders', renders, 'pip', pipRenders, 'canvas calls', Object.keys(calls).length);
console.log(fails ? `\n${fails} FAILED` : '\nBROWSER PATH OK'); process.exit(fails ? 1 : 0);
