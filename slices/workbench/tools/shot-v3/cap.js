// usage: node cap.js <version dir: v2|v3> <outdir> <prefix> [scenario,...]
const {launch,sleep}=require('./lib');const {xpix}=require('./xpix');const fs=require('fs');const {PNG}=require('pngjs');
const [VER,OUTD,PFX,ONLY]=process.argv.slice(2);const only=ONLY?ONLY.split(','):null;fs.mkdirSync(OUTD,{recursive:true});
const M={};const want=n=>only?only.includes(n):!['lights','bdown'].includes(n);
(async()=>{const b=await launch();const p=await b.newPage();const log=[];p.setDefaultTimeout(900000);
p.on('pageerror',e=>log.push('[pageerror] '+e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')log.push('['+m.type()+'] '+m.text().slice(0,300));});
await p.evaluateOnNewDocument(()=>{Element.prototype.requestPointerLock=function(){setTimeout(()=>document.dispatchEvent(new Event('pointerlockerror')),0);};
 let _T;Object.defineProperty(window,'THREE',{configurable:true,get(){return _T},set(v){_T=v;let real;Object.defineProperty(v,'WebGLRenderer',{configurable:true,enumerable:true,set(R){real=R;},get(){if(!real)return real;const W=function(...a){const r=new real(...a);if(!window.__R)window.__R=r;return r;};W.prototype=real.prototype;return W;}});}});});
await p.goto(`http://127.0.0.1:8765/weapons/${VER}/page/index.html`,{waitUntil:'load',timeout:120000});await p.waitForFunction(()=>window.__SLICE&&window.__R,{timeout:120000});
const SOFT=process.argv[2]==='v2';   // on v2 a step that needs a v3-only function records its error and the run goes on
const ev=(f,...a)=>SOFT?Promise.race([p.evaluate(f,...a),new Promise(r=>setTimeout(()=>r({timeout:true}),90000))]).catch(e=>{log.push('[step] '+String(e.message).split('\n')[0].slice(0,160));return {err:String(e.message).split('\n')[0].slice(0,160)};}):p.evaluate(f,...a);
const frames=n=>ev(n=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}),n);
let LAST='';async function shot(name){LAST=name;await frames(4);const buf=await p.screenshot({type:'png'});fs.writeFileSync(OUTD+'/'+PFX+name+'.png',buf);return PNG.sync.read(buf);}
const calls=()=>ev(()=>{const R=__R;const one=(force)=>new Promise(res=>requestAnimationFrame(()=>{R.info.autoReset=false;R.info.reset();if(force)__SLICE.scene.traverse(o=>{if(o.isLight&&o.castShadow)o.shadow.needsUpdate=true;});requestAnimationFrame(()=>{const r={calls:R.info.render.calls,tris:R.info.render.triangles,geoms:R.info.memory.geometries,tex:R.info.memory.textures};R.info.autoReset=true;res(r);});}));
 const nudge=()=>new Promise(res=>requestAnimationFrame(()=>{const S=__SLICE.S,w=S.wpn[S.mode||'hand'];const m=w&&w.housing&&w.housing.mesh;if(!m){res(null);return;}m.position.x+=1e-4;m.updateMatrixWorld(true);R.info.autoReset=false;R.info.reset();requestAnimationFrame(()=>{const c=R.info.render.calls;R.info.autoReset=true;m.position.x-=1e-4;m.updateMatrixWorld(true);res(c);});}));
 return one(false).then(a=>one(true).then(b=>nudge().then(n=>({calls:a.calls,callsShadowRedraw:b.calls,callsOnChange:n,tris:a.tris,geoms:a.geoms,tex:a.tex}))));});
// note: renderer may render several passes (main + PiP); calls counts all in one frame
const layout=()=>ev(()=>{const vw=innerWidth,vh=innerHeight;const ids=['goal','bench','course','keys','tools','say','pipLens','pipScope','pipCam','hand','meter','focus','mpanel','ledger','hint','heroCard'];const out={};
 for(const id of ids){const e=document.getElementById(id);if(!e)continue;const cs=getComputedStyle(e);if(cs.display==='none'||+cs.opacity<0.05||cs.visibility==='hidden')continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;out[id]=[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)];}
 // lens children
 for(const sel of ['#pipLens .lab','#gauge']){const e=document.querySelector(sel);if(!e)continue;const cs=getComputedStyle(e.closest('.pip')||e);if(cs.display==='none')continue;const r=e.getBoundingClientRect();out[sel]=[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)];}
 const panels=Object.entries(out).filter(([k])=>!k.startsWith('#')&&k!=='focus');
 let cov=0,n=0;for(let y=0;y<vh;y+=8)for(let x=0;x<vw;x+=8){n++;if(panels.some(([,r])=>x>=r[0]&&x<r[2]&&y>=r[1]&&y<r[3]))cov++;}
 const ov=[];for(let i=0;i<panels.length;i++)for(let j=i+1;j<panels.length;j++){const a=panels[i][1],c=panels[j][1];const w=Math.min(a[2],c[2])-Math.max(a[0],c[0]),h=Math.min(a[3],c[3])-Math.max(a[1],c[1]);if(w>0&&h>0)ov.push(panels[i][0]+'×'+panels[j][0]+' '+w+'x'+h);}
 const offscreen=Object.entries(out).filter(([,r])=>r[0]<0||r[1]<0||r[2]>vw||r[3]>vh).map(([k,r])=>k+' '+r.join(','));
 return {rects:out,coveredPct:Math.round(cov/n*100),free3dPct:100-Math.round(cov/n*100),overlaps:ov,offscreen};});
