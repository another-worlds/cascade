//! Who is on duty at the screens (ADR 0094). A camera that went dark is noticed
//! late (`cover_notice_s`, `shot_notice_s`, `notice_s` of a box); then somebody
//! goes there on foot, puts it right and walks back. Until then nobody knows
//! what happened before it, and the post they left is empty. Where nobody is on
//! duty the box is switched on from afar, later still.
use super::*;

/// Somebody on duty and the ways they know, metres of the place.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct DutyDef {
    pub id: String,
    pub place: String,
    pub name: String,
    /// The point where they stand, and how, degrees.
    pub home: String,
    pub yaw: f64,
    pub y: f64,
    pub speed: f64,
    pub fix_s: f64,
    pub points: BTreeMap<String, [f64; 2]>,
    pub ways: Vec<[String; 2]>,
}

/// Where they are now.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Duty {
    pub at: [f64; 2],
    /// Radians, 0 looks along −z.
    pub yaw: f64,
    /// "" at the post, `go`, `fix`, `back`, `down`: dead.
    pub state: &'static str,
    /// The box or the camera they go to.
    pub job: String,
    pub t: f64,
    /// The last point they were at, and the next ones, the nearest last.
    node: String,
    path: Vec<String>,
}

impl Watch {
    /// Who is on duty is hurt and dies like everybody (folk.rs).
    pub fn enlist(&self, folk: &mut Folk) {
        for d in &self.data.duty {
            let on = |p: &[f64; 2]| [p[0], d.y, p[1]];
            let (role, name) = d.name.split_once(' ').unwrap_or(("дежурный", &d.name));
            let s = Stand {
                key: d.key(),
                place: d.place.clone(),
                id: d.id.clone(),
                name: name.into(),
                role: role.into(),
                set: "guard".into(),
                guard: true,
                at: d.points.get(&d.home).map(on).unwrap_or_default(),
                yaw: d.yaw.to_radians(),
                ..Stand::default()
            };
            let far = d.points.values().map(|p| len(on(p))).fold(0.0, f64::max);
            folk.enlist(s, far);
        }
    }
}

impl Duty {
    pub fn at_home(d: &DutyDef) -> Duty {
        Duty {
            at: d.points.get(&d.home).copied().unwrap_or_default(),
            yaw: d.yaw.to_radians(),
            node: d.home.clone(),
            ..Duty::default()
        }
    }
}

impl DutyDef {
    /// What folk.rs and the page call them.
    fn key(&self) -> String {
        format!("{}/{}", self.place, self.id)
    }

    /// The points from one to another, the nearest last (few ways: by steps).
    pub fn path(&self, from: &str, to: &str) -> Option<Vec<String>> {
        let mut came: BTreeMap<&str, &str> = BTreeMap::new();
        let mut line = vec![to];
        let mut k = 0;
        // From the end to the start, so that the chain reads backwards.
        while k < line.len() {
            let p = line[k];
            k += 1;
            if p == from {
                let mut out = Vec::new();
                let mut at = from;
                while at != to {
                    at = came[at];
                    out.push(at.to_string());
                }
                out.reverse();
                return Some(out);
            }
            for [a, b] in &self.ways {
                for (x, y) in [(a, b), (b, a)] {
                    if x == p && y != to && !came.contains_key(y.as_str()) {
                        came.insert(y, p);
                        line.push(y);
                    }
                }
            }
        }
        None
    }
}

/// Something dark that was noticed.
struct Job {
    place: String,
    id: String,
    near: String,
    /// Seconds since it was noticed, and whether the lens itself is broken.
    s: f64,
    shot: bool,
}

