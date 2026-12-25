//! The storey under the deck: cells, boxes and the pallets that roll there.
//!
//! Two lanes run between two rows of boxes. A pallet starts only when its
//! whole way is free and takes all of it, so nothing ever stops for another
//! pallet halfway and no two of them can wait for each other. Pallets stand
//! still only in boxes and in front of a lift, in the north lane; the south
//! lane and every box stay reachable past them.
use super::*;

impl Hangars {
    pub(super) fn at_cell(&self, c: usize) -> [usize; 2] {
        [c % self.plan.grid.cols, c / self.plan.grid.cols]
    }
    fn cell_of(&self, c: [usize; 2]) -> usize {
        c[1] * self.plan.grid.cols + c[0]
    }
    /// The cell where the floor of the lift comes down.
    pub(super) fn lift_cell(&self, g: usize) -> usize {
        self.cell_of([self.plan.gates[g].col, 3])
    }
    /// The cell in front of the lift where the next ship waits.
    pub(super) fn front(&self, g: usize) -> usize {
        self.cell_of([self.plan.gates[g].col, 1])
    }
    fn lane(c: [usize; 2]) -> bool {
        c[1] == 1 || c[1] == 2
    }
    /// A lane of the storey or of the store of ships: a way for any pallet.
    fn is_way(&self, c: usize) -> bool {
        let main = self.main_cells();
        if c < main {
            Self::lane(self.at_cell(c))
        } else {
            c < self.berth(0)
        }
    }
    /// A box of the port: not rock, not a lift, not a lane, not the pilot's
    /// own hangar.
    pub fn is_box(&self, c: usize) -> bool {
        let (at, own) = (self.at_cell(c), &self.plan.private);
        c < self.main_cells()
            && !Self::lane(at)
            && at != own.stand
            && at != own.hall
            && !self.plan.grid.solid.contains(&at)
            && (0..self.gates.len()).all(|g| self.lift_cell(g) != c)
    }
    /// The stand of the pilot's own hangar or a berth of the store.
    pub fn is_own(&self, c: usize) -> bool {
        c == self.stand() || self.is_berth(c).is_some()
    }
    /// The boxes of the port's own ships that nobody has taken.
    pub fn free_boxes(&self) -> Vec<usize> {
        (0..self.cells.len())
            .filter(|c| self.cells[*c].is_none() && self.is_box(*c))
            .collect()
    }
    pub(super) fn nearest_box(&mut self, g: usize) -> Option<usize> {
        let col = self.plan.gates[g].col;
        let free = self.free_boxes();
        let far = |c: &usize| self.at_cell(*c)[0].abs_diff(col);
        let least = free.iter().map(far).min()?;
        // One of the near ones: the storey fills on both sides.
        let near: Vec<usize> = free.into_iter().filter(|c| far(c) <= least + 1).collect();
        let k = self.rng.range_i64(0, near.len() as i64 - 1) as usize;
        Some(near[k])
    }
    /// The number of a box as people say it: Б1…Б14; the pilot's own hangar
    /// and the berths of the store by their names.
    pub fn box_name(&self, c: usize) -> String {
        if c == self.stand() {
            return self.plan.private.name.clone();
        }
        if let Some(k) = self.is_berth(c) {
            return format!("С{}", k + 1);
        }
        let n = (0..c).filter(|k| self.is_box(*k)).count() + 1;
        format!("Б{n}")
    }

    /// The cells beside a cell and the direction of the step (0: along x).
    /// Behind the stand of the own hangar lies the lane of the store.
    fn beside(&self, c: usize) -> Vec<(usize, usize)> {
        let (cols, main) = (self.plan.grid.cols, self.main_cells());
        let (n, door) = (self.berths(), self.door());
        let mut side = Vec::new();
        if c < main {
            let [x, z] = self.at_cell(c);
            if Self::lane([x, z]) {
                if x > 0 {
                    side.push((c - 1, 0));
                }
                if x + 1 < cols {
                    side.push((c + 1, 0));
                }
            }
            if z > 0 {
                side.push((c - cols, 1));
            }
            if c + cols < main {
                side.push((c + cols, 1));
            }
            if c == self.stand() && n > 0 {
                side.push((door, 1));
            }
        } else if c <= door + n {
            if c > door {
                side.push((c - 1, 0));
                side.push((c + n, 1));
            } else {
                side.push((self.stand(), 1));
            }
            if c < door + n {
                side.push((c + 1, 0));
            }
        } else {
            side.push((c - n, 1));
        }
        side
    }

