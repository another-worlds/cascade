"""Lay the sheet of the workshop «Север»: the hall with its groups, the nine steps, the same with a mistake; and the plan with sizes.

    python label_sever.py FRAMES_DIR LOOK_DIR      (sever-hall, -good, -bad .jpg and their marks, made by sever.py)
"""
import html
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

import sever_data as S

OUT, LOOK = sys.argv[1], sys.argv[2]
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
C = {k: rgb(v[1]) for k, v in S.GROUPS.items()}
C[''] = (200, 200, 196)
INK, GREY, BACK, RED, GREEN = (240, 240, 236), (186, 189, 189), (18, 20, 23), (236, 92, 70), (120, 214, 140)

# mark, group, place of the plate, two lines
CALLS = (
    ('bars', 'bar', 60, 40, 'Заготовка', 'пруток с дока 1, пила, весы'),
    ('heater', 'heat', 960, 20, 'Жар', 'нагрев током, два пресса'),
    ('cool', 'cool', 1330, 40, 'Остывание', 'короб с обдувом: от красного к чёрному'),
    ('mods', 'mods', 640, 500, 'Модули', 'блоки «Ток» и другие'),
    ('lathe_1', 'chip', 1580, 200, 'Стружка', 'два токарных и сверлильный'),
    ('harden', 'tint', 1640, 930, 'Цвет', 'закалка и шлифовка'),
    ('coils', 'wire', 700, 1050, 'Медь', 'намотка, катушки за спиной'),
    ('table', 'hand', 350, 990, 'Руки', 'стол подковой, всё на длину руки'),
    ('stand', 'spin', 30, 520, 'Стенд', 'циферблат в метр, его видно от прессов'),
    ('shelf', 'spin', 30, 200, 'Готовое', 'в пяти метрах от слесарной'),
    ('cell_line', 'cell', 1000, 1150, 'Батареи', 'своя линия за низкой стеной'),
    ('ammo_table', 'ammo', 30, 1010, 'Заряды', 'за толстой стеной, дверь одна'),
)
NUM = tuple((s[2], s[0]) for s in S.STEPS)
OK = ('торец блестит', 'цвет ровный', 'стенка везде одна', 'полчаса в коробе', 'стружка лентой', 'восемь отверстий', 'синее кольцо', 'медь рядами', 'лепестки сошлись', 'стрелка стоит')
BAD = ('', '', 'стенка 51 и 33 мм.|Пресс молчит', 'в ряду|не отличить', 'стружка рвётся,|внутри чёрное пятно', 'сверлу|всё равно', 'тонкая сторона|посерела', 'медь закрыла|пятно', 'снаружи|не отличить', 'стрелка бьётся,|красная лампа')


def plate(d, st, x, y, a, b):
    w = max(d.textlength(a, f(23, True)), d.textlength(b, f(18)))
    d.rectangle([x - 14, y - 4, x + w + 14, y + 57], fill=BACK)
    d.rectangle([x - 14, y - 4, x - 7, y + 57], fill=C[st])
    d.text((x, y - 2), a, font=f(23, True), fill=INK)
    d.text((x, y + 28), b, font=f(18), fill=GREY)


hall = Image.open(os.path.join(OUT, 'sever-hall.jpg')).convert('RGB')
hw, hh = 1920, round(1920 * hall.height / hall.width)
hall = hall.resize((hw, hh), Image.LANCZOS)
strips = [Image.open(os.path.join(OUT, 'sever-%s.jpg' % k)).convert('RGB').resize((1920, 360), Image.LANCZOS) for k in ('good', 'bad')]
top, band = 84, 84
H = top + hh + 60 + 2 * (300 + band) + 70
im = Image.new('RGB', (1920, H), BACK)
d = ImageDraw.Draw(im)
d.text((30, 18), 'Цех «Север»: станки одной работы стоят вместе', font=f(34, True), fill=INK)
d.text((890, 32), 'одна вещь идёт по кругу, от прутка до стенда, и висит у всех на виду', font=f(21), fill=GREY)
im.paste(hall, (0, top))
M = json.load(open(os.path.join(OUT, 'marks-sever-hall.json')))
px = lambda k: (M[k][0] * hw, top + (1 - M[k][1]) * hh)
todo = []
for key, st, x, y, a, b in CALLS:
    y += top
    X, Y = px(key)
    w = max(d.textlength(a, f(23, True)), d.textlength(b, f(18)))
    x = min(x, 1902 - w)
    cx = x - 14 if X < x else x + w + 14 if X > x + w else X
    cy = y + 26 if not x <= X <= x + w else (y - 4 if Y < y else y + 57)
    d.line([(cx, cy), (X, Y)], fill=(235, 235, 230), width=2)
    d.ellipse([X - 5, Y - 5, X + 5, Y + 5], fill=C[st], outline=(255, 255, 255), width=2)
    todo.append((st, x, y, a, b))
