"""The three sheets of the ore road: macro, meso, micro. The numbers are those of make_post17.py.

    python schemes.py PATH/TO/mvp-region.json
"""
import math
import os
import sys

from demand import GOODS, NODES, ROADS, flows, tons

HERE = os.path.dirname(os.path.abspath(__file__))
INK, SOFT, PAPER = '#1d2329', '#666a70', '#f5f3ec'
CARGO, BAD, GOOD, MAN, AIR, DUST, GLASS = '#c77700', '#c23b2b', '#2e7d4f', '#2f6db3', '#1c8490', '#d9d3c4', '#33383f'


class Sheet:
    def __init__(self, w, h, title, sub):
        self.w, self.h, self.title, self.o = w, h, title, []
        self.text(30, 42, title, 25, weight=600)
        self.text(30, 70, sub, 15, SOFT)

    def add(self, s):
        self.o.append(s)

    def text(self, x, y, s, size=15, fill=INK, anchor='start', weight=400, turn=0):
        t = f' transform="rotate({turn} {x:.1f} {y:.1f})"' if turn else ''
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}"{t}>{s}</text>')

    def lines(self, x, y, rows, size=15, fill=INK, step=1.38, anchor='start'):
        for i, r in enumerate(rows):
            self.text(x, y + i * size * step, r, size, fill, anchor)

    def rect(self, x, y, w, h, fill='none', stroke=INK, sw=1.4, rx=0, dash=''):
        self.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" rx="{rx}"{f" stroke-dasharray={chr(34)}{dash}{chr(34)}" if dash else ""}/>')

    def line(self, p, stroke=INK, sw=1.4, dash='', fill='none', cap='butt'):
        d = ' '.join(f'{x:.1f},{y:.1f}' for x, y in p)
        self.add(f'<polyline points="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="{cap}"{f" stroke-dasharray={chr(34)}{dash}{chr(34)}" if dash else ""}/>')

    def poly(self, p, fill, stroke=INK, sw=1.4):
        self.add(f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in p)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>')

    def dot(self, x, y, r, fill, stroke='none', sw=0):
        self.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

    def size(self, x0, x1, y, label, fill=SOFT, up=True):
        """A width between two marks."""
        self.line([(x0, y), (x1, y)], fill, 1.2)
        for x in (x0, x1):
            self.line([(x, y - 5), (x, y + 5)], fill, 1.2)
        self.text((x0 + x1) / 2, y + (-7 if up else 18), label, 13.5, fill, 'middle')

    def save(self, name):
        s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" '
             f'font-family="\'Segoe UI\', \'Noto Sans\', Arial, sans-serif" role="img" aria-label="{self.title}"><title>{self.title}</title>'
             f'<rect width="{self.w}" height="{self.h}" fill="{PAPER}"/>' + ''.join(self.o) + '</svg>\n')
        open(os.path.join(HERE, name), 'w', encoding='utf8', newline='\n').write(s)


def ru(v, n=1):
    return f'{v:.{n}f}'.replace('.', ',')


# ---- macro

