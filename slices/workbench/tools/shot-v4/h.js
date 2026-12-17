// in-page helpers shared by the capture scripts: the same moves the node tests make, through window.__SLICE
module.exports = () => { const G=__SLICE,S=G.S;const W=sc=>S.wpn[sc];
 window.H={make(mid,type,pp={},mat='steel',gi=1){if(S.mode)G.exitBench();if(S.hand.length>=5){G.benchAct('hand');G.exitBench();}G.takeBin(mat,gi);G.openMachine(mid);G.runMachine(mid,type,pp);const m=G.machines[mid];let t=0;while(m.job&&t<200){G.tick(.5);t+=.5;}const pt=m.out[m.out.length-1];if(!pt)return null;G.takeMachinePart(pt.uid);if(pt.kg>25){let k=0;while(G.crane.load||(G.crane.anim&&G.crane.anim.length)){G.tick(.25);if(++k>400)break;}}return pt;},
  std(sid){if(S.mode)G.exitBench();G.takeShelf(sid);return S.hand[S.hand.length-1].part;},
  bench(sc){if(S.mode!==sc){if(S.mode)G.exitBench();G.benchAct(sc);}},
  put(pt,sock){G.benchClickTray(pt.uid);if(pt.type==='housing'&&!pt.std){G.tick(.6);return;}G.installTo(sock);let k=0;while((W(pt.scale).anim.length||G.crane.load||(G.crane.anim&&G.crane.anim.length))&&k++<400)G.tick(.1);G.tick(.1);},
  screws(pt){pt.screws.forEach((s,i)=>{if(s.state==='ok')return;G.torque(pt.uid,i,G.holdFor(pt.scale,.87));});G.tick(.2);},
  screwAll(sc){for(const k in W(sc).parts)H.screws(W(sc).parts[k]);},
  cable(a,b){G.portClick(a[0].uid,a[1]);G.portClick(b[0].uid,b[1]);},
  settle(){for(let i=0;i<40;i++)G.tick(1/30);},
  pistol(){const h=H.make('mill_s','housing',{size:1}),bar=H.make('lathe_s','barrel',{cal:1,len:.12}),act=H.make('mill_s','action',{kind:1}),mag=H.std('mag9');H.bench('hand');H.put(h);H.put(bar,'barrel');H.put(act,'action');H.put(mag,'feed');H.screwAll('hand');H.settle();},
  rifle(){const h=H.make('mill_s','housing',{size:2}),bar=H.make('lathe_s','barrel',{cal:0,len:.5}),act=H.make('mill_s','action',{kind:2}),st=H.make('mill_s','stock',{len:.28}),br=H.make('lathe_s','brake',{ports:4}),mag=H.std('mag57'),sc=H.std('scope');H.bench('hand');H.put(h);H.put(bar,'barrel');H.put(act,'action');H.put(mag,'feed');H.put(st,'stock');H.put(br,'muzzle');H.put(sc,'optic');H.screwAll('hand');H.settle();},
  railc(){const h=H.make('mill_s','housing',{size:2}),r=H.make('lathe_s','rails',{len:.6},'wcu'),act=H.make('mill_s','action',{kind:1}),cap=H.make('wind_s','cap',{size:3},'copper',2),lg=H.make('wind_s','logic',{},'copper'),cell=H.std('cell2'),mag=H.std('magS'),co=H.make('mill_s','cooler',{fins:6},'copper');H.bench('hand');H.put(h);H.put(r,'barrel');H.put(act,'action');H.put(mag,'feed');H.put(cap,'cap');H.put(cell,'power');H.put(co,'cool');H.put(lg,'logic');H.screwAll('hand');
   H.cable([cell,'pout'],[cap,'pin']);H.cable([cap,'pout'],[r,'pin']);H.cable([S.wpn.hand.housing,'trig'],[lg,'sin']);H.cable([lg,'sout'],[cap,'sig']);H.cable([r,'hout'],[co,'hin']);H.settle();}};
 const c=document.getElementById('all');c.checked=true;c.dispatchEvent(new Event('change'));G.tick(.5);};