const wbox=(path)=>ev((path)=>{const T=THREE,S=__SLICE.S;const g=path==='ship'?S.wpn.ship.group:path==='hero'?(__SLICE.heroTarget&&__SLICE.heroTarget()):S.wpn.hand.group;if(!g)return null;const b=new T.Box3().setFromObject(g);if(b.isEmpty())return null;const cam=path==='hero'?__SLICE.heroCam:__SLICE.camera,vw=innerWidth,vh=innerHeight;const pts=[];
 for(const X of [b.min.x,b.max.x])for(const Y of [b.min.y,b.max.y])for(const Z of [b.min.z,b.max.z]){const v=new T.Vector3(X,Y,Z).project(cam);pts.push([(v.x+1)/2*vw,(1-v.y)/2*vh]);}
 const xs=pts.map(p=>Math.max(0,Math.min(vw,p[0]))),ys=pts.map(p=>Math.max(0,Math.min(vh,p[1])));const wb=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(Math.round);
 const raw=pts.map(p=>p[0]);const clipped=Math.min(...raw)<0||Math.max(...raw)>vw||Math.min(...pts.map(p=>p[1]))<0||Math.max(...pts.map(p=>p[1]))>vh;
 return {box:wb,areaPct:+((wb[2]-wb[0])*(wb[3]-wb[1])/(vw*vh)*100).toFixed(1),widthPct:+((wb[2]-wb[0])/vw*100).toFixed(1),clipped};},path);
// weapon area by pixels of the final frame (the acceptance method): frame with the weapon vs the same frame with it hidden
async function pix(path,png){const hid=await ev((path)=>{const S=__SLICE.S;const g=path==='ship'?S.wpn.ship.group:path==='hero'?(__SLICE.heroTarget&&__SLICE.heroTarget()):S.wpn.hand.group;if(!g)return false;window.__pixG=g;g.visible=false;return true;},path);if(!hid)return null;
 await frames(4);const buf=await p.screenshot({type:'png'});fs.writeFileSync(OUTD+'/'+PFX+LAST+'_nogun.png',buf);const q=PNG.sync.read(buf);await ev(()=>{window.__pixG.visible=true;});await frames(4);
 const W=png.width,Hh=png.height;let n=0,x0=W,y0=Hh,x1=-1,y1=-1;const row=new Uint32Array(Hh),col=new Uint32Array(W);
 for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;const d=Math.max(Math.abs(png.data[i]-q.data[i]),Math.abs(png.data[i+1]-q.data[i+1]),Math.abs(png.data[i+2]-q.data[i+2]));if(d>24){n++;row[y]++;col[x]++;}}
 // rectangle by the 0.5% tails of the mask on each axis, so a stray changed pixel (a dust mote, a shadow edge) does not stretch it
 const cut=(a,tot)=>{let s=0,lo=0,hi=a.length-1;const t=tot*.005;for(let i=0;i<a.length;i++){s+=a[i];if(s>t){lo=i;break;}}s=0;for(let i=a.length-1;i>=0;i--){s+=a[i];if(s>t){hi=i;break;}}return [lo,hi];};
 {const mk=new PNG({width:W,height:Hh});for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;const d=Math.max(Math.abs(png.data[i]-q.data[i]),Math.abs(png.data[i+1]-q.data[i+1]),Math.abs(png.data[i+2]-q.data[i+2]));const v=d>24?255:0;mk.data[i]=mk.data[i+1]=mk.data[i+2]=v;mk.data[i+3]=255;}fs.writeFileSync(OUTD+'/'+PFX+LAST+'_mask.png',PNG.sync.write(mk));}
 const [ya,yb]=cut(row,n),[xa,xb]=cut(col,n);const rect=n?(xb-xa+1)*(yb-ya+1)/(W*Hh)*100:0;
 return {rectPct:+rect.toFixed(1),silPct:+(n/(W*Hh)*100).toFixed(1),rect:[xa,ya,xb,yb],widthPct:+((xb-xa+1)/W*100).toFixed(1)};}
