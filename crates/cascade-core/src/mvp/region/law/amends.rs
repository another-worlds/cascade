//! A way back to a good name. Whoever owes an organisation a fine, or is
//! under suspicion there, may WORK for it instead of paying. The work is what
//! the district has anyway: a shift at the belts, a pump, a norm at the face
//! or the press, an order of the workshop, a load somebody waits for, a truck
//! saved on the road. What such a job pays goes to the organisation and counts
//! twice against the fine; with no fine (or none left) it brings three times
//! the trust. Money only moves: the wage passes through the hands that earned
//! it into the account of the one who was wronged.
//!
//! Meanwhile the register waits: the records that are worked off do not grow
//! and call no patrol. Twenty minutes without work end that.
//!
//! The law hears of the work from the facts of the other parts (a wage is
//! money from a node to the player, a job is what brings trust), so none of
//! them knows of this. The numbers are `amends` of `data/mvp-law.json`.
use super::super::super::World;
use super::super::super::economy::Res;
use super::{LOOK, Said, many};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

/// From here down nobody of an organisation deals with the player at all.
pub(super) const REFUSED: i64 = -300;
/// Seconds to pay that are left at least when the work is given up.
const GRACE_S: f64 = 120.0;
/// The trust an ordinary job brings: for the count of jobs that are told.
const USUAL: i64 = 8;
/// So many credits of a fine at once are worth a line on the visor.
const TOLD: i64 = 10;

/// `amends` of the law's data.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct AmendsDef {
    /// Who takes work instead of money.
    pub orgs: Vec<String>,
    /// Their names as in «the work of whom».
    pub whose: BTreeMap<String, String>,
    /// What a credit of wages takes off a fine, per cent.
    pub fine_pct: i64,
    /// The part of the lost name that comes back when work closes a record.
    pub back_pct: i64,
    /// The trust of a job without a fine, per cent of its usual one.
    pub rep_pct: i64,
    /// Under this name one may work for it with no record at all.
    pub below: i64,
    /// Seconds the register waits for the next piece of work.
    pub wait_s: f64,
    /// What the payments for work begin with, as the parts write them.
    pub wages: Vec<String>,
    /// Whose work counts for an organisation besides its own.
    pub also: BTreeMap<String, Vec<String>>,
}

/// An agreement with one organisation.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Amends {
    pub t: f64,
    /// World time; without work until then it is off.
    pub until: f64,
    pub jobs: i64,
    /// Wages that went to the organisation.
    pub paid: i64,
    /// The fine and the name it began with.
    pub fine: i64,
    pub rep: i64,
    pub last: String,
}

/// Work for somebody, as the facts tell it: a wage that was paid (credits)
/// or a job that is done (the trust it brought by itself).
#[derive(Clone, Debug, PartialEq)]
pub(super) struct Work {
    pub org: String,
    pub credits: i64,
    pub rep: i64,
    pub what: String,
}

impl World {
    fn law_short(&self, org: &str) -> String {
        let o = self.region.data.orgs.get(org);
        o.map_or_else(|| org.to_string(), |o| o.short.clone())
    }

    /// The name as in «the work of whom».
    fn amends_whose(&self, org: &str) -> String {
        let w = self.region.law.data.amends.whose.get(org);
        w.cloned()
            .unwrap_or_else(|| format!("«{}»", self.law_short(org)))
    }

    /// Wages that close so much of a fine, credits.
    fn amends_wages(&self, fine: i64) -> i64 {
        let pct = self.region.law.data.amends.fine_pct.max(1);
        (fine * 100 + pct - 1) / pct
    }

    /// Every open fine with an organisation, credits.
    fn amends_fine(&self, org: &str) -> i64 {
        let all = self.region.law.records.iter();
        all.filter(|r| r.open() && r.org == org)
            .map(|r| r.fine)
            .sum()
    }

    /// What is worked off now and still left, credits.
    fn amends_owed(&self, org: &str) -> i64 {
        let all = self.region.law.records.iter();
        all.filter(|r| r.open() && r.work && r.org == org)
            .map(|r| r.fine)
            .sum()
    }

    /// The trust that is missing to an ordinary name.
    fn amends_need(&self, org: &str) -> i64 {
        (self.region.law.data.amends.below - self.law_rep_of(org)).max(0)
    }

