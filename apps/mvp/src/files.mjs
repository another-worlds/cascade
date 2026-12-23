// The files that lie beside the page (stage 7): models, baked light, people.
// `import url from '../models/x.glb'` gives the address (esbuild's `file`
// loader copies the file to `models/` next to main.js), `fileBytes` its bytes.

/** The bytes of a file beside the page. */
export async function fileBytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}
