"""The machine hall of the works «Север», grouped by work: every box, every place where a person stands, the way of one thing from bar to shelf.

    python sever_data.py plan.json      writes the same numbers for the game and checks that nothing overlaps

Metres of the game: x east, z south, y up, the zero of the place «works». The walls are those of apps/mvp/tools/region/works.mjs: the hall is
x -21 … 34, z -61 … -13, 12 metres high, doors to the fitters' room (x 34, z -44) and to the crew's room (x 34, z -22), a port over dock 1 at x 24.
The thing is the hub of a wheel, the one that is mended in the garage (kind «wheel» of mvp-nodes.json).
"""
import json
import math
import sys

HALL = (-21.0, 34.0, -61.0, -13.0, 12.0)
GROUPS = {               # key: name, colour, what one work it is
    'bar': ('Заготовка', '#8f979c', 'отрезать и взвесить'),
    'heat': ('Жар', '#d8562f', 'нагреть и осадить'),
    'cool': ('Остывание', '#a8483c', 'подождать'),
    'chip': ('Стружка', '#5f93cf', 'снять лишнее'),
    'tint': ('Цвет', '#8d6bc9', 'закалить и отшлифовать'),
    'wire': ('Медь', '#cf8a3a', 'намотать'),
    'hand': ('Руки', '#6fae5c', 'собрать'),
    'mods': ('Модули', '#5fa39a', 'собрать блоки для машин'),
    'spin': ('Стенд', '#d9c24a', 'раскрутить и решить'),
    'cell': ('Батареи', '#4f8f88', 'своя линия, на путь ступицы не заходит'),
    'ammo': ('Заряды', '#7a7f55', 'за стеной, одна дверь'),
}
# id, group, name, x0, x1, z0, z1, height, side the person works from (n, s, e, w)
MACHINES = [
    ('bars', 'bar', 'Стеллаж прутка', 25.0, 31.5, -17.4, -14.4, 2.6, 'n'),
    ('saw', 'bar', 'Пила и весы', 20.0, 23.0, -17.6, -15.0, 1.9, 'n'),
    ('heater', 'heat', 'Нагрев током', 11.5, 17.0, -17.6, -15.2, 2.1, 'n'),
    ('press_1', 'heat', 'Пресс 1', 2.0, 7.2, -20.2, -14.8, 7.4, 'n'),
    ('press_2', 'heat', 'Пресс 2', -8.0, -2.8, -20.2, -14.8, 7.4, 'n'),
    ('cool', 'cool', 'Короб остывания', -20.2, -11.0, -19.6, -15.0, 1.5, 'n'),
    ('lathe_1', 'chip', 'Токарный 1', -20.4, -17.4, -25.6, -20.6, 2.1, 'e'),
    ('lathe_2', 'chip', 'Токарный 2', -20.4, -17.4, -32.2, -27.2, 2.1, 'e'),
    ('borer', 'chip', 'Сверлильный', -20.4, -17.2, -38.2, -34.6, 3.1, 'e'),
    ('harden', 'tint', 'Кольцо закалки', -20.2, -16.8, -46.0, -42.4, 2.9, 'e'),
    ('grinder', 'tint', 'Шлифовальный', -13.6, -10.0, -46.2, -43.4, 2.2, 's'),
    ('winder_1', 'wire', 'Намотка 1', -7.0, -3.6, -46.2, -43.4, 1.9, 's'),
    ('winder_2', 'wire', 'Намотка 2', -1.8, 1.6, -46.2, -43.4, 1.9, 's'),
    ('coils', 'wire', 'Катушки меди', -7.0, 1.6, -49.2, -48.1, 2.2, 's'),
    ('table', 'hand', 'Стол сборки', 6.0, 15.0, -47.4, -43.2, 0.95, 's'),
    ('stand', 'spin', 'Стенд', 19.6, 25.0, -47.0, -43.2, 3.3, 's'),
    ('shelf', 'spin', 'Готовое', 31.0, 33.4, -38.6, -32.6, 3.0, 'w'),
    ('cell_oven', 'cell', 'Печь ячеек', -20.6, -17.0, -57.6, -53.4, 3.0, 's'),
    ('cell_line', 'cell', 'Линия батарей', -17.0, 5.0, -56.2, -54.8, 0.85, 's'),
    ('cell_packer', 'cell', 'Укладчик', 5.0, 9.0, -57.6, -53.4, 2.6, 's'),
    ('ammo_table', 'ammo', 'Снаряжение', 18.0, 26.0, -57.0, -55.4, 0.95, 's'),
    ('ammo_rack', 'ammo', 'Ящики', 28.0, 33.0, -60.6, -58.8, 2.4, 's'),
    ('master', '', 'Помост мастера', 7.0, 14.0, -35.0, -30.6, 0.6, 's'),
    ('misfits', '', 'Плита брака', -3.6, 2.4, -32.8, -31.6, 0.9, 's'),
    ('dies', '', 'Штампы', -10.6, -5.8, -30.4, -28.4, 2.2, 's'),
    ('tools', '', 'Инструмент', 18.6, 23.4, -30.6, -28.8, 2.4, 's'),
    ('mods', 'mods', 'Сборка модулей', 17.0, 24.0, -36.4, -34.6, 0.95, 's'),
]
WALLS = [(-21.0, 10.4, -50.2, -49.9, 2.6), (13.0, 13.5, -61.0, -49.9, 5.0), (13.5, 24.0, -50.2, -49.7, 5.0), (26.2, 34.0, -50.2, -49.7, 5.0)]       # a low screen to the batteries with a way round its east end, a blast wall to the charges with a roof at 5 m (the crane passes over it), its door at x 24 … 26.2