    /// About so many unpaid jobs bring that trust.
    fn amends_count(&self, org: &str) -> i64 {
        let one = (USUAL * self.region.law.data.amends.rep_pct / 100).max(1);
        (self.amends_need(org) + one - 1) / one
    }

    fn amends_over(&self, org: &str) -> bool {
        self.amends_owed(org) == 0 && self.amends_need(org) == 0
    }

    /// Why one cannot begin to make amends to an organisation, if so.
    fn amends_no(&self, org: &str, wrist: bool) -> Option<String> {
        let l = &self.region.law;
        if !l.data.amends.orgs.iter().any(|o| o == org) {
            return Some("здесь вину не отрабатывают".into());
        }
        if self.law_holds() || self.prison_holds() || l.status == "prison" {
            return Some("поздно: вы задержаны".into());
        }
        if matches!(l.patrol.state.as_str(), "order" | "chase" | "arrest") {
            return Some("сначала патруль: он уже рядом".into());
        }
        if wrist && l.level >= 2 {
            return Some("вас ищут: подпишите лично, у стойки закона или на их доске".into());
        }
        let open = || l.records.iter().filter(|r| r.open() && r.org == org);
        if open().any(|r| r.fine > 0 && !r.work) {
            return None;
        }
        if l.amends.contains_key(org) {
            return Some("вы уже отрабатываете".into());
        }
        if self.amends_need(org) > 0 {
            return None;
        }
        let hard = open().next().is_some();
        Some(if hard {
            "эту запись закроет только срок".into()
        } else {
            "за вами там ничего нет".into()
        })
    }

    /// `law_amends {org, quit?, wrist?}`: work for whom you wronged instead of
    /// paying, or give that up. At a desk of the law or at a board of theirs;
    /// on the wristband only while nobody looks for the player.
    pub(super) fn a_law_amends(&mut self, a: &Value) -> Res<Value> {
        let org = a["org"].as_str().ok_or("нет org")?.to_string();
        if a["quit"].as_bool() == Some(true) {
            if !self.region.law.amends.contains_key(&org) {
                return Err("вы и не отрабатываете".into());
            }
            self.amends_end(&org, "quit");
            return Ok(json!({"org": org, "on": false, "text": "Отработка снята"}));
        }
        let wrist = a["wrist"].as_bool() == Some(true);
        if !wrist {
            let p = self.actor_pos(a)?;
            if self.at_terminal_within(p, "law", 2.8).is_err() {
                let (place, _) = self.at_terminal_within(p, "jobs", 2.8)?;
                let theirs = self
                    .node_of_place(&place)
                    .and_then(|n| self.region.data.node(&n).map(|n| n.org == org));
                if theirs != Some(true) {
                    return Err("это не их доска: подойдёт и стойка закона".into());
                }
            }
        }
        if let Some(no) = self.amends_no(&org, wrist) {
            return Err(no);
        }
        let now = self.t;
        let mut fine = 0;
        for r in self.region.law.records.iter_mut() {
            if r.open() && r.org == org && r.fine > 0 && !r.work {
                r.work = true;
                r.rest_s = r.due_t.map_or(0.0, |t| (t - now).max(0.0));
                r.due_t = None;
                fine += r.fine;
            }
        }
        let rep = self.law_rep_of(&org);
        let l = &mut self.region.law;
        let until = now + l.data.amends.wait_s;
        let min = (l.data.amends.wait_s / 60.0).round() as i64;
        let x = l.amends.entry(org.clone()).or_insert_with(|| Amends {
            t: now,
            rep,
            ..Amends::default()
        });
        x.fine += fine;
        x.until = until;
        self.fact(
            "amends",
            json!({"org": org, "on": true, "fine": fine, "rep": rep}),
        );
        self.law_weigh();
        let short = self.law_short(&org);
        let wait = many(min, "минуту", "минуты", "минут");
        let (title, text) = if fine > 0 {
            (
                format!("Отработка: {fine} кр, «{short}»"),
                format!(
                    "Штраф {fine} кр можно отработать. Берите любую нашу работу: плата идёт нам и считается вдвое, доверие вернётся всё. Ждём каждую следующую {wait}."
                ),
            )
        } else {
            (
                format!("Отработка: доверие, «{short}»"),
                format!(
                    "Берите любую нашу работу без платы: доверия за неё втрое больше. Ждём каждую следующую {wait}."
                ),
            )
        };
        self.law_say("Реестр", &title, "какая работа: Tab — Допуск", "ok", None);
        self.message(&short, &text, "");
        Ok(json!({"org": org, "on": true, "fine": fine, "rep": rep, "text": title}))
    }

