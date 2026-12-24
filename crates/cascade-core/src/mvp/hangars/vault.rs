//! The pilot's own hangar and the store of ships behind it (ADR 0099).
//!
//! Two boxes of the storey are one room of the pilot. Both gates of the port
//! lead to its one stand; a gate at the back opens to a store with a lane and
//! a row of berths. The ship terminal gives an [`Order`], and this machine
//! drives it to its end over the same pallets, cells and rolls as the port's
//! own ships: nothing appears and nothing jumps.
//!
//! - The world has one ship that lives (hull [`PLAYER`]); the others are hulls
//!   that stand. When another one is wanted, the two change places in the list
//!   ([`Hangars::exchange`]) while both stand still or roll in the store, and
//!   the world changes their insides (`own.rs`).
//! - Nobody rides into the store: a person in the ship, on its pallet, in the
//!   doorway or in the store stops the order, and the terminal says so.
//!
//! Decided by the agent, Лёша не смотрел: one stand, five berths, the speeds.
use super::*;

/// What the pilot wants of a ship.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Goal {
    /// On the stand of the own hangar.
    Stand,
    /// On the deck, in А1 or А2.
    Top,
    /// In the store.
    Store,
}

impl Goal {
    pub fn parse(s: &str) -> Option<Goal> {
        Some(match s {
            "stand" => Goal::Stand,
            "top" => Goal::Top,
            "store" => Goal::Store,
            _ => return None,
        })
    }
}

/// An order of the ship terminal.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Order {
    /// The number of the ship among the pilot's own.
    pub ship: usize,
    pub goal: Goal,
    pub since: i64,
}

/// The pilot's ships and the gates of the own hangar.
#[derive(Clone, Debug, Default)]
pub struct Vault {
    /// The hull of each own ship; the one that lives is hull [`PLAYER`].
    pub own: Vec<usize>,
    pub active: usize,
    pub order: Option<Order>,
    /// The gate to the lanes and the gate to the store: 0 shut, 1 open.
    pub front: Drive,
    pub back: Drive,
    /// What holds the order now.
    pub why: Option<&'static str>,
}

/// How far a pallet has to be from the line of a gate to be out of it.
const CLEAR: f64 = 1.0;

impl Hangars {
    // ----- cells -----

    /// The cells of the storey come first, then the lane of the store, then
    /// its berths.
    pub(super) fn main_cells(&self) -> usize {
        self.plan.grid.cols * self.plan.grid.rows.len()
    }
    pub(super) fn all_cells(plan: &Plan) -> usize {
        plan.grid.cols * plan.grid.rows.len() + 2 * plan.private.vault.cols
    }
    /// The place for a ship in the pilot's own hangar.
    pub fn stand(&self) -> usize {
        let c = self.plan.private.stand;
        c[1] * self.plan.grid.cols + c[0]
    }
    pub fn berth(&self, k: usize) -> usize {
        self.main_cells() + self.plan.private.vault.cols + k
    }
    /// The number of a berth, or none.
    pub fn is_berth(&self, c: usize) -> Option<usize> {
        c.checked_sub(self.main_cells() + self.plan.private.vault.cols)
    }
    /// The middle of a cell, place-local x and z.
    pub(super) fn mid(&self, c: usize) -> [f64; 2] {
        let main = self.main_cells();
        if c < main {
            return self.plan.cell(self.at_cell(c));
        }
        let v = &self.plan.private.vault;
        let k = (c - main) % v.cols;
        let x = self.mid(self.stand())[0] + (k as f64 - v.door as f64) * v.pitch;
        [x, if c < main + v.cols { v.lane } else { v.row }]
    }
    /// The free berth that is nearest to the gate.
    fn free_berth(&self) -> Option<usize> {
        let v = &self.plan.private.vault;
        (0..v.cols)
            .filter(|k| self.cells[self.berth(*k)].is_none())
            .min_by_key(|k| (k.abs_diff(v.door), *k))
            .map(|k| self.berth(k))
    }

    // ----- the start -----

