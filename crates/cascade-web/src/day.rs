//! The world of «Первый день» for the page `apps/greybox/day1.html`
//! (ADR 0030). The page sends what the body does; the core answers with the
//! world or with the reason it refused.
use crate::JsResult;
use cascade_core::day::{Command, Day, REACH, V_FOOT, V_SHIP};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct DayWorld(Day);

#[wasm_bindgen]
impl DayWorld {
    /// The day after a journal of accepted commands (`[]` for a new day).
    #[wasm_bindgen(constructor)]
    pub fn new(history: &str) -> JsResult<DayWorld> {
        let commands: Vec<Command> = serde_json::from_str(history)?;
        Ok(Self(Day::replay(&commands)?))
    }

    /// Apply a command; a refusal throws its reason and changes nothing.
    pub fn act(&mut self, command: &str) -> JsResult<()> {
        let command: Command = serde_json::from_str(command)?;
        Ok(self.0.apply(command)?)
    }

    /// Would the command be accepted? Throws the reason if not.
    pub fn check(&self, command: &str) -> JsResult<()> {
        let command: Command = serde_json::from_str(command)?;
        Ok(self.0.check(command)?)
    }

    /// The world for drawing: things with their place and position, money,
    /// covers, frames, whether the ship has power.
    pub fn view(&self) -> JsResult<String> {
        let d = &self.0;
        let things: Vec<_> = d
            .things
            .iter()
            .map(|t| {
                serde_json::json!({
                    "id": t.id, "kind": t.kind, "design": t.design, "condition": t.condition,
                    "mass_g": t.mass_g, "place": t.place, "at": d.position(t.id).ok(),
                })
            })
            .collect();
        Ok(serde_json::to_string(&serde_json::json!({
            "t_ms": d.t_ms, "eyes": d.eyes, "seated": d.seated, "frames": d.frames,
            "locked": d.locked, "hacked": d.hacked, "hired": d.hired,
            "visor": d.visor, "wrist_up": d.wrist_up, "warps": d.warps,
            "open": d.open, "money": d.money, "ready": d.ready(), "things": things,
            "money_total": d.money_total(), "mass_total": d.mass_total(),
            // what the day needs of Hangar Т-3: whether «Стриж» is cleared to fly, and its bus (ADR 0042)
            "hall": {"ship_ready": d.hall.ship_ready, "bus_on": d.hall.bus_on, "cleared": d.hall.cleared()},
        }))?)
    }

    /// Hangar Т-3 inside the day, drawn as the hall alone draws it.
    pub fn hall_view(&self) -> JsResult<String> {
        crate::service::view_of(&self.0.hall)
    }

    /// The fixed layout of Hangar Т-3.
    pub fn hall_layout(&self) -> JsResult<String> {
        crate::service::layout_of()
    }

    /// The accepted commands, to save and replay.
    pub fn journal(&self) -> JsResult<String> {
        Ok(serde_json::to_string(self.0.journal())?)
    }

    /// The limits the page must keep, so it asks only what the core accepts.
    pub fn limits(&self) -> JsResult<String> {
        Ok(serde_json::to_string(&serde_json::json!({
            "reach": REACH, "v_foot": V_FOOT, "v_ship": V_SHIP,
        }))?)
    }
}
