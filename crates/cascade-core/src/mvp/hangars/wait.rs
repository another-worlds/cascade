//! How long the pilot's ship needs to a gate and up (ADR 0099): the stages of a
//! gate walked ahead in time, with the ship that is already in front of it, the
//! one that comes in, and the way of the pilot's own pallet. The port chooses
//! the gate by the same number that the terminal shows.
use super::*;

/// Seconds of one straight piece from standstill to standstill.
pub(super) fn leg(l: f64, p: plan::Pace) -> f64 {
    if l < p.v * p.v / p.a {
        2.0 * (l.max(0.0) / p.a).sqrt()
    } else {
        l / p.v + p.v / p.a
    }
}

/// The same for the rest of a piece at the speed of now.
pub(super) fn rest(l: f64, v: f64, p: plan::Pace) -> f64 {
    if l > 0.0 && v > 0.0 {
        l / p.v + p.v / p.a * 0.5
    } else {
        leg(l, p)
    }
}

impl Hangars {
    /// Seconds that a rolling pallet still needs to where it was sent.
    fn rolls(&self, i: usize) -> f64 {
        let (h, pace) = (&self.hulls[i], self.plan.roll);
        if h.at != At::Roll {
            return 0.0;
        }
        (h.legs.windows(2).enumerate())
            .map(|(k, w)| {
                let l = (w[1][0] - w[0][0]).hypot(w[1][1] - w[0][1]);
                match k {
                    0 if h.run.v > 0.0 => (l - h.run.x) / pace.v + pace.v / pace.a * 0.5,
                    0 => leg(l - h.run.x, pace),
                    _ => leg(l, pace),
                }
            })
            .sum()
    }

    /// Seconds of the pilot's pallet to the place in front of a lift: what is
    /// left of its way if it rolls there, else the whole way from the stand.
    fn to_front(&self, g: usize) -> f64 {
        let (me, pace) = (&self.hulls[PLAYER], self.plan.roll);
        if self.call && me.leaving && me.gate == g {
            return self.rolls(PLAYER);
        }
        let (a, b) = (self.mid(self.stand()), self.mid(self.front(g)));
        leg((a[1] - b[1]).abs(), pace) + leg((a[0] - b[0]).abs(), pace)
    }