// exploded view: pairwise overlap of part boxes (tags and rings left out) and the on-screen size of the number tags
const xcheck=()=>ev(()=>{const T=THREE,S=__SLICE.S,w=S.wpn.hand,cam=__SLICE.camera;const bx=[];const q=new T.Box3();
 for(const k in w.parts){const pt=w.parts[k];const b=new T.Box3();pt.mesh.updateMatrixWorld(true);pt.mesh.traverse(o=>{if(o.isMesh&&o.geometry&&!o.userData.tag&&!o.userData.ring){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);b.union(q);}});bx.push([k,b]);}
 const th=b=>{const v=b.getSize(new T.Vector3());return Math.min(v.x,v.y,v.z);};const ov=[],gaps=[];
 for(let i=0;i<bx.length;i++)for(let j=i+1;j<bx.length;j++){const a=bx[i][1],b=bx[j][1];if(a.intersectsBox(b))ov.push(bx[i][0]+'×'+bx[j][0]);else{const dx=Math.max(0,a.min.x-b.max.x,b.min.x-a.max.x),dy=Math.max(0,a.min.y-b.max.y,b.min.y-a.max.y),dz=Math.max(0,a.min.z-b.max.z,b.min.z-a.max.z);const gap=Math.max(dx,dy,dz);gaps.push(+(gap/Math.min(th(a),th(b))).toFixed(2));}}
 const tags=[];for(const k in w.parts){const t=w.parts[k]._tag;if(!t||!t.visible)continue;const p=t.getWorldPosition(new T.Vector3()).project(cam);tags.push([Math.round((p.x+1)/2*innerWidth),Math.round((1-p.y)/2*innerHeight)]);}
 const rep=__SLICE.explodeReport?__SLICE.explodeReport(w):null;const ns=[];for(const k in w.parts){const t=w.parts[k];if(t._tag&&t._tag.visible)ns.push(t._tagN);}
 return {parts:bx.length,overlaps:ov,minGapRatio:gaps.length?Math.min(...gaps):null,tags,axis:rep,numbers:ns};});
const xp=()=>SOFT?Promise.resolve(null):xpix({ev,frames,p,fs,OUTD,PFX,LAST});
const classify=()=>SOFT?Promise.resolve([]):ev(()=>{const T=THREE,S=__SLICE.S,cam=__SLICE.camera,sc=__SLICE.scene,rc=new T.Raycaster(),out=[];const g=S.wpn.hand.group;const inW=o=>{for(;o;o=o.parent)if(o===g)return true;return false;};
 for(let y=20;y<innerHeight;y+=20)for(let x=20;x<innerWidth;x+=20){rc.setFromCamera(new T.Vector2(x/innerWidth*2-1,-(y/innerHeight*2-1)),cam);const h=rc.intersectObjects(sc.children,true).find(h=>h.object.visible&&h.object.layers.test(cam.layers)&&!h.object.isPoints&&!h.object.isSprite&&h.object.material&&h.object.material.visible!==false&&!(h.object.material.transparent&&h.object.material.opacity<.1));
  if(!h)continue;let o=h.object;if(o.userData.batch)continue;const c=o.material.color?o.material.color.getHex():0;if(inW(o))out.push([x,y,'w']);else if(c===0x2c3530)out.push([x,y,'m']);}return out;});
