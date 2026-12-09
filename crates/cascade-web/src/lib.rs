//! # The world core in a browser
//!
//! The demo «Ферма и рынок» (farm and market) for `apps/sim2d`. The page
//! calls [`Demo`] and gets JSON back. The rules of the world stay in
//! `cascade-core`; this crate only chooses what to show.
//!
//! Build for the browser (see `.github/workflows/web.yml`):
//!
//! ```sh
//! cargo build -p cascade-web --release --target wasm32-unknown-unknown
//! wasm-bindgen target/wasm32-unknown-unknown/release/cascade_web.wasm \
//!     --target web --no-typescript --out-dir apps/sim2d/pkg
//! ```

mod sim;

pub use sim::{Item, Market, Memory, NEW_RECOVERY_BP, Report, Sim, View};

use wasm_bindgen::prelude::*;

type JsResult<T> = std::result::Result<T, JsError>;

/// The demo, for the page. Methods return JSON, or throw an error.
#[wasm_bindgen]
pub struct Demo {
    sim: Sim,
}

#[wasm_bindgen]
impl Demo {
    /// A new settlement made from `seed`.
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> Demo {
        Demo {
            sim: Sim::new(seed.into()),
        }
    }

    /// Fold the whole world, then show the node at `path` and its children.
    pub fn view(&mut self, path: &str) -> JsResult<String> {
        Ok(serde_json::to_string(&self.sim.view(path)?)?)
    }

    /// The water market now.
    pub fn market(&mut self) -> JsResult<String> {
        Ok(serde_json::to_string(&self.sim.market()?)?)
    }

    /// Fit the new membrane at `path` and prove it on a test stand.
    #[wasm_bindgen(js_name = fitMembrane)]
    pub fn fit_membrane(&mut self, path: &str) -> JsResult<()> {
        Ok(self.sim.fit_membrane(path)?)
    }

    /// `count` farms, from farm `from`, buy the design. Returns the index of
    /// the next farm.
    pub fn adopt(&mut self, from: u32, count: u32) -> JsResult<u32> {
        let next = self.sim.adopt(from as usize, count as usize)?;
        Ok(next as u32)
    }

    /// Farms in the settlement.
    #[wasm_bindgen(js_name = farmCount)]
    pub fn farm_count(&self) -> u32 {
        self.sim.farms().len() as u32
    }

    /// Start a fold test.
    #[wasm_bindgen(js_name = beginCycles)]
    pub fn begin_cycles(&mut self) -> JsResult<()> {
        Ok(self.sim.begin_cycles()?)
    }

    /// Do `count` more cycles. Returns the cycles done so far.
    pub fn cycles(&mut self, count: u32) -> JsResult<f64> {
        Ok(self.sim.cycles(count)? as f64)
    }

    /// End the fold test and compare the world with the world before it.
    #[wasm_bindgen(js_name = endCycles)]
    pub fn end_cycles(&mut self) -> JsResult<String> {
        Ok(serde_json::to_string(&self.sim.end_cycles()?)?)
    }
}
