const {launch,serve,sleep}=require('./lib');
(async()=>{const s=await serve();const {b,p}=await launch();p.on('pageerror',e=>console.log('PAGEERROR',e.message,(e.stack||'').split('\n').slice(0,3).join(' | ')));await p.goto('http://127.0.0.1:8766/index.html');await sleep(8000);await b.close();s.close();})();