def macro():
    S = Sheet(1240, 1000, 'Макро. Что везут дороги округа', 'Полная мощность, «Рудный-7» работает. Толщина линии: тонны в час. Посчитано по данным ядра, demand.py.')
    flow = flows()
    load = {i: sum(tons(g, v) for g, v in flow[i].items()) for i in ROADS}
    k, X, Y = .0705, 425, 112
    at = lambda p: (X + p[0] * k, Y + p[1] * k)
    for i, r in ROADS.items():
        p = [at(q) for q in r['pts']]
        p[0], p[-1] = (at(NODES[r['a']]['pos']) if r['a'] in NODES else p[0]), at(NODES[r['b']]['pos'])
        S.line(p, BAD if i == 'r5' else CARGO, max(1.6, load[i] * .2), cap='round')
    names = {'settlement': (0, -14, 'middle'), 'raiders': (12, 5, 'start'), 'prison': (0, -14, 'middle'), 'outpost': (-4, 28, 'middle'), 'garrison': (0, 28, 'middle'), 'hub': (0, -22, 'middle'),
             'icework': (0, -20, 'middle'), 'smelter': (-16, 5, 'end'), 'works': (0, 28, 'middle'), 'farm': (0, -18, 'middle'), 'camp': (6, 28, 'middle')}
    for n in NODES.values():
        x, y = at(n['pos'])
        S.dot(x, y, 8, PAPER, INK, 2)
        dx, dy, a = names[n['id']]
        S.text(x + dx, y + dy, n['short'], 15, INK, a, 600)
    for q, name in (((400, 3755), 'Седловина'), ((3150, 4170), 'Каменный лог'), ((-1700, 4900), 'Рудный спуск')):
        x, y = at(q)
        S.line([(x - 7, y - 7), (x + 7, y + 7)], INK, 2.6)
        S.line([(x - 7, y + 7), (x + 7, y - 7)], INK, 2.6)
        S.text(x + (12 if q[0] > 0 else 14), y + (20 if q[0] > 0 else 16), name, 13, SOFT)
    S.line([(40, 636), (54, 650)], INK, 2.6)
    S.line([(40, 650), (54, 636)], INK, 2.6)
    S.text(64, 648, 'здесь нападают: раз в 8–10 минут, всегда на одном из этих трёх мест', 14, SOFT)
    # The bars.
    S.text(830, 112, 'Тонн в час и есть ли объезд', 17, INK, weight=600)
    order = sorted(ROADS, key=lambda i: -load[i])[:9]
    for j, i in enumerate(order):
        r, y = ROADS[i], 140 + j * 50
        S.text(830, y + 4, r['name'], 14.5, INK, weight=600 if i == 'r5' else 400)
        S.rect(830, y + 11, load[i] * 1.9, 14, BAD if i == 'r5' else CARGO, 'none', 0)
        S.text(838 + load[i] * 1.9, y + 23, f'{load[i]:.0f}', 14, INK)
        S.text(1210, y + 4, {'r5': 'объезда нет', 'r7': 'объезда нет', 'r8': 'объезда нет'}.get(i, ''), 13.5, BAD, 'end')
        S.text(1210, y + 23, f'{r["width"]} м, ' + {'main': 'главная', 'side': 'второстепенная', 'track': 'колея'}[r['class']], 13, SOFT, 'end')
    # What follows.
    S.line([(30, 690), (1210, 690)], SOFT, 1)
    cols = (
        ('Рудная важнее всех, а сделана хуже', BAD,
         ('Каждая третья тонна-километр округа едет по ней.', 'Объезда нет: встала она, встали печи «Горна»,', 'за ними прессы «Севера» и детали для всех машин.', 'Поэтому с неё и начинаем.')),
        ('«Горн» теряет 45 тонн в час', CARGO,
         ('Руды приходит 94 тонны, металла выходит 49.', 'Остальное шлак. Он копится кучей за печами,', 'его никто не вывозит.', 'Из него и льём плиты: на Рудную хватит 5 суток.')),
        ('Что ещё просит спрос', INK,
         ('Возить руду: 15 гружёных «Волов» в час.', 'Вытаскивать разбитых: сейчас грузовик', 'возвращается сам через 8 минут.', 'Чинить 35 км дорог: этого не делает никто.')),
    )
    for c, (head, fill, rows) in enumerate(cols):
        x = 30 + c * 400
        S.text(x, 724, head, 16.5, fill, weight=600)
        S.lines(x, 752, rows, 15)
    S.text(30, 872, 'Как считали', 15, INK, weight=600)
    S.lines(30, 896, ('Каждый берёт товар у ближайшего, у кого он ещё есть, и везёт кратчайшей дорогой. В игре рудник сперва захвачен: пока его не освободят,',
                      'по Рудной почти ничего не едет. Освободили, и дорога оживает: это видно по огням и грузовикам.',
                      'Сменные поездки людей в данных не записаны, поэтому вахтовую машину спрос пока не доказывает.'), 14, SOFT)
    S.save('road-macro.svg')


# ---- how the base grew

