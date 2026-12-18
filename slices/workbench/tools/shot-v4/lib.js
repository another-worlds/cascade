// Local rig (Windows, Alex's machine): playwright-core from target/wb-tools, Chromium of ms-playwright, always headless.
// The pointer is never locked (requestPointerLock is stubbed in cap scripts), no window is opened on the desktop.
const path=require('path'),fs=require('fs'),http=require('http');
// tools folder: $WB_TOOLS, or the first target/wb-tools/node_modules found walking up (the main checkout holds it, a worktree sits inside it)
const TOOLS=process.env.WB_TOOLS||(()=>{for(let d=__dirname;;){const c=path.join(d,'target','wb-tools','node_modules');if(fs.existsSync(c))return c;const u=path.dirname(d);if(u===d)throw new Error('npm i playwright-core pngjs into target/wb-tools');d=u;}})();
const req=m=>require(path.join(TOOLS,m));
function chromePath(){if(process.env.CHROME)return process.env.CHROME;const base=path.join(process.env.LOCALAPPDATA||'','ms-playwright');
 const d=fs.readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();return path.join(base,d,'chrome-win64','chrome.exe');}
async function launch(W=1920,H=1080){const {chromium}=req('playwright-core');
 const b=await chromium.launch({executablePath:chromePath(),headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-webgl','--autoplay-policy=no-user-gesture-required']});
 const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});return {b,p};}
// static server of the slice's page folder
function serve(port=8766){const root=path.resolve(__dirname,'../../page');const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg'};
 return new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!f.startsWith(root)){r.writeHead(403);return r.end();}
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end('nf');}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d);});}).listen(port,'127.0.0.1',()=>res(s));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// page set-up shared by every script: no pointer lock, the renderer exposed as window.__R; a busy machine may abort a
// load, so it is tried three times
async function open(p,port=8766,qs=''){const log=[];p.on('pageerror',e=>log.push('[pageerror] '+e.message));p.on('console',m=>{if(m.type()==='error')log.push('[error] '+m.text().slice(0,300));});
 await p.addInitScript(()=>{Element.prototype.requestPointerLock=function(){setTimeout(()=>document.dispatchEvent(new Event('pointerlockerror')),0);};
  let _T;Object.defineProperty(window,'THREE',{configurable:true,get(){return _T},set(v){_T=v;let real;Object.defineProperty(v,'WebGLRenderer',{configurable:true,enumerable:true,set(R){real=R;},get(){if(!real)return real;const W=function(...a){const r=new real(...a);if(!window.__R)window.__R=r;return r;};W.prototype=real.prototype;return W;}});}});});
 for(let k=0;;k++){try{await p.goto(`http://127.0.0.1:${port}/index.html${qs}`,{waitUntil:'load',timeout:120000});break;}catch(e){if(k>=2)throw e;await sleep(1500);}}await p.waitForFunction(()=>window.__SLICE&&window.__R,undefined,{timeout:120000});return log;}
module.exports={launch,serve,sleep,open,req};
