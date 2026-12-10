//! Time in the settlement: a clock, ice haulers on a route, and a water
//! market that moves a small step each hour (ADR 0008).
//!
//! The world stays the only owner of stock. The economy only adds facts:
//! - Haulers load ice at the ice field, outside the settlement: a
//!   [`Fact::Flow`] into `haulers`. While a load is on the road it is part of
//!   the haulers' stock, so collapse, expand and [`World::check`] count it.
//! - A load arrives after the travel time: a [`Fact::Transfer`] from
//!   `haulers` to `city`, the depot.
//! - The settlement uses water: a [`Fact::Flow`] out of `city`.
//! - When the haulers change their plan, a [`Fact::SetRating`] sets their
//!   planned supply.
//!
//! Three delays make the inertia (Sterman, *Business Dynamics*, ch. 11):
//! farms order once a day (an information delay), the price closes only part
//! of the gap to the clearing price each hour (partial adjustment), and
//! loads take hours on the road (a material delay, a pipeline). The haulers
//! and the city water office look at the price and change their goals with a
//! lag. One player's change is a small push; many changes move the market,
//! and then the actors answer.
//!
//! The route, its travel time, the freight cost and the thresholds of the
//! actors are game numbers, not measurements: the label is
//! [`Label::Vision`] («заявлено»).

use std::collections::VecDeque;

use serde::Serialize;

use crate::rating::Label;
use crate::stock::{Quantity, Stock};
use crate::{Error, Fact, Result, World};

/// Ticks in one game day. One tick is one game hour.
pub const TICKS_PER_DAY: u64 = 24;

/// Grams in one litre of water.
const G_PER_L: i64 = 1_000;

/// Milli-units for the price, so that small steps are not lost.
const MILLI: i64 = 1_000;

/// The numbers that drive the economy. All are game numbers («заявлено»).
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Params {
    /// Hours on the road from the ice field to the settlement depot.
    pub travel_ticks: u64,
    /// Freight cost: what one delivery costs the haulers, in credits per
    /// 10 000 L (the unit of the water price).
    pub freight_cost: i64,
    /// Trips a day at the start.
    pub trips_per_day: u64,
    /// Fewest and most trips a day the fleet can make.
    pub min_trips: u64,
    /// Most trips a day.
    pub max_trips: u64,
    /// Hour of the day when the farms and the city send their orders.
    pub order_hour: u64,
    /// Hour of the day when the haulers review their plan.
    pub review_hour: u64,
    /// Hours the price needs to close the gap to the clearing price: each
    /// hour it moves `1 / adjust_ticks` of the way.
    pub adjust_ticks: i64,
    /// Haulers cut one trip a day when the day's average price is below this
    /// (credits per 10 000 L).
    pub cut_below: i64,
    /// Haulers add one trip a day when the day's average price is above this.
    pub add_above: i64,
    /// The city office reviews its goal every this many hours.
    pub office_every: u64,
    /// The city office buys for its reserve when the price is below this
    /// share of the normal price, in basis points.
    pub cheap_bp: i64,
    /// It stops buying for the reserve when the price is back above this
    /// share.
    pub cheap_exit_bp: i64,
    /// It rations the city when the price is above this share.
    pub dear_bp: i64,
    /// It stops rationing when the price is back below this share.
    pub dear_exit_bp: i64,
    /// Extra water the office orders for the reserve, in L per day.
    pub reserve_buy_l_day: i64,
    /// The reserve the office wants, in L.
    pub reserve_target_l: i64,
    /// Share of the city's own use saved by rationing, in basis points.
    pub ration_bp: i64,
    /// Samples of the history the economy keeps for the page.
    pub history_len: usize,
}

impl Params {
    /// The numbers of the demo settlement.
    pub fn demo() -> Params {
        Params {
            travel_ticks: 9,
            freight_cost: 3_000,
            trips_per_day: 12,
            min_trips: 6,
            max_trips: 18,
            order_hour: 6,
            review_hour: 18,
            adjust_ticks: 24,
            cut_below: 3_500,
            add_above: 4_500,
            office_every: 6,
            cheap_bp: 9_000,
            cheap_exit_bp: 9_700,
            dear_bp: 11_000,
            dear_exit_bp: 10_500,
            reserve_buy_l_day: 600,
            reserve_target_l: 20_000,
            ration_bp: 1_500,
            history_len: 24 * 60,
        }
    }
}

