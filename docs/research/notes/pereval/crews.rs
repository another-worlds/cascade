// ---- a trial outside the game: the docks of the hub are served by crews ----
#[derive(Clone, Copy, PartialEq)]
enum Rule { Fifo, Urgent, Last }

/// Runs the network for `hours` with `crews` crews at the hub; a crew takes one truck at a time, `lead` seconds to come, `crate_s` a crate.
fn crews(crews: usize, crate_s: f64, lead: f64, rule: Rule, hours: f64, verbose: bool) {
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
    let mut mine = vec![usize::MAX; nt];
    let (mut waits, mut visits, mut busy) = (Vec::<f64>::new(), 0usize, 0.0f64);
    let mut most = 0usize;
    let warm = 3600.0;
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
            if comes && !serving[k] && since[k] < 0.0 {
                since[k] = now;
                order.push(k);
                if on { visits += 1; }
            }
            if since[k] >= 0.0 && !serving[k] { n.trucks[k].left = 1e9; }
        }
        // crews
        while let Some(c) = free.iter().position(|f| *f <= now) {
            if order.is_empty() { break; }
            let i = match rule {
                Rule::Fifo => 0,
                Rule::Last => order.len() - 1,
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
            mine[k] = c;
            free[c] = f64::INFINITY;
            n.crate_s = crate_s;
            n.trucks[k].left = lead;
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
            if done { serving[k] = false; since[k] = -1.0; free[mine[k]] = now; mine[k] = usize::MAX; }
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
    let rn = match rule { Rule::Fifo => "по порядку", Rule::Urgent => "срочные вперёд", Rule::Last => "последние вперёд" };
    println!("CREW {crews} бригад, {crate_s} с на ящик, {rn}: заездов в час {:.0}, занято {:.0} %, ждут {:.0} % рейсов, среднее {:.0} с, 95 % {:.0} с, худшее {:.0} с, хвост до {most}, есть очередь {:.0} % времени, рейсов сети в час {:.0}",
        visits as f64 / hours, busy / span / crews as f64 * 100.0, waits.iter().filter(|x| **x > 1.0).count() as f64 / waits.len().max(1) as f64 * 100.0, waits.iter().sum::<f64>() / waits.len().max(1) as f64, p(0.95), p(1.0), (1.0 - hist[0] / span) * 100.0, trips as f64 / hours);
    if verbose { for (i, x) in n.nodes.iter().enumerate() { if x.net { println!("  NODE {} мало воды или еды {:.0} %, почти пусто {:.0} %, линии ждут сырья {:.0} %", x.id, low[i] / span * 100.0, dry[i] / span * 100.0, stop[i] / nlines[i].max(1e-9) * 100.0); } } }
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
    let mut mine = vec![usize::MAX; nt];
    let (mut waits, mut visits, mut busy) = (Vec::<f64>::new(), 0usize, 0.0f64);
    let mut most = 0usize;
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
            if comes && !serving[k] && since[k] < 0.0 {
                since[k] = now;
                order.push(k);
                if on { visits += 1; }
            }
            if since[k] >= 0.0 && !serving[k] { n.trucks[k].left = 1e9; }
        }
        // crews
        while let Some(c) = free.iter().enumerate().position(|(i, f)| *f <= now && !(i == crews - 1 && gone.is_some_and(|(a, b)| now >= warm + a && now < warm + b))) {
            if order.is_empty() { break; }
            let i = match rule {
                Rule::Fifo => 0,
                Rule::Last => order.len() - 1,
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
            mine[k] = c;
            free[c] = f64::INFINITY;
            n.crate_s = crate_s;
            n.trucks[k].left = lead;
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
            if done { serving[k] = false; since[k] = -1.0; free[mine[k]] = now; mine[k] = usize::MAX; }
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
    for (name, rule, gone) in [("обе на месте", Rule::Fifo, None), ("одна ушла на 20 мин, по порядку", Rule::Fifo, Some((0.0, 1200.0))), ("одна ушла на 60 мин, по порядку", Rule::Fifo, Some((0.0, 3600.0))), ("одна ушла на 60 мин, срочные вперёд", Rule::Urgent, Some((0.0, 3600.0)))] {
        let hs: Vec<_> = (0..24).map(|i| { let g = gone; let m = marks.clone(); std::thread::spawn(move || away(2, 20.0, 15.0, rule, 3600.0 + i as f64 * 700.0, g, &m)) }).collect();
        let r: Vec<_> = hs.into_iter().map(|h| h.join().unwrap()).collect();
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
// ---- a trial outside the game: the docks of the hub are served by crews ----
#[derive(Clone, Copy, PartialEq)]
enum Rule { Fifo, Urgent, Short }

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
    let mut mine = vec![usize::MAX; nt];
    let (mut waits, mut visits, mut busy) = (Vec::<f64>::new(), 0usize, 0.0f64);
    let mut most = 0usize;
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
            if comes && !serving[k] && since[k] < 0.0 {
                since[k] = now;
                order.push(k);
                if on { visits += 1; }
            }
            if since[k] >= 0.0 && !serving[k] { n.trucks[k].left = 1e9; }
        }
        // crews
        while let Some(c) = free.iter().position(|f| *f <= now) {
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
            mine[k] = c;
            free[c] = f64::INFINITY;
            n.crate_s = crate_s;
            n.trucks[k].left = lead;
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
            if done { serving[k] = false; since[k] = -1.0; free[mine[k]] = now; mine[k] = usize::MAX; }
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
    vec![(1.0 - hist[0] / span) * 100.0, busy / span / crews as f64 * 100.0, waits.iter().filter(|x| **x > 1.0).count() as f64 / waits.len().max(1) as f64 * 100.0, mean, p(0.95), p(1.0), trips as f64 / hours, visits as f64 / hours, id("settlement"), id("camp")]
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
    let mut mine = vec![usize::MAX; nt];
    let (mut waits, mut visits, mut busy) = (Vec::<f64>::new(), 0usize, 0.0f64);
    let mut most = 0usize;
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
            if comes && !serving[k] && since[k] < 0.0 {
                since[k] = now;
                order.push(k);
                if on { visits += 1; }
            }
            if since[k] >= 0.0 && !serving[k] { n.trucks[k].left = 1e9; }
        }
        // crews
        while let Some(c) = free.iter().enumerate().position(|(i, f)| *f <= now && !(i == crews - 1 && gone.is_some_and(|(a, b)| now >= warm + a && now < warm + b))) {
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
            mine[k] = c;
            free[c] = f64::INFINITY;
            n.crate_s = crate_s;
            n.trucks[k].left = lead;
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
            if done { serving[k] = false; since[k] = -1.0; free[mine[k]] = now; mine[k] = usize::MAX; }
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
    for (name, rule, gone) in [("обе на месте", Rule::Fifo, None), ("одна ушла на 20 мин, по порядку", Rule::Fifo, Some((0.0, 1200.0))), ("одна ушла на 60 мин, по порядку", Rule::Fifo, Some((0.0, 3600.0))), ("одна ушла на 60 мин, срочные вперёд", Rule::Urgent, Some((0.0, 3600.0))), ("одна ушла на 60 мин, короткие вперёд", Rule::Short, Some((0.0, 3600.0)))] {
        // 192 starts, one every hour of eight days in a row, on ten threads
        let next = std::sync::atomic::AtomicUsize::new(0);
        let got = std::sync::Mutex::new(vec![]);
        std::thread::scope(|sc| { for _ in 0..10 { sc.spawn(|| loop {
            let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
            if i >= 192 { break; }
            let x = away(2, 20.0, 15.0, rule, 3600.0 + i as f64 * 3600.0, gone, &marks);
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
    for (cs, lead) in [(5.0, 5.0), (10.0, 15.0), (20.0, 15.0), (30.0, 15.0)] { for c in [1, 2, 3, 4] { jobs.push((c, cs, lead, Rule::Fifo)); } }
    jobs.push((2, 20.0, 15.0, Rule::Urgent));
    jobs.push((2, 20.0, 15.0, Rule::Short));
    jobs.push((8, 5.0, 5.0, Rule::Fifo));
    let all: Vec<(usize, usize)> = (0..jobs.len()).flat_map(|j| (0..8).map(move |s| (j, s))).collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let out = std::sync::Mutex::new(vec![vec![]; jobs.len()]);
    std::thread::scope(|sc| { for _ in 0..10 { sc.spawn(|| loop {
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
