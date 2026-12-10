//! «Ферма и рынок: время и перевозки». The same settlement as [`Sim`], with
//! a clock, ice haulers on a route, and a workshop where the player takes a
//! purifier apart by hand.
//!
//! The economy lives in `cascade-core` ([`Economy`]). This module only keeps
//! what the player has on the workbench and chooses what to show.

use cascade_core::economy::{Economy, Event, HaulerGoal, OfficeGoal, Params, Sample, Shipment};
use cascade_core::path::segments;
use cascade_core::{Error, Fact, Label, Result};
use serde::Serialize;

use crate::sim::{NEW_RECOVERY_BP, Sim, View};

/// Neighbour farms that buy the design each day, once the player sells it.
pub const ADOPT_PER_DAY: usize = 10;

/// Hour of the day when neighbours fit the design.
const ADOPT_HOUR: u64 = 8;

/// The settlement in time, and the player's workbench.
pub struct Live {
    sim: Sim,
    economy: Economy,
    bench: Vec<Bench>,
    selling: bool,
    next_farm: usize,
}

/// A part on the workbench.
#[derive(Clone, Debug, Serialize)]
pub struct Bench {
    /// Where the part belongs.
    pub path: String,
    /// Kind of the part.
    pub kind: String,
    /// Dry mass, in g, from the core.
    pub dry_g: i64,
    /// Water, in g, from the core.
    pub water_g: i64,
    /// For a membrane: a new 98 % membrane is in its place on the bench.
    pub new_part: bool,
    /// The new membrane was tested on the stand.
    pub tested: bool,
}

/// Everything the page draws, in one answer.
#[derive(Debug, Serialize)]
pub struct State {
    /// Ticks since the start. One tick is one game hour.
    pub tick: u64,
    /// Day, from 1.
    pub day: u64,
    /// Hour of the day.
    pub hour: u64,
    /// The market now.
    pub market: MarketNow,
    /// The route of the ice haulers.
    pub route: Route,
    /// Loads on the road.
    pub road: Vec<Shipment>,
    /// The ice haulers.
    pub haulers: Actor,
    /// The city water office.
    pub office: Actor,
    /// The market hour by hour, from the tick the page asked for.
    pub history: Vec<Sample>,
    /// Goal changes and player actions.
    pub events: Vec<Event>,
    /// Farms with the new membrane in both purifiers.
    pub adopted: usize,
    /// Farms in the settlement.
    pub farms: usize,
    /// True once the player sells the design to the neighbours.
    pub selling: bool,
    /// Parts on the workbench.
    pub bench: Vec<Bench>,
}

/// The water market now.
#[derive(Debug, Serialize)]
pub struct MarketNow {
    /// Market price, credits per 10 000 L. Label: рассчитано.
    pub price: i64,
    /// The price that would clear the last orders and deliveries.
    pub clearing: i64,
    /// The price at the start.
    pub normal: i64,
    /// Water ordered, L per day.
    pub ordered_l_day: i64,
    /// Water delivered in the last 24 hours, L.
    pub delivered_l_day: i64,
    /// Label of the market numbers.
    pub label: Label,
}

/// The haulers' route: a game number («заявлено»).
#[derive(Debug, Serialize)]
pub struct Route {
    /// Hours on the road.
    pub travel_ticks: u64,
    /// Freight cost, credits per 10 000 L.
    pub freight_cost: i64,
    /// Water in one truck, L.
    pub load_l: i64,
    /// Trips a day in the plan.
    pub trips_per_day: u64,
    /// Label of the route numbers.
    pub label: Label,
}

/// A higher actor and what it wants now.
#[derive(Debug, Serialize)]
pub struct Actor {
    /// Goal, as a short code.
    pub goal: String,
    /// One line for the page.
    pub intent: String,
    /// For the city office: the reserve, L. Zero for the haulers.
    pub reserve_l: i64,
    /// For the city office: the reserve it wants, L.
    pub reserve_target_l: i64,
}

impl Live {
    /// A new settlement made from `seed`, with the clock at day 1, 00:00.
    pub fn new(seed: u64) -> Result<Live> {
        let mut sim = Sim::new(seed);
        let economy = Economy::new(sim.world_mut(), Params::demo())?;
        Ok(Live {
            sim,
            economy,
            bench: Vec::new(),
            selling: false,
            next_farm: 1,
        })
    }

    /// The simulation under the clock.
    pub fn sim(&self) -> &Sim {
        &self.sim
    }

    /// The economy.
    pub fn economy(&self) -> &Economy {
        &self.economy
    }

    /// Zoom to `path`. While parts are on the workbench, the player stays
    /// inside the thing they opened.
    pub fn view(&mut self, path: &str) -> Result<View> {
        for part in &self.bench {
            let parent = parent_of(&part.path);
            if !inside(path, parent) {
                return Err(Error::Internal(
                    "сначала верните детали с верстака на место".into(),
                ));
            }
        }
        let view = self.sim.view(path)?;
        Ok(view)
    }

    /// Run `ticks` hours.
    pub fn step(&mut self, ticks: u32) -> Result<()> {
        for _ in 0..ticks {
            let tick = self.economy.tick();
            if self.selling
                && tick % cascade_core::economy::TICKS_PER_DAY == ADOPT_HOUR
                && self.next_farm < self.sim.farms().len()
            {
                let from = self.next_farm;
                self.next_farm = self.sim.adopt(from, ADOPT_PER_DAY)?;
                let done = self.next_farm - from;
                self.economy.note(
                    "neighbours",
                    format!(
                        "Ещё {done} соседних ферм поставили новую мембрану, всего {}",
                        self.next_farm
                    ),
                );
            }
            self.economy.step(self.sim.world_mut())?;
        }
        Ok(())
    }

