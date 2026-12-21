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

mod day;
mod live;
mod mvp;
pub use mvp::MvpWorld;
mod service;
mod sim;
pub use day::DayWorld;
pub use service::ServiceHall;

pub use live::{ADOPT_PER_DAY, Actor, Bench, Live, MarketNow, Route, State};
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

/// «Ферма и рынок: время и перевозки», for the page. Methods return JSON, or
/// throw an error.
#[wasm_bindgen]
pub struct LiveDemo {
    live: Live,
}

#[wasm_bindgen]
impl LiveDemo {
    /// A new settlement made from `seed`, with the clock at day 1, 00:00.
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> JsResult<LiveDemo> {
        Ok(LiveDemo {
            live: Live::new(seed.into())?,
        })
    }

    /// Zoom to `path`.
    pub fn view(&mut self, path: &str) -> JsResult<String> {
        Ok(serde_json::to_string(&self.live.view(path)?)?)
    }

    /// Run `ticks` hours.
    pub fn step(&mut self, ticks: u32) -> JsResult<()> {
        Ok(self.live.step(ticks)?)
    }

    /// Everything the page draws, with the market history from tick `from`.
    pub fn state(&mut self, from: u32) -> JsResult<String> {
        Ok(serde_json::to_string(&self.live.state(from.into())?)?)
    }

    /// Take the part at `path` onto the workbench.
    #[wasm_bindgen(js_name = takeOut)]
    pub fn take_out(&mut self, path: &str) -> JsResult<()> {
        Ok(self.live.take_out(path)?)
    }

    /// Put a new 98 % membrane in place of the old one on the workbench.
    #[wasm_bindgen(js_name = swapMembrane)]
    pub fn swap_membrane(&mut self, path: &str) -> JsResult<()> {
        Ok(self.live.swap_membrane(path)?)
    }

    /// Test the new membrane on the stand.
    #[wasm_bindgen(js_name = testPart)]
    pub fn test_part(&mut self, path: &str) -> JsResult<()> {
        Ok(self.live.test_part(path)?)
    }

    /// Put the part at `path` back in its place.
    #[wasm_bindgen(js_name = putBack)]
    pub fn put_back(&mut self, path: &str) -> JsResult<()> {
        Ok(self.live.put_back(path)?)
    }

    /// The neighbours start to buy the design.
    #[wasm_bindgen(js_name = sellDesign)]
    pub fn sell_design(&mut self) -> JsResult<()> {
        Ok(self.live.sell_design()?)
    }
}