for t in todo:
    plate(d, *t)
for key, n in NUM:                               # the numbers of the steps stand where the person stands
    X, Y = px('at_' + key)
    g = next(m[1] for m in S.MACHINES if m[0] == key)
    d.ellipse([X - 17, Y - 17, X + 17, Y + 17], fill=C[g], outline=(255, 255, 255), width=3)
    d.text((X, Y - 1), str(n), font=f(21, True), fill=(16, 18, 20), anchor='mm')
for key, t in (('master', 'помост мастера'), ('misfits', 'плита брака'), ('dies', 'штампы'), ('tools', 'инструмент')):
    X, Y = px(key)
    w = d.textlength(t, font=f(16, True))
    d.rectangle([X - w / 2 - 6, Y - 62, X + w / 2 + 6, Y - 39], fill=BACK)
    d.text((X, Y - 51), t, font=f(16, True), fill=INK, anchor='mm')
c = S.counts()
y = top + hh + 14
d.text((30, y), 'Одна ступица, десять шагов', font=f(27, True), fill=INK)
d.text((440, y + 8), 'цепь: %d метров, %d крюка, шаг за %d секунд, круг за %d минуты. Готовую вещь можно проследить глазами до прутка' % (round(c['цепь, м']), c['крюков'], S.PACE, round(c['круг, мин'])), font=f(19), fill=GREY)
for r, (a, words, col, head) in enumerate(((strips[0], OK, GREEN, 'положил ровно'), (strips[1], BAD, RED, 'сдвинул на 9 мм'))):
    y0 = y + 48 + r * (300 + band)
    im.paste(a.crop((0, 8, 1920, 308)), (0, y0))
    d.rectangle([0, y0, 8, y0 + 300 + band - 6], fill=col)
    d.text((24, y0 + 8), head, font=f(21, True), fill=col)
    for i in range(10):
        cx = 1920 * (.5 + (-2.43 + i * .54) / 5.45)
        s = S.STEPS[i]
        if r == 0:
            d.text((cx, y0 + 306), '%d. %s' % (s[0], s[3]), font=f(20, True), fill=C[s[1]], anchor='ma')
            d.text((cx, y0 + 336), words[i], font=f(17), fill=GREY, anchor='ma')
        else:
            for q, t in enumerate(words[i].split('|')):
                d.text((cx, y0 + 306 + q * 23), t, font=f(17, i == 9), fill=(224, 200, 196) if i > 1 else GREY, anchor='ma')
d.text((30, H - 40), 'Сдвиг на нижнем ряду нарисован втрое больше настоящего. На «Воле» такая ступица бьёт на 60 км/ч с силой %d ньютонов на каждом обороте. Предложение Клода, в игре этого нет.' % round(c['удар на 60 км/ч у «Вола», Н'], -1), font=f(18), fill=GREY)
im.save(os.path.join(LOOK, 'sheet.jpg'), quality=90)

# ---- the plan with sizes, for whoever builds it
K, ox, oz = 25.0, 70, 90
x0, x1, z0, z1, Hh = S.HALL
W_, H_ = int((x1 - x0) * K + 110), int((z1 - z0) * K + 150)
P = lambda x, z: (ox + (x - x0) * K, oz + (z - z0) * K)
L = []
add = L.append


def text(x, y, t, s=13, c='#d8dad6', a='middle', b=False):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{s}" fill="{c}" text-anchor="{a}"{" font-weight=\"600\"" if b else ""}>{html.escape(t)}</text>')


def rect(a, b, c_, d_, fill, op=1.0, extra=''):
    (xa, ya), (xb, yb) = P(a, c_), P(b, d_)
    add(f'<rect x="{xa:.1f}" y="{ya:.1f}" width="{xb - xa:.1f}" height="{yb - ya:.1f}" fill="{fill}" fill-opacity="{op}" {extra}/>')


