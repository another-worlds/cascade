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
        self.day.eye()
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
                    by: Who::Player,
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
            by: Who::Player,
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
            by: Who::Player,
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
        by: Who::Player,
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
            by: Who::Player,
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
fn the_pilot_sits_only_in_a_strizh_cleared_to_fly() {
    let mut b = Body::new();
    let near_seat = seat_eye(&b.day);
    warp(&mut b, near_seat);
    refused(b.act(Act::Sit { seated: true }), "«Стриж» не допущен");
    // S-12, repaired or not, is not the day's ship: its old seat is out of reach of the seat of «Стриж»
    let mut b = Body::new();
    repair(&mut b);
    let old = b.day.world(Frame::Ship, [3.95, 1.87, 0.0]);
    b.walk([old[0] - 1.0, old[1] + 0.4, old[2]]);
    refused(b.act(Act::Sit { seated: true }), "BODY-2");
    // the field swap of Hangar Т-3 clears «Стриж», and the pilot sits
    let mut b = Body::new();
    ready_strizh(&mut b);
    warp(&mut b, near_seat);
    b.act(Act::Sit { seated: true }).unwrap();
    assert!(b.day.seated);
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

/// Eyes beside the pilot's seat of «Стриж», within reach.
fn seat_eye(day: &Day) -> [f64; 3] {
    let seat = day.world(Frame::Strizh, SEAT);
    [seat[0] + 0.6, seat[1] + 1.0, seat[2] - 0.8]
}

/// A debug teleport of the eyes (ADR 0038), so a test does not walk 2 km.
fn warp(b: &mut Body, to: [f64; 3]) {
    b.t += 50;
    b.day
        .apply(Command {
            t_ms: b.t,
            by: Who::Player,
            eye: to,
            act: Act::Warp,
        })
        .unwrap();
}

/// An act in Hangar Т-3 by the day's body, its eyes in the hall's frame, 700 ms after the last, as in
/// the hall's own tests (service.rs).
fn hall(b: &mut Body, eye: [f64; 3], op: cascade_core::service::Act) {
    let a = cascade_core::service::ANCHOR;
    b.t += 700;
    let r = b.day.apply(Command {
        t_ms: b.t,
        by: Who::Player,
        eye: [eye[0] + a[0], eye[1] + a[1], eye[2] + a[2]],
        act: Act::Hall { op },
    });
    assert!(r.is_ok(), "{op:?}: {r:?}");
}

/// The field swap of «Стриж» in Hangar Т-3 by hand, the route of the hall's own test (ADR 0043): the
/// hatch off, the bus off at the breaker (the cover, then the lever), the connector out and the fixator
/// open, the dead module out along the rollers onto the latched cart and to the bench, a new module
/// ordered at the bench terminal (paid by the day) and fetched from the freight lift, rolled into the
/// bed square behind it, the fixator, the connector, the hatch back, the bus on: all is well. Eyes in the
/// hall's frame.
fn ready_strizh(b: &mut Body) {
    use cascade_core::service::{
        Act as H, Dock, LIFT_MS, PUSH_MM, Place as At, RUN_MM, SHIP, SHIP_HATCH, Tool,
    };
    const BOARD: [f64; 3] = [-20.0, 1.65, -8.0];
    const HATCH: [f64; 3] = [-5.0, 1.65, 1.0];
    const BREAKER: [f64; 3] = [-1.6, 3.55, 1.5];
    const BENCH: [f64; 3] = [-17.0, 1.65, -7.0];
    const SHELF: [f64; 3] = [-19.0, 1.65, -3.0];
    const TERMINAL: [f64; 3] = [-16.0, 1.65, -7.2];
    const LIFT: [f64; 3] = [-25.0, 1.65, 6.0];
    let a = cascade_core::service::ANCHOR;
    warp(b, [BOARD[0] + a[0], BOARD[1] + a[1], BOARD[2] + a[2]]);
    let id = |b: &Body, end: &str| {
        b.day
            .hall
            .parts
            .iter()
            .find(|p| p.name.ends_with(end))
            .unwrap()
            .id
    };
    let (m17, m31) = (id(b, "№17"), id(b, "№31"));
    let turn = |b: &mut Body, slot: u8, tight: bool| {
        let n = b.day.hall.parts[SHIP as usize].tight[slot as usize].len() as u8;
        for i in 0..n {
            if b.day.hall.parts[SHIP as usize].tight[slot as usize][i as usize] == tight {
                hall(
                    b,
                    HATCH,
                    H::Turn {
                        asm: SHIP,
                        slot,
                        n: i,
                    },
                );
            }
        }
    };
    let roll = |b: &mut Body, dock: Dock| {
        let [x, z] = b.day.hall.cart;
        hall(b, [x - 1.2, 1.65, z], H::Latch { on: false });
        let to = dock.local();
        loop {
            let [x, z] = b.day.hall.cart;
            let (dx, dz) = (to[0] - x, to[2] - z);
            let d = (dx * dx + dz * dz).sqrt();
            if d < 0.01 {
                break;
            }
            let k = (1.4 / d).min(1.0);
            let (nx, nz) = (x + dx * k, z + dz * k);
            hall(b, [nx + 1.0, 1.65, nz], H::Roll { x: nx, z: nz });
        }
        let [x, z] = b.day.hall.cart;
        hall(b, [x - 1.2, 1.65, z], H::Latch { on: true });
    };
    let push = |b: &mut Body, part, to: i32| {
        loop {
            let now = match b.day.hall.slide {
                Some(s) => s.s_mm,
                None if b.day.hall.parts[part as usize].place == At::Cart => 0,
                None => RUN_MM,
            };
            if now == to {
                break;
            }
            let s_mm = if to > now {
                (now + PUSH_MM).min(to)
            } else {
                (now - PUSH_MM).max(to)
            };
            hall(
                b,
                [-6.3, 1.65, 1.0],
                H::Push {
                    part,
                    s_mm,
                    yaw_mdeg: 0,
                },
            );
        }
    };
    hall(
        b,
        BOARD,
        H::TakeTool {
            tool: Tool::Socket8,
        },
    );
    turn(b, SHIP_HATCH, true);
    hall(b, BOARD, H::ReturnTool);
    let hatch = b.day.hall.occupant(SHIP, SHIP_HATCH).unwrap();
    hall(b, HATCH, H::Pick { part: hatch });
    hall(b, SHELF, H::Put { to: At::Shelf });
    hall(b, BREAKER, H::Guard { open: true });
    hall(b, BREAKER, H::Breaker { on: false });
    hall(b, HATCH, H::Plug { on: false });
    hall(b, HATCH, H::Fix { on: false });
    roll(b, Dock::Bay);
    push(b, m17, 0);
    roll(b, Dock::Bench);
    hall(
        b,
        BENCH,
        H::Haul {
            part: m17,
            to: At::Bench,
        },
    );
    hall(b, TERMINAL, H::Order);
    b.t += LIFT_MS;
    roll(b, Dock::Lift);
    hall(
        b,
        LIFT,
        H::Haul {
            part: m31,
            to: At::Cart,
        },
    );
    roll(b, Dock::Bay);
    push(b, m31, RUN_MM);
    hall(b, HATCH, H::Fix { on: true });
    hall(b, HATCH, H::Plug { on: true });
    hall(b, SHELF, H::Pick { part: hatch });
    let opening = At::Slot {
        asm: SHIP,
        slot: SHIP_HATCH,
    };
    hall(b, HATCH, H::Put { to: opening });
    hall(
        b,
        BOARD,
        H::TakeTool {
            tool: Tool::Socket8,
        },
    );
    turn(b, SHIP_HATCH, false);
    hall(b, BREAKER, H::Breaker { on: true });
    hall(b, BREAKER, H::Guard { open: false });
    // a new module fitted right: all is well, no check is needed to fly (vision 10.1)
    assert!(
        b.day.hall.cleared() && !b.day.hall.ship_ready,
        "{:?}",
        b.day.hall.ship_problems()
    );
}

#[test]
fn a_module_ordered_in_hangar_t3_is_paid_and_comes_up_the_lift() {
    use cascade_core::service::{self, LIFT_MS, Place as At};
    let mut b = Body::new();
    let start = (b.day.money_total(), b.day.mass_total());
    let a = service::ANCHOR;
    let m31 = b
        .day
        .hall
        .parts
        .iter()
        .find(|p| p.name.ends_with("№31"))
        .unwrap()
        .id;
    // from afar the terminal is out of reach, and nothing is paid
    let before = b.day.clone();
    refused(
        b.act(Act::Hall {
            op: service::Act::Order,
        }),
        "не дотянуться",
    );
    assert_eq!(b.day, before);
    warp(&mut b, [-16.0 + a[0], 1.65 + a[1], -7.2 + a[2]]);
    b.act(Act::Hall {
        op: service::Act::Order,
    })
    .unwrap();
    assert_eq!(b.day.money[&Account::Player], 600 - HALL_MODULE_PRICE);
    assert_eq!(b.day.money[&Account::Supplier], HALL_MODULE_PRICE);
    assert_eq!(b.day.hall.parts[m31 as usize].place, At::Supplier);
    // a second order while the first is on its way: refused, and not paid twice
    refused(
        b.act(Act::Hall {
            op: service::Act::Order,
        }),
        "заказ уже в пути",
    );
    assert_eq!(b.day.money[&Account::Player], 600 - HALL_MODULE_PRICE);
    b.wait(LIFT_MS);
    assert_eq!(b.day.hall.parts[m31 as usize].place, At::Lift);
    assert_eq!((b.day.money_total(), b.day.mass_total()), start);
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

#[test]
fn the_mechanic_of_hangar_t3_is_paid_450_and_pays_the_supplier() {
    use cascade_core::service;
    let mut b = Body::new();
    let start = (b.day.money_total(), b.day.mass_total());
    let a = service::ANCHOR;
    let terminal = [-16.0 + a[0], 1.65 + a[1], -7.2 + a[2]];
    warp(&mut b, terminal);
    b.act(Act::Hall {
        op: service::Act::Hire,
    })
    .unwrap();
    assert_eq!(b.day.money[&Account::Player], 600 - MECHANIC_PRICE);
    assert_eq!(b.day.money[&Account::Mechanic], MECHANIC_PRICE);
    // the mechanic walks over from his booth and orders the module from his own pay
    b.t += 5_000;
    b.day
        .apply(Command {
            t_ms: b.t,
            by: Who::Mechanic,
            eye: terminal,
            act: Act::Hall {
                op: service::Act::Order,
            },
        })
        .unwrap();
    assert_eq!(
        b.day.money[&Account::Mechanic],
        MECHANIC_PRICE - HALL_MODULE_PRICE
    );
    assert_eq!(b.day.money[&Account::Supplier], HALL_MODULE_PRICE);
    assert_eq!((b.day.money_total(), b.day.mass_total()), start);
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

#[test]
fn strizh_carries_the_crate_out_of_hangar_t3() {
    let mut b = Body::new();
    let start = (b.day.money_total(), b.day.mass_total());
    b.walk(SHOP);
    b.act(Act::Buy { thing: 6 }).unwrap();
    // into the hold of «Стриж», at the top of its ramp in Hangar Т-3
    let hold = b.day.world(Frame::Strizh, Spot::ShipHold.local());
    warp(&mut b, [hold[0], hold[1] + 0.7, hold[2] + 1.4]);
    b.act(Act::Put {
        spot: Spot::ShipHold,
    })
    .unwrap();
    ready_strizh(&mut b);
    let near_seat = seat_eye(&b.day);
    warp(&mut b, near_seat);
    b.act(Act::Sit { seated: true }).unwrap();
    // the ship lifts and flies out through the gate of the hall: the frame carries the hold and the crate
    let mut at = b.day.frames[&Frame::Strizh];
    for _ in 0..40 {
        at = [at[0], at[1] + 0.5, at[2] + 2.0];
        b.t += 100;
        b.day
            .apply(Command {
                t_ms: b.t,
                by: Who::Player,
                eye: [at[0] + 0.0, at[1] + 3.35, at[2] + 4.95],
                act: Act::Carry {
                    frame: Frame::Strizh,
                    at,
                },
            })
            .unwrap();
    }
    assert_eq!(
        b.day.frames[&Frame::Strizh][2],
        cascade_core::service::ANCHOR[2] + 80.0
    );
    assert_eq!(b.day.in_spot(Spot::ShipHold).len(), 1);
    // S-12 stays in Б-12, unrepaired
    assert!(!b.day.ready());
    assert_eq!((b.day.money_total(), b.day.mass_total()), start);
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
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
        Just(Act::Hire),
        Just(Act::Permit),
        Just(Act::Hack),
        Just(Act::Buy { thing: 6 }),
        Just(Act::Deliver),
        any::<bool>().prop_map(|visor| Act::Wear { visor }),
        any::<bool>().prop_map(|up| Act::Wrist { up }),
        Just(Act::Warp),
        // acts in Hangar Т-3: refused from afar, but they must keep money and mass all the same
        any::<bool>().prop_map(|on| Act::Hall {
            op: cascade_core::service::Act::Breaker { on }
        }),
        Just(Act::Hall {
            op: cascade_core::service::Act::ShipCheck
        }),
        (0u16..40).prop_map(|part| Act::Hall {
            op: cascade_core::service::Act::Pick { part }
        }),
        (0..COVERS.len()).prop_map(|i| Act::Open { cover: COVERS[i] }),
        (0..COVERS.len()).prop_map(|i| Act::Close { cover: COVERS[i] }),
        (0u16..7).prop_map(|thing| Act::Take { thing }),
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
        ship([2.95, 2.27, 0.0]), // where S-12's seat was: «Стриж» flies today
        [29.95, -58.35, -30.0],
        [20.5, -58.35, -36.5],
        [50.5, -58.35, -28.4],
    ]
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(64))]
    #[test]
    fn money_and_mass_are_kept_and_refusals_change_nothing(
        plan in prop::collection::vec((0usize..8, acts(), 0u64..9_000), 1..40)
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
            for who in BODIES {
                let in_hands = b.day.things.iter().filter(|t| t.place == Place::Hands { who }).count();
                prop_assert!(in_hands <= 1);
            }
            for spot in SPOTS {
                prop_assert!(b.day.in_spot(spot).len() <= spot.capacity());
            }
        }
        prop_assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
    }
}

