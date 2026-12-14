// Usage: node capture.mjs PLAYWRIGHT_MODULE CHROME [OUTPUT_DIR]
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const [playwright, chrome, output = fileURLToPath(new URL(
  '../../../docs/design/hangar-storyboard-media/revision/',import.meta.url))] = process.argv.slice(2);
assert.ok(playwright && chrome,'Supply paths to Playwright Core and Chromium');
const assets=new Map([
  ['/storyboard/', ['index.html','text/html']],
  ['/storyboard/scene.mjs', ['scene.mjs','text/javascript']],
  ...['three.module.js','three.core.js'].map(name=>['/node_modules/three/build/'+name,
    ['../node_modules/three/build/'+name,'text/javascript']]),
]);
const server=createServer(async (req,res)=>{
  const asset=assets.get(req.url);
  if(!asset){res.writeHead(404).end();return;}
  const [file,type]=asset;
  try {res.writeHead(200,{'Content-Type':type}).end(await readFile(new URL(file,import.meta.url)));}
  catch (error) {res.destroy(error);}
});
const {chromium}=await import(pathToFileURL(resolve(playwright)).href);
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try {
  browser=await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:1440,height:882}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/storyboard/');
  await page.waitForFunction(()=>!!window.storyboard);
  const frames=await page.evaluate(()=>window.storyboard.frames);
  await mkdir(output,{recursive:true});
  const samples=[];
  for(const id of frames) {
    const {image, sample}=await page.evaluate(id=>{
      window.storyboard.select(id);
      return {image:document.querySelector('canvas').toDataURL('image/webp',0.93),
        sample:id.includes('facade')?window.storyboard.sampleFacade():null};
    },id);
    if(sample)samples.push(sample);
    const data=Buffer.from(image.split(',')[1],'base64');
    assert.ok(data.length>7000,id+' has an empty or incomplete render');
    await writeFile(resolve(output,id+'.webp'),data);
  }
  assert.deepEqual(samples[0],samples[1],'The same facade pane changed as the camera moved');
  assert.notDeepEqual(samples[0],[0,0,0,0]);
  await page.locator('#frames').selectOption('0');
  await page.locator('#next').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('html').getAttribute('data-frame'),frames[1]);
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({state:'visible'});
  assert.match(await page.locator('#objective').textContent(),/К–7/);
  await page.screenshot({path:resolve(output,'20-escape.png'),clip:{x:0,y:0,width:1440,height:810}});
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({state:'hidden'});
  await page.locator('#next:focus').waitFor({state:'visible'});
  assert.equal(await page.locator('html').getAttribute('data-frame'),frames[1]);
  assert.deepEqual(errors,[]);
  console.log('Rendered '+frames.length+' WebGL frames. Facade pixel at both poses: '+samples[0]+'. Navigation and Escape passed.');
} finally {
  await browser?.close();
  server.close();
}
