// ---- a trial outside the game: the docks of the hub are served by crews ----
#[derive(Clone, Copy, PartialEq)]
enum Rule { Fifo, Urgent, Short }

/// Where a crew is: at its bench or at the sides of the truck in a dock.
#[derive(Clone, Copy, PartialEq)]
enum Spot { Home, Dock(usize) }
/// Seconds from standing at the truck to the first crate moving.
const SETTLE: f64 = 4.0;
/// Metres on foot (docs/design/pereval/plan.json): from the side of the truck at z 24.55 to the walk before the noses at z 33.7, along it, and up again. A crew that has been free long enough stands at its bench (z 29.75) already.
fn way(crews: usize, c: usize, from: Spot, idle: f64, v: f64, to: usize) -> f64 {
    let x = |d: usize| -31.5 + 9.0 * d as f64;
    let home = match crews { 1 => 0.0, 2 => [-18.0, 18.0][c], 3 => [-27.0, 0.0, 27.0][c], _ => -27.0 + 18.0 * (c % 4) as f64 };
    let bench = |t: usize| 3.95 + (x(t) - home).abs() + 9.15;
    match from {
        Spot::Dock(d) if d == to => 0.0,
        Spot::Dock(d) if idle * v < bench(d) => 18.3 + (x(d) - x(to)).abs(),
        _ => bench(to),
    }
}

/// Runs the network for `hours` with `crews` crews at the hub; a crew takes one truck at a time, `lead` seconds to come, `crate_s` a crate.
fn crews(crews: usize, crate_s: f64, lead: f64, rule: Rule, hours: f64, verbose: bool) { count(0, crews, crate_s, lead, rule, hours, Some(verbose)); }

