// node sparepult.js <out.png> : the spare pult outside the gate, as the player sees it from the shop
const {launch,serve,open,sleep}=require('./lib');const PORT=8773;
(async()=>{const s=await serve(PORT);const {b,p}=await launch();await open(p,PORT);await p.click('#go');await sleep(400);
 await p.evaluate(()=>{const G=__SLICE;G.P.x=10.4;G.P.z=-2.3;G.P.yaw=-Math.PI/2+.75;G.P.pitch=-.35;});await sleep(600);
 const f=await p.evaluate(()=>__SLICE.describe&&__SLICE.goal());await p.screenshot({path:process.argv[2]});await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
