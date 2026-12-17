// node table.js [only] : every model and the longest builds on the turn table; turns it both ways detent by detent through
// the real controls, and at every frame checks, independently of the game's own box test, that no point of the weapon
// (a 1 cm lattice on every part's box; 4 cm at the cradle) is inside any console mesh. Prints the arc each weapon gets.
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');
const CASES=[['hand','m0'],['hand','m1'],['hand','m2'],['hand','m3'],['hand','m4'],['hand','m5'],['hand','railc'],['hand','sniper'],['hand','hmax'],['ship','s0'],['ship','s1'],['ship','s2'],['ship','cannon'],['ship','big']];
const only=process.argv[2];
(async()=>{const PORT=8767,s=await serve(PORT);const {b}=await launch();let bad=0;
 for(const [sc,k] of CASES.filter(c=>!only||c[1]===only||c[0]===only)){const p=await b.newPage({viewport:{width:1920,height:1080}});await open(p,PORT);await p.click('#go');await sleep(400);await p.evaluate(helpers);
  const t0=Date.now();const r=await p.evaluate(([sc,k])=>{const T=THREE,G=__SLICE,S=G.S;S.allOpen=true;
   const settle=n=>{for(let i=0;i<n;i++)G.tick(1/30);};
   if(sc==='hand'){if(k[0]==='m'){H.bench('hand');G.standAct(+k[1]);settle(60);}else if(k==='railc')H.railc();else if(k==='hmax'){const h=H.make('mill_s','housing',{size:3}),br=H.make('lathe_s','barrel',{cal:2,len:1.1}),ac=H.make('mill_s','action',{kind:0}),st=H.make('mill_s','stock',{len:.36});H.bench('hand');H.put(h);H.put(br,'barrel');H.put(ac,'action');H.put(st,'stock');settle(30);}else H.role('sniper');}
   else{if(k[0]==='s'){H.bench('ship');G.shipStandAct(+k[1]);let n=0;while((G.crane.load||(G.crane.anim&&G.crane.anim.length))&&n++<600)G.tick(.1);settle(60);}
    else if(k==='cannon')H.cannon();else{const hs=H.make('lathe_b','housing',{size:3}),br=H.make('lathe_b','barrel',{cal:2,len:4.4}),ac=H.make('lathe_b','action',{kind:1});H.bench('ship');H.put(hs);H.put(br,'barrel');H.put(ac,'action');settle(30);}}
   if(S.mode!==sc)H.bench(sc);settle(20);const w=S.wpn[sc];if(!w.housing)return {err:'no weapon '+k};
   const head=w.group.parent.parent.parent,step=sc==='hand'?.01:.05;
   // independent obstacle list: what is visible near the axis, but the weapon, the table, the vise post, the arms
   const skip=new Set();head.traverse(o=>skip.add(o));G.ARMS.list.forEach(a=>a.g.traverse(o=>skip.add(o)));const merged=new Set(G.BATCH.buckets.map(b=>b.mesh));
   const ax=head.getWorldPosition(new T.Vector3()),obs=[];G.scene.updateMatrixWorld();
   G.scene.traverse(o=>{if(!o.isMesh||skip.has(o)||merged.has(o)||o.isInstancedMesh||!o.geometry||!o.geometry.attributes.position)return;const m=o.material;if(!m||m.visible===false||(m.transparent&&m.opacity<.6))return;for(let a=o;a;a=a.parent)if(!a.visible)return;
    if(sc==='hand'&&o.geometry.type==='CylinderGeometry'&&Math.hypot(o.getWorldPosition(new T.Vector3()).x-ax.x,o.getWorldPosition(new T.Vector3()).z-ax.z)<.01&&o.getWorldPosition(new T.Vector3()).y<ax.y)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const wb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld),sz=wb.getSize(new T.Vector3());if(Math.max(sz.x,sz.z)>9||wb.distanceToPoint(ax)>8)return;obs.push({o,inv:new T.Matrix4(),bb:o.geometry.boundingBox});});
   obs.forEach(q=>q.inv.copy(q.o.matrixWorld).invert());
   // the weapon's lattice in its own parts' frames
   const lat=[];w.group.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||!o.visible||(o.material&&o.material.visible===false))return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox,n=[0,1,2].map(i=>Math.max(1,Math.ceil((bb.max.getComponent(i)-bb.min.getComponent(i))/step))),pts=[];
    for(let i=0;i<=n[0];i++)for(let j=0;j<=n[1];j++)for(let l=0;l<=n[2];l++){if(i&&i<n[0]&&j&&j<n[1]&&l&&l<n[2])continue;pts.push(new T.Vector3(bb.min.x+(bb.max.x-bb.min.x)*i/n[0],bb.min.y+(bb.max.y-bb.min.y)*j/n[1],bb.min.z+(bb.max.z-bb.min.z)*l/n[2]));}lat.push({o,pts});});
   obs.forEach(q=>{q.wb=q.bb.clone().applyMatrix4(q.o.matrixWorld);});
   const check=()=>{w.group.updateMatrixWorld(true);const mg=new Set(G.BATCH.buckets.map(b=>b.mesh));const v=new T.Vector3(),q=new T.Vector3(),pb=new T.Box3();for(const L of lat){pb.copy(L.o.geometry.boundingBox).applyMatrix4(L.o.matrixWorld);const near=obs.filter(O=>!mg.has(O.o)&&O.wb.intersectsBox(pb));if(!near.length)continue;for(const p of L.pts){q.copy(p).applyMatrix4(L.o.matrixWorld);for(const O of near){if(!O.wb.containsPoint(q))continue;v.copy(q).applyMatrix4(O.inv);if(O.bb.containsPoint(v))return O.o;}}}return null;};
   const nm=o=>{const z=o.geometry.boundingBox.getSize(new T.Vector3());return o.geometry.type.replace('Geometry','')+'['+z.toArray().map(x=>x.toFixed(2)).join('x')+']@'+o.getWorldPosition(new T.Vector3()).toArray().map(x=>x.toFixed(2)).join(',');};
   const hits=[];let frames=0;const TAU=Math.PI*2,near0=()=>{const m=((G.BV.swivel%TAU)+TAU)%TAU;return Math.min(m,TAU-m)<1e-6;};
   const watch=(tag)=>{for(let f=0;f<40;f++){G.tick(1/30);frames++;if([2,4,6,9,13,20,39].includes(f)){const h=check();if(h)hits.push(tag+(head.rotation.y*180/Math.PI).toFixed(0)+'°:'+nm(h));}}};
   const run=(dir)=>{let n=0;for(let i=0;i<24;i++){const L0=G.TABLE.log.length;G.swivel(dir);const e=G.TABLE.log[G.TABLE.log.length-1];watch('');if(G.TABLE.log.length===L0||!e.ok)break;n++;}
    for(let g=0;g<30&&!near0();g++){const m=((G.BV.swivel%TAU)+TAU)%TAU;G.swivel(m<Math.PI?-1:1);watch('back ');}
    return n*15*dir;};
   const rest=check();const L=run(1),R=run(-1);const bb=new T.Box3().setFromObject(w.group),sz=bb.getSize(new T.Vector3());
   const stops=G.TABLE.log.filter(x=>!x.ok).map(x=>x.why);const lifts=Math.max(0,...G.TABLE.log.filter(x=>x.ok).map(x=>x.lift||0));
   const log=G.TABLE.log.map(x=>(x.a*180/Math.PI).toFixed(0)+(x.ok?x.mode[0]+(x.lift?'^'+x.lift:''):'X'+x.why)).join(' ');
   return {log,k,name:w.housing.name,len:Math.max(sz.x,sz.z).toFixed(2),rest:rest?nm(rest):null,L,R,lift:lifts,stops:[...new Set(stops)],hits:hits.slice(0,4),nh:hits.length,frames,home:near0()&&Math.abs(Math.sin(head.rotation.y))<.01};},[sc,k]);
  if(r.err){console.log(sc,k,'ERROR',r.err);bad++;}else{const ok=!r.nh&&!r.rest&&r.home;if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'} ${sc} ${k.padEnd(6)} len ${r.len} m  arc +${r.L}° / ${r.R}°  lift ${r.lift} m  stops: ${r.stops.join(', ')||'none'}${r.rest?'  REST HIT '+r.rest:''}${r.nh?'  HITS '+r.nh+': '+r.hits.join(' | '):''}${r.home?'':'  NOT HOME'}  ${((Date.now()-t0)/1000).toFixed(0)} s`);if(!ok||process.env.LOG)console.log('   log:',r.log);}
  await p.close();}
 await b.close();s.close();process.exit(bad?1:0);})().catch(e=>{console.error(e);process.exit(1);});