/// One load of water on the road.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Shipment {
    /// Number of the load, from 1.
    pub id: u64,
    /// Tick when it left the ice field.
    pub departed: u64,
    /// Tick when it reaches the depot.
    pub arrives: u64,
    /// Water on board, in L.
    pub water_l: i64,
}

/// What the haulers want now.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum HaulerGoal {
    /// Keep the trips: the price covers the freight.
    Hold,
    /// Cut trips: the price barely covers the freight.
    Cut,
    /// Add trips: water is dear and freight pays.
    Add,
}

/// What the city water office wants now.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OfficeGoal {
    /// Buy what the city needs.
    Normal,
    /// Water is cheap: buy for the reserve too.
    Reserve,
    /// Water is dear: ration the city.
    Ration,
}

/// A change of goal, or a player's action, at a tick.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Event {
    /// When.
    pub tick: u64,
    /// "player", "neighbours", "haulers" or "office".
    pub who: String,
    /// What happened, in Russian, for the page.
    pub text: String,
}

/// The market at one tick.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Sample {
    /// Tick.
    pub tick: u64,
    /// Market price, credits per 10 000 L.
    pub price: i64,
    /// Clearing price for the orders and deliveries of the last day.
    pub clearing: i64,
    /// Water ordered, L per day.
    pub ordered_l_day: i64,
    /// Water delivered in the last 24 hours, L.
    pub delivered_l_day: i64,
    /// Trips a day in the haulers' plan.
    pub trips_per_day: u64,
    /// Water on the road, L.
    pub on_road_l: i64,
}

/// Running totals of what crossed the settlement border through the economy.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
pub struct Totals {
    /// Ice loaded at the ice field, in g of water.
    pub loaded_g: i64,
    /// Water delivered to the depot, in g.
    pub delivered_g: i64,
    /// Water the settlement used, in g.
    pub used_g: i64,
}

/// The settlement's economy over time.
#[derive(Clone, Debug)]
pub struct Economy {
    params: Params,
    tick: u64,
    normal_price: i64,
    price_milli: i64,
    clearing: i64,
    ordered_l_day: i64,
    delivered: VecDeque<i64>,
    road: VecDeque<Shipment>,
    trips: u64,
    load_l: i64,
    haulers: HaulerGoal,
    office: OfficeGoal,
    reserve_g: i64,
    reserve_carry: i64,
    use_carry: i64,
    next_id: u64,
    totals: Totals,
    history: VecDeque<Sample>,
    events: Vec<Event>,
}

const HAULERS: &str = "haulers";
const CITY: &str = "city";
const SUPPLY: &str = "water_supply_l_day";
const DEMAND: &str = "water_demand_l_day";
const PRICE: &str = "water_price";

impl Economy {
    /// Start the clock in a settlement world with `params`.
    ///
    /// The haulers' plan becomes whole truck loads, and the loads that are
    /// already on the road are loaded at the ice field, so that the first
    /// hours look like any other hours.
    pub fn new(world: &mut World, params: Params) -> Result<Economy> {
        if params.trips_per_day == 0
            || params.min_trips == 0
            || params.min_trips > params.trips_per_day
            || params.trips_per_day > params.max_trips
            || params.adjust_ticks <= 0
        {
            return Err(Error::Internal(
                "the economy parameters are not valid".into(),
            ));
        }
        show_children(world)?;
        let supply = rating(world, HAULERS, SUPPLY)?;
        let load_l = supply / params.trips_per_day as i64;
        if load_l <= 0 {
            return Err(Error::Internal("the haulers bring no water".into()));
        }
        let trips = params.trips_per_day;
        world.apply(Fact::SetRating {
            at: HAULERS.into(),
            name: SUPPLY.into(),
            value: load_l * trips as i64,
            label: Label::Estimate,
        })?;
        let ordered = rating(world, "", DEMAND)?;
        let mut economy = Economy {
            normal_price: 0,
            price_milli: 0,
            clearing: 0,
            ordered_l_day: ordered,
            delivered: VecDeque::new(),
            road: VecDeque::new(),
            trips,
            load_l,
            haulers: HaulerGoal::Hold,
            office: OfficeGoal::Normal,
            reserve_g: 0,
            reserve_carry: 0,
            use_carry: 0,
            next_id: 1,
            totals: Totals::default(),
            history: VecDeque::new(),
            events: Vec::new(),
            tick: 0,
            params,
        };
        // A day of deliveries in the past, so that the market starts steady.
        // A load that arrives in an hour left the travel time before it.
        let day = TICKS_PER_DAY;
        let travel = economy.params.travel_ticks;
        for hour in 0..day {
            let left = (hour + day - travel % day) % day;
            let loads = departures(trips, left) as i64;
            economy.delivered.push_back(loads * load_l);
        }
        // The loads already on the road: they left in the last hours.
        for back in (1..=travel).rev() {
            // Hour of the day of a departure `back` ticks before tick 0.
            let hour = (day - back % day) % day;
            for _ in 0..departures(trips, hour) {
                economy.load(world, 0, travel - back)?;
            }
        }
        economy.clearing = economy.clearing_price();
        economy.normal_price = economy.clearing;
        economy.price_milli = economy.clearing * MILLI;
        economy.sample();
        Ok(economy)
    }

