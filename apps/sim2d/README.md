# 2D simulation view (track 3)

Checkpoint 3.3. First screen: the demo «Ферма и рынок» (farm and market).

The page is `index.html`. It runs the real world core in the browser:
`crates/cascade-web` compiles `cascade-core` to WebAssembly and gives the
page a small API that returns JSON. The page keeps no world state of its
own. It reads passports and sends the player's actions.

What the page shows:

- A settlement of 120 moisture farms, a city core and ice haulers. Zoom from
  the settlement to one membrane, and back.
- Every passport, with the label on every number: испытано, рассчитано,
  заявлено.
- The water market: demand, supply and the price.
- A player fits a 98 % membrane. The change goes up the cascade to the price.
  Then every farm buys the design, and the price falls.
- 10 000 cycles of collapse and expand. Then the whole world is compared, node
  by node, with the world before: nothing is lost.

## Build

The workflow `.github/workflows/web.yml` builds the page on each push to
`main` and puts it on the branch `web-build`. To build it yourself:

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked
sh apps/sim2d/build.sh
python3 -m http.server -d apps/sim2d/dist
```

Then open <http://localhost:8000>.

`index.html` is written for a Claude artifact: the artifact host adds the
document skeleton (doctype, charset, viewport). `build.sh` adds the same
skeleton for other hosts.