# The necklace: the chain with hooks that carries the thing round the hall. Corners, then the places where it climbs over the heads.
LOOP = (-14.2, 27.6, -40.4, -23.2)
CORNER, HOOK = 2.4, 1.6
LOW, HIGH = 2.45, 4.1                    # the rail at a machine and over a passage; the thing hangs 0.95 under it
PASS = [(18.4, 's'), (-33.0, 'w'), (3.8, 'n'), (17.3, 'n'), (-31.8, 'e')]     # where one walks through: x on the long sides, z on the short ones
HOT = (17.4, -11.4)                      # here the things on the hooks are red: no way through, a rail along the chain; HOT is on the south side, x from … to

# The hub: metres and kilograms
BLANK = dict(r=.120, h=.220)
HUB = dict(R=.200, r=.170, h=.180, allow=6, flange=(.188, .240, .024))      # allow: millimetres left for the lathe; flange: from, to, thick
PACE, WHEEL = 35, .62                    # seconds for one hook; the wheel of the «Вол», metres
STEEL = 7850

# n, group, machine, what the hand does, what is seen near, seconds, the trace of a blank that was laid 9 mm off
STEPS = [
    (1, 'bar', 'saw', 'Отрезать', 'задать длину, прижать, отпустить', 'торец блестит, весы пишут граммы', 12, 'ошибки ещё нет'),
    (2, 'heat', 'heater', 'Нагреть', 'вынуть, когда цвет ровный', 'от вишнёвого к оранжевому, трескается окалина', 18, 'ошибки ещё нет'),
    (3, 'heat', 'press_1', 'Осадить', 'положить по центру штампа и нажать обеими руками; на втором прессе дыру раздают', 'искры окалины, металл течёт к краю', 16, 'легла на 9 мм в сторону: стенка 51 и 33 мм. Пресс молчит'),
    (4, 'cool', 'cool', 'Остыть', 'снять горячую, повесить холодную', 'в коробе ряды от красного к чёрному', 10, 'в ряду не отличить'),
    (5, 'chip', 'lathe_1', 'Обточить', 'подвести резец, вести ровно', 'стружка: ровная лента', 26, 'стружка рвётся раз в оборот, внутри на тонкой стороне осталось чёрное пятно'),
    (6, 'chip', 'borer', 'Просверлить', 'повернуть на упор, восемь раз', 'восемь отверстий, эмульсия', 16, 'сверлу всё равно: оно идёт от того же упора'),
    (7, 'tint', 'harden', 'Закалить', 'нагреть, сбросить в масло, потом отпустить до цвета; дальше шлифовка', 'солома, потом синий', 24, 'тонкая сторона перегрелась и посерела'),
    (8, 'wire', 'winder_1', 'Намотать', 'завести конец, держать натяг', 'двенадцать катушек, медь ложится рядами', 22, 'медь закрыла пятно'),
    (9, 'hand', 'table', 'Собрать', 'подшипник, статор, лепестки, колпак', 'лепестки сходятся, как у объектива', 30, 'снаружи не отличить'),
    (10, 'spin', 'stand', 'Раскрутить', 'закрыть клетку, дать ток', 'стрелка стоит, лампа зелёная', 14, 'стрелка бьётся, клетка гудит через пол, лампа красная'),
]