    /// The parameters.
    pub fn params(&self) -> &Params {
        &self.params
    }

    /// Ticks since the start.
    pub fn tick(&self) -> u64 {
        self.tick
    }

    /// The market price now, in credits per 10 000 L.
    pub fn price(&self) -> i64 {
        self.price_milli / MILLI
    }

    /// The price at the start: the city office calls it normal.
    pub fn normal_price(&self) -> i64 {
        self.normal_price
    }

    /// The price that would clear the last day's orders and deliveries.
    pub fn clearing(&self) -> i64 {
        self.clearing
    }

    /// Water ordered by the farms and the city, L per day.
    pub fn ordered_l_day(&self) -> i64 {
        self.ordered_l_day
    }

    /// Water delivered in the last 24 hours, L.
    pub fn delivered_l_day(&self) -> i64 {
        self.delivered.iter().sum()
    }

    /// Loads on the road, oldest first.
    pub fn road(&self) -> impl Iterator<Item = &Shipment> {
        self.road.iter()
    }

    /// Water on the road, in L.
    pub fn on_road_l(&self) -> i64 {
        self.road.iter().map(|s| s.water_l).sum()
    }

    /// Trips a day in the haulers' plan.
    pub fn trips_per_day(&self) -> u64 {
        self.trips
    }

    /// Water in one truck load, in L.
    pub fn load_l(&self) -> i64 {
        self.load_l
    }

    /// The haulers' goal.
    pub fn haulers(&self) -> HaulerGoal {
        self.haulers
    }

    /// The city office's goal.
    pub fn office(&self) -> OfficeGoal {
        self.office
    }

    /// The office's reserve, in L.
    pub fn reserve_l(&self) -> i64 {
        self.reserve_g / G_PER_L
    }

    /// What crossed the settlement border through the economy.
    pub fn totals(&self) -> Totals {
        self.totals
    }

    /// The market, hour by hour, oldest first.
    pub fn history(&self) -> impl Iterator<Item = &Sample> {
        self.history.iter()
    }

    /// Goal changes and player actions, oldest first.
    pub fn events(&self) -> &[Event] {
        &self.events
    }

    /// The haulers' intent, one line for the page.
    pub fn haulers_intent(&self) -> String {
        let trips = self.trips;
        match self.haulers {
            HaulerGoal::Hold => format!("Держим {trips} рейсов в сутки: цена покрывает перевозку"),
            HaulerGoal::Cut => format!(
                "Сокращаем рейсы, теперь {trips} в сутки: вода дешёвая, перевозка почти не окупается"
            ),
            HaulerGoal::Add => {
                format!("Добавляем рейсы, теперь {trips} в сутки: вода дорогая, перевозка выгодна")
            }
        }
    }

    /// The city office's intent, one line for the page.
    pub fn office_intent(&self) -> String {
        match self.office {
            OfficeGoal::Normal if self.reserve_full() => {
                "Запас полон. Покупаем воду по потребности города".into()
            }
            OfficeGoal::Normal => "Покупаем воду по потребности города".into(),
            OfficeGoal::Reserve => "Вода дешевле обычного: докупаем в запас".into(),
            OfficeGoal::Ration => "Вода дорогая: вводим нормы в городе".into(),
        }
    }

    /// Record a player's action at the current tick, for the price line.
    pub fn mark(&mut self, text: impl Into<String>) {
        self.note("player", text);
    }

    /// Record what someone did at the current tick, for example "neighbours".
    pub fn note(&mut self, who: &str, text: impl Into<String>) {
        self.events.push(Event {
            tick: self.tick,
            who: who.into(),
            text: text.into(),
        });
    }