impl World {
    fn watch_jobs(&self) -> Vec<Job> {
        let w = &self.region.watch;
        let n = &w.data.numbers;
        let boxes = (w.data.boxes.iter().zip(&w.cut)).filter_map(|(b, c)| {
            Some(Job {
                place: b.place.clone(),
                id: b.id.clone(),
                near: b.near.clone(),
                s: self.t - (*c)? - b.notice_s,
                shot: false,
            })
        });
        let cams = (w.data.cameras.iter().zip(&w.cams))
            .filter(|x| !x.1.off.is_empty())
            .map(|(c, s)| {
                let shot = s.off == "shot";
                let late = if shot {
                    n.shot_notice_s
                } else {
                    n.cover_notice_s
                };
                Job {
                    place: c.place.clone(),
                    id: c.id.clone(),
                    near: c.near.clone(),
                    s: self.t - s.off_t - late,
                    shot,
                }
            });
        boxes.chain(cams).filter(|j| j.s >= 0.0).collect()
    }

    /// Who died is at no post until somebody else comes; who was hurt sits on
    /// the heels. Answers whether they go on with what they do.
    fn watch_duty_lives(&mut self, k: usize) -> bool {
        let d = &self.region.watch.data.duty[k];
        let s = &self.region.watch.duty[k];
        let (key, y) = (d.key(), d.y);
        if !self.folk_there(&d.place, &d.id) {
            self.region.watch.duty[k].state = "down";
            return false;
        }
        if s.state == "down" {
            self.region.watch.duty[k] = Duty::at_home(d);
        }
        let well = !self.law_hurt(&self.region.watch.data.duty[k].id);
        let s = &self.region.watch.duty[k];
        let (at, yaw) = ([s.at[0], y, s.at[1]], s.yaw);
        self.folk_put(&key, at, yaw);
        well
    }

    pub(super) fn watch_duty(&mut self, dt: f64) {
        let jobs = self.watch_jobs();
        let well: Vec<bool> = (0..self.region.watch.duty.len())
            .map(|k| self.watch_duty_lives(k))
            .collect();
        let n = &self.region.watch.data.numbers;
        let (far, back) = (n.far_fix_s, n.shot_back_s);
        let mut fixed = Vec::new();
        for j in &jobs {
            let w = &self.region.watch;
            let mine = (w.data.duty.iter().zip(&w.duty)).any(|(d, s)| {
                d.place == j.place && s.state != "down" && d.points.contains_key(&j.near)
            });
            if !mine && j.s >= if j.shot { back } else { far } {
                fixed.push(j.id.clone());
            }
        }
        for id in fixed {
            self.watch_restore(&id);
        }
        for k in (0..well.len()).filter(|k| well[*k]) {
            let d = &self.region.watch.data.duty[k];
            let state = self.region.watch.duty[k].state;
            let next = (jobs.iter())
                .filter(|j| j.place == d.place && d.points.contains_key(&j.near))
                .find(|j| self.watch_is_dark(&j.id));
            match state {
                "" | "back" if next.is_some() => {
                    let Some(j) = next else { continue };
                    let from = self.region.watch.duty[k].node.clone();
                    let Some(path) = d.path(&from, &j.near) else {
                        continue;
                    };
                    let (id, place) = (j.id.clone(), d.place.clone());
                    let s = &mut self.region.watch.duty[k];
                    s.path = path;
                    s.job = id.clone();
                    s.state = "go";
                    self.watch_duty_says(k, "guard/dark", &place, &id);
                }
                "go" | "back" => self.watch_duty_walks(k, dt),
                "fix" => {
                    let s = &mut self.region.watch.duty[k];
                    s.t -= dt;
                    if s.t <= 0.0 {
                        let job = std::mem::take(&mut s.job);
                        s.state = "back";
                        s.path = d.path(&s.node, &d.home).unwrap_or_default();
                        let place = d.place.clone();
                        let w = &self.region.watch;
                        let how = match w.camera(&job).map_or("", |i| w.cams[i].off) {
                            "cover" => "guard/cloth",
                            "shot" => "guard/glass",
                            _ => "guard/fixed",
                        };
                        self.watch_restore(&job);
                        self.watch_duty_says(k, how, &place, &job);
                    }
                }
                _ => {}
            }
        }
    }