/// The same count after `day` days of the same life (the network takes no seed: one day differs from another, not one world from another): share of time with a queue, busy, share that waits, mean, 95 %, worst, trips of the network an hour, low in dome and garrison.
fn count(day: usize, crews: usize, crate_s: f64, lead: f64, rule: Rule, hours: f64, say: Option<bool>) -> Vec<f64> {
    let w = World::new(1);
    let mut n = Net::new(1, &w.region);
    n.machines(true);
    let dt = 0.5;
    let hub = n.hub;
    let nt = n.trucks.len();
    let mut since = vec![-1.0f64; nt]; // waits from
    let mut serving = vec![false; nt];
    let mut order: Vec<usize> = vec![];
    let mut free = vec![0.0f64; crews]; // when each crew is free again
    let mut free_at = vec![0.0f64; crews];
    let mut mine = vec![usize::MAX; nt];
    let (mut waits, mut visits, mut busy) = (Vec::<f64>::new(), 0usize, 0.0f64);
    let mut most = 0usize;
    // the real yard: which dock a truck stands in, where every crew is (plan.json), walked at -lead metres a second
    let mut dock = vec![usize::MAX; nt];
    let mut pos = vec![Spot::Home; crews];
    let mut walked = Vec::<f64>::new();
    let warm = 3600.0 + day as f64 * 86400.0;
    let total = warm + hours * 3600.0;
    let mut dry = vec![0.0f64; n.nodes.len()];
    let mut low = vec![0.0f64; n.nodes.len()];
    let mut stop = vec![0.0f64; n.nodes.len()];
    let mut nlines = vec![0.0f64; n.nodes.len()];
    let mut trips = 0usize;
    let mut hist = vec![0.0f64; 12];
    let steps = (total / dt) as usize;
    for s in 0..steps {
        let now = s as f64 * dt;
        let on = now >= warm;
        n.clock = now;
        n.make(dt);
        let was: Vec<Phase> = n.trucks.iter().map(|t| t.phase).collect();
        let tr0: u32 = n.trucks.iter().map(|t| t.trips).sum();
        // who has come to the hub and has no crew yet is held at the gate
        for k in 0..nt {
            let t = &n.trucks[k];
            let comes = matches!(t.phase, Phase::ToLoad | Phase::ToDrop) && t.goal == hub && t.left <= dt;
            if dock[k] != usize::MAX && matches!(t.phase, Phase::ToLoad | Phase::ToDrop | Phase::ToRest) && t.goal != hub { dock[k] = usize::MAX; }
            if comes && !serving[k] && since[k] < 0.0 {
                if dock[k] == usize::MAX {
                    let open: Vec<usize> = (0..8).filter(|d| !dock.contains(d)).collect();
                    if !open.is_empty() { dock[k] = open[(k * 5 + t.trips as usize * 3) % open.len()]; }
                }
                since[k] = now;
                order.push(k);
                if on { visits += 1; }
            }
            if since[k] >= 0.0 && !serving[k] { n.trucks[k].left = 1e9; }
        }
        // crews
        while let Some(mut c) = free.iter().position(|f| *f <= now) {
            if order.is_empty() { break; }
            let i = match rule {
                Rule::Fifo => 0,
                Rule::Short => {
                    let work = |k: usize| { let t = &n.trucks[k]; if t.phase == Phase::ToDrop { t.load.iter().flatten().count() } else { t.haul.map_or(0, |h| h.n) } };
                    (0..order.len()).min_by_key(|a| work(order[*a])).unwrap()
                }
                Rule::Urgent => {
                    let mins = |k: usize| {
                        let h = n.trucks[k].haul.unwrap();
                        let to = &n.nodes[h.to];
                        let d = if h.to == hub { n.hub_use[h.good] } else { to.demand[h.good] };
                        to.stock[h.good] as f64 / U as f64 / d.max(1e-6) * if h.to == hub { 3.0 } else { 1.0 }
                    };
                    (0..order.len()).min_by(|a, b| mins(order[*a]).total_cmp(&mins(order[*b]))).unwrap()
                }
            };
            let k = order.remove(i);
            if on { waits.push(now - since[k]); }
            let h = n.trucks[k].haul.unwrap();
            serving[k] = true;
            n.crate_s = crate_s;
            n.trucks[k].left = if lead >= 0.0 { lead } else {
                let to = dock[k].min(7);
                let far = |c: usize| way(crews, c, pos[c], now - free_at[c], -lead, to);
                c = (0..crews).filter(|c| free[*c] <= now).min_by(|a, b| far(*a).total_cmp(&far(*b))).unwrap();
                let m = far(c);
                pos[c] = Spot::Dock(to);
                if on { walked.push(m); }
                m / -lead + SETTLE
            };
            mine[k] = c;
            free[c] = f64::INFINITY;
            let _ = h;
        }
        n.crate_s = crate_s;
        // at the other nodes the crate takes the game's five seconds
        for k in 0..nt {
            if n.trucks[k].at != hub && n.trucks[k].left > 0.0 && matches!(n.trucks[k].phase, Phase::Load | Phase::Unload) && n.trucks[k].left > 5.0 { n.trucks[k].left = 5.0; }
        }
        n.dream(dt);
        if on {
            let q = order.len();
            most = most.max(q);
            hist[q.min(11)] += dt;
            busy += free.iter().filter(|f| f.is_infinite()).count() as f64 * dt;
        }
        for k in 0..nt {
            let t = &n.trucks[k];
            let done = serving[k] && t.at == hub && matches!(was[k], Phase::Load | Phase::Unload) && !matches!(t.phase, Phase::Load | Phase::Unload);
            if done { serving[k] = false; since[k] = -1.0; free[mine[k]] = now; free_at[mine[k]] = now; mine[k] = usize::MAX; }
        }
        if on { let tr1: u32 = n.trucks.iter().map(|t| t.trips).sum(); trips += (tr1 - tr0) as usize; }
        if on {
            for (i, x) in n.nodes.iter().enumerate() {
                for g in [n.water, n.food] {
                    if x.uses[g] > 0.0 {
                        let sh = x.stock[g] as f64 / x.cap[g].max(1) as f64;
                        if sh < 0.10 { dry[i] += dt / 2.0; }
                        if sh < 0.25 { low[i] += dt / 2.0; }
                    }
                }
                for l in &x.lines { nlines[i] += dt; if l.state == LineState::NoInput { stop[i] += dt; } }
            }
        }
    }
    waits.sort_by(f64::total_cmp);
    let p = |q: f64| waits.get(((waits.len() as f64 - 1.0) * q) as usize).copied().unwrap_or(0.0);
    let span = hours * 3600.0;
    let rn = match rule { Rule::Fifo => "по порядку", Rule::Urgent => "срочные вперёд", Rule::Short => "короткие вперёд" };
    if let Some(verbose) = say {
    println!("CREW {crews} бригад, {crate_s} с на ящик, {rn}: заездов в час {:.0}, занято {:.0} %, ждут {:.0} % рейсов, среднее {:.0} с, 95 % {:.0} с, худшее {:.0} с, хвост до {most}, есть очередь {:.0} % времени, рейсов сети в час {:.0}",
        visits as f64 / hours, busy / span / crews as f64 * 100.0, waits.iter().filter(|x| **x > 1.0).count() as f64 / waits.len().max(1) as f64 * 100.0, waits.iter().sum::<f64>() / waits.len().max(1) as f64, p(0.95), p(1.0), (1.0 - hist[0] / span) * 100.0, trips as f64 / hours);
    if verbose { for (i, x) in n.nodes.iter().enumerate() { if x.net { println!("  NODE {} мало воды или еды {:.0} %, почти пусто {:.0} %, линии ждут сырья {:.0} %", x.id, low[i] / span * 100.0, dry[i] / span * 100.0, stop[i] / nlines[i].max(1e-9) * 100.0); } } }
    }
    let mean = waits.iter().sum::<f64>() / waits.len().max(1) as f64;
    let id = |s: &str| n.nodes.iter().position(|x| x.id == s).map_or(0.0, |i| low[i] / span * 100.0);
    vec![(1.0 - hist[0] / span) * 100.0, busy / span / crews as f64 * 100.0, waits.iter().filter(|x| **x > 1.0).count() as f64 / waits.len().max(1) as f64 * 100.0, mean, p(0.95), p(1.0), trips as f64 / hours, visits as f64 / hours, id("settlement"), id("camp"), walked.iter().sum::<f64>() / walked.len().max(1) as f64]
}

