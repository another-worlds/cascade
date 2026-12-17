const {launch,serve,open,sleep}=require('./lib');
(async()=>{const s=await serve();const {b,p}=await launch();const log=await open(p);await p.click('#go');await sleep(500);
 const r=await p.evaluate(new Function(process.argv[2]));console.log(JSON.stringify(r,null,1));console.log(log.join('\n'));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
