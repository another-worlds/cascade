// The page's own buttons. They belong to the test page, not to the game: in the
// game the drawing would be shown by a visor or by the table of the shift master.
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export function createPanel({views, plan, game, norms, go, setDraw, setMarks, flow, worlds, chain, setFlow, eye, swap, speed}) {
  const root = el('div', 'panel'), now = {view: null, draw: 0, marks: true};
  const row = el('div', 'views');
  const tabs = Object.entries(views).map(([id, v], i) => { const b = el('button', '', `${i + 1} ${v.name}`); b.onclick = () => { go(id); set({view: id}); b.blur(); }; row.append(b); return [id, b]; });
  const tools = el('div', 'tools');
  const modes = ['Только сцена', 'Чертёж поверх', 'Чертёж'].map((s, i) => { const b = el('button', '', s); b.onclick = () => { act.draw(i); b.blur(); }; tools.append(b); return b; });
  const mk = el('button', '', 'Разметка'); mk.onclick = () => { act.marks(!now.marks); mk.blur(); }; tools.append(mk);
  const sw = el('button', eye ? 'on' : '', eye ? 'Ангар расставлен на глаз' : 'Показать расставленный на глаз'); sw.onclick = swap; tools.append(sw);
  const hint = el('div', 'hint', 'Мышь с нажатой кнопкой: смотреть. WASD: идти, Shift: быстрее. B: чертёж, M: разметка.');
  const slow = el('div', 'hint slow'); const tell = () => { slow.textContent = speed(); };
  const facts = el('div', 'facts');
  const fact = (a, b) => { const p = el('div'); p.append(el('b', '', a), el('span', '', b)); facts.append(p); };
  fact(`${plan.metres.toLocaleString('ru')} м`, 'пешком за одно обслуживание корабля, места нашёл расчёт');
  fact(`${game.metres.toLocaleString('ru')} м`, 'та же работа, места стоят как в нынешнем ангаре игры');
  fact(plan.looked.toLocaleString('ru'), 'расстановок посчитано, взята лучшая');
  root.append(facts, tools, row, hint, slow); tell();
  document.body.append(root);
  // The calculation of the port: what goes in, and every size that comes out of it.
  const side = el('div', 'calc'), list = el('div', 'steps'), many = el('output'), range = el('input'), ws = el('div', 'tools');
  range.type = 'range'; range.min = 40; range.max = 200; range.step = 10; range.value = flow.boxes; range.id = 'boxes'; many.htmlFor = 'boxes';
  const lab = el('label', '', 'Контейнеров в сутки: '); lab.htmlFor = 'boxes'; lab.append(many);
  range.oninput = () => { many.textContent = range.value; }; range.onchange = () => { setFlow({boxes: Number(range.value)}); range.blur(); };
  const wb = Object.entries(worlds).map(([id, w]) => { const b = el('button', '', w.name); b.onclick = () => { setFlow({world: id}); b.blur(); }; ws.append(b); return [id, b]; });
  side.append(el('h1', '', 'Порт, посчитанный от груза'), lab, range, ws, list); root.prepend(side);
  function calc() {
    const c = chain(); many.textContent = c.boxes; list.replaceChildren();
    for (const [id, b] of wb) b.classList.toggle('on', id === c.world);
    for (const s of c.steps) { const p = el('div', 'step'); p.append(el('span', '', s.name), el('b', '', Math.round(s.value).toLocaleString('ru')), el('small', '', ((t) => (s.src ? `${t}. ${s.src}` : `${t}. Наше допущение`))(s.calc.replace(/(\d)\.(\d)/g, '$1,$2')))); list.append(p); }
  }
  calc();
  const act = {draw: (v) => { setDraw(v); }, marks: (v) => { setMarks(v); }};
  function set(o) {
    Object.assign(now, o);
    for (const [id, b] of tabs) b.classList.toggle('on', id === now.view);
    modes.forEach((b, i) => b.classList.toggle('on', i === now.draw));
    mk.classList.toggle('on', now.marks);
    const out = !!views[now.view]?.port; facts.classList.toggle('show', now.draw > 0 && !out); side.classList.toggle('show', out);
  }
  return {root, set, act, calc, now, speed: tell};
}