/// Runs the network for `hours` with `crews` crews at the hub; a crew takes one truck at a time, `lead` seconds to come, `crate_s` a crate.
fn away(crews: usize, crate_s: f64, lead: f64, rule: Rule, start: f64, gone: Option<(f64, f64)>, marks: &[f64]) -> (Vec<Vec<f64>>, Vec<f64>, Vec<f64>) {
    let mut out = vec![];
    let mut tails = vec![];
    let mut late = vec![];
    let w = World::new(1);
    let mut n = Net::new(1, &w.region);
    n.machines(true);
    let dt = 0.5;
    let hub = n.hub;
    let nt = n.trucks.len();
    let mut since = vec![-1.0f64; nt]; // waits from
    let mut serving = vec![false; nt];
    let mut order: Vec<usize> = vec![];
    let mut free = vec![0.0f64; crews]; // when each crew is free again
    let mut free_at = vec![0.0f64; crews];
    let mut mine = vec![usize::MAX; nt];
    let (mut waits, mut visits, mut busy) = (Vec::<f64>::new(), 0usize, 0.0f64);
    let mut most = 0usize;
    let mut dock = vec![usize::MAX; nt];
    let mut pos = vec![Spot::Home; crews];
    let warm = start;
    let total = start + marks[marks.len() - 1] + 1.0;
    let hours = (total - warm) / 3600.0; let verbose = false; let mut mi = 0;
    let mut dry = vec![0.0f64; n.nodes.len()];
    let mut low = vec![0.0f64; n.nodes.len()];
    let mut stop = vec![0.0f64; n.nodes.len()];
    let mut nlines = vec![0.0f64; n.nodes.len()];
    let mut trips = 0usize;
    let mut hist = vec![0.0f64; 12];
    let steps = (total / dt) as usize;
    for s in 0..steps {
        let now = s as f64 * dt;
        let on = now >= warm;
        n.clock = now;
        n.make(dt);
        let was: Vec<Phase> = n.trucks.iter().map(|t| t.phase).collect();
        let tr0: u32 = n.trucks.iter().map(|t| t.trips).sum();
        // who has come to the hub and has no crew yet is held at the gate
        for k in 0..nt {
            let t = &n.trucks[k];
            let comes = matches!(t.phase, Phase::ToLoad | Phase::ToDrop) && t.goal == hub && t.left <= dt;
            if dock[k] != usize::MAX && matches!(t.phase, Phase::ToLoad | Phase::ToDrop | Phase::ToRest) && t.goal != hub { dock[k] = usize::MAX; }
            if comes && !serving[k] && since[k] < 0.0 {
                if dock[k] == usize::MAX {
                    let open: Vec<usize> = (0..8).filter(|d| !dock.contains(d)).collect();
                    if !open.is_empty() { dock[k] = open[(k * 5 + t.trips as usize * 3) % open.len()]; }
                }
                since[k] = now;
                order.push(k);
                if on { visits += 1; }
            }
            if since[k] >= 0.0 && !serving[k] { n.trucks[k].left = 1e9; }
        }
        // crews
        let gone_now = gone.is_some_and(|(a, b)| now >= warm + a && now < warm + b);
        if gone_now { pos[crews - 1] = Spot::Home; }
        while let Some(mut c) = free.iter().enumerate().position(|(i, f)| *f <= now && !(i == crews - 1 && gone_now)) {
            if order.is_empty() { break; }
            // the order of service changes only when the crew leaves: before that every run is one and the same history
            let i = match if on { rule } else { Rule::Fifo } {
                Rule::Fifo => 0,
                Rule::Short => {
                    let work = |k: usize| { let t = &n.trucks[k]; if t.phase == Phase::ToDrop { t.load.iter().flatten().count() } else { t.haul.map_or(0, |h| h.n) } };
                    (0..order.len()).min_by_key(|a| work(order[*a])).unwrap()
                }
                Rule::Urgent => {
                    let mins = |k: usize| {
                        let h = n.trucks[k].haul.unwrap();
                        let to = &n.nodes[h.to];
                        let d = if h.to == hub { n.hub_use[h.good] } else { to.demand[h.good] };
                        to.stock[h.good] as f64 / U as f64 / d.max(1e-6) * if h.to == hub { 3.0 } else { 1.0 }
                    };
                    (0..order.len()).min_by(|a, b| mins(order[*a]).total_cmp(&mins(order[*b]))).unwrap()
                }
            };
            let k = order.remove(i);
            if on { waits.push(now - since[k]); }
            let h = n.trucks[k].haul.unwrap();
            serving[k] = true;
            n.crate_s = crate_s;
            n.trucks[k].left = if lead >= 0.0 { lead } else {
                let to = dock[k].min(7);
                let far = |c: usize| way(crews, c, pos[c], now - free_at[c], -lead, to);
                c = (0..crews).filter(|c| free[*c] <= now && !(*c == crews - 1 && gone_now)).min_by(|a, b| far(*a).total_cmp(&far(*b))).unwrap();
                let m = far(c);
                pos[c] = Spot::Dock(to);
                m / -lead + SETTLE
            };
            mine[k] = c;
            free[c] = f64::INFINITY;
            let _ = h;
        }
        n.crate_s = crate_s;
        // at the other nodes the crate takes the game's five seconds
        for k in 0..nt {
            if n.trucks[k].at != hub && n.trucks[k].left > 0.0 && matches!(n.trucks[k].phase, Phase::Load | Phase::Unload) && n.trucks[k].left > 5.0 { n.trucks[k].left = 5.0; }
        }
        n.dream(dt);
        if on {
            let q = order.len();
            most = most.max(q);
            hist[q.min(11)] += dt;
            busy += free.iter().filter(|f| f.is_infinite()).count() as f64 * dt;
        }
        for k in 0..nt {
            let t = &n.trucks[k];
            let done = serving[k] && t.at == hub && matches!(was[k], Phase::Load | Phase::Unload) && !matches!(t.phase, Phase::Load | Phase::Unload);
            if done { serving[k] = false; since[k] = -1.0; free[mine[k]] = now; free_at[mine[k]] = now; mine[k] = usize::MAX; }
        }
        if on { let tr1: u32 = n.trucks.iter().map(|t| t.trips).sum(); trips += (tr1 - tr0) as usize; }
        if on {
            for (i, x) in n.nodes.iter().enumerate() {
                for g in [n.water, n.food] {
                    if x.uses[g] > 0.0 {
                        let sh = x.stock[g] as f64 / x.cap[g].max(1) as f64;
                        if sh < 0.10 { dry[i] += dt / 2.0; }
                        if sh < 0.25 { low[i] += dt / 2.0; }
                    }
                }
                for l in &x.lines { nlines[i] += dt; if l.state == LineState::NoInput { stop[i] += dt; } }
            }
        }
        if on && mi < marks.len() && now >= warm + marks[mi] {
            // the poorer of water and food of every node, as a share of its store; and the share of lines that stand for want of input
            out.push(n.nodes.iter().map(|x| [n.water, n.food].iter().filter(|g| x.uses[**g] > 0.0).map(|g| x.stock[*g] as f64 / x.cap[*g].max(1) as f64).fold(9.0, f64::min)).collect());
            tails.push(order.len() as f64);
            if std::env::var("SNAP").is_ok() {
                println!("SNAP start {start} mark {:.0} tail {}", marks[mi] / 60.0, order.len());
                for k in 0..nt {
                    let t = &n.trucks[k];
                    let what = if serving[k] { "SERVE" } else if order.contains(&k) { "WAIT" } else { "road" };
                    if let Some(h) = t.haul {
                        let to = &n.nodes[h.to];
                        let d = if h.to == hub { n.hub_use[h.good] } else { to.demand[h.good] };
                        println!("  {what} {} tank {} phase {:?} at {} goal {} haul {}->{} {} x{} waited {:.0} on {} left {:.0} receiver has {:.0} min, {:.0} %", t.id, t.tank, t.phase, n.nodes[t.at].id, n.nodes[t.goal].id, n.nodes[h.from].id, to.id, n.goods[h.good], h.n, if since[k] >= 0.0 { now - since[k] } else { 0.0 }, t.load.iter().flatten().count(), t.left.min(9999.0), to.stock[h.good] as f64 / U as f64 / d.max(1e-6), to.stock[h.good] as f64 / to.cap[h.good].max(1) as f64 * 100.0);
                    }
                }
            }
            late.push(order.iter().map(|k| now - since[*k]).fold(0.0, f64::max));
            mi += 1;
        }
    }
    let _ = (hours, verbose, visits, busy, most, &waits, &dry, &low, &stop, &nlines, trips, &hist);
    (out, tails, late)
}
#[test]
fn crews_at_the_hub() {
    for c in [8, 6, 4, 3, 2, 1] { crews(c, 5.0, 5.0, Rule::Fifo, 24.0, c <= 3 || c == 8); }
    for cs in [10.0, 15.0, 20.0, 30.0] { for c in [4, 3, 2, 1] { crews(c, cs, 15.0, Rule::Fifo, 24.0, cs == 20.0); } }
    for c in [3, 2, 1] { crews(c, 20.0, 15.0, Rule::Urgent, 24.0, true); }
}

