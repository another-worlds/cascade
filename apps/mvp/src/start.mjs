// The start screen (EX-1: a menu is outside the world, and the world behind it
// does not stop): the free day and the stories of the moon's district, one
// card each. It opens with the page and from the Esc menu. On a fresh world a
// story begins at once; after play the page opens anew, so that every story
// has its own morning (`?story=<id>`, main.mjs).
//
// The cards are there a second after the page opens, long before the world: a
// card can be picked meanwhile, then it stands alone with its first steps and
// the keys, and the bar tells how far the world is.
//
// Behind the cards of a fresh page stands a picture of the place of the card in
// question, taken in the game itself (tools/start-pics.mjs makes them again).
// Over a world in play there is no picture: the world itself is there.
import day from '../models/start/day.webp';
import water from '../models/start/water.webp';
import forge from '../models/start/forge.webp';
import convoy from '../models/start/convoy.webp';
import prison from '../models/start/prison.webp';
import shift from '../models/start/shift.webp';

const PICTURES = {day, water, forge, convoy, prison, shift};
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

/** The free day; the stories' own words come from the core (mvp-stories.json). */
const DAY = {
  id: 'day', title: 'День с утра', time: 'без срока',
  text: 'Проснуться у себя в квартире, спуститься в город, взять корабль и лететь: станция, пояс астероидов, Луна.',
};
/** Where a story begins and what the hands do in it. A story without a line here is found in the world, not on this screen («Помощник на день»). */
const WHERE = {
  day: ['Город, ваша квартира', 'корабль · полёт · торговля'],
  water: ['Луна, «Ночлежка» над стволом «Купола»', 'водовоз · ремонт насоса · груз'],
  forge: ['Луна, лагерь «Семь ветров»', 'бур · печь · верстак · стрельбище'],
  convoy: ['Луна, застава «Кордон»', 'броневик · бой на дороге · колесо'],
  prison: ['Луна, фермы «Оранжереи»', 'угон · патруль · каторга · побег'],
  shift: ['Луна, распределительный центр «Перевал»', 'сортировка · короткая работа'],
};
const KEYS = 'WASD — идти · Shift — бегом · мышь — смотреть · E — действовать · Tab — браслет: карта, работа, вещи · Esc — меню';
/** The first steps of the free day; a story's own come from the core. */
const DAY_STEPS = ['Встать с кровати', 'Спуститься на лифте в город'];
const HANDS = [['WASD', 'идти, с Shift бегом'], ['Мышь', 'смотреть; правая кнопка приближает'], ['E', 'взять, сесть, нажать; иногда держать'], ['G', 'убрать в рюкзак или на пояс'], ['X', 'поставить; держать — бросить'], ['I', 'открыть рюкзак'], ['Tab', 'браслет: карта, работа, вещи'], ['Esc', 'меню и другие истории']];