    /// The wage or the job that a fact tells of, and for whom it was done.
    pub(super) fn amends_work_of(&self, kind: &str, d: &Value) -> Option<Work> {
        let r = &self.region;
        if r.law.amends.is_empty() {
            return None;
        }
        let org_of = |node: &str| r.data.node(node).map(|n| n.org.clone());
        let job = |org: String, rep: i64, what: String| {
            Some(Work {
                org,
                credits: 0,
                rep,
                what,
            })
        };
        match kind {
            "money" if d["to"] == "player" => {
                let why = d["why"].as_str()?;
                let wages = &r.law.data.amends.wages;
                if !wages.iter().any(|w| why.starts_with(w.as_str())) {
                    return None;
                }
                Some(Work {
                    org: org_of(d["from"].as_str()?.strip_prefix("n:")?)?,
                    credits: d["credits"].as_i64()?,
                    rep: 0,
                    what: why.into(),
                })
            }
            "norm" if d["status"] == "done" => {
                let j = r.labour.data.jobs.iter().find(|j| d["job"] == j.id)?;
                job(org_of(&j.node)?, j.rep, j.title.clone())
            }
            "shift_paid" if d["job"] == "pump" => {
                let p = &r.shift.d.pump;
                job(p.org.clone(), p.rep, "ремонт насоса".into())
            }
            "shift_paid" => {
                let l = &r.shift.d.line;
                job(l.org.clone(), l.rep, "смена на сортировке".into())
            }
            "call_paid" => {
                let d = &r.calls.data;
                job(d.org.clone(), d.pay.rep, "починка на дороге".into())
            }
            "job_done" => {
                let j = r.forge.data.jobs.iter().find(|j| d["job"] == j.id)?;
                job("pereval".into(), USUAL, j.title.clone())
            }
            "net_job" if d["status"] == "done" => {
                let j = r.net.trade.jobs.iter().find(|j| d["job"] == j.id)?;
                let good = r.net.goods.get(j.good).and_then(|g| r.data.goods.get(g));
                let good = good.map_or("груз", |g| g.short.as_str());
                let what = format!("довезено: {}", good.to_lowercase());
                job(r.data.nodes.get(j.to)?.org.clone(), j.rep, what)
            }
            _ => None,
        }
    }

    /// Work was done. A wage goes against the fine, or is given for the good
    /// name; a job that no fine takes brings its trust once more and again.
    pub(super) fn amends_did(&mut self, w: Work) {
        if self.law_holds() || self.prison_holds() {
            return;
        }
        let l = &self.region.law;
        let d = l.data.amends.clone();
        let org = if l.amends.contains_key(&w.org) {
            w.org.clone()
        } else {
            let takes = |o: &&String| d.also.get(*o).is_some_and(|v| v.contains(&w.org));
            match l.amends.keys().find(takes) {
                Some(o) => o.clone(),
                None => return,
            }
        };
        let purse = self.econ.accounts.get("player").copied().unwrap_or(0);
        let owed = self.amends_owed(&org);
        let pct = d.fine_pct.max(1);
        // The wages that close all of it: the rest of the pay stays.
        let all = if owed > 0 {
            self.amends_wages(owed)
        } else {
            w.credits
        };
        let take = w.credits.min(all).min(purse).max(0);
        let account = self.law_account(&org);
        let why = if owed > 0 {
            "работа в счёт штрафа"
        } else {
            "работа за доброе имя"
        };
        if take > 0 && self.pay("player", &account, take, why).is_err() {
            return;
        }
        let off = if owed > 0 && take == all {
            owed
        } else {
            (take * pct / 100).min(owed)
        };
        if off > 0 {
            self.amends_take_off(&org, off);
        }
        let more = if owed == 0 {
            w.rep * (d.rep_pct - 100) / 100
        } else {
            0
        };
        if more > 0 {
            self.law_rep(&org, more, "работа без платы");
        }
        let until = self.t + d.wait_s;
        if let Some(x) = self.region.law.amends.get_mut(&org) {
            x.jobs += i64::from(w.rep > 0);
            x.paid += take;
            x.until = until;
            x.last.clone_from(&w.what);
        }
        let (left, need) = (self.amends_owed(&org), self.amends_need(&org));
        self.fact(
            "amends_work",
            json!({"org": org, "what": w.what, "credits": take, "off": off, "left": left,
                "need": need, "rep": self.law_rep_of(&org)}),
        );
        if self.amends_over(&org) {
            self.amends_end(&org, "done");
            return;
        }
        // Small change of a piece of work is counted without a word.
        let a = if off >= TOLD {
            format!("В счёт штрафа: {off} кр")
        } else if more > 0 {
            "Работа засчитана без платы".into()
        } else {
            return;
        };
        let b = if left > 0 {
            format!("осталось {left} кр")
        } else {
            format!("до обычного доверия ещё {need}")
        };
        self.law_say("Реестр", &a, &b, "ok", None);
    }

