//! A fight on foot at the captured outpost (ТЗ 11, at shallow depth for the
//! showcase, stage 5) and the contract that pays for freeing it.
//!
//! The model is Star Citizen 5.0's PvE bunker missions: a contract on the
//! board of the settlement («Освободить аванпост», 180 кр), gunmen at posts
//! behind cover, a carbine, a reward once every gunman is down. The core
//! holds the fight: the gunmen's health and what they do, the player's
//! health, armour and battery, every shot and hit as a fact, the money. The
//! page draws it, walks the body and aims; it gives the core the body's
//! eyes every frame (`set_body`) and every shot with its direction, and the
//! core traces it (BODY-2: the shot leaves the eyes the core knows, a ray
//! against the gunmen's capsules and the outpost's solids, 40 m).
//!
//! Numbers of ТЗ 11: health 100 and armour 20 (a hit takes the armour
//! first); the carbine 25 per bolt, one bolt every 0.4 s, 40 m; a battery of
//! 36 units, 3 a bolt (12 bolts), three spares. Seen within 35 m with a clear
//! line of sight, heard within 8 m, and a shot is heard within 45 m. A
//! gunman crouches behind his cover (1.25 m crates hide him), rises, aims
//! for 0.8 s (the page shows it: the barrel glows and a thin red line), and
//! fires a slow bolt (38 m/s) at where the player's chest was, so moving or
//! ducking behind cover makes it miss. Fair at shallow depth: 15 a hit,
//! health comes back after 8 s without hits (4 a second). Death: the body
//! wakes in the settlement, the ship is claimed back to its pad there (as
//! SC's insurance), both counted (`deaths`).
use super::World;
use super::economy::{HAND_REACH, Res};
use super::impact::{Arms, On, REACH, Trace};
use super::math::{V3, add, dist, len, mad, norm, scale, sub};
use super::noise::{hash3, unit};
use serde::Serialize;
use serde_json::{Value, json};

pub const HEALTH: i64 = 100;
pub const ARMOUR: i64 = 20;
/// The carbine's battery: units, and units a bolt.
pub const BATTERY: i64 = 36;
pub const SHOT_COST: i64 = 1;
/// Spare batteries the player carries.
pub const SPARES: i64 = 3;
pub const CARBINE_DMG: i64 = 8;
pub const CARBINE_EVERY: f64 = 0.1;
pub const CARBINE_RANGE: f64 = 40.0;
pub const RELOAD_S: f64 = 1.6;
pub const NPC_HEALTH: i64 = 50;
pub const NPC_DMG: i64 = 15;
/// Sight and hearing of the gunmen, metres; a shot is heard this far.
pub const SEE: f64 = 35.0;
pub const HEAR: f64 = 8.0;
pub const SHOT_HEARD: f64 = 45.0;
/// Gunmen this close to an alerted one join in, metres.
pub const CALL_OUT: f64 = 30.0;
/// A gunman's bolt: speed m/s, and how close to the chest it must arrive.
pub const NPC_BOLT_SPEED: f64 = 38.0;
pub const NPC_HIT_R: f64 = 0.6;
/// Phases of a gunman in a fight, seconds.
pub const RISE_S: f64 = 0.3;
pub const AIM_S: f64 = 0.8;
/// The aim follows the target until this much of the aim is left, then locks.
pub const AIM_LOCK_S: f64 = 0.3;
pub const HOLD_S: f64 = 0.4;
/// Capsules: radius, standing and crouched heights.
pub const NPC_R: f64 = 0.35;
pub const NPC_STAND: f64 = 1.8;
pub const NPC_CROUCH: f64 = 1.1;
/// The reward of the contract, credits.
pub const REWARD: i64 = 180;
/// Health comes back after this long without a hit, this much a second.
pub const REGEN_AFTER: f64 = 8.0;
pub const REGEN: f64 = 4.0;
/// A shot must leave within this of the eyes the core knows, metres.
pub const BODY_SLACK: f64 = 2.0;

/// A gunman at the outpost.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Npc {
    pub id: String,
    pub name: String,
    /// His post behind cover (place-local, feet).
    pub post: V3,
    /// The way he looks (place-local, horizontal unit).
    pub face: V3,
    pub health: i64,
    /// "idle", "alert" or "down".
    pub state: String,
    /// In a fight: "hide", "rise", "aim" or "hold".
    pub phase: String,
    pub phase_t: f64,
    pub phase_len: f64,
    /// The last place he saw (or heard) the player, place-local eyes.
    pub seen: Option<V3>,
    /// Where he aims (place-local), during "aim".
    pub aim: Option<V3>,
    pub shots: u32,
    pub down_t: f64,
}