    /// Take the part at `path` out of its parent, onto the workbench. Its
    /// parent must be open.
    pub fn take_out(&mut self, path: &str) -> Result<()> {
        if path.is_empty() || self.bench.iter().any(|b| b.path == path) {
            return Err(Error::Internal("эту деталь нельзя снять".into()));
        }
        if self.bench.iter().any(|b| inside(path, &b.path)) {
            return Err(Error::Internal("деталь уже на верстаке".into()));
        }
        let passport = self.sim.world().passport(path)?;
        self.bench.push(Bench {
            path: path.to_owned(),
            kind: passport.kind,
            dry_g: passport.stock.dry_g,
            water_g: passport.stock.water_g,
            new_part: false,
            tested: false,
        });
        Ok(())
    }

    /// Put a new 98 % membrane in place of the old one on the workbench.
    pub fn swap_membrane(&mut self, path: &str) -> Result<()> {
        let part = self.bench_part(path)?;
        if part.kind != "membrane" {
            return Err(Error::Internal(
                "новая деталь есть только для мембраны".into(),
            ));
        }
        part.new_part = true;
        part.tested = false;
        Ok(())
    }

    /// Test the new membrane on the stand.
    pub fn test_part(&mut self, path: &str) -> Result<()> {
        let part = self.bench_part(path)?;
        if !part.new_part {
            return Err(Error::Internal("на стенде нечего испытывать".into()));
        }
        part.tested = true;
        Ok(())
    }

    /// Put the part at `path` back in its place. A new membrane changes the
    /// world now: the purifier recovers more water.
    pub fn put_back(&mut self, path: &str) -> Result<()> {
        let index = self
            .bench
            .iter()
            .position(|b| b.path == path)
            .ok_or_else(|| Error::Internal("этой детали нет на верстаке".into()))?;
        let part = self.bench[index].clone();
        if self
            .bench
            .iter()
            .any(|b| b.path != path && inside(&b.path, path))
        {
            return Err(Error::Internal(
                "сначала поставьте на место то, что внутри".into(),
            ));
        }
        if part.new_part {
            let world = self.sim.world_mut();
            world.reveal(path)?;
            world.apply(Fact::SetRating {
                at: path.to_owned(),
                name: "recovery_bp".into(),
                value: NEW_RECOVERY_BP,
                label: if part.tested {
                    Label::Measured
                } else {
                    Label::Vision
                },
            })?;
            self.economy.mark(if part.tested {
                "Игрок поставил мембрану 98 %, испытанную на стенде"
            } else {
                "Игрок поставил мембрану 98 % без испытания"
            });
        }
        self.bench.remove(index);
        Ok(())
    }

    /// The neighbours start to buy the design: ten farms a day.
    pub fn sell_design(&mut self) -> Result<()> {
        if self.selling {
            return Ok(());
        }
        self.selling = true;
        self.economy
            .mark("Игрок продаёт проект соседям: десять ферм в сутки");
        Ok(())
    }

    /// Everything the page draws, with the market history from `from`.
    pub fn state(&mut self, from: u64) -> Result<State> {
        let market = self.sim.market()?;
        let e = &self.economy;
        let tick = e.tick();
        let p = e.params();
        Ok(State {
            tick,
            day: tick / cascade_core::economy::TICKS_PER_DAY + 1,
            hour: tick % cascade_core::economy::TICKS_PER_DAY,
            market: MarketNow {
                price: e.price(),
                clearing: e.clearing(),
                normal: e.normal_price(),
                ordered_l_day: e.ordered_l_day(),
                delivered_l_day: e.delivered_l_day(),
                label: Label::Estimate,
            },
            route: Route {
                travel_ticks: p.travel_ticks,
                freight_cost: p.freight_cost,
                load_l: e.load_l(),
                trips_per_day: e.trips_per_day(),
                label: Label::Vision,
            },
            road: e.road().cloned().collect(),
            haulers: Actor {
                goal: match e.haulers() {
                    HaulerGoal::Hold => "hold",
                    HaulerGoal::Cut => "cut",
                    HaulerGoal::Add => "add",
                }
                .into(),
                intent: e.haulers_intent(),
                reserve_l: 0,
                reserve_target_l: 0,
            },
            office: Actor {
                goal: match e.office() {
                    OfficeGoal::Normal => "normal",
                    OfficeGoal::Reserve => "reserve",
                    OfficeGoal::Ration => "ration",
                }
                .into(),
                intent: e.office_intent(),
                reserve_l: e.reserve_l(),
                reserve_target_l: p.reserve_target_l,
            },
            history: e.history().filter(|s| s.tick >= from).cloned().collect(),
            events: e.events().to_vec(),
            adopted: market.adopted,
            farms: market.farms,
            selling: self.selling,
            bench: self.bench.clone(),
        })
    }

    fn bench_part(&mut self, path: &str) -> Result<&mut Bench> {
        self.bench
            .iter_mut()
            .find(|b| b.path == path)
            .ok_or_else(|| Error::Internal("этой детали нет на верстаке".into()))
    }
}

/// The parent path of `path`.
fn parent_of(path: &str) -> &str {
    path.rfind('/').map_or("", |i| &path[..i])
}

/// True if `path` is `ancestor` or inside it.
fn inside(path: &str, ancestor: &str) -> bool {
    if ancestor.is_empty() {
        return true;
    }
    let mut a = segments(ancestor);
    let mut p = segments(path);
    loop {
        match (a.next(), p.next()) {
            (None, _) => return true,
            (Some(x), Some(y)) if x == y => {}
            _ => return false,
        }
    }
}
