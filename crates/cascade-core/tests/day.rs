//! The world of «Первый день» (ADR 0030): reach, continuity, conservation of
//! money and mass, atomic refusals and replay. The scenarios follow the specs
//! of the rolled-back Codex tests (ADR 0028), rewritten on the core.
use cascade_core::Error;
use cascade_core::day::*;
use proptest::prelude::*;

/// A body that walks to points at 4 m/s and acts there, as the page does.
struct Body {
    day: Day,
    t: u64,
}

impl Body {
    fn new() -> Self {
        Body {
            day: Day::new(),
            t: 0,
        }
    }

    fn eye(&self) -> [f64; 3] {
        self.day.eye
    }

    /// Walk the eyes to `to` in steps of 0.2 m every 50 ms.
    fn walk(&mut self, to: [f64; 3]) {
        loop {
            let e = self.eye();
            let d = [to[0] - e[0], to[1] - e[1], to[2] - e[2]];
            let len = (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]).sqrt();
            let k = if len <= 0.2 { 1.0 } else { 0.2 / len };
            self.t += 50;
            let eye = [e[0] + d[0] * k, e[1] + d[1] * k, e[2] + d[2] * k];
            self.day
                .apply(Command {
                    t_ms: self.t,
                    eye,
                    act: Act::Look,
                })
                .unwrap();
            if k == 1.0 {
                return;
            }
        }
    }

    fn act(&mut self, act: Act) -> cascade_core::Result<()> {
        self.t += 50;
        self.day.apply(Command {
            t_ms: self.t,
            eye: self.eye(),
            act,
        })
    }

    fn wait(&mut self, ms: u64) {
        let end = self.t + ms;
        while self.t < end {
            self.act(Act::Look).unwrap();
        }
    }

    /// Eyes 1.6 m in front of a point of the ship on the port side, at head height.
    fn at_ship(&self, local: [f64; 3], dz: f64) -> [f64; 3] {
        let p = self.day.world(Frame::Ship, local);
        [p[0], p[1] + 0.2, p[2] + dz]
    }
}

fn refused(r: cascade_core::Result<()>, starts: &str) {
    match r {
        Err(Error::Refused(text)) => assert!(text.starts_with(starts), "{text}"),
        other => panic!("expected a refusal starting with {starts:?}, got {other:?}"),
    }
}

const BOOTH: [f64; 3] = [27.97, -58.35, -25.0];

#[test]
fn remote_actions_are_refused_and_leave_no_trace() {
    let mut b = Body::new();
    let before = b.day.clone();
    // from the hab, 2 km away: no hatch, no order, no module
    refused(
        b.act(Act::Open {
            cover: Cover::Hatch,
        }),
        "BODY-2",
    );
    refused(b.act(Act::Order), "BODY-2");
    b.day
        .apply(Command {
            t_ms: 1,
            eye: b.eye(),
            act: Act::Take { thing: 3 },
        })
        .unwrap_err();
    assert_eq!(b.day, before, "a refusal changes nothing");
    assert!(
        b.day.journal().is_empty(),
        "a refusal is not in the journal"
    );
}

#[test]
fn a_teleport_of_the_eyes_is_refused() {
    let mut b = Body::new();
    let r = b.day.apply(Command {
        t_ms: 1000,
        eye: BOOTH,
        act: Act::Look,
    });
    refused(r, "WORLD-2");
    // the same distance over the time it takes, on foot, is fine for the check
    let far = BOOTH;
    let e = b.eye();
    let d = ((far[0] - e[0]).powi(2) + (far[1] - e[1]).powi(2) + (far[2] - e[2]).powi(2)).sqrt();
    let ms = (d / V_FOOT * 1000.0).ceil() as u64 + 1;
    b.day
        .apply(Command {
            t_ms: ms,
            eye: far,
            act: Act::Look,
        })
        .unwrap();
}