impl Npc {
    pub fn standing(&self) -> bool {
        self.state == "idle" || (self.state == "alert" && self.phase != "hide")
    }
    pub fn height(&self) -> f64 {
        if self.standing() {
            NPC_STAND
        } else {
            NPC_CROUCH
        }
    }
    /// Eyes, place-local.
    pub fn eye(&self) -> V3 {
        add(self.post, [0.0, self.height() - 0.2, 0.0])
    }
    /// The muzzle of his rifle, place-local.
    pub fn muzzle(&self) -> V3 {
        let right = [-self.face[2], 0.0, self.face[0]];
        add(
            add(self.post, scale(self.face, 0.6)),
            add(scale(right, 0.16), [0.0, self.height() - 0.42, 0.0]),
        )
    }
}

/// A gunman's bolt in flight, system frame.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct NpcBolt {
    pub id: u64,
    pub npc: String,
    pub from: V3,
    pub to: V3,
    pub t0: f64,
    pub t1: f64,
    /// It stops on cover at `to` (a miss by construction).
    pub blocked: bool,
}

/// A captured outpost.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Outpost {
    pub place: String,
    pub npcs: Vec<Npc>,
    pub bolts: Vec<NpcBolt>,
    pub next_bolt: u64,
    pub cleared: bool,
    pub cleared_t: Option<f64>,
    /// The fight is on (any gunman alert): the outpost's alarm.
    pub alarm: bool,
}

/// The player's suit and carbine.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Fighter {
    pub health: i64,
    pub armour: i64,
    pub battery: i64,
    pub spares: i64,
    pub next_shot: f64,
    pub reload_until: Option<f64>,
    pub last_hit_t: f64,
    pub regen: f64,
    pub deaths: u32,
    pub shots: u32,
    pub hits: u32,
}

impl Default for Fighter {
    fn default() -> Self {
        Fighter {
            health: HEALTH,
            armour: ARMOUR,
            battery: BATTERY,
            spares: SPARES,
            next_shot: 0.0,
            reload_until: None,
            last_hit_t: -1e9,
            regen: 0.0,
            deaths: 0,
            shots: 0,
            hits: 0,
        }
    }
}

/// A contract of the board that is not freight: free an outpost.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Mission {
    pub id: String,
    pub title: String,
    /// The place whose contract board offers it.
    pub board: String,
    /// The outpost's place id.
    pub target: String,
    pub reward: i64,
    /// "open", "accepted", "done" or "missed" (freed without a contract).
    pub status: String,
    pub accepted_at: Option<f64>,
}

/// Everything of the fight on foot.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Fight {
    pub outposts: Vec<Outpost>,
    pub fighter: Fighter,
    pub missions: Vec<Mission>,
    /// The body's eyes (system frame), when the body is on its feet.
    pub body: Option<V3>,
    /// Where the next hit on the player comes from (taken into its fact).
    #[serde(skip)]
    pub hit_from: Option<V3>,
}

impl Fight {
    pub fn new(places: &super::places::Places) -> Fight {
        let mut f = Fight::default();
        for (id, p) in &places.list {
            if p.npcs.is_empty() {
                continue;
            }
            f.outposts.push(Outpost {
                place: id.clone(),
                npcs: p.npcs.iter().map(fresh_npc).collect(),
                bolts: Vec::new(),
                next_bolt: 0,
                cleared: false,
                cleared_t: None,
                alarm: false,
            });
            let board = if places.terminal("settlement", "contracts").is_some() {
                "settlement".to_string()
            } else {
                places
                    .list
                    .iter()
                    .find(|(_, q)| q.terminals.iter().any(|t| t.kind == "contracts"))
                    .map_or_else(String::new, |(k, _)| k.clone())
            };
            f.missions.push(Mission {
                id: format!("m_{id}"),
                title: format!("Освободить {}", p.name.replace("Аванпост", "аванпост")),
                board,
                target: id.clone(),
                reward: REWARD,
                status: "open".into(),
                accepted_at: None,
            });
        }
        f
    }
}

fn fresh_npc(n: &super::places::NpcPost) -> Npc {
    let face = norm([n.face[0], 0.0, n.face[2]]);
    Npc {
        id: n.id.clone(),
        name: n.name.clone(),
        post: n.pos,
        face: if len(face) > 0.5 {
            face
        } else {
            [0.0, 0.0, 1.0]
        },
        health: NPC_HEALTH,
        state: "idle".into(),
        phase: String::new(),
        phase_t: 0.0,
        phase_len: 0.0,
        seen: None,
        aim: None,
        shots: 0,
        down_t: 0.0,
    }
}

/// The distance along a ray (`o` + `d`·t, `d` a unit) to the first of the
/// solids it enters within `max`, or `None`.
pub fn ray_solids(solids: &[super::places::Solid], o: V3, d: V3, max: f64) -> Option<f64> {
    let mut best: Option<f64> = None;
    for s in solids {
        let mut t0 = 0.0f64;
        let mut t1 = max;
        let mut ok = true;
        for i in 0..3 {
            if d[i].abs() < 1e-12 {
                if o[i] < s.min[i] || o[i] > s.max[i] {
                    ok = false;
                    break;
                }
            } else {
                let a = (s.min[i] - o[i]) / d[i];
                let b = (s.max[i] - o[i]) / d[i];
                let (lo, hi) = if a < b { (a, b) } else { (b, a) };
                t0 = t0.max(lo);
                t1 = t1.min(hi);
                if t0 > t1 {
                    ok = false;
                    break;
                }
            }
        }
        if ok && best.is_none_or(|b| t0 < b) {
            best = Some(t0);
        }
    }
    best
}

