
const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
// ---------- links between parts: mount and feed by socket, the rest by cable ----------
const LINKS = {
  power: { name: 'питание', col: 0xd8452f, css: '#e0644a', r: .0026 },
  heat: { name: 'тепло', col: 0x3d8fd8, css: '#5aa8e8', r: .0034 },
  signal: { name: 'сигнал', col: 0xe6c440, css: '#f2c14e', r: .0015 },
};

// ---------- scales: the same rules, different units ----------
// hand: a person's weapon on the small bench. ship: a gun on the cradle, parts over 25 kg, all moved by the hoist.
const SC = {
  hand: {
    id: 'hand', u: 1, cal: [5.7, 9, 12.7], calM: [.002, .0075, .042], vInf: [1100, 620, 1150], Lc: [.14, .09, .32], P: [320, 240, 370],
    barrel: [.06, 1.1, .02], rails: [.3, 1.1, .05], stock: [.12, .36, .02], capU: 25e3, slugM: .02, emitU: 1.2, coolU: .22, heat0: 4, coilU: [400, 1200],
    rate: [45, 320, 700], torque: .9, spreadAt: 25, chamber: .035, railTau: .4, life: 8000, railLife: 160, size: ['малая', 'средняя', 'большая'],   // v4: a frame has a size class, not a role
  },
  ship: {
    id: 'ship', u: 4, cal: [20, 30, 40], calM: [.1, .36, .9], vInf: [1100, 1150, 1100], Lc: [.9, 1.3, 1.8], P: [300, 330, 380],
    barrel: [.8, 4.4, .1], rails: [1.2, 4.6, .2], stock: [0, 0, 0], capU: 4e6, slugM: 2, emitU: 150, coolU: 30, heat0: 600, coilU: [60e3, 200e3],
    rate: [30, 180, 600], torque: .6, spreadAt: 300, chamber: .3, railTau: 1.6, life: 12000, railLife: 120, size: ['S1', 'S2', 'S3'],
  },
};
const calName = (sc, i) => fmt(SC[sc].cal[i], SC[sc].cal[i] % 1 ? 1 : 0) + ' мм';

// ---------- standard modules: bought, Q500, snap in ----------
const STD = {
  mag57: { name: 'Магазин СТ-М5,7', scale: 'hand', slot: 'feed', cal: 0, cap: 30, kg: .2 },
  mag9: { name: 'Магазин СТ-М9', scale: 'hand', slot: 'feed', cal: 1, cap: 17, kg: .15 },
  mag127: { name: 'Магазин СТ-М12,7', scale: 'hand', slot: 'feed', cal: 2, cap: 5, kg: .35 },
  magS: { name: 'Кассета болванок СТ-КБ', scale: 'hand', slot: 'feed', slug: true, cap: 8, kg: .4 },
  cell: { name: 'Ячейка питания СТ-ЯП', scale: 'hand', slot: 'power', rate: 12, kg: .6 },
  cell2: { name: 'Ячейка питания СТ-ЯП2', scale: 'hand', slot: 'power', rate: 40, kg: 1.6 },
  scope: { name: 'Прицел СТ-4', scale: 'hand', slot: 'optic', zoom: 4, kg: .35 },
  scope8: { name: 'Прицел СТ-8', scale: 'hand', slot: 'optic', zoom: 8, kg: .7 },
  belt: { name: 'Патронный короб СТ-К', scale: 'ship', slot: 'feed', cal: -1, cap: 120, kg: 140 },
  cass: { name: 'Кассета болванок СТ-КБ3', scale: 'ship', slot: 'feed', slug: true, cap: 24, kg: 180 },
  cellS: { name: 'Ячейка питания СТ-ЯП3', scale: 'ship', slot: 'power', rate: 4000, kg: 90 },
  cellS2: { name: 'Ячейка питания СТ-ЯП4', scale: 'ship', slot: 'power', rate: 12000, kg: 220 },
  dir: { name: 'Директор наводки СТ-Д', scale: 'ship', slot: 'optic', zoom: 12, kg: 40 },
  // v4: the shroud is fitted last and takes its length and shape from what already stands in the frame (ТЗ 4.5)
  shroud: { name: 'Кожух СТ-К', scale: 'hand', slot: 'shroud', kg: .3 },
};
const STD_HAND = ['mag57', 'mag9', 'mag127', 'magS', 'cell', 'cell2', 'scope', 'scope8'], STD_SHIP = ['belt', 'cass', 'cellS', 'cellS2', 'dir'];

// ---------- housings: the frame decides which sockets exist and where ----------
// sockets: pos in housing space, the weapon points to -z; app = the direction a part comes in from.
const H_LAYOUT = {
  1: { dims: [.03, .045, .16], grip: [.045, .11], max: .26, trig: [.017, -.035, .022], so: {
    barrel: [0, .016, -.08, 0, 0, -1], action: [0, .036, -.01, 0, 1, 0], feed: [0, -.06, .045, 0, -1, 0], power: [0, -.024, -.05, 0, -1, 0],
    logic: [.017, -.002, .025, 1, 0, 0], optic: [0, .052, -.045, 0, 1, 0] } },
  2: { dims: [.045, .06, .44], grip: [.06, .12], max: .75, trig: [.025, -.045, .035], so: {
    barrel: [0, .02, -.22, 0, 0, -1], action: [0, .045, -.07, 0, 1, 0], feed: [0, -.03, -.06, 0, -1, 0], power: [0, -.03, .12, 0, -1, 0],
    cap: [0, -.03, -.17, 0, -1, 0], cool: [0, .03, -.16, 0, 1, 0], logic: [.0235, 0, .02, 1, 0, 0], optic: [0, .062, .03, 0, 1, 0], stock: [0, 0, .22, 0, 0, 1] } },
  3: { dims: [.06, .08, .72], grip: [.1, .13], max: 1.15, trig: [.032, -.055, .075], so: {
    barrel: [0, .025, -.36, 0, 0, -1], action: [0, .055, -.12, 0, 1, 0], feed: [0, -.04, -.13, 0, -1, 0], power: [0, -.04, .2, 0, -1, 0],
    cap: [0, -.04, -.29, 0, -1, 0], aux: [0, -.04, -.01, 0, -1, 0], cool: [0, .04, -.27, 0, 1, 0], logic: [.031, 0, .03, 1, 0, 0],
    optic: [0, .082, .02, 0, 1, 0], stock: [0, 0, .36, 0, 0, 1] } },
};
const SHIP_K = { 1: 3.2, 2: 3.9, 3: 4.6 };
const SOCK = {
  barrel: { name: 'гнездо ствола', acc: ['barrel', 'emitter', 'rails'] }, action: { name: 'гнездо затвора', acc: ['action'] },
  feed: { name: 'гнездо подачи', acc: ['feed'] }, power: { name: 'гнездо питания', acc: ['power'] }, cap: { name: 'гнездо накопителя', acc: ['cap'] },
  aux: { name: 'нижнее гнездо', acc: ['cap', 'cooler'] }, cool: { name: 'гнездо радиатора', acc: ['cooler'] }, logic: { name: 'гнездо платы', acc: ['logic'] },
  optic: { name: 'гнездо прицела', acc: ['optic'] }, stock: { name: 'гнездо приклада', acc: ['stock'] }, muzzle: { name: 'дульное гнездо', acc: ['brake', 'coil', 'lens'] },
  shroud: { name: 'гнездо кожуха', acc: ['shroud'] },
};
function housingDef(scale, size) {
  if (scale === 'hand') { const L = H_LAYOUT[size]; return { k: 1, dims: L.dims, grip: L.grip, max: L.max, trig: L.trig, so: Object.assign({}, L.so, { shroud: [0, L.dims[1] / 2, 0, 0, 1, 0] }) }; }
  const L = H_LAYOUT[3], k = SHIP_K[size], so = {};
  for (const id in L.so) if (id !== 'stock') { const s = L.so[id]; so[id] = [s[0] * k, s[1] * k, s[2] * k, s[3], s[4], s[5]]; }
  return { k, dims: L.dims.map(v => v * k), grip: null, max: SC.ship.barrel[1], trig: L.trig.map(v => v * k), so };
}