    /// The pilot's other ships stand in the store when a world begins, each on
    /// a pallet of its own. The far berths first: the near one is for the ship
    /// that comes home.
    pub(super) fn moor(&mut self) {
        let own = self.plan.private.own.clone();
        let half = self.hulls[PLAYER].half;
        self.vault.own = vec![PLAYER];
        for (k, o) in own.iter().enumerate() {
            if k == 0 {
                self.hulls[PLAYER].name = o.name.clone();
                continue;
            }
            let berth = self.berth((self.plan.private.vault.door + 1 + k) % self.berths());
            self.cells[berth] = Some(self.hulls.len());
            self.vault.own.push(self.hulls.len());
            self.hulls.push(Hull {
                name: o.name.clone(),
                kind: "own".into(),
                half,
                until: NEVER,
                at: At::Stow,
                cell: Some(berth),
                ..Hull::default()
            });
        }
    }
    /// The debugger's word: the ship that lives is on the stand, on a pallet
    /// of the fuller magazine; another own ship there goes to a free berth.
    pub(super) fn placed_home(&mut self) {
        self.placed(None);
        let stand = self.stand();
        if let (Some(j), Some(b)) = (self.cells[stand], self.free_berth()) {
            for c in &mut self.cells {
                *c = c.filter(|i| *i != j);
            }
            self.cells[b] = Some(j);
            let h = &mut self.hulls[j];
            (h.at, h.cell, h.legs, h.yaw) = (At::Stow, Some(b), Vec::new(), 0.0);
        }
        if let Some(g) = (0..self.gates.len()).max_by_key(|g| self.gates[*g].store) {
            self.gates[g].store -= 1;
        }
        self.cells[stand] = Some(PLAYER);
        let h = &mut self.hulls[PLAYER];
        (h.at, h.cell, h.legs) = (At::Box, Some(stand), Vec::new());
        (h.yaw, h.off, h.until) = (0.0, [0.0; 3], NEVER);
    }

    pub fn berths(&self) -> usize {
        self.plan.private.vault.cols.max(1)
    }

    /// Another ship of the pilot is the one that lives now: the two hulls
    /// change places in the list, and everything that names them follows.
    pub(super) fn exchange(&mut self, k: usize) {
        let (a, j) = (self.vault.active, self.vault.own[k]);
        if a == k {
            return;
        }
        self.hulls.swap(PLAYER, j);
        self.hulls[PLAYER].kind = "player".into();
        self.hulls[j].kind = "own".into();
        for c in &mut self.cells {
            *c = match *c {
                Some(PLAYER) => Some(j),
                Some(i) if i == j => Some(PLAYER),
                x => x,
            };
        }
        // What a gate had to do with the ship that is put away is over.
        self.ask = None;
        for g in &mut self.gates {
            for x in [&mut g.coming, &mut g.gone, &mut g.off] {
                *x = x.filter(|i| *i != PLAYER);
            }
        }
        (self.vault.own[a], self.vault.own[k]) = (j, PLAYER);
        self.vault.active = k;
    }

    // ----- the gates of the own hangar -----

    /// Does a pallet at `p` with these legs still ahead stand in, or go
    /// through, the gate at the line `z`?
    fn through(&self, i: usize, z: f64) -> bool {
        let (h, p) = (&self.hulls[i], self.pose(i, 1.0).pos);
        let x = self.mid(self.stand())[0];
        let own = |q: f64| (q - x).abs() < 1.0;
        if own(p[0]) && (p[2] - z).abs() < self.plan.pallet.l * 0.5 + CLEAR {
            return true;
        }
        h.at == At::Roll
            && h.legs.windows(2).enumerate().any(|(k, w)| {
                let a = if k == 0 { [p[0], p[2]] } else { w[0] };
                own(a[0]) && own(w[1][0]) && (a[1] - z) * (w[1][1] - z) < 0.0
            })
    }

    /// Is a gate that is not open yet on the next metres of a pallet?
    pub(super) fn shut_ahead(&self, p: V3, dir: [f64; 2], far: f64) -> bool {
        let x = self.mid(self.stand())[0];
        if dir[1] == 0.0 || (p[0] - x).abs() > 1.0 {
            return false;
        }
        let edge = p[2] + dir[1] * self.plan.pallet.l * 0.5;
        let at = &self.plan.private;
        [(at.front, self.vault.front.x), (at.back, self.vault.back.x)]
            .iter()
            .any(|(z, open)| {
                let to = (z - edge) * dir[1];
                *open < 1.0 && to > -0.5 && to < far + 1.0
            })
    }

