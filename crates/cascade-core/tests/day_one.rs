use cascade_core::day_one::{DayOne, Device, RELAY, RIDGE, YARD};
use cascade_core::workshop::{Action, Id, Place, Port, Workshop};
use proptest::prelude::*;

fn approach(day: &mut DayOne, device: Device, platform: f64) {
    let [x, y, z] = day.device(device);
    day.observe_walker([x, y, z], platform);
}

fn run_to_berth(day: &mut DayOne, delay: bool) {
    day.depart().unwrap();
    let mut waited = 0;
    let mut frames = 0;
    const DT: f64 = 1.0 / 60.0;
    while let Some(before) = day.voyage() {
        let head_before = day.head();
        let ready = !delay || waited >= 90;
        day.tick(DT, ready);
        let head = day.head();
        let delta = (head[0] - head_before[0])
            .hypot((head[1] - head_before[1]).hypot(head[2] - head_before[2]));
        assert!(delta <= 24_500.0 * DT + 1e-7);
        frames += 1;
        assert!(frames < 18_000, "the berth remains unreachable");
        if day.voyage().is_some_and(|v| v.waiting) {
            assert_ne!(
                before.position,
                match before.destination {
                    Port::Relay => RELAY,
                    _ => YARD,
                }
            );
            assert_eq!(day.head(), head_before);
            waited += 1;
        }
    }
    assert_eq!(waited, if delay { 90 } else { 0 });
}

#[test]
fn remote_actions_and_launch_without_a_pilot_are_refused() {
    let mut day = DayOne::default();
    let before = day.workshop().clone();
    assert!(day.take(Id::Rotor).is_err());
    assert!(
        day.operate(Device::Market, Action::BuyAtCounter { item: Id::Quiet })
            .is_err()
    );
    assert!(day.load_freight().is_err());
    assert!(day.depart().is_err());
    assert_eq!(day.workshop(), &before);
    approach(&mut day, Device::Bench, -60.0);
    assert!(
        day.operate(
            Device::Bench,
            Action::Move {
                item: Id::Wide,
                to: Place::Inside(Id::Drive),
                lift: true
            }
        )
        .is_err()
    );
    assert_eq!(day.workshop(), &before);
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(32))]
    #[test]
    fn paid_inventory_and_orbital_freight_preserve_every_gram(sprint in any::<bool>(), waits in any::<bool>()) {
        let mut day = DayOne::default();
        let total = day.workshop().state().totals();
        let rotor = if sprint { Id::Sprint } else { Id::Quiet };
        let stock_accel = day.workshop().state().metrics().acceleration_mm_s2;
        approach(&mut day, Device::Market, -60.0);
        day.operate(Device::Market, Action::BuyAtCounter { item: rotor }).unwrap();
        day.take(rotor).unwrap();
        prop_assert!(day.take(Id::Rotor).is_err());
        approach(&mut day, Device::Bench, -60.0);
        day.put(Device::Bench, Place::Bench).unwrap();
        day.take(Id::Rotor).unwrap();
        day.put(Device::Bench, Place::Bench).unwrap();
        day.take(rotor).unwrap();
        day.put(Device::Bench, Place::Inside(Id::Drive)).unwrap();
        prop_assert_ne!(stock_accel, day.workshop().state().metrics().acceleration_mm_s2);
        day.observe_walker([YARD[0] + 3.55, YARD[1] + 2.65, YARD[2]], YARD[1]);
        run_to_berth(&mut day, waits);
        prop_assert_eq!(day.workshop().state().port, Port::Relay);
        let light = day.workshop().state().metrics();
        approach(&mut day, Device::Freight, YARD[1]);
        day.load_freight().unwrap();
        prop_assert!(day.load_freight().is_err());
        for _ in 0..680 {
            prop_assert_eq!(total, day.workshop().state().totals());
            day.tick(1.0 / 60.0, true);
        }
        prop_assert_eq!(day.workshop().state().get(Id::Parcel).at, Place::Inside(Id::Hull));
        prop_assert!(day.workshop().state().metrics().acceleration_mm_s2 < light.acceleration_mm_s2);
        approach(&mut day, Device::Helm, YARD[1]);
        run_to_berth(&mut day, waits);
        prop_assert_eq!(day.workshop().state().port, Port::Yard);
        prop_assert_eq!(total, day.workshop().state().totals());
        prop_assert_eq!(day.workshop(), &Workshop::replay(day.workshop().journal()).unwrap());
    }
}

