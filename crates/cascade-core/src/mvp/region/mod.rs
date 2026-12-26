//! # The district «Купол» (gameplay, 2026-12-23)
//!
//! The trade network of the moon round the settlement: nodes that make and
//! use goods, graded roads between them, trucks, ground vehicles, the
//! person's needs and things in hand, law and reputation, the big bench,
//! the war for the roads, work at the machines and the stories that lead
//! through all of it. The contract with the page is `apps/mvp/GAMEPLAY.md`;
//! the data is `data/mvp-region.json` (goods, nodes, roads, vehicles,
//! things, organisations) and `data/mvp-region-places.json` (the places'
//! solids and spots).
//!
//! Every part is a module with its own state in [`Region`] and four
//! functions on [`World`]: `x_tick(dt)` runs it, `x_act(kind, a)` takes the
//! player's actions, `x_json()` answers the page (about five times a
//! second), `x_setup(scenario, stage)` prepares the debugger's starts.
//! Money and masses are whole (ADR 0003), every change is a fact (ADR 0004),
//! every action has an executor within reach (BODY-2).

/// An object of JSON that takes its values as they are. `json!` copies every
/// `Value` that it is given, once more at every depth, and the district's
/// state is made five times a second.
macro_rules! obj {
    ({ $($key:literal : $value:expr),* $(,)? }) => {{
        let mut m = serde_json::Map::new();
        $( m.insert($key.into(), serde_json::Value::from($value)); )*
        serde_json::Value::Object(m)
    }};
}

pub mod aid;
pub mod arms;
pub mod bay;
pub mod cabin;
pub mod calls;
pub mod daily;
pub mod data;
pub mod day;
pub mod diag;
pub mod fell;
pub mod folk;
pub mod forge;
pub mod geo;
pub mod gunkit;
pub mod helper;
pub mod labour;
pub mod law;
pub mod life;
pub mod locks;
pub mod machines;
pub mod net;
pub mod nodes;
pub mod oust;
pub mod person;
pub mod prison;
pub mod roads;
pub mod sever;
pub mod shift;
pub mod shops;
pub mod squads;
pub mod store;
pub mod story;
pub mod tare;
pub mod toss;
pub mod vehicle;
pub mod voice;
pub mod watch;

use super::World;
use super::economy::Res;
use super::math::{V3, dist, len, mad, norm, sub};
use super::places::Places;
use super::terrain::{MOON_CENTER, R_M, Terrain};
use data::RegionData;
use geo::Geo;
use roads::Roads;
use serde_json::{Value, json};

/// The district and everything that runs in it.
#[derive(Clone, Debug, Default)]
pub struct Region {
    /// False in a world without the settlement (some tests): nothing runs.
    pub on: bool,
    pub data: RegionData,
    pub geo: Geo,
    pub roads: Roads,
    pub net: net::Net,
    pub fleet: vehicle::Fleet,
    pub person: person::Person,
    pub law: law::Law,
    pub prison: prison::Prison,
    pub forge: forge::Forge,
    pub arms: arms::Armoury,
    pub gunkit: gunkit::Gunkit,
    pub diag: diag::Diag,
    pub helper: helper::Helper,
    pub aid: aid::Aid,
    pub calls: calls::Calls,
    pub voice: voice::Voice,
    pub sever: sever::Sever,
    pub bay: bay::Bay,
    pub fell: fell::Fell,
    pub life: life::Life,
    pub oust: oust::Oust,
    pub cabin: cabin::Cabin,
    pub squads: squads::Squads,
    pub labour: labour::Labour,
    pub shift: shift::Shift,
    pub tare: tare::Tares,
    pub story: story::Story,
    pub daily: daily::Daily,
    pub toss: toss::Toss,
    pub shops: shops::Shops,
    pub store: store::Stores,
    pub watch: watch::Watch,
    pub locks: locks::Locks,
    pub folk: folk::Folk,
}

