// A debug teleport of «Первый день», only for development (ADR 0038). It breaks WORLD-2 on
// purpose: the body moves to a place of the route at once. It is there only with ?debug on the
// address, as a list of places in the system menu (EX-1); the core takes the jump as the act
// `warp` and counts it in the day's `warps`, so a real play of the day shows none.

// search: location.search. menu: the box of the system menu; the list goes before its button.
// places: [{name, at() -> [x, y, z] of the feet, look: [x, y, z]}]. warp(place): move the body, or
// say why not; returns true if it moved. resume(): back into the game, as the menu's button does.
// steps: [{name, go()}], the steps of the day (?step= of PR #38): the page starts the day again and the
// route bot walks it to the step, honestly. They moved here off the wrist: debugging is not on the body.
export function createWarpMenu({search, menu, places, warp, resume, steps = []}) {
  const on = new URLSearchParams(search || '').has('debug');
  if (!on || !menu || typeof document === 'undefined' || !document.head) return {on};
  const box = document.createElement('div');
  box.className = 'warp';
  box.innerHTML = '<div class="warpHead">Отладка: телепорт <span>только для разработки, нарушает WORLD-2</span></div><div class="warpList"></div>';
  const list = box.querySelector('.warpList');
  places.forEach(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = p.name;
    b.addEventListener('click', () => { if (warp(p)) resume(); });
    list.appendChild(b);
  });
  if (steps.length) {
    const head = document.createElement('div');
    head.className = 'warpHead warpSteps';
    head.innerHTML = 'Отладка: шаг дня <span>день начинается заново, бот проходит его до шага по правилам</span>';
    const sl = document.createElement('div');
    sl.className = 'warpList';
    for (const s of steps) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.name;
      b.addEventListener('click', () => s.go());
      sl.appendChild(b);
    }
    box.append(head, sl);
  }
  menu.insertBefore(box, menu.querySelector('#go'));
  const style = document.createElement('style');
  style.textContent = `.warp{margin:0 0 18px;padding:12px 14px;border:1px dashed var(--signal);border-radius:10px}
.warp .warpHead{font-size:15px;margin-bottom:8px}
.warp .warpHead span{display:block;font-size:13px;color:var(--muted)}
.warp .warpSteps{margin-top:12px}
.warp .warpList{display:flex;flex-wrap:wrap;gap:6px}
.start .warp button{font:500 14px "IBM Plex Sans",sans-serif;color:var(--ink);background:#2A3A4A;border:1px solid var(--line);border-radius:7px;padding:6px 10px;min-height:32px}
.start .warp button:hover{border-color:var(--signal)}`;
  document.head.appendChild(style);
  return {on};
}
