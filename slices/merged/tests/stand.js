// Shooting stand: fixed poses, 1600x738 frames of the stage, renderer numbers.
//   node tests/stand.js <slice-dir> <out-dir> <prefix> [scene,scene...]
// Needs @sparticuz/chromium and puppeteer-core (npm install in tests/, or NODE_PATH to a folder that has them).
// Software GL (SwiftShader): compare draw calls, textures, shares of the frame and brightness, never milliseconds.
const path = require('path'), fs = require('fs');
const req = (m) => { for (const base of [__dirname, process.env.STAND_MODULES || '/home/user/rend']) { try { return require(require.resolve(m, { paths: [base] })); } catch (e) {} } throw new Error('missing ' + m); };
const chromium = req('@sparticuz/chromium').default || req('@sparticuz/chromium'), pp = req('puppeteer-core');
const [dir, out, prefix, only] = process.argv.slice(2);
const want = (n) => !only || only.split(',').includes(n);
// a free camera for overview shots: the stand replaces the game camera's pose just before the frame is drawn
const FC = `(()=>{const d=__dev,R=d.renderer,C=d.camera;if(R.__fc)return;R.__fc=1;
  // a free camera for the shot; set before the frame too, so what culls by camera position sees the shot's camera
  window.__applyFc=()=>{const f=window.__fc;if(!f)return;const W=a=>f.local?d.SHIP.localToWorld(new THREE.Vector3(...a)):new THREE.Vector3(...a);C.position.copy(W(f.pos));C.up.set(0,1,0);C.lookAt(W(f.look));if(f.fov){C.fov=f.fov;C.updateProjectionMatrix();}C.updateMatrixWorld(true);};
  const o=R.render.bind(R);R.render=function(s,c){if(c===C)window.__applyFc();return o(s,c);};})()`;

// in-page measuring helpers (the camera pose is the one the last frame was drawn with)
const MH = `window.__M = (() => { const d = __dev, T = THREE, W = 1600, H = 738;
  const px = (w) => { const v = w.clone().project(d.camera); return [ (v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z ]; };
  // which stage pixels (on a grid) see one of the given objects first
  const hits = (objs, nx = 160, ny = 74) => { const rc = new T.Raycaster(), out = []; const set = new Set(); for (const o of objs) o.traverse(x => set.add(x));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = (i + .5) / nx, v = (j + .5) / ny; rc.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), d.camera);
      rc.layers.enableAll(); const h = rc.intersectObjects(d.scene.children, true).find(h => { let o = h.object; for (let p = o; p; p = p.parent) if (!p.visible) return false; const m = Array.isArray(o.material) ? o.material[0] : o.material; return (o.isMesh) && m && m.visible !== false && !(m.transparent && m.opacity < .3) && !(o.layers.mask === 2); });
      if (h && set.has(h.object)) out.push([Math.round(u * W), Math.round(v * H)]); } return out; };
  // what covers the frame: share of grid rays by first-hit material (name or colour), largest first
  const cover = (nx = 80, ny = 37) => { const rc = new T.Raycaster(), c = new Map(); let n = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { rc.setFromCamera(new T.Vector2((i + .5) / nx * 2 - 1, 1 - (j + .5) / ny * 2), d.camera); n++;
      const h = rc.intersectObjects(d.scene.children, true).find(h => { const o = h.object; for (let p = o; p; p = p.parent) if (!p.visible) return false; const m = Array.isArray(o.material) ? o.material[h.face ? h.face.materialIndex : 0] : o.material; return o.isMesh && m && m.visible !== false && !(m.transparent && m.opacity < .3); });
      if (!h) continue; const o = h.object, m = Array.isArray(o.material) ? o.material[h.face ? h.face.materialIndex : 0] : o.material; const k = m.uuid; const e = c.get(k) || { n: 0, col: m.color ? '#' + m.color.getHexString() : '', map: !!m.map, metal: m.metalness, rough: m.roughness }; e.n++; c.set(k, e); }
    return [...c.values()].map(e => Object.assign(e, { share: +(e.n / n).toFixed(3) })).sort((a, b) => b.n - a.n).slice(0, 12); };
  return { px, hits, cover }; })();`;