STAGES = (
    ('1. Первые', '#8c2f28', ('settlement', 'prison', 'icework'), ((( 0, 0), (-2250, 1250), (-5200, 2700)), ((0, 0), (4900, 500)), ((0, 0), (-1700, 3000), (-3008, 5816))),
     ('Пришли за рудой: два ствола и лёд.', 'Тропы напрямик. Вещи штучные,', 'стандарта ещё нет.')),
    ('2. Война', '#5f7d43', ('outpost', 'smelter', 'garrison', 'works'), ('r4', 'r5', 'r6', 'r9', 'r10'),
     ('Нужен металл, и сразу. «Горн» ставят', 'между старым стволом и новым рудником.', 'Рудную кладут наспех, 8 м.')),
    ('3. Мир', '#2f6db3', ('hub', 'farm'), ('r0', 'r1', 'r2', 'r3', 'r7', 'r8'),
     ('Торговля. Широкие дороги, 9 м, ведут', 'к «Перевалу». Рудную не трогают:', 'работает, и ладно.')),
    ('4. Сейчас', '#c77700', ('camp', 'raiders'), ('r11', 'r12', 'r13'),
     ('Налёты и заплаты. Плиты из шлака там,', 'где разбило, вторая нить тока,', 'навесы водителей.')),
)


def growth():
    S = Sheet(1240, 760, 'Как росла база', 'Предложение агента: лет не называем, в лоре это открытый вопрос. Цвет очереди один и тот же на всех листах.')
    k = .0262
    drawn = []
    for i, (name, colour, nodes, ways, words) in enumerate(STAGES):
        ox, oy = 178 + i * 300, 150
        at = lambda p: (ox + p[0] * k, oy + p[1] * k)
        S.text(ox - 148, 112, name, 18, colour, weight=600)
        here = [(('t', w) if isinstance(w, tuple) else ('r', w), colour) for w in ways]
        for (kind, w), c in drawn + here:
            now = c == colour
            if kind == 't':
                S.line([at(q) for q in w], c if now else '#b9b2a4', 2.2 if now else 1.2, '5 5')
            else:
                r = ROADS[w]
                p = [at(q) for q in r['pts']]
                p[0], p[-1] = (at(NODES[r['a']]['pos']) if r['a'] in NODES else p[0]), at(NODES[r['b']]['pos'])
                S.line(p, c if now else '#b9b2a4', {'main': 5, 'side': 3.4, 'track': 2}[r['class']] * (1 if now else .7), cap='round')
        drawn += here
        for j, (n_, c_, ns, _, _) in enumerate(STAGES[:i + 1]):
            for n in ns:
                x, y = at(NODES[n]['pos'])
                S.dot(x, y, 6 if j == i else 4, c_ if j == i else '#b9b2a4', PAPER, 1.5)
                if j == i:
                    up = n in ('settlement', 'icework', 'hub', 'farm')
                    S.text(x + (-11 if n == 'smelter' else 14 if n == 'camp' else 0), y + (4 if n == 'smelter' else -11 if up else 20), NODES[n]['short'], 13, INK, 'end' if n in ('smelter', 'camp') else 'middle', 600)
        S.lines(ox - 148, 392, words, 14)
    S.line([(30, 470), (1210, 470)], SOFT, 1)
    S.text(30, 504, 'Что от этого осталось неудобным и почему', 17, INK, weight=600)
    rows = (('Самая тяжёлая дорога уже главных', 'её клали под войну на один раз, а широкие строили потом и под торговлю', 2),
            ('Руду везут 3,4 км до печей', '«Горн» поставили там, где уже были люди и ток старого ствола, а не у рудника', 2),
            ('Вода едет в «Купол» через «Перевал», лишний километр', 'прямую тропу бросили, когда появился склад', 3),
            ('Две нити тока вдоль Рудной не похожи друг на друга', 'полевую военную не сняли, новую протянули с другой стороны', 4),
            ('На посту «17» три разных модуля и переходник', 'корма корабля первых старше стандарта и ни к чему не подходит', 1))
    for i, (a, b, st) in enumerate(rows):
        y = 540 + i * 42
        S.dot(38, y - 5, 7, STAGES[st - 1][1])
        S.text(56, y, a, 15.5, INK, weight=600)
        S.text(540, y, b, 14.5, SOFT)
    S.save('growth.svg')


