// Devices that carry every interface (BODY-3): the visor (the centre dot and
// at most two short lines at the bottom), the wristband on Tab (wrist/), the
// ship's MFD pages fed from the core, and the system menu on Esc (EX-1). None
// of them pauses the world (WORLD-3).
import {fmtDist, fmtTime} from './mfd.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

// ---------------------------------------------------------------- visor

export function createVisor() {
  const root = document.createElement('div');
  root.id = 'visor';
  Object.assign(root.style, {position: 'fixed', inset: '0', pointerEvents: 'none', fontFamily: FONT, color: '#eef3f6'});
  const dot = document.createElement('div');
  Object.assign(dot.style, {position: 'absolute', left: '50%', top: '50%', width: '4px', height: '4px', margin: '-2px 0 0 -2px', borderRadius: '50%', background: 'rgba(238,243,246,0.85)', boxShadow: '0 0 2px rgba(0,0,0,0.8)'});
  const lines = document.createElement('div');
  Object.assign(lines.style, {position: 'absolute', left: '0', right: '0', bottom: '42px', textAlign: 'center', fontSize: '22px', lineHeight: '30px', fontWeight: '600', textShadow: '0 1px 3px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.6)'});
  const l1 = document.createElement('div'), l2 = document.createElement('div');
  l2.style.color = '#b9c6cc';
  // A soft shade under the letters: a white sign or a hazard stripe behind them does not eat the words.
  for (const l of [l1, l2]) Object.assign(l.style, {width: 'fit-content', margin: '0 auto', padding: '0 44px', background: 'linear-gradient(90deg, rgba(6,10,12,0), rgba(6,10,12,0.46) 40px, rgba(6,10,12,0.46) calc(100% - 40px), rgba(6,10,12,0))'});
  lines.append(l1, l2);
  root.append(dot, lines);
  document.body.appendChild(root);
  let shown = ['', ''], where = '';
  return {
    /** Two short lines (the second dimmer); empty strings hide them. */
    set(a = '', b = '') {
      if (a === shown[0] && b === shown[1]) return;
      shown = [a, b];
      l1.textContent = a;
      l2.textContent = b;
    },
    get lines() { return shown.slice(); },
    /**
     * In the seat the lines sit at the top of the canopy glass, far from the
     * MFDs below; on foot at the bottom of the view.
     */
    seated(v) {
      if (v) Object.assign(lines.style, {top: '11vh', bottom: 'auto'});
      else Object.assign(lines.style, {top: 'auto', bottom: '42px'});
    },
    /** Fade the lines (0..1): in the seat they fade out as the gaze goes down to the screens. */
    fade(k) { lines.style.opacity = String(Math.max(0, Math.min(1, k))); },
    /** The dot of the look; `at`: where the free mouse has it, −1…1 to the right and up (hands/free.mjs). */
    dot(v, at = null) {
      dot.style.display = v ? '' : 'none';
      const k = at ? `${at[0].toFixed(4)} ${at[1].toFixed(4)}` : '';
      if (k === where) return;
      where = k;
      Object.assign(dot.style, {left: at ? `${50 + at[0] * 50}%` : '50%', top: at ? `${50 - at[1] * 50}%` : '50%', outline: at ? '2px solid rgba(238,243,246,0.55)' : '', outlineOffset: at ? '4px' : ''});
    },
  };
}

// The wristband lives in its own folder: the arm and the glass, the apps, the map (wrist/index.mjs).
export {createWristband} from './wrist/index.mjs';

// ---------------------------------------------------------------- menu (EX-1)

