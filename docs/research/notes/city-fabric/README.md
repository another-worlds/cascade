# The fabric of the city: numbers and drawings (ткань города, рабочая записка)

Working note, 2026-12-25, for [docs/design/city-update/fabric.md](../../../design/city-update/fabric.md). Alex has not looked.

| File | What |
| --- | --- |
| `fabric.json` | the numbers with their reasons: gathering, bases, needs, voids, the rush hour, limits |
| `fabric.mjs` | what every hectare is for: gathers the scattered works, lays streets and freight roads, fills the rest by bids; checks Т1–Т6. `node fabric.mjs`, `node rush.mjs bake FILE` for the model |
| `rush.mjs` | what moves at 15:00 and the 17 joints with one channel broken, Т7 and Т8. `node rush.mjs [json]` |
| `draw.mjs` | the sheets `fabric-*.svg`. `node draw.mjs [map|cut]` |

It reads [city-net](../city-net/README.md), city-local and city-people; nothing is typed twice. A run takes a few seconds.

What was found on the way:

- the old map `net-map.svg` showed 73 pieces out of 252: no light works, no yards, no streets. But the ground between them was
  empty for real: the drawing scatters its works over 24 km, some behind the bank;
- filling 300 km² of gaps is more than 671 thousand people can use, so the works moved in and the rest became desert;
- the guesses of `needs` were set before the first run, except `gather.near`: 1.2 km left the yards without ground, 1.45 left
  4.7 % of reserve, so it is 1.35;
- the first map kept three bays with narrow necks inside the border (85, 8 and 1 ha), found by Т4; the script now gives a closed
  hole to the yards and drops a crumb that touches nothing.