// ---------- the other ways to repair: the mechanic and the scrap ----------

/// The mechanic walks at 1.9 m/s like the page's NPC and acts by himself.
fn mechanic(b: &mut Body, to: [f64; 3], act: Act) -> cascade_core::Result<()> {
    let from = b.day.eyes[&Who::Mechanic];
    let d =
        ((to[0] - from[0]).powi(2) + (to[1] - from[1]).powi(2) + (to[2] - from[2]).powi(2)).sqrt();
    b.t += (d / 1.9 * 1000.0).ceil() as u64 + 50;
    b.day.apply(Command {
        t_ms: b.t,
        by: Who::Mechanic,
        eye: to,
        act,
    })
}

#[test]
fn the_mechanic_fits_a_module_he_paid_for_and_makes_nothing() {
    let mut b = Body::new();
    let (money, mass) = (b.day.money_total(), b.day.mass_total());
    b.walk(BOOTH);
    b.act(Act::Hire).unwrap();
    assert_eq!(b.day.money[&Account::Player], 600 - MECHANIC_PRICE);
    assert_eq!(
        b.day.money[&Account::Mechanic],
        MECHANIC_PRICE - MODULE_PRICE
    );
    assert_eq!(b.day.money[&Account::Supplier], MODULE_PRICE);
    refused(b.act(Act::Hire), "механик уже нанят");
    // he cannot buy for the player or fly the ship
    refused(
        mechanic(&mut b, [10.0, -58.35, -38.0], Act::Order),
        "это делает только игрок",
    );
    let port = [27.5, -58.35, -15.4];
    b.wait(CONVEYOR_MS);
    mechanic(&mut b, port, Act::Take { thing: 3 }).unwrap();
    let hatch = {
        let p = b.day.world(Frame::Ship, Cover::Hatch.local());
        [p[0], p[1] + 0.2, p[2] - 1.7]
    };
    mechanic(
        &mut b,
        hatch,
        Act::PutDown {
            frame: Frame::Floor,
            local: [17.0, 0.5, -24.6],
        },
    )
    .unwrap();
    mechanic(
        &mut b,
        hatch,
        Act::Open {
            cover: Cover::Hatch,
        },
    )
    .unwrap();
    mechanic(&mut b, hatch, Act::Take { thing: 0 }).unwrap();
    mechanic(
        &mut b,
        hatch,
        Act::PutDown {
            frame: Frame::Floor,
            local: [18.2, 0.5, -24.6],
        },
    )
    .unwrap();
    mechanic(&mut b, hatch, Act::Take { thing: 3 }).unwrap();
    mechanic(
        &mut b,
        hatch,
        Act::Put {
            spot: Spot::ShipSlot,
        },
    )
    .unwrap();
    let inside = b.day.world(Frame::Ship, [1.4, 2.65, -0.5]);
    mechanic(
        &mut b,
        inside,
        Act::Open {
            cover: Cover::PanelDoor,
        },
    )
    .unwrap();
    mechanic(&mut b, inside, Act::Take { thing: 1 }).unwrap();
    mechanic(
        &mut b,
        inside,
        Act::PutDown {
            frame: Frame::Ship,
            local: [1.4, 1.0, -0.8],
        },
    )
    .unwrap();
    mechanic(
        &mut b,
        inside,
        Act::Open {
            cover: Cover::LockerDoor,
        },
    )
    .unwrap();
    mechanic(&mut b, inside, Act::Take { thing: 2 }).unwrap();
    assert!(b.day.hired);
    mechanic(
        &mut b,
        inside,
        Act::Put {
            spot: Spot::ShipPanel,
        },
    )
    .unwrap();
    assert!(b.day.ready());
    assert!(
        !b.day.hired,
        "the job ends when the ship works and his hands are free"
    );
    assert_eq!((b.day.money_total(), b.day.mass_total()), (money, mass));
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

#[test]
fn a_mechanic_who_jumps_is_refused() {
    let mut b = Body::new();
    let r = b.day.apply(Command {
        t_ms: 100,
        by: Who::Mechanic,
        eye: BOOTH,
        act: Act::Look,
    });
    refused(r, "WORLD-2");
}

#[test]
fn the_scrap_needs_a_permit_or_a_broken_lock() {
    let door = [29.95, -58.35, -30.0];
    for permit in [true, false] {
        let mut b = Body::new();
        b.walk(door);
        refused(b.act(Act::Take { thing: 5 }), "бокс Б-15 заперт");
        b.act(if permit { Act::Permit } else { Act::Hack }).unwrap();
        assert_eq!(
            b.day.money[&Account::Player],
            if permit { 600 - PERMIT_FEE } else { 600 }
        );
        assert_eq!(b.day.hacked, !permit);
        refused(b.act(Act::Permit), "бокс Б-15 уже открыт");
        b.walk([20.5, -58.35, -36.5]);
        b.act(Act::Take { thing: 5 }).unwrap();
        assert_eq!(b.day.thing(5).unwrap().condition, Condition::Worn);
    }
}

// ---------- the market: buy, carry to the hold ----------

const SHOP: [f64; 3] = [50.5, -58.35, -28.4];

#[test]
fn a_crate_is_bought_not_taken_and_carried_to_the_hold() {
    let mut b = Body::new();
    let (money, mass) = (b.day.money_total(), b.day.mass_total());
    b.walk(SHOP);
    refused(b.act(Act::Take { thing: 6 }), "это товар");
    b.act(Act::Buy { thing: 6 }).unwrap();
    assert_eq!(b.day.money[&Account::Player], 600 - CRATE_PRICE);
    assert_eq!(b.day.money[&Account::Market], CRATE_PRICE);
    refused(
        b.act(Act::Put {
            spot: Spot::ShipSlot,
        }),
        "BODY-2",
    );
    // to Hangar Т-3 and up the ramp of «Стриж», into its hold
    let hold = b.day.world(Frame::Strizh, Spot::ShipHold.local());
    b.walk([50.5, -58.35, -29.3]);
    b.walk([50.5, -88.35, -29.3]);
    b.walk([hold[0], hold[1] + 0.7, hold[2] - 7.0]);
    b.walk([hold[0], hold[1] + 0.7, hold[2] + 1.4]);
    b.act(Act::Put {
        spot: Spot::ShipHold,
    })
    .unwrap();
    assert_eq!(b.day.in_spot(Spot::ShipHold).len(), 1);
    assert_eq!((b.day.money_total(), b.day.mass_total()), (money, mass));
}

#[test]
fn the_station_pays_for_the_crate_at_its_desk_and_keeps_it() {
    let mut b = Body::new();
    let (money, mass) = (b.day.money_total(), b.day.mass_total());
    b.walk(SHOP);
    b.act(Act::Buy { thing: 6 }).unwrap();
    refused(b.act(Act::Deliver), "BODY-2");
    // to the desk of ST-400, 405 km up, no faster than allowed on foot (the flight is the page's)
    let desk = b.day.world(Frame::World, Spot::StationDesk.local());
    let near = [desk[0], desk[1] + 0.2, desk[2] - 1.2];
    let e = b.eye();
    let d = ((near[0] - e[0]).powi(2) + (near[1] - e[1]).powi(2) + (near[2] - e[2]).powi(2)).sqrt();
    b.t += (d / V_FOOT * 1000.0).ceil() as u64 + 1;
    b.day
        .apply(Command {
            t_ms: b.t,
            by: Who::Player,
            eye: near,
            act: Act::Look,
        })
        .unwrap();
    b.act(Act::Deliver).unwrap();
    assert_eq!(
        b.day.money[&Account::Player],
        600 - CRATE_PRICE + DELIVERY_PAY
    );
    assert_eq!(b.day.money[&Account::Station], 500 - DELIVERY_PAY);
    refused(b.act(Act::Take { thing: 6 }), "груз сдан станции");
    assert_eq!((b.day.money_total(), b.day.mass_total()), (money, mass));
}

#[test]
fn the_wrist_projects_only_with_the_visor_on() {
    let mut b = Body::new();
    refused(
        b.act(Act::Wrist { up: true }),
        "браслет проецирует на визор",
    );
    b.act(Act::Wear { visor: true }).unwrap();
    b.act(Act::Wrist { up: true }).unwrap();
    assert!(b.day.visor && b.day.wrist_up);
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

// ---------- the debug teleport (ADR 0038) ----------

#[test]
fn a_debug_warp_is_the_only_jump_and_the_day_counts_it() {
    let mut b = Body::new();
    let far = [20.0, -88.35, -20.0]; // hangar 12, 2 km from the hab
    b.t += 50;
    let jump = |act| Command {
        t_ms: b.t,
        by: Who::Player,
        eye: far,
        act,
    };
    // without the debug act the jump is refused, and nothing changes
    let before = b.day.clone();
    refused(b.day.apply(jump(Act::Look)), "WORLD-2");
    assert_eq!(b.day, before);
    // the mechanic may not warp
    refused(
        b.day.apply(Command {
            by: Who::Mechanic,
            ..jump(Act::Warp)
        }),
        "это делает только игрок",
    );
    // the debug warp moves the eyes at once and is counted
    b.day.apply(jump(Act::Warp)).unwrap();
    assert_eq!((b.day.eye(), b.day.warps), (far, 1));
    // from there on the body walks as before
    b.walk([20.0, -88.35, -21.0]);
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}

#[test]
fn no_debug_warp_from_the_pilot_seat() {
    let mut b = Body::new();
    ready_strizh(&mut b);
    let near_seat = seat_eye(&b.day);
    warp(&mut b, near_seat);
    b.act(Act::Sit { seated: true }).unwrap();
    let warps = b.day.warps;
    refused(b.act(Act::Warp), "отладочный телепорт — только пешком");
    assert_eq!(b.day.warps, warps);
}

// ---------- Hangar Т-3 inside the day: one core, one journal, one clock ----------

#[test]
fn the_hall_of_strizh_is_part_of_the_day() {
    use cascade_core::service::{self, ANCHOR, Site};
    let mut b = Body::new();
    let start = (b.day.money_total(), b.day.mass_total());
    let world = |local: [f64; 3]| {
        [
            local[0] + ANCHOR[0],
            local[1] + ANCHOR[1],
            local[2] + ANCHOR[2],
        ]
    };
    let breaker = Site::Breaker.local();
    let at_breaker = world([breaker[0] - 0.6, breaker[1], breaker[2]]);
    // the body is far from the hall: the hall's own reach check refuses, and nothing changes
    let before = b.day.clone();
    refused(
        b.act(Act::Hall {
            op: service::Act::Breaker { on: false },
        }),
        "не дотянуться",
    );
    assert_eq!(b.day, before);
    // the eyes reach the breaker of «Стриж» (a debug warp, so the test is short) and switch the bus off
    b.t += 50;
    b.day
        .apply(Command {
            t_ms: b.t,
            by: Who::Player,
            eye: at_breaker,
            act: Act::Warp,
        })
        .unwrap();
    assert!(b.day.hall.bus_on);
    b.act(Act::Hall {
        op: service::Act::Guard { open: true },
    })
    .unwrap();
    b.act(Act::Hall {
        op: service::Act::Breaker { on: false },
    })
    .unwrap();
    assert!(!b.day.hall.bus_on);
    // the hall keeps the day's clock, and the day keeps money and mass with the hall in it
    b.wait(1_000);
    assert_eq!(b.day.hall.time_ms / 100, b.day.t_ms / 100);
    assert_eq!((b.day.money_total(), b.day.mass_total()), start);
    // the mechanic may not act in the hall unless the player called him
    b.t += 50;
    refused(
        b.day.apply(Command {
            t_ms: b.t,
            by: Who::Mechanic,
            eye: b.day.eyes[&Who::Mechanic],
            act: Act::Hall {
                op: service::Act::ShipCheck,
            },
        }),
        "механика не вызывали",
    );
    // one journal: the day replays with the hall in it
    assert_eq!(Day::replay(b.day.journal()).unwrap(), b.day);
}