impl Region {
    /// The district of a world: grades the roads into its terrain.
    pub fn new(seed: u64, places: &Places, terrain: &mut Terrain) -> Region {
        let Some(home) = places.get("settlement") else {
            return Region::default();
        };
        let data = RegionData::load();
        let geo = Geo::new(&home.frame);
        let flats: Vec<[f64; 3]> = places
            .list
            .iter()
            .filter(|(_, p)| {
                let d = dist(p.frame.origin, MOON_CENTER);
                (d - R_M).abs() < 20_000.0
            })
            .filter_map(|(_, p)| {
                let f = p.flatten.as_ref()?;
                let q = geo.xz(p.frame.origin);
                Some([q[0], q[1], f.radius])
            })
            .collect();
        let roads = Roads::new(&data, &geo, terrain, &flats);
        terrain.set_roads(roads.field(&geo, terrain));
        let mut r = Region {
            on: true,
            geo,
            roads,
            data,
            ..Region::default()
        };
        r.net = net::Net::new(seed, &r);
        r.fleet = vehicle::Fleet::new(&r, places, terrain);
        r.person = person::Person::new(seed, &r, places);
        r.law = law::Law::new(&r);
        r.prison = prison::Prison::new(seed, &r, places);
        r.forge = forge::Forge::new(seed, &r, places);
        r.arms = arms::Armoury::new(seed, &r);
        r.gunkit = gunkit::Gunkit::new(&r);
        r.diag = diag::Diag::load();
        r.helper = helper::Helper::load();
        r.aid = aid::Aid::load();
        r.calls = calls::Calls::load();
        r.life = life::Life::new();
        r.cabin = cabin::Cabin::load();
        r.squads = squads::Squads::new(seed, &r);
        r.labour = labour::Labour::new(seed, &r, places);
        r.shift = shift::Shift::new(seed, &r, places);
        r.tare = tare::Tares::new();
        r.story = story::Story::new(&r);
        r.shops = shops::Shops::new();
        r.store = store::Stores::new(places);
        r.watch = watch::Watch::new(places);
        r.locks = locks::Locks::new(places);
        r.folk = folk::Folk::new(seed, places);
        r.watch.enlist(&mut r.folk);
        r
    }
}

/// The debugger's starts that the district prepares: (scenario, stages).
/// `debug_setup {scenario, stage}` runs `region_setup`.
pub const SCENARIOS: &[(&str, &[&str])] = &[
    ("story_water", person::STAGES),
    ("hands", person::HANDS),
    ("story_forge", forge::STAGES),
    ("story_convoy", squads::STAGES),
    ("story_prison", prison::STAGES),
    ("story_shift", shift::STAGES),
    ("region", vehicle::STAGES),
    ("trade", net::STAGES),
    ("touch", daily::STAGES),
    ("cargo", tare::STAGES),
    ("arms", arms::STAGES),
    ("shops", shops::STAGES),
    ("stores", store::STAGES),
    ("watch", watch::STAGES),
    ("folk", folk::STAGES),
    ("gunkit", gunkit::STAGES),
    ("diag", diag::STAGES),
    ("bay", bay::STAGES),
    ("fell", fell::STAGES),
    ("helper", helper::STAGES),
    ("aid", aid::STAGES),
    ("calls", calls::STAGES),
];

/// Where the player wakes: the bed, the feet's system position beside it, and
/// how many things lie where they fell.
pub(crate) struct Bed {
    pub place: String,
    pub spot: String,
    pub feet: V3,
    pub left: usize,
}

impl World {
    /// Run the district for `dt` seconds of world time (at most 1 s).
    pub(crate) fn region_tick(&mut self, dt: f64) {
        if !self.region.on || dt <= 0.0 {
            return;
        }
        self.person_tick(dt);
        self.daily_tick(dt);
        self.hab_tick();
        self.toss_tick();
        self.vehicle_tick(dt);
        self.folk_tick();
        self.net_tick(dt);
        self.tare_tick(dt);
        self.store_tick(dt);
        self.labour_tick(dt);
        self.shift_tick(dt);
        self.forge_tick(dt);
        self.arms_tick(dt);
        self.shops_tick(dt);
        self.gunkit_tick(dt);
        self.watch_tick(dt);
        self.law_tick(dt);
        self.prison_tick(dt);
        self.locks_tick(dt);
        self.squads_tick(dt);
        self.helper_tick(dt);
        self.aid_tick(dt);
        self.calls_tick(dt);
        self.voice_tick(dt);
        self.sever_tick();
        self.bay_tick();
        self.fell_tick();
        self.life_tick(dt);
        self.oust_tick(dt);
        self.story_tick(dt);
    }

