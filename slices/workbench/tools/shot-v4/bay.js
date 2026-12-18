// node bay.js <outdir> : the test bay for ship guns: the transfer, the view from the pult through the glass, a shot
// through the light gates, and the walk inside; prints what the checks need (times, gun place, gates lit)
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');const PORT=8771,fs=require('fs'),path=require('path');
const OUT=path.resolve(process.argv[2]||'out-bay');fs.mkdirSync(OUT,{recursive:true});
(async()=>{const s=await serve(PORT);const {b,p}=await launch();const log=await open(p,PORT);await p.click('#go');await sleep(500);await p.evaluate(helpers);
 const ev=f=>p.evaluate(f),shot=async n=>{await sleep(250);await p.screenshot({path:path.join(OUT,n+'.png')});};
 const r=await ev(()=>{const G=__SLICE,S=G.S;H.cannon();G.takeOff();G.exitBench();const t0=S.clock;G.pultAct('pult_mount');let k=0;while((S.bayBusy||G.crane.load||(G.crane.anim&&G.crane.anim.length))&&k++<4000)G.tick(1/30);
  const g=S.wpn.ship.group,wp=g.getWorldPosition(new THREE.Vector3());return {transfer:+(S.clock-t0).toFixed(1),onStand:G.onStand(),gun:wp.toArray().map(x=>+x.toFixed(2)),shutter:S.shutter};});

 // the player walks in through the gate (it opens for him) and stands at the pult in the booth
 await ev(()=>{const G=__SLICE,S=G.S;G.P.x=11.2;G.P.z=2.2;for(let i=0;i<120;i++)G.tick(1/30);G.S.walkGate=S.shutter;G.P.x=16.25;G.P.z=3.05;G.P.yaw=-.32;G.P.pitch=-.1;for(let i=0;i<150;i++)G.tick(1/30);});await shot('bay_booth');
 const gate=[await ev(()=>__SLICE.S.walkGate),await ev(()=>__SLICE.S.shutter)];
 const f=await ev(()=>{const G=__SLICE,S=G.S;G.pultAct('pult_test');let k=0,lit=[0,0],tShot=null;while(k++<1200){G.tick(1/30);G.BAY.flash.forEach((v,i)=>{lit[i]=Math.max(lit[i],v);});if(!tShot&&S.ship&&S.ship.shots>0)tShot=S.clock;if(tShot&&S.clock-tShot>.05)break;}return {lit,door:S.doorView,shots:S.ship.shots};});
 await shot('bay_fire');
 const done=await ev(()=>{const G=__SLICE,S=G.S;let k=0;while((S.ship.busy||S.doorT!==S.door)&&k++<3000)G.tick(1/30);for(let i=0;i<60;i++)G.tick(1/30);return {measured:S.wpn.ship.item.measured,door:S.door,shutter:S.shutter};});

 // walk in: the gate up, a look at the cart and the gates from inside
 await ev(()=>{const G=__SLICE;G.P.x=13.0;G.P.z=1.4;G.P.yaw=-Math.PI/2-.05;G.P.pitch=-.08;for(let i=0;i<10;i++)G.tick(1/30);});await shot('bay_inside');
 await ev(()=>{const G=__SLICE;G.P.x=8.6;G.P.z=4.6;G.P.yaw=-Math.PI/2+.72;G.P.pitch=-.05;for(let i=0;i<10;i++)G.tick(1/30);});await shot('bay_from_shop');
 const errs=log.filter(l=>!/404/.test(l));let bad=0;const ck=(c,t)=>{if(!c)bad++;console.log((c?'PASS':'FAIL')+' · '+t);};
 ck(r.onStand&&Math.abs(r.gun[0]-17.2)<.05&&r.shutter===0,`НА СТЕНД: таль и тележка ставят орудие в гнездо стенда за ${r.transfer} с, стекло опущено`);
 ck(gate[0]===1&&gate[1]===0,'стекло поднимается перед идущим и опускается за ним');
 ck(f.lit[0]>.5&&f.lit[1]>.5&&f.door>.9,'выстрел: порт открыт, оба створа-хронографа вспыхнули');
 ck(done.measured&&done.measured.vel>0&&done.door===0,'испытание: замеры в паспорте ('+Math.round(done.measured&&done.measured.vel)+' м/с), порт снова закрыт');
 ck(!errs.length,'без ошибок страницы'+(errs.length?': '+errs.join(' | '):''));
 await b.close();s.close();process.exit(bad?1:0);})().catch(e=>{console.error(e);process.exit(1);});
