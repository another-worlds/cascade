//! Stateless wire format: only accepted commands survive in a save.
use crate::JsResult;
use cascade_core::day_one::{DayOne, PLANET, PLANET_RADIUS, RELAY, RIDGE, YARD};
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
        view(&self.0)
    }

    pub fn save(&self) -> JsResult<String> {
        Ok(serde_json::to_string(self.0.journal())?)
    }
}

fn view(workshop: &Workshop) -> JsResult<String> {
    let state = workshop.state();
    let mut view = state.clone();
    for item in &mut view.items {
        item.passport.stock = state.stock(item.id);
    }
    let fit: Vec<_> = state
        .items
        .iter()
        .filter(|item| matches!(item.plug, "R" | "T"))
        .map(|item| serde_json::json!({ "id":item.id, "fault":state.drive_fit(item.id).err() }))
        .collect();
    Ok(serde_json::to_string(&serde_json::json!({
        "state":view, "metrics":state.metrics(), "total":state.totals(),
        "drive":state.drive_diagnostics(), "drive_fit":fit
    }))?)
}

#[wasm_bindgen]
pub struct FirstDay(DayOne);

#[wasm_bindgen]
impl FirstDay {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self(DayOne::default())
    }

    pub fn observe(&mut self, x: f64, y: f64, z: f64, yard_height: f64) {
        self.0.observe_walker([x, y, z], yard_height);
    }

    // Only spatially checked actions are exposed to the playable page.
    pub fn command(&mut self, device: &str, action: &str) -> JsResult<()> {
        self.0
            .operate(serde_json::from_str(device)?, serde_json::from_str(action)?)
            .map_err(JsError::new)
    }

    pub fn take(&mut self, item: &str) -> JsResult<()> {
        self.0
            .take(serde_json::from_str(item)?)
            .map_err(JsError::new)
    }

    pub fn put(&mut self, device: &str, place: &str) -> JsResult<()> {
        self.0
            .put(serde_json::from_str(device)?, serde_json::from_str(place)?)
            .map_err(JsError::new)
    }

    pub fn device(&self, device: &str) -> JsResult<Vec<f64>> {
        Ok(self.0.device(serde_json::from_str(device)?).to_vec())
    }

    pub fn load_freight(&mut self) -> JsResult<()> {
        self.0.load_freight().map_err(JsError::new)
    }

    pub fn depart(&mut self) -> JsResult<()> {
        self.0.depart().map_err(JsError::new)
    }

    pub fn depart_to(&mut self, target: &str) -> JsResult<()> {
        self.0
            .depart_to(serde_json::from_str(target)?)
            .map_err(JsError::new)
    }

    pub fn fire(&mut self, x: f64, y: f64, z: f64) -> JsResult<()> {
        self.0.fire([x, y, z]).map_err(JsError::new)
    }

    pub fn recover_rotor(&mut self) -> JsResult<()> {
        self.0.recover_rotor().map_err(JsError::new)
    }

    pub fn combat(&self) -> JsResult<String> {
        Ok(serde_json::to_string(&self.0.encounter())?)
    }

    pub fn tick(&mut self, dt: f64, dock_ready: bool) {
        self.0.tick(dt, dock_ready);
    }

    pub fn layout(&self) -> JsResult<String> {
        Ok(serde_json::to_string(&serde_json::json!({
            "yard": YARD, "relay": RELAY, "ridge": RIDGE, "planet": PLANET, "planet_radius": PLANET_RADIUS
        }))?)
    }

    pub fn head(&self) -> Vec<f64> {
        self.0.head().to_vec()
    }

    pub fn travel(&self) -> JsResult<String> {
        Ok(serde_json::to_string(&serde_json::json!({
            "voyage": self.0.voyage(), "shipment": self.0.shipment(), "elapsed": self.0.elapsed
        }))?)
    }

    pub fn position(&self, item: &str) -> JsResult<Vec<f64>> {
        Ok(self
            .0
            .item_position(serde_json::from_str(item)?)
            .map_or_else(Vec::new, |p| p.to_vec()))
    }

    pub fn view(&self) -> JsResult<String> {
        view(self.0.workshop())
    }
}

impl Default for FirstDay {
    fn default() -> Self {
        Self::new()
    }
}
