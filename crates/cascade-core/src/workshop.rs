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
    Suit,
    Carbine,
    Emitter,
    SuitCell,
    Sentry,
    SentryGun,
    SentryCell,
    EnemyPack,
    EnemyCargo,
    Interceptor,
    InterceptorGun,
    InterceptorCell,
    InterceptorDrive,
    InterceptorRotor,
    ShipGun,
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
    Fire { actor: Id, target: Option<Id> },
    RecoverRotor,
    RecoverConsciousness { actor: Id },
    Test,
    Service,
    Launch { target: Port },
    Step { input: i8 },
    Guide,
    Dock,
    Tow,
    Deliver,
    Repair,
    RepairRotor { item: Id },
    TuneRotor { profile: RotorProfile },
    ToggleDuct,
    StationTest,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RotorProfile {
    Economy,
    #[default]
    Standard,
    Boost,
}

impl RotorProfile {
    fn scales(self) -> (i64, i64, i64) {
        match self {
            Self::Economy => (82, 73, 64),
            Self::Standard => (100, 100, 100),
            Self::Boost => (115, 120, 130),
        }
    }
}

const DRIVE_POWER_LIMIT_W: i64 = 25_000;
const DRIVE_HEAT_LIMIT_J: i64 = 30_000;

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
    pub strain_j: i64,
    pub rotor_profile: RotorProfile,
    pub duct_open: bool,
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
            Suit => ("Скафандр", "suit", 1700, 67000, 14600, 0),
            Carbine => ("Рама импульсника", "frame", 640, 4000, 3200, 0),
            Emitter => ("Импульсный излучатель", "P", 170, 750, 850, 7),
            SuitCell => ("Батарея скафандра", "B", 240, 1600, 1700, 0),
            Sentry => ("Дозорный дрон", "frame", 1100, 48000, 18400, 0),
            SentryGun => ("Излучатель дозорного", "P", 220, 1200, 1400, 0),
            SentryCell => ("Батарея дозорного", "B", 240, 1600, 1700, 0),
            EnemyPack => ("Контейнер дозорного", "cargo", 310, 9000, 1600, 0),
            EnemyCargo => ("Набор калибров аванпоста", "cargo", 220, 3300, 5400, 0),
            Interceptor => ("Перехватчик", "frame", 6800, 11000000, 690000, 0),
            InterceptorGun => ("Излучатель перехватчика", "G", 410, 12000, 16200, 0),
            InterceptorCell => ("Батарея перехватчика", "B", 640, 72000, 76000, 0),
            InterceptorDrive => ("Привод перехватчика", "M", 820, 93000, 78000, 0),
            InterceptorRotor => ("Ротор перехватчика Р-14", "R", 285, 9200, 15200, 0),
            ShipGun => ("Палубный излучатель", "G", 440, 12500, 17000, 0),
        };
        let level = match id {
            Hull | Carbine | Sentry | Interceptor | Suit => Level::Platform,
            Drive | Pack | Case | Cell | Cooler | Fins => Level::Module,
            _ => Level::Part,
        };
        let stock = Stock {
            dry_g,
            water_g: 0,
            energy_j: match id {
                Cell | InterceptorCell => 600000,
                SuitCell | SentryCell => 14400,
                _ => 0,
            },
        };
        let mut ratings = Ratings::new();
        let (force, draw, heat, cooling) = match id {
            Rotor => (7200, 14000, 4000, 0),
            Sprint => (12500, 24000, 11500, 0),
            Quiet => (5600, 8000, 1850, 0),
            Salvage => (9800, 16000, 3400, 0),
            InterceptorRotor => (11600, 20500, 6000, 0),
            Surge => (15800, 38000, 13000, 0),
            Cooler => (0, 0, 0, 2600),
            Fins => (0, 0, 0, 7400),
            _ => (0, 0, 0, 0),
        };
        // Weapon pulse budgets and frame tolerances come from installed parts' passports.
        let (pulse, tolerance, range) = match id {
            Emitter => (1200, 0, 36),
            SentryGun => (650, 0, 26),
            ShipGun => (12000, 0, 400),
            InterceptorGun => (5800, 0, 340),
            Suit => (0, 4200, 0),
            Sentry => (0, 3300, 0),
            Hull => (0, 45000, 0),
            Interceptor => (0, 33000, 0),
            _ => (0, 0, 0),
        };
        for (key, value, unit) in [
            ("force_n", force, "N"),
            ("draw_w", draw, "W"),
            ("heat_w", heat, "W"),
            ("cooling_w", cooling, "W"),
            ("pulse_j", pulse, "J"),
            ("proof_j", tolerance, "J"),
            ("range_m", range, "m"),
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
            strain_j: 0,
            rotor_profile: RotorProfile::Standard,
            duct_open: false,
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
    fn rotor_ratings(&self, profile: RotorProfile) -> (i64, i64, i64) {
        let (force, draw, heat) = profile.scales();
        (
            self.rating("force_n") * force * if self.duct_open { 96 } else { 100 } / 10_000,
            self.rating("draw_w") * draw / 100,
            self.rating("heat_w") * heat * if self.duct_open { 79 } else { 100 } / 10_000,
        )
    }
    fn check_drive_fit(&self) -> Result<()> {
        if self.plug != "R" {
            Err("Разъём не совпадает. Нужен R")
        } else if self.length_mm > 300 {
            Err("Длина больше 300 мм")
        } else if self.passport.stock.dry_g > 18000 {
            Err("Масса выше 18 кг")
        } else if self.rotor_ratings(self.rotor_profile).1 > DRIVE_POWER_LIMIT_W {
            Err("Мощность превышает 25 кВт")
        } else if self.damaged {
            Err("Сначала восстановите деталь в мастерской")
        } else {
            Ok(())
        }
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
    pub profile: RotorProfile,
    pub duct_open: bool,
    pub port: Port,
    pub metrics: Metrics,
    pub heat_j: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct RotorPreview {
    pub profile: RotorProfile,
    pub thrust_n: i64,
    pub draw_w: i64,
    pub heat_w: i64,
    pub available: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct DriveDiagnostics {
    pub rotor: Option<Id>,
    pub radiator: Option<Id>,
    pub battery: bool,
    pub heat_j: i64,
    pub heat_limit_j: i64,
    pub power_limit_w: i64,
    pub profiles: Vec<RotorPreview>,
    pub fault: Option<&'static str>,
    pub measured: bool,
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
    pub body_generation: u32,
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
            (Suit, Rack),
            (Carbine, Inside(Suit)),
            (Emitter, Market),
            (SuitCell, Inside(Suit)),
            (Sentry, Rack),
            (SentryGun, Inside(Sentry)),
            (SentryCell, Inside(Sentry)),
            (EnemyPack, Inside(Sentry)),
            (EnemyCargo, Inside(EnemyPack)),
            (Interceptor, Rack),
            (InterceptorGun, Inside(Interceptor)),
            (InterceptorCell, Inside(Interceptor)),
            (InterceptorDrive, Inside(Interceptor)),
            (InterceptorRotor, Inside(InterceptorDrive)),
            (ShipGun, Inside(Hull)),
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
                body_generation: 0,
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
                .filter(|i| i.plug == "cargo" || i.plug == "R" || id != Hull)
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
        if matches!(
            id,
            Suit | Carbine
                | SuitCell
                | Sentry
                | SentryGun
                | SentryCell
                | EnemyPack
                | Interceptor
                | InterceptorDrive
                | InterceptorCell
                | InterceptorGun
                | ShipGun
        ) {
            return Err("Этот узел закреплён на раме");
        }
        if id == EnemyCargo && self.contains(Sentry, id) && !self.disabled(Sentry) {
            return Err("Контейнер закрыт, пока дозорный активен");
        }
        if id == InterceptorRotor && self.contains(Interceptor, id) {
            return Err("Нужен бортовой манипулятор");
        }
        if let Inside(parent) = to {
            if id == parent || self.contains(id, parent) {
                return Err("Контейнер нельзя вложить в себя");
            }
            match parent {
                Drive => {
                    part.check_drive_fit()?;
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
                Carbine if part.plug == "P" && self.children(Carbine).next().is_none() => {}
                Suit if id == Pack => {}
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
            if !matches!(to, Inside(Hull | Pack | Case | Suit) | Hands) {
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
        matches!(id, Hull | Suit)
            || self.get(id).at == Hands
            || (self.get(id).at == Wreck && self.port == Relay && self.contains(Hull, Parcel))
            || self.contains(Hull, id)
            || self.contains(Suit, id)
            || (self.port == Ridge && id == EnemyCargo && self.disabled(Sentry))
            || self.get(id).at == Depot && self.port == Relay
            || self.get(id).at == Wreck && self.port == Ridge
    }
    pub fn metrics(&self) -> Metrics {
        let stock = self.stock(Hull);
        let drive = self.get(Drive).at == Inside(Hull);
        let rotor = self.children(Drive).next().filter(|_| drive);
        let radiator = self.children(Hull).find(|i| i.plug == "C");
        let (thrust, draw, heat) = rotor.map_or((0, 0, 0), |r| r.rotor_ratings(r.rotor_profile));
        Metrics {
            mass_g: stock.dry_g,
            energy_j: stock.energy_j,
            thrust_n: thrust,
            draw_w: draw,
            heat_w: heat,
            cooling_w: radiator.map_or(0, |r| r.rating("cooling_w")),
            acceleration_mm_s2: thrust * 1000000 / stock.dry_g,
            ready: rotor.is_some() && self.get(Cell).at == Inside(Hull) && radiator.is_some(),
        }
    }
    pub fn drive_diagnostics(&self) -> DriveDiagnostics {
        let metrics = self.metrics();
        let rotor = self
            .children(Drive)
            .next()
            .filter(|_| self.get(Drive).at == Inside(Hull));
        let radiator = self
            .children(Hull)
            .find(|item| item.plug == "C")
            .map(|item| item.id);
        let battery = self.get(Cell).at == Inside(Hull);
        let profiles = rotor.map_or_else(Vec::new, |part| {
            [
                RotorProfile::Economy,
                RotorProfile::Standard,
                RotorProfile::Boost,
            ]
            .into_iter()
            .map(|profile| {
                let (thrust_n, draw_w, heat_w) = part.rotor_ratings(profile);
                RotorPreview {
                    profile,
                    thrust_n,
                    draw_w,
                    heat_w,
                    available: draw_w <= DRIVE_POWER_LIMIT_W,
                }
            })
            .collect()
        });
        let fault = if rotor.is_none() {
            Some("Установите ротор в гнездо R")
        } else if !battery {
            Some("Подключите батарею Б-6")
        } else if radiator.is_none() {
            Some("Установите радиатор")
        } else if metrics.energy_j < metrics.draw_w {
            Some("Зарядите батарею на верстаке")
        } else if self.heat_j + metrics.heat_w - metrics.cooling_w > DRIVE_HEAT_LIMIT_J {
            Some("Дайте приводу остыть")
        } else {
            None
        };
        let measured = rotor.is_some_and(|part| {
            self.tests.last().is_some_and(|report| {
                report.actor == part.id
                    && report.profile == part.rotor_profile
                    && report.duct_open == part.duct_open
                    && report.metrics.mass_g == metrics.mass_g
                    && report.metrics.thrust_n == metrics.thrust_n
                    && report.metrics.cooling_w == metrics.cooling_w
                    && metrics.ready
            })
        });
        DriveDiagnostics {
            rotor: rotor.map(|item| item.id),
            radiator,
            battery,
            heat_j: self.heat_j,
            heat_limit_j: DRIVE_HEAT_LIMIT_J,
            power_limit_w: DRIVE_POWER_LIMIT_W,
            profiles,
            fault,
            measured,
        }
    }
    pub fn drive_fit(&self, id: Id) -> Result<()> {
        self.get(id).check_drive_fit()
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
            if self.heat_j + m.heat_w - m.cooling_w > DRIVE_HEAT_LIMIT_J {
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
    fn gun(&self, frame: Id) -> Option<&Item> {
        if frame == Suit {
            self.children(Carbine).find(|item| item.plug == "P")
        } else {
            self.children(frame)
                .find(|item| matches!(item.plug, "G" | "P"))
        }
    }

    pub fn weapon_range(&self, actor: Id) -> i64 {
        self.gun(actor).map_or(0, |gun| gun.rating("range_m"))
    }

    pub fn integrity(&self, actor: Id) -> i64 {
        let frame = self.get(actor);
        frame.rating("proof_j") - frame.strain_j
    }

    pub fn disabled(&self, actor: Id) -> bool {
        self.integrity(actor) <= 0
    }

    fn fire(&mut self, actor: Id, target: Option<Id>) -> Result<()> {
        if self.disabled(actor) || target.is_some_and(|target| self.disabled(target)) {
            return Err("Система отключена");
        }
        let gun = self.gun(actor).ok_or("Установите излучатель")?;
        let pulse = gun.rating("pulse_j");
        let cell = self
            .children(actor)
            .find(|item| item.plug == "B")
            .ok_or("Батарея отсутствует")?;
        if cell.passport.stock.energy_j < pulse {
            return Err("Батарея разряжена");
        }
        let cell_id = cell.id;
        self.edit(cell_id).passport.stock.energy_j -= pulse;
        self.dissipated_j += pulse;
        if let Some(target) = target {
            let frame = self.edit(target);
            frame.strain_j = (frame.strain_j + pulse).min(frame.rating("proof_j"));
        }
        Ok(())
    }

    fn run(&mut self, action: Action) -> Result<()> {
        use Action::*;
        if self.flight.is_some() && !matches!(action, Step { .. } | Guide | Dock | Tow) {
            return Err("Сначала завершите стыковку");
        }
        if self.voyage.is_some()
            && !matches!(
                action,
                VoyageEnd { .. } | Fire { .. } | RecoverRotor | RecoverConsciousness { .. }
            )
        {
            return Err("Сначала завершите перелёт");
        }
        match action {
            Fire { actor, target } => self.fire(actor, target)?,
            RecoverRotor => {
                if !self.disabled(Interceptor) || !self.contains(Interceptor, InterceptorRotor) {
                    return Err("Сначала отключите перехватчик");
                }
                let rotor = self.edit(InterceptorRotor);
                rotor.at = Inside(Hull);
                rotor.damaged = true;
            }
            RecoverConsciousness { actor } => {
                if !matches!(actor, Suit | Hull) || !self.disabled(actor) {
                    return Err("Восстановление сейчас недоступно");
                }
                self.edit(actor).strain_j = 0;
                self.body_generation += 1;
            }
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
            Test | StationTest => {
                let required = if matches!(action, StationTest) {
                    Relay
                } else {
                    Yard
                };
                if self.port != required {
                    return Err("Подойдите к стенду нужного порта");
                }
                self.pulse(true)?;
                let rotor = self.children(Drive).next().expect("checked by pulse");
                let (actor, profile, duct_open) = (rotor.id, rotor.rotor_profile, rotor.duct_open);
                if self.tests.len() == 6 {
                    self.tests.remove(0);
                }
                self.tests.push(Report {
                    actor,
                    profile,
                    duct_open,
                    port: self.port,
                    metrics: self.metrics(),
                    heat_j: self.heat_j,
                });
            }
            Service => {
                if self.get(Cell).at != Inside(Hull) {
                    return Err("Установите батарею в корабль");
                }
                let required = 600000 - self.get(Cell).passport.stock.energy_j;
                let suit_required = 14400 - self.get(SuitCell).passport.stock.energy_j;
                if self.supply_j < required + suit_required {
                    return Err("Резерв исчерпан. Начните новую смену");
                }
                self.supply_j -= required + suit_required;
                self.edit(Cell).passport.stock.energy_j += required;
                self.edit(SuitCell).passport.stock.energy_j += suit_required;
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
            TuneRotor { .. } | ToggleDuct => {
                if self.port != Yard || self.items.iter().any(|item| item.at == Hands) {
                    return Err("Освободите руки и подойдите к верстаку Б-12");
                }
                let rotor = self
                    .children(Drive)
                    .next()
                    .filter(|_| self.get(Drive).at == Inside(Hull))
                    .ok_or("Сначала установите ротор в привод")?;
                let id = rotor.id;
                if let TuneRotor { profile } = action {
                    if rotor.rotor_ratings(profile).1 > DRIVE_POWER_LIMIT_W {
                        return Err("Режим превышает предел разъёма R: 25 кВт");
                    }
                    if rotor.rotor_profile == profile {
                        return Err("Этот режим уже выбран");
                    }
                    self.edit(id).rotor_profile = profile;
                } else {
                    self.edit(id).duct_open = !rotor.duct_open;
                }
            }
            RepairRotor { item } => {
                if self.port != Yard
                    || self.items.iter().any(|item| item.at == Hands)
                    || !matches!(item, Salvage | InterceptorRotor)
                    || self.get(item).at != Bench
                    || !self.get(item).damaged
                {
                    return Err("Положите выбранный повреждённый ротор на верстак");
                }
                self.edit(item).damaged = false;
            }
            Repair => {
                let damaged = [Salvage, InterceptorRotor]
                    .into_iter()
                    .find(|&id| self.get(id).at == Bench && self.get(id).damaged);
                if self.port != Yard || damaged.is_none() {
                    return Err("Положите повреждённый ротор на верстак порта");
                }
                self.edit(damaged.expect("checked above")).damaged = false;
            }
        }
        Ok(())
    }
}