add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W_} {H_}" font-family="Segoe UI, Arial, sans-serif"><rect width="{W_}" height="{H_}" fill="#14171b"/>')
text(ox, 34, 'Цех «Север», план с размерами', 24, '#f0f0ec', 'start', True)
text(ox, 58, 'метры игры: x на восток, z на юг; размер станка в метрах, кружок это место человека, жёлтая линия это цепь', 14, '#a9aca8', 'start')
rect(x0, x1, z0, z1, '#23272c', 1, 'stroke="#7b7f82" stroke-width="3"')
for x in range(-20, 35, 5):
    a, b = P(x, z0), P(x, z1)
    add(f'<path d="M{a[0]:.1f} {a[1]:.1f}V{b[1]:.1f}" stroke="#30353b"/>')
    text(a[0], b[1] + 20, str(x), 12, '#8d918e')
for z in range(-60, -10, 5):
    a, b = P(x0, z), P(x1, z)
    add(f'<path d="M{a[0]:.1f} {a[1]:.1f}H{b[0]:.1f}" stroke="#30353b"/>')
    text(a[0] - 10, a[1] + 4, str(z), 12, '#8d918e', 'end')
for w in S.WALLS:
    rect(*w[:4], '#8b8f92')
for a, b, c_, d_, t in ((x1 - .3, x1 + .3, -44.9, -43.1, 'слесарная'), (x1 - .3, x1 + .3, -22.9, -21.1, 'бытовка'), (22.7, 25.3, z1 - .3, z1 + .3, 'док 1')):
    rect(a, b, c_, d_, '#e0b04a')
    q = P((a + b) / 2, (c_ + d_) / 2)
    text(q[0] - (14 if b > 30 else 0), q[1] + (4 if b > 30 else -12), t, 13, '#e0b04a', 'end' if b > 30 else 'middle')
pts = S.smooth(S.loop_points(.5))
add('<path d="M' + ' L'.join('%.1f %.1f' % P(x, z) for x, z, _ in pts) + 'Z" fill="none" stroke="#d9a91e" stroke-width="3"/>')
for at, side in S.PASS:
    a = P(at, S.LOOP[3] if side == 's' else S.LOOP[2]) if side in 'sn' else P(S.LOOP[0] if side == 'w' else S.LOOP[1], at)
    add(f'<rect x="{a[0] - 16:.1f}" y="{a[1] - 16:.1f}" width="32" height="32" fill="#d8dad6" fill-opacity=".18"/>')
    text(a[0], a[1] + 5, 'проход', 10, '#d8dad6')
a, b = P(S.HOT[1], S.LOOP[3]), P(S.HOT[0], S.LOOP[3])
add(f'<path d="M{a[0]:.1f} {a[1]:.1f}H{b[0]:.1f}" stroke="#e0562f" stroke-width="6"/>')
text((a[0] + b[0]) / 2, a[1] - 10, 'горячее, прохода нет', 12, '#e0806a')
for i, m in enumerate(S.MACHINES):
    col = S.GROUPS[m[1]][1] if m[1] else '#9a9d9e'
    rect(m[3], m[4], m[5], m[6], col, .85, 'stroke="#14171b" rx="2"')
    a, b = P((m[3] + m[4]) / 2, (m[5] + m[6]) / 2)
    wpx = (m[4] - m[3]) * K
    size = ' × '.join(('%.2f' % v).rstrip('0').rstrip('.') for v in (m[4] - m[3], m[6] - m[5], m[7]))
    words = m[2].split(' ') if len(m[2]) * 7 > wpx else [m[2]]
    n = len(words)
    for q, t in enumerate(words):
        text(a, b - 2 + (q - n / 2 + .5) * 14 - (5 if (m[6] - m[5]) * K > 40 else 0), t, 12.5, '#0f1114', b=True)
    if (m[6] - m[5]) * K > 28:
        text(a, b + 7 + n * 7, size, 10.5, '#0f1114')
    fx, fz, _ = S.front(m)
    if m[1] or m[0] == 'misfits':
        q = P(fx, fz)
        add(f'<circle cx="{q[0]:.1f}" cy="{q[1]:.1f}" r="7" fill="none" stroke="{col}" stroke-width="3"/>')
for key, n in NUM:
    fx, fz, _ = S.front(next(m for m in S.MACHINES if m[0] == key))
    q = P(fx, fz)
    add(f'<circle cx="{q[0]:.1f}" cy="{q[1]:.1f}" r="11" fill="#f0f0ec"/>')
    text(q[0], q[1] + 5, str(n), 14, '#0f1114', b=True)
text(W_ - 40, H_ - 14, 'Рисует label_sever.py по числам sever_data.py, те же числа в plan.json. Предложение Клода, в игре этого нет.', 12, '#8d918e', 'end')
add('</svg>')
open(os.path.join(LOOK, 'plan.svg'), 'w', encoding='utf8', newline='\n').write('\n'.join(L))
print('sheet', im.size)