fn await_route(day: &mut DayOne, stop_for_ambush: bool) {
    for _ in 0..16_000 {
        if day.voyage().is_none() || (stop_for_ambush && day.encounter().is_some_and(|c| !c.sentry))
        {
            return;
        }
        let before = day.head();
        day.tick(1.0 / 60.0, true);
        let after = day.head();
        assert!(
            (before[0] - after[0]).hypot((before[1] - after[1]).hypot(before[2] - after[2]))
                <= 24500.0 / 60.0 + 1e-7
        );
    }
    panic!("the declared berth or interceptor is unreachable");
}

fn acquire(day: &mut DayOne, id: Id) {
    let p = day.item_position(id).expect("pickup in this place");
    let platform = if day.workshop().state().port == Port::Yard {
        day.berth()[1]
    } else {
        YARD[1]
    };
    day.observe_walker(p, platform);
    day.take(id)
        .unwrap_or_else(|error| panic!("cannot take {id:?}: {error}"));
}

fn fire_at_contact(day: &mut DayOne) {
    let head = day.head();
    let enemy = day.encounter().unwrap().enemy;
    day.fire(std::array::from_fn(|i| enemy[i] - head[i]))
        .unwrap();
    for _ in 0..31 {
        day.tick(1.0 / 60.0, true);
    }
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(16))]
    #[test]
    fn wear_shoot_loot_recover_and_refit_keep_stock(misses in 0usize..4, knockout in any::<bool>()) {
        let mut day = DayOne::default();
        let total = day.workshop().state().totals();
        prop_assert!(day.fire([1.0, 0.0, 0.0]).is_err());
        approach(&mut day, Device::Market, -60.0);
        day.operate(Device::Market, Action::BuyAtCounter { item: Id::Emitter }).unwrap();
        acquire(&mut day, Id::Emitter);
        approach(&mut day, Device::Bench, -60.0);
        day.put(Device::Bench, Place::Inside(Id::Carbine)).unwrap();
        acquire(&mut day, Id::Pack);
        day.put(Device::Suit, Place::Inside(Id::Suit)).unwrap();
        day.observe_walker([YARD[0] + 3.55, YARD[1] + 2.65, YARD[2]], YARD[1]);
        day.depart().unwrap();
        await_route(&mut day, false);
        approach(&mut day, Device::Helm, YARD[1]);
        day.depart_to(Port::Ridge).unwrap();
        await_route(&mut day, false);
        prop_assert_eq!(day.workshop().state().port, Port::Ridge);
        let enemy = day.encounter().unwrap().enemy;
        day.observe_walker([enemy[0] + 3.0, enemy[1], enemy[2]], YARD[1]);
        prop_assert!(day.take(Id::EnemyCargo).is_err());
        if knockout {
            let before = day.head();
            let start = day.elapsed;
            for _ in 0..(21 * 60) {
                day.tick(1.0 / 60.0, true);
            }
            prop_assert_eq!(day.workshop().state().body_generation, 1);
            prop_assert_eq!(day.head(), before);
            prop_assert!(day.elapsed > start + 20.0);
        }
        for _ in 0..misses {
            let damage = day.encounter().unwrap().integrity;
            day.fire([0.0, 0.0, 1.0]).unwrap();
            prop_assert_eq!(damage, day.encounter().unwrap().integrity);
            for _ in 0..31 {
                day.tick(1.0 / 60.0, true);
            }
        }
        for _ in 0..3 {
            fire_at_contact(&mut day);
        }
        prop_assert!(day.encounter().unwrap().disabled);
        acquire(&mut day, Id::EnemyCargo);
        approach(&mut day, Device::Outpost, YARD[1]);
        day.put(Device::Outpost, Place::Inside(Id::Pack)).unwrap();
        day.take(Id::Pack).unwrap();
        approach(&mut day, Device::Hold, YARD[1]);
        day.put(Device::Hold, Place::Inside(Id::Hull)).unwrap();
        prop_assert_eq!(day.workshop().state().totals(), total);

        day.observe_walker([RIDGE[0] + 3.55, RIDGE[1] + 2.65, RIDGE[2]], YARD[1]);
        day.depart().unwrap();
        await_route(&mut day, true);
        prop_assert!(day.recover_rotor().is_err());
        for _ in 0..3 {
            fire_at_contact(&mut day);
        }
        prop_assert!(day.encounter().unwrap().disabled);
        day.recover_rotor().unwrap();
        prop_assert!(day.recover_rotor().is_err());
        prop_assert_eq!(day.workshop().state().get(Id::InterceptorRotor).at, Place::Inside(Id::InterceptorDrive));
        await_route(&mut day, false);
        prop_assert_eq!(day.workshop().state().get(Id::InterceptorRotor).at, Place::Inside(Id::Hull));
        acquire(&mut day, Id::InterceptorRotor);
        approach(&mut day, Device::Bench, -60.0);
        day.put(Device::Bench, Place::Bench).unwrap();
        day.operate(Device::Bench, Action::Repair).unwrap();
        acquire(&mut day, Id::Rotor);
        approach(&mut day, Device::Bench, -60.0);
        day.put(Device::Bench, Place::Bench).unwrap();
        acquire(&mut day, Id::InterceptorRotor);
        approach(&mut day, Device::Bench, -60.0);
        day.put(Device::Bench, Place::Inside(Id::Drive)).unwrap();
        prop_assert_eq!(day.workshop().state().totals(), total);
        prop_assert_eq!(day.workshop(), &Workshop::replay(day.workshop().journal()).unwrap());
    }
}

