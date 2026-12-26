"""The plan of the town «Подвес» by its floors, and of the workings under it, from town_data.py.

    python town_plan.py town-plan.svg
"""
import html
import math
import sys

import town_data as D
import town_top as U

C = {1: '#ce584e', 2: '#86ac64', 3: '#a47ce0', 4: '#5c96e0', 5: '#ec9a2c', 0: '#969ca0'}
W, H = 1640, 1330
S = []
add = S.append
esc = html.escape


def text(x, y, t, s=13, c='#d8dad6', a='start', b=False, r=0):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{s}" fill="{c}" text-anchor="{a}"{" font-weight=\"600\"" if b else ""}{f" transform=\"rotate({r} {x:.1f} {y:.1f})\"" if r else ""}>{esc(t)}</text>')


def half(x, z):
    """Half the width of the cave at x and at the height z."""
    zt, zb, w = D.top(x), D.low(x), D.WIDE / 2 * D.girth(x)
    c = zb + (zt - zb) * .42
    q = (z - c) / (zt - c) if z > c else (z - c) / ((c - zb) * 1.25)
    return w * math.sqrt(max(0, 1 - q * q)) ** .86 if abs(q) < 1 else 0


def floor(ox, oy, k, z, tier, title, sub):
    """One floor: north is up. k: dots in a metre."""
    X = lambda x: ox + (x - D.X0) * k
    Y = lambda y: oy + (23.5 - (y - D.YC)) * k
    n = 100
    xs = [D.X0 + (D.X1 - D.X0) * i / n for i in range(n + 1)]
    zz = lambda x: z if z is not None else D.low(x) + 1.6
    up = [(X(x), Y(D.YC + half(x, zz(x)) + .5 * math.sin(x * .7) + .4 * math.sin(x * 1.7))) for x in xs if half(x, zz(x)) > .5]
    dn = [(X(x), Y(D.YC - half(x, zz(x)) + .5 * math.sin(x * .8 + 2) + .4 * math.sin(x * 1.3))) for x in xs if half(x, zz(x)) > .5]
    add(f'<path d="M{" L".join(f"{a:.1f} {b:.1f}" for a, b in up + dn[::-1])}Z" fill="#23272c" stroke="#6d6863" stroke-width="2"/>')
    text(ox, oy - 26, title, 18, '#f0f0ec', b=True)
    text(ox, oy - 8, sub, 13, '#a9aca8')
    sx, sy = X(D.SHAFT[0]), Y(D.SHAFT[1])
    if tier != 'F':
        for x0, x1, y0, y1 in {'A': [(-16, 60, 3.4, 4.2)], 'B': [(-27, 1.4, 2.6, 4.2), (14.6, 69, 2.6, 4.2), (60, 74.2, 3.4, 4.2), (83, 92, -3.2, 4.2)], 'C': [(-12, 69, 3.4, 4.2)]}[tier]:
            add(f'<rect x="{X(x0):.1f}" y="{Y(D.YC + y1):.1f}" width="{(x1 - x0) * k:.1f}" height="{(y1 - y0) * k:.1f}" fill="#4a5258"/>')
        for x, t in ((36, 'B'), (24, 'C'), (-10, 'B')):        # the roofed bridges across, the stairs, the ribs
            if t == tier:
                add(f'<rect x="{X(x - 1.3):.1f}" y="{Y(D.YC + 3.4):.1f}" width="{2.6 * k:.1f}" height="{7.5 * k:.1f}" fill="#5c96e0" fill-opacity=".8" stroke="#14171b"/>')
        for x, t in ((27.5, 'B'), (-4.5, 'B'), (53, 'C'), (15.5, 'C'), (57.5, 'B')):
            if t == tier:
                for i in range(6):
                    add(f'<line x1="{X(x + i * .5):.1f}" y1="{Y(D.YC + 3.2):.1f}" x2="{X(x + i * .5):.1f}" y2="{Y(D.YC + 2.0):.1f}" stroke="#d8dad6" stroke-width="1.2"/>')
        for x in (-40, -31.4, -16.6, -3.6, 19.5, 31.5, 43.5, 59.3, 63.8):
            for s in (-1, 1):
                y = half(x, zz(x)) - .9
                if y > 2:
                    add(f'<rect x="{X(x) - 3:.1f}" y="{Y(D.YC + s * y) - 4:.1f}" width="6" height="8" fill="#5c96e0"/>')
    else:
        a = [(X(x), Y(D.YC)) for x in range(-40, 58, 4)]
        add(f'<path d="M{" L".join(f"{p:.1f} {q:.1f}" for p, q in a)}" stroke="#4a5258" stroke-width="{5.8 * k:.0f}" fill="none"/>')
        hx, hy = X(D.HOLE[0]), Y(D.YC)
        for i in range(46):
            r, t = 19 * k * ((i * 37 % 46) / 46) ** .6, i * 2.4
            q = 3 + (i * 13 % 7)
            add(f'<rect x="{hx + r * math.cos(t) - q / 2:.1f}" y="{hy + r * .8 * math.sin(t) - q / 2:.1f}" width="{q}" height="{q * .8:.1f}" fill="#57534f" transform="rotate({i * 31 % 90} {hx + r * math.cos(t):.1f} {hy + r * .8 * math.sin(t):.1f})"/>')
        text(hx, hy + 4, 'обвал', 12, '#c9c7bf', 'middle')
    for key, st, x0, x1, zr, row, h, name, what, who in D.ROOMS:
        if row == 'm' or not (zr == tier or (not isinstance(zr, str) and tier in 'AB' and (zr > -26.7) == (tier == 'A'))):
            continue
        y0, y1 = (6, 14 if zr == 'F' else 12) if st > 1 else (6, 10.2)
        add(f'<rect x="{X(x0):.1f}" y="{Y(D.YC + y1):.1f}" width="{(x1 - x0) * k:.1f}" height="{(y1 - y0) * k:.1f}" rx="{10 if st == 1 else 1.5}" fill="{C[st]}" fill-opacity=".85" stroke="#14171b"/>')
        words, cx, cy = LABEL.get(key, name).split('|'), X((x0 + x1) / 2), Y(D.YC + (y0 + y1) / 2)
        size = min(12, ((x1 - x0) * k - 5) / max(map(len, words)) / .60)
        if size < 9:                       # too narrow for its name: the name stands over it
            text(cx, Y(D.YC + y1) - 5, ' '.join(words), 11.5, C[st], 'middle', True)
            words = []
        for i, w in enumerate(words):
            text(cx, cy + 4 + (i - (len(words) - 1) / 2) * 12, w, round(size, 1), '#0f1114', 'middle', True)
    for key, st, x0, x1, zr, h, name in D.SOUTH:
        if zr == tier:
            add(f'<rect x="{X(x0):.1f}" y="{Y(D.YC - 6):.1f}" width="{(x1 - x0) * k:.1f}" height="{6 * k:.1f}" rx="1.5" fill="{C[st]}" fill-opacity=".55" stroke="#14171b"/>')
            text(X((x0 + x1) / 2), Y(D.YC - 9) + 4, name, 11.5, '#0f1114', 'middle', True)
    if tier in 'CF':
        for x0, x1, t, ex in ((D.X0, D.X0 + 9.5, 'замок', -1), (D.X1 - 9.5, D.X1, 'замок', 1)):
            if tier == 'C':
                add(f'<rect x="{X(x0):.1f}" y="{Y(D.YC + 3):.1f}" width="{(x1 - x0) * k:.1f}" height="{6 * k:.1f}" fill="{C[3]}" stroke="#14171b"/>')
                text(X((x0 + x1) / 2), Y(D.YC) + 4, t, 11.5, '#0f1114', 'middle', True)
    add(f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="{2.8 * k:.1f}" fill="#0c0e10" stroke="{C[2]}" stroke-width="3"/>')
    if tier == 'B':
        add(f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="{6.2 * k:.1f}" fill="none" stroke="{C[2]}" stroke-width="{2 * k:.1f}" stroke-opacity=".55"/>')
        text(sx, sy + 9 * k, 'Клетевая', 11.5, '#d8dad6', 'middle', True)
    if tier == 'A':
        add(f'<circle cx="{X(D.HOLE[0]):.1f}" cy="{Y(D.YC):.1f}" r="{9 * k:.1f}" fill="none" stroke="{C[3]}" stroke-dasharray="5 4"/>')
        text(X(68.6), Y(D.YC - 1), 'крышка', 11, C[3], 'middle')
    if tier in 'AB':                       # the lift: it goes past the upper street and stands at the scales
        dx, dy = X(U.DISC[0]), Y(-U.DISC[1])
        add(f'<circle cx="{dx:.1f}" cy="{dy:.1f}" r="{U.DISC[2] * k:.1f}" fill="#5c96e0" fill-opacity="{.25 if tier == "A" else .75}" stroke="#ec9a2c" stroke-width="3" stroke-dasharray="6 5"/>')
        text(dx, dy + 4, 'Диск', 12, '#f0f0ec' if tier == 'A' else '#0f1114', 'middle', True)


LABEL = {'shop': 'Лавка', 'bar': 'Бар', 'artel': 'Артель', 'scale': 'Весы', 'bath': 'Баня', 'homes_1': 'Семейный ряд', 'homes_2': 'Нижний ряд', 'gauge': 'Давле-|ние', 'oxygen': 'Кислородный|цех', 'lamps': 'Жетоны', 'bar_a': 'Казарма А', 'bar_b': 'Казарма Б',
         'arms': 'Ору-|жейная', 'eyes': 'Глаза', 'suits': 'Скафанд-|ровая', 'canteen': 'Столовая'}

add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Segoe UI, Arial, sans-serif"><rect width="{W}" height="{H}" fill="#14171b"/>')
text(40, 44, 'Город «Подвес» под рудником «Рудный-7»: четыре этажа и то, что под ними', 24, '#f0f0ec', b=True)
for i, s in enumerate((1, 2, 3, 4, 5)):
    add(f'<rect x="{1010 + i * 118}" y="28" width="16" height="16" fill="{C[s]}"/>')
    text(1032 + i * 118, 42, f'{s}. {D.STAGES[s]}', 15, '#d8dad6', b=True)
k = 5.05
floor(40, 120, k, D.TIERS['A'], 'A', 'Верхняя улица, глубина 24 м', 'школа, контора, семьи; за перилами семь метров до следующей улицы')
floor(850, 120, k, D.TIERS['B'], 'B', 'Клетевая улица, глубина 31 м', 'сюда приходят клеть и, четырьмя метрами выше, Диск: жетоны, скафандры, лазарет, столовая')
floor(40, 460, k, D.TIERS['C'], 'C', 'Нижняя улица, глубина 38 м', 'баня, огород и всё, что пристроила осада; по концам замки')
floor(850, 460, k, None, 'F', 'Дно, глубина 48 м', 'вода, кислород, мастерская, торг; дорога для машин, на полу никто не живёт')

# the workings, seen from above
m, ox, oy = 3.72, 660, 1240
X, Y = lambda x: ox + x * m, lambda y: oy - y * m
text(40, 790, 'Пещеры и забои, вид сверху', 18, '#f0f0ec', b=True)
text(40, 808, 'число рядом с названием это глубина в метрах; город показан пунктиром', 13, '#a9aca8')
xs = [D.X0 + 150 * i / 60 for i in range(61)]
o = [(X(x), Y(D.YC + 23 * D.girth(x))) for x in xs] + [(X(x), Y(D.YC - 23 * D.girth(x))) for x in xs[::-1]]
deep = lambda z: .35 + .6 * min(1, -z / 240)
for st, r, pts in sorted(D.WAYS, key=lambda w: w[2][0][2]):
    add(f'<path d="M{" L".join(f"{X(p[0]):.1f} {Y(p[1]):.1f}" for p in pts)}" fill="none" stroke="{C[st]}" stroke-width="{max(3, 2 * r * m * .8):.1f}" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".9"/>')
add(f'<path d="M{" L".join(f"{X(p[0]):.1f} {Y(p[1]):.1f}" for p in D.RIBS)}" fill="none" stroke="{C[1]}" stroke-width="{16.8 * m:.0f}" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".40"/>')
for i in range(8):
    x, n = -58 - 40 + i * 11.4, 11 if i in (0, 7) else 22
    add(f'<path d="M{X(x):.1f} {Y(40 - n):.1f}V{Y(40 + n):.1f}" stroke="{C[2]}" stroke-width="{6 * m:.0f}" stroke-linecap="round"/>')
for j in range(5):
    y, L = 18 + j * 11, 28.5 if j in (0, 4) else 40
    add(f'<path d="M{X(-58 - L):.1f} {Y(y):.1f}H{X(-58 + L):.1f}" stroke="{C[2]}" stroke-width="{6 * m:.0f}" stroke-linecap="round"/>')
for key, st, c, r, name, *_ in D.CAVES:
    if key not in ('ribs', 'comb', 'burrow'):
        add(f'<ellipse cx="{X(c[0]):.1f}" cy="{Y(c[1]):.1f}" rx="{r[0] * m:.1f}" ry="{r[1] * m:.1f}" fill="{C[st]}" fill-opacity=".8"/>')
for a, b, _ in D.KNOTS:
    add(f'<circle cx="{X(a):.1f}" cy="{Y(b):.1f}" r="{3.6 * m:.1f}" fill="{C[1]}"/>')
add(f'<path d="M{" L".join(f"{a:.1f} {b:.1f}" for a, b in o)}Z" fill="none" stroke="#d8dad6" stroke-width="1.6" stroke-dasharray="7 5"/>')
add(f'<circle cx="{X(8):.1f}" cy="{Y(48):.1f}" r="{3 * m:.1f}" fill="#0c0e10" stroke="{C[2]}" stroke-width="4"/>')
TAG = {'frost': (0, 0), 'ribs': (6, -16), 'sun': (0, 0), 'burrow': (32, 22), 'glass': (-8, 4), 'comb': (0, 0), 'bubble': (0, 0), 'mirror': (0, -4), 'silent': (0, -4)}
for key, st, c, r, name, *_ in D.CAVES:
    dx, dy = TAG[key]
    t = f'{name}, {-c[2]}'
    x, y = X(c[0] + dx), Y(c[1] + dy)
    w = len(t) * 7.9 + 12
    add(f'<rect x="{x - w / 2:.1f}" y="{y - 12:.1f}" width="{w:.1f}" height="21" fill="#14171b" fill-opacity=".86"/>')
    text(x, y + 4, t, 14, '#f0f0ec', 'middle', True)
text(X(8), Y(48) + 27, 'ствол', 13, '#f0f0ec', 'middle')
text(X(-14), Y(74.5), 'город', 13, '#d8dad6', 'middle')
add(f'<path d="M{X(170):.1f} 1290H{X(220):.1f}" stroke="#d8dad6" stroke-width="3"/>')
text(X(195), 1280, '50 м', 13, a='middle')
text(X(236), 1314, 'Рисует town_plan.py по числам town_data.py. Предложение Клода, в игре этого нет.', 12, '#8d918e', 'end')
add('</svg>')
open(sys.argv[1], 'w', encoding='utf8', newline='\n').write('\n'.join(S))
