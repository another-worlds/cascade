//! The landing help: the ship brings itself down on a pad. The pilot's hands
//! are first: any touch of the controls takes the ship back at once.
//!
//! - `autoland {on}` asks for it. With the dispatcher's permission the way is
//!   the berth's corridor, gate by gate; at any other pad it is over the pad
//!   and down, and under a roof in from the open side, nose first. A berth
//!   with a dispatcher refuses without the permission.
//! - It flies through the same thrusters, limits and landing mode as the
//!   pilot (the gear must be out), so it can do nothing that he could not.
//!
//! Decided by the agent as Star Citizen does it, Лёша не смотрел: the numbers.
use super::World;
use super::atc::Phase;
use super::economy::Res;
use super::flight::{GEAR_Y, HULL_HALF, Input, Mode, RATE_PITCH_YAW, RATE_ROLL};
use super::math::{V3, add, dot, len, mad, norm, scale, sub};
use super::places::{Pad, Place};
use serde::Serialize;
use serde_json::{Value, json};

/// How near a pad must be, metres.
pub const REACH: f64 = 1_500.0;
/// Speed along the corridor and over the deck, m/s.
pub const V_CORRIDOR: f64 = 70.0;
pub const V_OVER: f64 = 18.0;
/// Height over the pad where the ship stops before it goes down.
pub const HOVER: f64 = 12.0;
/// The way in under a roof starts at most this far out, metres; the ship
/// passes over the roofs with this much room.
pub const GATE: f64 = 45.0;
pub const OVER_ROOFS: f64 = 10.0;
/// A help that comes no nearer for so long gives the ship back, seconds.
const STUCK_S: f64 = 8.0;
/// A touch of the controls: more than this gives the ship back.
pub const TOUCH: f64 = 0.15;
pub const TOUCH_ROT: f64 = 0.35;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Assist {
    pub place: String,
    pub pad: String,
    pub name: String,
    /// corridor, over, in, down.
    pub phase: &'static str,
    pub since: f64,
    /// How it comes to this pad.
    #[serde(skip)]
    way: Way,
    /// When and how near it was last nearer than before.
    #[serde(skip)]
    best: (f64, f64),
}

/// The way down to a pad: the height at which the ship comes over it, and
/// under a roof the open side with the free metres there, and the top of what
/// stands round it.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Way {
    hover: f64,
    open: Option<(V3, f64)>,
    top: f64,
}

/// Look at what stands over a pad and round it.
fn way_to(p: &Place, pad: &Pad) -> Way {
    let c = pad.center;
    let (half, long, high) = (HULL_HALF[0], HULL_HALF[2], HULL_HALF[1] - GEAR_Y);
    let boxes: Vec<(V3, V3)> = (p.solids.iter())
        .map(|s| {
            (
                std::array::from_fn(|i| s.min[i].min(s.max[i])),
                std::array::from_fn(|i| s.min[i].max(s.max[i])),
            )
        })
        .collect();
    let mut way = Way {
        hover: HOVER,
        open: None,
        top: c[1],
    };
    let mut roof = f64::INFINITY;
    for (lo, hi) in &boxes {
        let off = |i: usize| (lo[i] - c[i]).max(c[i] - hi[i]).max(0.0);
        if off(0) < 60.0 && off(2) < 60.0 && lo[1] < c[1] + 60.0 {
            way.top = way.top.max(hi[1]);
        }
        if off(0) < half && off(2) < long && lo[1] > c[1] + 3.0 {
            roof = roof.min(lo[1] - c[1]);
        }
    }
    if roof > HOVER + high + 2.0 {
        return way;
    }
    way.hover = ((roof - high) * 0.5).clamp(0.6, HOVER);
    let y = [c[1] + way.hover + 0.2, c[1] + way.hover + high + 0.2];
    let free = |i: usize, sign: f64| {
        let k = 2 - i;
        let mut m = GATE + 20.0;
        for (lo, hi) in &boxes {
            let across = lo[k] < c[k] + half + 0.5 && hi[k] > c[k] - half - 0.5;
            if !across || lo[1] > y[1] || hi[1] < y[0] {
                continue;
            }
            let near = if sign > 0.0 {
                lo[i] - c[i]
            } else {
                c[i] - hi[i]
            };
            if near > -half {
                m = m.min(near.max(0.0) - long);
            }
        }
        m
    };
    let sides = [(2, 1.0), (2, -1.0), (0, 1.0), (0, -1.0)];
    way.open = sides
        .into_iter()
        .map(|(i, sign)| {
            let mut d = [0.0; 3];
            d[i] = sign;
            (d, free(i, sign).min(GATE))
        })
        .fold(None, |b: Option<(V3, f64)>, x| {
            if b.is_none_or(|b| x.1 > b.1 + 1.0) {
                Some(x)
            } else {
                b
            }
        })
        .filter(|x| x.1 > long);
    way
}

