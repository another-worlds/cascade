// Opens the samples of the ring lines' look on this computer only:
//   node look-serve.mjs BUILD_DIR [PORT]     (dev/look-build.sh makes BUILD_DIR)
// Port 8161 by default; the game's own page on 8141 is not touched.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {exec} from 'node:child_process';
import {resolve, sep, extname} from 'node:path';

const root = resolve(process.argv[2] ?? '.'), port = Number(process.argv[3] ?? 8161), url = `http://localhost:${port}/look.html?scene=raft`;
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp'};
const open = () => { if (!process.env.LOOK_QUIET) exec(process.platform === 'win32' ? `start "" "${url}"` : `xdg-open "${url}"`); };
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]).replace(/\/$/, '/look.html'));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache'}).end(data); } catch { res.writeHead(404).end(); }
});
// The samples are open already in another window: show them.
server.on('error', (e) => { if (e.code === 'EADDRINUSE') { console.log('Образцы уже открыты: ' + url); open(); setTimeout(() => process.exit(0), 1500); } else throw e; });
server.listen(port, '127.0.0.1', () => { console.log(`Образцы: ${url}\nЧтобы закончить, закройте это окно.`); open(); });