    /// So much of the fine is worked off, the oldest record first. A record
    /// that is closed so gives the whole lost name back.
    fn amends_take_off(&mut self, org: &str, mut off: i64) {
        let mut closed: Vec<(String, String, String)> = Vec::new();
        for r in self.region.law.records.iter_mut() {
            if !(r.open() && r.work && r.org == org) {
                continue;
            }
            let x = off.min(r.fine);
            r.fine -= x;
            off -= x;
            if r.fine == 0 {
                r.status = "worked".into();
                r.work = false;
                r.due_t = None;
                closed.push((r.id.clone(), r.kind.clone(), r.name.clone()));
            }
        }
        for (id, kind, name) in closed {
            let l = &self.region.law.data;
            let lost = l.crimes.get(&kind).map_or(0, |d| -d.rep);
            let back = lost * l.amends.back_pct / 100;
            self.fact("fine_worked", json!({"record": id, "name": name}));
            self.law_rep(org, back, "вина отработана");
        }
    }

    /// The agreement is over: `done`, `late` (nobody worked) or `quit`. What
    /// is left falls due again, with a little time at least.
    fn amends_end(&mut self, org: &str, how: &str) {
        let Some(x) = self.region.law.amends.remove(org) else {
            return;
        };
        let now = self.t;
        for r in self.region.law.records.iter_mut() {
            if r.work && r.org == org {
                r.work = false;
                if r.status == "open" {
                    r.due_t = Some(now + r.rest_s.max(GRACE_S));
                }
            }
        }
        self.fact(
            "amends",
            json!({"org": org, "on": false, "how": how, "jobs": x.jobs, "paid": x.paid}),
        );
        self.law_weigh();
        let short = self.law_short(org);
        let left = self.amends_fine(org);
        let owes = if left > 0 {
            format!("платить {left} кр: Tab — Допуск")
        } else {
            "доверие прежнее".into()
        };
        if how == "done" {
            let a = format!("«{short}»: вина отработана");
            self.law_say("Реестр", &a, "с вами снова имеют дело", "ok", None);
            let text = "Мы в расчёте. Приходите как все: работа, рынок и машины для вас открыты.";
            self.message(&short, text, "");
        } else if how == "late" {
            let a = format!("«{short}»: отработка снята, работы не было");
            self.law_say("Реестр", &a, &owes, "warn", None);
        } else {
            self.law_say("Реестр", "Отработка снята", &owes, "warn", None);
        }
    }

    /// Who waits long enough waits no longer; what was paid or erased in the
    /// meantime ends it too. Behind bars the clock stands.
    pub(super) fn amends_tick(&mut self) {
        if self.region.law.amends.is_empty() {
            return;
        }
        if self.law_holds() || self.prison_holds() {
            for x in self.region.law.amends.values_mut() {
                x.until += LOOK;
            }
            return;
        }
        let now = self.t;
        let all = self.region.law.amends.iter();
        let all: Vec<(String, bool)> = all.map(|(o, x)| (o.clone(), x.until <= now)).collect();
        for (org, late) in all {
            if self.amends_over(&org) {
                self.amends_end(&org, "done");
            } else if late {
                self.amends_end(&org, "late");
            }
        }
    }