/// The distance along a ray to a vertical capsule standing at `base`
/// (height `h`, radius `r`), or `None`.
pub fn ray_capsule(o: V3, d: V3, base: V3, h: f64, r: f64, max: f64) -> Option<f64> {
    let (ox, oz) = (o[0] - base[0], o[2] - base[2]);
    let a = d[0] * d[0] + d[2] * d[2];
    if a < 1e-9 {
        return None;
    }
    let b = 2.0 * (ox * d[0] + oz * d[2]);
    let c = ox * ox + oz * oz - r * r;
    let disc = b * b - 4.0 * a * c;
    if disc < 0.0 {
        return None;
    }
    let s = disc.sqrt();
    for t in [(-b - s) / (2.0 * a), (-b + s) / (2.0 * a)] {
        if t < 0.0 || t > max {
            continue;
        }
        let y = o[1] + d[1] * t - base[1];
        if (0.0..=h).contains(&y) {
            return Some(t);
        }
    }
    None
}

impl World {
    /// The body's eyes this frame (system frame), or `None` when it is not on
    /// its feet (in the seat, in a transition).
    pub fn set_body(&mut self, eyes: Option<V3>) {
        self.fight.body = eyes;
    }

    fn outpost_index(&self, place: &str) -> Option<usize> {
        self.fight.outposts.iter().position(|o| o.place == place)
    }

    /// Is the segment a → b (place-local) clear of the place's solids?
    fn clear_line(&self, place: &str, a: V3, b: V3) -> bool {
        let Some(p) = self.places.get(place) else {
            return true;
        };
        let l = dist(a, b);
        if l < 1e-6 {
            return true;
        }
        ray_solids(&p.solids, a, norm(sub(b, a)), l - 0.05).is_none()
    }

    // ----- acts -----

    /// `mission_accept {mission}` at the contract board of its place.
    pub(crate) fn a_mission_accept(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let mid = a["mission"].as_str().ok_or("нет mission")?;
        let k = self
            .fight
            .missions
            .iter()
            .position(|m| m.id == mid)
            .ok_or("нет такого контракта")?;
        let (pid, _) = self.at_terminal_within(p, "contracts", HAND_REACH)?;
        let m = self.fight.missions[k].clone();
        if pid != m.board {
            return Err("этот контракт — на доске другого места".into());
        }
        if m.status != "open" {
            return Err("контракт уже взят".into());
        }
        if self
            .outpost_index(&m.target)
            .is_some_and(|i| self.fight.outposts[i].cleared)
        {
            return Err("аванпост уже свободен".into());
        }
        let now = self.t;
        let mm = &mut self.fight.missions[k];
        mm.status = "accepted".into();
        mm.accepted_at = Some(now);
        // The employer's kit: a full battery and the spares.
        let f = &mut self.fight.fighter;
        f.battery = BATTERY;
        f.spares = SPARES;
        f.reload_until = None;
        self.fact(
            "mission",
            json!({"mission": mid, "status": "accepted", "reward": m.reward, "target": m.target}),
        );
        Ok(json!({"mission": mid, "reward": m.reward}))
    }