    /// Run one hour.
    pub fn step(&mut self, world: &mut World) -> Result<()> {
        show_children(world)?;
        let t = self.tick;
        let hour = t % TICKS_PER_DAY;

        // Loads that reach the depot this hour.
        let mut arrived = 0;
        while self.road.front().is_some_and(|s| s.arrives <= t) {
            let shipment = self.road.pop_front().expect("checked above");
            let grams = shipment.water_l * G_PER_L;
            world.apply(Fact::Transfer {
                from: HAULERS.into(),
                to: CITY.into(),
                amount: Stock::of(Quantity::Water, grams),
            })?;
            self.totals.delivered_g += grams;
            arrived += shipment.water_l;
        }
        self.delivered.push_back(arrived);
        while self.delivered.len() > TICKS_PER_DAY as usize {
            self.delivered.pop_front();
        }

        // Loads that leave the ice field this hour.
        for _ in 0..departures(self.trips, hour) {
            self.load(world, t, t + self.params.travel_ticks)?;
        }

        // The settlement uses water: what the farms and the city lose.
        let mut use_l_day = rating(world, "", DEMAND)?;
        if self.office == OfficeGoal::Ration {
            use_l_day -= rating(world, CITY, DEMAND)? * self.params.ration_bp / 10_000;
        }
        self.use_carry += use_l_day * G_PER_L;
        let want = self.use_carry / TICKS_PER_DAY as i64;
        self.use_carry -= want * TICKS_PER_DAY as i64;
        let held = world.passport(CITY)?.stock.water_g;
        let used = want.min(held);
        if used > 0 {
            world.apply(Fact::Flow {
                at: CITY.into(),
                delta: Stock::of(Quantity::Water, -used),
            })?;
            self.totals.used_g += used;
        }

        // The reserve fills while the office buys for it.
        if self.office == OfficeGoal::Reserve {
            self.reserve_carry += self.params.reserve_buy_l_day * G_PER_L;
            let add = self.reserve_carry / TICKS_PER_DAY as i64;
            self.reserve_carry -= add * TICKS_PER_DAY as i64;
            self.reserve_g = (self.reserve_g + add).min(self.params.reserve_target_l * G_PER_L);
        }

        // Orders go out once a day: the market learns of a change late.
        if hour == self.params.order_hour {
            let mut ordered = rating(world, "", DEMAND)?;
            match self.office {
                OfficeGoal::Reserve => ordered += self.params.reserve_buy_l_day,
                OfficeGoal::Ration => {
                    ordered -= rating(world, CITY, DEMAND)? * self.params.ration_bp / 10_000;
                }
                OfficeGoal::Normal => {}
            }
            self.ordered_l_day = ordered;
        }

        // The price closes part of the gap to the clearing price.
        self.clearing = self.clearing_price();
        let gap = self.clearing * MILLI - self.price_milli;
        self.price_milli += gap / self.params.adjust_ticks;

        // The haulers review their plan once a day, from the day's prices.
        if hour == self.params.review_hour {
            self.review_haulers(world, t)?;
        }
        // The city office reviews its goal every few hours.
        if t % self.params.office_every == 0 {
            self.review_office(t);
        }

        self.tick += 1;
        self.sample();
        Ok(())
    }

    /// Run `ticks` hours.
    pub fn run(&mut self, world: &mut World, ticks: u64) -> Result<()> {
        for _ in 0..ticks {
            self.step(world)?;
        }
        Ok(())
    }

    fn reserve_full(&self) -> bool {
        self.reserve_g >= self.params.reserve_target_l * G_PER_L
    }

    /// The price that the last orders and the haulers' plan would give.
    fn planned_price(&self, world: &World) -> Result<i64> {
        let supply = i128::from(rating(world, HAULERS, SUPPLY)?.max(1));
        let demand = i128::from(self.ordered_l_day.max(0));
        Ok((4_000 * demand / supply) as i64)
    }

    fn clearing_price(&self) -> i64 {
        let supply = i128::from(self.delivered_l_day().max(1));
        let demand = i128::from(self.ordered_l_day.max(0));
        (4_000 * demand / supply) as i64
    }

    /// Load one truck at the ice field. It reaches the depot at `arrives`.
    fn load(&mut self, world: &mut World, departed: u64, arrives: u64) -> Result<()> {
        let grams = self.load_l * G_PER_L;
        world.apply(Fact::Flow {
            at: HAULERS.into(),
            delta: Stock::of(Quantity::Water, grams),
        })?;
        self.totals.loaded_g += grams;
        self.road.push_back(Shipment {
            id: self.next_id,
            departed,
            arrives,
            water_l: self.load_l,
        });
        self.next_id += 1;
        Ok(())
    }