#[test]
fn a_frame_that_jumps_is_refused() {
    let mut b = Body::new();
    refused(
        b.act(Act::Carry {
            frame: Frame::Floor,
            at: [0.0, -90.0, 0.0],
        }),
        "WORLD-2",
    );
    refused(
        b.act(Act::Carry {
            frame: Frame::World,
            at: [1.0, 0.0, 0.0],
        }),
        "неподвижный",
    );
}

/// The whole repair by hand: order, take out, give back, put in, change the fuse.
fn repair(b: &mut Body) {
    b.day = Day::replay(b.day.journal()).unwrap();
    b.walk(BOOTH);
    b.act(Act::Order).unwrap();
    let hatch = b.at_ship(Cover::Hatch.local(), -1.7);
    b.walk(hatch);
    refused(b.act(Act::Take { thing: 0 }), "слот");
    b.act(Act::Open {
        cover: Cover::Hatch,
    })
    .unwrap();
    b.act(Act::Take { thing: 0 }).unwrap();
    refused(b.act(Act::Take { thing: 2 }), "руки заняты");
    b.walk([27.5, -58.35, -15.4]);
    refused(b.act(Act::Take { thing: 3 }), "руки заняты");
    b.act(Act::Return).unwrap();
    refused(b.act(Act::Take { thing: 3 }), "модуль ещё едет");
    b.wait(CONVEYOR_MS);
    b.act(Act::Take { thing: 3 }).unwrap();
    b.walk(hatch);
    b.act(Act::Put {
        spot: Spot::ShipSlot,
    })
    .unwrap();
    // inside the ship, at the panel and the locker
    let inside = b.day.world(Frame::Ship, [1.4, 2.65, -0.5]);
    b.walk([inside[0], inside[1], -24.2]);
    b.walk(inside);
    b.act(Act::Open {
        cover: Cover::PanelDoor,
    })
    .unwrap();
    b.act(Act::Take { thing: 1 }).unwrap();
    b.act(Act::PutDown {
        frame: Frame::Ship,
        local: [1.4, 1.0, -0.8],
    })
    .unwrap();
    b.act(Act::Open {
        cover: Cover::LockerDoor,
    })
    .unwrap();
    b.act(Act::Take { thing: 2 }).unwrap();
    b.act(Act::Put {
        spot: Spot::ShipPanel,
    })
    .unwrap();
}

