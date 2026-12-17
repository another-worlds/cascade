// node armsweep.js : the arms of both benches during a model's full strip and its undo: does any arm (column, boom,
// gripper) pass through the console, the rack or the weapon? Box test (the game's SAT) every 3rd frame, contact up to
// 5 mm (20 mm at the cradle) allowed: a touch, not a pass-through; prints the worst.
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');const PORT=8768;
(async()=>{const s=await serve(PORT);const {b}=await launch();let bad=0;
 for(const sc of (process.argv[2]?process.argv[2].split(','):['hand','ship','shipbuild'])){const p=await b.newPage({viewport:{width:1920,height:1080}});await open(p,PORT);await p.click('#go');await sleep(400);await p.evaluate(helpers);
  const r=await p.evaluate((sc)=>{const T=THREE,G=__SLICE,S=G.S;S.allOpen=true;const settle=n=>{for(let i=0;i<n;i++)G.tick(1/30);};
   if(sc==='hand'){H.bench('hand');G.standAct(2);settle(60);}else if(sc==='shipbuild'){}else{H.bench('ship');G.shipStandAct(2);let n=0;while((G.crane.load||(G.crane.anim&&G.crane.anim.length))&&n++<600)G.tick(.1);settle(60);}
   const w=S.wpn[sc==='shipbuild'?'ship':sc];
   const armMeshes=a=>[a.col,a.bo,a.bi,a.f1,a.f2];
   const nm=o=>{const z=o.geometry.boundingBox.getSize(new T.Vector3());let tag='';for(let q=o;q;q=q.parent){if(q===G.CRB.rack||q===G.BENCH.rack){tag='rack';break;}if(q===G.CRB.backdrop||q===G.BENCH.backdrop){tag='backdrop';break;}if(q===w.group){tag='weapon';break;}}if(!tag&&o.geometry.type==='BufferGeometry'){const ch=[];for(let q=o.parent;q&&ch.length<4;q=q.parent)ch.push(q.name||q.type+(q.userData&&Object.keys(q.userData).length?JSON.stringify(q.userData).slice(0,40):''));tag='Buffer('+o.material.type+' '+(o.material.color?o.material.color.getHexString():'')+' op'+o.material.opacity+' <'+ch.join('<')+')';}return (tag||o.geometry.type.replace('Geometry',''))+'['+z.toArray().map(x=>x.toFixed(2)).join('x')+']@'+o.getWorldPosition(new T.Vector3()).toArray().map(x=>x.toFixed(2)).join(',');};
   const stats={frames:0,hits:0,worst:{},reach:0,maxOut:0};
   const check=()=>{G.scene.updateMatrixWorld();const live=G.ARMS.list.filter(a=>a.state!=='idle'&&a.sc===(sc==='hand'?'hand':'ship'));stats.maxOut=Math.max(stats.maxOut,live.length);if(!live.length)return;
    const merged=new Set(G.BATCH.buckets.map(b=>b.mesh));const skip=new Set();G.ARMS.list.forEach(a=>a.g.traverse(o=>skip.add(o)));const held=new Set();live.forEach(a=>{const pt=a.pt||a.wasPt;if(pt)pt.mesh.traverse(o=>held.add(o));});
    const obs=[];G.scene.traverse(o=>{if(!o.isMesh||skip.has(o)||held.has(o)||merged.has(o)||o.isInstancedMesh||!o.geometry||!o.geometry.attributes.position)return;const m=o.material;if(!m||m.visible===false||(m.transparent&&m.opacity<.6))return;for(let q=o;q;q=q.parent)if(!q.visible)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const wb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);const sz=wb.getSize(new T.Vector3());if(Math.max(sz.x,sz.z)>9)return;obs.push({o,wb,B:G.obbOf?G.obbOf(o,null,0):null});});
    for(const a of live){const tip=a.wr.getWorldPosition(new T.Vector3()),rc=Math.hypot(tip.x-a.hole.x,tip.z-a.hole.z);if(rc>stats.reach){stats.reach=rc;const pt=a.pt||a.wasPt;stats.far=a.state+' '+a.why+' '+(pt?pt.name+' @'+pt.mesh.getWorldPosition(new T.Vector3()).toArray().map(x=>x.toFixed(2)):'')+' hole '+a.hole.x.toFixed(2)+','+a.hole.z.toFixed(2);}
     const base=new T.Vector3(a.hole.x,(sc!=='hand'?0:.92)-.005,a.hole.z);
     for(const m of armMeshes(a)){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();const A=G.obbOf(m,null,-.005*(sc!=='hand'?4:1)),ab=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      for(const O of obs){if(!O.wb.intersectsBox(ab)||O.wb.containsPoint(base))continue;if(G.obbHit(A,O.B)){stats.hits++;const k=a.state+' '+(m===a.col?'col':m===a.f1||m===a.f2?'grip':'boom')+' × '+nm(O.o);stats.worst[k]=(stats.worst[k]||0)+1;}}}}};
   const run=(n)=>{for(let i=0;i<n;i++){G.tick(1/30);stats.frames++;if(i%3===0)check();}};
   let parts=0,back=0,scn='';
   if(sc==='shipbuild'){scn='own S1 build';const wait=()=>{let k=0;while((G.crane.load||(G.crane.anim&&G.crane.anim.length))&&k++<600)run(3);};
    const hs=H.make('lathe_b','housing',{size:1}),br=H.make('lathe_b','barrel',{cal:1,len:2.6}),ac=H.make('lathe_b','action',{kind:1}),fd=H.heavy('belt');H.bench('ship');
    for(const [pt,sock] of [[hs,null],[br,'barrel'],[ac,'action'],[fd,'feed']]){G.benchClickTray(pt.uid);run(45);if(sock)G.installTo(sock);run(60);wait();run(30);}
    for(const k in w.parts){const pt=w.parts[k];pt.screws.forEach((sc0,i)=>{if(sc0.state==='ok')return;G.torque(pt.uid,i,G.holdFor('ship',.87));run(20);});}run(30);G.toggleExplode();run(90);G.toggleExplode();run(60);back=Object.keys(w.parts).length;}
   else{scn='strip + undo';G.stripModel(true);run(30*40);parts=Object.keys(w.parts).length;G.revertBuild();run(30*50);back=Object.keys(w.parts).length;}
   stats.scn=scn;const top=Object.entries(stats.worst).sort((a,b)=>b[1]-a[1]).slice(0,8);return {sc,parts,back,frames:stats.frames,hits:stats.hits,reach:stats.reach.toFixed(2),far:stats.far,maxOut:stats.maxOut,top};},sc);
  const ok=!r.hits;if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'} arms ${r.sc}: ${r.parts} parts left, ${r.back} in place at the end; ${r.frames} frames, up to ${r.maxOut} arms out, longest reach ${r.reach} m (${r.far||'-'}), arm-through-something samples: ${r.hits}`);for(const [k,v] of r.top)console.log('   '+v+'× '+k);
  await p.close();}
 await b.close();s.close();process.exit(bad?1:0);})().catch(e=>{console.error(e);process.exit(1);});