    /// `carbine_fire {dir, weapon?, charged?}`: one shot from the eyes along
    /// `dir`; `weapon` is the kind of another weapon in the hand (the pistol,
    /// the shotgun, the submachine gun, the rifle). A shot of several needles
    /// is one act: every needle is traced on its own.
    pub(crate) fn a_carbine_fire(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let dv = &a["dir"];
        let d = match dv.as_array() {
            Some(v) if v.len() == 3 => norm([
                v[0].as_f64().unwrap_or(0.0),
                v[1].as_f64().unwrap_or(0.0),
                v[2].as_f64().unwrap_or(0.0),
            ]),
            _ => return Err("нет dir".into()),
        };
        if len(d) < 0.5 {
            return Err("нет направления".into());
        }
        if let Some(b) = self.fight.body
            && dist(b, p) > BODY_SLACK
        {
            return Err("выстрел не из глаз тела".into());
        }
        let now = self.t;
        // The numbers of the weapon in the hands (its parts, `region/forge.rs`).
        let kind = self.forge_armed(a)?;
        self.arms_paid_for(&kind)?;
        self.gunkit_fires(&kind)?;
        self.arms_sync();
        let gun = self.forge_gun(&kind);
        let charged = a["charged"].as_bool() == Some(true) && gun.hold > 0.0;
        if gun.must && !charged {
            return Err("держите кнопку: катушка набирает заряд".into());
        }
        let (cost, dmg) = gun.shot(charged);
        let shot = u64::from(self.fight.fighter.shots);
        let aim = d;
        let d = self.forge_spread(&gun, d, shot);
        let f = &self.fight.fighter;
        if f.reload_until.is_some() {
            return Err("перезарядка".into());
        }
        if charged && now + 1e-9 < f.next_shot - gun.every + gun.hold {
            return Err("катушка ещё копит заряд".into());
        }
        if now + 1e-9 < f.next_shot {
            return Err("оружие ещё не готово".into());
        }
        self.arms_too_hot(&gun)?;
        let battery = self.arms_cell(&kind) - cost;
        if battery < 0 {
            return Err("батарея пуста: R — перезарядка".into());
        }
        self.arms_set_cell(&kind, battery);
        let heat = self.arms_heat_up(&gun);
        let f = &mut self.fight.fighter;
        // A held trigger keeps its beat, whatever the frames are.
        let beat = if gun.auto && now - f.next_shot < gun.every {
            f.next_shot
        } else {
            now
        };
        f.next_shot = beat + gun.every;
        f.shots += 1;
        // One trace for every needle against everything there is (`impact.rs`).
        let reach = REACH.max(gun.range * 1.3);
        let fan = self.forge_fan(&gun, d, shot);
        let traces: Vec<Option<Trace>> = fan
            .iter()
            .map(|d| self.shot_trace(p, *d, reach, false))
            .collect();
        let ends: Vec<V3> = traces
            .iter()
            .zip(&fan)
            .map(|(t, d)| mad(p, *d, t.as_ref().map_or(reach, |t| t.t)))
            .collect();
        // Where the shot went, in one word: the needle that met somebody.
        let met = |t: &Option<Trace>| {
            t.as_ref()
                .is_some_and(|t| matches!(t.on, On::Gunman(..) | On::Target(_) | On::Drone(_)))
        };
        let lead = traces.iter().position(met).unwrap_or(0);
        let tr = traces[lead].clone();
        let (end, to) = (tr.as_ref().map_or(reach, |t| t.t), ends[lead]);
        let on_solid = tr.as_ref().is_some_and(|t| !matches!(t.on, On::Gunman(..)));
        let hit = match &tr {
            Some(Trace {
                on: On::Gunman(i, k),
                ..
            }) => Some((*i, *k)),
            _ => None,
        };
        let mut said = json!({"by": "player", "from": p, "to": to, "aim": aim, "npc": hit.map(|(i, k)| self.fight.outposts[i].npcs[k].id.clone()), "solid": on_solid, "weapon": gun.kind, "charged": charged});
        if ends.len() > 1 {
            said["ends"] = json!(ends);
        }
        self.fact("shot", said);
        // Gunfire is heard: by the gunmen of an outpost, by the people and the
        // guards where the shot left and where it landed.
        let near = self.fight.outposts.iter().position(|o| {
            self.places
                .get(&o.place)
                .is_some_and(|pl| dist(pl.frame.origin, p) < 400.0)
        });
        if let Some(i) = near {
            self.alert_near(i, p, gun.heard);
        }
        self.squads_hear(p, gun.heard * 1.4);
        let mut out = json!({"hit": Value::Null, "to": to, "battery": battery, "solid": on_solid, "distance_m": end});
        if gun.heat > 0.0 {
            out["heat"] = json!(heat);
        }
        if hit.is_some() {
            self.fight.fighter.hits += 1;
        }
        let what = if gun.range > REACH {
            Arms::Rifle
        } else {
            Arms::Carbine
        };
        let lands = self.shot_fan(&traces, &gun, what, dmg);
        if let (Some(tr), Some(n)) = (&tr, lands[lead]) {
            out["impact"] = json!(n);
            out["on"] = json!(tr.on.word());
            out["mat"] = json!(tr.mat);
            out["normal"] = json!(tr.normal);
        }
        if ends.len() > 1 {
            out["pellets"] = traces
                .iter()
                .zip(&ends)
                .zip(&lands)
                .map(|((t, to), n)| {
                    json!({"to": to, "impact": n, "solid": t.is_some(),
                           "on": t.as_ref().map(|t| t.on.word()), "mat": t.as_ref().map(|t| t.mat),
                           "normal": t.as_ref().map(|t| t.normal)})
                })
                .collect();
        }
        if let Some((i, k)) = hit {
            let n = &self.fight.outposts[i].npcs[k];
            out["hit"] = json!(n.id);
            out["health"] = json!(n.health);
            out["down"] = json!(n.health == 0);
        }
        if !ends.iter().all(|e| self.forge_at_range(p, *e)) {
            let of = self.arms_of(&kind);
            self.shot_reported(p, &format!("стрельба из {of}"));
        }
        Ok(out)
    }