# ---- meso

HALF, POCKET_W = 4.935, 3.64


def berm(S, X, Y, k, c, lit):
    p = []
    for i in range(25):
        t = -1 + i / 12
        p.append((X(c + t * 1.4), Y(1.0 * (1 - abs(t) ** 1.7))))
    S.poly(p, DUST)
    half = [q for i, q in enumerate(p) if (i >= 11 if lit > 0 else i <= 13)]
    S.line(half, GLASS, 4)


def lorry(S, X, Y, k, c, label=''):
    S.rect(X(c - 1.4), Y(3.3), 2.8 * k, 2.6 * k, '#c9ccce')
    S.rect(X(c - 1.15), Y(3.05), 2.3 * k, 1.05 * k, '#7f97a3')
    for s in (-1, 1):
        S.rect(X(c + s * 1.18 - .2), Y(1.24), .4 * k, 1.24 * k, INK, rx=3)
    if label:
        S.text(X(c), Y(3.3) - 8, label, 14, INK, 'middle')


def mast(S, X, Y, k, c, to, lit=True):
    a, b = (X(c), Y(.15)), (X(c + to * 1.15), Y(5.6))
    S.line([a, b], INK, 4)
    S.line([b, (X(c + to * 1.95), Y(5.75))], INK, 5)
    S.dot(b[0], b[1] - 9, 5, SOFT if lit else CARGO)
    S.rect(X(c - to * .3) - .12 * k, Y(1.59), .24 * k, .74 * k, '#ece9df')


def man(S, x, y, k, face=1):
    S.dot(x, y - 1.70 * k, .15 * k, PAPER, MAN, 2.4)
    S.line([(x, y - 1.52 * k), (x, y - .92 * k)], MAN, .28 * k, cap='round')
    S.line([(x, y - .85 * k), (x - .10 * k, y - .04 * k)], MAN, .14 * k, cap='round')
    S.line([(x, y - .85 * k), (x + .12 * k, y - .04 * k)], MAN, .14 * k, cap='round')
    S.line([(x, y - 1.42 * k), (x + face * .22 * k, y - 1.14 * k), (x + face * .52 * k, y - 1.24 * k)], MAN, .10 * k, cap='round')