    /// A person in the store of ships, or in the doorway to it.
    fn in_vault(&self, env: &Env) -> bool {
        let v = &self.plan.private.vault;
        env.eyes.is_some_and(|e| {
            (self.plan.floor..v.ceiling).contains(&e[1])
                && (v.x[0]..v.x[1]).contains(&e[0])
                && e[2] > v.z[0]
                && e[2] < self.plan.private.back + 0.4
        })
    }

    /// A person where a gate comes down.
    fn under_gate(&self, z: f64, env: &Env) -> bool {
        let x = self.mid(self.stand())[0];
        env.eyes.is_some_and(|e| {
            (self.plan.floor..self.plan.top + 4.0).contains(&e[1])
                && (e[0] - x).abs() < self.plan.private.gate.w * 0.5 + 0.4
                && (e[2] - z).abs() < 1.3
        })
    }

    /// One tick of the two gates. `front` and `back`: somebody needs them.
    fn gates_tick(&mut self, front: bool, back: bool, env: &Env) {
        let at = &self.plan.private;
        let pace = plan::Pace {
            v: 1.0 / at.gate.s.max(0.5),
            a: 1.0,
        };
        let (zf, zb) = (at.front, at.back);
        let own = || self.vault.own.iter().copied();
        let below = |i: &usize| matches!(self.hulls[*i].at, At::Roll | At::Box | At::Stow);
        let need = |z: f64| own().filter(below).any(|i| self.through(i, z));
        let front = front || need(zf) || (self.vault.front.x > 0.0 && self.under_gate(zf, env));
        let back = back
            || need(zb)
            || (self.vault.back.x > 0.0 && (self.under_gate(zb, env) || self.in_vault(env)));
        self.vault.front.to(f64::from(u8::from(front)), pace, true);
        self.vault.back.to(f64::from(u8::from(back)), pace, true);
    }

    // ----- the orders -----

