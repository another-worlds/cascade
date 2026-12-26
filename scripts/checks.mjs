// What plays what: the table behind scripts/check.mjs (ADR 0100).
//
// AREAS  a system of the game: the files that make it, the short parts that
//        play it after every change (`quick`; the parts of `bots` that take ten
//        seconds or less go with them), the bots that play it whole
//        (`bots`). The first look of a new system is a line here.
//        A file of the game that no line names is shared by all: then one short
//        part of every system plays (EVERY). Before a push the same, and the demo
//        tests in place of the whole bots (ADR 0101): those play in `full`.
// BOTS   every bot with its parts and their seconds on the owner's PC (taken
//        2026-12-24, eight at a time); OPEN is the start of the page. The
//        seconds only give the order, the grouping and the time limit (five
//        times as long). `single`: takes one part at a time, or its parts lean
//        on each other; `key`: how a part is named, `only` if not said; `ways`:
//        runs with arguments of their own, [seconds, ...arguments]; with `s` a
//        bot has a run from end to end; `place`: a check of a place, it writes
//        no report; `fresh`: it needs a page that nobody has played on (the others
//        play one after another on a shared one, tools/many.mjs); `last`: it puts
//        functions of its own into the page, nobody plays there after it.
// Nothing waits for this table: a bot without a line is played whole, a part
// that is gone is left out, and check.mjs names both. A bot that is not in this
// branch yet is left out.

export const EVERY = [
  'route:walk', // the first: the start of the day, out of the flat, down by the lift, to the ship
  'route-map:home', 'route-hands:pack', 'route-touch:canteen', 'route-forge:fit', 'route-gunkit:fold', 'route-cargo:yard', 'route-labour:planter', 'route-shops:sell', 'route-stores:city',
  'route-law:hush', 'route-watch:court', 'route-caught:office', 'raid-road:help', 'route-trade:water', 'route-shift:shift', 'route-pump:valve', 'route-locks:hand',
  'route-aboard:galley', 'route-ship:start', 'route-near:sound', 'wrist-check:pages', 'route-fight:death', 'route-work:freight', 'route-diag:free', 'jumps',
];

/** Of these the demo tests do the same in a tenth of the time (out-of-flat, to-the-seat, take-contract, crate-into-ship, loader, truck-goes): where they are, these play when their own place is touched, and in `full`. */
export const LIKE_DEMO = ['route:walk', 'route-trade:water', 'route-work:freight'];

/** What the page of the game is made of, and the bots; the rest of the core is the greybox's. */
export const GAME = /^apps\/mvp\/(?:src|models|vehicles|tools)\/.*(?<!\.(?:md|py))$|^apps\/mvp\/(?:index\.html|package)|^crates\/cascade-core\/(?:src\/(?:mvp|split|lib)|data\/)|^crates\/cascade-web\/src\/(?:mvp|lib)|^Cargo\./;
/** The grey page of the first day and its core: a closed stage, played only when touched. */
export const GREYBOX = /^apps\/greybox\/.*\.(?:m?js|html)$|^crates\/cascade-(?:core|web)\/src\/(?!mvp)[^/]+\.rs$/;