#[test]
fn a_crew_is_lent() {
    let marks: Vec<f64> = (0..=12).map(|i| i as f64 * 600.0).collect();
    let ids: Vec<String> = Net::new(1, &World::new(1).region).nodes.iter().map(|x| x.id.clone()).collect();
    for (name, rule, gone) in [("обе на месте", Rule::Fifo, None), ("одна ушла на 20 мин, по порядку", Rule::Fifo, Some((0.0, 1200.0))), ("обе на месте, срочные вперёд", Rule::Urgent, None), ("одна ушла на 60 мин, по порядку", Rule::Fifo, Some((0.0, 3600.0))), ("одна ушла на 60 мин, срочные вперёд", Rule::Urgent, Some((0.0, 3600.0))), ("одна ушла на 60 мин, короткие вперёд", Rule::Short, Some((0.0, 3600.0)))] {
        // 192 starts, one every hour of eight days in a row, on ten threads
        let next = std::sync::atomic::AtomicUsize::new(0);
        let got = std::sync::Mutex::new(vec![]);
        std::thread::scope(|sc| { for _ in 0..8 { sc.spawn(|| loop {
            let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
            if i >= 192 { break; }
            let x = away(2, 15.0, -1.15, rule, 3600.0 + i as f64 * 3600.0, gone, &marks);
            got.lock().unwrap().push(x);
        }); } });
        let r = got.into_inner().unwrap();
        let m = |f: &dyn Fn(&(Vec<Vec<f64>>, Vec<f64>, Vec<f64>)) -> f64| r.iter().map(f).sum::<f64>() / r.len() as f64;
        println!("LENT {name}");
        println!("  мин      {}", marks.iter().map(|x| format!("{:>5.0}", x / 60.0)).collect::<String>());
        println!("  хвост    {}", (0..marks.len()).map(|i| format!("{:>5.1}", m(&|x| x.1[i]))).collect::<String>());
        println!("  ждёт, с  {}", (0..marks.len()).map(|i| format!("{:>5.0}", m(&|x| x.2[i]))).collect::<String>());
        for (j, id) in ids.iter().enumerate() {
            if r[0].0[0][j] > 1.5 { continue; }
            println!("  {id:<10}{}", (0..marks.len()).map(|i| format!("{:>5.0}", m(&|x| x.0[i][j]) * 100.0)).collect::<String>());
            println!("  {:<10}{}", " <25%", (0..marks.len()).map(|i| format!("{:>5.0}", m(&|x| (x.0[i][j] < 0.25) as u8 as f64) * 100.0)).collect::<String>());
        }
    }
}

