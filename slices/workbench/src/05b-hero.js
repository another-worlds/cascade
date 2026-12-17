
// ---------- hero shot after the stamp (critique §4.11, ref bench_gunsmith_job_complete_hero): ----------
// two seconds on the finished piece in a dark studio, its stamp in large type, then back to the shop.
// A separate scene, so the studio lights never touch the shop's shaders.
const heroScene = new T.Scene(), heroCam = new T.PerspectiveCamera(32, 16 / 9, .01, 200);
heroScene.background = new T.Color(0x0b0c0e);
{
  const key = new T.SpotLight(0xffe2c4, 26, 12, .5, .6, 1.4); key.position.set(-1.4, 2.2, 1.6); heroScene.add(key); heroScene.add(key.target);
  const rim = new T.DirectionalLight(0x9fc8ff, 1.6); rim.position.set(1.5, 1.2, -2.5); heroScene.add(rim);
  heroScene.add(new T.HemisphereLight(0x30363d, 0x0a0a0b, .5));
  const floor = new T.Mesh(new T.CircleGeometry(6, 48), new T.MeshLambertMaterial({ color: 0x0d0e10 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.001; heroScene.add(floor);
}
const HERO = { it: null, t: 0, len: 2.2, obj: null, box: null, wait: 0, next: null };
function heroStart(it) {
  if (!it || !it.group) return;
  if (HERO.obj) heroScene.remove(HERO.obj);
  // three.js copies userData through JSON on clone, and the weapon's nodes carry their game objects there: on a slow
  // machine the copy took 10 to 35 s (acceptance of v3: the third stamp's hero never came). Clone with userData stripped.
  const saved = []; it.group.traverse(c => { saved.push([c, c.userData]); c.userData = { tag: c.userData.tag, ring: c.userData.ring }; });
  let o; try { o = it.group.clone(true); } finally { for (const [c, u] of saved) c.userData = u; }
  o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.visible = true;
  // the studio copy keeps only what is drawn: tags, socket rings, sprites and hidden helpers go, so the framing box is the weapon itself
  const drop = []; o.traverse(c => { const m = c.material; if (c !== o && (c.isSprite || !c.visible || (c.userData && (c.userData.tag || c.userData.ring)) || (m && !Array.isArray(m) && (m.visible === false || (m.transparent && m.opacity < .05))))) drop.push(c); });
  for (const c of drop) if (c.parent) c.parent.remove(c);
  heroScene.add(o); o.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(o); o.position.y -= b.min.y - .002; o.position.x -= (b.min.x + b.max.x) / 2; o.position.z -= (b.min.z + b.max.z) / 2; o.updateMatrixWorld(true);
  HERO.box = new T.Box3().setFromObject(o); HERO.pts = weaponPts(null, o); HERO.obj = o; HERO.it = it; HERO.t = 0; heroScene.environment = scene.environment;
  heroCard(it); heroAim(0);
}
function heroAim(k) {
  if (!HERO.box) return;
  const sz = HERO.box.getSize(new T.Vector3()), base = sz.x >= sz.z ? 0 : Math.PI / 2;   // look across the weapon's longest horizontal side
  const a = base - .16 + k * .32, dir = new T.Vector3(Math.sin(a), .18, Math.cos(a)).normalize();   // near profile, slow turn: the silhouette reads, depth doesn't eat the frame
  const vw = typeof innerWidth === 'number' ? innerWidth : 1600, vh = typeof innerHeight === 'number' ? innerHeight : 900;
  heroCam.aspect = vw / vh; heroCam.updateProjectionMatrix();
  const f = (HERO.pts && HERO.pts.length ? fitPoints(HERO.pts, dir, .9, .8, heroCam.aspect, heroCam.fov) : null) || fitDistance(HERO.box, dir, .9, .8, heroCam.aspect, heroCam.fov), d = f.d * (1.04 - .04 * k);
  heroCam.position.copy(f.c).addScaledVector(dir, d); heroCam.lookAt(f.c); heroCam.updateMatrixWorld();
}
function heroCard(it) {
  if (typeof document === 'undefined') return; const el = document.getElementById('heroCard'); if (!el) return;
  el.innerHTML = `<div class="hk">Клеймо</div><div class="hs">${it.stamp}</div><div class="hn">${it.name} · ${it.role || ''} · №${it.no} · ред. ${it.rev || 1} · ${it.serial || 'без номера'}</div><div class="hp">проба 125% выдержана · паспорт на доске у пирамиды</div>`;
  el.classList.add('show'); const st = el.parentElement; if (st) st.classList.add('heroon');
}
function heroTick(dt) {
  // real time, not slowed shop time; in the browser the 0.2 s pause runs on the wall clock, because a frame's dt is capped
  // at 50 ms and on a slow machine four frames can take seconds (acceptance of v3: the third stamp's shot never came)
  if (HERO.next) { HERO.wait -= dt; const due = HERO.at && typeof performance !== 'undefined' ? performance.now() >= HERO.at : HERO.wait <= 0; if (due || HERO.wait <= 0) { const it = HERO.next; HERO.next = null; HERO.at = 0; try { heroStart(it); } catch (e) { heroEnd(); } } return; }
  if (!HERO.it) return;
  HERO.t += dt; heroAim(Math.min(1, HERO.t / HERO.len));
  if (HERO.t >= HERO.len) heroEnd();
}
function heroEnd() {
  if (HERO.obj) heroScene.remove(HERO.obj); HERO.obj = null; HERO.it = null; HERO.box = null;
  if (typeof document !== 'undefined') { const el = document.getElementById('heroCard'); if (el) { el.classList.remove('show'); if (el.parentElement) el.parentElement.classList.remove('heroon'); } }
}
const heroOn = () => !!HERO.it;