    // ----- who deals with whom -----

    /// Nobody deals with an enemy: the reason to refuse an act, or nothing.
    /// Called for every act of the district before the parts see it. Work is
    /// given to an enemy who works the guilt off.
    pub(crate) fn law_shut(&self, kind: &str, a: &Value) -> Option<String> {
        let l = &self.region.law;
        if l.rep.values().all(|r| *r > REFUSED) {
            return None;
        }
        let (org, job) = self.law_dealer(kind, a)?;
        // The raiders sell to anybody who pays.
        if org == "rust" || (job && l.amends.contains_key(&org)) {
            return None;
        }
        self.law_refuses(&org)
    }

    /// Whom an act deals with, when it is a deal, and whether it is work.
    fn law_dealer(&self, kind: &str, a: &Value) -> Option<(String, bool)> {
        let org_of = |node: &str| self.region.data.node(node).map(|n| n.org.clone());
        let here = |terminal: &str| {
            let p = self.actor_pos(a).ok()?;
            let (place, _) = self.at_terminal_within(p, terminal, 2.8).ok()?;
            org_of(&self.node_of_place(&place)?)
        };
        match kind {
            "net_buy" | "net_sell" => Some((here("market")?, false)),
            "vend_buy" => Some((here("vend")?, false)),
            "forge_buy" => Some((here("forge")?, false)),
            "shift_take" | "forge_job_take" => Some(("pereval".into(), true)),
            "labour_job" if a["quit"].as_bool() != Some(true) => {
                let j = self.region.labour.data.jobs.iter();
                let j = j.into_iter().find(|j| a["job"] == j.id)?;
                Some((org_of(&j.node)?, true))
            }
            "net_job_take" => {
                let j = self.region.net.trade.jobs.iter();
                let j = j.into_iter().find(|j| a["job"] == j.id)?;
                Some((self.region.data.nodes.get(j.to)?.org.clone(), true))
            }
            _ => None,
        }
    }

    // ----- the page's side -----

    pub(super) fn amends_json(&self) -> Value {
        let all = self.region.law.amends.iter();
        let all: BTreeMap<&String, Value> = all
            .map(|(o, x)| {
                let mut v = json!(x);
                v["left"] = json!(self.amends_owed(o));
                v["need"] = json!(self.amends_need(o));
                v["left_s"] = json!((x.until - self.t).max(0.0));
                v["steps"] = self.amends_steps(o, x);
                (o, v)
            })
            .collect();
        json!(all)
    }

    fn amends_steps(&self, org: &str, x: &Amends) -> Value {
        let whose = self.amends_whose(org);
        let (left, need) = (self.amends_owed(org), self.amends_need(org));
        let how = if self.region.law.data.amends.also.contains_key(org) {
            "Сделать любую работу округа: зачтут всё".to_string()
        } else {
            format!("Сделать любую работу {whose}: наряды на их досках")
        };
        let count = if x.fine > 0 && left > 0 {
            format!("Отработано {} из {} кр", x.fine - left, x.fine)
        } else {
            format!("До обычного доверия ещё {need}")
        };
        json!([{"id": "do", "text": how, "done": false, "now": true},
            {"id": "count", "text": count, "done": false, "now": false}])
    }

    /// The rows of the boards: who owes may work it off where they owe it.
    pub(super) fn amends_jobs(&self) -> Vec<Value> {
        let l = &self.region.law;
        let mut out = Vec::new();
        for org in &l.data.amends.orgs {
            let on = l.amends.get(org);
            if on.is_none() && self.amends_no(org, false).is_some() {
                continue;
            }
            let (fine, need) = (self.amends_fine(org), self.amends_need(org));
            let title = if fine > 0 {
                format!("Отработать штраф: {fine} кр")
            } else {
                format!("Вернуть доверие: ещё {need}")
            };
            let text = if fine > 0 {
                "Вместо денег: берите нашу работу, плата идёт в счёт штрафа и считается вдвое. Доверие вернётся всё, патруль вас не ищет.".to_string()
            } else {
                let n = many(self.amends_count(org), "работа", "работы", "работ");
                format!("Наша работа без платы, доверия за неё втрое больше. Примерно {n}.")
            };
            // One row for each node of theirs that has a board.
            let boards = self.places.terminals_of("jobs");
            let nodes: BTreeSet<String> = boards
                .iter()
                .filter_map(|b| self.node_of_place(&b.0))
                .filter(|n| self.region.data.node(n).is_some_and(|n| &n.org == org))
                .collect();
            for node in nodes {
                let mut v = json!({"id": format!("amends_{org}"), "node": node, "org": org,
                    "title": title, "text": text, "pay": 0,
                    "pay_note": if fine > 0 { "вместо денег" } else { "без платы" },
                    "status": if on.is_some() { "taken" } else { "open" },
                    "steps": on.map_or(json!([]), |x| self.amends_steps(org, x)),
                    "act": {"kind": "law_amends", "org": org},
                    "drop": {"kind": "law_amends", "org": org, "quit": true}});
                if on.is_none() {
                    v["button"] = json!("Отработать");
                }
                out.push(v);
            }
        }
        out
    }