    /// The way from a cell to another over free cells of the lanes: the
    /// shortest, and of those the one with the fewest turns.
    fn way(&self, i: usize, from: usize, to: usize) -> Option<Vec<usize>> {
        let free = |c: usize| self.cells[c].is_none_or(|x| x == i);
        if !free(to) {
            return None;
        }
        // Cost to a cell by the direction of the last step (0: along x).
        let n = self.cells.len();
        let mut best = vec![[i64::MAX; 2]; n];
        let mut back = vec![[(usize::MAX, 0); 2]; n];
        best[from] = [0, 0];
        let mut open: Vec<(i64, usize, usize)> = vec![(0, from, 0), (0, from, 1)];
        while !open.is_empty() {
            let k = (0..open.len()).min_by_key(|k| open[*k])?;
            let (cost, c, d) = open.swap_remove(k);
            if c == to {
                let (mut way, mut at) = (vec![to], (to, d));
                while at.0 != from {
                    at = back[at.0][at.1];
                    way.push(at.0);
                }
                way.reverse();
                return Some(way);
            }
            if cost > best[c][d] {
                continue;
            }
            for (k, e) in self.beside(c) {
                if !free(k) || (k != to && !self.is_way(k)) {
                    continue;
                }
                // The place in front of a lift is left free if it can be.
                let front = (0..self.gates.len()).any(|g| self.front(g) == k);
                let price = 10 + 6 * i64::from(e != d) + 15 * i64::from(front && k != to);
                if cost + price < best[k][e] {
                    best[k][e] = cost + price;
                    back[k][e] = (c, d);
                    open.push((cost + price, k, e));
                }
            }
        }
        None
    }

    /// Start a pallet for a cell, if the whole way there is free now.
    pub(super) fn send(&mut self, i: usize, to: usize) -> bool {
        let Some(from) = self.hulls[i].cell else {
            return false;
        };
        let Some(way) = self.way(i, from, to) else {
            return false;
        };
        for c in &way {
            self.cells[*c] = Some(i);
        }
        let at = |c: usize| self.mid(c);
        // Straight pieces are one leg.
        let mut legs: Vec<[f64; 2]> = Vec::new();
        for (k, c) in way.iter().enumerate() {
            let p = at(*c);
            let turns = k == 0
                || k + 1 == way.len()
                || (at(way[k - 1])[0] == p[0]) != (p[0] == at(way[k + 1])[0]);
            if turns {
                legs.push(p);
            }
        }
        let h = &mut self.hulls[i];
        (h.at, h.run, h.legs, h.cell) = (At::Roll, Drive::put(0.0), legs, Some(to));
        true
    }

    /// Is a person on foot right in front of a rolling pallet, or beside it so
    /// near that it would touch? One that stands on the pallet rides along.
    /// `far` metres of its way ahead count.
    fn in_the_way(&self, p: V3, dir: [f64; 2], far: f64, env: &Env) -> bool {
        let b = self.plan.pallet;
        // A vehicle in the lane, or half on the pallet.
        let car = env.cars.iter().any(|(c, r)| {
            let (x, z) = (
                c[0] - p[0] - dir[0] * far * 0.5,
                c[2] - p[2] - dir[1] * far * 0.5,
            );
            (c[1] - (p[1] - STAND)).abs() < 3.0
                && x.abs() < b.w * 0.5 + r + dir[0].abs() * far * 0.5
                && z.abs() < b.l * 0.5 + r + dir[1].abs() * far * 0.5
        });
        if car {
            return true;
        }
        let Some(e) = env.eyes else {
            return false;
        };
        let up = e[1] - (p[1] - STAND);
        if !(-0.4..3.0).contains(&up) {
            return false;
        }
        let d = [e[0] - p[0], e[2] - p[2]];
        if d[0].abs() < b.w * 0.5 && d[1].abs() < b.l * 0.5 {
            return false;
        }
        // The rectangle of the pallet, a step wider, and what lies ahead.
        let k = far * 0.5;
        let (x, z) = (d[0] - dir[0] * k, d[1] - dir[1] * k);
        x.abs() < b.w * 0.5 + 0.7 + dir[0].abs() * k && z.abs() < b.l * 0.5 + 0.7 + dir[1].abs() * k
    }

    /// Does a person hold the change of pallets below this gate: one of its own
    /// pallets stands, or another one lies across the way of the next?
    pub(super) fn halted(&self, g: usize) -> bool {
        let rolls = || self.hulls.iter().filter(|h| h.at == At::Roll);
        rolls().any(|h| h.halt && (h.gate == g || rolls().all(|h| h.gate != g)))
    }