def front(m):
    """Where the person stands: 1.2 metres before the middle of the working side; and which way he looks."""
    _, _, _, x0, x1, z0, z1, _, side = m
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    return {'n': (cx, z0 - 1.1, 180), 's': (cx, z1 + 1.1, 0), 'e': (x1 + 1.1, cz, 90), 'w': (x0 - 1.1, cz, -90)}[side]


def loop_points(step=.25):
    """The rail as points (x, z, height), round corners, hills over the passages."""
    x0, x1, z0, z1 = LOOP
    c = CORNER
    P = []
    seg = [('s', (x1 - c, z1), (x0 + c, z1)), ('cw', (x0 + c, z1 - c), 0), ('w', (x0, z1 - c), (x0, z0 + c)), ('cn', (x0 + c, z0 + c), 90), ('n', (x0 + c, z0), (x1 - c, z0)), ('ce', (x1 - c, z0 + c), 180), ('e', (x1, z0 + c), (x1, z1 - c)), ('cs', (x1 - c, z1 - c), 270)]
    for s in seg:
        if len(s[0]) == 1:
            (ax, az), (bx, bz) = s[1], s[2]
            L = math.hypot(bx - ax, bz - az)
            n = int(L / step)
            for i in range(n):
                x, z = ax + (bx - ax) * i / n, az + (bz - az) * i / n
                h = LOW
                for at, side in PASS:
                    if side == s[0]:
                        d = abs((x if side in 'sn' else z) - at)
                        h = max(h, LOW + (HIGH - LOW) * min(1, max(0, (3.0 - d) / 1.6)) ** 1.0 if d < 3.0 else LOW)
                P.append((x, z, h))
        else:
            cx, cz = s[1]
            n = int(c * math.pi / 2 / step)
            for i in range(n):
                a = math.radians(s[2] + 90 * i / n)
                P.append((cx - c * math.sin(a), cz + c * math.cos(a), LOW))
    return P


def smooth(P, reach=1.5):
    """Round the hills over the same length whatever the step of the points."""
    n = len(P)
    k = max(1, round(reach / (length(P) / n)))
    return [(x, z, sum(P[(i + j) % n][2] for j in range(-k, k + 1)) / (2 * k + 1)) for i, (x, z, _) in enumerate(P)]


def length(P):
    return sum(math.dist(P[i], P[(i + 1) % len(P)]) for i in range(len(P)))