    /// How one stands with an organisation: what is shut because of it and
    /// what opens it again, in one short line. `null` when nothing is.
    pub(super) fn amends_way(&self, org: &str) -> Value {
        let l = &self.region.law;
        let (rep, fine) = (self.law_rep_of(org), self.amends_fine(org));
        let (need, on) = (self.amends_need(org), l.amends.contains_key(org));
        let open = || l.records.iter().filter(|r| r.open() && r.org == org);
        let hunted = open().any(|r| r.counts() && r.level > 1);
        let hard = open().any(|r| r.fine == 0);
        let takes = l.data.amends.orgs.iter().any(|o| o == org);
        let mut shut: Vec<&str> = Vec::new();
        if rep <= REFUSED && takes {
            shut.push("рынок, автоматы, наряды и гараж");
        } else if need > 0 && takes {
            if org == "kupol" && !on {
                shut.push("прокат машин");
            }
            shut.push("цены выше на 10 %");
        }
        if hunted {
            shut.push("посты зовут патруль");
        }
        if !takes || (shut.is_empty() && fine == 0 && !hard) {
            return Value::Null;
        }
        let about = many(self.amends_count(org), "работы", "работ", "работ");
        let back = if on && fine > 0 {
            format!("ещё {fine} кр, работой это {} кр", self.amends_wages(fine))
        } else if on {
            format!("ещё {need} доверия: около {about} без платы")
        } else if fine > 0 {
            format!(
                "{fine} кр деньгами или {} кр работой",
                self.amends_wages(fine)
            )
        } else if need > 0 {
            format!("отработать: около {about} без платы")
        } else {
            "эту запись закроет только срок".into()
        };
        json!({"shut": shut, "fine": fine, "need": need, "on": on, "back": back,
            "no": self.amends_no(org, true), "no_here": self.amends_no(org, false)})
    }