#[test]
fn the_repair_by_hand_keeps_every_credit_and_gram() {
    let mut b = Body::new();
    let (money, mass) = (b.day.money_total(), b.day.mass_total());
    assert!(!b.day.ready());
    repair(&mut b);
    assert!(b.day.ready());
    assert_eq!(
        b.day.money[&Account::Player],
        600 - MODULE_PRICE + SCRAP_PAY
    );
    assert_eq!(b.day.money_total(), money);
    assert_eq!(b.day.mass_total(), mass);
    // the burnt module went to the scrapyard, not into thin air
    assert_eq!(
        b.day.thing(0).unwrap().place,
        Place::Spot {
            spot: Spot::Scrapyard
        }
    );
    // and the journal replays to the same day
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

#[test]
fn slot_errors_are_specific_and_atomic() {
    let mut b = Body::new();
    repair(&mut b);
    let before = b.day.clone();
    refused(
        b.act(Act::Put {
            spot: Spot::ShipPanel,
        }),
        "руки пусты",
    );
    assert_eq!(b.day, before);
    // the burnt fuse lies on the deck: into the occupied panel, into the module slot
    b.act(Act::Take { thing: 1 }).unwrap();
    let holding = b.day.clone();
    refused(
        b.act(Act::Put {
            spot: Spot::ShipPanel,
        }),
        "гнездо предохранителя занят",
    );
    refused(
        b.act(Act::Put {
            spot: Spot::BoothPort,
        }),
        "BODY-2",
    );
    assert_eq!(b.day, holding, "refusals change nothing");
    b.act(Act::Put {
        spot: Spot::ShipLocker,
    })
    .unwrap();
    assert_eq!(b.day.in_spot(Spot::ShipLocker).len(), 1);
}

#[test]
fn the_pilot_sits_only_in_a_working_ship() {
    let mut b = Body::new();
    let seat = b.day.world(Frame::Ship, SEAT);
    let near_seat = [seat[0] - 1.0, seat[1] + 0.4, seat[2]];
    b.walk([near_seat[0], near_seat[1], -24.2]);
    b.walk(near_seat);
    refused(b.act(Act::Sit { seated: true }), "нет питания");
    let mut b = Body::new();
    repair(&mut b);
    b.walk(near_seat);
    b.act(Act::Sit { seated: true }).unwrap();
    assert!(b.day.seated);
}

#[test]
fn an_order_without_money_is_refused_and_changes_nothing() {
    let mut b = Body::new();
    b.walk(BOOTH);
    b.act(Act::Order).unwrap();
    refused(b.act(Act::Order), "модуль уже едет");
    b.wait(CONVEYOR_MS);
    assert_eq!(
        b.day.in_spot(Spot::BoothPort).len(),
        1,
        "the conveyor delivered"
    );
    // 280 кр left: a second module costs 320
    let before = b.day.clone();
    refused(b.act(Act::Order), "на счету не хватает");
    assert_eq!(b.day, before);
    assert_eq!(b.day.money[&Account::Player], 600 - MODULE_PRICE);
}

// ---------- property: whatever the body does, money and mass are kept ----------

fn acts() -> impl Strategy<Value = Act> {
    prop_oneof![
        Just(Act::Look),
        Just(Act::Order),
        Just(Act::Return),
        (0..COVERS.len()).prop_map(|i| Act::Open { cover: COVERS[i] }),
        (0..COVERS.len()).prop_map(|i| Act::Close { cover: COVERS[i] }),
        (0u16..6).prop_map(|thing| Act::Take { thing }),
        (0..SPOTS.len()).prop_map(|i| Act::Put { spot: SPOTS[i] }),
        Just(Act::PutDown {
            frame: Frame::Floor,
            local: [20.0, 0.5, -24.0]
        }),
        any::<bool>().prop_map(|seated| Act::Sit { seated }),
        (-30.0f64..1.0).prop_map(|y| Act::Carry {
            frame: Frame::Floor,
            at: [0.0, -60.0 + y, 0.0]
        }),
    ]
}

/// Points the body walks to: the places of Б-12 and the ship.
fn targets(day: &Day) -> Vec<[f64; 3]> {
    let ship = |l| day.world(Frame::Ship, l);
    vec![
        BOOTH,
        [27.5, -58.35, -15.4],
        {
            let p = ship(Cover::Hatch.local());
            [p[0], p[1] + 0.2, p[2] - 1.7]
        },
        ship([1.4, 2.65, -0.5]),
        ship([SEAT[0] - 1.0, SEAT[1] + 0.4, 0.0]),
    ]
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(64))]
    #[test]
    fn money_and_mass_are_kept_and_refusals_change_nothing(
        plan in prop::collection::vec((0usize..5, acts(), 0u64..9_000), 1..40)
    ) {
        let mut b = Body::new();
        let (money, mass) = (b.day.money_total(), b.day.mass_total());
        b.walk(BOOTH);
        for (target, act, pause) in plan {
            let to = targets(&b.day)[target];
            b.walk(to);
            b.wait(pause / 50 * 50);
            let before = b.day.clone();
            if b.act(act).is_err() {
                prop_assert_eq!(&b.day, &before);
            }
            prop_assert_eq!(b.day.money_total(), money);
            prop_assert_eq!(b.day.mass_total(), mass);
            prop_assert!(b.day.money.values().all(|&m| m >= 0));
            prop_assert!(b.day.things.iter().filter(|t| t.place == Place::Hands).count() <= 1);
            for spot in SPOTS {
                prop_assert!(b.day.in_spot(spot).len() <= spot.capacity());
            }
        }
        prop_assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
    }
}