    /// Seconds until the pilot's ship would stand on top of this gate, if it
    /// is called in `call` seconds and may leave its stand in `after`.
    pub(super) fn up_in(&self, g: usize, call: f64, after: f64) -> f64 {
        let (gate, me) = (&self.gates[g], &self.hulls[PLAYER]);
        let takes = |s: Stage| self.takes(s.id());
        let left = |s: Stage| (takes(s) - self.lasts(g) as f64).max(0.0);
        if self.call && me.at == At::Pallet && me.gate == g && me.leaving {
            return match gate.stage {
                Stage::Swap => takes(Stage::Up),
                Stage::Up => left(Stage::Up),
                _ => 0.0,
            };
        }
        // The one that goes first: when it is in front, or on the floor below.
        let first = gate.next.filter(|i| *i != PLAYER);
        let ahead = first.map_or(0.0, |i| self.rolls(i));
        let boards = |i: usize| {
            self.hulls[i].at == At::Roll && self.hulls[i].cell == Some(self.lift_cell(g))
        };
        let mut other = first.is_some();
        let mut coming = (gate.coming.filter(|i| *i != PLAYER)).map(|i| self.eta(i));
        let mut leaves = gate.on.is_some_and(|i| self.hulls[i].leaving);
        // A ship has come down on the pallet: it rolls off first.
        let mut loaded = gate.off.is_some() || gate.on.is_some_and(|i| !self.hulls[i].leaving);
        // How long the one that leaves is over the deck: its own line says it.
        let away = first.or(gate.on).or(gate.gone).filter(|i| *i != PLAYER);
        let away = away.map_or(takes(Stage::Launch), |i| {
            let line = &self.lines[usize::from(self.hulls[i].steep) + 2][g];
            line.left(0.0) - line.left(self.plan.clear_m)
        });
        let roll = self.to_front(g);
        let (a, b) = (self.mid(self.front(g)), self.mid(self.lift_cell(g)));
        let on = leg((a[0] - b[0]).hypot(a[1] - b[1]), self.plan.roll);
        // Back to the lane, then aside by its own width.
        let (c, pace) = (self.lift_cell(g), self.plan.roll);
        let lane = self.mid(c - self.plan.grid.cols);
        let off = leg((lane[1] - self.mid(c)[1]).abs(), pace)
            + (self.plan.pallet.w + 0.6) / pace.v
            + pace.v / pace.a * 0.5;
        // From the floor below until the next pallet stands on it.
        let change = |t: f64, front: f64, loaded: bool| {
            if loaded {
                (t + off).max(front) + on
            } else {
                t.max(front) + self.plan.times.store as f64 + on
            }
        };
        // The moment when the pallet is in front of the lift.
        let mut front = if other { f64::INFINITY } else { after + roll };
        let mut stage = gate.stage;
        let mut t = match stage {
            Stage::Top | Stage::Keep => 0.0,
            Stage::Land => match gate.lap {
                Some(from) => (takes(stage) - (self.tick - from) as f64 * H).max(0.0),
                None => coming.unwrap_or(0.0) + takes(stage),
            },
            // Its end is counted from the pallets themselves.
            Stage::Swap => -(self.lasts(g) as f64).min(off),
            Stage::Launch => (away - self.lasts(g) as f64).max(0.0),
            s => left(s),
        };
        if stage == Stage::Land {
            (stage, coming, loaded) = (Stage::Clamp, None, true);
            t += takes(Stage::Clamp);
        }
        // `t` is the end of `stage`. Three rounds of a gate are more than it needs.
        for _ in 0..24 {
            stage = match stage {
                Stage::Top => {
                    // The floor goes down for a called ship at once.
                    let below = t.max(if other { ahead } else { call });
                    match coming {
                        // It is near: it lands first (`gate_top`).
                        Some(eta) if eta - below <= self.turnaround() => {
                            t = t.max(eta) + takes(Stage::Land) + takes(Stage::Clamp);
                            (coming, leaves, loaded) = (None, false, true);
                            Stage::Clamp
                        }
                        _ => {
                            t = below + takes(Stage::Down);
                            Stage::Down
                        }
                    }
                }
                Stage::Clamp | Stage::Keep => {
                    t += takes(Stage::Down);
                    Stage::Down
                }
                Stage::Down | Stage::Swap if other => {
                    t = if stage == Stage::Swap && first.is_some_and(boards) {
                        ahead
                    } else {
                        change(t, ahead, loaded)
                    };
                    (other, leaves, loaded) = (false, true, false);
                    front = t.max(after) + roll;
                    Stage::Swap
                }
                Stage::Swap if leaves => {
                    t += takes(Stage::Up);
                    Stage::Up
                }
                // The floor stays below for a ship that is on its way to it.
                Stage::Down | Stage::Swap => {
                    return change(t, front, loaded) + takes(Stage::Up);
                }
                Stage::Up if leaves => {
                    t += away;
                    Stage::Launch
                }
                Stage::Launch => {
                    t += takes(Stage::Clear);
                    leaves = false;
                    Stage::Clear
                }
                Stage::Up | Stage::Clear | Stage::Land => Stage::Top,
            };
        }
        t
    }

    /// The gate where the pilot's ship is on top soonest, and when. `after`:
    /// seconds until it stands in the room, if it does not yet.
    pub(super) fn soonest(&self, after: f64) -> (usize, f64) {
        let me = &self.hulls[PLAYER];
        if self.call && me.leaving && matches!(me.at, At::Roll | At::Wait | At::Pallet) {
            return (me.gate, self.up_in(me.gate, 0.0, after));
        }
        // The room takes the ship up to the storey first.
        let call = after;
        let after = if me.at == At::Box && after == 0.0 {
            self.room_up_s()
        } else {
            after + self.room_trip_s()
        };
        // A full magazine under a gate takes no pallet from below.
        let full =
            |g: &usize| self.gates[*g].next.is_none() && self.gates[*g].store >= self.plan.magazine;
        let all = (0..self.gates.len()).all(|g| full(&g));
        (0..self.gates.len())
            .filter(|g| all || !full(g))
            .map(|g| (g, self.up_in(g, call, after)))
            .min_by(|a, b| a.1.total_cmp(&b.1))
            .unwrap_or((0, 0.0))
    }

    /// Is the called ship on its way to this gate? Then its floor waits below.
    pub(super) fn awaits(&self, g: usize) -> bool {
        self.call
            && (self.gates[g].next == Some(PLAYER)
                || self.gates[g].next.is_none()
                    && self.hulls[PLAYER].at == At::Box
                    && self.soonest(0.0).0 == g)
    }

    /// Does the pilot's ship wait for this gate, or for any? Then no more ships
    /// are let in before it.
    pub(super) fn pilot_first(&self, g: usize) -> bool {
        self.gates[g].next == Some(PLAYER) || self.call && self.hulls[PLAYER].at == At::Box
    }
}