// ---------- made parts ----------
// p = params. Every type knows its name, mass, machine time, geometry, screws, ports and what socket it sits in.
const TYPES = {
  housing: { name: 'Рама', slot: null, params: [{ k: 'size', name: 'Размер', opts: [1, 2, 3] }], unlock: 1 },
  barrel: { name: 'Ствол', slot: 'barrel', params: [{ k: 'cal', name: 'Калибр', opts: [0, 1, 2] }, { k: 'len', name: 'Длина', range: 'barrel' }], unlock: 3 },
  action: { name: 'Затвор', slot: 'action', params: [{ k: 'kind', name: 'Тип', opts: [0, 1, 2] }], unlock: 3 },
  brake: { name: 'Дульный тормоз', slot: 'muzzle', params: [{ k: 'ports', name: 'Окна', min: 2, max: 6, step: 1 }], unlock: 4 },
  stock: { name: 'Приклад', slot: 'stock', params: [{ k: 'len', name: 'Длина', range: 'stock' }], unlock: 4 },
  emitter: { name: 'Эмиттер', slot: 'barrel', params: [{ k: 'turns', name: 'Витков', min: 2, max: 8, step: 1 }], unlock: 5 },
  cooler: { name: 'Радиатор', slot: 'cooler', params: [{ k: 'fins', name: 'Рёбер', min: 2, max: 10, step: 1 }], unlock: 5 },
  lens: { name: 'Фокусер', slot: 'muzzle', params: [], unlock: 5 },
  logic: { name: 'Плата управления', slot: 'logic', params: [], unlock: 5 },
  cap: { name: 'Конденсатор', slot: 'cap', params: [{ k: 'size', name: 'Секций', min: 1, max: 6, step: 1 }], unlock: 6 },
  rails: { name: 'Рельсы', slot: 'barrel', params: [{ k: 'len', name: 'Длина', range: 'rails' }], unlock: 6 },
  coil: { name: 'Катушка-ускоритель', slot: 'muzzle', params: [{ k: 'turns', name: 'Витков', min: 2, max: 6, step: 1 }], unlock: 9 },
};
const ACTION_NAMES = ['ручной', 'полуавтомат', 'автомат'];
function optLabel(type, k, v, scale) {
  if (type === 'housing') return SC[scale].size[v - 1];
  if (k === 'cal') return calName(scale, v);
  if (k === 'kind') return ACTION_NAMES[v];
  return String(v);
}
function paramRange(type, prm, scale) {
  if (prm.range) { const r = SC[scale][prm.range]; return { min: r[0], max: r[1], step: r[2] }; }
  return { min: prm.min, max: prm.max, step: prm.step };
}
function defaultParams(type, scale) {
  const p = {};
  for (const prm of TYPES[type].params) { if (prm.opts) p[prm.k] = prm.opts[type === 'housing' ? 0 : 1] ; else { const r = paramRange(type, prm, scale); p[prm.k] = prm.range === 'barrel' ? (scale === 'hand' ? .12 : 2.6) : prm.range === 'rails' ? (scale === 'hand' ? .8 : 3.4) : prm.range === 'stock' ? .28 : Math.round((r.min + r.max) / 2); } }
  if (type === 'barrel') p.cal = 1; if (type === 'action') p.kind = 1;
  return p;
}
function partName(type, p, scale) {
  const len = v => scale === 'hand' ? Math.round(v * 100) + ' см' : fmt(v, 1) + ' м';
  switch (type) {
    case 'housing': return scale === 'hand' ? `Рама Р-${p.size}, ${SC.hand.size[p.size - 1]}` : `Лафет ${SC.ship.size[p.size - 1]}`;
    case 'barrel': return `Ствол ${calName(scale, p.cal)}, ${len(p.len)}`;
    case 'action': return `Затвор ${ACTION_NAMES[p.kind]}`;
    case 'emitter': return `Эмиттер, ${p.turns} витк${p.turns < 5 ? 'а' : 'ов'}`;
    case 'rails': return `Рельсы ${len(p.len)}`;
    case 'cap': return `Конденсатор ${fmtE(capEnergy({ type: 'cap', p, mat: 'copper', q: 500 }, scale))}`;
    case 'cooler': return `Радиатор, ${p.fins} рёбер`;
    case 'logic': return 'Плата управления';
    case 'stock': return `Приклад ${len(p.len)}`;
    case 'brake': return `Дульный тормоз, ${p.ports} окна`;
    case 'coil': return `Катушка-ускоритель, ${p.turns} витк${p.turns < 5 ? 'а' : 'ов'}`;
    case 'lens': return 'Фокусер луча';
  }
  return TYPES[type].name;
}
function partKg(type, p, mat, scale) {
  const rho = MATS[mat].rho, s = scale === 'ship';
  switch (type) {
    case 'housing': return (s ? [14, 24, 38][p.size - 1] : [.08, .25, .55][p.size - 1]) * rho;
    case 'barrel': { const c = SC[scale].cal[p.cal] / 1000, ro = c * 1.2, ri = c / 2; return Math.PI * (ro * ro - ri * ri) * p.len * rho * 1000 + (s ? 30 : .04) * rho / 7.8; }
    case 'action': return (s ? 7 : .03) * rho * [.8, 1, 1.25][p.kind];
    case 'emitter': return (s ? 1.3 : .02) * p.turns * rho;
    case 'rails': return (s ? 5.8e-3 : 3.64e-4) * p.len * rho * 1000;
    case 'cap': return (s ? 60 : .45) * p.size * (rho / 8.9);
    case 'cooler': return (s ? 6 : .009) * p.fins * rho;
    case 'logic': return s ? 4 : .08;
    case 'stock': return p.len * rho * .9;
    case 'brake': return (s ? 3 : .008) * (2 + p.ports) * rho / 7.8;
    case 'coil': return (s ? 4 : .022) * p.turns * rho / 8.9;
    case 'lens': return s ? 6 : .08;
  }
  return 1;
}
function machineTime(type, p, scale) {
  const base = { housing: 5, barrel: 4, action: 4, emitter: 5, rails: 5, cap: 4, cooler: 3, logic: 4, stock: 3, brake: 3, coil: 4, lens: 3 }[type] || 4;
  let t = base + (type === 'barrel' || type === 'rails' ? p.len / SC[scale].barrel[1] * 4 : 0) + (type === 'housing' ? p.size : 0);
  return Math.round(t * (scale === 'ship' ? 1.6 : 1));
}
function matNote(type, mat) {
  // honest words about a material choice, shown on the machine panel before the cut
  const M_ = MATS[mat];
  if (['barrel', 'action'].includes(type)) return mat === 'comp' || mat === 'copper' ? `${M_.name} держит ${M_.strength} МПа: давление выстрела её разорвёт на пробе.` : `${M_.name} держит ${M_.strength} МПа × качество.`;
  if (type === 'emitter' || type === 'coil') return M_.cond === 0 ? `${M_.name} не проводит ток: обмотка не заработает.` : `Проводимость ${fmt(M_.cond * 100)}% от меди.`;
  if (type === 'rails') return M_.cond === 0 ? `${M_.name} не проводит ток: рельсы не заработают.` : `Проводимость ${fmt(M_.cond * 100)}%, износостойкость ×${fmt(M_.wear, 1)}, прочность ${M_.strength} МПа.`;
  if (type === 'cooler') return `Теплопроводность ${fmt(M_.heat * 100)}% от меди.`;
  if (type === 'housing' || type === 'stock') return `Плотность ${fmt(M_.rho, 1)} г/см³: от неё зависит масса и баланс.`;
  if (type === 'lens') return mat === 'ceram' ? 'Керамика с оптическим окном: подходит.' : 'Нужна керамика: из этого материала окно мутное, луч рассеется.';
  if (type === 'cap') return mat === 'ceram' ? 'Керамический диэлектрик: на 15% больше энергии.' : mat === 'copper' ? 'Медные обкладки: базовая ёмкость.' : 'Слабый диэлектрик: ёмкость ниже.';
  return '';
}