const re = (page, core, more) => new RegExp(['^apps/mvp/src/(?:' + page + ')', core && '^crates/cascade-(?:core|web)/(?:src/mvp/(?:' + core + ')|data/mvp-(?:' + core.replace(/region\//g, '') + ')\\.json)', more].filter(Boolean).join('|'));

export const AREAS = [
  {id: 'hands', files: re('region/(?:hands|things|rest|carry)', 'region/(?:hands|toss)'), quick: ['route-hands:pack,box'], bots: ['route-hands', 'route-gunkit:fold']},
  {id: 'everyday things', files: re('region/(?:daily|lean|seats|vending|seen|lamp)', 'region/(?:daily|machines)'), quick: ['route-touch:canteen,note'], bots: ['route-touch', 'route-seats']},
  {id: 'life aboard', files: re('region/aboard', 'hab'), quick: ['route-aboard:galley'], bots: ['route-aboard']},
  {id: 'bench and range', files: re('region/forge', 'region/forge'), quick: ['route-forge:fit,module'], bots: ['route-forge', 'story-forge']},
  {id: 'weapons', files: re('region/arms', 'region/arms'), quick: ['route-arms:armoury', 'route-gunkit:fold'], bots: ['route-arms', 'route-gunkit', 'route-hands:pack']},
  {id: 'broken units', files: re('region/nodes', 'region/nodes', '^apps/mvp/vehicles/'), quick: ['check-nodes', 'route-diag:free,order'], bots: ['check-nodes', 'route-diag', 'story-convoy']},
  {id: 'repair by the program and by hand', files: re('region/(?:diag|cabin)', 'region/(?:diag|cabin)'), quick: ['route-diag:free'], bots: ['route-diag', 'check-nodes']},
  {id: 'the box of spares', files: re('region/(?:bay|diag-look/bay|hands/bed)', 'region/bay|data/mvp-diag'), quick: ['route-diag:bay'], bots: ['route-diag:bay,free', 'route-hands:bed']},
  {id: 'what a death leaves', files: re('region/(?:fell|hands/ray)|work/fight', 'region/fell|mvp/fight'), quick: ['route-fell:half', 'route-fight:death'], bots: ['route-fell', 'route-fight:death', 'route-caught:stash']},
  {id: 'the repairman on call', files: re('region/(?:aid|walker)|wrist/apps/ships', 'region/aid|data/mvp-aid'), quick: ['route-aid:shelf'], bots: ['route-aid', 'route-diag:free']},
  {id: 'repairs on the road', files: re('region/(?:calls|walker|net/board)', 'region/(?:calls|net)|data/mvp-calls'), quick: ['route-calls:job,road'], bots: ['route-calls', 'route-aid:call']},
  {id: "a stranger's vehicle", files: re('region/(?:vehicles|walker|cars/dash)', 'region/(?:vehicle|oust)'), quick: ['route-truck:wait,fuse,oust'], bots: ['route-truck']},
  {id: 'the navigator in the cab', files: re('region/cars/(?:nav|dash|second)|wrist/map/route', 'region/voice'), quick: ['route-nav:finger,second'], bots: ['route-nav']},
  {id: 'the day of the helper', files: re('region/helper|region/diag/lid', 'region/helper|data/mvp-helper'), quick: ['route-helper:clean,cab'], bots: ['route-helper']},
  {id: 'folding and the small bench', files: re('region/gunkit', 'region/gunkit'), quick: ['route-gunkit'], bots: ['route-gunkit', 'route-arms:make']},
  {id: 'shops', files: re('region/shops', 'region/shops'), quick: ['route-shops:sell'], bots: ['route-shops', 'route-arms:market']},
  {id: 'own stores', files: re('region/stores', 'region/stores?'), quick: ['route-stores:city'], bots: ['route-stores', 'route-hands:locker']},
  {id: 'containers', files: re('region/(?:tare|net/(?:crates|piles))', 'region/tare'), quick: ['route-cargo:yard'], bots: ['route-cargo']},
  {id: 'work at machines', files: re('region/(?:labour|machine)', 'region/labour'), quick: ['route-labour:planter'], bots: ['route-labour', 'story-forge']},
  {id: 'law', files: re('region/law', 'region/law'), quick: ['route-law:hush,desk'], bots: ['route-law', 'route-amends', 'story-prison:led']},
  {id: 'what a place sees', files: re('region/watch', 'region/watch'), quick: ['route-watch:court'], bots: ['route-watch', 'route-law:hush,shoot', 'route-arms:raid']},
  {id: 'prison', files: re('region/prison', 'region/prison'), quick: ['route-caught:office'], bots: ['route-caught', 'story-prison', 'route-labour:prison']},
  {id: 'network and trade', files: re('region/net', 'region/net'), quick: ['route-trade:water'], bots: ['route-trade', 'story-water']},
  {id: 'squads', files: re('region/squads', 'region/squads|guard'), quick: ['raid-road:help'], bots: ['raid-road', 'story-convoy', 'route-arms:raid']},
  {id: 'vehicles and roads', files: re('region/(?:cars|vehicle|roads|ground|dust)', 'region/(?:vehicle|roads)'), quick: ['route-hands:bed'], bots: ['route-town', 'route-ore', 'route-trade', 'route-law:theft,run', 'raid-road:help', 'route-hands:bed', 'route-watch:yard']},
  {id: 'sorting shift', files: re('region/(?:shift|sorter)', 'region/shift'), quick: ['route-shift:shift'], bots: ['route-shift', 'story-shift']},
  {id: 'pump', files: re('region/pump'), quick: ['route-pump:valve'], bots: ['route-pump', 'story-water']},
  {id: 'chambers and air', files: re('region/(?:locks|air|walls)', 'region/locks'), quick: ['route-locks:hand'], bots: ['route-locks', 'route-caught:shaft']},
  {id: 'world without the player', files: re('world-screen|region/crew', 'chronicle|region/life', '^crates/cascade-core/data/mvp-(?:life|lanes)\\.json$'), quick: ['route-world'], bots: ['route-world']},
  {id: 'stories', files: re('region/story|start\\.mjs', 'region/story|stories'), quick: ['route-pump:valve'], bots: ['story-water', 'story-forge', 'story-convoy', 'story-prison', 'story-shift']},
  {id: 'people', files: re('region/folk|people\\.mjs', 'region/folk'), quick: ['route-touch:dice'], bots: ['route-touch', 'route-caught:hall', 'route-watch:yard', 'story-shift']},
  {id: 'wristband and map', files: re('wrist/|nav\\.mjs|holo\\.mjs|ui/'), quick: ['wrist-check:pages', 'route-map:home'], bots: ['wrist-check', 'route-map']},
  {id: 'flight and cockpit', files: re('cockpit/|mfd\\.mjs|ship\\.mjs|game/autopilot', 'flight|near|impact|systems|atc|assist|beacons|quantum|lanes'), quick: ['route-ship:rest,start'], bots: ['route-ship', 'route-near:sound,decoupled,help,feel,pads-loaded-boost', 'route', 'route-fight:pirate']},
  // Nearly every bot walks with it: the ones that walk far and among things.
  {id: "the robot's legs", files: re('game/(?:autopilot|detour)|region/folk/way'), quick: ['route-forge:stand,range', 'route:walk', 'route-map:home'], bots: ['route-forge', 'route-map', 'route-town', 'route-ore', 'route-stores', 'route-shops', 'route-cargo:yard', 'route-hands', 'route-labour', 'route-pump:valve', 'route-locks:town,hand,curtains', 'raid-road', 'route-watch:yard']},
  {id: 'professions', files: re('work/|belt\\.mjs|depot\\.mjs|devices\\.mjs', 'economy|rocks|pirate|fight'), quick: ['route-ship:hands,shots'], bots: ['route-work:freight,mining,risk', 'route-fight', 'route-ship']},
  {id: 'city, ring and train', files: re('lorville|home\\.mjs|line|ring|tram|weld\\.mjs'), quick: ['route:walk', 'route-map:home,gate'], bots: ['route-map', 'train-ride', 'route-showcase', 'route-seats:train', 'route']},
  {id: 'places', files: re('places\\.mjs|kit\\.mjs|region/(?:looks?|places|pieces|halls|parts|screens)|outpost\\.mjs|dock\\.mjs|masses\\.mjs', 'places|region/geo|terrain', '^apps/mvp/(?:models/[\\w-]+\\.json|tools/region/)|^crates/cascade-core/data/mvp-region'), quick: ['jumps'], bots: ['jumps', 'check-bodies', 'check-seen', 'check-plates', 'gen-furniture', 'route-seats', 'route-town', 'route-ore', 'route-fight:outpost', 'route-forge:arrive,range,stand', 'route-near:pads-loaded-boost', 'route-ship:help']},
  // Nothing of it can be seen or heard in Node: the page must still open. The look itself needs a browser (ADR 0065).
  {id: 'picture and sound', files: re('audio/|sound\\.mjs|sky\\.mjs|planet\\.mjs|regolith|soup\\.mjs|game/(?:air|haze|lamp-loop|lights|looks|prepare|shadows)|region/(?:machine-sounds|place-sounds|slim)', null, '^apps/mvp/models/.*\\.(?:glb|bin|webp)$'), quick: ['route-map:home'], bots: ['jumps']},
];

/** Checks without a page: a script that fails by its exit code. With `quick` it goes after every change, else before a push. */
export const SCRIPTS = [
  {id: 'locks', file: 'apps/mvp/tools/gen-locks.mjs', args: ['--check'], files: /^crates\/cascade-core\/data\/|^apps\/mvp\/(?:tools\/(?:region|gen-)|models\/.*\.json$)/},
  {id: 'air', file: 'apps/mvp/tools/check-air.mjs', files: /^crates\/cascade-core\/data\/|^apps\/mvp\/(?:tools\/(?:region|gen-)|models\/.*\.json$)/},
  {id: 'city-flow', file: 'apps/mvp/blueprint/city/flow-check.mjs', files: /^apps\/mvp\/blueprint\/city\//, quick: true},
];

export const OPEN = 9;
export const BOTS = {
  'check-bodies': {s: 80, place: true},
  'check-nodes': {s: 5, place: true},
  'check-plates': {s: 6, place: true},
  'check-seen': {s: 9, place: true},
  'gen-furniture': {s: 1, place: true, args: ['--check']},
  jumps: {s: 37},
  'raid-road': {parts: {help: 17, rob: 20}, key: 'side'},
  route: {s: 38, ways: {walk: [20, '--until=walk-to-ship']}},
  'route-aboard': {parts: {tank: 4, locker: 3, galley: 8, clamps: 3, bunk: 2, lean: 3, suits: 10, flight: 8}},
  'route-amends': {parts: {garage: 1, desk: 3, wrist: 3, board: 17}},
  'route-arms': {parts: {raid: 25, lane: 9, market: 7, throw: 11, armoury: 13, make: 17}},
  'route-cargo': {parts: {gun: 4, hand: 8, yard: 15, give: 11, hard: 6, seal: 4, charge: 4, rack: 33, jobs: 140, bag: 117, cold: 115}},
  'route-caught': {parts: {showers: 28, office: 30, hall: 38, yard: 38, day: 52, road: 54, stash: 64, shaft: 67, patrol: 106}},
  'route-diag': {parts: {drive: 24, cab: 4, mouse: 12, free: 8, order: 14, walk: 8, car: 14, bay: 6, reach: 60, each: 225}},
  'route-fight': {parts: {death: 5, pirate: 11, outpost: 20}, single: true},
  'route-forge': {parts: {texts: 3, stand: 5, range: 9, bench: 16, pistol: 4, fit: 4, arrive: 19, ship: 4, weapon: 10, module: 17}},
  'route-aid': {parts: {call: 55, shelf: 4}},
  'route-truck': {parts: {wait: 20, fuse: 30, oust: 12, armed: 8, own: 12}},
  'route-nav': {parts: {way: 45, names: 92, finger: 2, second: 25, any: 72}},
  'route-fell': {parts: {whole: 61, half: 7}},
  'route-calls': {parts: {job: 12, road: 14, wrong: 19, talk: 5, whole: 70, ready: 34}, single: true},
  'route-helper': {parts: {clean: 26, mistake: 35, cab: 18, cabday: 26, again: 18, early: 18, wrong: 20, half: 22, board: 20}},
  'route-gunkit': {parts: {fold: 5, bench: 14}},
  'route-hands': {parts: {story: 9, pack: 2, locker: 3, tap: 4, box: 6, aside: 3, crate: 10, bed: 15}},
  'route-labour': {parts: {planter: 4, careless: 5, stand: 5, prison: 6, press: 4, norm: 14, chain: 23}, single: true},
  'route-law': {parts: {hush: 5, desk: 3, shoot: 5, run: 23, foot: 38, theft: 57}, ways: {story: [81, '--from=story']}},
  'route-locks': {parts: {town: 1, hand: 5, curtains: 7, all: 61}},
  'route-map': {parts: {others: 3, home: 9, space: 1, moon: 1, away: 6, gate: 16}, fresh: true},
  'route-near': {parts: {sound: 3, decoupled: 3, help: 10, feel: 19, 'pads-empty': 98, 'pads-empty-boost': 98, 'pads-loaded': 98, 'pads-loaded-boost': 98}},
  'route-ore': {s: 43},
  'route-pump': {parts: {bypass: 6, paid: 9, filter: 21, valve: 20, coupling: 22}, single: true},
  'route-seats': {parts: {train: 13, machines: 63, places: 150}},
  'route-shift': {parts: {again: 1, prize: 5, ride: 4, shift: 25}, single: true},
  'route-ship': {parts: {start: 1, corridor: 6, help: 5, hands: 4, shots: 5, struck: 5, rest: 13}, fresh: true},
  'route-shops': {parts: {city: 38, station: 20, ring: 10, theft: 9, sell: 6}},
  'route-showcase': {s: 55},
  'route-stores': {parts: {hub: 59, city: 12}},
  'route-touch': {parts: {seats: 117, note: 2, wash: 6, canteen: 9, plant: 4, radio: 2, bell: 2, drawer: 2, dice: 5, fire: 5, knock: 5, lean: 18, beds: 37}},
  'route-town': {s: 18},
  'route-trade': {parts: {trade: 36, water: 42}, single: true},
  'route-watch': {parts: {court: 13, aim: 8, station: 8, post: 7, frame: 6, round: 17, prison: 7, blind: 12, gate: 4, yard: 25}},
  'route-work': {s: 239, ways: {freight: [50, '--until=freight'], mining: [50, '--from=mining', '--until=mining'], risk: [50, '--from=risk']}},
  'route-world': {s: 70},
  'story-convoy': {parts: {driver: 82, gunner: 94}, key: 'seat', ways: {mend: [8, '--from=mend']}},
  'story-forge': {s: 158},
  'story-prison': {parts: {led: 39, serve: 68, escape: 90, again: 98, parts: 95}, key: 'way'},
  'story-shift': {s: 39},
  'story-water': {s: 228},
  'train-ride': {s: 17},
  'wrist-check': {parts: {fov: 1, boards: 1, rate: 1, places: 6, towns: 7, steps: 14, pages: 15}, last: true},
};
