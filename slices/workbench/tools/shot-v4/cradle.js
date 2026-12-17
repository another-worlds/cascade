// node cradle.js <out.png> : the cradle bench with the S1 autocannon, 1920×1080, half size for review
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');
(async()=>{const s=await serve();const {b,p}=await launch();const log=await open(p);await p.click('#go');await sleep(600);await p.evaluate(helpers);await p.evaluate(()=>{H.cannon();});
 await p.evaluate(()=>new Promise(r=>{let k=0;const f=()=>{if(++k>=40)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}));
 await p.screenshot({path:process.argv[2]});console.log(log.filter(l=>!/404/.test(l)).join('\n'));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