#[test]
fn a_moment() {
    let marks: Vec<f64> = vec![0.0, 1200.0, 2400.0];
    for i in 0..6 { away(2, 20.0, 15.0, Rule::Fifo, 3600.0 + i as f64 * 700.0, Some((0.0, 3600.0)), &marks); }
}

#[test]
fn three_rules() {
    let hs: Vec<_> = [Rule::Fifo, Rule::Urgent, Rule::Short].into_iter().map(|r| std::thread::spawn(move || crews(2, 20.0, 15.0, r, 96.0, true))).collect();
    for h in hs { h.join().unwrap(); }
}

/// Every cell on eight days in a row: mean, least and most, and the queue day by day.
#[test]
fn the_table_on_eight_days() {
    let mut jobs: Vec<(usize, f64, f64, Rule)> = vec![];
    for (cs, lead) in [(5.0, 5.0), (10.0, -1.15), (15.0, -1.15), (20.0, -1.15), (30.0, -1.15)] { for c in [1, 2, 3, 4] { jobs.push((c, cs, lead, Rule::Fifo)); } }
    jobs.push((2, 15.0, -1.15, Rule::Urgent));
    jobs.push((2, 15.0, -1.15, Rule::Short));
    jobs.push((8, 5.0, 5.0, Rule::Fifo));
    let all: Vec<(usize, usize)> = (0..jobs.len()).flat_map(|j| (0..8).map(move |s| (j, s))).collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let out = std::sync::Mutex::new(vec![vec![]; jobs.len()]);
    std::thread::scope(|sc| { for _ in 0..8 { sc.spawn(|| loop {
        let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let Some(&(j, s)) = all.get(i) else { break };
        let (c, cs, lead, r) = jobs[j];
        let v = count(s, c, cs, lead, r, 24.0, None);
        out.lock().unwrap()[j].push((s, v));
    }); } });
    let names = ["очередь %", "занято %", "ждут %", "среднее с", "95% с", "худшее с", "рейсов/ч", "заездов/ч", "Купол мало %", "Семь ветров мало %"];
    for (j, (c, cs, _, r)) in jobs.iter().enumerate() {
        let rn = match r { Rule::Fifo => "по порядку", Rule::Urgent => "срочные", Rule::Short => "короткие" };
        let v = &mut out.lock().unwrap()[j];
        v.sort_by_key(|a| a.0);
        let days: Vec<String> = v.iter().map(|a| format!("{:.0}/{:.0}", a.1[0], a.1[3])).collect();
        let s: Vec<String> = names.iter().enumerate().map(|(k, nm)| { let x: Vec<f64> = v.iter().map(|a| a.1[k]).collect(); format!("{nm} {:.1} [{:.1}..{:.1}]", x.iter().sum::<f64>() / x.len() as f64, x.iter().cloned().fold(f64::MAX, f64::min), x.iter().cloned().fold(f64::MIN, f64::max)) }).collect();
        println!("CELL {c} бригад {cs} с {rn}: {} || очередь/среднее по дням {}", s.join(" | "), days.join(" "));
    }
}

