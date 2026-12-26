"""rudny-top.svg: the yard of «Рудный-7» from above with what is new, who goes where, and the lift cut open beside it.

    python top_plan.py
"""
import math
import os

import town_top as U

HERE = os.path.dirname(os.path.abspath(__file__))
C = {1: '#ce584e', 2: '#86ac64', 3: '#a47ce0', 4: '#5c96e0', 5: '#ec9a2c'}
S = {1: 'Дыра', 2: 'Ствол', 3: 'Воздух', 4: 'Город', 5: 'Осада'}
K, OX, OZ = 5.6, 840, 740
X = lambda x: OX + x * K
Z = lambda z: OZ + z * K
out = []
add = out.append
esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;')


def text(x, y, t, size=17, fill='#e8e8e4', anchor='start', bold=False):
    add('<text x="%.1f" y="%.1f" font-size="%d" fill="%s" text-anchor="%s"%s>%s</text>' % (x, y, size, fill, anchor, ' font-weight="700"' if bold else '', esc(t)))


def note(x, z, tx, ty, a, b, st, anchor='start'):
    """A plate with a line to its thing."""
    px, pz = X(x), Z(z)
    w = max(len(a) * 10.2, len(b) * 7.9) + 26
    x0 = tx if anchor == 'start' else tx - w
    cx = x0 if px < x0 else x0 + w if px > x0 + w else px
    cy = ty + 24 if not x0 <= px <= x0 + w else (ty if pz < ty else ty + 48)
    add('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#d8d8d2" stroke-width="1.4"/><circle cx="%.1f" cy="%.1f" r="4.5" fill="%s" stroke="#fff"/>' % (cx, cy, px, pz, px, pz, C[st]))
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="48" fill="#121417"/><rect x="%.1f" y="%.1f" width="6" height="48" fill="%s"/>' % (x0, ty, w, x0, ty, C[st]))
    text(x0 + 16, ty + 20, a, 17, bold=True)
    text(x0 + 16, ty + 39, b, 14, '#bfc2c2')


def way(P, colour, dash='', w=3.2):
    add('<polyline points="%s" fill="none" stroke="%s" stroke-width="%.1f" stroke-linejoin="round" marker-end="url(#a%s)"%s/>' % (' '.join('%.1f,%.1f' % (X(x), Z(z)) for x, z in P), colour, w, colour[1:], ' stroke-dasharray="%s"' % dash if dash else ''))


