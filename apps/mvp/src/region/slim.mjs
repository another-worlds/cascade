// The page's memory. What stands still is sent to the card once (view.warm);
// after that the page needs neither the numbers of its geometry nor the
// canvas its words were painted on, and lets both go: some hundreds of
// megabytes for the district. Only for what nobody reads, paints again or
// hits with a ray afterwards.

/** `?keep`: a tool draws from the numbers afterwards (tools/node-shot.mjs). */
const KEEP = new URLSearchParams(globalThis.location?.search ?? '').has('keep');
function forget() { this.array = null; }

/** A still geometry: its arrays live until they are on the card. Call it when the geometry is ready. */
export function slimGeometry(g) {
  // Asked for later, and then there is nothing to count them from.
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  if (!KEEP) for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(forget);
  return g;
}

/** A texture painted once and for all: its canvas lives until it is on the card. */
export function slimTexture(t) {
  t.onUpdate = () => { t.onUpdate = null; t.image.width = t.image.height = 0; };
  return t;
}