    fn watch_duty_walks(&mut self, k: usize, dt: f64) {
        let w = &mut self.region.watch;
        let (d, s) = (&w.data.duty[k], &mut w.duty[k]);
        let mut left = d.speed * dt;
        while let Some(name) = s.path.last().cloned() {
            let to = d.points.get(&name).copied().unwrap_or(s.at);
            let v = [to[0] - s.at[0], to[1] - s.at[1]];
            let l = v[0].hypot(v[1]);
            if l > 1e-6 {
                s.yaw = (-v[0]).atan2(-v[1]);
            }
            if l > left {
                s.at = [s.at[0] + v[0] / l * left, s.at[1] + v[1] / l * left];
                return;
            }
            left -= l;
            s.at = to;
            s.node = name;
            s.path.pop();
        }
        if s.state == "go" {
            s.state = "fix";
            s.t = d.fix_s;
            // Toward what they came to: the box or the wall under the camera.
            let at = (d_at(&w.data, &s.job)).unwrap_or([s.at[0], 0.0, s.at[1] - 1.0]);
            s.yaw = (s.at[0] - at[0]).atan2(s.at[1] - at[2]);
            // The one who is still there hears about it.
            let (place, job) = (d.place.clone(), s.job.clone());
            self.watch_duty_says(k, "guard/you", &place, &job);
        } else {
            s.state = "";
            s.yaw = d.yaw.to_radians();
        }
    }

    /// Who is on duty now: after a death it is somebody else.
    fn watch_duty_name(&self, k: usize) -> String {
        let d = &self.region.watch.data.duty[k];
        let (key, list) = (d.key(), &self.region.folk.list);
        match list.iter().position(|s| s.key == key) {
            Some(i) => format!("{} {}", list[i].role, self.folk_name(i)),
            None => d.name.clone(),
        }
    }

    /// A line of who is on duty, for who is near enough to hear it.
    fn watch_duty_says(&mut self, k: usize, key: &str, place: &str, job: &str) {
        let (name, y) = (self.watch_duty_name(k), self.region.watch.data.duty[k].y);
        let at = self.region.watch.duty[k].at;
        let Some(pl) = self.places.get(place) else {
            return;
        };
        let p = pl.frame.to_system([at[0], y + 1.62, at[1]]);
        let near = self.person_at().map_or(1e9, |e| dist(e, p));
        if key == "guard/you" && near > 7.0 {
            return;
        }
        let says = self.region.watch.line(key);
        self.fact(
            "watch_duty",
            json!({"id": self.region.watch.data.duty[k].id, "place": place, "job": job, "what": key, "says": says, "at": p}),
        );
        if near < 26.0 {
            self.law_say(&name, &format!("{name}: «{says}»"), "", "", Some(p));
        }
    }

    fn watch_is_dark(&self, id: &str) -> bool {
        let w = &self.region.watch;
        (w.data.boxes.iter().zip(&w.cut)).any(|(b, c)| b.id == id && c.is_some())
            || (w.data.cameras.iter().zip(&w.cams)).any(|(c, s)| c.id == id && !s.off.is_empty())
    }

    /// A box or a camera is whole again.
    pub(super) fn watch_restore(&mut self, id: &str) {
        if !self.watch_is_dark(id) {
            return;
        }
        let w = &mut self.region.watch;
        if let Some(i) = w.data.boxes.iter().position(|b| b.id == id) {
            w.cut[i] = None;
        }
        if let Some(i) = w.data.cameras.iter().position(|c| c.id == id) {
            w.cams[i].off = "";
        }
        self.fact("camera_on", json!({"id": id}));
    }

    pub(super) fn watch_duty_json(&self) -> Value {
        let w = &self.region.watch;
        let l = w.data.duty.iter().zip(&w.duty);
        l.map(|(d, s)| {
            json!({"id": d.id, "pos": [s.at[0], d.y, s.at[1]], "yaw": s.yaw, "st": s.state, "job": s.job})
        })
        .collect()
    }
}

/// Where a box or a camera hangs.
fn d_at(d: &WatchData, id: &str) -> Option<V3> {
    let b = d.boxes.iter().find(|b| b.id == id).map(|b| b.at);
    b.or_else(|| d.cameras.iter().find(|c| c.id == id).map(|c| c.at))
}
