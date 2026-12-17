const ctx=require('./ctx.js'); const s=ctx.__slice, T=ctx.THREE, S=s.S, V=(x,y,z)=>new T.Vector3(x,y,z);
let rl=0, sl=0; const log=(...a)=>console.log(`[${s.now().toFixed(1)}]`,...a);
function flush(){ while(rl<s.RLOG.length) log('RADIO',s.RLOG[rl++]); while(sl<s.SLOG.length) log('SAY',s.SLOG[sl++]); }
function run(sec,c){ for(let i=0;i<Math.round(sec*60);i++){ s.tick(1/60); if(c&&c()) break; } flush(); }
function stand(w,y){ s.P.pos.copy(w); if(y!==undefined) s.P.pos.y=y; s.P.v.set(0,0,0); }
function look(t){ const e=s.P.pos.clone().add(V(0,1.68,0)), d=t.clone().sub(e); s.P.yaw=Math.atan2(-d.x,-d.z); s.P.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z)); }
function obj(){ const o=s.objective(); log('OBJ',o.s,'|',o.t,'|',o.i); }
function carry(p, at, standAt, kind){ // grab p (aim at its middle), walk to standAt, aim at spot `at`, drop
  run(.1); look(s.wposOf(p).add(V(0,1.1,0))); run(.1); log('aim', s.TB.aim===p, s.focus()&&s.focus().name); s.tbClick(); flush();
  stand(standAt.p, standAt.y); look(at.clone().add(V(0,1.1,0))); run(.05); s.TB.d = s.camera.position.distanceTo(at.clone().add(V(0,1.1,0))); run(4);
  log('spot', s.TB.spot && s.TB.spot.k, s.focus()&&s.focus().name, 'load at', s.TB.pos.toArray().map(v=>v.toFixed(2)), 'want', at.toArray().map(v=>v.toFixed(2)));
  if(kind && (!s.TB.spot || s.TB.spot.k!==kind)) { console.log('FAIL spot', kind); process.exitCode=1; }
  s.tbClick(); flush(); obj();
}
s.wposOf = p => p.g.getWorldPosition(V());
s.act('btn:take'); if(S.manifest!==2){ console.log('FAIL manifest on the band'); process.exit(1); } flush(); obj();
stand(V(12.1,0,6),0); s.onKey('KeyG'); run(.2); flush(); obj();
const sw = s.SHIP.position;
// where to stand in the hold: on its floor, aft of the slots (the old K-12: z 9 and 10 at 1.25; v2: its hold at 2.7, slots at z 25.8)
const HF = s.HOLD[0].y - .65, HZ = s.HOLD[0].z;
for (const i of [0,1]) {
  const p = s.PAL[i], slot = s.SHIP.localToWorld(s.HOLD[i].clone());
  carry(p, slot, {p: s.SHIP.localToWorld(V(0,0,HZ+3.5)), y: sw.y+HF}, 'hold');
  stand(V(12.1,0,6),0);
}
log('hub loading', S.loading, s.PAL.map(p=>p.where+p.slot));
s.onKey('KeyG'); for(const c of s.CONT) s.act('seal:'+c.id); const br=s.CONT.find(c=>c.broken); s.wrist.open('cargo'); if(!s.wrist.press('sign:'+(br?'clause':'clean'))){ console.log('FAIL sign on the band'); process.exit(1); } s.wrist.close(); flush(); log('accepted', S.loading);
// port
s.applyCheckpoint('unload'); run(.5); flush(); obj(); log('PAL', s.PAL.map(p=>p.where+p.slot));
s.onKey('KeyG'); run(.2); obj();
const lift = s.PORT_AT.clone().add(V(15,.65,22));
// platform 0: hold -> floor -> lift
{ const p=s.PAL.find(p=>p.where==='hold'); const fl = s.PORT_AT.clone().add(V(-12,0,24));
  stand(s.SHIP.localToWorld(V(0,0,HZ+4.5)), s.SHIP.position.y+HF);
  carry(p, fl, {p: s.PORT_AT.clone().add(V(-12,0,30)), y: s.PORT_AT.y}, 'floor'); log('p0', p.where); obj();
  stand(s.PORT_AT.clone().add(V(-12,0,30)), s.PORT_AT.y);
  carry(p, lift, {p: s.PORT_AT.clone().add(V(10,0,25)), y: s.PORT_AT.y}, 'lift'); log('p0', p.where);
  s.onKey('KeyG'); s.liftButton(); flush(); run(12, ()=>!S.lift.busy); s.onKey('KeyG'); log('unloaded', S.unloaded); obj(); }
{ const p=s.PAL.find(p=>p.where==='hold');
  stand(s.SHIP.localToWorld(V(0,0,HZ+4.5)), s.SHIP.position.y+HF);
  carry(p, lift, {p: s.PORT_AT.clone().add(V(10,0,25)), y: s.PORT_AT.y}, 'lift');
  s.onKey('KeyG'); s.liftButton(); flush(); run(12, ()=>!S.lift.busy); log('unloaded', S.unloaded); obj(); }
s.act('btn:pay'); if(!S.receiptTaken){ console.log('FAIL settlement on the band'); process.exit(1); } run(20); flush(); s.act('btn:back'); flush(); obj();
for (let k=0;k<2;k++){ s.liftButton(); run(12, ()=>!S.lift.busy); flush(); s.onKey('KeyG'); obj();
  const b=S.lift.load; stand(s.PORT_AT.clone().add(V(10,0,25)), s.PORT_AT.y);
  const i=[0,1].find(j=>!s.PAL.concat(s.BACK).some(q=>q.where==='hold'&&q.slot===j));
  carry(b, s.SHIP.localToWorld(s.HOLD[i].clone()), {p: s.SHIP.localToWorld(V(0,0,HZ+4.5)), y: s.SHIP.position.y+HF}, 'hold'); s.onKey('KeyG'); }
log('backLoaded', S.backLoaded, s.BACK.map(b=>b.where+b.slot)); obj();
if (S.backLoaded!==2 || S.unloaded!==2) { console.log('FAIL'); process.exitCode=1; } else console.log('TB OK');
