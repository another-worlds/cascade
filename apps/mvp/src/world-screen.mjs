// The debugger's screen «Мир» (development only, behind ?debug, ADR 0038):
// how the world lives by itself. On the left what goes on now and the
// chronicle with causes (crates/cascade-core/src/mvp/chronicle.rs), in the
// middle the four ports with their boats over the district with its trucks, on
// the right the stores, the prices and the trips. A click on an event shows its
// chain from the first cause to the last trace, «Перейти» puts the body there.
//
// The world does not stop while it is open. «+5 мин» lets it live on faster:
// the core steps it as usual (`debug_run`), nothing is skipped.
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const W = 1880, H = 1030;
const C = {bg: '#0a1013', panel: '#10191d', line: '#223138', text: '#e4ecef', dim: '#8299a3', bad: '#ff6b57', warn: '#f0b45a', good: '#58c9a0', hot: '#2c6a7e', road: '#33464e', blue: '#6fb7e8'};
const GOODS = ['water', 'food', 'meds', 'metal', 'alloy', 'parts', 'cells', 'modules', 'ammo', 'ice', 'ore_fe', 'ore_ti', 'ore_cu', 'ore_li', 'crystal'];
/** The heads of the columns, short enough for them. */
const HEAD = {water: 'вода', food: 'еда', meds: 'мед', metal: 'мет', alloy: 'сплав', parts: 'дет', cells: 'бат', modules: 'мод', ammo: 'зар', ice: 'лёд', ore_fe: 'желез', ore_ti: 'титан', ore_cu: 'медь', ore_li: 'соль', crystal: 'крист'};
/** What a kind of event is to the eye: a colour and a sign. */
const KIND = {
  broke: [C.bad, '✕'], stands: [C.bad, '■'], short: [C.warn, '▼'], stuck: [C.warn, '!'], robbed: [C.bad, '⚑'], ambush: [C.bad, '⚑'], lost: [C.bad, '✕'],
  taken: [C.bad, '⚑'], slow: [C.warn, '▼'], hunger: [C.warn, '▼'], waits: [C.warn, '…'], stays: [C.warn, '…'], fight: [C.bad, '⚔'], march: [C.warn, '→'], beaten: [C.bad, '⚔'],
  enough: [C.good, '▲'], runs: [C.good, '►'], fixed: [C.good, '✓'], freed: [C.good, '✓'], goes: [C.good, '►'], saved: [C.good, '✓'], fast: [C.good, '▲'], fed: [C.good, '▲'],
  crew: [C.blue, '⚒'], sells: [C.blue, '⇄'], asks: [C.blue, '✉'], landed: [C.dim, '·'], leaves: [C.dim, '·'], full: [C.dim, '■'],
};
/** Where one stands at a node to see what it lives by: [spot or terminal], by good, else the first. */
const VIEW = {
  settlement: {any: {place: 'settlement', terminal: 'settlement_market'}, water: {place: 'hostel', x: 5.2, z: -4.2, look: [6.6, 1.15, -4.3]}},
  hub: {any: {place: 'hub', terminal: 'hub_market'}},
  icework: {any: {place: 'icework', x: -33.6, z: -12.6, look: [-37, 1.3, -18]}},
  smelter: {any: {place: 'smelter', spot: 'smelter_1', d: 4}, ore_ti: {place: 'smelter', spot: 'smelter_2', d: 4}},
  works: {any: {place: 'works', spot: 'works_press', d: 4}, ammo: {place: 'works', terminal: 'works_plant'}, modules: {place: 'works', terminal: 'works_plant'}},
  farm: {any: {place: 'farm', spot: 'farm_planter', d: 3}},
  camp: {any: {place: 'camp', terminal: 'camp_market'}},
  garrison: {any: {place: 'garrison', terminal: 'garrison_jobs'}},
  raiders: {any: {place: 'raiders', terminal: 'raiders_market'}},
};
const clock = (t) => { const s = Math.floor(Math.abs(t)); const p = (x) => String(x).padStart(2, '0'); return `${t < 0 ? '−' : ''}${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}`; };
const ago = (s) => (s < 60 ? 'меньше минуты' : s < 3600 ? `${Math.round(s / 60)} мин` : `${Math.floor(s / 3600)} ч ${Math.round(s / 60) % 60} мин`);