/// A velocity toward `to` (metres away) that stops there.
fn toward(d: V3, vmax: f64, brake: f64) -> V3 {
    let l = len(d);
    if l < 1e-6 {
        return [0.0; 3];
    }
    let v = vmax.min((2.0 * brake * l).sqrt()).min(0.9 * l);
    scale(d, v / l)
}

impl World {
    /// `autoland {on}`: the landing help on or off.
    pub(crate) fn a_autoland(&mut self, a: &Value) -> Res<Value> {
        if a["on"].as_bool() == Some(false) || self.assist.is_some() {
            self.assist_off("снята");
            return Ok(json!({"on": false}));
        }
        if self.ship.mode != Mode::Flight {
            return Err("помощь посадки: только в полёте".into());
        }
        if !self.ship.power_on || !self.systems.awake(self.t) {
            return Err("питание выключено".into());
        }
        // The dispatcher's berth first, then the nearest pad.
        let held = matches!(
            self.atc.phase,
            Phase::Cleared | Phase::Corridor | Phase::Warned
        );
        let berth = self
            .atc
            .berths
            .first()
            .filter(|_| held)
            .map(|b| (b.place.clone(), b.pad.clone()));
        let found = berth.or_else(|| {
            let mut best: Option<(f64, String, String)> = None;
            for (id, p) in &self.places.list {
                let l = p.frame.to_local(self.ship.pos);
                for pad in &p.pads {
                    let d = len(sub(l, pad.center));
                    if d < REACH && best.as_ref().is_none_or(|b| d < b.0) {
                        best = Some((d, id.clone(), pad.id.clone()));
                    }
                }
            }
            best.map(|b| (b.1, b.2))
        });
        let (place, pad) = found.ok_or("рядом нет площадки")?;
        if !held
            && self
                .atc
                .berths
                .iter()
                .any(|b| b.place == place && b.pad == pad)
        {
            return Err("нет разрешения диспетчера: T — запрос".into());
        }
        let Some((name, way)) = self.places.get(&place).and_then(|p| {
            let q = p.pads.iter().find(|q| q.id == pad)?;
            Some((q.name.clone(), way_to(p, q)))
        }) else {
            return Err("рядом нет площадки".into());
        };
        self.assist = Some(Assist {
            place: place.clone(),
            pad: pad.clone(),
            name: name.clone(),
            phase: "over",
            since: self.t,
            way,
            best: (self.t, f64::INFINITY),
        });
        self.fact("autoland", json!({"place": place, "pad": pad, "on": true}));
        Ok(json!({"on": true, "place": place, "pad": pad, "name": name}))
    }

    pub(crate) fn assist_off(&mut self, why: &str) {
        if let Some(a) = self.assist.take() {
            self.fact(
                "autoland",
                json!({"place": a.place, "pad": a.pad, "on": false, "why": why}),
            );
        }
    }