/** `onBack`: the picked card was given up while the world was not ready. */
export function createStart({stories, onPick, onClose, onBack}) {
  const el = (tag, style, text) => {
    const e = document.createElement(tag);
    Object.assign(e.style, style);
    if (text != null) e.textContent = text;
    return e;
  };
  const root = el('div', {position: 'fixed', inset: '0', zIndex: 20, display: 'none', fontFamily: FONT, color: '#eef3f6', overflow: 'hidden'});
  root.id = 'start';
  const places = el('div', {position: 'absolute', inset: '0', background: '#060a0c'}), shade = el('div', {position: 'absolute', inset: '0'});
  root.append(places, shade);
  // The layout is drawn for 1920 × 1080 and scaled to the window.
  const page = el('div', {position: 'absolute', left: '50%', top: '50%', width: '1720px', height: '960px', transformOrigin: '0 0'});
  const head = el('div', {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'});
  const title = el('div', {fontSize: '52px', fontWeight: '700', letterSpacing: '0.5px'}, 'Cascade');
  const close = el('div', {fontSize: '22px', color: '#9fb4bc', cursor: 'pointer', padding: '8px 4px'}, 'Esc — вернуться');
  head.append(title, close);
  const sub = el('div', {fontSize: '26px', color: '#c7d3d8', margin: '10px 0 34px'}, 'С чего начать? Мир один на всех: машины ездят, товар кончается, цены меняются и без вас.');
  const grid = el('div', {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px'});
  // One card alone: it was picked while the world is not ready.
  const one = el('div', {display: 'none', boxSizing: 'border-box', height: '672px', padding: '44px 52px', border: '2px solid #4fd6ff', borderRadius: '10px', background: 'rgba(16,40,50,0.94)', gap: '72px'});
  const foot = el('div', {position: 'absolute', left: '0', right: '0', bottom: '0', fontSize: '22px', lineHeight: '32px', color: '#9fb4bc'});
  const why = el('div', {color: '#dfe8ec'}), keys = el('div', {}, KEYS);
  // How far the world is. The bar is moved by its transform, so the browser goes on with it while the page is busy.
  const far = el('div', {display: 'none', marginBottom: '14px'}), said = el('div', {color: '#dfe8ec', fontVariantNumeric: 'tabular-nums'});
  const bar = el('div', {height: '6px', borderRadius: '3px', background: '#1d2d35', overflow: 'hidden', marginTop: '6px'});
  const fill = el('div', {height: '100%', background: '#4fd6ff', transformOrigin: '0 0', transform: 'scaleX(0)', transition: 'transform 0.5s linear', willChange: 'transform'});
  bar.append(fill); far.append(said, bar);
  foot.append(far, why, keys);
  page.append(head, sub, grid, one, foot);
  root.append(page);
  document.body.appendChild(root);

  let cards = [], at = 0, fresh = true, alone = null, known = false;
  const isOpen = () => root.style.display !== 'none';
  function fit() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    page.style.transform = `scale(${k}) translate(-50%, -50%)`;
  }
  function paint() {
    cards.forEach((c, i) => Object.assign(c.box.style, i === at
      ? {background: 'rgba(20,56,70,0.90)', borderColor: '#4fd6ff'}
      : {background: 'rgba(10,16,20,0.84)', borderColor: 'rgba(120,160,175,0.28)'}));
    if (cards[at]) picture(cards[at].id);
  }
  /** Show the place of a story: its picture comes up over the last one. */
  const pics = {};
  let seen = null;
  function picture(id) {
    if (!fresh || !PICTURES[id] || seen === id) return;
    seen = id;
    const up = (p) => { places.append(p); p.style.transition = 'none'; p.style.opacity = '0'; void p.offsetWidth; p.style.transition = 'opacity 0.45s'; p.style.opacity = '1'; };
    if (pics[id]) { if (pics[id].there) up(pics[id]); return; }
    const p = pics[id] = el('img', {position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', objectFit: 'cover', opacity: '0'});
    p.alt = ''; p.decoding = 'async';
    p.onload = () => { p.there = true; if (seen === id) up(p); };
    p.src = PICTURES[id];
  }
  function build() {
    const list = [DAY, ...stories().filter((s) => WHERE[s.id]).map((s) => ({id: s.id, title: s.title, text: s.text, time: `${s.minutes} минут`, pay: s.reward?.credits}))];
    grid.replaceChildren();
    cards = list.map((s, i) => {
      const box = el('div', {boxSizing: 'border-box', height: '324px', padding: '24px 26px', border: '2px solid #24363e', borderRadius: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column'});
      box.dataset.story = s.id;
      const [from, tags] = WHERE[s.id] ?? ['', ''];
      const top = el('div', {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '16px'});
      top.append(el('div', {fontSize: '32px', fontWeight: '700', whiteSpace: 'nowrap'}, s.title), el('div', {fontSize: '21px', color: '#ffc46b', whiteSpace: 'nowrap'}, s.time));
      box.append(top,
        el('div', {fontSize: '21px', color: '#8fd3e6', marginTop: '6px'}, from),
        el('div', {fontSize: '23px', lineHeight: '32px', color: '#dfe8ec', marginTop: '16px', flex: '1'}, s.text),
        el('div', {fontSize: '20px', color: '#9fb4bc'}, tags));
      box.addEventListener('mouseenter', () => { at = i; paint(); });
      box.addEventListener('click', () => onPick(s.id));
      grid.append(box);
      return {box, id: s.id};
    });
    at = Math.min(at, cards.length - 1);
    paint();
  }
  /** The card that was picked, with its first steps and the keys. */
  function buildOne(id) {
    const s = id === 'day' ? {...DAY, steps: DAY_STEPS} : stories().find((x) => x.id === id);
    one.replaceChildren();
    if (!s) return false;
    const left = el('div', {flex: '1.5'}), right = el('div', {flex: '1'});
    left.append(el('div', {fontSize: '56px', fontWeight: '700'}, s.title), el('div', {fontSize: '26px', color: '#8fd3e6', marginTop: '6px'}, (WHERE[id] ?? [''])[0]),
      el('div', {fontSize: '29px', lineHeight: '42px', color: '#dfe8ec', marginTop: '26px'}, s.text), el('div', {fontSize: '24px', color: '#ffc46b', margin: '40px 0 10px'}, 'Сначала'));
    (s.steps ?? []).slice(0, 2).forEach((x, i) => left.append(el('div', {fontSize: '27px', lineHeight: '42px', color: '#eef3f6'}, `${i + 1}. ${x.text ?? x}`)));
    right.append(el('div', {fontSize: '24px', color: '#ffc46b', margin: '18px 0 14px'}, 'Клавиши'));
    for (const [k, t] of HANDS) {
      const row = el('div', {display: 'flex', gap: '18px', fontSize: '24px', lineHeight: '50px', color: '#dfe8ec'});
      row.append(el('div', {width: '92px', color: '#8fd3e6', fontWeight: '600'}, k), el('div', {}, t));
      right.append(row);
    }
    one.append(left, right);
    return true;
  }
  /** What stands behind the cards: a picture on a fresh page, the world in play. */
  function ground() {
    places.style.display = fresh ? '' : 'none';
    shade.style.background = fresh
      ? 'linear-gradient(180deg, rgba(4,8,10,0.86), rgba(4,8,10,0.30) 34%, rgba(4,8,10,0.36) 70%, rgba(4,8,10,0.90))'
      : 'linear-gradient(180deg, rgba(6,10,12,0.90), rgba(6,10,12,0.74) 45%, rgba(6,10,12,0.92))';
  }
  /** Which of the two is seen: the cards, or the picked one. */
  function face() {
    grid.style.display = alone ? 'none' : 'grid'; one.style.display = alone ? 'flex' : 'none';
    sub.textContent = alone ? 'Начнётся само, как только мир проснётся.' : 'С чего начать? Мир один на всех: машины ездят, товар кончается, цены меняются и без вас.';
    keys.style.display = alone ? 'none' : '';
    close.textContent = alone ? 'Esc — выбрать другое' : 'Esc — вернуться';
    close.style.display = fresh && !(alone && known) ? 'none' : '';
  }
  addEventListener('resize', fit);
  close.addEventListener('click', () => (alone ? back() : onClose?.()));
  const back = () => { alone = null; face(); onBack?.(); };

  return {
    root,
    get open() { return isOpen(); },
    /** `asNew`: nothing was played yet, so a pick begins at once and there is nowhere to go back to. */
    show(v, asNew = false) {
      if (v) {
        fresh = asNew; alone = null;
        why.textContent = fresh ? '' : 'Новая история начинается в новом мире: то, что вы делали сейчас, не сохранится.';
        ground(); build(); fit(); face();
      }
      root.style.display = v ? '' : 'none';
    },
    /** A card was picked before the world is ready: it alone, until show(false). `can`: there are cards to go back to. False: no such card. */
    wait(id, can = true) {
      if (id && !buildOne(id)) return false;
      alone = id; known = can; ground(); fit(); face(); picture(id);
      root.style.display = '';
      return true;
    },
    /** How far the world is, 0…1, and what is being made now; 1 takes the bar away. */
    progress(k, words = '') {
      far.style.display = k < 1 ? '' : 'none';
      fill.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
      said.textContent = words;
    },
    /** Keys while it is open; true when used. */
    key(code) {
      if (alone) { if (code !== 'Escape' || !known) return false; back(); return true; }
      const n = cards.length;
      const go = (d) => { at = Math.max(0, Math.min(n - 1, at + d)); paint(); return true; };
      if (code === 'ArrowRight') return go(1);
      if (code === 'ArrowLeft') return go(-1);
      if (code === 'ArrowDown') return go(3);
      if (code === 'ArrowUp') return go(-3);
      if (code === 'Enter' || code === 'NumpadEnter') { onPick(cards[at].id); return true; }
      if (code === 'Escape' && !fresh) { onClose?.(); return true; }
      return false;
    },
    ids: () => cards.map((c) => c.id),
    /** Click a card (tests). */
    pick(id) { const c = cards.find((x) => x.id === id); c?.box.click(); return !!c; },
  };
}