/** `travel(at, name)` puts the body there; `leave()` closes the menu and gives the pointer back to the game. */
export function createWorldScreen({core, region, places, travel, leave}) {
  const el = (tag, style = {}, text = null) => { const e = document.createElement(tag); Object.assign(e.style, style); if (text != null) e.textContent = text; return e; };
  const root = el('div', {position: 'fixed', left: '50%', top: '50%', width: `${W}px`, height: `${H}px`, boxSizing: 'border-box', padding: '16px 18px', background: C.bg, border: `1px solid ${C.line}`, borderRadius: '10px', color: C.text, fontFamily: FONT, fontSize: '15px', display: 'none', zIndex: 30});
  root.id = 'world-screen';
  const fit = () => { const k = Math.min(1, innerWidth / (W + 20), innerHeight / (H + 20)); root.style.transform = `translate(-50%, -50%) scale(${k})`; };
  addEventListener('resize', fit); fit();

  // ---- the head
  const head = el('div', {display: 'flex', alignItems: 'center', gap: '14px', height: '40px', marginBottom: '12px'});
  const title = el('div', {fontSize: '24px', fontWeight: '700'}, 'Мир');
  const about = el('div', {color: C.dim, flex: '1', fontSize: '16px'});
  const button = (text, run, id) => {
    const b = el('button', {font: `600 16px ${FONT}`, color: C.text, background: '#1a2a31', border: `1px solid ${C.line}`, borderRadius: '6px', padding: '8px 14px', cursor: 'pointer'}, text);
    b.dataset.do = id;
    b.addEventListener('click', () => { b.blur(); run(); });
    return b;
  };
  const speed = [['+5 мин', 300], ['+30 мин', 1800], ['+2 часа', 7200]].map(([t, s]) => button(t, () => run(s), `run-${s}`));
  head.append(title, about, el('span', {color: C.dim}, 'прожить быстрее:'), ...speed, button('Закрыть (Esc)', () => show(false), 'close'));

  const body = el('div', {display: 'grid', gridTemplateColumns: '600px 600px 1fr', gap: '14px', height: `${H - 90}px`});
  const panel = (extra = {}) => el('div', {background: C.panel, border: `1px solid ${C.line}`, borderRadius: '8px', padding: '10px 12px', boxSizing: 'border-box', overflow: 'hidden', ...extra});
  const h = (text) => el('div', {fontSize: '17px', fontWeight: '700', margin: '0 0 6px'}, text);

  // ---- left: now, the chronicle, the chain
  const left = el('div', {display: 'grid', gridTemplateRows: '268px 1fr 250px', gap: '12px', minHeight: '0'});
  const nowP = panel(), logP = panel({display: 'flex', flexDirection: 'column'}), chainP = panel({display: 'flex', flexDirection: 'column'});
  const nowL = el('div', {overflowY: 'auto', height: '222px'}), logL = el('div', {overflowY: 'auto', flex: '1'}), chainL = el('div', {overflowY: 'auto', flex: '1'});
  const tripsBox = el('input'); tripsBox.type = 'checkbox';
  const logHead = el('div', {display: 'flex', justifyContent: 'space-between'});
  const lab = el('label', {color: C.dim, cursor: 'pointer'}); lab.append(tripsBox, ' и рейсы');
  logHead.append(h('Летопись'), lab);
  tripsBox.addEventListener('change', () => paintLog());
  const go = button('Перейти на место (Enter)', () => goTo(sel), 'go');
  const chainHead = el('div', {display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px'});
  chainHead.append(h('Из-за чего и к чему привело'), go);
  nowP.append(h('Идёт сейчас'), nowL); logP.append(logHead, logL); chainP.append(chainHead, chainL);
  left.append(nowP, logP, chainP);

  // ---- the middle: the map
  const midP = panel({padding: '0'});
  const MW = 598, MH = H - 92;
  const cv = el('canvas', {width: `${MW}px`, height: `${MH}px`, display: 'block'});
  const DPR = 2; cv.width = MW * DPR; cv.height = MH * DPR;
  const cx = cv.getContext('2d', {willReadFrequently: true});
  midP.append(cv);

  // ---- right: the stores and the trips
  const right = el('div', {display: 'grid', gridTemplateRows: 'auto 1fr', gap: '12px', minHeight: '0'});
  const storeP = panel(), tripP = panel({display: 'flex', flexDirection: 'column'});
  let mode = 'stock';
  const tabs = el('div', {display: 'flex', gap: '8px', alignItems: 'baseline'});
  const tab = (id, text) => { const t = el('div', {cursor: 'pointer', fontSize: '17px', fontWeight: '700', padding: '0 4px 4px'}, text); t.addEventListener('click', () => { mode = id; paintStores(); }); return t; };
  const tabEls = {stock: tab('stock', 'Склады'), price: tab('price', 'Цены')};
  tabs.append(tabEls.stock, tabEls.price, el('span', {color: C.dim, fontSize: '13px'}, 'красное: пусто, жёлтое: мало; у цен красное дороже обычного, зелёное дешевле'));
  const grid = el('div', {display: 'grid', gridTemplateColumns: `104px repeat(${GOODS.length}, 1fr)`, gap: '2px', fontSize: '13px'});
  storeP.append(tabs, grid);
  const tripL = el('div', {overflowY: 'auto', flex: '1', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '0 16px', alignContent: 'start'});
  tripP.append(h('Рейсы'), tripL);
  right.append(storeP, tripP);

  body.append(left, midP, right);
  root.append(head, body);
  document.body.appendChild(root);

  // ---- the data
  const data = region.data, goods = data.goods;
  const nodes = data.nodes, nodeOf = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const short = (g) => goods[g]?.short ?? g;
  let ch = {list: [], open: [], t: 0}, net = null, lanes = null, sel = null, busy = 0;
  const byId = new Map();
  function read() {
    ch = JSON.parse(core.chronicle(0));
    net = JSON.parse(core.region_state()).net;
    lanes = JSON.parse(core.lanes());
    byId.clear();
    for (const e of ch.list) byId.set(e.id, e);
    if (sel && !byId.has(sel)) sel = null;
  }
  const back = (id) => { const out = []; for (let e = byId.get(id); e && !out.includes(e) && out.length < 12; e = byId.get(e.why)) out.unshift(e); return out; };
  /** What came of it: the events that name it as the cause, and theirs. */
  function after(id, deep = 3) {
    const out = [];
    const step = (i, d) => { if (d > deep) return; for (const e of ch.list) if (e.why === i && e.kind !== 'landed' && out.length < 14 && !out.some((x) => x.e === e)) { out.push({e, d}); step(e.id, d + 1); } };
    step(id, 1);
    return out;
  }

  // ---- the lists
  function row(e, {dense = false, pad = 0, bold = false} = {}) {
    const [color, sign] = KIND[e.kind] ?? [C.dim, '·'];
    const r = el('div', {display: 'grid', gridTemplateColumns: '50px 18px 1fr', gap: '6px', padding: '3px 6px', paddingLeft: `${6 + pad * 18}px`, borderRadius: '4px', cursor: 'pointer', lineHeight: '19px', background: e.id === sel ? C.hot : 'transparent'});
    r.dataset.event = e.id;
    const text = el('div', dense ? {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'} : {});
    const who = el('b', {fontWeight: bold || e.weight > 1 ? '700' : '600'}, `${e.name}: `);
    text.append(who, e.text);
    if (e.people > 0 && ['broke', 'stands', 'short', 'slow'].includes(e.kind)) text.append(el('span', {color: C.dim}, ` · ${e.people} чел.`));
    r.append(el('span', {color: C.dim}, clock(e.t)), el('span', {color, textAlign: 'center'}, sign), text);
    r.addEventListener('click', () => { sel = e.id; paint(); });
    r.addEventListener('dblclick', () => goTo(e.id));
    return r;
  }
  function paintNow() {
    const list = ch.open.map((i) => byId.get(i)).filter((e) => e && e.weight > 0).sort((a, b) => b.weight - a.weight || b.t - a.t);
    nowL.replaceChildren(...list.map((e) => row(e, {dense: true})));
  }
  const shown = () => ch.list.filter((e) => e.weight > 0 || tripsBox.checked);
  function paintLog() { logL.replaceChildren(...shown().slice(-70).reverse().map((e) => row(e))); }
  function paintChain() {
    go.style.visibility = sel ? 'visible' : 'hidden';
    if (!sel) { chainL.replaceChildren(el('div', {color: C.dim}, 'Выберите событие в списке или место на карте.')); return; }
    const list = back(sel).map((e, i) => row(e, {pad: Math.min(i, 4), bold: e.id === sel}));
    const n = list.length;
    const then = after(sel).map((x) => row(x.e, {pad: Math.min(n - 1 + x.d, 6)}));
    chainL.replaceChildren(...list, ...then);
    if (!then.length) chainL.append(el('div', {color: C.dim, padding: '4px 6px'}, 'Дальше пока ничего: след ещё идёт или уже затух.'));
  }
  function paintHead() {
    const hour = ch.list.filter((e) => e.weight > 0 && e.t > ch.t - 3600).length;
    about.textContent = busy ? `мир живёт быстрее: осталось ${Math.ceil(busy / 60)} мин` : `время мира ${clock(ch.t)} · событий за час: ${hour} · самое долгое молчание: ${Math.round(ch.silence)} с`;
  }

  // ---- the stores
  const cell = (text, style) => el('div', {height: '27px', lineHeight: '27px', textAlign: 'center', borderRadius: '3px', overflow: 'hidden', whiteSpace: 'nowrap', ...style}, text);
  function paintStores() {
    for (const [k, t] of Object.entries(tabEls)) Object.assign(t.style, {color: k === mode ? C.text : C.dim, borderBottom: `2px solid ${k === mode ? C.good : 'transparent'}`});
    const out = [cell('', {})];
    for (const g of GOODS) { const c = cell(HEAD[g] ?? short(g), {color: C.dim, fontSize: '12px'}); c.title = goods[g]?.name ?? g; out.push(c); }
    const line = (name, of, node) => {
      const label = cell(name, {textAlign: 'left', textOverflow: 'ellipsis', fontWeight: '600'});
      out.push(label);
      for (const g of GOODS) {
        const cap = of.cap?.[g];
        if (!cap) { out.push(cell('', {background: '#0d1518'})); continue; }
        const have = of.stock[g] ?? 0, k = Math.min(1, have / cap), base = goods[g]?.base ?? 1;
        let c;
        if (mode === 'price') {
          const p = of.price?.[g] ?? null, d = p == null ? 0 : p / base - 1;
          c = cell(p == null ? '·' : String(p), {background: d > 0.12 ? `rgba(255,107,87,${Math.min(0.75, 0.15 + d)})` : d < -0.12 ? `rgba(88,201,160,${Math.min(0.6, 0.1 - d)})` : '#17242a'});
        } else {
          const tone = k < 0.12 ? '255,107,87' : k < 0.3 ? '240,180,90' : '72,150,170';
          c = cell(have >= 9.5 ? String(Math.round(have)) : have.toFixed(have < 0.05 ? 0 : 1).replace('.', ','), {background: `linear-gradient(90deg, rgba(${tone},0.55) ${Math.max(k * 100, k < 0.12 ? 100 : 6)}%, #17242a 0)`});
        }
        c.title = `${name}: ${goods[g]?.name ?? g}, ${have} из ${cap}`;
        if (node) { c.style.cursor = 'pointer'; c.addEventListener('click', () => { const e = [...ch.list].reverse().find((x) => x.place === node && x.good === g && x.weight > 0) ?? [...ch.list].reverse().find((x) => x.place === node && x.good === g); if (e) { sel = e.id; paint(); } }); }
        out.push(c);
      }
    };
    for (const n of nodes) if (net.nodes[n.id]) line(n.short, net.nodes[n.id], n.id);
    const gap = el('div', {gridColumn: '1 / -1', color: C.dim, padding: '6px 0 2px'}, 'Порты'); out.push(gap);
    for (const p of lanes.ports) line(p.short, p, p.id);
    grid.replaceChildren(...out);
  }

  // ---- the trips
  const PHASE = {rest: 'ждёт груз', come: 'идёт за грузом', load: 'грузится', fly: 'в пути', unload: 'разгружается'};
  const portShort = (id) => lanes.ports.find((p) => p.id === id)?.short ?? id;
  function paintTrips() {
    const mk = (name, what, state, color) => { const r = el('div', {display: 'grid', gridTemplateColumns: '76px 1fr', gap: '8px', lineHeight: '20px', padding: '2px 0', borderBottom: `1px solid ${C.line}`}); const b = el('div', {minWidth: '0'}); b.append(el('div', {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}, what), el('div', {color, fontSize: '13px'}, state)); r.append(el('b', {}, name), b); return r; };
    const a = net.trucks.map((t) => {
      const way = t.good ? `${nodeOf[t.from]?.short} → ${nodeOf[t.to]?.short}: ${short(t.good)} × ${t.units || t.all}` : `у «${nodeOf[t.node]?.short}», пустой`;
      const stuck = ch.list.findLast?.((e) => e.kind === 'stuck' && !e.over && e.at && Math.hypot(e.at[0] - t.x, e.at[1] - t.z) < 25);
      const st = stuck ? 'стоит на дороге' : ({drive: 'в пути', load: 'грузится', unload: 'разгружается', idle: 'ждёт', wait: 'ждёт', lost: 'потерян'}[t.state] ?? t.state);
      return mk(`${t.tank ? 'Цист.' : '«Вол»'} ${t.id.replace(/\D+/, '')}`, way, st, stuck || t.state === 'lost' ? C.bad : C.dim);
    });
    const b = lanes.boats.map((x) => mk(`«${x.name}»`, x.good ? `${portShort(x.from)} → ${portShort(x.to)}: ${short(x.good)} × ${x.n}` : `у порта ${portShort(x.at)}`, x.robbed ? 'ограблен, идёт пустой' : `${PHASE[x.phase]}${x.phase === 'fly' || x.phase === 'come' ? `, ещё ${ago(x.left_s)}` : ''}`, x.robbed ? C.bad : C.dim));
    const col = (list, name) => { const c = el('div'); c.append(el('div', {color: C.dim, marginBottom: '2px'}, name), ...list); return c; };
    tripL.replaceChildren(col(a, 'Округ'), col(b, 'Между портами'));
  }

  // ---- the map: the ports above, the district below
  const PORTS = {city: [96, 62], station: [300, 92], belt_station: [505, 62], settlement: [300, 208]};
  const xs = nodes.map((n) => n.pos[0]), zs = nodes.map((n) => n.pos[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const K = Math.min((MW - 120) / (x1 - x0), (MH - 350) / (z1 - z0));
  const px = ([x, z]) => [60 + (x - x0) * K + (MW - 120 - (x1 - x0) * K) / 2, 290 + (z - z0) * K];
  const where = (e) => (e.level === 'port' ? PORTS[e.place] : e.level === 'road' && e.at ? px(e.at) : nodeOf[e.place] ? px(nodeOf[e.place].pos) : null);
  function trouble(id, level) {
    const list = ch.open.map((i) => byId.get(i)).filter((e) => e && e.place === id && (e.level === 'port') === (level === 'port') && e.level !== 'road' && e.weight > 0);
    return list.sort((a, b) => ['broke', 'taken', 'stands', 'slow', 'short'].indexOf(a.kind) - ['broke', 'taken', 'stands', 'slow', 'short'].indexOf(b.kind));
  }
  function paintMap() {
    const t = (text, x, y, color = C.text, font = '600 14px', align = 'center') => { cx.font = `${font} ${FONT}`; cx.textAlign = align; cx.lineWidth = 3; cx.strokeStyle = C.panel; cx.strokeText(text, x, y); cx.fillStyle = color; cx.fillText(text, x, y); };
    const dot = (x, y, r, fill, stroke = null) => { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = fill; cx.fill(); if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = 2; cx.stroke(); } };
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.fillStyle = C.panel; cx.fillRect(0, 0, MW, MH);
    // the lanes and the boats
    for (const l of lanes.lanes) {
      const a = PORTS[l.a], b = PORTS[l.b]; if (!a || !b) continue;
      cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.lineWidth = 1.5; cx.strokeStyle = l.danger ? '#7a3a34' : C.road; cx.setLineDash([5, 5]); cx.stroke(); cx.setLineDash([]);
    }
    for (const b of lanes.boats) {
      const a = PORTS[b.at], c = PORTS[b.goal]; if (!a || !c || !['fly', 'come'].includes(b.phase)) continue;
      const k = 1 - b.left_s / Math.max(1, b.of_s);
      dot(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, 4, b.robbed ? C.bad : b.phase === 'come' ? C.dim : goods[b.good]?.color ?? C.text);
    }
    // the roads
    for (const r of data.roads) {
      const pts = r.pts ?? r.line ?? []; if (!pts.length || r.hidden) continue;
      cx.beginPath(); pts.forEach((p, i) => { const q = px(p); if (i) cx.lineTo(...q); else cx.moveTo(...q); });
      cx.lineWidth = r.class === 'main' ? 4 : 2.5; cx.strokeStyle = r.danger > 1 ? '#5b3a36' : C.road; cx.stroke();
    }
    // the settlement and its port are one place
    cx.beginPath(); cx.moveTo(...PORTS.settlement); cx.lineTo(...px(nodeOf.settlement.pos)); cx.lineWidth = 2; cx.strokeStyle = C.blue; cx.stroke();
    // the chain of the chosen event
    if (sel) {
      const links = [...back(sel).map((e) => [byId.get(e.why), e]), ...after(sel).map((x) => [byId.get(x.e.why), x.e])];
      for (const [a, b] of links) {
        const p = a && where(a), q = b && where(b); if (!p || !q || Math.hypot(p[0] - q[0], p[1] - q[1]) < 14) continue;
        const an = Math.atan2(q[1] - p[1], q[0] - p[0]), e = [q[0] - Math.cos(an) * 15, q[1] - Math.sin(an) * 15];
        cx.beginPath(); cx.moveTo(...p); cx.lineTo(...e); cx.lineWidth = 3; cx.strokeStyle = C.warn; cx.stroke();
        cx.beginPath(); cx.moveTo(...e); cx.lineTo(e[0] - 11 * Math.cos(an - 0.5), e[1] - 11 * Math.sin(an - 0.5)); cx.lineTo(e[0] - 11 * Math.cos(an + 0.5), e[1] - 11 * Math.sin(an + 0.5)); cx.fillStyle = C.warn; cx.fill();
      }
    }
    // the trucks
    for (const k of net.trucks) { if (!k.x && !k.z) continue; const [x, y] = px([k.x, k.z]); dot(x, y, 4, k.units ? goods[k.good]?.color ?? C.text : '#6d7f87', '#0a1013'); }
    // what goes on along the roads
    for (const i of ch.open) { const e = byId.get(i); if (e?.level !== 'road' || !e.at) continue; const [x, y] = px(e.at); const [c, s] = KIND[e.kind] ?? [C.warn, '!']; dot(x, y, 9, '#0a1013', c); t(s, x, y + 5, c, '700 14px'); }
    // the places
    const spot = (id, p, name, level) => {
      const list = trouble(id, level), worst = list[0];
      const c = !worst ? C.good : ['broke', 'taken', 'stands'].includes(worst.kind) ? C.bad : C.warn;
      if (level === 'port') { cx.fillStyle = '#0a1013'; cx.strokeStyle = c; cx.lineWidth = 2.5; cx.beginPath(); cx.roundRect(p[0] - 9, p[1] - 9, 18, 18, 4); cx.fill(); cx.stroke(); } else dot(p[0], p[1], 9, '#0a1013', c);
      if (sel && byId.get(sel)?.place === id && (byId.get(sel).level === 'port') === (level === 'port')) { cx.beginPath(); cx.arc(p[0], p[1], 15, 0, 7); cx.strokeStyle = C.text; cx.lineWidth = 2; cx.stroke(); }
      const up = level === 'port' && id !== 'settlement';
      t(name, p[0], p[1] + (up ? -18 : 26));
      const lack = [...new Set(list.filter((e) => ['short', 'stands'].includes(e.kind) && e.good).map((e) => short(e.good).toLowerCase()))].slice(0, 2);
      const word = list.some((e) => e.kind === 'broke') ? 'сломано' : list.some((e) => e.kind === 'taken') ? 'захвачен' : lack.length ? `нет: ${lack.join(', ')}` : '';
      if (word) t(word, p[0], p[1] + (up ? 24 : 41), c, '500 12px');
    };
    for (const n of nodes) spot(n.id, px(n.pos), n.short, 'node');
    for (const p of lanes.ports) if (PORTS[p.id]) spot(p.id, PORTS[p.id], p.name, 'port');
    // the signs
    const legend = [[C.good, 'живёт'], [C.warn, 'не хватает'], [C.bad, 'стоит, сломано, захвачено'], [C.text, 'точка: грузовик или лодка с грузом'], [C.dim, 'пустой'], [C.warn, '→ из-за чего, для выбранного события']];
    legend.forEach(([c, s], i) => { const x = 22 + (i % 2) * 260, y = MH - 62 + Math.floor(i / 2) * 22; if (i < 5) dot(x, y - 5, 5, i < 3 ? '#0a1013' : c, i < 3 ? c : null); t(s, x + (i < 5 ? 14 : -5), y, C.dim, '500 13px', 'left'); });
    t('Порты и лодки', 14, 22, C.dim, '600 13px', 'left'); t('Округ «Купол»', 14, 262, C.dim, '600 13px', 'left');
  }
  cv.addEventListener('click', (ev) => {
    const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * MW / r.width, y = (ev.clientY - r.top) * MH / r.height;
    const near = (p) => p && Math.hypot(p[0] - x, p[1] - y) < 20;
    const e = [...ch.open.map((i) => byId.get(i)).filter(Boolean), ...[...ch.list].reverse()].find((q) => q.weight > 0 && near(where(q)));
    if (e) { sel = e.id; paint(); }
  });

  function paint() { paintHead(); paintNow(); paintLog(); paintChain(); paintStores(); paintTrips(); paintMap(); }

  // ---- to the place
  /** Where the body stands to see an event: `at` of the debugger (src/debug.mjs, goTo). */
  function target(e) {
    if (e.level === 'road' && e.at) {
      const d = ['ambush', 'robbed', 'saved'].includes(e.kind) ? 95 : 16;
      // The truck has rolled on a little before it stood.
      const near = e.kind === 'stuck' && !e.over ? net.trucks.map((t) => [Math.hypot(t.x - e.at[0], t.z - e.at[1]), t]).sort((a, b) => a[0] - b[0])[0] : null;
      const at = near && near[0] < 160 ? [near[1].x, near[1].z] : e.at;
      return {xz: [at[0] + d * 0.7, at[1] + d * 0.7], look: at};
    }
    if (e.level === 'port') { const t = places[e.place]?.terminals?.find((x) => x.kind === 'contracts'); return t ? {place: e.place, terminal: t.id} : null; }
    // The fitter is at the third hatch: that one looks the other way.
    const pump = region.st.life?.pump;
    if (e.place === 'icework' && pump?.crew && pump.hatch === 2) return {place: 'icework', x: -41.6, z: -28.2, look: [-38.6, 1.3, -24.4]};
    const v = VIEW[e.place];
    if (v) return v[e.good] ?? v.any;
    const n = nodeOf[e.place];
    return n ? {xz: [n.gate[0] + 60, n.gate[1] + 60], look: n.pos} : null;
  }
  function goTo(id) {
    const e = byId.get(id), at = e && target(e);
    if (!at) return null;
    const r = travel(at, `world:${e.kind}:${e.place}`);
    show(false);
    leave();
    return r;
  }

  // ---- faster
  let timer = 0;
  function run(s) {
    if (busy) return;
    busy = s;
    const step = () => {
      const n = Math.min(60, busy);
      core.act(JSON.stringify({kind: 'debug_run', s: n}));
      busy -= n;
      read(); paint();
      if (busy > 0 && open) setTimeout(step, 0); else { busy = 0; region.refresh(); paintHead(); }
    };
    paintHead();
    setTimeout(step, 0);
  }

  let open = false;
  function show(v) {
    open = v;
    root.style.display = v ? '' : 'none';
    clearInterval(timer);
    if (v) { fit(); read(); paint(); timer = setInterval(() => { if (!busy) { read(); paint(); } }, 1000); }
  }
  return {
    root, show, run, goTo, target, travel,
    get open() { return open; },
    get busy() { return busy; },
    get selected() { return sel; },
    data: () => ch,
    select(id) { sel = id; if (open) paint(); return byId.get(id) ?? null; },
    /** Keys while it is open; true when used. */
    key(code) {
      if (code === 'Escape') { show(false); return true; }
      if (code === 'Enter' && sel) { goTo(sel); return true; }
      if (code === 'ArrowDown' || code === 'ArrowUp') {
        const list = shown().slice(-70).reverse(), i = list.findIndex((e) => e.id === sel);
        sel = list[Math.max(0, Math.min(list.length - 1, i + (code === 'ArrowDown' ? 1 : -1)))]?.id ?? null;
        paint();
        logL.querySelector(`[data-event="${sel}"]`)?.scrollIntoView({block: 'nearest'});
        return true;
      }
      return false;
    },
  };
}
