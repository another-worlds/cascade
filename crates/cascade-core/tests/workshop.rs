use cascade_core::workshop::{
    Action, Action::*, Id, Id::*, Place, Place::*, Port, Port::*, Workshop,
};
use proptest::prelude::*;

fn place(item: Id, to: Place) -> Action {
    Move {
        item,
        to,
        lift: true,
    }
}

fn arrive(w: &mut Workshop, target: Port) {
    w.apply(Launch { target }).unwrap();
    assert!(w.apply(Dock).is_err());
    w.apply(Step { input: 1 }).unwrap();
    while w.state().flight.unwrap().position_mm < 108000 {
        w.apply(Step { input: 0 }).unwrap();
    }
    w.apply(Step { input: -1 }).unwrap();
    w.apply(Dock).unwrap();
}

#[test]
fn slot_errors_are_specific_and_atomic() {
    let mut w = Workshop::default();
    for (id, msg) in [
        (Wide, "300"),
        (Wrong, "Разъём"),
        (Surge, "25"),
        (Heavy, "18"),
        (Rotor, "Перемещение"),
    ] {
        let before = w.clone();
        let error = w.apply(place(id, Inside(Drive))).unwrap_err();
        assert!(error.contains(msg), "{error}");
        assert_eq!(w, before);
    }
    w.apply(Buy { item: Sprint }).unwrap();
    assert!(w.apply(Buy { item: Sprint }).is_err());
    assert!(w.apply(Buy { item: Fins }).is_err());
    assert!(w.apply(place(Sprint, Inside(Drive))).is_err());
    w.apply(place(Rotor, Bench)).unwrap();
    assert!(w.apply(Test).is_err());
    w.apply(place(Sprint, Inside(Drive))).unwrap();
    assert!(w.state().metrics().thrust_n > Workshop::default().state().metrics().thrust_n);
    for _ in 0..3 {
        w.apply(Test).unwrap();
    }
    let hot = w.clone();
    assert!(w.apply(Test).is_err());
    assert_eq!(hot, w);
    w.apply(Service).unwrap();
    assert_eq!(w.state().totals(), Workshop::default().state().totals());
}

#[test]
fn nested_capacity_and_cycle() {
    let mut w = Workshop::default();
    w.apply(place(Case, Inside(Pack))).unwrap();
    assert!(w.apply(place(Pack, Inside(Case))).is_err());
    assert!(w.apply(place(Heavy, Inside(Pack))).is_err());
    assert!(w.apply(place(Wide, Inside(Case))).is_err());
    w.apply(place(Wide, Inside(Pack))).unwrap();
    w.apply(place(Sample, Rack)).unwrap();
    w.apply(place(Pack, Inside(Hull))).unwrap();
    let before = w.clone();
    assert!(w.apply(place(Wrong, Inside(Case))).is_err());
    assert_eq!(w, before);
}

#[test]
fn freight_changes_flight_and_recovered_rotor_closes_the_loop() {
    let mut w = Workshop::default();
    let start = w.state().totals();
    assert!(w.apply(place(Parcel, Inside(Hull))).is_err());
    w.apply(place(Pack, Inside(Hull))).unwrap();
    arrive(&mut w, Relay);
    let light = w.state().metrics();
    assert!(
        w.apply(Move {
            item: Parcel,
            to: Inside(Hull),
            lift: false
        })
        .is_err()
    );
    w.apply(place(Parcel, Inside(Hull))).unwrap();
    assert!(w.state().metrics().acceleration_mm_s2 < light.acceleration_mm_s2);
    arrive(&mut w, Ridge);
    assert!(w.apply(place(Salvage, Inside(Pack))).is_err());
    w.apply(Deliver).unwrap();
    assert!(w.apply(Deliver).is_err());
    w.apply(place(Salvage, Inside(Pack))).unwrap();
    arrive(&mut w, Yard);
    w.apply(place(Rotor, Bench)).unwrap();
    assert!(w.apply(place(Salvage, Inside(Drive))).is_err());
    w.apply(place(Salvage, Bench)).unwrap();
    w.apply(Repair).unwrap();
    w.apply(place(Salvage, Inside(Drive))).unwrap();
    w.apply(Test).unwrap();
    assert!(w.state().metrics().acceleration_mm_s2 > light.acceleration_mm_s2);
    assert_eq!(start, w.state().totals());
    assert_eq!(w, Workshop::replay(w.journal()).unwrap());
}

proptest! {
    #[test]
    fn any_moves_preserve_stock_and_replay(ops in prop::collection::vec((0usize..15,0usize..9,any::<bool>()),1..70)){
        let mut w=Workshop::default();
        let total=w.state().totals();
        for (i,p,lift) in ops {
            let item=[Rotor,Drive,Cell,Cooler,Pack,Case,Sample,Quiet,Sprint,Wide,Heavy,Wrong,Surge,Fins,Hull][i];
            let dest=[Rack,Bench,Inside(Hull),Inside(Pack),Inside(Case),Inside(Drive)];
            let a=match p {
                6=>Test,7=>Service,8=>Buy{item},_=>Move{item,to:dest[p],lift}
            };
            let before=w.clone();
            if w.apply(a).is_err(){prop_assert_eq!(&w,&before);}
            prop_assert_eq!(total,w.state().totals());
        }
        prop_assert_eq!(&w,&Workshop::replay(w.journal()).unwrap());
    }
}
#[test]
fn docking_aid_uses_real_ticks_and_manual_input_can_resume() {
    let mut w = Workshop::default();
    w.apply(Launch { target: Relay }).unwrap();
    w.apply(Step { input: 1 }).unwrap();
    assert!(w.apply(place(Cell, Bench)).is_err());
    for _ in 0..50 {
        if w.apply(Dock).is_ok() {
            break;
        }
        w.apply(Guide).unwrap();
    }
    assert_eq!(w.state().port, Relay);
    assert_eq!(w.state().totals(), Workshop::default().state().totals());
}