    /// A gunman took `dmg`: down at 0, else he is alert.
    pub(crate) fn gunman_hit(&mut self, i: usize, k: usize, dmg: i64, at: V3) {
        let now = self.t;
        let (id, health, down) = {
            let n = &mut self.fight.outposts[i].npcs[k];
            if n.state == "down" {
                return;
            }
            n.health = (n.health - dmg).max(0);
            let down = n.health == 0;
            if down {
                n.state = "down".into();
                n.phase.clear();
                n.down_t = now;
                n.aim = None;
            }
            (n.id.clone(), n.health, down)
        };
        self.fact(
            "npc_hit",
            json!({"npc": id, "damage": dmg, "health": health, "at": at}),
        );
        if down {
            self.fact("npc_down", json!({"npc": id, "at": at}));
            // His carbine falls beside him.
            let o = &self.fight.outposts[i];
            let at = (self.places.get(&o.place)).map(|p| p.frame.to_system(o.npcs[k].post));
            if let Some(at) = at.filter(|_| self.region.on) {
                self.arms_drop("carbine", "rust", at, 7_000 + k as u64);
                let name = self.fight.outposts[i].npcs[k].name.clone();
                self.folk_fallen(
                    &format!("npc:{id}"),
                    &format!("{name}, налётчик"),
                    "raider",
                    at,
                    0.0,
                );
            }
            self.check_cleared(i);
        } else {
            let post = self.fight.outposts[i].npcs[k].post;
            self.alert_npc(i, k, Some(post), 0.35);
        }
    }

    /// A flash: a gunman crouches blind behind his cover for `s` seconds and
    /// forgets where he saw the enemy.
    pub(crate) fn gunman_stun(&mut self, i: usize, k: usize, s: f64) {
        let now = self.t;
        let n = &mut self.fight.outposts[i].npcs[k];
        if n.state == "down" {
            return;
        }
        n.state = "alert".into();
        n.phase = "hide".into();
        n.phase_t = now;
        n.phase_len = s;
        n.aim = None;
        n.seen = None;
        let id = n.id.clone();
        self.fact("npc_stun", json!({"npc": id, "s": s}));
    }

    /// `carbine_reload {weapon?}`: a spare battery in; every weapon of the
    /// hands takes the same batteries, each in its own time.
    pub(crate) fn a_carbine_reload(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let now = self.t;
        let kind = self.forge_armed(a)?;
        self.arms_sync();
        let gun = self.forge_gun(&kind);
        let cell = self.arms_cell(&kind);
        let f = &mut self.fight.fighter;
        if f.reload_until.is_some() {
            return Err("уже перезаряжается".into());
        }
        if cell >= gun.battery {
            return Err("батарея полна".into());
        }
        if f.spares <= 0 {
            return Err("запасных батарей нет".into());
        }
        f.spares -= 1;
        f.reload_until = Some(now + gun.reload);
        let spares = f.spares;
        self.region.arms.reloads = kind;
        self.fact(
            "reload",
            json!({"spares": spares, "until": now + gun.reload}),
        );
        Ok(json!({"spares": spares, "reload_s": gun.reload}))
    }

    // ----- the gunmen -----

    /// Alert gunman k of outpost i, knowing where the player is (local).
    fn alert_npc(&mut self, i: usize, k: usize, seen: Option<V3>, react: f64) {
        let now = self.t;
        let h = hash3(self.seed ^ 0xF16E, i as i64, k as i64, (now * 10.0) as i64);
        let n = &mut self.fight.outposts[i].npcs[k];
        if n.state == "down" {
            return;
        }
        if seen.is_some() {
            n.seen = seen;
        }
        if n.state == "alert" {
            return;
        }
        n.state = "alert".into();
        n.phase = "hide".into();
        n.phase_t = now;
        n.phase_len = react + 0.6 * unit(h, 0);
        let id = n.id.clone();
        self.fact("npc_alert", json!({"npc": id}));
        if !self.fight.outposts[i].alarm {
            self.fight.outposts[i].alarm = true;
            let place = self.fight.outposts[i].place.clone();
            self.fact("outpost_alarm", json!({"place": place, "on": true}));
        }
    }

    /// Every gunman of outpost i within `r` of a system point hears it.
    fn alert_near(&mut self, i: usize, p: V3, r: f64) {
        let place = self.fight.outposts[i].place.clone();
        let Some(pl) = self.places.get(&place) else {
            return;
        };
        let l = pl.frame.to_local(p);
        let near: Vec<usize> = self.fight.outposts[i]
            .npcs
            .iter()
            .enumerate()
            .filter(|(_, n)| n.state == "idle" && dist(n.post, l) <= r)
            .map(|(k, _)| k)
            .collect();
        for k in near {
            self.alert_npc(i, k, Some(l), 0.5);
        }
    }