    /// An action of the district, or `None` when no part knows its kind.
    pub(crate) fn region_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        if !self.region.on {
            return None;
        }
        let no = self.law_cuffs(kind, a);
        let no = no.or_else(|| self.law_shut(kind, a));
        if let Some(no) = no.or_else(|| self.shops_guard(kind, a)) {
            return Some(Err(no));
        }
        self.person_act(kind, a)
            .or_else(|| self.vehicle_act(kind, a))
            .or_else(|| self.net_act(kind, a))
            .or_else(|| self.tare_act(kind, a))
            .or_else(|| self.store_act(kind, a))
            .or_else(|| self.labour_act(kind, a))
            .or_else(|| self.shift_act(kind, a))
            .or_else(|| self.forge_act(kind, a))
            .or_else(|| self.arms_act(kind, a))
            .or_else(|| self.shops_act(kind, a))
            .or_else(|| self.gunkit_act(kind, a))
            .or_else(|| self.diag_act(kind, a))
            .or_else(|| self.bay_act(kind, a))
            .or_else(|| self.fell_act(kind, a))
            .or_else(|| self.helper_act(kind, a))
            .or_else(|| self.aid_act(kind, a))
            .or_else(|| self.calls_act(kind, a))
            .or_else(|| self.oust_act(kind, a))
            .or_else(|| self.cabin_act(kind, a))
            .or_else(|| self.watch_act(kind, a))
            .or_else(|| self.law_act(kind, a))
            .or_else(|| self.prison_act(kind, a))
            .or_else(|| self.squads_act(kind, a))
            .or_else(|| self.story_act(kind, a))
            .or_else(|| self.daily_act(kind, a))
            .or_else(|| self.hab_act(kind, a))
            .or_else(|| self.locks_act(kind, a))
            .or_else(|| self.folk_act(kind, a))
    }

    /// The district's fixed part for the page: the data file and the roads.
    pub fn region_json(&self) -> Value {
        if !self.region.on {
            return Value::Null;
        }
        let mut v = self.region.data.raw.clone();
        v["roads"] = self.region.roads.json();
        v["origin"] = json!(self.region.geo.frame.origin);
        v["fleet"] = self.fleet_json();
        v["store"] = self.store_fixed();
        // Each part's own data file.
        for (k, x) in [
            ("net", net::fixed()),
            ("tare", tare::fixed()),
            ("labour", labour::fixed()),
            ("shift", shift::fixed()),
            ("forge", forge::fixed()),
            ("arms", arms::fixed()),
            ("shops", shops::fixed()),
            ("gunkit", gunkit::fixed()),
            ("diag", diag::fixed()),
            ("cabin", cabin::fixed()),
            ("law", law::fixed()),
            ("watch", watch::fixed()),
            ("prison", prison::fixed()),
            ("squads", squads::fixed()),
            ("story", story::fixed()),
            ("daily", daily::fixed()),
            ("machines", machines::fixed()),
            ("locks", locks::fixed()),
            ("hab", super::hab::fixed()),
            ("folk", folk::fixed()),
        ] {
            v[k] = x;
        }
        v
    }

    /// The district's changing part (about five times a second).
    pub fn region_state_json(&self) -> Value {
        if !self.region.on {
            return Value::Null;
        }
        obj!({
            "t": self.t,
            "person": self.person_json(),
            "vehicles": self.vehicle_json(),
            "net": self.net_json(),
            "tare": self.tare_json(),
            "store": self.store_json(),
            "labour": self.labour_json(),
            "shift": self.shift_json(),
            "forge": self.forge_json(),
            "arms": self.arms_json(),
            "shops": self.shops_state(),
            "gunkit": self.gunkit_json(),
            "diag": self.diag_json(),
            "bay": self.bay_json(),
            "fell": self.fell_json(),
            "helper": self.helper_json(),
            "aid": self.aid_json(),
            "calls": self.calls_json(),
            "voice": self.voice_json(),
            "sever": self.sever_json(),
            "life": self.life_json(),
            "day": self.clock_json(),
            "cabin": self.cabin_json(),
            "law": self.law_json(),
            "watch": self.watch_json(),
            "prison": self.prison_json(),
            "squads": self.squads_json(),
            "story": self.story_json(),
            "daily": self.daily_json(),
            "hab": self.hab_json(),
            "locks": self.locks_json(),
            "folk": self.folk_json(),
        })
    }

    /// Prepare a start of the debugger. `None`: not a scenario of the district.
    pub(crate) fn region_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if !self.region.on || !SCENARIOS.iter().any(|(s, _)| *s == scenario) {
            return None;
        }
        self.law_before_setup(scenario, stage);
        self.arms_leave();
        self.shops_leave();
        self.region.arms.clouds.clear();
        self.fell_return();
        self.folk_calm();
        // Every start of a story has what the first morning had on the body.
        for kind in ["carbine", "multitool"] {
            self.person_has(kind);
        }
        self.person_setup(scenario, stage)
            .or_else(|| self.vehicle_setup(scenario, stage))
            .or_else(|| self.net_setup(scenario, stage))
            .or_else(|| self.tare_setup(scenario, stage))
            .or_else(|| self.store_setup(scenario, stage))
            .or_else(|| self.labour_setup(scenario, stage))
            .or_else(|| self.shift_setup(scenario, stage))
            .or_else(|| self.forge_setup(scenario, stage))
            .or_else(|| self.arms_setup(scenario, stage))
            .or_else(|| self.shops_setup(scenario, stage))
            .or_else(|| self.gunkit_setup(scenario, stage))
            .or_else(|| self.diag_setup(scenario, stage))
            .or_else(|| self.bay_setup(scenario, stage))
            .or_else(|| self.fell_setup(scenario, stage))
            .or_else(|| self.helper_setup(scenario, stage))
            .or_else(|| self.aid_setup(scenario, stage))
            .or_else(|| self.calls_setup(scenario, stage))
            .or_else(|| self.law_setup(scenario, stage))
            .or_else(|| self.watch_setup(scenario, stage))
            .or_else(|| self.prison_setup(scenario, stage))
            .or_else(|| self.squads_setup(scenario, stage))
            .or_else(|| self.story_setup(scenario, stage))
            .or_else(|| self.daily_setup(scenario, stage))
            .or_else(|| self.folk_setup(scenario, stage))
            .or_else(|| Some(Err(format!("нет начала {scenario} · {stage}"))))
    }

    /// Where the player wakes after a death. The prison keeps its own; else it
    /// is the hostel, and what was carried lies where they fell.
    pub(crate) fn region_wake(&mut self, fall: Option<&fell::Fall>) -> Option<Bed> {
        if !self.region.on {
            return None;
        }
        self.law_wake();
        self.arms_leave();
        self.shops_leave();
        let p = &mut self.region.person;
        p.water = p.water.max(55.0);
        p.air_s = p.air_max_s;
        p.choke = 0.0;
        let mut left = 0;
        let place = self.prison_wake().unwrap_or_else(|| {
            left = fall.map_or(0, |f| self.fell_lay(f));
            ("hostel".into(), "hostel_bed_1".into())
        });
        let (s, at) = self.spot(&place.0, &place.1)?;
        let feet = local3(&s["exit"])
            .and_then(|q| self.places.get(&place.0).map(|p| p.frame.to_system(q)))
            .unwrap_or(at);
        Some(Bed {
            place: place.0,
            spot: place.1,
            feet,
            left,
        })
    }

    // ----- shots -----

    /// What a shot meets first among the district's vehicles and people:
    /// (metres, target). Targets: `car:<id>`, `squad:<group>/<member>`,
    /// `guard:<id>`; `skip` is the shooter's own. Walls and ground stop a
    /// shot too: ask [`World::wall_ray`] and take the nearer one.
    pub(crate) fn region_ray(&self, o: V3, d: V3, max: f64, skip: &str) -> Option<(f64, String)> {
        if !self.region.on {
            return None;
        }
        let own = skip
            .strip_prefix("car:")
            .and_then(|id| self.fleet_index(id));
        let car = self
            .fleet_ray(o, d, max, own)
            .map(|(t, i)| (t, format!("car:{}", self.region.fleet.cars[i].id)));
        [
            car,
            self.squads_ray(o, d, max, skip),
            self.prison_ray(o, d, max),
            self.aid_ray(o, d, max),
            self.calls_ray(o, d, max),
            self.oust_ray(o, d, max),
        ]
        .into_iter()
        .flatten()
        .min_by(|a, b| a.0.total_cmp(&b.0))
    }

    /// A shot or a blast reached a target of [`World::region_ray`]. `by`:
    /// `player`, or the shooter's own name.
    pub(crate) fn region_hit(&mut self, target: &str, dmg: i64, at: V3, by: &str) {
        if let Some(id) = target.strip_prefix("car:") {
            let Some(i) = self.fleet_index(id) else {
                return;
            };
            let c = &self.region.fleet.cars[i];
            let mine = c.rented || matches!(c.owner.as_str(), "player" | "raiders" | "");
            let owner = c.owner.clone();
            self.fleet_hit(i, dmg, at, by);
            self.tare_car_shot(i, dmg, at, by);
            if by == "player" && !mine && !self.raid_stray(i) {
                let org = self.org_of_owner(&owner);
                self.law_crime("damage", &org, at, "обстреляна чужая машина");
                self.raid_join(Some(i));
            }
        } else if target.starts_with("squad:") {
            self.squads_hit(target, dmg, at, by);
        } else if target.starts_with("guard:") {
            self.prison_hit(target, dmg, at, by);
        } else if target.starts_with("folk:") {
            self.folk_hit(target, dmg, at, by);
        } else if target.starts_with("aid:") {
            self.aid_hit(dmg, at, by);
        } else if target.starts_with("road:") {
            self.calls_hit(target, dmg, at, by);
        } else if target.starts_with("out:") {
            self.oust_hit(target, dmg, at, by);
        }
    }

    /// How far one sees along a line: to the first wall, floor or ground.
    pub fn clear_way(&self, o: &[f64], d: &[f64], max: f64) -> f64 {
        let v = |a: &[f64]| [0, 1, 2].map(|k| a.get(k).copied().unwrap_or(0.0));
        self.wall_ray(v(o), v(d), max).map_or(max, |r| r.0)
    }

    /// The first wall, floor or ground that a ray meets within `max`:
    /// (metres, the surface's normal in the system frame).
    pub(crate) fn wall_ray(&self, o: V3, d: V3, max: f64) -> Option<(f64, V3)> {
        let mut best: Option<(f64, V3)> = None;
        for (_, pl) in &self.places.list {
            let r = if pl.region {
                pl.radius.max(60.0)
            } else {
                1_600.0
            };
            if dist(pl.frame.origin, o) > r + max {
                continue;
            }
            let (lo, ld) = (pl.frame.to_local(o), pl.frame.dir_to_local(d));
            let lim = best.map_or(max, |b| b.0);
            if let Some(t) = super::fight::ray_solids(&pl.solids, lo, ld, lim)
                && t > 0.0
            {
                // The face that the point lies on gives the normal.
                let p = mad(lo, ld, t);
                let mut n = [0.0, 1.0, 0.0];
                let mut near = f64::MAX;
                for s in &pl.solids {
                    for k in 0..3 {
                        for (v, sign) in [(s.min[k], -1.0), (s.max[k], 1.0)] {
                            let inside = (0..3).all(|j| {
                                j == k || (p[j] >= s.min[j] - 1e-3 && p[j] <= s.max[j] + 1e-3)
                            });
                            let gap = (p[k] - v).abs();
                            if inside && gap < near && ld[k] * sign < 0.0 {
                                near = gap;
                                n = [0.0; 3];
                                n[k] = sign;
                            }
                        }
                    }
                }
                best = Some((t, pl.frame.dir_to_system(n)));
            }
            if ld[1].abs() > 1e-9 {
                for fl in &pl.floors {
                    let t = (fl.y - lo[1]) / ld[1];
                    if t <= 1e-6 || t >= best.map_or(max, |b| b.0) {
                        continue;
                    }
                    let (x, z) = (lo[0] + ld[0] * t, lo[2] + ld[2] * t);
                    if x >= fl.min[0] && x <= fl.max[0] && z >= fl.min[1] && z <= fl.max[1] {
                        let up = if ld[1] < 0.0 { 1.0 } else { -1.0 };
                        best = Some((t, pl.frame.dir_to_system([0.0, up, 0.0])));
                    }
                }
            }
        }
        // The moon's ground: marched by the height above it, then halved.
        let above = |p: V3| {
            let r = sub(p, MOON_CENTER);
            len(r) - R_M - self.terrain.surface_height(super::terrain::MOON, norm(r))
        };
        if len(sub(o, MOON_CENTER)) < R_M + 8_000.0 {
            let lim = best.map_or(max, |b| b.0);
            let (mut t0, mut h) = (0.0, above(o));
            while h > 0.0 && t0 < lim {
                let t1 = (t0 + (h * 0.7).clamp(1.5, 80.0)).min(lim);
                let h1 = above(mad(o, d, t1));
                if h1 <= 0.0 {
                    let (mut a, mut b) = (t0, t1);
                    for _ in 0..14 {
                        let m = (a + b) * 0.5;
                        if above(mad(o, d, m)) > 0.0 {
                            a = m;
                        } else {
                            b = m;
                        }
                    }
                    let up = norm(sub(mad(o, d, b), MOON_CENTER));
                    best = Some((b, up));
                    break;
                }
                t0 = t1;
                h = h1;
                if t1 >= lim {
                    break;
                }
            }
        }
        best
    }

    // ----- helpers for the parts -----

    /// A spot of a place by its id: (its data, its system position).
    pub(crate) fn spot(&self, place: &str, id: &str) -> Option<(Value, V3)> {
        if place == super::hab::SHIP {
            return self.hab_spot(id);
        }
        let p = self.places.get(place)?;
        let s = p.spots.iter().find(|s| s["id"].as_str() == Some(id))?;
        let q = local3(&s["pos"])?;
        Some((s.clone(), p.frame.to_system(q)))
    }

    /// Every spot of `kind`: (place id, its data, its system position).
    pub(crate) fn spots_of(&self, kind: &str) -> Vec<(String, Value, V3)> {
        let mut out = Vec::new();
        for (pid, p) in &self.places.list {
            for s in &p.spots {
                if s["kind"].as_str() != Some(kind) {
                    continue;
                }
                if let Some(q) = local3(&s["pos"]) {
                    out.push((pid.clone(), s.clone(), p.frame.to_system(q)));
                }
            }
        }
        out
    }

    /// The spot of `kind` nearest to `p` within `reach` metres, or why not.
    pub(crate) fn at_spot(&self, p: V3, kind: &str, reach: f64) -> Res<(String, Value, V3)> {
        let best = self
            .spots_of(kind)
            .into_iter()
            .map(|s| (dist(s.2, p), s))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        match best {
            Some((d, s)) if d <= reach => Ok(s),
            Some((d, _)) => Err(format!("далеко: {d:.1} м, нужно {reach} м")),
            None => Err("здесь такого нет".into()),
        }
    }

    /// The district's node of a place id (the place's own node, or the node
    /// that a subplace belongs to).
    pub(crate) fn node_of_place(&self, place: &str) -> Option<String> {
        let d = &self.region.data;
        d.nodes
            .iter()
            .find(|n| n.place == place)
            .map(|n| n.id.clone())
            .or_else(|| {
                d.subplaces
                    .iter()
                    .find(|s| s.id == place)
                    .map(|s| s.node.clone())
            })
    }
}