// ---------- geometry ----------
// specs: ['b', w,h,d, x,y,z, mat?] box; ['c', r,len, x,y,z, axis, mat?] cylinder; ['t', R,r, x,y,z, axis, mat?] torus. Units are metres.
function partGeo(type, p, scale, std) {
  const u = SC[scale].u, g = [];
  if (std) {
    const d = STD[std];
    if (d.slot === 'feed') { const h = (d.slug ? .09 : .05 + Math.min(d.cap, 30) * .0018) * u * (scale === 'ship' ? .5 : 1); g.push(['b', .022 * u * (scale === 'ship' ? 2.4 : 1), h, .034 * u * (scale === 'ship' ? 2 : 1), 0, -h / 2, 0, 'std']); if (d.slug) g.push(['b', .024 * u, .008 * u, .036 * u, 0, -h * .2, 0, 'copper']); }
    else if (d.slot === 'shroud') { for (let i = 0; i < 3; i++) g.push(['b', .05, .009, .15 - i * .02, 0, .0045 + i * .011, 0, i === 1 ? 'black' : 'std']); }   // folded: three panel sets, it opens out on the frame
    else if (d.slot === 'power') { const big = std === 'cell2' || std === 'cellS2', w = (big ? .055 : .045) * u, h = (big ? .06 : .05) * u, l = (big ? .12 : .09) * u; g.push(['b', w, h, l, 0, -h / 2, 0, 'std'], ['b', w * .6, .004 * u, l * .25, 0, -h - .001 * u, -l * .2, 'lamp']); }
    else { const l = (std === 'scope8' ? .2 : .14) * u * (scale === 'ship' ? .9 : 1), r = (scale === 'ship' ? .05 : .013 * u); g.push(['c', r, l, 0, r + .012 * u, 0, 'z', 'black'], ['c', r * 1.3, .03 * u, 0, r + .012 * u, -l / 2, 'z', 'black'], ['b', .01 * u, .014 * u, .01 * u, 0, .007 * u, -l * .25, 'steel'], ['b', .01 * u, .014 * u, .01 * u, 0, .007 * u, l * .25, 'steel'], ['c', r * .9, .003 * u, 0, r + .012 * u, -l / 2 - .016 * u, 'z', 'glass']); }
    return g;
  }
  switch (type) {
    case 'housing': {
      const H = housingDef(scale, p.size), [w, h, l] = H.dims;
      g.push(['b', w, h, l, 0, 0, 0]);
      if (scale === 'hand') {
        g.push(['b', w * .9, H.grip[1], .038, 0, -h / 2 - H.grip[1] / 2 + .01, H.grip[0] + .008]);
        g.push(['t', .016, .0026, 0, -h / 2 - .014, H.grip[0] - .028, 'x', 'steel']);
        g.push(['b', .004, .016, .004, 0, -h / 2 - .008, H.grip[0] - .026, 'steel']);
        if (p.size > 1) { for (let i = 0; i < Math.round(l * 30); i++) g.push(['b', w * .55, .004, .006, 0, h / 2 + .002, -l * .35 + i * (l * .7) / Math.round(l * 30), 'steel']); }
      } else {
        g.push(['c', w * .45, h * 1.2, 0, -h * 1.1, l * .1, 'y', 'steel'], ['b', w * 1.6, h * .3, l * .5, 0, -h * 1.8, l * .1, 'steel']);
        g.push(['t', w * .5, w * .06, 0, -h * .5, l * .1, 'y', 'black']);
        for (const z of [-l * .3, l * .3]) g.push(['t', w * .12, w * .035, 0, h / 2 + w * .1, z, 'x', 'yellow']);
      }
      g.push(['b', w * 1.02, h * .14, l * .98, 0, -h * .2, 0, 'black']);
      return g;
    }
    case 'barrel': {
      const c = SC[scale].cal[p.cal] / 1000, ro = c * 1.2 + (scale === 'hand' ? .002 : .01), ch = Math.min(SC[scale].chamber, p.len * .35);
      g.push(['c', ro, p.len, 0, 0, -p.len / 2, 'z'], ['c', ro * 1.45, ch, 0, 0, -ch / 2, 'z'], ['t', ro * .82, ro * .16, 0, 0, -p.len, 'z', 'black']);
      return g;
    }
    case 'action': {
      const L = .07 * u, k = p.kind;
      g.push(['b', .026 * u, .026 * u, L, 0, 0, 0], ['c', .0035 * u, .022 * u, .02 * u, .002 * u, .014 * u, 'x', 'steel'], ['b', .008 * u, .008 * u, .008 * u, .032 * u, .002 * u, .014 * u, 'black']);
      if (k === 2) g.push(['c', .004 * u, .05 * u, 0, .017 * u, -.04 * u, 'z', 'steel']);
      if (k === 0) g.push(['c', .006 * u, .006 * u, .032 * u, .002 * u, .014 * u, 'x', 'black']);
      return g;
    }
    case 'emitter': {
      const len = emitterLen(p, scale);
      g.push(['c', .015 * u, len, 0, 0, -len / 2, 'z', 'steel']);
      for (let i = 0; i < p.turns; i++) g.push(['t', .019 * u, .0042 * u, 0, 0, -(.014 * u + i * (len - .028 * u) / Math.max(1, p.turns - 1)), 'z']);
      g.push(['c', .02 * u, .012 * u, 0, 0, -len + .006 * u, 'z', 'black'], ['c', .01 * u, .002 * u, 0, 0, -len - .001 * u, 'z', 'aper']);
      for (let i = 0; i < 8; i++) g.push(['b', .0016 * u, .01 * u, len * .4, (i - 3.5) * .0032 * u, .026 * u, -len * .3, 'black']);
      return g;
    }
    case 'rails': {
      const L = p.len;
      g.push(['b', .05 * u, .04 * u, .03 * u, 0, 0, -.015 * u, 'steel']);
      for (const x of [-.014, .014]) g.push(['b', .007 * u, .026 * u, L, x * u, 0, -L / 2]);
      g.push(['b', .018 * u, .018 * u, L * .98, 0, 0, -L / 2, 'railgap']);
      for (let z = .12 * u; z < L - .02 * u; z += .16 * u) g.push(['b', .048 * u, .036 * u, .012 * u, 0, 0, -z, 'ceram']);
      return g;
    }
    case 'cap': {
      const n = p.size, span = n * .024 * u;
      g.push(['b', .05 * u, .005 * u, span + .01 * u, 0, 0, 0, 'steel']);
      for (let i = 0; i < n; i++) g.push(['c', .0105 * u, .042 * u, 0, -.013 * u, (i - (n - 1) / 2) * .024 * u, 'x']);
      g.push(['b', .046 * u, .003 * u, span, 0, -.025 * u, 0, 'black'], ['b', .002 * u, .008 * u, Math.min(span * .5, .03 * u), .0255 * u, -.003 * u, 0, 'yellow']);
      return g;
    }
    case 'cooler': {
      g.push(['b', .062 * u, .006 * u, .075 * u, 0, 0, 0]);
      for (let i = 0; i < p.fins; i++) g.push(['b', .044 * u, .0028 * u, .072 * u, 0, (.006 + i * .0062) * u, 0]);
      return g;
    }
    case 'logic': {
      g.push(['b', .004 * u, .046 * u, .064 * u, .002 * u, 0, 0, 'pcb'], ['b', .003 * u, .012 * u, .016 * u, .005 * u, .006 * u, .012 * u, 'black'], ['b', .003 * u, .008 * u, .01 * u, .005 * u, -.008 * u, -.004 * u, 'black']);
      return g;
    }
    case 'stock': {
      const L = p.len;
      g.push(['b', .02 * u, .02 * u, L, 0, .004 * u, L / 2], ['b', .02 * u, .016 * u, L * .9, 0, -.04 * u, L / 2 + L * .05], ['b', .024 * u, .095 * u, .016 * u, 0, -.02 * u, L, 'rubber']);
      return g;
    }
    case 'brake': {
      const l = (.026 + p.ports * .006) * u, r = .014 * u;
      g.push(['c', r, l, 0, 0, -l / 2, 'z']);
      for (let i = 0; i < p.ports; i++) g.push(['b', r * 2.08, r * .55, .0035 * u, 0, 0, -(.008 * u + i * (l - .014 * u) / Math.max(1, p.ports - 1)), 'black']);
      return g;
    }
    case 'coil': {
      const l = coilLen(p, scale);
      g.push(['c', .009 * u, l, 0, 0, -l / 2, 'z', 'steel']);
      for (let i = 0; i < p.turns; i++) g.push(['t', .02 * u, .0055 * u, 0, 0, -(.008 * u + i * (l - .016 * u) / Math.max(1, p.turns - 1)), 'z']);
      return g;
    }
    case 'lens': {
      g.push(['c', .02 * u, .036 * u, 0, 0, -.018 * u, 'z'], ['c', .015 * u, .004 * u, 0, 0, -.037 * u, 'z', 'glass'], ['t', .02 * u, .003 * u, 0, 0, -.03 * u, 'z', 'black']);
      return g;
    }
  }
  return g;
}
const emitterLen = (p, scale) => (.05 + p.turns * .018) * SC[scale].u;
const coilLen = (p, scale) => (.016 + p.turns * .012) * SC[scale].u;
// where the muzzle socket sits on a barrel-slot part
function muzzleZ(part) {
  if (!part) return 0;
  if (part.type === 'barrel' || part.type === 'rails') return -part.p.len;
  if (part.type === 'emitter') return -emitterLen(part.p, part.scale);
  return 0;
}
function partLen(part) { // forward extent from the socket, for the muzzle of the whole weapon
  if (!part) return 0;
  if (part.type === 'brake') return (.026 + part.p.ports * .006) * SC[part.scale].u;
  if (part.type === 'coil') return coilLen(part.p, part.scale);
  if (part.type === 'lens') return .04 * SC[part.scale].u;
  return -muzzleZ(part);
}
// screws: [x,y,z, nx,ny,nz] in part space; normal = the way the screw head faces
function partScrews(type, p, scale, std) {
  const u = SC[scale].u;
  if (std) return STD[std].slot === 'optic' ? [[0, .006 * u, 0, 0, 1, 0]] : [];
  switch (type) {
    case 'barrel': { const c = SC[scale].cal[p.cal] / 1000, ro = (c * 1.2 + (scale === 'hand' ? .002 : .01)) * 1.45, ch = Math.min(SC[scale].chamber, p.len * .35); return [[0, ro, -ch * .25, 0, 1, 0], [0, ro, -ch * .75, 0, 1, 0]]; }
    case 'action': return [[-.008 * u, .013 * u, -.026 * u, 0, 1, 0], [-.008 * u, .013 * u, .026 * u, 0, 1, 0]];
    case 'emitter': return [[-.007 * u, .016 * u, -.006 * u, 0, 1, 0], [.007 * u, .016 * u, -.006 * u, 0, 1, 0]];
    case 'rails': return [.2, .45, .7, .92].map(f => [0, .018 * u, -p.len * f, 0, 1, 0]);
    case 'cap': { const span = p.size * .024 * u; return [[.021 * u, .003 * u, span / 2, 0, 1, 0], [.021 * u, .003 * u, -span / 2, 0, 1, 0]]; }
    case 'cooler': return [[.026 * u, .003 * u, .03 * u, 0, 1, 0], [-.026 * u, .003 * u, -.03 * u, 0, 1, 0]];
    case 'logic': return [[.004 * u, .019 * u, .028 * u, 1, 0, 0], [.004 * u, -.019 * u, -.028 * u, 1, 0, 0]];
    case 'stock': return [[0, .015 * u, .012 * u, 0, 1, 0], [0, .015 * u, .04 * u, 0, 1, 0]];
    case 'brake': return [[0, .014 * u, -.008 * u, 0, 1, 0]];
    case 'coil': return [[0, .026 * u, -.004 * u, 0, 1, 0], [0, -.026 * u, -.004 * u, 0, -1, 0]];
    case 'lens': return [[0, .02 * u, -.01 * u, 0, 1, 0]];
  }
  return [];
}
// ports: id -> [link, dir, x,y,z] in part space
function partPorts(type, p, scale, std) {
  const u = SC[scale].u;
  if (std) { const d = STD[std]; if (d.slot === 'power') { const big = std === 'cell2' || std === 'cellS2'; return { pout: ['power', 'out', (big ? .03 : .025) * u, -.02 * u, -.02 * u] }; } return {}; }
  switch (type) {
    case 'emitter': { const len = emitterLen(p, scale); return { pin: ['power', 'in', 0, -.022 * u, -.01 * u], sig: ['signal', 'in', .021 * u, 0, -.012 * u], hout: ['heat', 'out', 0, .023 * u, -len * .55] }; }
    case 'rails': return { pin: ['power', 'in', 0, -.024 * u, -.012 * u], hout: ['heat', 'out', 0, .022 * u, -p.len * .32] };
    case 'cap': { const span = p.size * .024 * u; return { pin: ['power', 'in', 0, -.016 * u, span / 2 + .01 * u], pout: ['power', 'out', 0, -.016 * u, -span / 2 - .01 * u], sig: ['signal', 'in', .028 * u, -.012 * u, 0] }; }
    case 'cooler': return { hin: ['heat', 'in', 0, .003 * u, .042 * u] };
    case 'logic': return { sin: ['signal', 'in', .006 * u, -.014 * u, .026 * u], sout: ['signal', 'out', .006 * u, -.014 * u, -.026 * u] };
    case 'coil': return { pin: ['power', 'in', 0, -.028 * u, -.01 * u], sig: ['signal', 'in', .028 * u, 0, -.01 * u] };
  }
  return {};
}
const slotOf = part => part.std ? STD[part.std].slot : (part.type === 'cooler' ? 'cooler' : TYPES[part.type].slot);
function accepts(sock, part) { return SOCK[sock] && SOCK[sock].acc.includes(part.std ? STD[part.std].slot : part.type === 'cooler' ? 'cooler' : part.type === 'cap' ? 'cap' : part.type); }