    fn check_cleared(&mut self, i: usize) {
        let o = &self.fight.outposts[i];
        if o.cleared || o.npcs.iter().any(|n| n.state != "down") {
            return;
        }
        let now = self.t;
        let place = o.place.clone();
        let o = &mut self.fight.outposts[i];
        o.cleared = true;
        o.cleared_t = Some(now);
        o.alarm = false;
        o.bolts.clear();
        self.fact("outpost_cleared", json!({"place": place}));
        if let Some(k) = self.fight.missions.iter().position(|m| m.target == place) {
            let m = self.fight.missions[k].clone();
            if m.status == "accepted" {
                let why = format!("{}: оплата", m.title);
                if self.pay("contracts", "player", m.reward, &why).is_ok() {
                    self.fight.missions[k].status = "done".into();
                    self.fact(
                        "mission",
                        json!({"mission": m.id, "status": "done", "paid": m.reward}),
                    );
                }
            } else if m.status == "open" {
                self.fight.missions[k].status = "missed".into();
                self.fact(
                    "mission",
                    json!({"mission": m.id, "status": "missed", "why": "освобождён без контракта"}),
                );
            }
        }
    }

    /// The garrison has taken a mine back without the player (life.rs).
    pub(crate) fn fight_free(&mut self, i: usize) {
        let now = self.t;
        for n in &mut self.fight.outposts[i].npcs {
            n.state = "down".into();
            n.health = 0;
            n.down_t = now;
        }
        self.check_cleared(i);
    }

    /// Raiders hold it again: fresh men at their posts, and work on the board.
    pub(crate) fn fight_falls(&mut self, i: usize) {
        let place = self.fight.outposts[i].place.clone();
        let Some(npcs) = (self.places.get(&place)).map(|p| p.npcs.iter().map(fresh_npc).collect())
        else {
            return;
        };
        let o = &mut self.fight.outposts[i];
        o.npcs = npcs;
        o.cleared = false;
        o.cleared_t = None;
        o.alarm = false;
        o.bolts.clear();
        for m in self.fight.missions.iter_mut().filter(|m| m.target == place) {
            m.status = "open".into();
            m.accepted_at = None;
        }
        self.fact("outpost_taken", json!({"place": place}));
    }

    /// The fight for one frame of `dt` seconds.
    pub(crate) fn fight_tick(&mut self, dt: f64) {
        let now = self.t;
        // The suit and the weapon whose battery goes in.
        if self.fight.fighter.reload_until.is_some_and(|u| now >= u) {
            let kind = match self.region.arms.reloads.as_str() {
                "" => "carbine".to_string(),
                k => k.to_string(),
            };
            let full = self.forge_gun(&kind).battery;
            self.fight.fighter.reload_until = None;
            self.arms_set_cell(&kind, full);
            self.fact("reloaded", json!({"battery": full, "weapon": kind}));
        }
        {
            let f = &mut self.fight.fighter;
            if f.health < HEALTH && now - f.last_hit_t >= REGEN_AFTER {
                f.regen += REGEN * dt;
                let whole = f.regen.floor();
                if whole >= 1.0 {
                    f.health = (f.health + whole as i64).min(HEALTH);
                    f.regen -= whole;
                }
            }
        }
        for i in 0..self.fight.outposts.len() {
            if self.fight.outposts[i].cleared {
                continue;
            }
            self.outpost_tick(i);
        }
    }

