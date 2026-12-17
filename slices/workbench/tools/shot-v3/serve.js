const http=require('http'),fs=require('fs'),path=require('path');const root='/mnt/project-files/cascade/slices';
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.png':'image/png'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!f.startsWith(root)){r.writeHead(403);return r.end();}
fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end('nf');}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d);});}).listen(8765,'127.0.0.1',()=>console.log('up'));
