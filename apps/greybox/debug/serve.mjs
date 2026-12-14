import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const [directory = fileURLToPath(new URL('../dist/', import.meta.url)), port = '8770'] = process.argv.slice(2);
const dist = resolve(directory);
const assets = new Map([
  ['/', [new URL('index.html', import.meta.url), 'text/html']],
  ['/debug.mjs', [new URL('debug.mjs', import.meta.url), 'text/javascript']],
  ['/frame.js', [new URL('frame.js', import.meta.url), 'text/javascript']],
  ['/route.mjs', [new URL('../route.mjs', import.meta.url), 'text/javascript']],
  ['/game.html', [resolve(dist, 'day1.html'), 'text/html']],
  ['/scene.html', [resolve(dist, 'day1.html'), 'text/html']],
  ['/three.min.js', [resolve(dist, 'three.min.js'), 'text/javascript']],
  ['/pkg/cascade_web.js', [resolve(dist, 'pkg/cascade_web.js'), 'text/javascript']],
  ['/pkg/cascade_web_bg.wasm', [resolve(dist, 'pkg/cascade_web_bg.wasm'), 'application/wasm']],
]);

// Older builds still work in the debugger. Serve help assets when present.
for (const [name, type] of [
  ['learning.mjs', 'text/javascript'], ['learning.css', 'text/css'],
  ['drive-workbench.mjs', 'text/javascript'], ['drive-workbench.css', 'text/css'],
  ['day-one-route-art.mjs', 'text/javascript'],
]) {
  const file = resolve(dist, name);
  try { await readFile(file); } catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }
  assets.set('/' + name, [file, type]);
}

// Fail at startup if the build is incomplete, before opening the browser.
for (const [file] of assets.values()) await readFile(file);
const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, {Allow: 'GET, HEAD'}).end();
    return;
  }
  const pathname = request.url.split('?', 1)[0];
  const asset = assets.get(pathname);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  try {
    const [file, type] = asset;
    let content = await readFile(file);
    if (pathname === '/scene.html') {
      const scene = content.toString('utf8');
      if (!scene.includes('<head>')) throw new Error('Build Day One with apps/greybox/build.sh');
      content = scene.replace('<head>', '<head><script src="/frame.js"></script>');
    }
    response.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-store'});
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end('Could not read the local build.');
  }
});
server.listen(Number(port), '127.0.0.1', () => console.log('Cascade debugger http://127.0.0.1:' + server.address().port + '/'));
