//! Stateless wire format: only accepted commands survive in a save.
use crate::JsResult;
use cascade_core::workshop::{Action, Workshop};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Hangar(Workshop);

#[wasm_bindgen]
impl Hangar {
    #[wasm_bindgen(constructor)]
    pub fn new(history: &str) -> JsResult<Hangar> {
        let actions: Vec<Action> = serde_json::from_str(history)?;
        Ok(Self(Workshop::replay(&actions).map_err(JsError::new)?))
    }

    pub fn act(&mut self, command: &str) -> JsResult<()> {
        let action = serde_json::from_str(command)?;
        self.0.apply(action).map_err(JsError::new)
    }

    pub fn view(&self) -> JsResult<String> {
        let state = self.0.state();
        let mut view = state.clone();
        for item in &mut view.items {
            item.passport.stock = state.stock(item.id);
        }
        Ok(serde_json::to_string(&serde_json::json!({
            "state":view, "metrics":state.metrics(), "total":state.totals()
        }))?)
    }

    pub fn save(&self) -> JsResult<String> {
        Ok(serde_json::to_string(self.0.journal())?)
    }
}
