// A plain local server for a build of the page: only this computer sees it,
// nothing is cached, so a new build is there after F5.
//
// Usage: node apps/mvp/tools/serve.mjs BUILD_DIR [PORT=8140]
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';

const root = resolve(process.argv[2] ?? 'apps/mvp/dist'), port = Number(process.argv[3] ?? 8140);
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream'};
createServer(async (req, res) => {
  try {
    let file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    let s = await stat(file);
    if (s.isDirectory()) { file = resolve(file, 'index.html'); s = await stat(file); }
    res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-store'});
    if (req.method === 'HEAD') res.end(); else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/ ← ${root}`));
