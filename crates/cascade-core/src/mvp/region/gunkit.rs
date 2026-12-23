//! Weapons that fold, weapons in parts, and the case they are put together on
//! (ADR 0091).
//!
//! A weapon is its parts (`region/forge.rs`), and three things follow from
//! them here. How long it is: from the butt to the muzzle of this very barrel.
//! How it folds: the body knows its joints; a folded weapon is shorter, goes
//! into a bag and does not fire until it is unfolded by hand. And what is left
//! when parts come off: the same thing with a shorter passport (its number,
//! its owner, the units in its cell stay with the body), every part a thing of
//! its own with its grams, its quality and its owner.
//!
//! A bench puts them together again: one of the big ones, or the micro-bench,
//! a case out of the pack that is put down and opened by hand. Whatever is
//! done on it, no gram and no part appears or is lost.
//!
//! The butt of a long weapon belongs to its body (one part, one quality) and
//! still comes off: it is a `piece`, its grams are taken out of the body's.

#[cfg(test)]
mod tests;

use super::super::World;
use super::super::economy::Res;
use super::super::math::dist;
use super::Region;
use super::forge::{Order, SHOP_Q};
use super::person::{TLoc, Thing};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

pub const GUNKIT_JSON: &str = include_str!("../../../data/mvp-gunkit.json");
/// The debugger's starts: the bench in the pack and a rifle on the back; the
/// bench open with the rifle in its clamps; two weapons that fold.
pub const STAGES: &[&str] = &["start", "open", "fold"];
/// The butt that comes off a body, as acts and passports name it.
const STOCK: &str = "stock";

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct BenchDef {
    pub thing: String,
    pub reach: f64,
    pub open_s: f64,
    /// The slots without which a weapon does not fire.
    pub need: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FoldDef {
    pub s: f64,
    /// Where the front half turns, the nose of the folded weapon, where the
    /// muzzle of a barrel pushed back stops: millimetres before the grip.
    pub hinge: i64,
    pub nose: i64,
    pub slide: i64,
}

/// The butt that comes off: whole grams out of the body's own.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ButtDef {
    pub name: String,
    pub g: i64,
    pub mm: i64,
    pub bare: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct BodyDef {
    pub front: i64,
    pub back: i64,
    #[serde(rename = "in")]
    pub pushed: i64,
    pub fold: String,
    pub stock: Option<ButtDef>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct KitData {
    pub bench: BenchDef,
    pub fold: FoldDef,
    pub bodies: BTreeMap<String, BodyDef>,
    pub coils: BTreeMap<String, i64>,
    pub barrels: BTreeMap<String, i64>,
    pub muzzles: BTreeMap<String, i64>,
    pub mm: BTreeMap<String, i64>,
}

impl KitData {
    pub fn load() -> KitData {
        serde_json::from_str(GUNKIT_JSON).expect("data/mvp-gunkit.json parses")
    }
}

/// A weapon that is being folded or unfolded in the hand.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Turn {
    pub thing: String,
    /// What it will be at the end.
    pub folded: bool,
    pub t0: f64,
    pub t1: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Gunkit {
    pub data: Arc<KitData>,
    pub turn: Option<Turn>,
}

impl Gunkit {
    pub fn new(_r: &Region) -> Gunkit {
        Gunkit {
            data: Arc::new(KitData::load()),
            turn: None,
        }
    }
}

/// The part's own data for the page (`region().gunkit`).
pub fn fixed() -> Value {
    serde_json::from_str(GUNKIT_JSON).unwrap_or(Value::Null)
}

/// The mark «put together, not checked» goes off a passport.
pub(super) fn checked(m: &mut Value) {
    if let Some(o) = m.as_object_mut() {
        o.remove("loose");
    }
}

/// What has come off a weapon besides the parts of its slots.
fn off(m: &Value, what: &str) -> bool {
    m["off"]
        .as_array()
        .is_some_and(|l| l.iter().any(|x| x == what))
}

/// The mark of a passport's part, or null: whose it is when not the weapon's.
fn whose(p: &Value, t: &Thing) -> (Option<String>, bool) {
    match p["from"].as_object() {
        Some(f) => (
            f.get("owner").and_then(Value::as_str).map(str::to_string),
            f.get("stolen").and_then(Value::as_bool).unwrap_or(false),
        ),
        None => (t.owner.clone(), t.stolen),
    }
}

/// The same mark for a unit that goes into a weapon.
fn mark(x: &Thing, t: &Thing) -> Value {
    if (&x.owner, x.stolen) == (&t.owner, t.stolen) {
        return Value::Null;
    }
    json!({"owner": x.owner, "stolen": x.stolen})
}

impl World {
    pub(crate) fn kdata(&self) -> Arc<KitData> {
        self.region.gunkit.data.clone()
    }

    // ----- what follows from the parts -----

    /// The passport of a weapon; a factory one has the factory's parts.
    fn kit_passport(&self, t: &Thing) -> Option<Value> {
        let w = self.region.forge.data.weapons.get(&t.kind)?;
        let mut m = t.module.clone().unwrap_or_else(|| json!({}));
        if !m["parts"].is_object() {
            let mut parts = json!({});
            for (slot, id) in &w.factory {
                parts[slot.as_str()] = json!({"id": id, "q": SHOP_Q, "own": false});
            }
            m["type"] = json!("weapon");
            m["weapon"] = json!(t.kind);
            m["own"] = json!(false);
            m["parts"] = parts;
        }
        Some(m)
    }

    /// The part in a slot of a weapon.
    fn kit_part(&self, t: &Thing, slot: &str) -> Option<String> {
        let w = self.region.forge.data.weapons.get(&t.kind)?;
        match t.module.as_ref().map(|m| &m["parts"]) {
            Some(p) if p.is_object() => p[slot]["id"].as_str().map(str::to_string),
            _ => w.factory.get(slot).cloned(),
        }
    }

    fn kit_body(&self, t: &Thing) -> Option<BodyDef> {
        let id = self.kit_part(t, "body")?;
        self.region.gunkit.data.bodies.get(&id).cloned()
    }

    /// What a weapon lacks to fire: the name of the unit.
    fn kit_missing(&self, t: &Thing) -> Option<String> {
        let w = self.region.forge.data.weapons.get(&t.kind)?;
        let m = t.module.as_ref()?;
        if m["parts"].is_object()
            && let Some(slot) = (self.region.gunkit.data.bench.need)
                .iter()
                .find(|s| m["parts"][s.as_str()]["id"].as_str().is_none())
        {
            let name = w.slots.iter().find(|s| s.slot == *slot);
            return Some(name.map_or(slot.clone(), |s| s.name.to_lowercase()));
        }
        off(m, STOCK).then(|| "приклад".into())
    }

    /// The longest side of a weapon or of a part as it is now, centimetres;
    /// `None`: not a thing of this part, the table knows it.
    pub(crate) fn gunkit_cm(&self, t: &Thing) -> Option<i64> {
        let k = &self.region.gunkit.data;
        let cm = |mm: i64| (mm + 5) / 10;
        let m = t.module.as_ref();
        match m.map(|m| (m["type"].as_str(), m)) {
            Some((Some("part"), m)) => {
                let id = m["part"].as_str()?;
                let body = || k.bodies.get(id).map(|b| b.front + b.back);
                return k.mm.get(id).copied().or_else(body).map(cm);
            }
            Some((Some("piece"), m)) => {
                let b = k.bodies.get(m["of"].as_str()?)?;
                return b.stock.as_ref().map(|s| cm(s.mm));
            }
            _ => {}
        }
        let b = self.kit_body(t)?;
        let at = |slot: &str, of: &BTreeMap<String, i64>| {
            self.kit_part(t, slot).and_then(|id| of.get(&id).copied())
        };
        let end = at("barrel", &k.barrels)
            .map(|z| z + at("muzzle", &k.muzzles).unwrap_or(0))
            .or_else(|| at("coil", &k.coils))
            .unwrap_or(b.front);
        let bare = b
            .stock
            .as_ref()
            .filter(|_| m.is_some_and(|m| off(m, STOCK)));
        let back = match bare {
            Some(s) => s.bare,
            None if t.folded || self.kit_missing(t).is_some() => b.pushed,
            None => b.back,
        };
        Some(cm(match b.fold.as_str() {
            "middle" if t.folded => k.fold.nose + back.max(end - 2 * k.fold.hinge),
            "slide" if t.folded => k.fold.slide + at("muzzle", &k.muzzles).unwrap_or(0) + back,
            _ => end + back,
        }))
    }

    /// Litres that a weapon in parts takes: the table's without what is off.
    pub(crate) fn gunkit_vol(&self, t: &Thing) -> Option<f64> {
        let w = self.region.forge.data.weapons.get(&t.kind)?;
        let m = t.module.as_ref()?;
        let gone = |s: &&String| m["parts"].is_object() && m["parts"][s.as_str()].is_null();
        let n = w.factory.keys().filter(gone).count() + usize::from(off(m, STOCK));
        let part = self.thing_def("part").map_or(0.0, |d| d.vol);
        let vol = self.thing_def(&t.kind)?.vol;
        (n > 0).then(|| (vol - part * n as f64).max(1.0))
    }

    /// Why a weapon does not fire as it is now: folded, in the middle of a
    /// fold, not whole, not checked after it was put together.
    pub(crate) fn gunkit_ready(&self, t: &Thing) -> Res<()> {
        if let Some(n) = self.kit_missing(t) {
            return Err(format!("оружие в разборе: не хватает узла «{n}»"));
        }
        if t.module.as_ref().is_some_and(|m| m["loose"] == true) {
            return Err("оружие собрано, но не проверено: верните его на верстак".into());
        }
        let turn = self.region.gunkit.turn.as_ref();
        if turn.is_some_and(|u| u.thing == t.id) {
            return Err("оружие ещё раскладывается".into());
        }
        if t.folded {
            return Err("оружие сложено: сначала разложите (F)".into());
        }
        Ok(())
    }

    /// The same for the weapon of a kind that the player uses.
    pub(crate) fn gunkit_fires(&self, kind: &str) -> Res<()> {
        self.forge_gun_thing(kind)
            .map_or(Ok(()), |t| self.gunkit_ready(t))
    }

    /// Nobody buys half a weapon, and the big bench takes one with its butt.
    pub(crate) fn gunkit_whole(&self, t: &Thing) -> Res<()> {
        match self.kit_missing(t) {
            Some(n) => Err(format!("оружие в разборе: не хватает узла «{n}»")),
            None => Ok(()),
        }
    }

    /// Why a thing cannot leave its place: an open micro-bench.
    pub(crate) fn gunkit_holds(&self, t: &Thing) -> Option<String> {
        let k = &self.region.gunkit.data.bench;
        (t.kind == k.thing && Self::kit_is_open(t))
            .then(|| "микроверстак разложен: сначала сложите его".into())
    }

    // ----- the bench -----

    fn kit_is_open(t: &Thing) -> bool {
        t.module.as_ref().is_some_and(|m| m["open"] == true)
    }

    /// The micro-bench of an act, put down and within the reach of the hands.
    fn kit_bench(&self, a: &Value) -> Res<Thing> {
        let p = self.actor_pos(a)?;
        let k = &self.region.gunkit.data.bench;
        let b = a["bench"]
            .as_str()
            .and_then(|id| self.thing(id))
            .filter(|t| t.kind == k.thing)
            .ok_or("здесь нет микроверстака")?;
        if !matches!(b.loc, TLoc::World { .. } | TLoc::Aboard { .. }) {
            return Err("сначала поставьте микроверстак: на землю или на стол".into());
        }
        let d = dist(self.thing_pos(&b).ok_or("здесь нет микроверстака")?, p);
        if d > k.reach {
            return Err(format!("далеко: {d:.1} м, нужно {} м", k.reach));
        }
        Ok(b)
    }

    /// The weapon in the clamps of a micro-bench.
    fn kit_gun(&self, bench: &str) -> Option<&Thing> {
        self.region
            .person
            .things
            .iter()
            .find(|t| matches!(&t.loc, TLoc::Box { id } if id == bench))
    }

    /// The open bench of an act and the weapon in its clamps.
    fn kit_work(&self, a: &Value) -> Res<(Thing, Thing)> {
        let b = self.kit_bench(a)?;
        if !Self::kit_is_open(&b) {
            return Err("сначала разложите микроверстак".into());
        }
        let g = self.kit_gun(&b.id).cloned();
        Ok((b, g.ok_or("в зажимах ничего нет")?))
    }

    /// The hand will be free: what it holds has where to go.
    fn kit_hand(&self) -> Res<()> {
        match self.thing_in_hand() {
            Some(h) if self.stow_place(&h).is_none() => {
                Err("руки заняты: положите то, что несёте (X)".into())
            }
            _ => Ok(()),
        }
    }

    // ----- acts -----

    pub(crate) fn gunkit_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "gunkit_fold" => self.a_gunkit_fold(a),
            "gunkit_open" => self.a_gunkit_open(a, true),
            "gunkit_shut" => self.a_gunkit_open(a, false),
            "gunkit_clamp" => self.a_gunkit_clamp(a),
            "gunkit_off" => self.a_gunkit_off(a),
            "gunkit_on" => self.a_gunkit_on(a),
            "gunkit_check" => self.a_gunkit_check(a),
            "gunkit_take" => self.a_gunkit_take(a),
            _ => return None,
        })
    }

    /// `gunkit_fold {thing?, on?}`: the weapon in the hand is folded (`on`) or
    /// unfolded; both take the hands `fold.s` seconds.
    fn a_gunkit_fold(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let t = self
            .thing_in_hand()
            .filter(|t| t.loc == TLoc::Hand && self.kit_body(t).is_some())
            .filter(|t| a["thing"].as_str().is_none_or(|id| id == t.id))
            .ok_or("возьмите оружие в руку")?;
        let on = a["on"].as_bool().unwrap_or(!t.folded);
        if self.region.gunkit.turn.is_some() {
            return Err("подождите: оружие ещё складывается".into());
        }
        if on == t.folded {
            return Ok(json!({"thing": t.id, "folded": on, "s": 0.0}));
        }
        self.gunkit_whole(&t)?;
        if on && self.kit_body(&t).is_some_and(|b| b.fold.is_empty()) {
            let part = self.kit_part(&t, "body");
            let name = part.and_then(|id| self.region.forge.data.parts.get(&id));
            return Err(match name {
                Some(p) => format!(
                    "не складывается: {}. Разберите на верстаке",
                    p.name.to_lowercase()
                ),
                None => "это оружие не складывается".into(),
            });
        }
        if self.fight.fighter.reload_until.is_some() {
            return Err("перезарядка".into());
        }
        let s = self.region.gunkit.data.fold.s;
        self.region.gunkit.turn = Some(Turn {
            thing: t.id.clone(),
            folded: on,
            t0: self.t,
            t1: self.t + s,
        });
        self.fact("gunkit_fold", json!({"thing": t.id, "on": on, "s": s}));
        Ok(json!({"thing": t.id, "folded": on, "s": s}))
    }

    /// `gunkit_open {bench}`, `gunkit_shut {bench}`: the case is unfolded where
    /// it stands and folded again, empty.
    fn a_gunkit_open(&mut self, a: &Value, on: bool) -> Res<Value> {
        let b = self.kit_bench(a)?;
        if !on && self.kit_gun(&b.id).is_some() {
            return Err("сначала заберите оружие из зажимов".into());
        }
        if let Some(x) = self.region.person.get_mut(&b.id) {
            x.module = Some(json!({"type": "microbench", "open": on}));
        }
        self.fact("gunkit_open", json!({"bench": b.id, "on": on}));
        Ok(json!({"bench": b.id, "open": on}))
    }

    /// `gunkit_clamp {bench, thing?}`: a weapon of the player into the clamps.
    fn a_gunkit_clamp(&mut self, a: &Value) -> Res<Value> {
        let b = self.kit_bench(a)?;
        if !Self::kit_is_open(&b) {
            return Err("сначала разложите микроверстак".into());
        }
        if self.kit_gun(&b.id).is_some() {
            return Err("зажимы заняты".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id),
            None => self.thing_in_hand(),
        }
        .filter(Thing::carried)
        .ok_or("возьмите оружие в руку")?;
        let m = self
            .kit_passport(&t)
            .filter(|_| self.kit_body(&t).is_some())
            .ok_or("в зажимы ставят оружие")?;
        if t.owner.is_some() && !t.stolen {
            return Err("оно ещё не ваше: сначала оплатите".into());
        }
        if t.folded || self.region.gunkit.turn.is_some() {
            return Err("сначала разложите оружие (F)".into());
        }
        // Whose cell the old fields hold is settled while it is still carried.
        self.arms_sync();
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.module = Some(m);
        }
        self.thing_move(&t.id, TLoc::Box { id: b.id.clone() });
        self.fact("gunkit_clamp", json!({"bench": b.id, "thing": t.id}));
        Ok(json!({"bench": b.id, "thing": t.id}))
    }

    /// `gunkit_off {bench, slot}`: one unit off the weapon in the clamps, into
    /// the hand. `slot`: a slot of the weapon or `stock`.
    fn a_gunkit_off(&mut self, a: &Value) -> Res<Value> {
        let (b, t) = self.kit_work(a)?;
        let slot = a["slot"].as_str().ok_or("нет slot")?.to_string();
        self.kit_hand()?;
        let id = self.kit_strip(&t, &slot)?;
        self.thing_to_hand(&id)?;
        self.fact(
            "gunkit_off",
            json!({"bench": b.id, "gun": t.id, "slot": slot, "thing": id}),
        );
        Ok(json!({"thing": id, "slot": slot}))
    }

    /// One unit comes off a weapon and is a thing of its own (nowhere yet).
    fn kit_strip(&mut self, t: &Thing, slot: &str) -> Res<String> {
        let (d, k) = (self.fdata(), self.kdata());
        let mut m = self.kit_passport(t).ok_or("это не оружие")?;
        let body = m["parts"]["body"].clone();
        if slot == STOCK {
            let of = body["id"].as_str().unwrap_or("").to_string();
            let s = (k.bodies.get(&of).and_then(|b| b.stock.clone()))
                .ok_or("приклад здесь не снимается")?;
            if off(&m, STOCK) {
                return Err("приклад уже снят".into());
            }
            // A butt of another body of this kind kept its own quality.
            let mine = if m["butt"].is_object() {
                m["butt"].clone()
            } else {
                body
            };
            if let Some(o) = m.as_object_mut() {
                o.remove("butt");
            }
            m["off"] = json!([STOCK]);
            m["loose"] = json!(true);
            let (owner, stolen) = whose(&mine, t);
            let id = self.thing_make(
                "part",
                json!({"name": s.name, "g": s.g, "quality": mine["q"], "owner": owner, "stolen": stolen,
                       "module": {"type": "piece", "piece": STOCK, "of": of, "q": mine["q"], "own": mine["own"], "by": "вы"}}),
                TLoc::Gone,
            );
            self.kit_write(&t.id, m, -s.g);
            return Ok(id);
        }
        if slot == "body" {
            return Err("корпус держит всё остальное".into());
        }
        let p = m["parts"][slot].clone();
        let part = p["id"].as_str().ok_or("этого узла здесь нет")?.to_string();
        if slot == "coil" && m["parts"]["cell"].is_object() {
            return Err("катушка под током: сначала снимите ячейку".into());
        }
        for (s, x) in m["parts"].as_object().into_iter().flatten() {
            let holds = x["id"].as_str().and_then(|id| d.parts.get(id));
            if let Some(def) = holds.filter(|def| s != slot && def.needs.iter().any(|n| n == slot))
            {
                return Err(format!("сначала снимите: {}", def.name.to_lowercase()));
            }
        }
        let def = d.parts.get(&part).ok_or("нет такой детали")?;
        let dead = p["dead"] == true;
        let name = d.weapons[&t.kind].slots.iter().find(|s| s.slot == slot);
        let mut name = match name {
            Some(s) if dead => format!("{}: не работает", s.name),
            _ => def.name.clone(),
        };
        // What is left in a cell goes with the cell.
        let left = (slot == "cell").then(|| self.arms_cell_of(&t.id, &t.kind));
        if let Some(n) = left.filter(|n| !dead && *n < self.kit_holds(&t.kind, &m["parts"])) {
            name += &match n {
                0 => ", пустая".into(),
                n => format!(", осталось {n}"),
            };
        }
        if let Some(o) = m["parts"].as_object_mut() {
            o.remove(slot);
        }
        m["loose"] = json!(true);
        let (owner, stolen) = whose(&p, t);
        let id = self.thing_make(
            "part",
            json!({"name": name, "g": def.g, "quality": p["q"], "owner": owner, "stolen": stolen,
                   "module": {"type": "part", "part": part, "q": p["q"], "own": p["own"], "by": "вы", "dead": dead}}),
            TLoc::Gone,
        );
        self.kit_write(&t.id, m, -def.g);
        if let Some(n) = left {
            if let Some(m) = (self.region.person.get_mut(&id)).and_then(|x| x.module.as_mut()) {
                m["left"] = json!(n);
            }
            self.kit_charge(t, 0);
        }
        Ok(id)
    }

    /// A weapon gets its changed passport and its changed mass.
    fn kit_write(&mut self, id: &str, mut m: Value, g: i64) {
        let own = m["parts"]
            .as_object()
            .is_some_and(|p| p.values().any(|p| p["own"] == true));
        m["own"] = json!(own);
        if let Some(x) = self.region.person.get_mut(id) {
            x.empty_g += g;
            x.module = Some(m);
        }
    }

    /// What a carried thing would be on a weapon: its slot, or why it is not
    /// for it.
    fn kit_fits(&self, t: &Thing, x: &Thing) -> Res<String> {
        let d = &self.region.forge.data;
        let w = d.weapons.get(&t.kind).ok_or("это не оружие")?;
        let m = self.kit_passport(t).ok_or("это не оружие")?;
        let p = x.module.as_ref().ok_or("это не деталь оружия")?;
        if p["type"] == "piece" {
            if p["of"] != m["parts"]["body"]["id"] {
                return Err("этот приклад от другого корпуса".into());
            }
            return if off(&m, STOCK) {
                Ok(STOCK.into())
            } else {
                Err("приклад уже стоит".into())
            };
        }
        let id = p["part"].as_str().ok_or("это не деталь оружия")?;
        let def = d.parts.get(id).ok_or("это не деталь оружия")?;
        if p["job"].is_string() {
            return Err("это узел заказчика: его место на верстаке цеха".into());
        }
        let opts =
            |s: &super::forge::data::SlotDef| s.slot == def.slot && s.opts.iter().any(|o| o == id);
        if !w.slots.iter().any(opts) {
            return Err("эта деталь сюда не встаёт".into());
        }
        if p["dead"] == true {
            return Err("этот узел не работает: нужен новый".into());
        }
        if m["parts"][def.slot.as_str()].is_object() {
            return Err("место занято: сначала снимите старый узел".into());
        }
        for n in &def.needs {
            if m["parts"][n.as_str()].is_null() {
                let s = w.slots.iter().find(|s| s.slot == *n);
                let name = s.map_or(n.clone(), |s| s.name.to_lowercase());
                return Err(format!("сначала поставьте узел «{name}»"));
            }
        }
        Ok(def.slot.clone())
    }

    /// `gunkit_on {bench, thing? | slot?}`: a unit from the hand or the pack
    /// goes to its place on the weapon in the clamps and is locked there.
    fn a_gunkit_on(&mut self, a: &Value) -> Res<Value> {
        let (b, t) = self.kit_work(a)?;
        let x = match (a["thing"].as_str(), a["slot"].as_str()) {
            (Some(id), _) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("этой детали у вас нет")?,
            (_, slot) => self.kit_find(&t, slot).ok_or("у вас нет этой детали")?,
        };
        let slot = self.kit_join(&t, &x)?;
        self.fact(
            "gunkit_on",
            json!({"bench": b.id, "gun": t.id, "slot": slot, "thing": x.id}),
        );
        Ok(json!({"slot": slot, "thing": x.id}))
    }

    /// A carried unit for a free place of a weapon, the one in the hand first.
    fn kit_find(&self, t: &Thing, slot: Option<&str>) -> Option<Thing> {
        let mut l: Vec<&Thing> = self
            .region
            .person
            .things
            .iter()
            .filter(|x| x.kind == "part" && x.carried())
            .filter(|x| {
                self.kit_fits(t, x)
                    .is_ok_and(|s| slot.is_none_or(|w| w == s))
            })
            .collect();
        l.sort_by_key(|x| x.loc != TLoc::Hand);
        l.first().map(|x| (*x).clone())
    }

    /// A unit goes onto a weapon: the thing is gone, the passport has it.
    fn kit_join(&mut self, t: &Thing, x: &Thing) -> Res<String> {
        let slot = self.kit_fits(t, x)?;
        let mut m = self.kit_passport(t).ok_or("это не оружие")?;
        let p = x.module.clone().unwrap_or_default();
        let mut one = json!({"q": p["q"].as_i64().unwrap_or(SHOP_Q), "own": p["own"] == true});
        let from = mark(x, t);
        if !from.is_null() {
            one["from"] = from;
        }
        if slot == STOCK {
            if let Some(o) = m.as_object_mut() {
                o.remove("off");
            }
            let body = &m["parts"]["body"];
            if one["q"] != body["q"] || one["own"] != body["own"] || one["from"] != body["from"] {
                m["butt"] = one;
            }
        } else {
            one["id"] = p["part"].clone();
            m["parts"][slot.as_str()] = one;
        }
        m["loose"] = json!(true);
        let g = x.empty_g;
        self.thing_gone(&x.id, "в оружие");
        self.kit_write(&t.id, m, g);
        // A cell off a weapon brings what was left in it; one from a shelf
        // brings nothing, the weapon keeps what it had.
        if let Some(n) = p["left"].as_i64().filter(|_| slot == "cell") {
            self.kit_charge(t, n);
        }
        Ok(slot)
    }

    /// `gunkit_check {bench}`: current through the coil, three lamps: the
    /// weapon in the clamps is whole and fires again.
    fn a_gunkit_check(&mut self, a: &Value) -> Res<Value> {
        let (b, t) = self.kit_work(a)?;
        if let Some(n) = self.kit_missing(&t) {
            return Err(format!("не хватает узла «{n}»"));
        }
        let mut m = self.kit_passport(&t).ok_or("это не оружие")?;
        let dead = |p: &serde_json::Map<String, Value>| p.values().any(|p| p["dead"] == true);
        if m["parts"].as_object().is_some_and(dead) {
            return Err("не стреляет: показания не в норме".into());
        }
        checked(&mut m);
        self.kit_write(&t.id, m, 0);
        self.kit_charge(&t, self.arms_cell_of(&t.id, &t.kind));
        self.fact("gunkit_check", json!({"bench": b.id, "thing": t.id}));
        Ok(json!({"thing": t.id, "ok": true}))
    }

    /// How many units the cell among these parts holds; 0 without a cell.
    fn kit_holds(&self, kind: &str, parts: &Value) -> i64 {
        if parts["cell"].is_null() {
            return 0;
        }
        let n = super::forge::numbers(&self.region.forge.data, kind, parts);
        n.get("battery").copied().unwrap_or(0.0).floor() as i64
    }

    /// So many units are in a weapon now, as far as its cell holds them.
    fn kit_charge(&mut self, t: &Thing, units: i64) {
        let m = self.thing(&t.id).and_then(|t| t.module);
        let parts = m.map_or(Value::Null, |m| m["parts"].clone());
        self.kit_units(t, units.min(self.kit_holds(&t.kind, &parts)));
    }

    fn kit_units(&mut self, t: &Thing, units: i64) {
        let using = self.region.arms.using.get(&t.kind) == Some(&t.id);
        if using && matches!(t.kind.as_str(), "carbine" | "pistol") {
            self.arms_set_cell(&t.kind, units);
        } else {
            self.region.arms.cells.insert(t.id.clone(), units);
        }
    }

    /// Whose a unit is that comes off the player's weapon in the cradle of the
    /// big bench; what is a customer's has the mark of its job instead.
    pub(crate) fn gunkit_whose(&self, o: &Order, from: &Value) -> (Option<String>, bool) {
        let gun = o.thing.as_deref().filter(|_| o.job.is_none());
        gun.and_then(|id| self.thing(id))
            .map_or((None, false), |t| whose(&json!({"from": from}), &t))
    }

    /// The mark of a carried unit that goes into the weapon in the cradle.
    pub(crate) fn gunkit_from(&self, o: &Order, x: &Thing) -> Value {
        let gun = o.thing.as_deref().filter(|_| o.job.is_none());
        gun.and_then(|id| self.thing(id))
            .map_or(Value::Null, |t| mark(x, &t))
    }

    /// The big bench got a carried cell for the weapon in its cradle: what is
    /// left in it goes with it there too (forge.rs measures it by the new cell
    /// when the weapon is taken).
    pub(crate) fn gunkit_cell_in(&mut self, gun: Option<&str>, m: &Value) {
        let gun = gun.and_then(|id| self.thing(id));
        if let (Some(t), Some(n)) = (gun, m["left"].as_i64())
            && n > self.arms_cell_of(&t.id, &t.kind)
        {
            self.kit_units(&t, n);
        }
    }

    /// `gunkit_take {bench}`: the weapon out of the clamps into the hand, whole
    /// and checked, or as far as it was taken apart.
    fn a_gunkit_take(&mut self, a: &Value) -> Res<Value> {
        let (b, t) = self.kit_work(a)?;
        let loose = t.module.as_ref().is_some_and(|m| m["loose"] == true);
        if loose && self.kit_missing(&t).is_none() {
            return Err("собрано: сначала проверка".into());
        }
        let r = self.thing_to_hand(&t.id)?;
        self.fact("gunkit_take", json!({"bench": b.id, "thing": t.id}));
        Ok(json!({"thing": t.id, "away": r["away"], "whole": !loose}))
    }

    /// The big bench wants a body with its butt on: the player's own butt goes
    /// on by itself, without it the weapon does not go into the cradle.
    pub(crate) fn gunkit_mend(&mut self, t: &Thing) -> Res<()> {
        if t.folded {
            return Err("сначала разложите оружие (F)".into());
        }
        if !t.module.as_ref().is_some_and(|m| off(m, STOCK)) {
            return Ok(());
        }
        let x = self
            .kit_find(t, Some(STOCK))
            .ok_or("приклад снят, а его у вас нет: без него оружие не собрать")?;
        self.kit_join(t, &x).map(|_| ())
    }

    // ----- time, the page, the debugger -----

    pub(crate) fn gunkit_tick(&mut self, _dt: f64) {
        let Some(u) = self.region.gunkit.turn.clone() else {
            return;
        };
        let held = self
            .thing(&u.thing)
            .is_some_and(|t| matches!(t.loc, TLoc::Hand));
        if held && self.t + 1e-9 < u.t1 {
            return;
        }
        // Let go in the middle: it stays as it was.
        self.region.gunkit.turn = None;
        if !held {
            return;
        }
        if let Some(x) = self.region.person.get_mut(&u.thing) {
            x.folded = u.folded;
        }
        let cm = self.thing(&u.thing).and_then(|t| self.gunkit_cm(&t));
        self.fact(
            "gunkit_folded",
            json!({"thing": u.thing, "folded": u.folded, "cm": cm}),
        );
    }

    /// The state for the page: the turn in the hand, the micro-benches near
    /// and what their clamps hold.
    pub(crate) fn gunkit_json(&self) -> Value {
        let k = &self.region.gunkit.data.bench;
        let e = self.region.person.eyes;
        let mut benches = serde_json::Map::new();
        for t in &self.region.person.things {
            if t.kind != k.thing || !matches!(t.loc, TLoc::World { .. } | TLoc::Aboard { .. }) {
                continue;
            }
            let at = self.thing_pos(t);
            if !e.is_some_and(|e| at.is_some_and(|q| dist(q, e) < 70.0)) {
                continue;
            }
            let gun = self.kit_gun(&t.id);
            benches.insert(
                t.id.clone(),
                json!({"open": Self::kit_is_open(t),
                       "gun": gun.map(|g| self.thing_public(g)),
                       "cell": gun.map(|g| {
                           let m = self.kit_passport(g).unwrap_or_default();
                           [self.arms_cell_of(&g.id, &g.kind), self.kit_holds(&g.kind, &m["parts"])]
                       }),
                       "missing": gun.and_then(|g| self.kit_missing(g))}),
            );
        }
        json!({"turn": self.region.gunkit.turn, "benches": benches})
    }

    /// Prepare a start of the debugger.
    pub(crate) fn gunkit_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "gunkit" {
            return None;
        }
        self.region.gunkit.turn = None;
        // The same start each time, whatever was carried before: the carbine on
        // the back, the other mount, the hands and the pack free.
        let on_him = |t: &Thing| {
            use TLoc::{Hand, Hands, Pack, Sling, Sling2};
            matches!(t.loc, Pack | Hand | Hands | Sling | Sling2)
        };
        let things = &mut self.region.person.things;
        let own = things.iter().position(|t| t.kind == "carbine" && on_him(t));
        let own = own.map(|i| things.remove(i));
        things.retain(|t| !on_him(t));
        if let Some(mut c) = own {
            (c.loc, c.folded) = (TLoc::Sling, false);
            things.push(c);
        }
        let bench = self.kdata().bench.thing.clone();
        Some(match stage {
            "start" => {
                self.thing_make(&bench, Value::Null, TLoc::Pack);
                self.arms_give("rifle", Value::Null, 560, true);
                Ok(json!({"place": "works", "spot": "works_lane"}))
            }
            "open" => {
                let m = json!({"type": "microbench", "open": true});
                let Some(e) = self.region.person.eyes else {
                    return Some(Err("неизвестно, где вы стоите".into()));
                };
                // A step before the player, its handle to him (the lane looks along +x).
                let p = self.places.get("works").map_or(e, |pl| {
                    let l = pl.frame.to_local(e);
                    pl.frame.to_system([l[0] + 1.15, l[1], l[2]])
                });
                let at = TLoc::World {
                    pos: self.surface_under(p, 0.3).pos,
                    yaw: -std::f64::consts::FRAC_PI_2,
                };
                let b = self.thing_make(&bench, json!({"module": m}), at);
                let id = self.arms_give("rifle", Value::Null, 560, true);
                self.thing_move(&id, TLoc::Box { id: b.clone() });
                Ok(json!({"place": "works", "spot": "works_lane", "bench": b}))
            }
            "fold" => {
                self.arms_give("smg", Value::Null, 540, true);
                Ok(json!({"place": "works", "spot": "works_lane"}))
            }
            _ => return None,
        })
    }
}
