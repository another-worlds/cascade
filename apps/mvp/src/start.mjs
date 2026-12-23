// The start screen (EX-1: a menu is outside the world, and the world behind it
// does not stop): the free day and the stories of the moon's district, one
// card each. It opens with the page and from the Esc menu. On a fresh world a
// story begins at once; after play the page opens anew, so that every story
// has its own morning (`?story=<id>`, main.mjs).

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

/** The free day; the stories' own words come from the core (mvp-stories.json). */
const DAY = {
  id: 'day', title: 'День с утра', time: 'без срока',
  text: 'Проснуться у себя в квартире, спуститься в город, взять корабль и лететь: станция, пояс астероидов, Луна.',
};
/** Where a story begins and what the hands do in it. */
const WHERE = {
  day: ['Город, ваша квартира', 'корабль · полёт · торговля'],
  water: ['Луна, «Ночлежка» над стволом «Купола»', 'водовоз · ремонт насоса · груз'],
  forge: ['Луна, лагерь «Семь ветров»', 'бур · печь · верстак · стрельбище'],
  convoy: ['Луна, застава «Кордон»', 'броневик · бой на дороге · колесо'],
  prison: ['Луна, фермы «Оранжереи»', 'угон · патруль · каторга · побег'],
  shift: ['Луна, распределительный центр «Перевал»', 'сортировка · короткая работа'],
};
const KEYS = 'WASD — идти · Shift — бегом · мышь — смотреть · E — действовать · Tab — браслет: карта, работа, вещи · Esc — меню';

export function createStart({stories, onPick, onClose}) {
  const el = (tag, style, text) => {
    const e = document.createElement(tag);
    Object.assign(e.style, style);
    if (text != null) e.textContent = text;
    return e;
  };
  const root = el('div', {position: 'fixed', inset: '0', zIndex: 20, display: 'none', fontFamily: FONT, color: '#eef3f6',
    background: 'linear-gradient(180deg, rgba(6,10,12,0.90), rgba(6,10,12,0.74) 45%, rgba(6,10,12,0.92))', overflow: 'hidden'});
  root.id = 'start';
  // The layout is drawn for 1920 × 1080 and scaled to the window.
  const page = el('div', {position: 'absolute', left: '50%', top: '50%', width: '1720px', height: '960px', transformOrigin: '0 0'});
  const head = el('div', {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'});
  const title = el('div', {fontSize: '52px', fontWeight: '700', letterSpacing: '0.5px'}, 'Cascade');
  const close = el('div', {fontSize: '22px', color: '#9fb4bc', cursor: 'pointer', padding: '8px 4px'}, 'Esc — вернуться');
  head.append(title, close);
  const sub = el('div', {fontSize: '26px', color: '#c7d3d8', margin: '10px 0 34px'}, 'С чего начать? Мир один на всех: машины ездят, товар кончается, цены меняются и без вас.');
  const grid = el('div', {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px'});
  const foot = el('div', {position: 'absolute', left: '0', right: '0', bottom: '0', fontSize: '22px', lineHeight: '32px', color: '#9fb4bc'});
  const why = el('div', {color: '#dfe8ec'}), keys = el('div', {}, KEYS);
  foot.append(why, keys);
  page.append(head, sub, grid, foot);
  root.append(page);
  document.body.appendChild(root);

  let cards = [], at = 0, fresh = true;
  const isOpen = () => root.style.display !== 'none';
  function fit() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    page.style.transform = `scale(${k}) translate(-50%, -50%)`;
  }
  function paint() {
    cards.forEach((c, i) => Object.assign(c.box.style, i === at
      ? {background: 'rgba(24,62,76,0.94)', borderColor: '#4fd6ff'}
      : {background: 'rgba(13,20,24,0.88)', borderColor: '#24363e'}));
  }
  function build() {
    const list = [DAY, ...stories().map((s) => ({id: s.id, title: s.title, text: s.text, time: `${s.minutes} минут`, pay: s.reward?.credits}))];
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
  addEventListener('resize', fit);
  close.addEventListener('click', () => onClose?.());

  return {
    root,
    get open() { return isOpen(); },
    /** `asNew`: nothing was played yet, so a pick begins at once and there is nowhere to go back to. */
    show(v, asNew = false) {
      if (v) {
        fresh = asNew;
        close.style.display = fresh ? 'none' : '';
        why.textContent = fresh ? '' : 'Новая история начинается в новом мире: то, что вы делали сейчас, не сохранится.';
        build(); fit();
      }
      root.style.display = v ? '' : 'none';
    },
    /** Keys while it is open; true when used. */
    key(code) {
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
