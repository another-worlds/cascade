//! A small closed world for the workshop. Stable IDs identify physical objects,
//! including while they are inside other objects or on a shop shelf.
use crate::{Axis, Label, Level, Passport, Rating, Ratings, Stock};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Id {
    Hull,
    Drive,
    Rotor,
    Sprint,
    Quiet,
    Wide,
    Heavy,
    Wrong,
    Surge,
    Cell,
    Cooler,
    Fins,
    Pack,
    Case,
    Parcel,
    Sample,
    Seal,
    Salvage,
}
use Id::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Place {
    Bench,
    Market,
    Counter,
    Hands,
    Rack,
    Depot,
    Wreck,
    Delivered,
    Inside(Id),
}
use Place::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Port {
    Yard,
    Relay,
    Ridge,
}
use Port::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub enum Action {
    Move { item: Id, to: Place, lift: bool },
    Buy { item: Id },
    BuyAtCounter { item: Id },
    VoyageStart { target: Port },
    VoyageEnd { target: Port },
    Test,
    Service,
    Launch { target: Port },
    Step { input: i8 },
    Guide,
    Dock,
    Tow,
    Deliver,
    Repair,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Item {
    pub id: Id,
    pub at: Place,
    pub passport: Passport,
    pub plug: &'static str,
    pub length_mm: i64,
    pub volume_ml: i64,
    pub price: i64,
    pub damaged: bool,
}

// Values are fictional design data for the shuttle demonstrator.
impl Item {
    fn new(id: Id, at: Place) -> Self {
        // Name, connector, length, exterior volume, dry mass, price.
        let (name, plug, length_mm, volume_ml, dry_g, price) = match id {
            Hull => ("Челнок «Скат»", "frame", 6200, 12000000, 800000, 0),
            Drive => ("Привод Д-4", "M", 820, 93000, 78000, 0),
            Rotor => ("Штатный Р-3", "R", 240, 7200, 11500, 0),
            Sprint => ("Форсаж Р-8", "R", 290, 9400, 15500, 90),
            Quiet => ("Эконом Р-2", "R", 220, 6000, 8200, 65),
            Wide => ("Длинный Р-7", "R", 380, 12000, 16000, 0),
            Heavy => ("Балансир Р-6", "R", 280, 9500, 30000, 0),
            Wrong => ("Серия Т-5", "T", 210, 6100, 9300, 0),
            Surge => ("Промышленный Р-9", "R", 275, 9300, 17800, 0),
            Cell => ("Батарея Б-6", "B", 640, 72000, 76000, 0),
            Cooler => ("Радиатор С-1", "C", 440, 16000, 11000, 0),
            Fins => ("Каскад С-3", "C", 520, 25000, 28000, 75),
            Pack => ("Рюкзак", "cargo", 530, 34000, 1800, 0),
            Case => ("Кофр", "cargo", 330, 14000, 1200, 0),
            Parcel => ("Груз для маяка", "cargo", 1180, 430000, 480000, 0),
            Sample => ("Образцы", "cargo", 120, 1800, 3200, 0),
            Seal => ("Уплотнение клапана", "cargo", 200, 2200, 900, 28),
            Salvage => ("Рекуператор Р-11", "R", 270, 8000, 12900, 0),
        };
        let level = match id {
            Hull => Level::Platform,
            Drive | Pack | Case | Cell | Cooler | Fins => Level::Module,
            _ => Level::Part,
        };
        let stock = Stock {
            dry_g,
            water_g: 0,
            energy_j: if id == Cell { 600000 } else { 0 },
        };
        let mut ratings = Ratings::new();
        let (force, draw, heat, cooling) = match id {
            Rotor => (7200, 14000, 4000, 0),
            Sprint => (12500, 24000, 11500, 0),
            Quiet => (5600, 8000, 1850, 0),
            Salvage => (9800, 16000, 3400, 0),
            Surge => (15800, 38000, 13000, 0),
            Cooler => (0, 0, 0, 2600),
            Fins => (0, 0, 0, 7400),
            _ => (0, 0, 0, 0),
        };
        for (key, value, unit) in [
            ("force_n", force, "N"),
            ("draw_w", draw, "W"),
            ("heat_w", heat, "W"),
            ("cooling_w", cooling, "W"),
        ] {
            ratings.insert(
                key.into(),
                Rating {
                    value,
                    unit: unit.into(),
                    label: Label::Vision,
                },
            );
        }
        Self {
            id,
            at,
            plug,
            length_mm,
            volume_ml,
            price,
            damaged: id == Salvage,
            passport: Passport {
                name: name.into(),
                kind: format!("{id:?}").to_ascii_lowercase(),
                design: format!("{id:?} v1"),
                axis: Axis::Things,
                level,
                stock,
                ratings,
            },
        }
    }
    fn rating(&self, key: &str) -> i64 {
        self.passport.ratings[key].value
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Flight {
    pub target: Port,
    pub position_mm: i64,
    pub speed_mm_s: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Metrics {
    pub mass_g: i64,
    pub energy_j: i64,
    pub thrust_n: i64,
    pub draw_w: i64,
    pub heat_w: i64,
    pub cooling_w: i64,
    pub acceleration_mm_s2: i64,
    pub ready: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Report {
    pub actor: Id,
    pub metrics: Metrics,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct State {
    pub items: Vec<Item>,
    pub port: Port,
    pub flight: Option<Flight>,
    pub voyage: Option<Port>,
    pub credits: i64,
    pub spent: i64,
    pub heat_j: i64,
    pub dissipated_j: i64,
    pub supply_j: i64,
    pub tests: Vec<Report>,
    pub deliveries: u8,
    pub tows: u32,
    pub elapsed_s: u64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Workshop {
    state: State,
    journal: Vec<Action>,
}

pub type Result<T> = std::result::Result<T, &'static str>;

impl Default for Workshop {
    fn default() -> Self {
        let items = [
            (Hull, Rack),
            (Drive, Inside(Hull)),
            (Rotor, Inside(Drive)),
            (Cell, Inside(Hull)),
            (Cooler, Inside(Hull)),
            (Sprint, Market),
            (Quiet, Market),
            (Fins, Market),
            (Wide, Bench),
            (Heavy, Bench),
            (Wrong, Bench),
            (Surge, Bench),
            (Pack, Rack),
            (Case, Rack),
            (Sample, Inside(Case)),
            (Seal, Market),
            (Parcel, Depot),
            (Salvage, Wreck),
        ]
        .into_iter()
        .map(|(id, at)| Item::new(id, at))
        .collect();
        Self {
            state: State {
                items,
                port: Yard,
                flight: None,
                voyage: None,
                credits: 125,
                spent: 0,
                heat_j: 0,
                dissipated_j: 0,
                supply_j: 6000000,
                tests: vec![],
                deliveries: 0,
                tows: 0,
                elapsed_s: 0,
            },
            journal: vec![],
        }
    }
}

impl Workshop {
    pub fn state(&self) -> &State {
        &self.state
    }
    pub fn journal(&self) -> &[Action] {
        &self.journal
    }
    pub fn apply(&mut self, action: Action) -> Result<()> {
        // One bounded inventory. Validate the candidate before committing a fact.
        let before = self.state.clone();
        if let Err(error) = self.state.run(action).and_then(|()| self.state.validate()) {
            self.state = before;
            return Err(error);
        }
        self.journal.push(action);
        Ok(())
    }
    pub fn replay(actions: &[Action]) -> Result<Self> {
        let mut world = Self::default();
        for &action in actions {
            world.apply(action)?;
        }
        Ok(world)
    }
}

impl State {
    pub fn get(&self, id: Id) -> &Item {
        self.items
            .iter()
            .find(|i| i.id == id)
            .expect("closed catalog")
    }
    fn edit(&mut self, id: Id) -> &mut Item {
        self.items
            .iter_mut()
            .find(|i| i.id == id)
            .expect("closed catalog")
    }
    pub fn children(&self, id: Id) -> impl Iterator<Item = &Item> {
        self.items.iter().filter(move |i| i.at == Inside(id))
    }
    pub fn stock(&self, id: Id) -> Stock {
        let mut total = self.get(id).passport.stock;
        for child in self.children(id) {
            let part = self.stock(child.id);
            total.dry_g += part.dry_g;
            total.water_g += part.water_g;
            total.energy_j += part.energy_j;
        }
        total
    }
    pub fn totals(&self) -> Stock {
        let mut sum = Stock {
            dry_g: 0,
            water_g: 0,
            energy_j: self.supply_j + self.dissipated_j + self.heat_j,
        };
        for root in self.items.iter().filter(|i| !matches!(i.at, Inside(_))) {
            let x = self.stock(root.id);
            sum.dry_g += x.dry_g;
            sum.energy_j += x.energy_j;
            sum.water_g += x.water_g;
        }
        sum
    }
    fn contains(&self, outer: Id, inner: Id) -> bool {
        let mut cursor = inner;
        while let Inside(parent) = self.get(cursor).at {
            if parent == outer {
                return true;
            }
            cursor = parent;
        }
        false
    }
    fn validate(&self) -> Result<()> {
        for (id, capacity_ml, max_g) in [
            (Case, 12000, 8000),
            (Pack, 30000, 23000),
            (Hull, 500000, 520000),
        ] {
            let mut volume = 0;
            let mut mass = 0;
            for item in self
                .children(id)
                .filter(|i| i.plug == "cargo" || id != Hull)
            {
                volume += item.volume_ml;
                mass += self.stock(item.id).dry_g;
            }
            if volume > capacity_ml {
                return Err("Не хватает объёма во внешнем контейнере");
            }
            if mass > max_g {
                return Err("Превышена грузоподъёмность контейнера");
            }
        }
        Ok(())
    }
    fn relocate(&mut self, id: Id, to: Place, lift: bool) -> Result<()> {
        let part = self.get(id);
        if id == Hull || part.at == to || matches!(part.at, Market | Delivered) {
            return Err("Перемещение недоступно");
        }
        if part.at == Depot && self.port != Relay {
            return Err("Груз хранится на станции");
        }
        if part.at == Wreck
            && !((self.port == Ridge && self.deliveries > 0)
                || (self.port == Relay && self.contains(Hull, Parcel)))
        {
            return Err("Сначала доставьте груз к маяку");
        }
        if !lift && (part.length_mm > 550 || self.stock(id).dry_g > 23000) {
            return Err("Малый терминал до 550 мм и 23 кг. Нужен грузовой лифт");
        }
        if let Inside(parent) = to {
            if id == parent || self.contains(id, parent) {
                return Err("Контейнер нельзя вложить в себя");
            }
            match parent {
                Drive => {
                    if part.plug != "R" {
                        return Err("Разъём не совпадает. Нужен R");
                    }
                    if part.length_mm > 300 {
                        return Err("Длина больше 300 мм");
                    }
                    if self.stock(id).dry_g > 18000 {
                        return Err("Масса выше 18 кг");
                    }
                    if part.rating("draw_w") > 25000 {
                        return Err("Мощность превышает 25 кВт");
                    }
                    if part.damaged {
                        return Err("Сначала восстановите деталь в мастерской");
                    }
                    if self.children(Drive).next().is_some() {
                        return Err("Сначала снимите установленный ротор");
                    }
                }
                Hull => {
                    if part.plug != "cargo" && !["M", "B", "C"].contains(&part.plug) {
                        return Err("Ротор устанавливается внутрь привода");
                    }
                    if part.plug != "cargo" && self.children(Hull).any(|i| i.plug == part.plug) {
                        return Err("Слот занят. Сначала снимите модуль");
                    }
                }
                Pack | Case => {}
                _ => return Err("У этого предмета нет отсека"),
            }
        } else if !matches!(to, Rack | Bench | Hands) {
            return Err("Недоступное место назначения");
        }
        // Loose equipment and the bench stay at the yard. At remote ports
        // only the ship, personal pack and local pickup points are reachable.
        if self.port != Yard {
            if !self.reachable(id)
                || part.plug == "M"
                || part.plug == "B"
                || part.plug == "C"
                || part.at == Inside(Drive)
            {
                return Err("Обслуживание доступно в порту");
            }
            if !matches!(to, Inside(Hull | Pack | Case) | Hands) {
                return Err("Выберите корабль или свой контейнер");
            }
            if let Inside(owner) = to {
                if !self.reachable(owner) {
                    return Err("Этот контейнер остался в порту");
                }
            }
        }
        self.edit(id).at = to;
        Ok(())
    }
    fn reachable(&self, id: Id) -> bool {
        id == Hull
            || self.get(id).at == Hands
            || (self.get(id).at == Wreck && self.port == Relay && self.contains(Hull, Parcel))
            || self.contains(Hull, id)
            || self.get(id).at == Depot && self.port == Relay
            || self.get(id).at == Wreck && self.port == Ridge
    }
    pub fn metrics(&self) -> Metrics {
        let stock = self.stock(Hull);
        let drive = self.get(Drive).at == Inside(Hull);
        let rotor = self.children(Drive).next().filter(|_| drive);
        let radiator = self.children(Hull).find(|i| i.plug == "C");
        let thrust = rotor.map_or(0, |r| r.rating("force_n"));
        Metrics {
            mass_g: stock.dry_g,
            energy_j: stock.energy_j,
            thrust_n: thrust,
            draw_w: rotor.map_or(0, |r| r.rating("draw_w")),
            heat_w: rotor.map_or(0, |r| r.rating("heat_w")),
            cooling_w: radiator.map_or(0, |r| r.rating("cooling_w")),
            acceleration_mm_s2: thrust * 1000000 / stock.dry_g,
            ready: rotor.is_some() && self.get(Cell).at == Inside(Hull) && radiator.is_some(),
        }
    }
    // One second of load. Work given to the dynamometer / propulsion
    // exhaust and rejected heat go to the environment ledger.
    fn pulse(&mut self, powered: bool) -> Result<()> {
        let m = self.metrics();
        if !m.ready {
            return Err("Установите привод с ротором, батарею и радиатор");
        }
        if powered {
            if m.energy_j < m.draw_w {
                return Err("Батарея разряжена. Нужна зарядка или буксир");
            }
            if self.heat_j + m.heat_w - m.cooling_w > 30000 {
                return Err("Перегрев. Дайте радиатору остыть на выбеге");
            }
            self.edit(Cell).passport.stock.energy_j -= m.draw_w;
            self.heat_j += m.heat_w;
            self.dissipated_j += m.draw_w - m.heat_w;
        }
        let cooled = self.heat_j.min(m.cooling_w);
        self.heat_j -= cooled;
        self.dissipated_j += cooled;
        self.elapsed_s += 1;
        Ok(())
    }
    fn run(&mut self, action: Action) -> Result<()> {
        use Action::*;
        if self.flight.is_some() && !matches!(action, Step { .. } | Guide | Dock | Tow) {
            return Err("Сначала завершите стыковку");
        }
        if self.voyage.is_some() && !matches!(action, VoyageEnd { .. }) {
            return Err("Сначала завершите перелёт");
        }
        match action {
            VoyageStart { target } => {
                if target == self.port || self.items.iter().any(|item| item.at == Hands) {
                    return Err("Освободите руки и выберите другой причал");
                }
                self.pulse(true)?;
                self.voyage = Some(target);
            }
            VoyageEnd { target } => {
                if self.voyage != Some(target) {
                    return Err("Маршрут не завершён");
                }
                self.port = target;
                self.voyage = None;
            }
            Move { item, to, lift } => self.relocate(item, to, lift)?,
            Buy { item } | BuyAtCounter { item } => {
                let part = self.get(item);
                if self.port != Yard || part.at != Market {
                    return Err("Этого товара нет на рынке порта");
                }
                let price = part.price;
                if price > self.credits {
                    return Err("Недостаточно кредитов");
                }
                self.credits -= price;
                self.spent += price;
                self.edit(item).at = if matches!(action, BuyAtCounter { .. }) {
                    Counter
                } else {
                    Bench
                };
            }
            Test => {
                if self.port != Yard {
                    return Err("Стенд находится в порту");
                }
                self.pulse(true)?;
                let actor = self.children(Drive).next().expect("checked by pulse").id;
                if self.tests.len() == 6 {
                    self.tests.remove(0);
                }
                self.tests.push(Report {
                    actor,
                    metrics: self.metrics(),
                });
            }
            Service => {
                if self.get(Cell).at != Inside(Hull) {
                    return Err("Установите батарею в корабль");
                }
                let required = 600000 - self.get(Cell).passport.stock.energy_j;
                if self.supply_j < required {
                    return Err("Резерв исчерпан. Начните новую смену");
                }
                self.supply_j -= required;
                self.edit(Cell).passport.stock.energy_j += required;
                self.dissipated_j += self.heat_j;
                self.heat_j = 0;
            }
            Launch { target } => {
                if target == self.port {
                    return Err("Вы уже здесь");
                }
                let m = self.metrics();
                if !m.ready || m.energy_j < m.draw_w {
                    return Err("Проверьте комплектацию и заряд");
                }
                self.flight = Some(Flight {
                    target,
                    position_mm: 0,
                    speed_mm_s: 0,
                });
            }
            Guide => {
                // One tick of docking assistance. Bleed an existing velocity
                // before the final capture, then coast on a single impulse.
                let f = self.flight.ok_or("Сначала выберите пункт назначения")?;
                let delta = 120000 - f.position_mm;
                let v = f.speed_mm_s;
                let dv = self.metrics().acceleration_mm_s2;
                let input = if v != 0
                    && (delta.signum() != v.signum() || delta.abs() <= 12000 || v.abs() > dv)
                {
                    -v.signum()
                } else if v == 0 && delta.abs() > 12000 {
                    delta.signum()
                } else {
                    0
                };
                if input != 0
                    && self.heat_j + self.metrics().heat_w - self.metrics().cooling_w > 30000
                {
                    return self.run(Step { input: 0 });
                }
                self.run(Step { input: input as i8 })?;
            }
            Step { input } => {
                if !(-1..=1).contains(&input) {
                    return Err("Недопустимый импульс");
                }
                self.pulse(input != 0)?;
                let dv = self.metrics().acceleration_mm_s2;
                let f = self.flight.as_mut().ok_or("Корабль на стоянке")?;
                let impulse = dv * i64::from(input);
                if f.speed_mm_s.signum() != impulse.signum()
                    && f.speed_mm_s != 0
                    && impulse.abs() > f.speed_mm_s.abs()
                {
                    f.speed_mm_s = 0;
                } else {
                    f.speed_mm_s = (f.speed_mm_s + impulse).clamp(-30000, 30000);
                }
                f.position_mm += f.speed_mm_s;
            }
            Dock => {
                let f = self.flight.ok_or("Корабль на стоянке")?;
                if (f.position_mm - 120000).abs() > 12000 {
                    return Err("Подойдите к отметке 120 м с допуском 12 м");
                }
                if f.speed_mm_s.abs() > 4000 {
                    return Err("Снизьте скорость до 4 м/с");
                }
                self.port = f.target;
                self.flight = None;
            }
            Tow => {
                if self.flight.take().is_none() {
                    return Err("Корабль на стоянке");
                }
                self.tows += 1;
            }
            Deliver => {
                if self.port != Ridge || !self.contains(Hull, Parcel) {
                    return Err("Доставьте груз со станции к маяку");
                }
                self.edit(Parcel).at = Delivered;
                self.deliveries += 1;
                self.credits += 110;
            }
            Repair => {
                if self.port != Yard || self.get(Salvage).at != Bench || !self.get(Salvage).damaged
                {
                    return Err("Положите повреждённый ротор на верстак порта");
                }
                self.edit(Salvage).damaged = false;
            }
        }
        Ok(())
    }
}