    fn outpost_tick(&mut self, i: usize) {
        let now = self.t;
        let place = self.fight.outposts[i].place.clone();
        let Some(pl) = self.places.get(&place).cloned() else {
            return;
        };
        let player = self
            .fight
            .body
            .filter(|b| dist(*b, pl.frame.origin) < 400.0)
            .map(|b| pl.frame.to_local(b));
        let chest = player.map(|e| add(e, [0.0, -0.35, 0.0]));
        for k in 0..self.fight.outposts[i].npcs.len() {
            let n = self.fight.outposts[i].npcs[k].clone();
            if n.state == "down" {
                continue;
            }
            // Sight from standing eyes (an idle one stands; a hiding one peeks).
            let stand_eye = add(n.post, [0.0, NPC_STAND - 0.2, 0.0]);
            let sees = |w: &World, p: V3| {
                dist(stand_eye, p) <= SEE
                    && w.clear_line(&place, stand_eye, p)
                    && !w.smoke_between(pl.frame.to_system(stand_eye), pl.frame.to_system(p))
            };
            if n.state == "idle" {
                if let Some(p) = player
                    && (sees(self, p) || dist(n.post, p) <= HEAR)
                {
                    self.alert_npc(i, k, Some(p), 0.25);
                    // Those close by hear him call out.
                    let post = n.post;
                    let others: Vec<usize> = self.fight.outposts[i]
                        .npcs
                        .iter()
                        .enumerate()
                        .filter(|(j, m)| {
                            *j != k && m.state == "idle" && dist(m.post, post) <= CALL_OUT
                        })
                        .map(|(j, _)| j)
                        .collect();
                    for j in others {
                        self.alert_npc(i, j, Some(p), 1.0);
                    }
                }
                continue;
            }
            // Alert: keep track of the player while he can be seen.
            let visible = player.is_some_and(|p| sees(self, p));
            let h = hash3(self.seed ^ 0xA1E7, i as i64, k as i64, i64::from(n.shots));
            let mut m = n.clone();
            if visible {
                m.seen = player;
            }
            if let Some(s) = m.seen {
                let to = [s[0] - m.post[0], 0.0, s[2] - m.post[2]];
                if len(to) > 0.3 {
                    m.face = norm(to);
                }
            }
            let over = now - m.phase_t >= m.phase_len;
            match m.phase.as_str() {
                "hide" if over => {
                    if m.seen.is_some() {
                        m.phase = "rise".into();
                        m.phase_t = now;
                        m.phase_len = RISE_S;
                    } else {
                        m.phase_t = now;
                        m.phase_len = 1.0;
                    }
                }
                "rise" if over => {
                    if let (true, Some(c)) = (visible, chest) {
                        m.phase = "aim".into();
                        m.phase_t = now;
                        m.phase_len = AIM_S;
                        m.aim = Some(c);
                        let id = m.id.clone();
                        self.fact("npc_aim", json!({"npc": id}));
                    } else {
                        m.phase = "hold".into();
                        m.phase_t = now;
                        m.phase_len = 0.8;
                    }
                }
                "aim" => {
                    // The aim follows until the last 0.3 s, then locks: that is the moment to move.
                    if now - m.phase_t < AIM_S - AIM_LOCK_S
                        && let (true, Some(c)) = (visible, chest)
                    {
                        m.aim = Some(c);
                    }
                    if over {
                        if let Some(aim) = m.aim {
                            m.shots += 1;
                            let spread = 0.18 + 0.014 * dist(m.post, aim);
                            let err = [
                                (unit(h, 1) * 2.0 - 1.0) * spread,
                                (unit(h, 2) * 2.0 - 1.0) * spread * 0.7,
                                (unit(h, 3) * 2.0 - 1.0) * spread,
                            ];
                            let target = add(aim, err);
                            self.npc_fire(i, &m, target, &pl);
                        }
                        m.phase = "hold".into();
                        m.phase_t = now;
                        m.phase_len = HOLD_S;
                        m.aim = None;
                    }
                }
                "hold" if over => {
                    m.phase = "hide".into();
                    m.phase_t = now;
                    m.phase_len = 1.4 + 0.9 * unit(h, 4);
                }
                _ => {}
            }
            self.fight.outposts[i].npcs[k] = m;
        }
        // Bolts that arrived.
        let deaths = self.fight.fighter.deaths;
        let mut keep = Vec::new();
        let bolts = std::mem::take(&mut self.fight.outposts[i].bolts);
        for b in bolts {
            if now < b.t1 {
                keep.push(b);
                continue;
            }
            if b.blocked {
                self.bolt_misses(b.from, b.to, &b.npc);
                continue;
            }
            let body = self.fight.body;
            let Some(eye) = body else {
                continue;
            };
            let c = add(eye, scale(pl.frame.dir_to_system([0.0, 1.0, 0.0]), -0.35));
            let fl = pl.frame.to_local(b.from);
            let cl = pl.frame.to_local(c);
            if dist(c, b.to) <= NPC_HIT_R && self.clear_line(&place, fl, cl) {
                self.fight.hit_from = Some(b.from);
                self.player_hit(&b.npc, NPC_DMG, b.to);
            } else {
                self.bolt_misses(b.from, b.to, &b.npc);
            }
        }
        if self.fight.fighter.deaths != deaths {
            keep.clear();
        }
        keep.extend(std::mem::take(&mut self.fight.outposts[i].bolts));
        self.fight.outposts[i].bolts = keep;
    }

    fn npc_fire(&mut self, i: usize, n: &Npc, target: V3, pl: &super::places::Place) {
        let now = self.t;
        let from_l = n.muzzle();
        let d = norm(sub(target, from_l));
        let full = dist(from_l, target) + 6.0;
        let (end, blocked) = match ray_solids(&pl.solids, from_l, d, full) {
            Some(t) if t < dist(from_l, target) => (t, true),
            _ => (full, false),
        };
        // An unblocked bolt is judged at the aim point; it flies on past it.
        let judge = if blocked { end } else { dist(from_l, target) };
        let from = pl.frame.to_system(from_l);
        let to = pl.frame.to_system(mad(from_l, d, judge));
        let o = &mut self.fight.outposts[i];
        o.next_bolt += 1;
        let b = NpcBolt {
            id: o.next_bolt,
            npc: n.id.clone(),
            from,
            to,
            t0: now,
            t1: now + judge / NPC_BOLT_SPEED,
            blocked,
        };
        let id = b.id;
        o.bolts.push(b);
        self.fact(
            "npc_shot",
            json!({"npc": n.id, "bolt": id, "blocked": blocked, "eta_s": judge / NPC_BOLT_SPEED}),
        );
    }

    pub(crate) fn player_hit(&mut self, npc: &str, dmg: i64, at: V3) {
        let now = self.t;
        let f = &mut self.fight.fighter;
        let a = f.armour.min(dmg);
        f.armour -= a;
        f.health = (f.health - (dmg - a)).max(0);
        f.last_hit_t = now;
        f.regen = 0.0;
        let (health, armour) = (f.health, f.armour);
        let from = self.fight.hit_from.take();
        self.fact(
            "player_hit",
            json!({"npc": npc, "damage": dmg, "armour": armour, "health": health, "at": at, "from": from}),
        );
        if health == 0 {
            self.player_dies(npc, at);
        }
    }