def main():
    W, H = 2560, 1560
    add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" font-family="Segoe UI, Arial, sans-serif">' % (W, H))
    add('<defs>%s<pattern id="hat" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#1c2024"/><rect width="4" height="9" fill="#ec9a2c"/></pattern></defs>' % ''.join(
        '<marker id="a%s" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#%s"/></marker>' % (c, c) for c in ('f0c33c', 'f5f5f0', '7fe0a0', 'ff7a5a')))
    add('<rect width="%d" height="%d" fill="#1a1d20"/>' % (W, H))
    add('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#34383b"/><circle cx="%.1f" cy="%.1f" r="%.1f" fill="#2b2f32" stroke="#4a4f53" stroke-width="1.5" stroke-dasharray="6 5"/>' % (X(0), Z(0), 134 * K, X(0), Z(0), 120 * K))
    # the roads
    road = [(86, 37), (129, 41), (150, 40), (165, 35)]
    line = lambda P, w, c: add('<polyline points="%s" fill="none" stroke="%s" stroke-width="%.1f" stroke-linejoin="round"/>' % (' '.join('%.1f,%.1f' % (X(x), Z(z)) for x, z in P), c, w * K))
    line(road, 9, '#5b6063')
    line(U.RING, 7, '#3d4c60')
    for x0, z0, x1, z1 in ((45.5, 32.5, 87, 41.5), (45.5, 41.5, 73, 97), (34.5, 67, 45.5, 97), (73, 41.5, 84, 56), (61, 20.5, 76.4, 32.5), (12.6, 36.5, 45.5, 39.9)):
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#50565a"/>' % (X(x0), Z(z0), (x1 - x0) * K, (z1 - z0) * K))
    for s in U.game_boxes():               # what the game has
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#7d8488" stroke="#23272a" stroke-width=".8"/>' % (X(s[0]), Z(s[2]), (s[3] - s[0]) * K, (s[5] - s[2]) * K))
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#6b4a42" stroke="#ce584e"/>' % (X(78), Z(58), 15 * K, 36 * K))
    for p in U.PARTS:
        k, st, x0, x1, z0, z1 = p[:6]
        if k in ('disc', 'pad_1', 'pad_2') or k.startswith('post'):
            r = (x1 - x0) / 2
            q = ' '.join('%.1f,%.1f' % (X((x0 + x1) / 2 + r * math.cos((i + .5) * math.tau / 8)), Z((z0 + z1) / 2 + r * math.sin((i + .5) * math.tau / 8))) for i in range(8))
            add('<polygon points="%s" fill="%s" fill-opacity=".55" stroke="%s" stroke-width="2.5"/>' % (q, C[st], C[st]))
            if k == 'disc':
                add('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#1c2024" stroke="url(#hat)" stroke-width="5"/>' % (X(U.DISC[0]), Z(U.DISC[1]), U.DISC[2] * K))
        else:
            add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" fill-opacity=".5" stroke="%s" stroke-width="2.5"/>' % (X(x0), Z(z0), (x1 - x0) * K, (z1 - z0) * K, C[st], C[st]))
    # who goes where
    way([(163, 38), (129, 43.5), (96, 39), (50, 35), (49, 88), (59.5, 90), (59.5, 60)], '#f0c33c')
    way([(163, 33), (129, 38), (88, 34), (80.4, 18), (80.4, -36)], '#f5f5f0')
    way([(68, 29), (76.6, 22), (76.6, -34), (88, -43)], '#7fe0a0', '9 7')
    way([(18, -103), (18, -108), (36, -110), (58, -98), (80, -82), (90, -56), (85, -47)], '#ff7a5a', '4 5')
    # names of the old ones
    for x, z, t in ((0, -16, 'модуль'), (8, -48, 'копёр'), (30, -49, 'подъём'), (-22.5, 20, 'бункеры'), (30, 14, 'штабель'), (49, 0, 'шар'), (49, 20, 'шар'), (-41, 12, 'бак'), (-41, 31, 'бак'), (-41, 50, 'бак'), (60, -36, 'панели'), (0, 66, 'площадка 1'), (57, 78, 'доки'), (85.5, 76, 'жила'), (-50, -38, 'отвал'), (0, 95.5, 'стена')):
        text(X(x), Z(z) + 5, t, 14, '#0f1113' if t not in ('площадка 1', 'доки', 'жила') else '#f0f0ec', 'middle', True)
    P = {p[0]: p for p in U.PARTS}
    mid = lambda k: ((P[k][2] + P[k][3]) / 2, (P[k][4] + P[k][5]) / 2)
    for k, tx, ty, an in (('disc', 1430, 330, 'start'), ('hall', 1430, 440, 'start'), ('lane', 1430, 550, 'start'), ('stable', 1430, 660, 'start'), ('pad_1', 330, 96, 'start'), ('pad_2', 1000, 96, 'start'), ('fins', 40, 470, 'start'), ('watch', 40, 330, 'start'), ('empties', 40, 960, 'start'),
                          ('gate', 1430, 1100, 'start'), ('post_nw', 40, 170, 'start'), ('post_sw', 40, 1400, 'start')):
        note(*mid(k), tx, ty, P[k][7], P[k][8], P[k][1], an)
    a, b = U.yards()
    text(40, 50, 'Верх «Рудного-7»', 34, bold=True)
    text(385, 50, 'серое стоит в игре и не двигается, цветное новое; место выросло с %.1f до %.1f гектара' % (a / 1e4, b / 1e4), 19, '#c4c7c6')
    for i, k in enumerate((1, 2, 3, 4, 5)):
        add('<rect x="%d" y="%d" width="18" height="18" fill="%s"/>' % (300 + i * 150, 1500, C[k]))
        text(326 + i * 150, 1515, '%d. %s' % (k, S[k]), 18, bold=True)
    for i, (c, t) in enumerate((('#f0c33c', '«Обоз»: к докам и назад'), ('#f5f5f0', 'товар: звено «Обоза» или «Вол» на Диск'), ('#7fe0a0', 'пеший: в Зал ожидания, оттуда на Диск'), ('#ff7a5a', 'врач и почта: от площадок по кольцу'))):
        add('<line x1="1430" y1="%d" x2="1480" y2="%d" stroke="%s" stroke-width="4"/>' % (1244 + i * 30, 1244 + i * 30, c))
        text(1492, 1250 + i * 30, t, 17)
    add('<line x1="1430" y1="1420" x2="%.1f" y2="1420" stroke="#e8e8e4" stroke-width="3"/>' % (1430 + 50 * K))
    text(1430 + 25 * K, 1410, '50 метров', 16, anchor='middle')
    # the lift cut open
    k, ox, oy = 21.0, 2205, 560
    U_ = lambda v: ox + v * k
    V_ = lambda h: oy - h * k
    add('<rect x="1880" y="80" width="650" height="1440" fill="#22262a"/>')
    text(1900, 116, 'Вход: Диск «Подвес»', 27, bold=True)
    text(1900, 144, 'люди и одна машина: «Вол» или звено «Обоза»; 27 метров вниз', 17, '#c4c7c6')
    add('<rect x="1880" y="%.1f" width="650" height="%.1f" fill="#55514b"/><rect x="1880" y="%.1f" width="650" height="%.1f" fill="#3c3a38"/>' % (V_(0), 5 * k, V_(-5), 9.4 * k))
    add('<rect x="1880" y="%.1f" width="650" height="%.1f" fill="#1c2023"/>' % (V_(-14.4), 1520 - V_(-14.4)))
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#1c2023"/>' % (U_(-13.6), V_(0), 18 * k, 14.4 * k))           # the old hole
    add('<path d="M%.1f,%.1f Q%.1f,%.1f %.1f,%.1f" fill="none" stroke="#a47ce0" stroke-width="16"/>' % (U_(-13.6), V_(-9), U_(-9), V_(-6.6), U_(-5.2), V_(-7.2)))
    for s in (-1, 1):
        add('<polyline points="%s" fill="none" stroke="#5c96e0" stroke-width="15" stroke-linejoin="round"/>' % ' '.join('%.1f,%.1f' % (U_(s * q), V_(h)) for q, h in ((5.75, -.4), (5.75, 2.6), (6.6, 5.6), (8.9, 9.6), (9.6, 12.4), (8.3, 15.0))))
        add('<rect x="%.1f" y="%.1f" width="9" height="%.1f" fill="#5c96e0"/>' % (U_(s * 4.95) - 4.5, V_(-1.2), 9.2 * k))
        add('<rect x="%.1f" y="%.1f" width="5" height="%.1f" fill="#9aa3a8"/>' % (U_(s * 4.72) - 2.5, V_(-10.4), 16.6 * k))
        add('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#5c96e0" stroke-width="8"/><line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#5c96e0" stroke-width="8"/>' % (U_(s * 4.95), V_(.4), U_(s * (5.5 if s < 0 else 8.3)), V_(4.3 if s < 0 else 2.5), U_(s * 5.0), V_(-10.4), U_(s * 4.6), V_(-13.6)))
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="34" fill="#5c96e0"/><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#5c96e0"/>' % (U_(-9.6), V_(16.3), 19.2 * k, U_(-2.7), V_(18.6), 5.4 * k, 2.4 * k))
    for s in (-1, 1):
        add('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#e8e8e4" stroke-width="2"/>' % (U_(s * 4.15), V_(15.2), U_(s * 4.15), V_(0)))
    text(U_(0), V_(15.25), 'ПОДВЕС', 24, '#fff1dc', 'middle', True)
    for h, c, dash in ((0, '#ec9a2c', ''), (U.LAND, '#ec9a2c', '6 5')):
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="13" fill="url(#hat)" stroke="%s"%s/>' % (U_(-4.4), V_(h), 8.8 * k, c, ' stroke-dasharray="%s"' % dash if dash else ''))
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="12" fill="#ce584e"/>' % (U_(4.4), V_(U.LAND), 8.0 * k))
    text(U_(8.4), V_(U.LAND) + 32, 'Весы, улица', 16, anchor='middle')
    for h, t, q in ((0, '0  въезд с аллеи', 1), (-1.2, '', 0), (-10.4, '−10,4  нижние ворота', 1), (-14.4, '−14,4  свод', 1), (-26.8, '−26,8  город', 1)):
        if q:
            add('<line x1="1890" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#8f9698" stroke-width="1" stroke-dasharray="3 4"/>' % (V_(h), U_(-4.8), V_(h)))
            text(1892, V_(h) - 6, t, 15, '#dcdcd6')
    for i, (h, t) in enumerate(((-5.8, 'замок, 638 м³:'), (-6.7, 'вниз 30 с, вверх 3 мин'))):
        text(U_(0), V_(h), t, 16, '#cfe4ff', 'middle')
    text(U_(-9.4), V_(-10.9), 'крышка этапа «Воздух»', 14, '#cdb7f2', 'middle')
    for i, t in enumerate(('1  штриховка по кромке: здесь движется', '2  экран на столбе: где Диск, какой воздух', '3  красный рычаг: закрыть лепестки над собой')):
        text(1900, 1262 + i * 30, t, 17)
    for i, t in enumerate(('Вниз чуть больше минуты: воздух впускает сам город.', 'Вверх три с половиной: воздух надо откачать назад.', 'Захват: Диск внизу, тросы отцеплены, лепестки закрыты.', 'Венец с барабаном снаружи: это заложник.')):
        text(1900, 1385 + i * 30, t, 17, '#c4c7c6')
    for n, (x, h) in enumerate(((3.9, -.35), (-3.3, 2.0), (3.3, 2.0))):
        add('<circle cx="%.1f" cy="%.1f" r="12" fill="#121417" stroke="#fff"/>' % (U_(x), V_(h)))
        text(U_(x), V_(h) + 6, str(n + 1), 16, anchor='middle', bold=True)
    add('</svg>')
    with open(os.path.join(HERE, 'rudny-top.svg'), 'w', encoding='utf8', newline='\n') as f:
        f.write('\n'.join(out))


main()