// ---------- physics: everything the weapon does follows from its parts ----------
function capEnergy(cap, scale) { const mf = { copper: 1, ceram: 1.15, steel: .6, comp: .8, wcu: .9 }[cap.mat]; return SC[scale].capU * cap.p.size * mf * qf(cap.q); }
const ETA = { copper: .36, wcu: .31, steel: .2, comp: 0, ceram: 0 };
const RAILK = { wcu: 1, copper: .9, steel: .6, comp: 0, ceram: 0 };
function cableTo(w, uid, port) { for (const c of w.cables) { if (c.a[0] === uid && c.a[1] === port) return c.b; if (c.b[0] === uid && c.b[1] === port) return c.a; } return null; }
const partByUid = (w, uid) => { if (w.housing && w.housing.uid === uid) return w.housing; for (const s in w.parts) if (w.parts[s].uid === uid) return w.parts[s]; return null; };
// where a power input draws from: a cell directly, or a capacitor that is itself fed by a cell
function powerFrom(w, part, port = 'pin') {
  const e = cableTo(w, part.uid, port); if (!e) return null; const src = partByUid(w, e[0]); if (!src) return null;
  if (src.std && STD[src.std].slot === 'power' && e[1] === 'pout') return { cell: src, rate: STD[src.std].rate };
  if (src.type === 'cap' && e[1] === 'pout') { const up = powerFrom(w, src, 'pin'); return { cap: src, cell: up && up.cell, rate: up ? up.rate : 0 }; }
  return null;
}
// where a signal input comes from: the trigger, or a logic board that hears the trigger
function signalFrom(w, part, port = 'sig') {
  const e = cableTo(w, part.uid, port); if (!e) return null; const src = partByUid(w, e[0]); if (!src) return null;
  if (src === w.housing && e[1] === 'trig') return { trig: true };
  if (src.type === 'logic' && e[1] === 'sout') { const up = signalFrom(w, src, 'sin'); return up ? { trig: true, logic: src } : { logic: src, dead: true }; }
  return null;
}
function heatTo(w, part) { const e = cableTo(w, part.uid, 'hout'); if (!e) return null; const c = partByUid(w, e[0]); return c && c.type === 'cooler' && e[1] === 'hin' ? c : null; }
function screwState(part) {
  if (!part.screws.length) return 'ok';
  const st = part.screws.map(s => s.state);
  if (st.every(x => x === 'ok')) return 'ok';
  if (st.every(x => x === 'out')) return 'out';
  return 'loose';
}
function railAlign(part) { // rails are aligned by even torque on their four screws
  const t = part.screws.filter(s => s.state !== 'out').map(s => s.t); if (!t.length) return 0;
  const dev = t.reduce((a, x) => a + Math.abs(x - .87), 0) / part.screws.length + (part.screws.length - t.length) * .25;
  return clamp(1 - dev / .32, 0, 1);
}
function compute(w) {
  const sc = SC[w.scale], P = w.parts, H = w.housing, out = { mode: null, chains: {}, issues: [], st: {}, kg: 0 };
  const chain = (id, state, text) => { out.chains[id] = { state, text }; };
  if (!H) { chain('mount', 'na', 'нет корпуса'); return out; }
  const all = [H].concat(Object.values(P));
  // mass and centre of mass (along the weapon)
  let m = 0, mz = 0; const def = housingDef(w.scale, H.p.size);
  for (const s in P) { const pt = P[s], so = socketPos(w, s); if (!so) continue; const c = so[2] + (pt.type === 'barrel' || pt.type === 'rails' ? -pt.p.len / 2 : pt.type === 'stock' ? pt.p.len / 2 : 0); m += pt.kg; mz += pt.kg * c; }
  m += H.kg; out.kg = m; const comZ = m ? mz / m : 0; out.comZ = comZ;
  // mount chain
  const bad = Object.values(P).filter(p => screwState(p) !== 'ok');
  const out_ = bad.filter(p => screwState(p) === 'out');
  if (out_.length) chain('mount', 'fail', `не закреплено: ${out_.map(p => lc(p.name)).join(', ')}`);
  else if (bad.length) chain('mount', 'warn', `винты не в зелёной зоне: ${bad.map(p => lc(p.name)).join(', ')}`);
  else chain('mount', 'ok', `${all.length} узлов, крепёж в норме`);
  const loose = bad.length > 0;
  const B = P.barrel, A = P.action, F = P.feed, MZ = P.muzzle, L = P.logic;
  const coolers = ['cool', 'aux'].map(s => P[s]).filter(p => p && p.type === 'cooler');
  if (!B) { chain('feed', 'na', 'нет ствола, эмиттера или рельс'); out.mode = null; return out; }
  out.mode = B.type === 'barrel' ? (MZ && MZ.type === 'coil' ? 'hyb' : 'kin') : B.type === 'emitter' ? 'beam' : 'rail';
  const mode = out.mode, st = out.st;
  st.kg = m;
  if (w.scale === 'hand') {
    const d = Math.abs(comZ - def.grip[0]); out.balance = comZ - def.grip[0];
    st.ergo = clamp(100 - 3.2 * m - 90 * d + (P.stock ? 12 : 0) - (H.p.size === 1 && m > 2.5 ? 20 : 0), 5, 100);
  }
  const strengthOf = p => MATS[p.mat].strength * qf(p.q);
  // ----- kinetic and hybrid -----
  if (mode === 'kin' || mode === 'hyb') {
    const ci = B.p.cal, mb = sc.calM[ci];
    if (!A) chain('feed', 'fail', 'нет затвора: патрону не во что встать');
    else if (!F) chain('feed', 'fail', 'нет магазина');
    else if (STD[F.std].slug) chain('feed', 'fail', 'в гнезде подачи кассета болванок: ствол стреляет патронами');
    else if (STD[F.std].cal >= 0 && STD[F.std].cal !== ci) chain('feed', 'fail', `магазин под ${calName(w.scale, STD[F.std].cal)}, а ствол ${calName(w.scale, ci)}`);
    else chain('feed', 'ok', `${STD[F.std].name}, ${STD[F.std].cap} шт · затвор ${ACTION_NAMES[A.p.kind]}`);
    let v = sc.vInf[ci] * (1 - Math.exp(-B.p.len / sc.Lc[ci])) * (.96 + .04 * qf(B.q));
    st.v0 = v; let rate = A ? sc.rate[A.p.kind] * Math.sqrt(qf(A.q)) : 0;
    if (mode === 'hyb') {
      const pf = powerFrom(w, MZ), sf = signalFrom(w, MZ), cond = MATS[MZ.mat].cond;
      if (!pf || !pf.rate) chain('power', 'fail', 'катушка без питания: подведи кабель от ячейки или конденсатора');
      else chain('power', 'ok', pf.cap ? `конденсатор → катушка, ${fmtE(capEnergy(pf.cap, w.scale))}` : 'ячейка → катушка напрямую: слабый импульс');
      if (!sf || sf.dead) chain('signal', 'warn', 'катушка не знает, когда пуля в ней: нужен сигнал, лучше через плату');
      else chain('signal', 'ok', sf.logic ? 'спуск → плата → катушка, импульс в такт пуле' : 'спуск → катушка напрямую: такт неточный');
      if (pf && pf.rate && sf && !sf.dead && cond > 0) {
        const Eb = (pf.cap ? Math.min(sc.coilU[1] * MZ.p.turns, capEnergy(pf.cap, w.scale)) : sc.coilU[0] * MZ.p.turns) * qf(MZ.q) * cond;
        const eta = sf.logic ? .35 : .15; v = Math.sqrt(v * v + 2 * Eb * eta / mb); st.boost = v - st.v0;
        st.charge = Eb / (pf.rate * 1000); rate = Math.min(rate || 9999, 60 / Math.max(st.charge, .05));
      } else st.boost = 0;
      if (cond === 0) out.issues.push(['fail', `${MZ.name} из ${MATS[MZ.mat].in}: не проводит, катушка мёртвая`]);
    } else { chain('power', 'na', 'кинетике питание не нужно'); chain('signal', 'na', 'спуск механический'); }
    if (L && mode === 'kin') out.issues.push(['info', 'плата стоит, но кинетике без катушки она не нужна']);
    if (A && A.p.kind === 2 && L && signalFrom(w, L, 'sin') && w.logic.mode < 2) rate = Math.min(rate, w.logic.mode === 0 ? sc.rate[1] : rate);
    chain('heat', 'na', 'нагрев ствола в пределах');
    const E = .5 * mb * v * v; st.vel = v; st.energy = E; if (w.scale === 'hand') st.dmg = 1.4 * Math.sqrt(E); st.pierce = .28 * Math.sqrt(E) * (w.scale === 'hand' ? 1 : .5);
    st.rate = rate; st.auto = A && A.p.kind === 2 && !(L && w.logic.mode === 0 && signalFrom(w, L, 'sin'));
    st.burst = A && A.p.kind === 2 && L && w.logic.mode === 1 && !!signalFrom(w, L, 'sin');
    let J = mb * v * 1.7 * (MZ && MZ.type === 'brake' ? 1 - .06 * MZ.p.ports : 1); st.recoil = J / m * (P.stock ? .7 : 1);
    st.spread = (w.scale === 'hand' ? (2.2 + 9 / (1 + B.p.len * 8)) : (14 + 60 / (1 + B.p.len))) * (1.12 - .12 * qf(B.q)) * (loose ? 1.5 : 1) * (MZ && MZ.type === 'brake' ? .95 : 1);
    st.mag = F && !STD[F.std].slug ? STD[F.std].cap : 0;
    const Pd = sc.P[ci]; st.pNeed = Pd * 1.25; st.pB = strengthOf(B); st.pA = A ? strengthOf(A) : null;
    st.life = Math.round(sc.life * MATS[B.mat].wear * Math.pow(clamp(st.pB / st.pNeed, .4, 1.6), 2));
    if (st.pB < st.pNeed) out.issues.push(['warn', `ствол держит ${fmt(st.pB)} МПа, а проба даст ${fmt(st.pNeed)}: на пробе его раздует`]);
    if (A && st.pA < st.pNeed) out.issues.push(['warn', `затвор держит ${fmt(st.pA)} МПа, проба даст ${fmt(st.pNeed)}: треснет`]);
  }
  // ----- beam -----
  if (mode === 'beam') {
    const pf = powerFrom(w, B), sf = signalFrom(w, B), hc = heatTo(w, B), eta = ETA[B.mat] * (.96 + .04 * qf(B.q));
    chain('feed', 'na', 'лучу подача не нужна');
    if (!pf || !pf.rate) chain('power', 'fail', pf && pf.cap ? 'конденсатор не заряжается: нет кабеля от ячейки' : 'эмиттер без питания: кабель от ячейки к его входу');
    else chain('power', 'ok', `${pf.cap ? 'ячейка → конденсатор → эмиттер' : 'ячейка → эмиттер'}, ${fmtP(pf.rate)}`);
    if (!sf || sf.dead) chain('signal', 'fail', sf && sf.dead ? 'плата не слышит спуск: кабель от спуска к её входу' : 'эмиттер не получает сигнал: кабель от спуска');
    else chain('signal', 'ok', sf.logic ? `спуск → плата → эмиттер, отсечка ${w.logic.cut ? w.logic.cut + '%' : 'выкл'}` : 'спуск → эмиттер');
    if (eta === 0) out.issues.push(['fail', `${B.name} из ${MATS[B.mat].in}: материал не проводит, генерации не будет`]);
    const rated = sc.emitU * B.p.turns * qf(B.q), Pin = pf && pf.rate ? Math.min(rated, pf.rate) : 0, beam = Pin * eta, heat = Pin - beam;
    let diss = sc.coolU * .6; let fins = 0;
    if (hc) { diss += sc.coolU * hc.p.fins * MATS[hc.mat].heat * qf(hc.q); fins = hc.p.fins; chain('heat', 'ok', `эмиттер → радиатор, отвод ${fmtP(diss)}`); }
    else chain('heat', coolers.length ? 'warn' : 'warn', coolers.length ? 'радиатор стоит, но шланг не подведён' : 'тепло никуда не уходит: перегрев быстрый');
    const Hc = sc.heat0 * (1 + B.p.turns * .15 + fins * .12);
    st.rated = rated; st.pin = Pin; st.beam = beam; st.heatKw = heat; st.diss = diss; st.hcap = Hc;
    st.over = heat > diss ? Hc / (heat - diss) : Infinity;
    if (pf && pf.rate && pf.rate < rated) out.issues.push(['info', `ячейка отдаёт ${fmtP(pf.rate)}, эмиттер взял бы ${fmtP(rated)}: упор в питание`]);
    if (pf && pf.rate && pf.rate > rated * 1.5) out.issues.push(['info', `эмиттер берёт только ${fmtP(rated)}: больше витков дадут мощнее луч`]);
    const lens = MZ && MZ.type === 'lens' && MZ.mat === 'ceram';
    st.spread = (lens ? 1.4 : 9) * (w.scale === 'hand' ? 1 : 6) * (loose ? 1.5 : 1); st.lens = lens;
    if (w.scale === 'hand') st.dps = beam * 9 * (lens ? 1 : .45);
    st.cut = sf && sf.logic && !sf.dead ? w.logic.cut : 0;
  }
  // ----- rails -----
  if (mode === 'rail') {
    const pf = powerFrom(w, B), hc = heatTo(w, B), align = railAlign(B); st.align = align;
    if (!A) chain('feed', 'fail', 'нет затвора: болванку некому дослать');
    else if (!F) chain('feed', 'fail', 'нет кассеты болванок');
    else if (!STD[F.std].slug) chain('feed', 'fail', 'в гнезде подачи патронный магазин: рельсам нужна кассета болванок');
    else chain('feed', 'ok', `${STD[F.std].name}, ${STD[F.std].cap} шт`);
    let cap = null;
    if (!pf) chain('power', 'fail', 'рельсы без питания: кабель от конденсатора к их входу');
    else if (!pf.cap) chain('power', 'fail', 'ячейка не отдаёт такой ток сразу: между ней и рельсами нужен конденсатор');
    else if (!pf.rate) { chain('power', 'fail', 'конденсатор не заряжается: кабель от ячейки к его входу'); cap = pf.cap; }
    else { cap = pf.cap; chain('power', 'ok', `ячейка ${fmtP(pf.rate)} → конденсатор ${fmtE(capEnergy(cap, w.scale))} → рельсы`); }
    const sf = cap ? signalFrom(w, cap) : null;
    if (!cap) chain('signal', 'fail', 'нет конденсатора: разряжать нечего');
    else if (!sf || sf.dead) chain('signal', 'fail', sf && sf.dead ? 'плата не слышит спуск' : 'конденсатор не получает команду разряда: кабель от спуска к нему');
    else chain('signal', 'ok', sf.logic ? `спуск → плата → конденсатор${w.logic.auto ? ', автоспуск на полном заряде' : ''}` : 'спуск → конденсатор');
    if (hc) chain('heat', 'ok', 'рельсы → радиатор'); else chain('heat', 'warn', 'рельсы без отвода: износ втрое быстрее');
    const Ecap = cap ? capEnergy(cap, w.scale) : 0, rk = RAILK[B.mat];
    const eta = .24 * (1 - Math.exp(-B.p.len / sc.railTau)) * rk * align * (.96 + .04 * qf(B.q));
    const Em = Ecap * eta; st.ecap = Ecap; st.energy = Em; st.vel = Math.sqrt(2 * Em / sc.slugM); st.pierce = .28 * Math.sqrt(Em) * (w.scale === 'hand' ? 1 : .5);
    st.charge = pf && pf.rate ? Ecap / (pf.rate * 1000) : Infinity; st.rate = 60 / (st.charge + .4);
    if (w.scale === 'hand') st.dmg = 1.4 * Math.sqrt(Em);
    st.spread = ((w.scale === 'hand' ? 1.2 : 8) + (w.scale === 'hand' ? 5 : 40) * (1 - align) + (B.p.len < sc.rails[0] * 1.6 ? (w.scale === 'hand' ? .8 : 6) : 0)) * (loose ? 1.5 : 1);
    st.railLife = Math.round(sc.railLife * MATS[B.mat].wear * (hc ? 1 : .35) * (.4 + .6 * align));
    st.recoil = sc.slugM * st.vel * 1.1 / m * (P.stock ? .7 : 1);
    st.stress = 300 * Ecap / (sc.capU * 5); st.pNeed = st.stress * 1.25; st.pB = strengthOf(B);
    st.auto = !!(sf && sf.logic && !sf.dead && w.logic.auto);
    if (rk === 0) out.issues.push(['fail', `${B.name} из ${MATS[B.mat].in}: не проводит, ток не пойдёт`]);
    if (st.pB < st.pNeed) out.issues.push(['warn', `рельсы держат ${fmt(st.pB)} МПа, а разряд на пробе даст ${fmt(st.pNeed)}: их поведёт`]);
    if (cap && cap.q < 350) out.issues.push(['warn', `конденсатор Q${cap.q}: на пробе 125% вздуется`]);
    if (align < .8 && B.screws.some(s => s.state !== 'out')) out.issues.push(['warn', `сведение рельс ${fmt(align, 2)}: тяни винты ровно, в зелёную зону`]);
    st.mag = F && STD[F.std].slug ? STD[F.std].cap : 0;
  }
  if (mode === 'kin' || mode === 'hyb') { if (!out.chains.power) chain('power', 'na', ''); }
  // arcade flight speed of the projectile (Alex, 18 Dec: SC-like arcade weapons; lasers are bolts too, rails much faster):
  // what the screens draw the trajectory with. Bullets keep their speed; a laser bolt 1200–1500 m/s by the emitter's turns;
  // a rail slug twice and a half its muzzle speed
  if (mode) st.projV = mode === 'beam' ? 1200 + 40 * (B.p.turns || 0) : mode === 'rail' ? (st.vel || 0) * 2.5 : st.vel;
  out.ready = Object.values(out.chains).every(c => c.state !== 'fail') && !out.issues.some(i => i[0] === 'fail');
  return out;
}
// what to show for each mode, in order: [key, label, formatter]
function statRows(c, scale) {
  const s = c.st, h = scale === 'hand', r = [];
  const add = (k, label, v, better) => r.push([k, label, v, better]);
  add('kg', 'Масса', fmt(s.kg, s.kg < 10 ? 2 : 0) + ' кг');
  if (h && s.ergo != null) add('ergo', 'Эргономика', fmt(s.ergo) + ' из 100');
  if (c.mode === 'kin' || c.mode === 'hyb') {
    add('vel', 'Скорость пули', fmt(s.vel) + ' м/с' + (s.boost ? ` (+${fmt(s.boost)} катушка)` : ''));
    add('energy', 'Энергия', fmtE(s.energy)); if (h) add('dmg', 'Урон', fmt(s.dmg));
    add('pierce', 'Пробитие стали', fmt(s.pierce) + ' мм');
    add('rate', 'Темп', fmt(s.rate) + ' выстр/мин' + (s.auto ? ', авто' : s.burst ? ', очередь 3' : ''));
    add('spread', 'Кучность', fmt(s.spread, 1) + ` см на ${SC[scale].spreadAt} м`);
    add('recoil', 'Отдача', fmt(s.recoil, 2) + ' м/с');
    add('mag', 'Магазин', s.mag ? s.mag + ' шт' : '—');
    add('press', 'Давление на пробе', `${fmt(s.pNeed)} из ${fmt(Math.min(s.pB, s.pA || 1e9))} МПа`);
    add('life', 'Ресурс ствола', s.life + ' выстр');
  } else if (c.mode === 'beam') {
    add('beam', 'Мощность луча', fmtP(s.beam)); if (h) add('dps', 'Урон в секунду', fmt(s.dps));
    add('heatkw', 'Нагрев', `${fmtP(s.heatKw)}, отвод ${fmtP(s.diss)}`);
    add('over', 'До перегрева', s.over === Infinity ? 'не перегреется' : fmt(s.over, 1) + ' с');
    add('spread', 'Пятно', fmt(s.spread, 1) + ` см на ${SC[scale].spreadAt} м`);
  } else if (c.mode === 'rail') {
    add('energy', 'Энергия выстрела', fmtE(s.energy) + ` из ${fmtE(s.ecap)}`);
    add('vel', 'Скорость болванки', fmt(s.vel) + ' м/с'); add('pierce', 'Пробитие стали', fmt(s.pierce) + ' мм');
    add('charge', 'Заряд', s.charge === Infinity ? '—' : fmt(s.charge, 2) + ' с' + (s.auto ? ', автоспуск' : ''));
    add('spread', 'Кучность', fmt(s.spread, 1) + ` см на ${SC[scale].spreadAt} м`);
    add('align', 'Сведение рельс', fmt(s.align, 2));
    add('press', 'Нагрузка на пробе', `${fmt(s.pNeed)} из ${fmt(s.pB)} МПа`);
    add('life', 'Ресурс рельс', s.railLife + ' выстр');
  }
  return r;
}
// ---------- the role comes from the parts (ТЗ 4.5, решение Лёши 3): nobody chooses it, the frame does not set it ----------
// What decides: the way it shoots (bullet, beam, slug on rails, coil-boosted bullet), the barrel's length and bore, the
// action, a stock, the optic. The frame keeps only its size class and mounting: how many sockets and how long a barrel.
const ROLE_NOUN = { 'Короткоствольное': 'Пистолет', 'Пистолет-пулемёт': 'Пистолет-пулемёт', 'Штурмовое': 'Автомат', 'Карабинное': 'Карабин', 'Снайперское': 'Винтовка', 'Пулемётное': 'Пулемёт', 'Дробовое': 'Дробовик' };
function weaponRole(w, c) {
  c = c || compute(w); const P = w.parts, B = P.barrel; if (!c.mode || !B) return null;
  if (w.scale === 'ship') return { kin: 'Автопушка', hyb: 'Гаусс-пушка', beam: 'Лазерная батарея', rail: 'Рельсовое орудие' }[c.mode];
  const L = B.type === 'emitter' ? emitterLen(B.p, 'hand') : B.p.len, stock = !!P.stock, zoom = P.optic ? STD[P.optic.std].zoom : 0;
  if (c.mode === 'beam') return 'Лучевое';
  if (c.mode === 'rail') return L >= .5 ? 'Рельсовое длинное' : 'Рельсовое короткое';
  if (c.mode === 'hyb') return 'Гаусс';
  const auto = P.action && P.action.p.kind === 2;
  if (L < .22 && !stock) return auto ? 'Пистолет-пулемёт' : 'Короткоствольное';
  if (B.p.cal === 2 && L <= .4) return 'Дробовое';
  if (L >= .55 || zoom >= 8) return auto ? 'Пулемётное' : 'Снайперское';
  if (auto) return L < .3 ? 'Пистолет-пулемёт' : 'Штурмовое';
  return 'Карабинное';
}
function weaponClass(w, c) {
  const H = w.housing, B = w.parts.barrel, h = w.scale === 'hand', sz = H ? H.p.size : 1;
  if (!c.mode) return h ? 'Заготовка' : 'Лафет';
  if (!h) return { kin: `Автопушка ${SC.ship.size[sz - 1]} ${calName('ship', B.p.cal)}`, hyb: `Гаусс-пушка ${SC.ship.size[sz - 1]}`, beam: `Лазерная батарея ${SC.ship.size[sz - 1]}`, rail: `Рельсовое орудие ${SC.ship.size[sz - 1]}` }[c.mode];
  const role = weaponRole(w, c), long = !!w.parts.stock || (B.type === 'emitter' ? emitterLen(B.p, 'hand') : B.p.len) >= .4;
  if (c.mode === 'beam') return long ? 'Лазерный карабин' : 'Лазерный пистолет';
  if (c.mode === 'rail') return B.p.len >= .8 ? 'Рельсотрон' : long ? 'Рельсовый карабин' : 'Рельсовый пистолет';
  if (c.mode === 'hyb') return (long ? 'Гаусс-карабин ' : 'Гаусс-пистолет ') + calName('hand', B.p.cal);
  return ROLE_NOUN[role] + ' ' + calName('hand', B.p.cal);
}
// The shroud: grip panels always, and a fore part that the role shapes: a slide over a short barrel, a handguard on an
// assault gun, a slim one with folded bipod legs on a long rifle, a pump on a big-bore short gun, a heat jacket on a beam,
// slab sides along rails, rings along a coil gun. Lengths follow the barrel now in the frame; specs are in frame space.
function shroudSpec(w) {
  const H = housingDef('hand', w.housing.p.size), [fw, fh, fl] = H.dims, out = [], role = weaponRole(w) || 'Карабинное', B = w.parts.barrel;
  out.push(['b', fw * 1.25, H.grip[1] * .8, .05, 0, -fh / 2 - H.grip[1] * .5 + .006, H.grip[0] + .008]);   // grip panels
  out.push(['b', fw * 1.08, .006, fl * .7, 0, fh / 2 + .004, -fl * .05]);   // top cover over the frame, low: the action stays reachable
  if (!B) return { role, specs: out };
  const so = H.so.barrel, c = SC.hand.cal[B.p.cal] / 1000, ro = B.type === 'barrel' ? c * 1.2 + .002 : .02, L = B.type === 'emitter' ? emitterLen(B.p, 'hand') : B.p.len;
  const z0 = so[2] - Math.min(SC.hand.chamber, L * .35) - .006, y = so[1];
  const tube = (r, f, at = 0) => { const zs = z0 - at * L, len = Math.max(.01, L * f - (so[2] - z0) - at * L); out.push(['c', r, len, 0, y, zs - len / 2, 'z']); };
  const boxL = (w2, h2, f, dy = 0) => { const len = Math.max(.01, L * f - (so[2] - z0)); out.push(['b', w2, h2, len, 0, y + dy, z0 - len / 2]); };
  switch (role) {
    case 'Короткоствольное': boxL(fw * 1.02, ro * 2.6, 1.0, ro * .35); break;
    case 'Пистолет-пулемёт': tube(ro * 2.5, .62); out.push(['b', .014, .05, .018, 0, y - ro * 2.5 - .025, z0 - L * .22]); break;
    case 'Штурмовое': boxL(fw * 1.12, ro * 3.2, .72); for (let z = z0 - .01; z > z0 - (L * .72 - (so[2] - z0)) + .01; z -= .016) out.push(['b', fw * .5, .004, .006, 0, y + ro * 1.6 + .002, z]); break;
    case 'Карабинное': boxL(fw * 1.05, ro * 2.8, .6); break;
    case 'Снайперское': tube(ro * 1.9, .85); for (const s of [-1, 1]) out.push(['b', .004, .004, .14, s * .009, y - ro * 1.9 - .004, z0 - L * .6]); break;
    case 'Пулемётное': tube(ro * 2.7, .9); out.push(['b', .01, .04, .006, 0, y + ro * 2.7 + .02, z0 - .02], ['b', .01, .006, .11, 0, y + ro * 2.7 + .04, z0 - .075], ['b', .01, .04, .006, 0, y + ro * 2.7 + .02, z0 - .13]); break;
    case 'Дробовое': tube(ro * 1.15, .82, .06); { const len = L * .34, zc = so[2] - L * .48; out.push(['c', ro * 2.9, len, 0, y - ro * .3, zc, 'z']); } break;
    case 'Лучевое': { const len = L; out.push(['b', .05, .05, len * .96, 0, y, so[2] - len * .5]); for (const dx of [-.014, 0, .014]) out.push(['b', .004, .022, len * .8, dx, y + .036, so[2] - len * .5]); } break;
    // rails: a tall slab-sided box, open on top, a brace at the muzzle: a long flat rectangle from the side
    case 'Рельсовое длинное': case 'Рельсовое короткое': { const len = L * .95; for (const s of [-1, 1]) out.push(['b', .005, .1, len, s * .031, y - .012, so[2] - len / 2 - .01]); out.push(['b', .062, .005, len, 0, y - .062, so[2] - len / 2 - .01], ['b', .066, .11, .012, 0, y - .012, so[2] - len - .01]); } break;
    // coil gun: big rings strung on a spine over the barrel, a stepped outline from the side
    case 'Гаусс': { const run = L - (so[2] - z0); out.push(['b', .008, .008, run, 0, y + .036, z0 - run / 2]); for (let i = 0; i < 5; i++) out.push(['t', .032 - i * .003, .006, 0, y, z0 - run * (.1 + i * .2), 'z']); } break;
  }
  return { role, specs: out };
}
// proof at 125%: every way it can fail names the part
function proofEval(w, c) {
  for (const p of Object.values(w.parts)) if (screwState(p) !== 'ok') return { ok: false, why: `${lc(p.name)} сорвало с креплений`, uid: p.uid };
  const s = c.st, P = w.parts;
  if (c.mode === 'kin' || c.mode === 'hyb') {
    if (s.pB < s.pNeed) return { ok: false, why: `ствол раздуло: держал ${fmt(s.pB)} МПа из ${fmt(s.pNeed)}`, uid: P.barrel.uid };
    if (P.action && s.pA < s.pNeed) return { ok: false, why: `затвор треснул: держал ${fmt(s.pA)} МПа из ${fmt(s.pNeed)}`, uid: P.action.uid };
    if (c.mode === 'hyb' && P.muzzle.q < 350) return { ok: false, why: 'катушку пробило: обмотка из рядового материала', uid: P.muzzle.uid };
  }
  if (c.mode === 'rail') {
    if (s.align < .35) return { ok: false, why: `рельсы разошлись: сведение было ${fmt(s.align, 2)}`, uid: P.barrel.uid };
    if (s.pB < s.pNeed) return { ok: false, why: `рельсы повело: держали ${fmt(s.pB)} МПа из ${fmt(s.pNeed)}`, uid: P.barrel.uid };
    const cap = powerFrom(w, P.barrel); if (cap && cap.cap && cap.cap.q < 350) return { ok: false, why: 'конденсатор вздулся: Q ниже 350', uid: cap.cap.uid };
  }
  if (c.mode === 'beam') {
    if (P.barrel.q < 350) return { ok: false, why: 'обмотку эмиттера пробило: Q ниже 350', uid: P.barrel.uid };
    if (!c.st.cut && c.st.over < 2.5) return { ok: false, why: 'эмиттер перегрелся на пробе: нет отсечки и слабый отвод тепла', uid: P.barrel.uid };
  }
  return { ok: true };
}
function socketPos(w, sock) {
  if (!w.housing) return null; const H = housingDef(w.scale, w.housing.p.size);
  if (sock === 'muzzle') { const b = w.parts.barrel, s = H.so.barrel; return b ? [s[0], s[1], s[2] + muzzleZ(b), 0, 0, -1] : null; }
  return H.so[sock] || null;
}
function socketsOf(w) { if (!w.housing) return []; const ids = Object.keys(housingDef(w.scale, w.housing.p.size).so); if (w.parts.barrel) ids.push('muzzle'); return ids; }