def counts():
    out = {}
    H, e = HUB, .009
    fl = math.pi * (H['flange'][1] ** 2 - H['flange'][0] ** 2) * H['flange'][2] * STEEL
    out['заготовка, кг'] = math.pi * BLANK['r'] ** 2 * BLANK['h'] * STEEL
    ring = math.pi * (H['R'] ** 2 - H['r'] ** 2) * (H['h'] - H['flange'][2]) * STEEL
    out['ступица готовая, без меди, кг'] = ring + fl
    a = H['allow'] / 1000
    out['стенка поковки при сдвиге 9 мм, мм'] = tuple(1000 * (H['R'] + a - (H['r'] - a) + s * e) for s in (1, -1))
    # the lathe holds the flange and bores to r; where the rough hole already stood wider, a crescent is left untouched
    n, area, mx = 700, 0.0, 0.0
    d = 2 * (H['r'] + .012) / n
    for i in range(n):
        for j in range(n):
            x, y = -(H['r'] + .012) + (i + .5) * d, -(H['r'] + .012) + (j + .5) * d
            if x * x + y * y > H['r'] ** 2 and (x - e) ** 2 + y * y < (H['r'] - a) ** 2:
                area, mx = area + d * d, mx + x * d * d
    lost = area * (H['h'] - H['flange'][2]) * STEEL
    out['пятно глубиной, мм'] = 1000 * (H['r'] - a + e - H['r'])
    out['не хватает стали, г'] = lost * 1000
    off = mx * (H['h'] - H['flange'][2]) * STEEL / (ring + fl - lost)
    out['центр тяжести ушёл, мм'] = off * 1000
    w = 60 / 3.6 / WHEEL
    out['удар на 60 км/ч у «Вола», Н'] = (ring + fl - lost) * off * w * w
    P = smooth(loop_points())
    out['цепь, м'] = length(P)
    out['крюков'] = round(length(P) / HOOK)
    out['круг, мин'] = out['крюков'] * PACE / 60
    out['стали в сутки, т'] = out['заготовка, кг'] * 86400 / PACE / 1000
    out['в коробе остывают, штук'] = 60
    out['остывают, мин'] = 60 * PACE / 60
    out['самая высокая точка цепи, м'] = max(p[2] for p in P)
    return out


def check():
    bad = []
    M = [(m[0], *m[3:7]) for m in MACHINES] + [('wall%d' % i, *w[:4]) for i, w in enumerate(WALLS)]
    for i in range(len(M)):
        for j in range(i + 1, len(M)):
            a, b = M[i], M[j]
            if a[1] < b[2] and b[1] < a[2] and a[3] < b[4] and b[3] < a[4]:
                bad.append((a[0], b[0]))
        if M[i][0][:4] != 'wall' and not (HALL[0] <= M[i][1] and M[i][2] <= HALL[1] and HALL[2] <= M[i][3] and M[i][4] <= HALL[3]):
            bad.append((M[i][0], 'out of the hall'))
    for m in MACHINES:
        x, z, _ = front(m)
        for n, x0, x1, z0, z1 in M:
            if x0 - .3 < x < x1 + .3 and z0 - .3 < z < z1 + .3:
                bad.append((m[0], 'its person stands in', n))
    for x, z, h in loop_points():
        for n, x0, x1, z0, z1 in M:
            if x0 - .45 < x < x1 + .45 and z0 - .45 < z < z1 + .45:
                bad.append(('chain', n))
                break
    return sorted(set(map(tuple, bad)))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    print('мешают друг другу:', check() or 'ничто')
    for k, v in counts().items():
        print(k, tuple(round(q, 1) for q in v) if isinstance(v, tuple) else round(v, 1))
    if len(sys.argv) > 1:
        P = smooth(loop_points(.5))
        json.dump({'about': 'The hall of the works by groups of one work, metres of the place «works» (x east, y up, z south). Made by sever_data.py; a proposal of the art session.',
                   'groups': [{'id': k, 'name': v[0], 'color': v[1], 'work': v[2]} for k, v in GROUPS.items()],
                   'machines': [{'id': m[0], 'group': m[1], 'name': m[2], 'min': [m[3], 0, m[5]], 'max': [m[4], m[7], m[6]], 'person': [round(front(m)[0], 2), 0, round(front(m)[1], 2)], 'person_yaw': front(m)[2] % 360, 'spot_yaw': (front(m)[2] + 180) % 360} for m in MACHINES],
                   'walls': [{'min': [w[0], 0, w[2]], 'max': [w[1], w[4], w[3]]} for w in WALLS],
                   'chain': {'hook_every': HOOK, 'hangs_under': .95, 'seconds_a_hook': PACE, 'hot_x': HOT, 'posts': 'on the floor, not higher than 5 m: the bridge of the crane passes at 9.6', 'points': [[round(x, 2), round(h, 2), round(z, 2)] for x, z, h in P]},
                   'steps': [{'n': s[0], 'group': s[1], 'machine': s[2], 'name': s[3], 'hand': s[4], 'seen': s[5], 's': s[6], 'off_9mm': s[7]} for s in STEPS]},
                  open(sys.argv[1], 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