#[test]
fn bench_profiles_change_the_measured_drive_without_changing_inventory() {
    use cascade_core::workshop::RotorProfile::{Boost, Economy, Standard};

    let mut day = DayOne::default();
    let standard = day.workshop().state().metrics();
    let total = day.workshop().state().totals();
    let tune = |profile| Action::TuneRotor { profile };
    let before = day.workshop().clone();
    assert!(day.operate(Device::Bench, tune(Economy)).is_err());
    assert_eq!(day.workshop(), &before);
    approach(&mut day, Device::Bench, -60.0);
    day.operate(Device::Bench, tune(Economy)).unwrap();
    let economy = day.workshop().state().metrics();
    assert!(economy.draw_w < standard.draw_w && economy.heat_w < standard.heat_w);
    assert!(economy.thrust_n < standard.thrust_n);
    assert!(!day.workshop().state().drive_diagnostics().measured);
    day.operate(Device::Bench, Action::Test).unwrap();
    assert!(day.workshop().state().drive_diagnostics().measured);
    assert_eq!(
        day.workshop().state().tests.last().unwrap().profile,
        Economy
    );
    day.operate(Device::Bench, tune(Boost)).unwrap();
    let boosted = day.workshop().state().metrics();
    assert!(boosted.thrust_n > standard.thrust_n && boosted.heat_w > standard.heat_w);
    day.operate(Device::Bench, Action::ToggleDuct).unwrap();
    let ventilated = day.workshop().state().metrics();
    assert!(ventilated.heat_w < boosted.heat_w && ventilated.thrust_n < boosted.thrust_n);
    assert_eq!(ventilated.draw_w, boosted.draw_w);
    assert!(!day.workshop().state().drive_diagnostics().measured);
    day.take(Id::Rotor).unwrap();
    let held = day.workshop().clone();
    assert!(day.operate(Device::Bench, tune(Standard)).is_err());
    assert_eq!(day.workshop(), &held);
    day.put(Device::Bench, Place::Inside(Id::Drive)).unwrap();
    assert_eq!(
        day.workshop().state().metrics().thrust_n,
        ventilated.thrust_n
    );
    assert_eq!(day.workshop().state().totals(), total);
    assert_eq!(
        Workshop::replay(day.workshop().journal()).unwrap(),
        *day.workshop()
    );
}

#[test]
fn bench_refuses_a_profile_above_the_connectors_power_limit() {
    use cascade_core::workshop::RotorProfile::Boost;

    let mut day = DayOne::default();
    approach(&mut day, Device::Market, -60.0);
    day.operate(Device::Market, Action::BuyAtCounter { item: Id::Sprint })
        .unwrap();
    day.take(Id::Sprint).unwrap();
    approach(&mut day, Device::Bench, -60.0);
    day.put(Device::Bench, Place::Bench).unwrap();
    day.take(Id::Rotor).unwrap();
    day.put(Device::Bench, Place::Bench).unwrap();
    day.take(Id::Sprint).unwrap();
    day.put(Device::Bench, Place::Inside(Id::Drive)).unwrap();
    let before = day.workshop().clone();
    assert!(
        day.workshop()
            .state()
            .drive_diagnostics()
            .profiles
            .iter()
            .any(|preview| preview.profile == Boost && !preview.available)
    );
    assert!(
        day.operate(Device::Bench, Action::TuneRotor { profile: Boost })
            .is_err()
    );
    assert_eq!(day.workshop(), &before);
}
