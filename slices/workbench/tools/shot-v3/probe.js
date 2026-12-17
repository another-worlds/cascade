const {launch,sleep}=require('./lib');const fs=require('fs');
const VALS=(process.argv[2]||'19,9').split(',').map(Number);
(async()=>{const b=await launch();const p=await b.newPage();p.setDefaultTimeout(900000);p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://127.0.0.1:8765/weapons/v3/page/index.html',{waitUntil:'load'});await p.waitForFunction(()=>window.__SLICE,{timeout:120000});await p.click('#go');await sleep(800);
await p.evaluate(()=>{const G=__SLICE,S=G.S;const c=document.getElementById('all');c.checked=true;c.dispatchEvent(new Event('change'));G.tick(.5);
 const mk=(mid,type,pp,mat='steel')=>{if(S.mode)G.exitBench();G.takeBin(mat,1);G.openMachine(mid);G.runMachine(mid,type,pp);const m=G.machines[mid];let t=0;while(m.job&&t<200){G.tick(.5);t+=.5;}const pt=m.out[m.out.length-1];G.takeMachinePart(pt.uid);return pt;};
 const h=mk('mill_s','housing',{size:1}),bar=mk('lathe_s','barrel',{cal:1,len:.12}),act=mk('mill_s','action',{kind:1});if(S.mode)G.exitBench();G.takeShelf('mag9');const mag=S.hand[S.hand.length-1].part;
 G.benchAct('hand');const put=(pt,s)=>{G.benchClickTray(pt.uid);if(!s){G.tick(.5);return;}G.installTo(s);for(let k=0;k<40;k++)G.tick(.1);};put(h);put(bar,'barrel');put(act,'action');put(mag,'feed');
 for(const k in S.wpn.hand.parts){const pt=S.wpn.hand.parts[k];pt.screws.forEach((s,i)=>{if(s.state!=='ok')G.torque(pt.uid,i,G.holdFor(pt.scale,.87));});}
 for(let i=0;i<40;i++)G.tick(1/30);});
const r=await p.evaluate(()=>{const G=__SLICE,T=THREE,out=[];for(const [x,y] of [[1300,700],[600,850],[1450,450],[400,600]]){const rc=new T.Raycaster();rc.setFromCamera(new T.Vector2(x/innerWidth*2-1,-(y/innerHeight)*2+1),G.camera);const h=rc.intersectObjects(G.scene.children,true).find(h=>h.object.visible&&h.object.layers.mask===1&&h.object.type!=='Points'&&h.object.material.visible!==false&&h.object.material.opacity>0.05);out.push(h?[x,y,h.object.type,h.object.material.color&&h.object.material.color.getHexString(),JSON.stringify(h.object.geometry.parameters),h.distance.toFixed(2),!!h.object.material.map,h.object.material.type,h.object.parent.type,h.object.getWorldPosition(new T.Vector3()).toArray().map(v=>v.toFixed(2)).join(',')]:[x,y,'none']);}return out;});console.log(JSON.stringify(r));
await b.close();})().catch(e=>{console.error(e);process.exit(1)});
