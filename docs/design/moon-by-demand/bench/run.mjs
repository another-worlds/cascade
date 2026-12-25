import {spawn} from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
// node run.mjs PAGE_DIR SHOTS.json CHROME : opens the test page in a headless browser on the real graphics card, prints the milliseconds, keeps a picture.
// SHOTS.json: [[name, query], ...]
const dir=process.argv[2], shots=JSON.parse(fs.readFileSync(process.argv[3],'utf8')), chrome=process.argv[4]
const srv=http.createServer((q,a)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0])==='/'?'index.html':decodeURIComponent(q.url.split('?')[0])); if(!path.resolve(f).startsWith(path.resolve(dir))||!fs.existsSync(f)){a.writeHead(404);return a.end()}
 a.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'}[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(a)}).listen(0,'127.0.0.1')
await new Promise(r=>srv.on('listening',r)); const port=srv.address().port
const prof=path.join(dir,'prof'), c=spawn(chrome,['--headless=new','--remote-debugging-port=0','--user-data-dir='+prof,'--use-angle=d3d11','--ignore-gpu-blocklist','--force_high_performance_gpu','--no-first-run','--window-size=1920,1080','about:blank'],{stdio:['ignore','ignore','pipe']})
const ws=await new Promise(r=>{let s='';c.stderr.on('data',d=>{s+=d;const m=s.match(/ws:\/\/\S+/);if(m)r(m[0])})})
const base='http://'+new URL(ws).host
for(const [name,q] of shots){
 const t=await(await fetch(base+'/json/new?'+encodeURIComponent(`http://127.0.0.1:${port}/?${q}`),{method:'PUT'})).json()
 const w=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>w.onopen=r); let id=0; const wait={}
 w.onmessage=e=>{const m=JSON.parse(e.data); if(m.id)wait[m.id](m.result); else if(m.method==='Runtime.exceptionThrown')console.log('ERR',m.params.exceptionDetails.exception?.description?.slice(0,400))}
 const S=(method,params={})=>new Promise(r=>{wait[++id]=r;w.send(JSON.stringify({id,method,params}))})
 await S('Runtime.enable'); await S('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false})
 let ok=0; for(let i=0;i<240&&!ok;i++){await new Promise(r=>setTimeout(r,500)); ok=(await S('Runtime.evaluate',{expression:'window.done||0'})).result.value}
 console.log(name,(await S('Runtime.evaluate',{expression:'document.title'})).result.value)
 const p=await S('Page.captureScreenshot',{format:'jpeg',quality:92}); fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(p.data,'base64'))
 await fetch(base+'/json/close/'+t.id); w.close()}
c.kill(); srv.close(); process.exit(0)