    /// The input of this substep: the pilot's, or the help's while it flies.
    pub(crate) fn assisted(&mut self, input: &Input) -> Input {
        let Some(help) = self.assist.clone() else {
            return *input;
        };
        let touched = input.thrust.iter().any(|t| t.abs() > TOUCH)
            || input.rot.iter().any(|r| r.abs() > TOUCH_ROT)
            || input.brake;
        if touched {
            self.assist_off("пилот взял управление");
            return *input;
        }
        if self.ship.mode == Mode::Landed {
            self.assist_off("посадка завершена");
            return *input;
        }
        if self.ship.mode != Mode::Flight {
            self.assist_off("режим полёта сменился");
            return *input;
        }
        let Some((frame, pad)) = self.places.get(&help.place).and_then(|p| {
            let pad = p.pads.iter().find(|q| q.id == help.pad)?;
            Some((p.frame.clone(), pad.clone()))
        }) else {
            self.assist = None;
            return *input;
        };
        let berth = self
            .atc
            .berths
            .iter()
            .find(|b| b.place == help.place && b.pad == help.pad)
            .cloned();
        // The permission is gone: the help will not break the rule for him.
        if berth.is_some() && matches!(self.atc.phase, Phase::Withdrawn | Phase::Free) {
            self.assist_off("разрешение отозвано");
            return *input;
        }
        let l = frame.to_local(self.ship.pos);
        let v = frame.dir_to_local(self.ship.vel);
        let way = help.way;
        let over = add(pad.center, [0.0, way.hover - GEAR_Y, 0.0]);
        let flat = (l[0] - pad.center[0]).hypot(l[2] - pad.center[2]);
        // No nearer for a while: something is in the way that it cannot pass.
        let left = len(sub(over, l));
        let mut best = help.best;
        if left < best.1 - 1.0 || help.phase == "down" {
            best = (self.t, left);
        } else if self.t - best.0 > STUCK_S + 0.2 * best.1.min(400.0) {
            self.assist_off("путь к площадке закрыт — ведите сами");
            return *input;
        }
        let spot = berth.as_ref().map(|b| b.spot(l));
        // Nose along the corridor at a berth; elsewhere the heading stays.
        let up = frame.y;
        let ahead = if berth.is_some() {
            scale(frame.z, -1.0)
        } else if let Some((side, _)) = way.open {
            frame.dir_to_system(scale(side, -1.0))
        } else {
            let f = self.ship.forward();
            norm(sub(f, scale(up, dot(f, up))))
        };
        let mut phase = help.phase;
        let want = match (&berth, spot) {
            (Some(b), Some(s)) if s.s > 4.0 => {
                phase = "corridor";
                let end = b.length();
                if s.beyond {
                    // To the entrance, its axis first.
                    toward(sub(b.on_axis(end - 6.0), l), V_CORRIDOR, 6.0)
                } else {
                    // Along the axis, slower toward the deck, and back onto it.
                    let along = V_CORRIDOR.min((2.0 * 4.0 * (s.s + 6.0)).sqrt());
                    let off = (s.x.hypot(s.v) / 6.0).min(1.0);
                    let to = b.on_axis(s.s - 1.0);
                    let dir = norm(sub(to, b.on_axis(s.s)));
                    let back = sub(b.on_axis(s.s), l);
                    add(
                        scale(dir, along * (1.0 - 0.75 * off)),
                        toward(back, 14.0, 4.0),
                    )
                }
            }
            _ if phase != "down" || flat > 3.0 => {
                phase = "over";
                let to = if let Some((side, free)) = way.open {
                    // Under a roof: over the roofs to the gate before the open
                    // side, down there, and in along the middle.
                    let gate = mad(over, side, free);
                    let out = dot(sub(l, over), side);
                    let off = sub(sub(l, over), scale(side, out));
                    let turned = dot(self.ship.forward(), ahead) > 0.98;
                    if out > -2.0 && out < free + 3.0 && len(off) < 2.5 && turned {
                        phase = "in";
                        over
                    } else if out > free - 4.0 {
                        gate
                    } else if l[1] < way.top + OVER_ROOFS - GEAR_Y - 2.0 {
                        [l[0], way.top + OVER_ROOFS - GEAR_Y, l[2]]
                    } else {
                        mad([gate[0], l[1], gate[2]], side, 4.0)
                    }
                } else if flat > 14.0 && l[1] < over[1] - 3.0 {
                    // Low and beside the pad: up first.
                    [l[0], over[1] + 2.0, l[2]]
                } else {
                    over
                };
                if flat < 0.6 && len(v) < 1.0 && (l[1] - over[1]).abs() < 2.5 {
                    phase = "down";
                }
                toward(sub(to, l), V_OVER, 4.0)
            }
            _ => {
                let h = l[1] + GEAR_Y - pad.center[1];
                let sink = (0.5 * h).clamp(0.8, 5.0);
                [
                    (pad.center[0] - l[0]) * 0.8,
                    -sink,
                    (pad.center[2] - l[2]) * 0.8,
                ]
            }
        };
        if let Some(a) = &mut self.assist {
            a.phase = phase;
            a.best = best;
        }
        // Through the pilot's own controls: attitude and velocity requests.
        let q = self.ship.q;
        let (f, u) = (q.unrotate(ahead), q.unrotate(up));
        let pitch = f[1].atan2(-f[2]);
        let yaw = f[0].atan2(-f[2]);
        let roll = u[0].atan2(u[1]);
        let gentle = if pitch.abs() > 0.6 || yaw.abs() > 0.6 {
            0.3
        } else {
            1.0
        };
        let mut out = Input {
            rot: [
                (1.6 * pitch / RATE_PITCH_YAW).clamp(-0.7, 0.7),
                (1.6 * yaw / RATE_PITCH_YAW).clamp(-0.7, 0.7),
                (1.6 * gentle * roll / RATE_ROLL).clamp(-0.7, 0.7),
            ],
            boost: false,
            coupled: true,
            limit: 0.0,
            brake: false,
            ..*input
        };
        let (fwd, other, _) = self.speed_limits(&out);
        let w = q.unrotate(frame.dir_to_system(want));
        out.thrust = [
            (w[0] / other).clamp(-1.0, 1.0),
            (w[1] / other).clamp(-1.0, 1.0),
            if w[2] < 0.0 {
                (w[2] / fwd).max(-1.0)
            } else {
                (w[2] / other).min(1.0)
            },
        ];
        out
    }
}

/// A help of the module above for a berth's axis.
impl super::atc::Berth {
    /// The point of the corridor's axis `s` metres from its last gate.
    pub fn on_axis(&self, s: f64) -> V3 {
        let u = norm([0.0, self.slope, 1.0]);
        mad(
            [self.from[0], self.from[1] + self.slope * self.z0, self.z0],
            u,
            s,
        )
    }
}