def meso():
    S = Sheet(1240, 1310, 'Мезо. Рудная дорога: разрез, пост посередине и что будет при поломке', 'Размеры в метрах. Разрез идёт через карман и укрытие «17», 1 700 м от «Горна» и столько же до «Рудного».')
    k = 34.0
    X, Y = (lambda v: 440 + v * k), (lambda v: 372 - v * k)
    S.rect(30, Y(0), 1180, 46, DUST, 'none', 0)
    S.rect(X(-HALF), Y(0), HALF * k, 9, GLASS, 'none', 0)
    S.rect(X(0), Y(0), (HALF + POCKET_W) * k, 9, '#8b8d8f', 'none', 0)
    S.text(X(-HALF / 2), Y(0) + 28, 'плиты из шлака', 13, INK, 'middle')
    S.text(X(HALF / 2 + 1.6), Y(0) + 28, 'старые плиты', 13, INK, 'middle')
    berm(S, X, Y, k, -6.84, 1)
    berm(S, X, Y, k, 17.1, -1)
    mast(S, X, Y, k, -9.58, 1)
    S.rect(X(-8.73) - 7, Y(.24), 14, .24 * k, CARGO)
    man(S, X(-10.75), Y(0), k)
    lorry(S, X, Y, k, -2.47, 'к «Горну»')
    lorry(S, X, Y, k, 2.47, 'к «Рудному»')
    lorry(S, X, Y, k, HALF + 1.82, 'карман')
    c = HALF + POCKET_W + 4.6
    S.rect(X(c - 1.5), Y(3.45), 3 * k, 2.7 * k, '#ece9df', rx=26, sw=2)
    S.rect(X(c - 2.5), Y(3.2), 1.0 * k, 2.45 * k, '#8b9199', rx=4)
    S.line([(X(c - 2.55), Y(.72)), (X(c - 3.55), Y(.05))], INK, 3)
    for s in (-1, 1):
        S.line([(X(c + s * .9), Y(.8)), (X(c + s * 1.4), Y(0))], INK, 4)
    S.text(X(c), Y(1.95), 'укрытие', 15, INK, 'middle', 600)
    S.text(X(c), Y(1.42), '4 человека', 13.5, SOFT, 'middle')
    y = Y(0) + 66
    S.size(X(-HALF), X(HALF), y, '9,9, было 8: 3,5 ширины «Вола»', INK)
    S.size(X(HALF), X(HALF + POCKET_W), y, '3,6 карман')
    S.size(X(-8.24), X(-5.44), y, '2,8 вал')
    S.size(X(-10.8 - .5), X(-9.13), y, 'место')
    S.text(X(-6.84), Y(1.18), 'высота 1,0', 13.5, SOFT, 'middle')
    S.text(X(-9.0), Y(6.15), 'мачта 6 м', 13.5, SOFT, 'middle')
    S.text(X(-8.73) + 12, Y(.05) - 4, '', 12)
    S.lines(800, 112, ('Вал не ниже 3/4 колеса: держит машину и пыль. В пустоте', 'пыль из-под колёс летит как камень, до 250 м.', 'За валом стоит человек, там же нить тока.'), 14, SOFT)
    # The plan.
    m = 9.1
    PX, PY = (lambda s: 60 + s * m), (lambda lat: 645 + lat * m)
    S.text(30, 506, 'Сверху: 120 метров дороги, 17-я сотня', 17, INK, weight=600)
    S.rect(PX(0), PY(-12), 122 * m, 33 * m, DUST, 'none', 0)
    S.rect(PX(0), PY(-HALF), 122 * m, HALF * m, GLASS, 'none', 0)
    S.rect(PX(0), PY(0), 122 * m, HALF * m, '#7b7e81', 'none', 0)
    S.rect(PX(36), PY(HALF) - 1, 40 * m, POCKET_W * m, '#8b8d8f', 'none', 0)
    S.line([(PX(0), PY(0)), (PX(122), PY(0))], '#8d9196', 1.2, '16 12')
    S.line([(PX(0), PY(-6.84)), (PX(122), PY(-6.84))], '#b0a893', 2.6 * m)
    S.line([(PX(0), PY(6.84)), (PX(29), PY(6.84)), (PX(36), PY(17.1)), (PX(76), PY(17.1)), (PX(83), PY(6.84)), (PX(122), PY(6.84))], '#b0a893', 2.6 * m)
    for s, d in ((8, 1), (104, 1)):
        S.text(PX(s), PY(HALF / 2) + 5, 'к «Рудному» →', 13.5, '#e8e6df')
    S.text(PX(8), PY(-HALF / 2) + 5, '← к «Горну»', 13.5, '#e8e6df')
    # Thread А with a break, thread Б whole.
    S.line([(PX(0), PY(-8.73)), (PX(98), PY(-8.73))], CARGO, 4)
    S.line([(PX(102), PY(-8.73)), (PX(122), PY(-8.73))], SOFT, 4, '6 5')
    S.line([(PX(97), PY(-9.9)), (PX(103), PY(-7.6))], BAD, 4)
    S.line([(PX(97), PY(-7.6)), (PX(103), PY(-9.9))], BAD, 4)
    S.text(PX(100), PY(-12) - 8, 'обрыв', 14.5, BAD, 'middle', 600)
    S.line([(PX(0), PY(8.73)), (PX(27), PY(8.73)), (PX(34), PY(19)), (PX(78), PY(19)), (PX(85), PY(8.73)), (PX(122), PY(8.73))], CARGO, 4)
    for s, lat, n, lit in ((24, -9.58, 'А17', 1), (86, 9.58, 'Б17', 1), (117, -9.58, 'А18', 0)):
        if lit:
            S.add(f'<ellipse cx="{PX(s):.0f}" cy="{PY(lat * .62):.0f}" rx="112" ry="48" fill="#ffd58a" opacity=".42"/>')
        S.dot(PX(s), PY(lat), 7, '#fff3d6' if lit else CARGO, INK, 1.5)
        S.text(PX(s) + (12 if lit else -12), PY(lat) + (-2 if lat < 0 else 16), n, 15, INK if lit else BAD, 'start' if lit else 'end', 600)
    S.rect(PX(56.4), PY(c - 1.5), 7.2 * m, 3 * m, '#ece9df', rx=12, sw=2)
    S.text(PX(60), PY(c) + 5, '17', 16, INK, 'middle', 600)
    S.rect(PX(59.6), PY(c - 3), 2.1 * m, 1.5 * m, '#8b9199')
    S.rect(PX(42.4), PY(HALF + .4), 9 * m, 2.8 * m, '#c9ccce')
    S.text(PX(46.9), PY(HALF + 1.8) + 5, '«Вол»', 13.5, INK, 'middle')
    S.lines(PX(39.5), PY(c - 2.4), ('рядом: стопка плит,', 'катушка нити, вставки'), 13, INK, 1.25)
    S.size(PX(36), PX(76), PY(21) + 22, 'карман 40 м: хватит и составу в четыре звена', SOFT, False)
    S.lines(PX(84.5), PY(14.2), ('Нить А новая, идёт от «Горна». Нить Б военная,', 'от «Рудного». Порвалась одна, вторая светит.'), 13.5, INK, 1.3)
    # If it breaks.
    y = 930
    S.text(30, y, 'Если сломалось', 17, INK, weight=600)
    cols = (30, 250, 610, 900)
    for x, h in zip(cols, ('что', 'что видит водитель', 'кто и чем чинит', 'дорога тем временем')):
        S.text(x, y + 28, h, 13.5, SOFT)
    rows = (
        (('Порвана одна нить',), ('Одна сторона темна от самого обрыва,', 'на её мачтах горит янтарный огонь.'), ('Первый, кто остановился:', 'катушка лежит у навеса.'), ('Едет: вторая сторона горит.',)),
        (('Темно с двух сторон',), ('Янтарь слева и справа. Две нити сами', 'вместе не рвутся: их перерезали.'), ('Патруль «Кордона».',), ('Ждут в кармане у «17» или', 'едут с охраной.')),
        (('Треснула плита',), ('Серая пыль вместо чёрного стекла,', 'машину бьёт.'), ('Один человек: плита 26 кг,', 'руке на Луне как 4.'), ('Едет: объезжает по', 'своей же полосе.')),
        (('Встал «Вол»',), ('Стоит на полосе с мигающим огнём.',), ('Техпомощь или другой', '«Вол» тянет его в карман.'), ('По одной полосе, до кармана', 'не дальше 1 700 м.')),
    )
    yy = y + 44
    for row in rows:
        S.line([(30, yy), (1210, yy)], '#c9c4b6', 1)
        for x, cell in zip(cols, row):
            S.lines(x, yy + 24, cell, 15, INK, 1.3)
        yy += 60
    S.line([(30, yy), (1210, yy)], '#c9c4b6', 1)
    S.lines(30, yy + 28, ('Стык с соседями. «Горн» отдаёт: ток нити А, плиты из шлака; ждёт руду, 94 т в час. «Рудный-7» отдаёт: руду и ток нити Б; ждёт воду и еду.',
                          'Встал один конец, гаснет своя нить: по дороге видно, что случилось у соседа.'), 14.5, SOFT)
    S.save('road-meso.svg')