/// One loaded truck vanishes. The same network twice from the same second, with the loss and without it: what the receiver, the others and the prices feel.
#[test]
fn a_truck_vanishes() {
    let step = |n: &mut Net, now: &mut f64| { n.clock = *now; n.make(0.5); n.dream(0.5); *now += 0.5; };
    let starts = std::sync::Mutex::new(vec![]);
    { let w = World::new(1); let mut n = Net::new(1, &w.region); n.machines(true); let mut now = 0.0; let mut next = 3600.0;
      while next <= 192.0 * 3600.0 { while now < next { step(&mut n, &mut now); } starts.lock().unwrap().push((now, n.clone())); next += 3600.0; } }
    let all = starts.into_inner().unwrap();
    let marks: Vec<usize> = (0..=12).map(|i| i * 1200).collect(); // every ten minutes of half seconds
    let next = std::sync::atomic::AtomicUsize::new(0);
    let got = std::sync::Mutex::new(vec![]);
    std::thread::scope(|sc| { for _ in 0..8 { sc.spawn(|| loop {
        let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let Some((t0, n0)) = all.get(i) else { break };
        let (mut a, mut t) = (n0.clone(), *t0);
        // the first loaded truck, not a tanker, that is on its way to somebody other than the hub
        let mut k = None;
        for _ in 0..7200 { k = (0..a.trucks.len()).find(|k| { let q = &a.trucks[*k]; !q.tank && q.phase == Phase::ToDrop && q.goal != a.hub && q.left > 30.0 && q.load.iter().flatten().count() >= 3 }); if k.is_some() { break; } step(&mut a, &mut t); }
        let Some(k) = k else { continue };
        let h = a.trucks[k].haul.unwrap(); let units = a.trucks[k].load.iter().flatten().count();
        let mut b = a.clone(); let (mut ta, mut tb) = (t, t);
        { let q = &mut b.trucks[k]; q.phase = Phase::Lost; q.left = NEW_TRUCK_S; q.load.iter_mut().for_each(|c| *c = None); q.haul = None; }
        let trips = |n: &Net| n.trucks.iter().map(|t| t.trips).sum::<u32>() as f64; let (pa, pb) = (trips(&a), trips(&b));
        let sh = |n: &Net, x: usize, g: usize| n.nodes[x].stock[g] as f64 / n.nodes[x].cap[g].max(1) as f64 * 100.0;
        let mut row = vec![];
        for s in 0..=marks[12] {
            if marks.contains(&s) {
                let pr = |n: &Net| n.price_at(h.to, h.good, n.nodes[h.to].stock[h.good]) as f64;
                let far = (0..a.nodes.len()).filter(|x| *x != h.to).map(|x| (0..a.nodes[x].cap.len()).filter(|g| a.nodes[x].cap[*g] > 0).map(|g| (sh(&b, x, g) - sh(&a, x, g)).abs()).fold(0.0, f64::max)).fold(0.0, f64::max);
                row.push([sh(&a, h.to, h.good), sh(&b, h.to, h.good), pr(&a), pr(&b), far, trips(&b) - pb - trips(&a) + pa]);
            }
            step(&mut a, &mut ta); step(&mut b, &mut tb);
        }
        got.lock().unwrap().push((a.nodes[h.to].id.clone(), h.good, units, trips(&a) - pa, row));
    }); } });
    let r = got.into_inner().unwrap(); let nn = r.len() as f64;
    println!("VANISH запусков {}, ящиков в машине {:.1}, рейсов сети за два часа {:.0}", r.len(), r.iter().map(|x| x.2 as f64).sum::<f64>() / nn, r.iter().map(|x| x.3).sum::<f64>() / nn);
    let p = |name: &str, f: &dyn Fn(&[f64; 6]) -> f64| println!("  {name:<34}{}", (0..13).map(|i| format!("{:>7.1}", r.iter().map(|x| f(&x.4[i])).sum::<f64>() / nn)).collect::<String>());
    p("мин", &|_| 0.0); p("запас без потери, %", &|v| v[0]); p("запас с потерей, %", &|v| v[1]); p("цена без потери", &|v| v[2]); p("цена с потерей", &|v| v[3]); p("пусто без потери, доля %", &|v| (v[0] < 5.0) as u8 as f64 * 100.0); p("пусто с потерей, доля %", &|v| (v[1] < 5.0) as u8 as f64 * 100.0); p("самое большое изменение у чужих", &|v| v[4]); p("рейсов меньше", &|v| v[5]);
    let mut by: std::collections::BTreeMap<String, Vec<f64>> = Default::default(); for x in &r { by.entry(x.0.clone()).or_default().push(x.4.iter().map(|v| v[0] - v[1]).fold(0.0, f64::max)); }
    for (k, v) in by { println!("  к кому ехал {k}: {} раз, провал в среднем {:.0} сотых склада, худший {:.0}", v.len(), v.iter().sum::<f64>() / v.len() as f64, v.iter().cloned().fold(0.0, f64::max)); }
}