function lumAt(png,pts,k){let n=0,s=0;for(const [x,y,c] of pts){if(c!==k)continue;const i=(y*png.width+x)*4;s+=.2126*png.data[i]+.7152*png.data[i+1]+.0722*png.data[i+2];n++;}return n?{mean:+(s/n).toFixed(1),n}:null;}
// pixel stats in a rect of a decoded png
function stats(png,r){let n=0,s=0,s2=0;const [x0,y0,x1,y1]=r.map(Math.round);for(let y=Math.max(0,y0);y<Math.min(png.height,y1);y++)for(let x=Math.max(0,x0);x<Math.min(png.width,x1);x++){const i=(y*png.width+x)*4;const l=.2126*png.data[i]+.7152*png.data[i+1]+.0722*png.data[i+2];n++;s+=l;s2+=l*l;}const m=s/n;return {mean:+m.toFixed(1),var:+(s2/n-m*m).toFixed(1),n};}
// project-mask luminance: weapon pixels vs mat pixels via id render is heavy; approximate with weapon box center region vs a mat region
await p.click('#go');await sleep(1200);
await ev(()=>{const G=__SLICE,S=G.S;const W=sc=>S.wpn[sc];
 window.H={make(mid,type,pp={},mat='steel',gi=1){if(S.mode)G.exitBench();if(S.hand.length>=5){G.benchAct('hand');G.exitBench();}G.takeBin(mat,gi);G.openMachine(mid);G.runMachine(mid,type,pp);const m=G.machines[mid];let t=0;while(m.job&&t<200){G.tick(.5);t+=.5;}const pt=m.out[m.out.length-1];if(!pt)return null;G.takeMachinePart(pt.uid);if(pt.kg>25){let k=0;while(G.crane.load||(G.crane.anim&&G.crane.anim.length)){G.tick(.25);if(++k>400)break;}}return pt;},
  std(sid){if(S.mode)G.exitBench();G.takeShelf(sid);return S.hand[S.hand.length-1].part;},
  heavy(sid){if(S.mode)G.exitBench();const n=S.tray.ship.length;G.takeHeavyStd(sid);let k=0;while(G.crane.load||(G.crane.anim&&G.crane.anim.length)){G.tick(.25);if(++k>400)break;}return S.tray.ship[n];},
  bench(sc){if(S.mode!==sc){if(S.mode)G.exitBench();G.benchAct(sc);}},
  put(pt,sock){G.benchClickTray(pt.uid);if(pt.type==='housing'&&!pt.std){G.tick(.5);return;}G.installTo(sock);let k=0;while((W(pt.scale).anim.length||G.crane.load||(G.crane.anim&&G.crane.anim.length))&&k++<400)G.tick(.1);G.tick(.1);},
  screws(pt){const r=pt.scale==='hand'?.9:.6;pt.screws.forEach((s,i)=>{if(s.state==='ok')return;G.torque(pt.uid,i,G.holdFor?G.holdFor(pt.scale,.87):.87/r);});G.tick(.2);},
  screwAll(sc){for(const k in W(sc).parts)H.screws(W(sc).parts[k]);},
  cable(a,b){G.portClick(a[0].uid,a[1]);G.portClick(b[0].uid,b[1]);},
  handW(){const t=S.hand[S.hand.length-1];return t&&t.kind==='weapon'?t.item:null;},
  shootKin(n=6){G.go(-13.3,3);for(let i=0;i<n;i++){G.aim(-38.6,1.4,3);G.press(null);G.tick(.05);G.release();G.tick(.35);if(!H.handW().ammo){G.reload();G.tick(1.6);}}},
  settle(){for(let i=0;i<40;i++)G.tick(1/30);}};
 const c=document.getElementById('all');c.checked=true;c.dispatchEvent(new Event('change'));G.tick(.5);});