export function createMenu(settings, onChange) {
  const root = document.createElement('div');
  Object.assign(root.style, {position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: '600px', padding: '22px 26px',
    background: 'rgba(8,12,14,0.86)', border: '1px solid #24363e', borderRadius: '8px', color: '#eef3f6', fontFamily: FONT, fontSize: '22px', display: 'none', zIndex: 10});
  const row = (label, input) => {
    const r = document.createElement('label');
    Object.assign(r.style, {display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '12px 0', gap: '18px'});
    const s = document.createElement('span'); s.textContent = label;
    r.append(s, input);
    root.append(r);
    return r;
  };
  const title = document.createElement('div');
  title.textContent = 'Меню · мир не стоит';
  Object.assign(title.style, {fontSize: '24px', fontWeight: '700', marginBottom: '8px'});
  root.append(title);
  const range = (key, min, max, step) => {
    const i = document.createElement('input');
    Object.assign(i, {type: 'range', min, max, step, value: settings[key]});
    i.style.width = '200px';
    const out = document.createElement('span');
    out.textContent = settings[key];
    out.style.width = '56px';
    const wrap = document.createElement('span');
    Object.assign(wrap.style, {display: 'flex', alignItems: 'center', gap: '10px'});
    wrap.append(i, out);
    i.addEventListener('input', () => { settings[key] = Number(i.value); out.textContent = i.value; onChange(key); });
    return wrap;
  };
  const check = (key) => {
    const i = document.createElement('input');
    i.type = 'checkbox'; i.checked = !!settings[key];
    i.style.transform = 'scale(1.5)';
    i.addEventListener('change', () => { settings[key] = i.checked; onChange(key); });
    return i;
  };
  row('Поле зрения, °', range('fov', 60, 100, 1));
  row('Чувствительность мыши', range('sens', 0.3, 3, 0.1));
  row('Инверсия по вертикали', check('invertY'));
  row('Облегчённый режим', check('lite'));
  row('Громкость, %', range('volume', 0, 100, 5));
  row('Музыка и эмбиент, %', range('volAmb', 0, 100, 5));
  row('Эффекты, %', range('volSfx', 0, 100, 5));
  const button = (text, f) => {
    const b = document.createElement('button');
    b.textContent = text;
    Object.assign(b.style, {font: `600 20px ${FONT}`, color: '#eef3f6', background: '#16323c', border: '1px solid #4fd6ff', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer'});
    b.addEventListener('click', (e) => { e.preventDefault(); f(); });
    return b;
  };
  const resetBtn = button('Показать снова', () => { onChange('hints-reset'); resetBtn.textContent = 'Подсказки вернутся'; setTimeout(() => { resetBtn.textContent = 'Показать снова'; }, 2500); });
  row('Подсказки клавиш в кабине', resetBtn);
  row('Истории: начать другую', button('Выбрать', () => onChange('stories')));
  const info = document.createElement('div');
  Object.assign(info.style, {fontSize: '20px', color: '#b9c6cc', marginTop: '14px', lineHeight: '28px'});
  root.append(info);
  const hint = document.createElement('div');
  hint.textContent = 'Щелчок по игре — вернуться';
  Object.assign(hint.style, {fontSize: '20px', color: '#7f939b', marginTop: '10px'});
  root.append(hint);
  document.body.appendChild(root);
  return {
    root,
    get open() { return root.style.display !== 'none'; },
    show(v) { root.style.display = v ? '' : 'none'; },
    info(text) { info.textContent = text; },
    /** Press the «show the hints again» button (tests). */
    resetHints() { resetBtn.click(); },
  };
}

// ---------------------------------------------------------------- MFD data

const MODE_LABEL = ['ПАРК', 'SCM', 'QT', 'QT', 'QT', 'SCM'];

export function shipPage(s, gearDown, nav) {
  return {
    mode: s.mode === 1 && nav ? 'NAV' : MODE_LABEL[s.mode] ?? 'SCM',
    speed: s.mode === 4 ? s.qtSpeed : s.speed,
    altitude: s.altitude < 150_000 ? Math.max(0, s.altitude) : null,
    power: s.power / 100, fuel: 1, qtFuel: s.fuel / 160_000, gear: gearDown,
    wear: [], alarm: s.powerOn ? null : 'ПИТАНИЕ ВЫКЛ',
  };
}

export function routePage(dests, selected, s, reason, qtMode) {
  const phase = s.mode === 2 ? 'spool' : s.mode === 3 ? 'calib' : s.mode === 4 ? 'travel' : 'idle';
  return {
    dests, selected, phase, reason: qtMode || phase !== 'idle' ? reason : null,
    spool: s.spoolTotal > 0 && s.mode >= 2 ? s.spool / s.spoolTotal : 0,
    calib: s.mode >= 3 ? s.calib / 5 : 0,
    travel: s.mode === 4 ? s.progress : 0,
  };
}

export {fmtDist, fmtTime};
