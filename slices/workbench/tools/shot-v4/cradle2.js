// node cradle2.js <out.png> : the S1 autocannon on the cradle in the exploded view, each part in a heavy arm
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');
(async()=>{const s=await serve();const {b,p}=await launch();await open(p);await p.click('#go');await sleep(600);await p.evaluate(helpers);
 const r=await p.evaluate(()=>{H.cannon();const G=__SLICE;G.toggleExplode();G.tick(1.5);return G.armsReport();});console.log(JSON.stringify(r));
 await p.evaluate(()=>new Promise(r=>{let k=0;const f=()=>{if(++k>=40)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}));
 await p.screenshot({path:process.argv[2]});await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