    /// Why the ship on the stand cannot go into the store now.
    fn kept(&self, env: &Env) -> Option<&'static str> {
        let (p, b) = (self.pose(PLAYER, 1.0).pos, self.plan.pallet);
        let on = env.eyes.is_some_and(|e| {
            e[1] < self.plan.top + 8.0
                && (e[0] - p[0]).abs() < b.w * 0.5 + 0.3
                && (e[2] - p[2]).abs() < b.l * 0.5 + 0.3
        });
        if env.aboard {
            Some("в судне человек: выйдите из него")
        } else if self.in_vault(env) {
            Some("человек в хранилище: выйдите из него")
        } else if on {
            Some("человек на паллете: сойдите с неё")
        } else {
            None
        }
    }

    /// One tick of the own hangar: the order and its two gates.
    pub(super) fn vault_tick(&mut self, env: &Env, news: &mut Vec<News>) {
        if self.vault.own.is_empty() {
            return;
        }
        self.vault.why = None;
        let back = self.order_tick(env, news);
        let front = self.call && self.hulls[PLAYER].at == At::Box;
        self.gates_tick(front, back, env);
    }

    /// The order's next step. True: the gate to the store has to be open.
    fn order_tick(&mut self, env: &Env, news: &mut Vec<News>) -> bool {
        let Some(o) = self.vault.order else {
            return false;
        };
        let (at, lives) = (self.hulls[PLAYER].at, o.ship == self.vault.active);
        let open = self.vault.back.x == 1.0;
        let rolls = (self.vault.own.iter()).any(|i| self.hulls[*i].at == At::Roll);
        if rolls && self.halted_own() {
            self.vault.why = Some("человек на пути паллеты");
        }
        // The ship that lives goes into the store.
        if o.goal == Goal::Store || !lives {
            match at {
                At::Box => {
                    self.vault.why = self.kept(env);
                    if self.vault.why.is_some() {
                        return false;
                    }
                    if open && let Some(to) = self.free_berth() {
                        self.send(PLAYER, to);
                    }
                    return true;
                }
                At::Pallet if self.gates[self.hulls[PLAYER].gate].stage == Stage::Keep => {
                    self.down = true;
                    return false;
                }
                At::Stow if o.goal == Goal::Store => {
                    self.vault.order = None;
                    return false;
                }
                // On its last metres in the store the next one may start, when
                // its way is free; before that the order waits.
                At::Roll
                    if o.goal == Goal::Store
                        || !self.hulls[PLAYER]
                            .cell
                            .is_some_and(|c| self.is_berth(c).is_some()) =>
                {
                    return false;
                }
                At::Away if o.goal == Goal::Store || !env.landed || env.aboard => {
                    self.drop_order(news);
                    return false;
                }
                At::Stow | At::Roll | At::Away => {}
                _ => return false,
            }
            let j = self.vault.own[o.ship];
            if self.hulls[j].at != At::Stow {
                self.drop_order(news);
                return false;
            }
            if self.in_vault(env) {
                self.vault.why = Some("человек в хранилище: выйдите из него");
                return true;
            }
            if open && self.send(j, self.stand()) {
                let from = self.vault.active;
                self.exchange(o.ship);
                let own = &self.plan.private.own;
                let data = json!({"from": own[from].name, "to": own[o.ship].name});
                news.push(News::Fact("own_ship", data));
                news.push(News::Swap(from, o.ship));
            }
            return true;
        }
        match at {
            At::Stow => {
                if self.in_vault(env) {
                    self.vault.why = Some("человек в хранилище: выйдите из него");
                } else if open {
                    self.send(PLAYER, self.stand());
                }
                true
            }
            At::Box if o.goal == Goal::Top => {
                self.call = true;
                false
            }
            At::Box => {
                self.vault.order = None;
                false
            }
            At::Pallet if self.gates[self.hulls[PLAYER].gate].stage == Stage::Keep => {
                if o.goal == Goal::Top {
                    self.vault.order = None;
                } else {
                    self.down = true;
                }
                false
            }
            At::Away => {
                self.drop_order(news);
                false
            }
            _ => false,
        }
    }

    fn drop_order(&mut self, news: &mut Vec<News>) {
        self.vault.order = None;
        news.push(News::Say(
            "Заказ на терминале снят".into(),
            "судно ушло из ангара".into(),
            "warn",
        ));
    }

    /// One of the pilot's pallets stands for a person in its way.
    fn halted_own(&self) -> bool {
        let halt = |i: &usize| self.hulls[*i].at == At::Roll && self.hulls[*i].halt;
        self.vault.own.iter().any(halt)
    }

    // ----- times -----

    /// Seconds of a pallet between the stand and a berth, with its gate.
    fn roll_s(&self, berth: usize) -> f64 {
        let (v, s, b) = (
            &self.plan.private.vault,
            self.mid(self.stand()),
            self.mid(berth),
        );
        let leg = |l: f64| {
            if l > 0.0 {
                l / v.roll.v + v.roll.v / v.roll.a
            } else {
                0.0
            }
        };
        let side = (s[0] - b[0]).abs();
        if side < 0.1 {
            return leg((s[1] - b[1]).abs());
        }
        leg((s[1] - v.lane).abs()) + leg(side) + leg((v.lane - b[1]).abs())
    }

    /// Seconds until an order would be done: an estimate for the terminal.
    pub fn order_s(&self, ship: usize, goal: Goal) -> f64 {
        let me = &self.hulls[PLAYER];
        let gate = self.plan.private.gate.s;
        let near = self.free_berth().unwrap_or(self.berth(0));
        let lives = ship == self.vault.active;
        let to_stand = match me.at {
            At::Pallet => {
                let g = me.gate;
                let on = match self.gates[g].stage {
                    Stage::Clamp | Stage::Keep | Stage::Down => self.takes("down"),
                    _ => 0.0,
                };
                on + self.takes("swap") + 25.0
            }
            At::Roll | At::Wait => 15.0,
            _ => 0.0,
        };
        let mut s = 0.0;
        if goal == Goal::Store || !lives {
            s += match me.at {
                At::Away | At::Stow => 0.0,
                At::Roll if me.cell.is_some_and(|c| self.is_berth(c).is_some()) => 6.0,
                _ => to_stand + gate + self.roll_s(near),
            };
            if goal == Goal::Store {
                return s;
            }
        }
        let from = self.hulls[self.vault.own[ship]].cell;
        if let Some(b) = from.filter(|c| self.is_berth(*c).is_some()) {
            s += self.roll_s(b) + if s > 0.0 { 0.0 } else { gate };
        } else if lives {
            s += to_stand;
        }
        if goal == Goal::Top {
            s = self.soonest(if self.call { 0.0 } else { s + gate }).1;
        }
        s
    }
}
