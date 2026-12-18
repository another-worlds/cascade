const ctx=require('./ctx.js'); const s=ctx.__slice, T=ctx.THREE, S=s.S;
const log=(...a)=>console.log(`[${s.now().toFixed(1)}]`,...a);
let rl=0, sl=0; function flush(){ while(rl<s.RLOG.length) log('RADIO',s.RLOG[rl++]); while(sl<s.SLOG.length) log('SAY',s.SLOG[sl++]); }
function run(sec,cond){ const n=Math.round(sec*60); for(let i=0;i<n;i++){ s.tick(1/60); if(cond&&cond()) {flush(); return true;} } flush(); return false; }
function obj(){ const o=s.objective(); log('OBJ',o.s,'|',o.t,'|',o.i); }
function aim(dir){ const m=new T.Matrix4().lookAt(new T.Vector3(),dir.clone().normalize(),new T.Vector3(0,1,0)); s.SHIP.quaternion.setFromRotationMatrix(m); s.SH.ang.set(0,0,0); }
function fly(target,stop,max=200,speed=true){ // simple autopilot: aim and push W
  for(let i=0;i<max*60;i++){ const d=target.clone().sub(s.SHIP.position); aim(d); s.K.KeyW = d.length()>60 && s.SH.vel.length()<110; s.K.KeyS = d.length()<200 && s.SH.vel.length()>25; s.tick(1/60); if(stop()) {s.K.KeyW=s.K.KeyS=false; flush(); return true;} }
  s.K.KeyW=s.K.KeyS=false; flush(); return false;
}
S.risk = process.argv[2]||'first';
let held=false;
// the quantum route (06-flow, HANDOVER item 7): out of the station's zone, then each leg: J, the nose on the target's marker
// through the spool and the calibration, the jump (pirates may pull us out: the green ring), until both legs are done
function qtRun(){
  const out=S.trip==='out', lane=out?new T.Vector3(0,9,-450):s.PORT_AT.clone().add(new T.Vector3(0,9,520));   // out of the bay's mouth first
  fly(lane, ()=>s.SHIP.position.distanceTo(lane)<120, 120);
  const L0=s.corLeg(); fly(L0.b, ()=>s.SHIP.position.distanceTo(L0.b)<300, 200); log('at the zone edge',s.SHIP.position.toArray().map(Math.round));
  for(let leg=0; leg<2 && !S.corDone[S.trip]; leg++){
    const L=s.corLeg(); aim(L.to.clone().sub(s.SHIP.position)); s.SH.vel.multiplyScalar(.3); log('qt'+leg,JSON.stringify(s.corCheck())); s.onKey('KeyJ'); flush();
    for(let i=0;i<60*260;i++){ s.tick(1/60);
      const I=S.interdict; if(I){ held=true; aim(I.escAt.clone().sub(s.SHIP.position)); s.K.KeyD = !!I.tele && I.tele.t<.8; }
      else { s.K.KeyD=false; if(S.cor&&(S.cor.ph==='spool'||S.cor.ph==='cal')) aim(S.cor.b.clone().sub(s.SHIP.position)); }
      if(!S.cor && !S.interdict && (S.corDone[S.trip] || s.corLeg().leg!==leg)) break; }
    flush(); log('leg',leg,'done; next leg',s.corLeg().leg,'all',S.corDone[S.trip]);
  }
}
const W=s.wrist; function wcheck(c,what){ if(!c){ console.log('FAIL wrist '+what, JSON.stringify(W.state())); process.exit(1); } }
obj(); s.act('btn:take'); flush(); obj(); wcheck(S.manifest===2,'manifest on the band'); W.open(); wcheck(W.state().up && W.state().regions.includes('tab:cargo'),'open'); W.tab('cargo'); W.close(); wcheck(!W.state().up,'close'); obj();
s.act('btn:load'); flush(); obj();
const ok1=run(80,()=>S.loading===2); log('loaded',ok1, s.PAL.map(p=>p.where+p.slot)); obj();
for(const c of s.CONT) s.act('seal:'+c.id); flush();
const br=s.CONT.find(c=>c.broken); wcheck(W.open()==='cargo','opens on cargo for the signature'); wcheck(W.press('sign:'+(br?'clause':'clean')),'sign'); W.close(); wcheck(S.loading===3,'signed'); flush(); obj();
s.act('seat'); flush(); obj(); s.onKey('Tab'); wcheck(W.state().up && s.P.mode==='seat','Tab in the seat'); s.tick(1/60,30); wcheck(W.press('tab:ship') && W.state().tab==='ship','ship tab in the seat'); s.onKey('Tab'); wcheck(!W.state().up,'Tab lowers it in the seat'); s.onKey('KeyN'); wcheck(!W.state().up,'N does nothing'); s.onKey('KeyR'); flush(); s.act('power'); s.act('power'); flush(); run(4); obj(); s.act('comm'); flush(); run(3); obj(); log('clamped',S.clamped,'mass',s.shipMass().toFixed(1));
qtRun(); flush(); log('corridor done',S.corDone.out,'interdicted',held,'hits',S.hits, 'pos', s.SHIP.position.clone().sub(s.PORT_AT).toArray().map(Math.round)); obj();
run(2); s.onKey('KeyR'); flush(); obj();
const P=s.PORT_AT;
fly(P.clone().add(new T.Vector3(0,9,230)), ()=>s.SHIP.position.distanceTo(P)<245, 120); log('scan',S.scan, S.scanMsg);
s.SH.vel.set(0,0,0); s.onKey('KeyL'); flush(); run(20,()=>S.landed); log('landed',S.landed, s.SHIP.position.clone().sub(P).toArray().map(v=>v.toFixed(2))); obj();
run(4); s.onKey('KeyF'); flush(); log('mode',s.P.mode,'ramp',s.SH.ramp.toFixed(2)); obj();
// unload
s.act('cart'); flush(); obj();
for(let k=0;k<2;k++){
  s.K.KeyW=true; run(30,()=>s.CART.s>=s.CART.path.tot-.3); s.K.KeyW=false; log('at slot',s.CART.s.toFixed(2),'/',s.CART.path.tot.toFixed(2),'lane',s.CART.path.L);
  s.cartClick(); flush(); obj();
  s.K.KeyS=true; run(30,()=>s.CART.s<=.3); s.K.KeyS=false; s.cartClick(); flush(); obj();
  s.K.KeyW=true; run(3,()=>s.CART.s>3.2); s.K.KeyW=false; run(.5); s.liftButton(); flush(); run(9,()=>!S.lift.busy && S.lift.y===0 && run(0)); run(9); obj();
}
log('unloaded',S.unloaded); s.onKey('KeyF'); s.act('btn:pay'); flush(); obj(); log('receipt',JSON.stringify(S.receipt));
wcheck(S.receiptTaken,'settlement on the band'); wcheck(W.open()==='contract','opens on the contract with the settlement'); W.close(); flush(); obj(); run(16); obj(); log('portPrice',S.portPrice.filt,'plant',S.after);
s.act('btn:back'); flush(); obj();
for(let k=0;k<2;k++){
  s.liftButton(); flush(); run(9); obj(); s.act('cart'); s.K.KeyS=true; run(20,()=>s.CART.s<=.3); s.K.KeyS=false; s.cartClick(); flush();
  s.K.KeyW=true; run(30,()=>s.CART.s>=s.CART.path.tot-.3); s.K.KeyW=false; s.cartClick(); flush(); 
  s.K.KeyS=true; run(30,()=>s.CART.s<=3.5); s.K.KeyS=false; s.onKey('KeyF'); obj();
}
log('backLoaded',S.backLoaded,'mass',s.shipMass());
s.act('seat'); s.onKey('KeyR'); flush(); run(3); log('trip',S.trip,'clamped',S.clamped); obj();
qtRun(); flush(); run(2); s.onKey('KeyR'); flush(); obj();
fly(new T.Vector3(0,9,-200), ()=>S.beam||S.clamped, 120); log('beam',!!S.beam); run(60,()=>S.ended); obj();
log('ENDED',S.ended,'wallet',S.wallet,'hubPrice',JSON.stringify(S.hubPrice), 'back', s.BACK.map(b=>b.where));
