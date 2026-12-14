use cascade_core::day_one::{DayOne, Device, RELAY, YARD};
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