const vr=await ev(()=>{const r=document.getElementById('view').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}});await p.mouse.move(vr.x,vr.y);
// ---------- scenarios ----------
if(want('entry')){await ev(()=>{__SLICE.go&&0;});await frames(10);await shot('entry_view');M.entry={calls:await calls(),layout:await layout()};}
// pistol
await ev(()=>{const G=__SLICE;window.P2={h:H.make('mill_s','housing',{size:1}),bar:H.make('lathe_s','barrel',{cal:1,len:.12}),act:H.make('mill_s','action',{kind:1}),mag:H.std('mag9')};H.bench('hand');H.put(P2.h);H.put(P2.bar,'barrel');H.put(P2.act,'action');H.put(P2.mag,'feed');H.screwAll('hand');H.settle();});
await frames(20);
if(want('pistol')){const png=await shot('l2_pistol_screwed');const wb=await wbox('hand');const lay=await layout();M.pistol={weapon:wb,pix:await pix('hand',png),layout:lay,calls:await calls()};{const pts=await classify();const w=lumAt(png,pts,'w'),m=lumAt(png,pts,'m');M.pistol.form={weapon:w,mat:m,darkerPct:w&&m?+((1-w.mean/m.mean)*100).toFixed(1):null};}
 // luminance: weapon box center 40% vs a mat strip below weapon
 if(wb){const [x0,y0,x1,y1]=wb.box,cx=(x0+x1)/2,cy=(y0+y1)/2,w=(x1-x0),h=(y1-y0);M.pistol.lumWeaponCenter=stats(png,[cx-w*.15,cy-h*.15,cx+w*.15,cy+h*.15]);}
}
if(want('lights')){const pts=(await classify()).filter(p=>p[2]==='m');const base=lumAt(await shot('lt_base'),pts,'m');const ls=await ev(()=>{const a=[];__SLICE.scene.traverse(o=>{if(o.isLight)a.push(o.type+'@'+o.position.toArray().map(v=>v.toFixed(1)).join(',')+' i'+o.intensity);});return a;});const res=[];
 for(let i=0;i<ls.length;i++){await ev(i=>{let k=0;__SLICE.scene.traverse(o=>{if(o.isLight){if(k===i){o.userData.i0=o.intensity;o.intensity=0;}k++;}});},i);await frames(3);const buf=await p.screenshot({type:'png'});const l=lumAt(PNG.sync.read(buf),pts,'m');res.push([ls[i],l&&+(base.mean-l.mean).toFixed(1)]);await ev(i=>{let k=0;__SLICE.scene.traverse(o=>{if(o.isLight){if(k===i)o.intensity=o.userData.i0;k++;}});},i);}
 const env=await ev(()=>{const sc=__SLICE.scene,e=sc.environment;sc.environment=null;return 1;});await frames(3);const le=lumAt(PNG.sync.read(await p.screenshot({type:'png'})),pts,'m');await ev(()=>{});
 M.lights={base:base.mean,drop:res.filter(r=>r[1]>2),noEnv:le&&le.mean,info:await ev(()=>({pcl:__R.physicallyCorrectLights,tm:__R.toneMapping,exp:__R.toneMappingExposure,out:__R.outputEncoding}))};}
if(want('torque')){await ev(()=>{const G=__SLICE,S=G.S;const pt=S.wpn.hand.parts.barrel;pt.screws[0].state='out';pt.screws[0].t=0;G.press(`screw:${pt.uid}:0`);for(let i=0;i<24;i++)G.tick(1/30);});await shot('torque_mid_amber');M.torque={layout:await layout()};await ev(()=>{const G=__SLICE;G.release();G.tick(.1);const pt=G.S.wpn.hand.parts.barrel;G.torque(pt.uid,0,G.holdFor?G.holdFor('hand',.87):.87/.9);H.settle();});}
if(want('exploded_pistol')){await ev(()=>{const G=__SLICE;G.toggleExplode&&G.toggleExplode();H.settle();});await frames(10);{const png=await shot('bench_exploded');M.exploded_pistol={weapon:await wbox('hand'),pix:await pix('hand',png),x:await xcheck(),layout:await layout()};M.exploded_pistol.xp=await xp();}await ev(()=>{const G=__SLICE;G.toggleExplode&&G.toggleExplode();H.settle();});}
// fire pistol at range
if(want('range')){await ev(()=>{const G=__SLICE;window.IT=G.takeOff();G.exitBench&&G.S.mode&&G.exitBench();H.shootKin(5);H.settle();});await frames(6);await shot('l2_range_after');M.range={layout:await layout()};}
else await ev(()=>{const G=__SLICE;window.IT=G.takeOff();if(G.S.mode)G.exitBench();});
// proof chamber
if(want('proof')){
 await ev(()=>{const G=__SLICE,S=G.S;G.go(-10.4,5.8);G.proofAct();if(G.standAtDesk)G.standAtDesk();H.settle();});
 await ev(()=>{const G=__SLICE;G.proofLook&&G.proofLook();});
 await frames(6);await shot('l7_proof_viewpoint');M.proofView={layout:await layout()};
 // fire: catch frames during the shot
 await ev(()=>{const G=__SLICE;G.proofFire();for(let i=0;i<4;i++)G.tick(1/30);});
 let best=null;for(let k=0;k<6;k++){await ev(()=>__SLICE.tick(1/30));const png=await shot('l7_proof_slowmo_pip_'+k);const lay=await layout();const r=lay.rects.pipCam;if(r){const st=stats(png,[r[0]+3,r[1]+3,r[2]-3,r[3]-3]);if(!best||st.var>best.var)best={...st,k};}}
 M.proofPip=best;await ev(()=>{const G=__SLICE;for(let i=0;i<200;i++)G.tick(1/30);G.proofAct();});
 await ev(()=>{const G=__SLICE;G.stampAct();for(let i=0;i<8;i++)G.tick(1/30);});await frames(4);{const png=await shot('l7_stamp');M.stamp={layout:await layout(),hero:await wbox('hero'),heroPix:await pix('hero',png)};}
 await ev(()=>{const G=__SLICE;for(let i=0;i<120;i++)G.tick(1/30);});
}
// kinetic carbine with scope, the critique's l3_carbine_bench pose
if(want('carbine')){await ev(()=>{const G=__SLICE,S=G.S;G.returnHand&&S.hand.length&&G.returnHand();const h=H.make('mill_s','housing',{size:2}),bar=H.make('lathe_s','barrel',{cal:0,len:.5}),act=H.make('mill_s','action',{kind:2}),st=H.make('mill_s','stock',{len:.28}),br=H.make('lathe_s','brake',{ports:4}),mag=H.std('mag57'),sc=H.std('scope');H.bench('hand');if(S.wpn.hand.housing)G.quickStrip&&G.quickStrip();H.put(h);H.put(bar,'barrel');H.put(act,'action');H.put(mag,'feed');H.put(st,'stock');H.put(br,'muzzle');H.put(sc,'optic');H.screwAll('hand');H.settle();});
 await frames(20);const png=await shot('l3_carbine_bench');M.carbine={yawProbe:await ev(()=>{const G=__SLICE,BV=G.BV,w=G.S.wpn.hand,pts=G.weaponPts(w),keep=BV.yaw;const r={yaw:BV.yaw,yawT:BV.yawT,user:BV.yawUser,key:BV.yawKey,a:{}};for(const y of [0,.4,.55,-.55]){BV.yaw=y;r.a[y]=G.freeZones().map(q=>{const g=G.fitPoints(pts,G.camDir(),(q.x1-q.x0)/q.W*.99,(q.y1-q.y0)/q.H*.92,q.W/q.H,34);return g&&+g.a.toFixed(3);});}BV.yaw=keep;return r;}),weapon:await wbox('hand'),pix:await pix('hand',png),layout:await layout(),calls:await calls()};
 await ev(()=>{const G=__SLICE;G.toggleExplode&&G.toggleExplode();H.settle();});await frames(10);const pe=await shot('l3_kcarbine_exploded');M.exploded_kcarbine={pix:await pix('hand',pe),layout:await layout(),x:await xcheck()};M.exploded_kcarbine.xp=await xp();
 await ev(()=>{const G=__SLICE;G.toggleExplode&&G.toggleExplode();H.settle();if(G.S.mode)G.exitBench();});}