# ---- micro

def micro():
    S = Sheet(1240, 800, 'Микро. Человек у мачты А17: найти обрыв и дать свет', 'Стоит за валом, спиной к пустоши, лицом к дороге. Перчатка скафандра, свет от самой мачты.')
    k = 118.0
    X, Y = (lambda v: 330 + v * k), (lambda v: 640 - v * k)
    S.rect(30, 640, 590, 60, DUST, 'none', 0)
    p = [(X(1.34 + (t + 1) * 1.4), Y(1 - abs(t) ** 1.7)) for t in (i / 12 - 1 for i in range(25))]
    p = [q for q in p if q[0] < 620]
    S.poly(p + [(p[-1][0], Y(0))], DUST)
    S.text(X(2.0), Y(.35), 'вал', 14, SOFT, 'middle')
    S.rect(X(.64), Y(.24), .42 * k, .24 * k, CARGO)
    S.text(X(.85), Y(-.17), 'лоток нити', 13, SOFT, 'middle')
    S.rect(X(-.45), Y(.17), .9 * k, .17 * k, GLASS)
    S.line([(X(-.05), Y(.17)), (X(.62), Y(3.6))], INK, 9)
    S.text(X(.7), Y(3.42), 'мачта, 6 м', 13.5, SOFT)
    S.rect(X(-.42), Y(1.59), .24 * k, .74 * k, '#ece9df', sw=2)
    S.rect(X(-.475), Y(1.55), .05 * k, .66 * k, '#ffffff', sw=1.4)
    man(S, X(-1.15), Y(0), k)
    S.size(X(-1.75), X(-.45), Y(-.14), '', INK)
    S.text(X(-1.1), Y(-.40), '1,3 свободно: тело и крышка', 13.5, INK, 'middle')
    for v, t in ((.85, '0,85'), (1.59, '1,6'), (1.70, 'глаза 1,7')):
        S.line([(X(-2.2), Y(v)), (X(-.5 if v < 1.65 else -1.3), Y(v))], SOFT, .9, '4 4')
        S.text(X(-2.25), Y(v) + (4 if v != 1.59 else 15), t, 13, SOFT, 'end')
    S.text(30, 104, 'Место', 17, INK, weight=600)
    # The steps.
    x = 670
    S.text(x, 104, 'Что делает рукой', 17, INK, weight=600)
    steps = (('Подошёл: слева темно от А18, А17 горит', '—'), ('Открыл крышку', '2 с'), ('Увидел: правая красная, рубильник обведён светом', '1 с'), ('Повернул рубильник: свет перешёл на вставку', '1 с'),
             ('Вынул горелую вставку на себя', '2 с'), ('Вставил новую до щелчка', '2 с'), ('Дал ток: по дороге побежал свет', '1 с'), ('Закрыл крышку', '1 с'))
    for i, (t, s) in enumerate(steps):
        y = 136 + i * 29
        S.dot(x + 9, y - 5, 10, INK)
        S.text(x + 9, y, str(i + 1), 13, PAPER, 'middle', 600)
        S.text(x + 30, y, t, 15)
        S.text(1210, y, s, 15, SOFT, 'end')
    S.lines(x, 382, ('Вместе 10 секунд. Вставка сгорела снова? Значит, порвана сама нить:', 'катушка у «17», идти вдоль лотка до обрыва, не дальше 100 м.'), 14.5, SOFT)
    S.text(x, 446, 'Что написано и кому это нужно', 17, INK, weight=600)
    marks = (('А17', 'всегда', 'и адрес, и расстояние: 1 700 м от «Горна»'), ('янтарный огонь наверху', 'сейчас', 'горит от своей батареи, только когда ток до мачты не дошёл'),
             ('две лампы внутри', 'сейчас', 'где искать: в этой мачте или дальше'), ('волосок света вокруг детали', 'сейчас', 'что взять следующим; листа с инструкцией нет'), ('«УКРЫТИЕ 17» над дверью', 'всегда', 'куда бежать с дороги; буквы 8 см, читают с десяти шагов'))
    for i, (a, b, c) in enumerate(marks):
        y = 478 + i * 44
        S.text(x, y, a, 15, INK, weight=600)
        S.text(1210, y, b, 13.5, AIR, 'end')
        S.text(x, y + 19, c, 14, SOFT)
    S.lines(30, 744, ('Исправная мачта молчит: светит на дорогу и ничего не сообщает. Опасность одна, ток, поэтому рубильник стоит между двумя вставками, прямо под рукой.',
                      'Секунды здесь догадка: в игре их не пробовали. Геймплей решает, какие движения оставить.'), 14, SOFT)
    S.save('road-micro.svg')


macro()
growth()
meso()
micro()