    fn review_haulers(&mut self, world: &mut World, t: u64) -> Result<()> {
        let day: Vec<i64> = self
            .history
            .iter()
            .rev()
            .take(TICKS_PER_DAY as usize)
            .map(|s| s.price)
            .collect();
        let average = day.iter().sum::<i64>() / day.len().max(1) as i64;
        // The price their own plan would give, with the trips already
        // decided and still on the way: the supply line. Looking at it stops
        // them from cutting again before the last cut arrives (Sterman,
        // ch. 17).
        let planned = self.planned_price(world)?;
        let (goal, trips) = if average < self.params.cut_below && planned < self.params.cut_below {
            (
                HaulerGoal::Cut,
                self.trips.saturating_sub(1).max(self.params.min_trips),
            )
        } else if average > self.params.add_above && planned > self.params.add_above {
            (HaulerGoal::Add, (self.trips + 1).min(self.params.max_trips))
        } else {
            (HaulerGoal::Hold, self.trips)
        };
        let changed = goal != self.haulers || trips != self.trips;
        self.haulers = goal;
        if trips != self.trips {
            self.trips = trips;
            world.apply(Fact::SetRating {
                at: HAULERS.into(),
                name: SUPPLY.into(),
                value: self.load_l * trips as i64,
                label: Label::Estimate,
            })?;
        }
        if changed {
            self.events.push(Event {
                tick: t,
                who: "haulers".into(),
                text: self.haulers_intent(),
            });
        }
        Ok(())
    }

    fn review_office(&mut self, t: u64) {
        let share = self.price_milli * 10 / self.normal_price.max(1); // basis points
        let p = &self.params;
        let goal = match self.office {
            OfficeGoal::Normal if share > p.dear_bp => OfficeGoal::Ration,
            OfficeGoal::Normal if share < p.cheap_bp && !self.reserve_full() => OfficeGoal::Reserve,
            OfficeGoal::Reserve if share > p.cheap_exit_bp || self.reserve_full() => {
                OfficeGoal::Normal
            }
            OfficeGoal::Ration if share < p.dear_exit_bp => OfficeGoal::Normal,
            other => other,
        };
        if goal != self.office {
            self.office = goal;
            self.events.push(Event {
                tick: t,
                who: "office".into(),
                text: self.office_intent(),
            });
        }
    }

    fn sample(&mut self) {
        self.history.push_back(Sample {
            tick: self.tick,
            price: self.price(),
            clearing: self.clearing,
            ordered_l_day: self.ordered_l_day,
            delivered_l_day: self.delivered_l_day(),
            trips_per_day: self.trips,
            on_road_l: self.on_road_l(),
        });
        while self.history.len() > self.params.history_len.max(1) {
            self.history.pop_front();
        }
    }
}

/// Loads that leave in `hour` (0..24) when the fleet makes `trips` a day,
/// spread evenly over the day.
fn departures(trips: u64, hour: u64) -> u64 {
    (hour + 1) * trips / TICKS_PER_DAY - hour * trips / TICKS_PER_DAY
}

/// Expand the settlement, so that the haulers and the city are visible.
fn show_children(world: &mut World) -> Result<()> {
    if world.root().is_collapsed() {
        world.expand("")?;
    }
    Ok(())
}

fn rating(world: &World, path: &str, name: &str) -> Result<i64> {
    let passport = world.passport(path)?;
    passport
        .ratings
        .get(name)
        .map(|r| r.value)
        .ok_or(Error::UnknownRating {
            kind: passport.kind,
            name: name.to_owned(),
        })
}

/// The settlement's price rating, for comparison with the market price.
pub fn passport_price(world: &World) -> Result<i64> {
    rating(world, "", PRICE)
}

#[cfg(test)]
mod tests {
    use super::{TICKS_PER_DAY, departures};

    #[test]
    fn departures_spread_over_the_day() {
        for trips in 1..=30 {
            let total: u64 = (0..TICKS_PER_DAY).map(|h| departures(trips, h)).sum();
            assert_eq!(total, trips);
        }
        assert_eq!(departures(12, 0), 0);
        assert_eq!(departures(12, 1), 1);
    }
}