// laser carbine with cables
if(want('laser')){await ev(()=>{const G=__SLICE,S=G.S;G.returnHand&&S.hand.length&&G.returnHand();
 const h2=H.make('mill_s','housing',{size:2}),em=H.make('wind_s','emitter',{turns:6},'copper'),co=H.make('mill_s','cooler',{fins:8},'copper'),lg=H.make('wind_s','logic',{},'copper'),cell=H.std('cell');
 H.bench('hand');if(S.wpn.hand.housing)G.quickStrip&&G.quickStrip();H.put(h2);H.put(em,'barrel');H.put(co,'cool');H.put(lg,'logic');H.put(cell,'power');H.screwAll('hand');
 H.cable([cell,'pout'],[em,'pin']);H.cable([S.wpn.hand.housing,'trig'],[lg,'sin']);H.cable([lg,'sout'],[em,'sig']);H.cable([em,'hout'],[co,'hin']);H.settle();});
 await frames(20);const pngL=await shot('l4_laser_cables');M.laser={weapon:await wbox('hand'),pix:await pix('hand',pngL),layout:await layout(),calls:await calls()};
 await ev(()=>{const G=__SLICE;G.toggleExplode&&G.toggleExplode();H.settle();});await frames(10);const pngE=await shot('l3_carbine_exploded');M.exploded_carbine={weapon:await wbox('hand'),pix:await pix('hand',pngE),x:await xcheck(),layout:await layout()};M.exploded_carbine.xp=await xp();
 await ev(()=>{const G=__SLICE;G.toggleExplode&&G.toggleExplode();H.settle();});
 if(await ev(()=>!!__SLICE.hoverChain)){await ev(()=>{__SLICE.hoverChain('power');H.settle();});await frames(4);await shot('l4_chain_hover');M.hover={layout:await layout()};await ev(()=>{__SLICE.hoverChain(null);});}
}
if(want('herolaser')){M.herolaser=await ev(()=>{const G=__SLICE,S=G.S;const it=G.takeOff();if(S.mode)G.exitBench();if(!it)return 'no item';window.HIT=it;it.stamp=it.stamp||'СТ-К-TEST';G.HERO.wait=.2;G.HERO.next=it;let err=null;try{for(let i=0;i<20;i++)G.tick(1/30);}catch(e){err=e.message+' '+(e.stack||'').split('\n').slice(0,4).join(' | ');}return {on:!!G.HERO.it,obj:!!G.HERO.obj,err};});
 await frames(30);const png=await shot('herolaser');M.herolaserPix=await pix('hero',png);}