const SCENES = {
  seat_dock_powered_rest: { cp: 'seat', js: `d.act('power');T(30);d.act('power');T(240);d.P.look.pitch=-.18;d.P.look.yaw=0;`, post: `
    const o = {}; o.audio = await d.audioProbe(-5);
    const t = d.CK.holoTex; t.redraw(); const a = t.image.toDataURL(); t.redraw(); const b = t.image.toDataURL(); o.holoSame = a === b; o.holoBytes = a.length;
    // the hologram's status line: 46 px letters on a 1024 px plane of HOLO.W metres; x-height is about 0.52 of the size
    const S = d.SHIP, h = d.HOLO, e = S.localToWorld(new THREE.Vector3(0, 2.75, h.Z)), top = M.px(e.clone().add(new THREE.Vector3(0, .5, 0))), bot = M.px(e.clone().add(new THREE.Vector3(0, -.5, 0)));
    o.holoPxPerUnit = Math.abs(bot[1] - top[1]) / 568; o.holoXh60 = o.holoPxPerUnit * 60 * .52; o.holoXhMin = o.holoPxPerUnit * 60 * .52;
    o.mfd = d.SH.mfd.map(m => { m.updateMatrixWorld(); const g = m.geometry.parameters; const c = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]) => M.px(m.localToWorld(new THREE.Vector3(x * g.width / 2, y * g.height / 2, 0)))); return c.map(v => v.slice(0, 2).map(Math.round)); });
    return o;` },
  seat_dock_powered_lookdown: { cp: 'seat', js: `d.act('power');T(30);d.act('power');T(240);d.CK.rmb=true;d.P.look.pitch=-.5;d.P.look.yaw=0;`, post: `const o = {}; o.mfd = d.SH.mfd.map(m => { m.updateMatrixWorld(); const g = m.geometry.parameters; return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]) => M.px(m.localToWorld(new THREE.Vector3(x * g.width / 2, y * g.height / 2, 0))).slice(0, 2).map(Math.round)); });
    o.under = d.SH.mfd.map(m => { const g = m.geometry.parameters; return M.px(m.localToWorld(new THREE.Vector3(0, -g.height / 2 - .05, 0))).slice(0, 2).map(Math.round); }); return o;` },
  seat_dock_unpowered_lookdown: { cp: 'seat', js: `T(30);d.CK.rmb=true;d.P.look.pitch=-.5;d.P.look.yaw=0;`, post: `const o = {}; o.mfd = d.SH.mfd.map(m => { m.updateMatrixWorld(); const g = m.geometry.parameters; return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]) => M.px(m.localToWorld(new THREE.Vector3(x * g.width / 2, y * g.height / 2, 0))).slice(0, 2).map(Math.round)); });
    o.under = d.SH.mfd.map(m => { const g = m.geometry.parameters; return M.px(m.localToWorld(new THREE.Vector3(0, -g.height / 2 - .05, 0))).slice(0, 2).map(Math.round); }); return o;` },
  seat_dock_unpowered_default: { cp: 'seat', js: `T(30);` },
  seat_space_forward: { cp: 'corr', js: `T(300);` },
  port_dock_overview: { cp: 'unload', ticks: 300, js: `T(60);window.__fc={pos:[26,52,-13940],look:[0,42,-14000],fov:62};`, post: `
    const fl = []; d.scene.traverse(o => { if (o.isMesh && (o.material === d.MAT.floor)) fl.push(o); }); return { floorPx: M.hits(fl), floorMeshes: fl.length };` },
  port_approach: { cp: 'unload', js: `T(60);window.__fc={pos:[0,52,-13900],look:[0,49,-14000],fov:62};`, post: `
    const b = d.PORT.berthNo || null; if (!b) return { berth: null }; b.updateMatrixWorld(); const g = b.geometry.parameters;
    const t = M.px(b.localToWorld(new THREE.Vector3(0, g.height / 2, 0))), u = M.px(b.localToWorld(new THREE.Vector3(0, -g.height / 2, 0)));
    return { berthPx: Math.abs(u[1] - t[1]), berthShare: Math.abs(u[1] - t[1]) / 738 };` },
  port_sign: { cp: 'unload', js: `T(60);window.__fc={pos:[0,52,-13930],look:[0,59.5,-13967.9],fov:50};` },
  hold_interior: { cp: 'seat', js: `d.RAMP.target=0;T(200);window.__fc={local:1,pos:[0,2.9,10.6],look:[0,1.7,-3.5],fov:70};`, post: `
    const cs = []; for (const p of d.PAL) p.g.traverse(o => { if (o.isMesh && o.userData.cargoBody) cs.push(o); }); return { contPx: M.hits(cs), ramp: d.SH.ramp };` },
  interior_corridor_to_cockpit: { cp: 'load', ticks: 150, js: `T(60);window.__fc={local:1,pos:[0,2.95,-9.3],look:[0,2.6,-20],fov:75};`, post: `return { cover: M.cover() };` },
  hub_dock_overview: { cp: 'load', js: `T(60);window.__fc={pos:[-14,6,15.5],look:[4,1.5,-8],fov:70};` },
  ship_exterior_front34: { cp: 'corr', js: `T(60);const s=d.SHIP.position;window.__fc={pos:[s.x+18,s.y+7,s.z-26],look:[s.x,s.y+2,s.z-2],fov:50};`, post: `return { cover: M.cover() };` },
  interior_walk_from_seat: { cp: 'seat', js: `d.stand();T(120);d.P.yaw=Math.PI;d.P.pitch=-.1;T(2);` },
  tractor_beam_aim: { cp: 'load', js: `T(30);d.P.pos.set(7,d.P.pos.y,5);T(2);const t=d.PAL[0].g.getWorldPosition(new THREE.Vector3());const P=d.P;const e=new THREE.Vector3(P.pos.x,P.pos.y+1.68,P.pos.z);const v=t.clone().add(new THREE.Vector3(0,.5,0)).sub(e);P.yaw=Math.atan2(-v.x,-v.z);P.pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));d.tbToggle();T(90);` },
};
(async () => {
  const launch = async () => await pp.launch({ executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 900000, defaultViewport: { width: 1600, height: 900 },
    args: chromium.args.filter(a => !/disable-gpu|use-gl|use-angle|single-process|in-process-gpu/.test(a)).concat(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']) });
  // results add to the stand file already in the folder; a fresh browser per scene keeps memory flat (one software-GL
  // browser at a time: two at once ran this machine out of memory)
  const jf = path.join(out, prefix + 'stand.json'); const res = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf, 'utf8')) : {};
  for (const [name, sc] of Object.entries(SCENES)) {
    if (!want(name)) continue;
    let b = null; try {
    b = await launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(dir) + '/index.html#dev&cp=' + sc.cp, { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction('window.__dev', { timeout: 120000 }); await p.evaluate(FC);
    await p.evaluate(MH); await p.evaluate((n) => { window.__TICKS = n; }, sc.ticks || 30);
    const r = await p.evaluate(async (js) => {
      const d = window.__dev; window.__freeze = true; d.begin(); const T = (n) => { for (let i = 0; i < n; i++) d.tick(1 / 30); };
      new Function('d', 'T', js)(d, T);
      const R = d.renderer, draw = () => { if (window.__applyFc) window.__applyFc(); if (d.frameNow) d.frameNow(); else { d.perfFrame(); R.render(d.scene, d.camera); if (d.pip) d.pip(); } };
      for (let i = 0; i < 6; i++) { T(1); draw(); }
      R.info.autoReset = false; R.info.reset(); draw(); const f = { calls: R.info.render.calls, tris: R.info.render.triangles };
      const calls = []; for (let i = 0; i < (window.__TICKS || 30); i++) { T(1); R.info.reset(); draw(); calls.push(R.info.render.calls); } R.info.autoReset = true;
      T(1); draw();
      const s = calls.slice().sort((a, b) => a - b);
      return { calls: f.calls, tris: f.tris, textures: R.info.memory.textures, geometries: R.info.memory.geometries, programs: R.info.programs.length, callsMed: s[s.length >> 1], callsMax: s[s.length - 1] };
    }, sc.js);
    if (sc.post) r.m = await p.evaluate(async (js) => { const d = window.__dev, M = window.__M; return await (new Function('d', 'M', 'THREE', 'return (async () => {' + js + '})()'))(d, M, THREE); }, sc.post);
    await new Promise(r => setTimeout(r, 400));
    // the headless browser can't lock the mouse; its notice would sit over the screens in every shot
    await p.evaluate(() => { const l = document.getElementById('line'); if (l && /захватить мышь/.test(l.textContent)) l.hidden = true; });
    const el = await p.$('.stage'); await el.screenshot({ path: path.join(out, prefix + name + '.png') });
    res[name] = Object.assign(r, errs.length ? { errors: errs.slice(0, 3) } : {}); console.log(name, JSON.stringify(res[name]));
    await p.close(); await b.close(); b = null;
    fs.writeFileSync(jf, JSON.stringify(res, null, 1));
    } catch (e) { console.log(name, 'ERR', e.message); if (b) await b.close().catch(() => {}); }
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
