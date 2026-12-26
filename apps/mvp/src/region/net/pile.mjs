// A pile of goods on a place's floor: a solid of the kind `crate` that names
// its good (`P.crates` of tools/region/kit.mjs). net/piles.mjs draws it with
// the network's own containers, the looks of the places only stand round it.
// No import here: tools/bake-looks.mjs reads the looks in plain Node.

export const isPile = (s) => s.kind === 'crate' && !!s.good;
/** How far one container stands over the other in a pile, m (P.crates makes its solid as high). */
export const STEP = 1.18;