// the acceptance's case: three stamps in a row, each hero must show within 3.2 s of real time on a slow renderer
if(want('heroprobe')){M.heroprobe=await ev(()=>{const G=__SLICE,T=THREE;const it=window.HIT||window.IT||G.takeOff();const r={};let t=performance.now();const o=it.group.clone(true);r.clone=performance.now()-t;t=performance.now();let n=0;o.traverse(()=>n++);r.nodes=n;new T.Box3().setFromObject(o);r.box=performance.now()-t;t=performance.now();const pts=G.weaponPts(null,o);r.pts=pts.length;r.wp=performance.now()-t;t=performance.now();const el=document.getElementById('heroCard');el.innerHTML='<div>x</div>';el.classList.add('show');el.parentElement.classList.add('heroon');void el.offsetWidth;r.card=performance.now()-t;el.classList.remove('show');el.parentElement.classList.remove('heroon');return r;});}
if(want('hero3')){M.hero3=[];M.hero3dbg=[];M.frameMs=await ev(()=>new Promise(r=>{const t0=performance.now();let k=0;const f=()=>{if(++k>=5)r(Math.round((performance.now()-t0)/5));else requestAnimationFrame(f);};requestAnimationFrame(f);}));for(let k=0;k<3;k++){await ev(()=>{const G=__SLICE;if(G.HERO.it)G.heroEnd();const it=window.HIT||window.IT||G.takeOff();if(!window.__hook){window.__hook=1;let ov=G.HERO.obj;let nx=G.HERO.next;Object.defineProperty(G.HERO,'next',{get:()=>nx,set:v=>{nx=v;if(!v&&window.__h0)window.__take=Math.round(performance.now()-window.__h0);},configurable:true});Object.defineProperty(G.HERO,'obj',{get:()=>ov,set:v=>{ov=v;if(v)window.__set=Math.round(performance.now()-window.__h0);},configurable:true});}window.__set=null;window.__take=null;window.__hs=null;window.__h0=performance.now();G.HERO.wait=.2;G.HERO.at=performance.now()+200;G.HERO.next=it;
  // the time is taken inside the page, at the first frame that has the hero on: polling from outside stalls a slow renderer
  const w=()=>{if(G.HERO.it&&G.HERO.obj)window.__hs=Math.round(performance.now()-window.__h0);else requestAnimationFrame(w);};requestAnimationFrame(w);});
 let ms=null;for(let t=0;t<40&&ms==null;t++){await sleep(500);ms=await ev(()=>window.__hs);}
 M.hero3dbg.push(await ev(()=>({take:window.__take,set:window.__set})));M.hero3.push(ms);if(k===2&&ms!=null){await shot('hero3_third');}await ev(()=>{const G=__SLICE;if(G.HERO.it)G.heroEnd();});}}
if(want('ship')){await ev(()=>{const G=__SLICE,S=G.S;if(S.mode)G.exitBench();if(S.hand.length)G.returnHand();const hs=H.make('lathe_b','housing',{size:1}),br=H.make('lathe_b','barrel',{cal:1,len:2.6}),ac=H.make('lathe_b','action',{kind:1});const fd=H.heavy('belt');H.bench('ship');H.put(hs);H.put(br,'barrel');H.put(ac,'action');H.put(fd,'feed');H.screwAll('ship');H.settle();});
 await frames(10);const pngS=await shot('l8_cradle_assembled');M.ship={weapon:await wbox('ship'),pix:await pix('ship',pngS),layout:await layout(),calls:await calls()};}