/// Every loaded truck is lost with the same chance, for eight days: from what share do the settlements notice?
#[test]
fn a_share_of_trucks_vanishes() {
    let shares = [0.0, 0.01, 0.02, 0.05, 0.10, 0.12, 0.14, 0.16, 0.18, 0.20, 0.22, 0.25, 0.30, 0.40];
    let jobs: Vec<(usize, f64, u64)> = shares.iter().enumerate().flat_map(|(i, p)| (1..=4).map(move |s| (i, *p, s))).collect(); let next = std::sync::atomic::AtomicUsize::new(0);
    let out = std::sync::Mutex::new(vec![]);
    std::thread::scope(|sc| { for _ in 0..12 { sc.spawn(|| loop {
        let j = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed); let Some(&(i, p, luck)) = jobs.get(j) else { break };
        let w = World::new(1); let mut n = Net::new(1, &w.region); n.machines(true);
        #[allow(unused_mut)] let (mut seed, mut lost, mut sent) = (0x9E37_79B9_7F4A_7C15u64 ^ (i as u64 * 77 + luck * 1_000_003), 0usize, 0usize);
        let mut doom = vec![0.0f64; n.trucks.len()];
        let (warm, total) = (7200.0, 7200.0 + 8.0 * 86400.0);
        let ids = ["settlement", "garrison", "camp", "prison", "works", "smelter"]; let ix: Vec<usize> = ids.iter().map(|s| n.nodes.iter().position(|x| x.id == *s).unwrap()).collect();
        let (mut low, mut stock, mut price, mut idle, mut lines, mut ticks) = (vec![0.0; 6], vec![0.0; 6], 0.0, 0.0, 0.0, 0.0); let mut tr0 = 0;
        let mut s = 0usize; let mut now = 0.0;
        while now < total {
            n.clock = now; n.make(0.5); let was: Vec<Phase> = n.trucks.iter().map(|t| t.phase).collect(); n.dream(0.5); let on = now >= warm; if s == (warm / 0.5) as usize { tr0 = n.trucks.iter().map(|t| t.trips).sum::<u32>(); }
            for k in 0..n.trucks.len() {
                if was[k] == Phase::Load && n.trucks[k].phase == Phase::ToDrop { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; if on { sent += 1; } doom[k] = if (seed >> 11) as f64 / (1u64 << 53) as f64 <= p && p > 0.0 { n.trucks[k].left / 2.0 } else { -1.0 }; }
                if n.trucks[k].phase == Phase::ToDrop && doom[k] > 0.0 && n.trucks[k].left <= doom[k] { let q = &mut n.trucks[k]; q.phase = Phase::Lost; q.left = NEW_TRUCK_S; q.load.iter_mut().for_each(|c| *c = None); q.haul = None; doom[k] = -1.0; if on { lost += 1; } }
            }
            if on && s % 120 == 0 { ticks += 1.0; for (j, x) in ix.iter().enumerate() { let m = [n.water, n.food].iter().map(|g| n.nodes[*x].stock[*g] as f64 / n.nodes[*x].cap[*g].max(1) as f64).fold(9.0, f64::min); stock[j] += m * 100.0; if m < 0.25 { low[j] += 1.0; } } for g in [n.water, n.food] { price += n.price_at(ix[0], g, n.nodes[ix[0]].stock[g]) as f64 / 2.0; } for x in &n.nodes { for l in &x.lines { lines += 1.0; if l.state == LineState::NoInput { idle += 1.0; } } } }
            now += 0.5; s += 1;
        }
        let tr = n.trucks.iter().map(|t| t.trips).sum::<u32>() - tr0;
        out.lock().unwrap().push((i * 10 + luck as usize, format!("SHARE {:>4.0} % теряется: ушло гружёных {sent}, пропало {lost} ({:.1} в час), рейсов в час {:.1} | мало воды или еды, доля времени: {} | запас: {} | цена воды и еды в «Куполе» {:.1} | линии стоят без сырья {:.0} %", p * 100.0, lost as f64 / 192.0, tr as f64 / 192.0, ids.iter().enumerate().map(|(j, k)| format!("{k} {:.0}", low[j] / ticks * 100.0)).collect::<Vec<_>>().join(", "), ids.iter().enumerate().map(|(j, k)| format!("{k} {:.0}", stock[j] / ticks)).collect::<Vec<_>>().join(", "), price / ticks, idle / lines * 100.0)));
    }); } });
    let mut r = out.into_inner().unwrap(); r.sort(); for (_, l) in r { println!("{l}"); }
}

