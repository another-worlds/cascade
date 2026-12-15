// The page's link to the world of the day in the core (ADR 0030).
// The core holds the things the player handles, the money and the eyes of the bodies; the page
// asks it before every action and draws what it answers. A refusal comes back as words for the
// player, with the rule first (BODY-2, WORLD-2), and changes nothing.

// How the page names a module or a fuse (its mesh kind) from what the core says it is.
export function meshKind(t) {
  if (t.kind === 'fuse') return t.condition === 'burnt' ? 'fuseBurnt' : 'fuse';
  return {burnt: 'burnt', sound: 'fresh', worn: 'scrap'}[t.condition];
}

export class DayLink {
  // DayWorld: the class from cascade_web; clock(): world time in seconds; head(): the player's eyes
  // as [x, y, z]; frames(): where the carriers are now, {floor: [x, y, z], ship: [x, y, z]};
  // say(text): tell the player why something was refused; changed(): the world has changed.
  constructor(DayWorld, {clock, head, frames, say, changed = () => {}}) {
    this.world = new DayWorld('[]');
    Object.assign(this, {clock, head, frames, say, changed});
    this.v = JSON.parse(this.world.view());
    this.sent = {};
  }

  // Send what a body did. Returns true if the core accepted it.
  act(act, by = 'player', eye = null) {
    const command = {t_ms: Math.round(this.clock() * 1000), by, eye: eye || this.head(), ...act};
    try {
      this.world.act(JSON.stringify(command));
    } catch (e) {
      this.say(String(e && e.message || e));
      return false;
    }
    this.v = JSON.parse(this.world.view());
    if (act.act !== 'look' && act.act !== 'carry') this.changed(act, by);
    return true;
  }

  // A few times a second: where the eyes are, and the carriers that moved.
  tick() {
    for (const [frame, at] of Object.entries(this.frames())) {
      const was = this.sent[frame];
      if (was && was[0] === at[0] && was[1] === at[1] && was[2] === at[2]) continue;
      if (this.act({act: 'carry', frame, at})) this.sent[frame] = at.slice();
    }
    this.act({act: 'look'});
  }

  // Hangar Т-3 inside the day (one core, ADR 0027 in ADR 0030): what the hall's scene asked of its own core
  // before, the day's core answers now. Its commands come in the hall's frame and go out in the world's,
  // stamped with the day's clock, into the day's one journal. `anchor`: where the hall stands in the world.
  hallPort(anchor) {
    const link = this;
    const command = json => {
      const c = JSON.parse(json);
      return JSON.stringify({t_ms: Math.round(link.clock() * 1000), by: c.by === 'mechanic' ? 'mechanic' : 'player', eye: c.eye.map((v, i) => v + anchor[i]), act: 'hall', op: c.act});
    };
    return {
      layout: () => link.world.hall_layout(),
      view: () => link.world.hall_view(),
      act(json) {
        link.world.act(command(json));   // a refusal throws its reason: the hall says it on the visor
        link.v = JSON.parse(link.world.view());
        link.changed({act: 'hall'}, 'player');
      },
      check(json) { link.world.check(command(json)); },
      advance() {},   // the day's clock moves the hall: every command, and the looks a few times a second
      time: () => JSON.parse(link.world.hall_view()).time_ms,
      save: () => '[]',   // one journal: the day's
    };
  }

  get wallet() { return this.v.money.player; }
  get ready() { return this.v.ready; }
  thing(id) { return this.v.things.find(t => t.id === id); }
  // The thing in a spot, or undefined.
  inSpot(spot) { return this.v.things.find(t => t.place.at === 'spot' && t.place.spot === spot); }
  onConveyor() { return this.v.things.find(t => t.place.at === 'conveyor'); }
  held(by = 'player') { return this.v.things.find(t => t.place.at === 'hands' && t.place.who === by); }
}