if(want('mem')){const geo=()=>ev(()=>__R.info.memory.geometries);
 await ev(()=>{const G=__SLICE,S=G.S;G.returnHand&&S.hand.length&&G.returnHand();
  const h2=H.make('mill_s','housing',{size:2}),em=H.make('wind_s','emitter',{turns:6},'copper'),co=H.make('mill_s','cooler',{fins:8},'copper'),lg=H.make('wind_s','logic',{},'copper'),cell=H.std('cell');
  H.bench('hand');if(S.wpn.hand.housing)G.quickStrip&&G.quickStrip();H.put(h2);H.put(em,'barrel');H.put(co,'cool');H.put(lg,'logic');H.put(cell,'power');H.screwAll('hand');
  H.cable([cell,'pout'],[em,'pin']);H.cable([S.wpn.hand.housing,'trig'],[lg,'sin']);H.cable([lg,'sout'],[em,'sig']);H.cable([em,'hout'],[co,'hin']);H.settle();});
 await frames(6);const g0=await geo();
 for(let k=0;k<5;k++){await ev(()=>{const G=__SLICE;for(let i=0;i<10;i++)G.rebuildCables(G.S.wpn.hand);});await frames(3);}
 const g1=await geo();
 await ev(()=>{const G=__SLICE,S=G.S;const hs=H.make('mill_s','housing',{size:1}),br=H.make('lathe_s','barrel',{cal:1,len:.12}),ac=H.make('mill_s','action',{kind:1}),mg=H.std('mag9');
  H.bench('hand');if(S.wpn.hand.housing)G.quickStrip&&G.quickStrip();H.put(hs);H.put(br,'barrel');H.put(ac,'action');H.put(mg,'feed');H.screwAll('hand');H.settle();window.IT=G.takeOff();if(S.mode)G.exitBench();});
 await frames(6);const g1b=await geo();
 let g150=0;for(let k=0;k<20;k++){await ev(()=>{H.shootKin(10);});await frames(2);if(k===9){await ev(()=>H.settle());await frames(6);g150=await geo();}}
 await ev(()=>H.settle());await frames(6);const g2=await geo();
 const shots=await ev(()=>__SLICE.S.range&&__SLICE.S.range.shots);
 M.mem={geomsBefore:g0,afterCables50:g1,pistolBuilt:g1b,after200shots:g2,shotsGrowth:g2-g1b,after100shots:g150,growth100to200:g2-g150,cableGrowth:g1-g0,rangeShots:shots,ammo:await ev(()=>IT&&IT.ammo)};}
if(want('bdown')){M.bdown=await ev(()=>new Promise(res=>{const R=__R,G=__SLICE,S=G.S,sc=G.scene,cam=G.camera;const g=S.wpn.hand.group;
 const fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));const cnt={};const inW=o=>{for(;o;o=o.parent)if(o===g)return true;return false;};
 sc.traverseVisible(o=>{if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite)||!o.layers.test(cam.layers))return;if(o.isSprite?!fr.intersectsSprite(o):!fr.intersectsObject(o))return;let top=o;while(top.parent&&top.parent!==sc)top=top.parent;const why=o.parent!==sc?(G.BATCH.buckets.some(b=>!b.mesh&&b.list.includes(o))?'dissolved':'nb'):'';let k=inW(o)?'weapon:'+(o.isSprite?'sprite':o.geometry.type):o.userData.batch?'batch':(o.parent&&o.parent!==sc?'group['+(top.name||top.type)+'@'+top.position.x.toFixed(1)+','+top.position.z.toFixed(1)+']'+why+':':'solo:')+o.type+':'+(o.material.type||'')+(o.material.transparent?'/tr':'')+(o.material.map?'/map':'');cnt[k]=(cnt[k]||0)+1;});
 let cast=0;sc.traverseVisible(o=>{if(o.isMesh&&o.castShadow&&o.layers.test(cam.layers))cast++;});
 requestAnimationFrame(()=>{R.info.autoReset=false;R.info.reset();requestAnimationFrame(()=>{const all=R.info.render.calls;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=false;R.info.reset();requestAnimationFrame(()=>{const noSh=R.info.render.calls;R.info.autoReset=true;res({all,noShadowFrame:noSh,casters:cast,cnt:Object.entries(cnt).sort((a,b)=>b[1]-a[1])});});});});}));}
M.callsFrames=1;M.log=log.slice(0,40);fs.writeFileSync(OUTD+'/'+PFX+'metrics.json',JSON.stringify(M,null,1));
const brief=JSON.parse(JSON.stringify(M));for(const k in brief)if(brief[k]&&brief[k].layout){brief[k].layout={free3d:brief[k].layout.free3dPct,overlaps:brief[k].layout.overlaps,offscreen:brief[k].layout.offscreen};}
console.log(JSON.stringify(brief,null,0));await b.close();})().catch(e=>{console.error('ERR',e);process.exit(1);});