    /// The debugger's start: at the farm's board with a theft on record and a
    /// name under suspicion; the trays stand in the same hall.
    pub(super) fn law_setup_amends(&mut self) -> Res<Value> {
        let at = self.spot("farm", "park_1").ok_or("нет стоянки")?.1;
        let how = "взят ящик еды у причала";
        self.law_record("theft", "kupol", how, at, "Бен Ортега", Some(48));
        self.law_rep("kupol", -32, "прошлые дела");
        let l = &mut self.region.law;
        l.said = Said {
            n: l.said.n,
            ..Said::default()
        };
        Ok(json!({"place": "farm", "terminal": "farm_jobs"}))
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::net::trade::Job;
    use super::World;
    use serde_json::{Value, json};

    fn run(w: &mut World, s: f64) {
        let dt = 0.25;
        for _ in 0..(s / dt).round() as usize {
            w.t += dt;
            w.law_tick(dt);
        }
    }

    /// An act at a terminal of a place.
    fn at(w: &mut World, terminal: &str, place: &str, mut a: Value) -> Value {
        let all = w.places.terminals_of(terminal);
        let t = all.into_iter().find(|t| t.0 == place).unwrap();
        a["actor_pos"] = json!(t.2);
        w.act(&a)
    }

    fn sign(w: &mut World, org: &str) -> Value {
        w.act(&json!({"kind": "law_amends", "org": org, "wrist": true}))
    }

    fn record(w: &mut World, kind: &str, org: &str, fine: Option<i64>) {
        let p = w.spot("farm", "park_1").unwrap().1;
        w.law_record(kind, org, "проверка", p, "Бен Ортега", fine);
    }

    /// Six trays for the farm, as the planting post reports them: 24 credits.
    fn trays(w: &mut World) {
        let l = &mut w.region.labour;
        let i = l.data.jobs.iter().position(|j| j.id == "farm_trays");
        let j = &mut l.jobs[i.unwrap()];
        j.status = "active".into();
        j.have = 0;
        w.labour_did("tray", "farm", "", 6);
        run(w, 0.5);
    }

    fn purse(w: &World) -> i64 {
        assert_eq!(w.econ.accounts.values().sum::<i64>(), 0, "money only moves");
        w.econ.accounts["player"]
    }

    #[test]
    fn work_closes_a_fine_and_gives_the_whole_name_back() {
        let mut w = World::new(205);
        record(&mut w, "theft", "kupol", Some(100));
        assert_eq!(w.law_rep_of("kupol"), -30);
        let r = at(
            &mut w,
            "law",
            "settlement",
            json!({"kind": "law_amends", "org": "kupol"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let x = w.region.law.records[0].clone();
        assert!(x.work && x.due_t.is_none(), "the register waits");
        assert_eq!(w.law_level(), 0);
        let had = purse(&w);
        trays(&mut w);
        assert_eq!(w.region.law.records[0].fine, 52, "24 credits count as 48");
        assert_eq!(purse(&w), had, "the wage went to those who were wronged");
        trays(&mut w);
        trays(&mut w);
        let x = &w.region.law.records[0];
        assert_eq!((x.status.as_str(), x.fine), ("worked", 0));
        assert!(w.region.law.amends.is_empty());
        assert_eq!(purse(&w), had + 22, "two credits closed the last of it");
        assert_eq!(
            w.law_rep_of("kupol"),
            24,
            "all of the lost name and the jobs' own"
        );
        assert!(w.amends_way("kupol").is_null());
    }

    #[test]
    fn without_work_the_register_waits_no_longer() {
        let mut w = World::new(205);
        record(&mut w, "theft", "kupol", Some(48));
        assert_eq!(sign(&mut w, "kupol")["ok"], true);
        run(&mut w, 1190.0);
        assert!(
            w.region.law.records[0].work,
            "longer than the fine's own time"
        );
        run(&mut w, 15.0);
        let x = w.region.law.records[0].clone();
        assert!(!x.work && x.status == "open" && x.fine == 48, "{x:?}");
        assert!(x.due_t.unwrap() - w.t > 800.0, "as much time as there was");
        assert_eq!(w.law_level(), 1);
    }

    #[test]
    fn a_bad_name_is_worked_back_without_pay() {
        let mut w = World::new(205);
        w.law_rep("kupol", -62, "проверка");
        let no = w.law_no_lend("kupol").unwrap();
        assert!(no.contains("доск"), "a refusal names the way back: {no}");
        let way = w.amends_way("kupol");
        assert_eq!(way["shut"][0], "прокат машин", "{way}");
        assert_eq!(sign(&mut w, "kupol")["ok"], true);
        assert_eq!(w.law_no_lend("kupol"), None, "a car for their own work");
        let had = purse(&w);
        trays(&mut w);
        assert_eq!(purse(&w), had);
        assert_eq!(w.law_rep_of("kupol"), -38, "three times the trust");
        assert!(w.region.law.amends.is_empty());
        assert_eq!(w.law_no_lend("kupol"), None);
        assert_eq!(
            sign(&mut w, "kupol")["ok"],
            false,
            "nothing is left to mend"
        );
    }

    #[test]
    fn an_enemy_gets_only_the_work_that_pays_it_back() {
        let mut w = World::new(205);
        w.law_rep("pereval", -400, "проверка");
        let buy = json!({"kind": "net_buy", "good": "water", "units": 1});
        let job = json!({"kind": "labour_job", "job": "works_parts"});
        for (t, a) in [("market", &buy), ("jobs", &job)] {
            let r = at(&mut w, t, "works", a.clone());
            assert_eq!(r["ok"], false, "{r}");
            assert!(r.to_string().contains("доск"), "{r}");
        }
        let r = at(
            &mut w,
            "jobs",
            "works",
            json!({"kind": "law_amends", "org": "pereval"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let r = at(&mut w, "jobs", "works", job);
        assert_eq!(r["ok"], true, "{r}");
        let r = at(&mut w, "market", "works", buy);
        assert_eq!(r["ok"], false, "the shop waits for the good name: {r}");
        // A freight of theirs is their work too.
        let mut nodes = w.region.data.nodes.iter();
        let to = nodes.position(|n| n.org == "pereval").unwrap();
        let id = String::from("freight");
        w.region.net.trade.jobs.push(Job {
            id,
            to,
            ..Job::default()
        });
        let take = json!({"kind": "net_job_take", "job": "freight", "wrist": true});
        let r = at(&mut w, "jobs", "works", take);
        assert_eq!(r["ok"], true, "{r}");
    }

    #[test]
    fn who_is_looked_for_signs_in_person_and_the_patrol_goes_home() {
        let mut w = World::new(205);
        record(&mut w, "car_theft", "kupol", None);
        assert_eq!(w.region.law.status, "wanted");
        let r = sign(&mut w, "kupol");
        assert_eq!(r["ok"], false, "{r}");
        assert!(r.to_string().contains("лично"), "{r}");
        let a = json!({"kind": "law_amends", "org": "kupol"});
        let r = at(&mut w, "law", "settlement", a);
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!((w.law_level(), w.region.law.status.as_str()), (0, "free"));
        // No licence to go on with it.
        record(&mut w, "trespass", "kupol", None);
        assert_eq!(w.law_level(), 1);
    }

    #[test]
    fn a_wage_is_known_by_its_words_and_a_sale_is_none() {
        let mut w = World::new(205);
        let pump = json!({"kind": "debug_setup", "scenario": "story_shift", "stage": "pump_paid"});
        assert_eq!(w.act(&pump)["ok"], true);
        record(&mut w, "damage", "pereval", Some(300));
        assert_eq!(sign(&mut w, "pereval")["ok"], true);
        let fine = |w: &World| w.region.law.records[0].fine;
        let _ = w.pay("n:hub", "player", 40, "продан ящик: вода");
        run(&mut w, 0.5);
        assert_eq!(fine(&w), 300, "a sale is no work");
        // The pump of «Ледник» is mended for real, its pay is 180.
        w.region.shift.pump.job = "done".into();
        let r = w.act(&json!({"kind": "shift_pay", "job": "pump", "wrist": true,
            "actor_pos": [0.0, 0.0, 0.0]}));
        assert_eq!(r["ok"], true, "{r}");
        run(&mut w, 0.5);
        assert_eq!(w.region.law.records[0].status, "worked", "{}", fine(&w));
        assert_eq!(purse(&w), 200 + 40 + 30, "150 credits closed a fine of 300");
        // The words of every part that pays for work.
        for why in [
            "норма: проверка",
            "смена на сортировке: 20 посылок",
            "ремонт насоса",
            "наряд: проверка",
            "фрахт: проверка",
            "сдана руда",
            "плавка смены",
            "деталь с пресса",
            "кассета рассады",
            "отбит налёт",
            "сдан живым",
            "конвой: за бой",
        ] {
            let l = &w.region.law.data.amends.wages;
            assert!(l.iter().any(|x| why.starts_with(x.as_str())), "{why}");
        }
    }

    #[test]
    fn the_garrison_takes_any_work_of_the_district() {
        let mut w = World::new(205);
        record(&mut w, "trespass", "garrison", None);
        assert_eq!(sign(&mut w, "garrison")["ok"], true);
        let had = purse(&w);
        trays(&mut w);
        assert_eq!(w.region.law.records[0].status, "worked");
        assert_eq!(purse(&w), had + 11, "13 credits close a fine of 25");
    }

    #[test]
    fn everybody_who_takes_work_has_a_board_that_offers_it() {
        let mut w = World::new(205);
        for org in w.region.law.data.amends.orgs.clone() {
            w.law_rep(&org, -200, "проверка");
        }
        let rows = w.amends_jobs();
        for org in &w.region.law.data.amends.orgs {
            assert!(rows.iter().any(|r| r["org"] == *org), "{org}: {rows:?}");
        }
    }
}
