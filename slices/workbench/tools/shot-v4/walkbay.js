// node walkbay.js : walking with W from the shop through the glass gate into the test bay, to the booth, and back out
const {launch,serve,open,sleep}=require('./lib');const PORT=8772;
(async()=>{const s=await serve(PORT);const {b,p}=await launch();await open(p,PORT);await p.click('#go');await sleep(400);
 const P=()=>p.evaluate(()=>[+__SLICE.P.x.toFixed(2),+__SLICE.P.z.toFixed(2)]),out=[];
 const go=async(yaw,ms)=>{await p.evaluate(y=>{__SLICE.P.yaw=y;},yaw);await p.keyboard.down('KeyW');await sleep(ms);await p.keyboard.up('KeyW');out.push(await P());};
 await p.evaluate(()=>{__SLICE.P.x=9;__SLICE.P.z=-1.9;});await go(-Math.PI/2,4000);const inside=out[0][0];await go(-Math.PI/2,2000);const deep=out[1][0];await go(Math.PI,600);await go(Math.PI/2,6500);const back=out[3][0];
 // into the booth: from the bay along its open end, behind the pult
 await p.evaluate(()=>{__SLICE.P.x=13.8;__SLICE.P.z=3.05;});await go(-Math.PI/2,1500);const booth=await p.evaluate(()=>__SLICE.P.x);
 const r={out,inside,deep,back,booth};
 const ok=r.inside>13&&r.deep>r.inside+2&&r.back<11.7&&r.booth>15.2;console.log((ok?'PASS':'FAIL')+' · пешком в створ и обратно · '+JSON.stringify(r));await b.close();s.close();process.exit(ok?0:1);})().catch(e=>{console.error(e);process.exit(1);});