// ---------- meshes ----------
// boxes of a weapon get a 45° chamfer on every edge (critique §4.5, ПВ-023 п. 4): a hard edge catches a highlight line,
// which is most of what makes a machined part read as machined. Geometry is cached by size, so a hundred bolts share one.
const chamferCache = new Map();
function chamferBox(w, h, d) {
  const k = [w, h, d].map(v => v.toFixed(4)).join(','); if (chamferCache.has(k)) return chamferCache.get(k);
  const r = Math.min(w, h, d) * .14; let g;
  if (r < .0006) g = new T.BoxGeometry(w, h, d);
  else {
    const sh = new T.Shape(); sh.moveTo(-w / 2 + r, -h / 2 + r); sh.lineTo(w / 2 - r, -h / 2 + r); sh.lineTo(w / 2 - r, h / 2 - r); sh.lineTo(-w / 2 + r, h / 2 - r); sh.closePath();
    g = new T.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, curveSegments: 1 });
    g.translate(0, 0, -(d - 2 * r) / 2); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  chamferCache.set(k, g); return g;
}
const cylCache = new Map();
function cylGeo(r, len, axis) { const k = r.toFixed(4) + ',' + len.toFixed(4) + axis; if (cylCache.has(k)) return cylCache.get(k); const g = new T.CylinderGeometry(r, r, len, 18); if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2); cylCache.set(k, g); return g; }
function geoMesh(s, mat) {
  let m;
  if (s[0] === 'b') { m = new T.Mesh(chamferBox(s[1], s[2], s[3]), mat); m.position.set(s[4], s[5], s[6]); }
  else if (s[0] === 'c') { m = new T.Mesh(cylGeo(s[1], s[2], s[6]), mat); m.position.set(s[3], s[4], s[5]); }
  else { const g = new T.TorusGeometry(s[1], s[2], 8, 22); if (s[6] === 'x') g.rotateY(Math.PI / 2); else if (s[6] === 'y') g.rotateX(Math.PI / 2); m = new T.Mesh(g, mat); m.position.set(s[3], s[4], s[5]); }
  const big = s[0] === 'b' ? Math.max(s[1], s[2], s[3]) : s[0] === 'c' ? Math.max(s[1] * 2, s[2]) : s[1] * 2;
  m.castShadow = big > .02; m.receiveShadow = true; return m;   // pins and screw-sized bits under 2 cm cast no shadow: a shadow pass each for nothing visible
}
// the last string in a spec names a fixed material (steel trim, black, glass); else the part's own material
function specMat(s) { const last = s[s.length - 1]; return typeof last === 'string' && s.length > 7 ? last : null; }
// A weapon wears three materials and its lamps (critique §4.5, ПВ-023 п. 8): dark parkerized steel, a matte polymer
// for grips, magazines and standard parts, and one accent for copper and tungsten-copper. Grade shows in the stats, not the paint.
const WM = {
  steel: std({ color: 0x3a3d40, metalness: 1, roughness: .38, roughnessMap: brushed, envMapIntensity: 2.4 }),
  poly: std({ color: 0x1e1f21, metalness: 0, roughness: .85, envMapIntensity: 1.4 }),
  accent: std({ color: 0x9a5a34, metalness: 1, roughness: .32, envMapIntensity: 2 }),
};
function weaponMat(key) {
  if (key === 'steel' || key === 'frame') return WM.steel;
  if (key === 'comp' || key === 'black' || key === 'std' || key === 'ceram' || key === 'pcb') return WM.poly;
  if (key === 'copper' || key === 'wcu') return WM.accent;
  return matFor(key);
}
function buildPartMesh(type, scale, stdId, p, mat, q, ghost) {
  const g = new T.Group();
  for (const s of partGeo(type, p, scale, stdId)) {
    const fixed = specMat(s), m = geoMesh(s, ghost ? M.ghost : weaponMat(fixed || (stdId ? 'std' : mat)));
    if (ghost) { m.castShadow = false; m.receiveShadow = false; }
    if (fixed === 'railgap' && !ghost) { m.userData.gap = 1; m.castShadow = false; m.receiveShadow = false; }
    g.add(m);
  }
  return g;
}
function sizeOf(o) { const b = new T.Box3().setFromObject(o), v = new T.Vector3(); b.getSize(v); return v; }
// put an object down so that its lowest point sits at height y (object must have no parent transform yet)
function restOn(o, x, y, z) { o.position.set(0, 0, 0); o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o); o.position.set(x - (b.min.x + b.max.x) / 2, y - b.min.y + .002, z - (b.min.z + b.max.z) / 2); return o; }
// build the fitted shroud on its part mesh: the old panels go, the new ones follow the frame and what is in it
const SHROUD_M = { panel: std({ color: 0x2a2d31, metalness: .15, roughness: .7, envMapIntensity: 1.4 }), slide: std({ color: 0x33373c, metalness: .7, roughness: .42, envMapIntensity: 2 }) };
function refitShroud(w, pt, ghostMat) {
  pt = pt || w.parts.shroud; if (!pt || !w.housing) return null; const { role, specs } = shroudSpec(w), so = housingDef('hand', w.housing.p.size).so.shroud;
  for (const c of [...pt.mesh.children]) if (c.isMesh && !c.userData.fixture) pt.mesh.remove(c);
  specs.forEach((s, i) => { const m = geoMesh(s, ghostMat || (role === 'Короткоствольное' && i === 2 ? SHROUD_M.slide : SHROUD_M.panel)); if (s[0] === 't') m.position.set(s[3] - so[0], s[4] - so[1], s[5] - so[2]); else if (s[0] === 'c') m.position.set(s[3] - so[0], s[4] - so[1], s[5] - so[2]); else m.position.set(s[4] - so[0], s[5] - so[1], s[6] - so[2]); m.userData.shroud = 1; if (ghostMat) { m.castShadow = false; m.receiveShadow = false; } pt.mesh.add(m); });
  pt.role = role; pt._ext = null; return role;
}
// ---------- the passport's record of where and how a thing was made (ТЗ 4.8; принцип 7 — мотивация, без экономики) ----------
// At the centre a build gets the station's registry number; at the frontier, or once a registered thing is rebuilt at
// the frontier, it has none: «без номера». The record is all there is: no market, no price, no reputation.
function passportMeta(it) {
  const w = it.w, H = w && w.housing, sc = it.scale || 'hand';
  return { role: it.role || (w ? weaponRole(w) : null) || '—', frame: H ? (sc === 'hand' ? `Р-${H.p.size}, ${SC.hand.size[H.p.size - 1]}` : `лафет ${SC.ship.size[H.p.size - 1]}`) : '—',
    made: it.tier === 'frontier' ? 'фронтир' : 'центр, станция «Каскад-4»', serial: it.serial || null, why: it.offReg || (it.tier === 'frontier' ? 'собрано на фронтире' : '') };
}
// role colours and the yardsticks of the hand scale, shared by the bench's screens and the stand's cards
const ROLE_COL = { 'Короткоствольное': '#8fd3e0', 'Пистолет-пулемёт': '#6fb0e8', 'Штурмовое': '#9bb85a', 'Карабинное': '#c9b36a', 'Снайперское': '#d98b5f', 'Пулемётное': '#c96a6a', 'Дробовое': '#b58ad6', 'Лучевое': '#e06c9f', 'Рельсовое длинное': '#7f9cff', 'Рельсовое короткое': '#7f9cff', 'Гаусс': '#5fd3b0' };
const roleColor = role => ROLE_COL[role] || '#56626e';
const STAT_REF = { ergo: [0, 100], vel: [0, 2000], energy: [2, 5.5, 'log'], dmg: [0, 120], pierce: [0, 60], rate: [0, 900], spread: [12, 0], recoil: [6, 0], beam: [0, 20], dps: [0, 200], over: [0, 12], charge: [6, 0], align: [0, 1], heatkw: [20, 0] };
// the ship scale's yardsticks: a 30–40 mm gun's numbers against what ship guns do, not against a pistol
const STAT_REF_S = { vel: [0, 1500], energy: [4, 8, 'log'], pierce: [0, 120], rate: [0, 700], spread: [80, 0], beam: [0, 4000], over: [0, 12], charge: [6, 0], align: [0, 1], heatkw: [4000, 0] };
function statFrac(key, v, sc) { const R = (sc === 'ship' ? STAT_REF_S : STAT_REF)[key]; if (!R || typeof v !== 'number' || !isFinite(v)) return null; const x = R[2] === 'log' ? Math.log10(Math.max(1, v)) : v; return clamp((x - R[0]) / (R[1] - R[0]), 0, 1); }