/// Three numbers of a JSON array.
pub(crate) fn local3(v: &Value) -> Option<V3> {
    let a = v.as_array()?;
    if a.len() != 3 {
        return None;
    }
    Some([a[0].as_f64()?, a[1].as_f64()?, a[2].as_f64()?])
}

/// How long the parts of the district's state take:
/// `cargo test --release -p cascade-core --lib cost_of_the_state -- --ignored --nocapture`.
#[cfg(test)]
mod tests {
    use super::super::World;
    use std::time::Instant;

    #[test]
    #[ignore = "prints a table"]
    fn cost_of_the_state() {
        let mut w = World::new(1);
        for _ in 0..200 {
            w.step(&[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0], 0.05);
        }
        type Part = (&'static str, fn(&World) -> serde_json::Value);
        let parts: [Part; 19] = [
            ("all", World::region_state_json),
            ("person", World::person_json),
            ("vehicles", World::vehicle_json),
            ("net", World::net_json),
            ("tare", World::tare_json),
            ("store", World::store_json),
            ("labour", World::labour_json),
            ("shift", World::shift_json),
            ("forge", World::forge_json),
            ("arms", World::arms_json),
            ("shops", World::shops_state),
            ("law", World::law_json),
            ("watch", World::watch_json),
            ("prison", World::prison_json),
            ("squads", World::squads_json),
            ("story", World::story_json),
            ("daily", World::daily_json),
            ("hab", World::hab_json),
            ("folk", World::folk_json),
        ];
        for (name, f) in parts {
            let n = 200;
            let t = Instant::now();
            for _ in 0..n {
                std::hint::black_box(f(&w));
            }
            let made = t.elapsed().as_secs_f64() * 1e3 / n as f64;
            let v = f(&w);
            let t = Instant::now();
            for _ in 0..n {
                std::hint::black_box(v.to_string());
            }
            let said = t.elapsed().as_secs_f64() * 1e3 / n as f64;
            println!(
                "{name:9} {made:7.3} ms + text {said:6.3} ms, {} bytes",
                v.to_string().len()
            );
        }
    }
}
