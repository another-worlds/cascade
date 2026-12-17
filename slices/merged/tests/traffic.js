// runs the full flow and watches the escort, the story and the traffic
const vm=require('vm'); const ctx=require('./ctx.js'); const s=ctx.__slice; const E=c=>({ESCORT:s.ESCORT,STORY:s.STORY,SHIP:s.SHIP,PORT_AT:s.PORT_AT,TRAF:s.TRAF,trafficTick:s.trafficTick,scene:s.scene,VIBE:s.VIBE})[c];
const ESCORT=E('ESCORT'), STORY=E('STORY'), SHIP=E('SHIP'), S=s.S;
const st={joinT:null, corMin:1e9, corMax:0, corN:0, leftOut:null, leftBack:null, engaged:false, err:0, legs:[]};
const orig=s.tick;
s.tick=dt=>{ orig(dt); const now=s.now();
  if(ESCORT.leg && st.joinT===null) st.joinT=now;
  if(ESCORT.leg && !st.legs.includes(ESCORT.leg)) st.legs.push(ESCORT.leg);
  if(ESCORT.list.some(e=>e.st==='engage')) st.engaged=true;
  if(S.cor && S.cor.ph==='travel' && ESCORT.leg && ESCORT.list.every(e=>e.st==='form')) for(const e of ESCORT.list){ const d=e.pos.distanceTo(SHIP.position); st.corMin=Math.min(st.corMin,d); st.corMax=Math.max(st.corMax,d); st.corN++; }
  if(ESCORT.done.out && st.leftOut===null) st.leftOut={t:now, dPort:SHIP.position.distanceTo(E('PORT_AT')), dHub:SHIP.position.distanceTo({x:0,y:9,z:0}), inter:!!S.interdict};
  if(S.interdict && st.interAt===undefined) st.interAt=SHIP.position.distanceTo({x:0,y:9,z:0});
  if(ESCORT.done.back && st.leftBack===null) st.leftBack={t:now};
};
const log=console.log; console.log=()=>{}; process.argv[2]='first'; require('./flow.js'); console.log=log;
const fails=[]; const ok=(c,m)=>{ if(!c) fails.push(m); console.log((c?'ok   ':'FAIL ')+m); };
ok(S.ended,'flow ended');
ok(st.joinT!==null && st.legs.join()==='out,back','escort joined both legs: '+st.legs.join());
ok(st.corN>100 && st.corMin>=40 && st.corMax<=200,`escort in formation during corridor: ${st.corMin.toFixed(1)}..${st.corMax.toFixed(1)} m over ${st.corN} samples`);
// wave 1: «Сокол» is the station's patrol; it turns back at the patrol border, the pirates strike past it (DECISIONS.md)
ok(!st.engaged,'escort did not fight the pirates (they strike past its patrol border)');
ok(st.leftOut && Math.abs(st.leftOut.dHub-6000)<700 && !st.leftOut.inter,'escort turned back at the patrol border, '+(st.leftOut&&st.leftOut.dHub.toFixed(0))+' m from СТ-400');
ok(st.interAt===undefined || st.interAt>6000,'the interception came past the border: '+(st.interAt===undefined?'none':st.interAt.toFixed(0)+' m'));
ok(st.leftBack,'escort left on arrival at the hub');
// wait for the leavers to be gone
for(let i=0;i<60*16;i++) orig(1/60);
ok(ESCORT.list.every(e=>e.st==='off'),'escort despawned after peel-off');
const want=['order','assigned','join','jump','border','ambush','clear','portIn','water','home','homeIn'];
const ord=STORY.order.filter(x=>want.includes(x));
ok(JSON.stringify(ord)===JSON.stringify(want),'story beats in order: '+STORY.order.join(' > '));
const rl=s.RLOG.filter(l=>/СОКОЛ|ОБЩИЙ/.test(l)); ok(rl.length>=8,'escort/common radio lines: '+rl.length);
// 2000 more ticks of traffic
let err=null; try{ for(let i=0;i<2000;i++) E('trafficTick')(1/60); }catch(e){ err=e; } ok(!err,'2000 traffic ticks without errors'+(err?': '+err.message:''));
// what this file adds to the scene
let n={}; E('scene').traverse(o=>{ if(o.userData&&o.userData.traf){ const k=o.isInstancedMesh?'InstancedMesh':o.isPoints?'Points':o.type; n[k]=(n[k]||0)+1; } });
const inst=['H','S','F','B'].map(k=>k+':'+E('TRAF').im[k].count).join(' ');
console.log('draw calls added:',JSON.stringify(n),'instances',inst,'light points',E('TRAF').pts.n,'+',E('TRAF').buoys.n,'buoy +',E('TRAF').far.n,'far');
// the old lanes in 06c-vibe for comparison
let old=0; for(const tr of E('VIBE').traffic) tr.g.traverse(o=>{ if(o.isMesh||o.isSprite) old++; }); console.log('old VIBE.traffic draw objects:',old);
console.log(fails.length?'TRAFFIC FAIL '+fails.length:'TRAFFIC OK');