    /// Death: the body wakes in the settlement, the ship is claimed back to
    /// its pad there, the gunmen still standing go back to their posts. In the
    /// district what was on the body lies where it fell (region/fell.rs), and
    /// a cell is as empty as it was: a death makes no charge.
    fn player_dies(&mut self, by: &str, at: V3) {
        let deaths = self.fight.fighter.deaths + 1;
        let fall = self.region.on.then(|| self.fell_here(at));
        let was = std::mem::take(&mut self.fight.fighter);
        self.fight.fighter.deaths = deaths;
        if self.region.on {
            self.fight.fighter.battery = was.battery;
            // One that was just going in goes back into the pocket.
            self.fight.fighter.spares = was.spares + i64::from(was.reload_until.is_some());
        }
        self.fight.body = None;
        self.fleet_player_out();
        for o in self.fight.outposts.iter_mut() {
            o.bolts.clear();
            o.alarm = false;
            for n in o.npcs.iter_mut() {
                if n.state != "down" {
                    n.state = "idle".into();
                    n.phase.clear();
                    n.seen = None;
                    n.aim = None;
                }
            }
        }
        self.fact("player_down", json!({"by": by, "deaths": deaths}));
        let wake = "settlement";
        let mut claimed = false;
        let here = self.ship_pad_place();
        if self.places.get(wake).is_some() && here.as_deref() != Some(wake) {
            let pad = self
                .places
                .get(wake)
                .and_then(|p| p.pads.first())
                .map(|p| p.id.clone());
            if let Some(pad) = pad {
                claimed = self.put_on_pad(wake, &pad);
                if claimed {
                    self.fact(
                        "ship_claim",
                        json!({"place": wake, "pad": pad, "deaths": deaths}),
                    );
                }
            }
        }
        let mut spawn = self.places.get(wake).map(|p| p.frame.to_system(p.spawn));
        // A bed of the district, when there is one (EX-4: a death ends in a bed).
        let bed = self.region_wake(fall.as_ref());
        if let Some(b) = &bed {
            spawn = Some(b.feet);
        }
        let left = bed.as_ref().map_or(0, |b| b.left);
        let bed = bed.map(|b| json!({"place": b.place, "spot": b.spot}));
        self.fact(
            "death",
            json!({"deaths": deaths, "wake": wake, "spawn": spawn, "bed": bed, "left": left, "ship_claimed": claimed}),
        );
    }

    /// The fight as JSON for the page (cheap enough every frame).
    pub fn fight_json(&self) -> Value {
        let now = self.t;
        let outposts: Vec<Value> = self
            .fight
            .outposts
            .iter()
            .map(|o| {
                let npcs: Vec<Value> = o
                    .npcs
                    .iter()
                    .map(|n| {
                        let mut v = json!(n);
                        v["standing"] = json!(n.standing());
                        v["phase_k"] = json!(if n.phase_len > 0.0 {
                            ((now - n.phase_t) / n.phase_len).clamp(0.0, 1.0)
                        } else {
                            0.0
                        });
                        v["muzzle"] = json!(n.muzzle());
                        v
                    })
                    .collect();
                json!({"place": o.place, "cleared": o.cleared, "cleared_t": o.cleared_t, "alarm": o.alarm,
                       "npcs": npcs, "bolts": o.bolts,
                       "left": o.npcs.iter().filter(|n| n.state != "down").count()})
            })
            .collect();
        json!({"t": now, "fighter": self.fight.fighter, "missions": self.fight.missions,
               "outposts": outposts, "body": self.fight.body, "guard": self.guard_json()})
    }
}

impl World {
    /// The outpost as new (debug stages): every gunman at his post, the
    /// suit and the carbine full, the contract taken.
    pub(crate) fn debug_outpost_fresh(&mut self, accept: bool) {
        let places = self.places.clone();
        let fresh = Fight::new(&places);
        let deaths = self.fight.fighter.deaths;
        self.fight.outposts = fresh.outposts;
        self.fight.fighter = Fighter {
            deaths,
            ..Fighter::default()
        };
        let t = self.t;
        for m in self.fight.missions.iter_mut() {
            m.status = if accept { "accepted" } else { "open" }.into();
            m.accepted_at = accept.then_some(t);
        }
    }

    /// Alert gunmen (debug: a fight in progress) as if they saw the player at
    /// a place-local point.
    pub(crate) fn debug_outpost_alert(&mut self, which: &[usize], seen: V3) {
        for &k in which {
            if k < self.fight.outposts.first().map_or(0, |o| o.npcs.len()) {
                self.alert_npc(0, k, Some(seen), 0.6 + 0.5 * k as f64);
            }
        }
    }
}