/// The same with the real yard: the crew walks from truck to truck at 1.15 m/s (as people of the game do) or at 2 m/s (as the player does).
#[test]
fn the_table_on_foot() {
    let mut jobs: Vec<(usize, f64, f64)> = vec![(2, 20.0, 15.0)];
    for v in [1.15, 2.0] { for cs in [12.0, 15.0, 20.0] { for c in [2, 3] { jobs.push((c, cs, -v)); } } }
    let all: Vec<(usize, usize)> = (0..jobs.len()).flat_map(|j| (0..8).map(move |s| (j, s))).collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let out = std::sync::Mutex::new(vec![vec![]; jobs.len()]);
    std::thread::scope(|sc| { for _ in 0..8 { sc.spawn(|| loop {
        let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let Some(&(j, s)) = all.get(i) else { break };
        let (c, cs, lead) = jobs[j];
        let v = count(s, c, cs, lead, Rule::Fifo, 24.0, None);
        out.lock().unwrap()[j].push(v);
    }); } });
    let names = ["очередь %", "занято %", "ждут %", "среднее с", "95% с", "худшее с", "рейсов/ч", "заездов/ч", "Купол мало %", "Семь ветров мало %", "метров пешком"];
    for (j, (c, cs, l)) in jobs.iter().enumerate() {
        let v = &out.lock().unwrap()[j];
        let s: Vec<String> = names.iter().enumerate().map(|(k, nm)| { let x: Vec<f64> = v.iter().map(|a| a[k]).collect(); format!("{nm} {:.1} [{:.1}..{:.1}]", x.iter().sum::<f64>() / x.len() as f64, x.iter().cloned().fold(f64::MAX, f64::min), x.iter().cloned().fold(f64::MIN, f64::max)) }).collect();
        println!("FOOT {c} бригад {cs} с, {}: {}", if *l < 0.0 { format!("{} м/с", -l) } else { format!("{l} с") }, s.join(" | "));
    }
}