    pub(super) fn roll_tick(&mut self, i: usize, env: &Env, news: &mut Vec<News>) {
        if self.hulls[i].at != At::Roll {
            return;
        }
        let (a, b) = (self.hulls[i].legs[0], self.hulls[i].legs[1]);
        let l = (b[0] - a[0]).hypot(b[1] - a[1]);
        if self.hulls[i].run.x >= l {
            // At the corner, or there.
            self.hulls[i].legs.remove(0);
            self.hulls[i].run = Drive::put(0.0);
            if self.hulls[i].legs.len() < 2 {
                self.rolled(i, news);
            }
            return;
        }
        let dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        let p = self.flat(i, 1.0).pos;
        let pace = if self.is_deep(i) {
            self.plan.private.vault.roll
        } else {
            self.plan.roll
        };
        let run = self.hulls[i].run;
        let far = (run.v * run.v / (2.0 * pace.a) + 1.5).min(l - run.x);
        let halt = self.in_the_way(self.pose(i, 1.0).pos, dir, far, env);
        // Its cargo door shuts first.
        let halt = halt || i == PLAYER && env.open;
        let go = !halt && !self.shut_ahead(p, dir, far);
        self.hulls[i].run.to(l, pace, go);
        self.hulls[i].halt = halt;
        self.leave_cells(i);
    }

    /// Give back the cells that the pallet has left behind.
    fn leave_cells(&mut self, i: usize) {
        let (p, b) = (self.flat(i, 1.0).pos, self.plan.pallet);
        let to = self.hulls[i].cell;
        // A cell still ahead lies on a leg to come.
        let legs = self.hulls[i].legs.clone();
        for c in 0..self.cells.len() {
            if self.cells[c] != Some(i) || Some(c) == to {
                continue;
            }
            let m = self.mid(c);
            let ahead = legs.windows(2).enumerate().any(|(k, w)| {
                let a = if k == 0 { [p[0], p[2]] } else { w[0] };
                let on =
                    |j: usize| m[j] >= a[j].min(w[1][j]) - 0.01 && m[j] <= a[j].max(w[1][j]) + 0.01;
                on(0) && on(1)
            });
            let off = [(p[0] - m[0]).abs(), (p[2] - m[1]).abs()];
            if !ahead && (off[0] > b.w + 0.6 || off[1] > b.l + 0.6) {
                self.cells[c] = None;
            }
        }
    }

    /// The pallet is where it was sent.
    fn rolled(&mut self, i: usize, news: &mut Vec<News>) {
        let Some(to) = self.hulls[i].cell else {
            return;
        };
        for c in 0..self.cells.len() {
            if self.cells[c] == Some(i) && c != to {
                self.cells[c] = None;
            }
        }
        let g = self.hulls[i].gate;
        if to == self.lift_cell(g) {
            self.cells[to] = None;
            self.hulls[i].at = At::Pallet;
            self.hulls[i].cell = None;
            let gate = &mut self.gates[g];
            (gate.on, gate.next, gate.pallet) = (Some(i), None, true);
            return;
        }
        if to == self.front(g) && self.hulls[i].leaving {
            self.hulls[i].at = At::Wait;
            return;
        }
        self.hulls[i].at = At::Box;
        self.hulls[i].until = NEVER;
        if self.is_berth(to).is_some() {
            self.hulls[i].at = At::Stow;
            let (name, berth) = (self.hulls[i].name.clone(), self.box_name(to));
            news.push(News::Fact(
                "own_stowed",
                json!({"ship": name, "berth": berth}),
            ));
            if i == PLAYER {
                news.push(News::Say(
                    format!("«{name}» в хранилище"),
                    format!("место {berth} · подать обратно: терминал кораблей"),
                    "ok",
                ));
            }
        } else if i == PLAYER {
            let name = self.box_name(to);
            news.push(News::Say(
                format!("«{}» в личном ангаре", self.hulls[i].name),
                "наверх: T в кабине или терминал кораблей".into(),
                "ok",
            ));
            news.push(News::Fact("port_player", json!({"box": name, "at": "box"})));
        } else if self.hulls[i].boat.is_none() {
            let stay = self.plan.stay;
            self.hulls[i].until = self.tick + self.rng.range_i64(stay[0], stay[1]) * HZ;
        }
    }
}
