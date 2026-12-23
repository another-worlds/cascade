// The page's memory. What stands still is sent to the card once (view.warm);
// after that the page needs neither the numbers of its geometry nor the
// canvas its words were painted on, and lets both go: some hundreds of
// megabytes for the district. Only for what nobody reads, paints again or
// hits with a ray afterwards: rock and ice stay (the work at a face reads
// the wall it is cut in, labour/vein.mjs). A tool that draws the scene without a card
// (tools/node-shot.mjs) sets `keepPageCopies` before the page starts.

/**
 * A still geometry: its arrays live until they are on the card. Call it when
 * the geometry is ready. Who reads it later says so before the first frame:
 * `g.userData.keep = true` (the rock round a vein, labour/vein.mjs).
 */
export function slimGeometry(g) {
  // Asked for later, and then there is nothing to count them from.
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  if (globalThis.keepPageCopies) return g;
  for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(function () { if (!g.userData.keep) this.array = null; });
  return g;
}

/** A texture painted once and for all: its canvas lives until it is on the card. */
export function slimTexture(t) {
  t.onUpdate = () => { t.onUpdate = null; t.image.width = t.image.height = 0; };
  return t;
}
