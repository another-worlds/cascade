// v4 capture and checks on the local browser, 1920×1080 (ТЗ v4, раздел 5). Usage:
//   node cap4.js <outdir> [scenarios]      scenarios: bench (pistol, automat, rail carbine), more come with the stages
// Writes <outdir>/<name>.png and <outdir>/metrics.json, prints PASS/FAIL per check and exits 1 on any FAIL.
const {launch,serve,open,sleep}=require('./lib');const fs=require('fs');const {PNG}=require('./lib').req('pngjs');const helpers=require('./h');
const OUT=process.argv[2]||'out',ONLY=(process.argv[3]||'bench').split(',');fs.mkdirSync(OUT,{recursive:true});
const M={},R=[];const ok=(name,cond,val)=>{R.push([cond?'PASS':'FAIL',name,val]);};
(async()=>{const srv=await serve();const {b,p}=await launch();const log=await open(p);
 const ev=(f,a)=>p.evaluate(f,a);const frames=n=>ev(n=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}),n);
 const REP=process.env.REPORT;if(REP)fs.mkdirSync(REP,{recursive:true});
 // REPORT=<dir>: a JPEG copy of every frame that is not a helper (no _nogun) for the report folder
 const SHEET=[];const shot=async n=>{await frames(4);const buf=await p.screenshot({type:'png'});fs.writeFileSync(OUT+'/'+n+'.png',buf);if(!/_nogun$/.test(n))SHEET.push([n,(await p.screenshot({type:'jpeg',quality:70})).toString('base64')]);if(REP&&!/_nogun$/.test(n))fs.writeFileSync(REP+'/'+n+'.jpg',await p.screenshot({type:'jpeg',quality:82}));return PNG.sync.read(buf);};
 await p.click('#go');await sleep(800);await ev(helpers);await p.mouse.move(960,540);
 // ---- HUD: 3D share, overlaps, text size and the central third (ТЗ 5: строка 18–24 px, заголовки ≤28, ничего в центральной трети, кроме подписи у курсора)
 const layout=()=>ev(()=>{const vw=innerWidth,vh=innerHeight,ids=['goal','bench','course','keys','tools','say','pipLens','pipScope','pipCam','hand','meter','mpanel','ledger','heroCard'],rects={};
  const vis=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement){const cs=getComputedStyle(x);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<.05)return false;}return true;};
  for(const id of ids){const e=document.getElementById(id);if(!e||!vis(e))continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;rects[id]=[r.left,r.top,r.right,r.bottom].map(Math.round);}
  let cov=0,n=0;const L=Object.values(rects);for(let y=0;y<vh;y+=8)for(let x=0;x<vw;x+=8){n++;if(L.some(r=>x>=r[0]&&x<r[2]&&y>=r[1]&&y<r[3]))cov++;}
  const ov=[],K=Object.keys(rects);for(let i=0;i<K.length;i++)for(let j=i+1;j<K.length;j++){const a=rects[K[i]],c=rects[K[j]],w=Math.min(a[2],c[2])-Math.max(a[0],c[0]),h=Math.min(a[3],c[3])-Math.max(a[1],c[1]);if(w>2&&h>2)ov.push(K[i]+'×'+K[j]);}
  // every visible text run: its line box height and whether it lies in the central third of the frame
  const text=[],tw=document.createTreeWalker(document.getElementById('stage'),NodeFilter.SHOW_TEXT);let t;const range=document.createRange();
  while((t=tw.nextNode())){if(!t.textContent.trim())continue;const e=t.parentElement;if(!vis(e)||e.closest('#start')||e.closest('#loading'))continue;range.selectNodeContents(t);for(const r of range.getClientRects()){if(r.width<1||r.bottom<0||r.top>vh)continue;const cs=getComputedStyle(e),fs=parseFloat(cs.fontSize),head=/^H[1-4]$/.test(e.tagName)||e.closest('.bh')||e.closest('.ch')&&e.tagName==='B'&&e.parentElement.classList.contains('ch')&&false;
   text.push({s:t.textContent.trim().slice(0,30),fs,lh:Math.round(r.height),head:!!head,mid:r.right>vw/3&&r.left<vw*2/3&&r.bottom>vh/3&&r.top<vh*2/3,cursor:!!e.closest('#focus')});}}
  const big=text.filter(x=>!x.head&&x.fs>24),bigHead=text.filter(x=>x.head&&x.fs>28),mid=text.filter(x=>x.mid&&!x.cursor),small=text.filter(x=>x.fs<11);
  return {rects,free3d:100-Math.round(cov/n*100),overlaps:ov,maxFs:Math.max(0,...text.map(x=>x.fs)),big:big.map(x=>x.s+' '+x.fs),bigHead:bigHead.map(x=>x.s),mid:mid.map(x=>x.s),small:small.map(x=>x.s+' '+x.fs).slice(0,6)};});
 // ---- the weapon on the final frame: frame with it vs without it; mean luminance of its pixels against what is behind them
 async function weapon(name,png){await ev(()=>{__SLICE.S.wpn.hand.group.visible=false;});const q=await shot(name+'_nogun');await ev(()=>{__SLICE.S.wpn.hand.group.visible=true;});await frames(3);
  const W=png.width,H=png.height;let n=0,lw=0,lb=0,x0=W,y0=H,x1=0,y1=0;const lum=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,dd=Math.max(Math.abs(png.data[i]-q.data[i]),Math.abs(png.data[i+1]-q.data[i+1]),Math.abs(png.data[i+2]-q.data[i+2]));if(dd>24){n++;lw+=lum(png.data,i);lb+=lum(q.data,i);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
  return {px:n,silPct:+(n/(W*H)*100).toFixed(2),rect:[x0,y0,x1,y1],widthPct:+((x1-x0)/W*100).toFixed(1),lumWeapon:n?+(lw/n).toFixed(1):null,lumBehind:n?+(lb/n).toFixed(1):null};}
 // ---- the whole rack in the frame (ТЗ 4.4): the corners of its rows inside the view and outside every HUD panel
 const rackIn=()=>ev(()=>{const T=THREE,G=__SLICE,cam=G.camera,vw=innerWidth,vh=innerHeight,R=G.BENCH.rack;R.updateMatrixWorld(true);const inv=R.matrixWorld.clone().invert(),b=new T.Box3();for(const r of G.BENCH.rows){r.g.updateMatrixWorld(true);r.g.children.forEach(c=>{if(c.isMesh&&c.geometry&&!c.userData.tag){if(!c.geometry.boundingBox)c.geometry.computeBoundingBox();b.union(c.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,c.matrixWorld)));}});}
  // the corners of the rack's own box (in its rotated frame), not of a world box around it, which reaches past the real shape
  const pts=[];for(const X of [b.min.x,b.max.x])for(const Y of [b.min.y,b.max.y])for(const Z of [b.min.z,b.max.z]){const v=new T.Vector3(X,Y,Z).applyMatrix4(R.matrixWorld).project(cam);pts.push([(v.x+1)/2*vw,(1-v.y)/2*vh]);}
  const inView=pts.every(p=>p[0]>=0&&p[0]<=vw&&p[1]>=0&&p[1]<=vh);let under='';for(const id of ['bench','course','pipLens']){const e=document.getElementById(id);if(!e||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width<2)continue;const n=pts.filter(p=>p[0]>r.left&&p[0]<r.right&&p[1]>r.top&&p[1]<r.bottom).length;if(n)under+=id+' '+n+' ';}
  return {inView,underHud:under.trim(),pts:pts.map(p=>p.map(Math.round))};});
 // ---- the bench screens (v4.1): the smallest line of each screen on the final frame, in pixels; it must be ≥18 (ПВ-026)
 const mfdText=()=>ev(()=>{const T=THREE,G=__SLICE,cam=G.camera,vh=innerHeight,out={};for(const m of G.MFD.list){if((m.sc||'hand')!==(G.S.mode||'hand'))continue;const b=m.board;b.updateMatrixWorld(true);const a=new T.Vector3(0,m.h/2,0).applyMatrix4(b.matrixWorld).project(cam),c=new T.Vector3(0,-m.h/2,0).applyMatrix4(b.matrixWorld).project(cam);const px=Math.abs(a.y-c.y)/2*vh,vis=Math.abs(a.x)<1&&Math.abs(a.y)<1&&Math.abs(c.y)<1;out[m.key]={line:+(px*m.minFont).toFixed(1),inView:vis};}return out;});
 // ---- the sides of the frame: rays through the outer 14% columns of the 3D view, share that hit the bench (stand, rack, desk, models)
 const sides=()=>ev(()=>{const T=THREE,G=__SLICE,cam=G.camera,sc=G.scene,rc=new T.Raycaster(),B=G.BENCH.g,vw=innerWidth,vh=innerHeight;const dock=document.getElementById('bench').getBoundingClientRect();const yb=dock.height>2?dock.top:vh;
  const inB=o=>{for(;o;o=o.parent)if(o===B||G.STANDING.some(it=>it.group===o))return true;return false;};const out={};
  for(const [k,xa,xb] of [['left',0,.14],['right',.86,1]]){let n=0,h=0;for(let y=60;y<yb-10;y+=24)for(let x=xa*vw+6;x<xb*vw-6;x+=24){n++;rc.setFromCamera(new T.Vector2(x/vw*2-1,-(y/vh*2-1)),cam);const hit=rc.intersectObjects(sc.children,true).find(q=>q.object.visible&&q.object.layers.test(cam.layers)&&!q.object.isPoints&&!q.object.isSprite&&q.object.material&&q.object.material.visible!==false&&!q.object.material.transparent);if(hit&&(inB(hit.object)||(hit.object.userData.batch&&(G.BATCH.buckets.find(bk=>bk.mesh===hit.object)||{list:[]}).list.some(inB))))h++;}out[k]=Math.round(h/n*100);}
  return out;});
 if(ONLY.includes('bench')){
  for(const k of ['pistol','rifle','railc']){
   await ev(k=>{const G=__SLICE;if(G.S.mode)G.exitBench();if(G.S.wpn.hand.housing){H.bench('hand');G.S.skill.screw=true;G.quickStrip();G.benchClickPart(G.S.wpn.hand.housing.uid);G.exitBench();}H[k]();},k);await frames(40);
   const png=await shot('bench_'+k);M['bench_'+k]={layout:await layout(),weapon:await weapon('bench_'+k,png),sides:await sides(),rack:await rackIn(),mfd:await mfdText()};}
  for(const k of ['pistol','rifle','railc']){const m=M['bench_'+k],L=m.layout,w=m.weapon,sd=m.sides;
   ok(`1 ${k}: 3D-вид ≥75%, панели не перекрываются`,L.free3d>=75&&!L.overlaps.length,L.free3d+'% '+L.overlaps.join(';'));
   ok(`1 ${k}: бока кадра заняты верстаком (стенд слева, стойка справа) ≥60% лучей`,sd.left>=60&&sd.right>=60,`слева ${sd.left}%, справа ${sd.right}%`);
   ok(`4 ${k}: оружие и вся стойка в кадре, стойку не закрывают панели`,m.rack.inView&&!m.rack.underHud&&w.px>500,`углы стойки ${m.rack.inView?'в кадре':'за краем'}${m.rack.underHud?', под панелью: '+m.rack.underHud:''}, оружие ${w.px} px`);
   ok(`1 ${k}: оружие темнее фона за ним`,w.lumWeapon!=null&&w.lumWeapon<w.lumBehind,`оружие ${w.lumWeapon}, фон за ним ${w.lumBehind}, ширина ${w.widthPct}%`);
   // Alex's rule (18 Dec): the picture gives the overview, the words the detail: no big text on the overview (≤14 px), readable when leaning in (2.5× → ≥18 px)
   ok(`5 ${k}: экраны в кадре; текст мелкий на общем плане (≤14 px) и читается при приближении 2,5× (≥18 px)`,Object.entries(m.mfd).every(([k2,q])=>(q.inView||k2==='standHead')&&q.line<=14&&q.line*2.5>=18),Object.entries(m.mfd).map(([k2,q])=>k2+' '+q.line+' → '+(q.line*2.5).toFixed(0)+' px'+(q.inView?'':' за кадром')).join(', '));
   ok(`5 ${k}: текст: строки ≤24 px, заголовки ≤28, ничего в центральной трети`,!L.big.length&&!L.bigHead.length&&!L.mid.length,`макс. кегль ${L.maxFs}; крупное: ${L.big.join(', ')||'нет'}; в центре: ${L.mid.join(', ')||'нет'}`);}
 }
 // ---- arms (ТЗ 4.2): share of the weapon's own pixels that the arms hide, on the final frame (flat-colour masks, as cap.js)
 const occl=()=>ev(()=>{const G=__SLICE,R=__R,sc=G.scene,cam=G.camera,gl=R.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,w=G.S.wpn.hand;
  const flat=new THREE.MeshBasicMaterial({color:0xff00ff,toneMapped:false,fog:false}),sw=[];w.group.traverse(c=>{if(c.isMesh&&!(c.userData&&(c.userData.tag||c.userData.ring))&&c.material&&c.material.visible!==false){sw.push([c,c.material]);c.material=flat;}});
  const cnt=()=>{R.setRenderTarget(null);R.render(sc,cam);const px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);let n=0;for(let i=0;i<px.length;i+=4)if(px[i]>235&&px[i+1]<25&&px[i+2]>235)n++;return n;};
  const withArms=cnt();const vis=G.ARMS.list.map(a=>a.g.visible);G.ARMS.list.forEach(a=>a.g.visible=false);const without=cnt();G.ARMS.list.forEach((a,i)=>a.g.visible=vis[i]);for(const [c,m] of sw)c.material=m;flat.dispose();
  return {weaponPx:without,hiddenPx:without-withArms,pct:+((without-withArms)/Math.max(1,without)*100).toFixed(1),arms:G.armsReport().out};});
 if(ONLY.includes('arms')){
  await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();if(S.wpn.hand.housing){H.bench('hand');S.skill.screw=true;G.quickStrip();G.tick(2);G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);G.exitBench();}
   window.A={h:H.make('mill_s','housing',{size:2}),bar:H.make('lathe_s','barrel',{cal:0,len:.5}),act:H.make('mill_s','action',{kind:2}),mag:H.std('mag57'),st:H.make('mill_s','stock',{len:.28})};H.bench('hand');H.put(A.h);G.tick(1.5);G.benchClickTray(A.bar.uid);G.tick(1.4);});
  await frames(20);await shot('arms_present');M.arms_present=await occl();
  await ev(()=>{const G=__SLICE;G.installTo('barrel');G.tick(.6);G.press(`screw:${A.bar.uid}:0`);for(let i=0;i<10;i++)G.tick(1/30);});await frames(6);await shot('arms_torque');M.arms_torque=await occl();
  await ev(()=>{const G=__SLICE;G.release();H.screws(A.bar);G.tick(1);for(const [p,s] of [[A.act,'action'],[A.mag,'feed'],[A.st,'stock']])H.put(p,s);H.screwAll('hand');G.tick(1.2);G.toggleExplode();G.tick(1.2);});await frames(30);await shot('arms_explode');M.arms_explode=await occl();
  await ev(()=>{const G=__SLICE;G.toggleExplode();G.tick(1.5);});M.moves=await ev(()=>{const L=__SLICE.S.moveLog;return {n:L.length,min:Math.min(...L.map(m=>m.dur)),max:Math.max(...L.map(m=>m.dur))};});
  for(const k of ['arms_present','arms_torque','arms_explode'])ok(`2 ${k}: руки закрывают ≤10% маски оружия`,M[k].arms>0&&M[k].weaponPx>2000&&M[k].pct<=10,`${M[k].pct}% (${M[k].hiddenPx} из ${M[k].weaponPx} px), рук ${M[k].arms}`);
  ok('2 перемещения деталей 0,3–0,8 с',M.moves.n>0&&M.moves.min>=.3&&M.moves.max<=.8,`${M.moves.n} перемещений, ${M.moves.min}–${M.moves.max} с`);}
 // ---- the three paths (ТЗ 4.3): the entry shows the stand, the range and the bench; the strip of a model; its contours
 if(ONLY.includes('paths')){
  await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();while(S.hand.length)G.returnHand();G.go(-1.2,5.2);S.flights.length=0;});
  await ev(()=>{const G=__SLICE;G.P.yaw=.86;G.P.pitch=-.06;G.tick(.1);});await frames(10);await shot('entry_paths');
  M.entry=await ev(()=>{const T=THREE,G=__SLICE,cam=G.camera,vw=innerWidth,vh=innerHeight,see=p=>{const v=new T.Vector3(...p).project(cam);return v.z<1&&Math.abs(v.x)<.95&&Math.abs(v.y)<.95;};
   return {stand:see([-7.3,1.5,-1.38]),range:see([-12.1,1.4,3]),bench:see([-5.95,1.1,-1.42]),overlay:[...document.querySelectorAll('.start:not(.gone),.ledger.show,.mpanel.show')].length};});
  ok('3 вход: стенд, огневой рубеж и верстак видны в мире, меню на весь экран нет',M.entry.stand&&M.entry.range&&M.entry.bench&&!M.entry.overlay,JSON.stringify(M.entry));
  await ev(()=>{const G=__SLICE,S=G.S;H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}const i=G.MODELS.findIndex(x=>x.key==='rail');G.standAct(i);G.tick(1.5);G.stripModel();G.tick(3.1);});
  await frames(8);await shot('strip_model');
  await ev(()=>{const G=__SLICE;let k=0;while(G.STRIP.on&&k++<300)G.tick(.05);G.tick(1.5);});await frames(8);await shot('strip_contours');
  M.strip=await ev(()=>({dur:__SLICE.STRIP.dur,ghosts:__SLICE.STRIP.ghosts?Object.keys(__SLICE.STRIP.ghosts.by).length:0,rack:__SLICE.STRIP.plan.parts.every(([,p])=>__SLICE.S.tray.hand.includes(p))}));
  ok('3 разбор модели из 8 деталей в центре 5–10 с, детали на стойке, контуры в гнёздах',M.strip.dur>=5&&M.strip.dur<=10&&M.strip.rack&&M.strip.ghosts>=8,JSON.stringify(M.strip));}
 // ---- the rack full of variants: a socket chosen lights its rows, a hovered variant shows its contour on the weapon
 if(ONLY.includes('rack')){
  await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();while(S.hand.length)G.returnHand();H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}G.exitBench();
   for(const a of [['mill_s','housing',{size:2}],['mill_s','housing',{size:1}],['lathe_s','barrel',{cal:0,len:.42}],['lathe_s','barrel',{cal:1,len:.2}],['lathe_s','barrel',{cal:2,len:.6}],['mill_s','action',{kind:2}],['mill_s','action',{kind:1}],['mill_s','stock',{len:.3}],['lathe_s','brake',{ports:4}],['lathe_s','brake',{ports:6}],['mill_s','cooler',{fins:6},'copper'],['wind_s','logic',{},'copper']]){H.make(...a);G.benchAct('hand');G.exitBench();}
   for(const s of ['mag57','mag9','mag127','scope','scope8','cell']){H.std(s);G.benchAct('hand');G.exitBench();}
   H.bench('hand');const hs=S.tray.hand.find(p=>p.type==='housing'&&p.p.size===2);G.benchClickTray(hs.uid);G.tick(1.6);G.installTo('feed');G.tick(.6);
   const bar=S.tray.hand.find(p=>p.type==='barrel'&&p.p.cal===0);G.rackHover('tray:'+bar.uid);G.tick(.3);});
  await frames(20);await shot('rack_variants');M.rack={gap:await ev(()=>__SLICE.rackGap()),lit:await ev(()=>__SLICE.rackLit()),ghost:await ev(()=>__SLICE.rackGhostNow()),layout:await layout()};
  ok('4 стойка: зазор между деталями ≥1 см, выбранное гнездо зажигает свой ряд, наведение даёт контур',M.rack.gap.min>=10&&M.rack.lit.join()==='feed'&&!!M.rack.ghost,`зазор ${M.rack.gap.min} мм на ${M.rack.gap.n} деталях, горит ${M.rack.lit.join()}, контур ${M.rack.ghost}`);}
 // ---- roles (ТЗ 4.5): six role weapons, one side view each in an orthographic camera at one scale, flat white masks;
 // the pairwise difference |A xor B| / |A or B| must be at least 15%. A strip of the six silhouettes goes to the report.
 if(ONLY.includes('roles')){
  const R6=await ev(()=>{const G=__SLICE,S=G.S,T=THREE,out=[];if(S.mode)G.exitBench();while(S.hand.length)G.scrapAct();H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}G.exitBench();
   for(const k of ['pistol','automat','laser','rail','gauss','sniper']){const w=H.role(k);const it=G.takeOff();out.push({k,role:it.role,name:it.name});G.scrapAct&&0;window['IT_'+k]=it;S.hand.pop();G.tick(.1);}
   const R=__R,W=640,Hh=200,rt=new T.WebGLRenderTarget(W,Hh),cam=new T.OrthographicCamera(-1.4,.6,.31,-.25,.01,10);cam.position.set(-2,0,0);cam.lookAt(0,0,0);const white=new T.MeshBasicMaterial({color:0xffffff});const masks=[];
   for(const o of out){const sc=new T.Scene();sc.overrideMaterial=white;const g=window['IT_'+o.k].group.clone(true);g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1);g.traverse(c=>{if(c.isSprite||c.isLine)c.visible=false;});sc.add(g);R.setRenderTarget(rt);R.setClearColor(0x000000,1);R.clear();R.render(sc,cam);const px=new Uint8Array(W*Hh*4);R.readRenderTargetPixels(rt,0,0,W,Hh,px);R.setRenderTarget(null);const m=new Uint8Array(W*Hh);let n=0;for(let i=0;i<W*Hh;i++){m[i]=px[i*4]>128?1:0;n+=m[i];}masks.push({k:o.k,m,n});}
   const pairs=[];for(let i=0;i<masks.length;i++)for(let j=i+1;j<masks.length;j++){let x=0,u=0;const a=masks[i].m,b=masks[j].m;for(let q=0;q<a.length;q++){if(a[q]||b[q])u++;if(a[q]!==b[q])x++;}pairs.push({a:masks[i].k,b:masks[j].k,diff:+(x/u*100).toFixed(1)});}
   // the strip for the report: six silhouettes in two rows of three, with the role written under each
   const cv=document.createElement('canvas');cv.width=1920;cv.height=560;const g2=cv.getContext('2d');g2.fillStyle='#141b25';g2.fillRect(0,0,1920,560);
   masks.forEach((mk,i)=>{const id=g2.createImageData(W,Hh);for(let q=0;q<W*Hh;q++){const y=Hh-1-Math.floor(q/W),x=q%W,p=(y*W+x)*4,v=mk.m[q];id.data[p]=v?232:22;id.data[p+1]=v?228:28;id.data[p+2]=v?218:38;id.data[p+3]=255;}g2.putImageData(id,(i%3)*640,Math.floor(i/3)*280);g2.fillStyle='#8fd3e0';g2.font='600 20px IBM Plex Sans Condensed, sans-serif';g2.fillText(out[i].role+' · '+out[i].name,(i%3)*640+16,Math.floor(i/3)*280+232);});
   return {out,pairs,png:cv.toDataURL('image/png').split(',')[1]};});
  fs.writeFileSync(OUT+'/roles_silhouettes.png',Buffer.from(R6.png,'base64'));if(REP)fs.writeFileSync(REP+'/roles_silhouettes.png',Buffer.from(R6.png,'base64'));
  M.roles={out:R6.out,pairs:R6.pairs};const mn=R6.pairs.reduce((m,p)=>p.diff<m.diff?p:m);
  ok('5 шесть ролей из деталей, силуэты различимы: попарная разница масок ≥15%',new Set(R6.out.map(o=>o.role)).size===6&&mn.diff>=15,`роли: ${R6.out.map(o=>o.role).join(', ')}; наименьшая разница ${mn.diff}% (${mn.a}–${mn.b})`);
  await ev(()=>{const G=__SLICE,S=G.S;while(S.hand.length)S.hand.pop();H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}H.role('automat');G.tick(1);});await frames(20);await shot('shroud_automat');}
 // ---- the frontier bench (ТЗ 4.6): the same layout of zones in its own look; a part waits on the pad, no arms, no hologram
 if(ONLY.includes('frontier')){
  await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();while(S.hand.length)S.hand.pop();G.setTier('frontier');H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);if(S.wpn.hand.parts.shroud){G.benchClickPart(S.wpn.hand.parts.shroud.uid);G.tick(1);}G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}
   const hs=H.make('mill_s','housing',{size:1}),br=H.make('lathe_s','barrel',{cal:1,len:.12}),ac=H.make('mill_s','action',{kind:1}),mg=H.std('mag9');H.bench('hand');H.put(hs);G.tick(1);H.put(br,'barrel');H.put(mg,'feed');G.benchClickTray(ac.uid);G.tick(1);});
  await frames(30);const png=await shot('frontier_bench');M.frontier={layout:await layout(),weapon:await weapon('frontier_bench',png),sides:await sides(),arms:await ev(()=>__SLICE.armsReport().out)};
  const f=M.frontier;ok('6 фронтир: 3D ≥75%, бока заняты, оружие темнее фона, рук нет',f.layout.free3d>=75&&!f.layout.overlaps.length&&f.sides.left>=60&&f.sides.right>=60&&f.weapon.lumWeapon<f.weapon.lumBehind&&f.arms===0,`3D ${f.layout.free3d}%, бока ${f.sides.left}/${f.sides.right}%, оружие ${f.weapon.lumWeapon} против ${f.weapon.lumBehind}, рук ${f.arms}`);
  await ev(()=>{const G=__SLICE;G.installTo('action');G.tick(1);G.setTier('center');G.tick(1);});}
 // ---- the passport (ТЗ 4.8): role, frame, where made, the number or «без номера»; the ledger (J) shows both builds
 if(ONLY.includes('passport')){
  await ev(()=>{const G=__SLICE,S=G.S;const clear=()=>{H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);if(S.wpn.hand.parts.shroud){G.benchClickPart(S.wpn.hand.parts.shroud.uid);G.tick(1);}G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}G.exitBench();};
   for(const t of ['center','frontier']){if(S.mode)G.exitBench();while(S.hand.length)S.hand.pop();G.setTier(t);clear();const hs=H.make('mill_s','housing',{size:1}),br=H.make('lathe_s','barrel',{cal:1,len:.12}),ac=H.make('mill_s','action',{kind:1}),mg=H.std('mag9'),sh=H.std('shroud');H.bench('hand');H.put(hs);G.tick(1);H.put(br,'barrel');H.put(ac,'action');H.put(mg,'feed');H.screwAll('hand');H.put(sh,'shroud');G.takeOff();S.hand.pop();}
   G.setTier('center');G.toggleLedger(true);});
  await frames(10);await shot('passport');M.passport=await ev(()=>{const t=document.getElementById('paslist').innerText;return {frontier:/без номера/.test(t)&&/собрано на фронтире/.test(t),center:/КС4-\d{4}/.test(t),role:/Роль: Короткоствольное/.test(t),frame:/рама Р-1/.test(t)};});
  ok('8 паспорт: роль, рама, где собрано, номер или «без номера»',Object.values(M.passport).every(Boolean),JSON.stringify(M.passport));
  await ev(()=>__SLICE.toggleLedger(false));}
 // ---- controls (Alex, 18 Dec): hovering a screw must not move the camera; RMB toggles cursor/look; the wheel zooms to the cursor
 if(ONLY.includes('controls')){
  // a clean bench first: earlier scenarios leave a chosen socket, an open drawer or parts waiting at the weapon
  await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();while(S.hand.length)S.hand.pop();S.selSock=null;G.BENCH.drawerOpen=false;if(G.LOOK.explode)G.toggleExplode();for(const p of S.tray.hand)if(p.held){p.held=false;p.presentSock=null;}S.grab=null;H.bench('hand');if(S.wpn.hand.housing){S.skill.screw=true;G.quickStrip();G.tick(2);if(S.wpn.hand.parts.shroud){G.benchClickPart(S.wpn.hand.parts.shroud.uid);G.tick(1);}G.benchClickPart(S.wpn.hand.housing.uid);G.tick(2);}G.exitBench();
   const hs=H.make('mill_s','housing',{size:2}),br=H.make('lathe_s','barrel',{cal:0,len:.42}),ac=H.make('mill_s','action',{kind:2});H.bench('hand');H.put(hs);G.tick(1);H.put(br,'barrel');H.put(ac,'action');G.tick(1.5);if(S.wpn.hand.parts.barrel!==br)console.error('controls: barrel did not go in: '+S.log.slice(-2).join(' / '));window.SCREW=br.screws[0].mesh;});
  await frames(40);const at=()=>ev(()=>{const v=SCREW.getWorldPosition(new THREE.Vector3()).project(__SLICE.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight];});const camM=()=>ev(()=>__SLICE.camera.matrixWorld.elements.slice());
  const s0=await at(),m0=await camM();await p.mouse.move(s0[0],s0[1]);await frames(70);const s1=await at(),m1=await camM(),lens=await ev(()=>getComputedStyle(document.getElementById('pipLens')).display!=='none');
  const dm=Math.max(...m0.map((v,i)=>Math.abs(v-m1[i]))),dp=Math.hypot(s1[0]-s0[0],s1[1]-s0[1]);await shot('controls_screw_hover');if(!lens)log.push('[lens] '+JSON.stringify(await ev(()=>({focus:__SLICE.focus(),rings:(()=>{const G=__SLICE,out=[];G.scene.traverse(o=>{if(o.userData&&o.userData.pick&&String(o.userData.pick).startsWith('sock:')){let r=o;while(r.parent)r=r.parent;out.push([o.userData.pick,r===G.scene,o.parent&&o.parent.parent===G.S.wpn.hand.group]);}});return out;})(),barrel:!!__SLICE.S.wpn.hand.parts.barrel,pip:__SLICE.S.pip,mode:__SLICE.S.mode,ledger:__SLICE.ledgerOpen&&__SLICE.ledgerOpen(),locked:document.pointerLockElement!=null}))));
  ok('управление: наведение на винт не двигает камеру, винт остаётся под курсором',lens&&dm<1e-4&&dp<2,`линза ${lens?'открыта':'нет'}, сдвиг камеры ${dm.toExponential(1)}, винт ушёл на ${dp.toFixed(1)} px`);
  // RMB: fake a held pointer lock (the test browser cannot lock), then one press each way
  const tog=await ev(()=>{const c=document.getElementById('view');Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>c});document.dispatchEvent(new Event('pointerlockchange'));const G=__SLICE,r=[];const w0=document.getElementById('stage').classList.contains('work');
   const rmb=()=>{c.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true}));window.dispatchEvent(new MouseEvent('mouseup',{button:2}));r.push(document.getElementById('stage').classList.contains('work'));};G.mouse.x=-.9;G.mouse.y=.9;rmb();rmb();return {start:w0,after:r};});
  ok('управление: у верстака курсор сразу, ПКМ переключает обзор и обратно (без удержания)',tog.start===true&&tog.after[0]===false&&tog.after[1]===true,JSON.stringify(tog));
  const zm=await ev(()=>{const G=__SLICE,st=document.getElementById('stage'),v=SCREW.getWorldPosition(new THREE.Vector3()).project(G.camera);G.mouse.x=v.x;G.mouse.y=v.y;const z0=G.BV.zw;st.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,bubbles:true,cancelable:true}));st.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,bubbles:true,cancelable:true}));return new Promise(r=>{let k=0;const f=()=>{if(++k<40)return requestAnimationFrame(f);const u=SCREW.getWorldPosition(new THREE.Vector3()).project(G.camera);r({z0,z1:G.BV.zw,off:Math.hypot((u.x-v.x)*innerWidth/2,(u.y-v.y)*innerHeight/2)});};requestAnimationFrame(f);});});
  await shot('controls_wheel');ok('управление: колесо приближает к точке под курсором',zm.z1>zm.z0*1.3&&zm.off<25,`увеличение ${zm.z0}→${zm.z1.toFixed(2)}, точка под курсором ушла на ${zm.off.toFixed(1)} px`);
  await ev(()=>{delete document.pointerLockElement;Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>null});document.dispatchEvent(new Event('pointerlockchange'));__SLICE.BV.zw=1;});}
 // ---- the medium bench (v4.3): the cradle with the S1 autocannon: screens in view with the text rule, the whole rack in
 // the frame, the gun darker than the backdrop; the exploded view held by heavy arms (≤10% of the gun hidden); the frontier
 if(ONLY.includes('cradle')){
  await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();while(S.hand.length)S.hand.pop();G.setTier('center');H.cannon();G.tick(1.5);});await frames(30);
  const png=await shot('cradle_overview');const mt=await mfdText(),hasS=Object.keys(mt).length>=3;
  const wS=await ev(()=>{__SLICE.S.wpn.ship.group.visible=false;return 1;});const q=await shot('cradle_overview_nogun');await ev(()=>{__SLICE.S.wpn.ship.group.visible=true;});
  let n=0,lw=0,lb=0;for(let i=0;i<png.data.length;i+=4){const d=Math.max(Math.abs(png.data[i]-q.data[i]),Math.abs(png.data[i+1]-q.data[i+1]),Math.abs(png.data[i+2]-q.data[i+2]));if(d>24){n++;lw+=.2126*png.data[i]+.7152*png.data[i+1]+.0722*png.data[i+2];lb+=.2126*q.data[i]+.7152*q.data[i+1]+.0722*q.data[i+2];}}
  ok('С1 стапель: экраны в кадре, текст ≤14 px и ≥18 px при 2,5×, орудие темнее фона',hasS&&Object.values(mt).every(x=>x.inView&&x.line<=14&&x.line*2.5>=18)&&n>2000&&lw<lb,Object.entries(mt).map(([k,x])=>k+' '+x.line+(x.inView?'':' за кадром')).join(', ')+`; орудие ${n?(lw/n).toFixed(0):'-'} против ${n?(lb/n).toFixed(0):'-'}`);
  await ev(()=>{const G=__SLICE;G.toggleExplode();G.tick(1.5);});await frames(20);await shot('cradle_arms');
  const oc=await ev(()=>{const G=__SLICE,R=__R,sc=G.scene,cam=G.camera,gl=R.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,w=G.S.wpn.ship;const flat=new THREE.MeshBasicMaterial({color:0xff00ff,toneMapped:false,fog:false}),sw=[];w.group.traverse(c=>{if(c.isMesh&&!(c.userData&&(c.userData.tag||c.userData.ring))&&c.material&&c.material.visible!==false){sw.push([c,c.material]);c.material=flat;}});
   const cnt=()=>{R.setRenderTarget(null);R.render(sc,cam);const px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);let n=0;for(let i=0;i<px.length;i+=4)if(px[i]>235&&px[i+1]<25&&px[i+2]>235)n++;return n;};const a=cnt(),vis=G.ARMS.list.map(x=>x.g.visible);G.ARMS.list.forEach(x=>x.g.visible=false);const b=cnt();G.ARMS.list.forEach((x,i)=>x.g.visible=vis[i]);for(const [c,m] of sw)c.material=m;flat.dispose();return {arms:G.armsReport().out,pct:+((b-a)/Math.max(1,b)*100).toFixed(1),px:b};});
  ok('С2 стапель: в разносе детали держат тяжёлые руки, руки закрывают ≤10% орудия',oc.arms>=3&&oc.px>2000&&oc.pct<=10,JSON.stringify(oc));
  await ev(()=>{const G=__SLICE;G.toggleExplode();G.tick(1.5);G.setTier('frontier');G.toggleExplode();G.tick(1.5);});await frames(20);await shot('cradle_frontier');
  const fr=await ev(()=>({arms:__SLICE.armsReport().out,models:__SLICE.SHIP_STANDING.filter(Boolean).length}));ok('С6 стапель на фронтире: тот же стапель, рук нет, модели на стене',fr.arms===0&&fr.models===3,JSON.stringify(fr));
  await ev(()=>{const G=__SLICE;G.toggleExplode();G.tick(1);G.setTier('center');G.tick(.5);});}
 // one contact sheet of every frame, 640×360 each, for a quick look (full frames stay in OUT)
 if(SHEET.length){const b64=await ev(async L=>{const c=document.createElement('canvas'),cols=3,rows=Math.ceil(L.length/cols);c.width=640*cols;c.height=360*rows;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
   for(let i=0;i<L.length;i++){const im=new Image();im.src='data:image/jpeg;base64,'+L[i][1];await im.decode();const x=(i%cols)*640,y=Math.floor(i/cols)*360;g.drawImage(im,x,y,640,360);g.fillStyle='rgba(0,0,0,.7)';g.fillRect(x,y,260,24);g.fillStyle='#ffd27a';g.font='600 16px monospace';g.fillText(L[i][0],x+6,y+17);}
   return c.toDataURL('image/jpeg',.8).split(',')[1];},SHEET);fs.writeFileSync(OUT+'/sheet.jpg',Buffer.from(b64,'base64'));}
 M.log=log.slice(0,30);fs.writeFileSync(OUT+'/metrics.json',JSON.stringify(M,null,1));
 for(const r of R)console.log(r[0],'·',r[1],'·',r[2]===undefined?'':r[2]);const f=R.filter(r=>r[0]==='FAIL').length;console.log(f?`FAILED ${f} of ${R.length}`:`ALL ${R.length} PASS`);
 await b.close();srv.close();process.exit(f?1:0);})().catch(e=>{console.error(e);process.exit(2);});
