// The old and the new list of rules side by side: node draw-rules.mjs. Writes rules-new.svg into docs/design/schemes-audit.
import { writeFileSync } from 'node:fs';
const out = new URL('../../../design/schemes-audit/rules-new.svg', import.meta.url);
const C = { bg: '#f5f4ef', ink: '#1d2329', soft: '#6b7178', keep: '#2d7d4f', edit: '#2d6cb3', join: '#c77700', add: '#8a4bb0', gone: '#c23b2b' };
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, t, s = 16, c = C.ink, b = 0, a = 'start') => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}"${b ? ' font-weight="600"' : ''} text-anchor="${a}">${esc(t)}</text>`;
// old rule, its fate, the new rule it goes to (0 is the order of work)
const OLD = [['Сначала работа, потом форма', 'edit', 2], ['Всё откуда-то берётся и куда-то уходит', 'edit', 4], ['Где работает, там и живёт смену', 'join', 5], ['Место для тела и своя минута', 'join', 5],
  ['Сначала право на место, потом движение', 'join', 6], ['У каждого пути есть причина', 'join', 6], ['Скрещиваться можно в узле', 'join', 6], ['Стык это договор двух сторон', 'keep', 8],
  ['Одна поломка не останавливает', 'edit', 9], ['Мир слышит игрока', 'edit', 10], ['Проверка честная', 'gone', 0]];
const NEW = [['Место узнают с первого взгляда', 'и помнят одной фразой', 'add'], ['По месту видно, что здесь делают', 'начать можно и с картинки', 'edit'], ['Видно, чьё это место', 'и что в нём надстроили, бросили, переделали', 'add'],
  ['Ничего не берётся из воздуха', 'и видно, чего здесь не хватает', 'edit'], ['Здесь живут, а не только работают', 'на краю грубее, чем в центре', 'join'], ['Опасное и тяжёлое идёт своей дорогой', 'у трубы причина, на скрещении узел', 'join'], ['Людей сводим', 'есть общее место, и через него ходят насквозь', 'add'],
  ['Где сходятся двое, договорились оба', 'что передают и что при поломке', 'keep'], ['Поломка не убивает, но её чувствуют', 'рядом и вдали', 'edit'], ['Здесь есть что сделать руками', 'и кто-то это заметит, но не в каждом углу', 'edit']];
const top = 150, H = 66, ho = 48, b = [], yo = (i) => top + i * (NEW.length * H + 70) / OLD.length + 24, yn = (i) => top + i * H + 28;
b.push(text(30, 48, 'Правила места: было одиннадцать, предлагаю десять', 30, C.ink, 1), text(30, 80, 'Правило говорит, каким должно быть место. Лёша ещё не решал.', 16, C.soft), text(30, 128, 'Было', 18, C.ink, 1), text(690, 128, 'Стало', 18, C.ink, 1));
OLD.forEach(([t, f, n], i) => { const y1 = yo(i), y2 = n ? yn(n - 1) : yn(NEW.length) + 8; b.push(`<path d="M430 ${y1} C 560 ${y1}, 560 ${y2}, 676 ${y2}" fill="none" stroke="${C[f]}" stroke-width="3" opacity=".75"/>`, `<rect x="24" y="${y1 - ho / 2}" width="406" height="${ho}" rx="6" fill="#fff" stroke="${C[f]}" stroke-width="1.6"/>`, text(40, y1 + 6, t, 17)); });
NEW.forEach(([t, s, f], i) => { const y = yn(i); b.push(`<rect x="676" y="${y - 29}" width="540" height="58" rx="6" fill="#fff" stroke="${C[f]}" stroke-width="${f === 'add' ? 3 : 1.6}"/>`, `<circle cx="704" cy="${y}" r="15" fill="${C[f]}"/>`, text(704, y + 6, String(i + 1), 16, '#fff', 1, 'middle'), text(732, y - 4, t, 18, C.ink, 1), text(732, y + 18, s, 15, C.soft)); });
const yg = yn(NEW.length) + 8; b.push(`<rect x="676" y="${yg - 24}" width="540" height="48" rx="6" fill="none" stroke="${C.gone}" stroke-width="1.6" stroke-dasharray="6 5"/>`, text(692, yg + 6, 'Ушло в порядок работы: это о нас, а не о месте', 16, C.soft));
const yl = Math.max(yg, yo(OLD.length - 1)) + 62; [['keep', 'оставлено'], ['edit', 'переписано'], ['join', 'слито'], ['add', 'новое'], ['gone', 'убрано из списка']].forEach(([f, t], i) => b.push(`<rect x="${30 + i * 190}" y="${yl - 12}" width="26" height="8" fill="${C[f]}"/>`, text(64 + i * 190, yl - 2, t, 16)));
const h = Math.round(yl + 26);
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 ${h}" font-family="Segoe UI, Open Sans, Arial, sans-serif" role="img" aria-label="Старый список из одиннадцати правил рядом с новым из десяти"><rect width="1240" height="${h}" fill="${C.bg}"/>${b.join('')}</svg>\n`);
console.log('rules-new.svg 1240 x', h);
