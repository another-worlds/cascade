//! Hangar T-3 for the page `apps/greybox/hangar.html`. Only accepted commands
//! survive in a save; the page replays them on load.
use crate::JsResult;
use cascade_core::service::{
    ANCHOR, CATCH_MDEG, CATCH_MM, Command, DOCKS, GUIDE_MM, HALL, HAND_G, Hall, Kind, LIFT_MS,
    MODULE_SLOTS, PULL_MM, PUSH_MM, REACH, RUN_MM, SAFE_MV, SHIP_SLOTS, SITES,
};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct ServiceHall(Hall);

#[wasm_bindgen]
impl ServiceHall {
    /// The hall after a journal of accepted commands (`[]` for a new shift).
    #[wasm_bindgen(constructor)]
    pub fn new(history: &str) -> JsResult<ServiceHall> {
        let commands: Vec<Command> = serde_json::from_str(history)?;
        Ok(Self(Hall::replay(&commands).map_err(|e| JsError::new(&e))?))
    }

    /// The hall with hard conditions in its bay (a damaged bay, no gravity), which raise its install
    /// profile a step (ADR 0050), after a journal of accepted commands.
    #[wasm_bindgen(js_name = withConditions)]
    pub fn with_conditions(
        history: &str,
        bay_damaged: bool,
        zero_g: bool,
    ) -> JsResult<ServiceHall> {
        let commands: Vec<Command> = serde_json::from_str(history)?;
        let mut start = Hall::new();
        start.bay_damaged = bay_damaged;
        start.zero_g = zero_g;
        Ok(Self(
            Hall::replay_from(start, &commands).map_err(|e| JsError::new(&e))?,
        ))
    }

    /// Apply a command; a refusal throws its reason and changes nothing.
    pub fn act(&mut self, command: &str) -> JsResult<()> {
        let command: Command = serde_json::from_str(command)?;
        self.0.apply(command).map_err(|e| JsError::new(&e))
    }

    /// Would the command be accepted? Throws the reason if not.
    pub fn check(&self, command: &str) -> JsResult<()> {
        let command: Command = serde_json::from_str(command)?;
        self.0.check(command).map_err(|e| JsError::new(&e))
    }

    /// Move the world clock on: capacitor banks bleed down.
    pub fn advance(&mut self, to_ms: f64) {
        if to_ms.is_finite() && to_ms > 0.0 {
            self.0.advance(to_ms as u64);
        }
    }

    pub fn time(&self) -> f64 {
        self.0.time_ms as f64
    }

    /// The state for drawing: parts with their mass, root and whether they
    /// can come out now. Damage shows only after the tester read the part.
    pub fn view(&self) -> JsResult<String> {
        view_of(&self.0)
    }

    /// Fixed layout: where the hall is in the shared world, its size, the
    /// working points, the cart docks and the slots of each assembly.
    pub fn layout(&self) -> JsResult<String> {
        layout_of()
    }

    /// The journal of accepted commands, to keep the shift.
    pub fn save(&self) -> JsResult<String> {
        Ok(serde_json::to_string(self.0.journal())?)
    }
}

/// The hall for drawing (also the hall inside the day, `DayWorld::hall_view`).
pub(crate) fn view_of(h: &Hall) -> JsResult<String> {
    {
        let parts: Vec<_> = h
            .parts
            .iter()
            .map(|p| {
                let covered: Vec<Option<String>> = (0..p.kind.slots().len() as u8)
                    .map(|s| h.covered(p.id, s))
                    .collect();
                serde_json::json!({
                    "id": p.id, "kind": p.kind, "name": p.name, "place": p.place,
                    "tight": p.tight, "covered": covered, "root": h.root(p.id),
                    "mass_g": h.mass_g(p.id), "free": h.free(p.id),
                    "damaged": p.measured && p.damaged, "measured": p.measured,
                    "charge_mv": p.charge_mv, "certified": p.certified,
                    "health": h.health(p.id), "wear": h.wear(p.id), "history": p.history,
                })
            })
            .collect();
        Ok(serde_json::to_string(&serde_json::json!({
            "parts": parts, "tools": h.tools, "hand": h.hand, "cart": h.cart,
            "dock": h.dock(), "bus_on": h.bus_on, "ship_ready": h.ship_ready,
            "cleared": h.cleared(), "all_well": h.all_well(),
            // the install profile of the bay now, and whether it has power (ADR 0050)
            "profile": h.profile(), "powered": h.powered(),
            "time_ms": h.time_ms, "log": h.log, "ship_problems": h.ship_problems(),
            "total_g": h.total_g(), "commands": h.journal().len(),
            // the swap by hand (ADR 0043): the latch, the rollers, the fixator, the connector, the
            // cover of the breaker, the order on its way up the freight lift
            "cart_latched": h.cart_latched, "slide": h.slide, "fixed": h.fixed,
            "plugged": h.plugged, "guard_open": h.guard_open, "order_at": h.order_at,
            // the preflight check (ADR 0044): the lines of the last check, and the lines now
            "checked": h.checked, "preflight": h.preflight(), "bay_worked": h.bay_worked,
            "mech_hired": h.mech_hired, "mech_hand": h.mech_hand,
        }))?)
    }
}

/// The fixed layout of the hall.
pub(crate) fn layout_of() -> JsResult<String> {
    {
        let sites: Vec<_> = SITES.iter().map(|s| (s, s.local())).collect();
        let docks: Vec<_> = DOCKS.iter().map(|d| (d, d.local())).collect();
        let depth: Vec<_> = [
            Kind::Cover,
            Kind::GateDriver,
            Kind::Busbar,
            Kind::PowerStage,
            Kind::CapBank,
            Kind::CurrentSensor,
            Kind::ColdPlate,
            Kind::HatchPanel,
        ]
        .iter()
        .map(|k| (k, k.depth()))
        .collect();
        Ok(serde_json::to_string(&serde_json::json!({
            "anchor": ANCHOR, "hall": HALL, "reach": REACH, "hand_g": HAND_G,
            "safe_mv": SAFE_MV, "sites": sites, "docks": docks, "lift_ms": LIFT_MS,
            "rollers": {"run_mm": RUN_MM, "guide_mm": GUIDE_MM, "push_mm": PUSH_MM,
                "catch_mm": CATCH_MM, "catch_mdeg": CATCH_MDEG, "pull_mm": PULL_MM},
            "slots": {"ship": SHIP_SLOTS, "power_module": MODULE_SLOTS},
            "depth": depth,
        }))?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn view_and_layout_are_json() {
        let h = ServiceHall(Hall::new());
        let v: serde_json::Value = serde_json::from_str(&h.view().unwrap()).unwrap();
        assert!(v["parts"].as_array().unwrap().len() > 20);
        let l: serde_json::Value = serde_json::from_str(&h.layout().unwrap()).unwrap();
        assert_eq!(l["slots"]["power_module"].as_array().unwrap().len(), 9);
    }
}
