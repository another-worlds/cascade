//! The landing help: the ship brings itself down on a pad. The pilot's hands
//! are first: any touch of the controls takes the ship back at once.
//!
//! - `autoland {on}` asks for it. With the dispatcher's permission the way is
//!   the berth's corridor, gate by gate; at any other pad it is over the pad
//!   and down. A berth with a dispatcher refuses without the permission.
//! - It flies through the same thrusters, limits and landing mode as the
//!   pilot (the gear must be out), so it can do nothing that he could not.
//!
//! Decided by the agent as Star Citizen does it, Лёша не смотрел: the numbers.
use super::World;
use super::atc::Phase;
use super::economy::Res;
use super::flight::{GEAR_Y, Input, Mode, RATE_PITCH_YAW, RATE_ROLL};
use super::math::{V3, add, dot, len, mad, norm, scale, sub};
use serde::Serialize;
use serde_json::{Value, json};

/// How near a pad must be, metres.
pub const REACH: f64 = 1_500.0;
/// Speed along the corridor and over the deck, m/s.
pub const V_CORRIDOR: f64 = 70.0;
pub const V_OVER: f64 = 18.0;
/// Height over the pad where the ship stops before it goes down.
pub const HOVER: f64 = 12.0;
/// A touch of the controls: more than this gives the ship back.
pub const TOUCH: f64 = 0.15;
pub const TOUCH_ROT: f64 = 0.35;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Assist {
    pub place: String,
    pub pad: String,
    pub name: String,
    /// corridor, over, down.
    pub phase: &'static str,
    pub since: f64,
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
        let name = self
            .places
            .get(&place)
            .and_then(|p| p.pads.iter().find(|q| q.id == pad))
            .map_or(String::new(), |q| q.name.clone());
        self.assist = Some(Assist {
            place: place.clone(),
            pad: pad.clone(),
            name: name.clone(),
            phase: "over",
            since: self.t,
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
        let over = add(pad.center, [0.0, HOVER - GEAR_Y, 0.0]);
        let flat = (l[0] - pad.center[0]).hypot(l[2] - pad.center[2]);
        let spot = berth.as_ref().map(|b| b.spot(l));
        // Nose along the corridor at a berth; elsewhere the heading stays.
        let up = frame.y;
        let ahead = if berth.is_some() {
            scale(frame.z, -1.0)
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
                let to = if flat > 14.0 && l[1] < over[1] - 3.0 {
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
