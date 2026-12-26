"""What grows round the yard of «Рудный-7» and the way down into the town: one list for the drawing, the picture, the plan and the game.

    python town_top.py          checks that nothing new stands on what is there already, prints the areas

Metres of the game: x east, z south, y up. What the game has stays where it stands (mvp-places.json, a copy of its boxes is read by rudny_plan.py). Stages are those of the town.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DISC = (78.6, -47.4, 4.4)                # the middle of the lift and its radius: it fits into the eastern half of the old hole, (74, -48) with 9 metres
LAND = -26.8                             # where it stops: the street of the scales, the oldest corner of the town
LOCK = (-1.2, -10.4)                     # the chamber of the lock: its upper and its lower gate
FLOOR_R = 116.0                          # the flat floor of the crater one can build on

# key, stage, x0, x1, z0, z1, height, name, what it is for, why it came
PARTS = [
    ('disc', 4, 73.2, 84.0, -52.8, -42.0, 17.0, 'Диск «Подвес»', 'спуск в город: люди, «Вол», товар', 'семьи не хотели ездить в клети с рудой'),
    ('hall', 4, 87.2, 102.9, -52.0, -45.2, 4.9, 'Зал ожидания', 'тёплые капсулы с окном на Диск', 'смена ждала Диск на морозе в скафандрах'),
    ('lane', 4, 75.2, 82.0, -42.0, 20.5, 8.5, 'Аллея', 'от дороги прямо к Диску, портал и огни в полу', 'в темноте мимо ямы не проедешь'),
    ('stable', 4, 92.0, 112.0, -25.0, 1.0, 7.0, 'Стойло', 'три «Вола», заправка током, смена узлов', '«Волы» стояли у ворот и мешали докам'),
    ('pad_1', 4, -31.0, -7.0, -100.0, -76.0, 3.2, 'Площадка 2', 'еда и почта, раз в трое суток', 'первую площадку заняла руда'),
    ('pad_2', 4, 6.0, 30.0, -103.0, -79.0, 3.2, 'Площадка 3', 'санитарный борт, держат пустой', 'после завала на −178 ждали врача девять часов'),
    ('fins', 3, -102.0, -82.0, -52.0, -12.0, 15.0, 'Крыло', 'сбрасывает тепло города в небо', 'в первую неделю в закрытой пещере стало 41 градус'),
    ('watch', 2, -24.6, -1.0, -64.0, -57.0, 9.4, 'Ряд смены', 'шесть капсул, спит караул', 'эти капсулы не успели спустить'),
    ('empties', 4, -100.0, -60.0, 30.0, 60.0, 13.0, 'Порожняк', 'пустые ящики «Обоза», кран', '«Обоз» приходит пустым и ждать не любит'),
    ('gate', 5, 134.0, 142.0, 29.0, 53.0, 11.0, 'Перевал', 'пост на въезде, шлагбаум, прожекторы', 'после третьего захвата'),
    ('post_nw', 5, -110.0, -104.0, -113.0, -107.0, 14.0, 'Пост 2', 'видит площадки и Крыло', 'второй захват пришёл с воздуха'),
    ('post_sw', 5, -110.0, -104.0, 104.0, 110.0, 14.0, 'Пост 3', 'видит баки и порожняк', 'четвёртый захват пришёл пешком'),
]
RING = [(86, 37), (113, 14), (113, -30), (92, -62), (62, -84), (36, -110), (-36, -110), (-74, -80), (-78, 0), (-106, 20), (-104, 66), (-66, 92), (-40, 104)]      # the road round the yard
FRESH = {'disc', 'lane', 'stable', 'pad_1', 'pad_2', 'fins', 'watch', 'empties', 'hall'}

# level, the mark, who reads it, what he does then, from how far
MARKS = [
    ('макро', 'ПОДВЕС на венце Диска, буквы 1,6 м, светятся', 'водитель на перевале', 'едет к нему, а не к воротам двора', 'от 120 м'),
    ('макро', 'копёр и огонь на его верху', 'пилот', 'держит выше 60 м', 'от 3 км'),
    ('макро', 'РУДНЫЙ-7 на балке перевала', 'водитель', 'сбрасывает ход: дальше пост', 'от 200 м'),
    ('мезо', 'стрелы света в полу аллеи и полосы по её краям', 'водитель «Вола», пеший', 'едет между огней, машина слева, пеший справа', 'от 60 м'),
    ('мезо', 'огни на стойках у Диска: зелёный или янтарный', 'водитель', 'въезжает или ждёт у черты', 'от 40 м'),
    ('мезо', 'черта СТОЙ поперёк аллеи', 'водитель', 'не встаёт под лепесток, который ложится трапом', 'от 15 м'),
    ('мезо', 'номер на краю площадки: 2, 3', 'пилот', 'садится на свою; на третьей не стоит', 'от 400 м'),
    ('микро', 'косая штриховка по кромке Диска', 'кто стоит на Диске', 'держит ноги внутри: здесь движется', 'от 3 м'),
    ('микро', 'экран на стойке: где Диск и какой воздух', 'пеший без скафандра на вызове', 'не снимает шлем, пока не станет 60 кПа', 'от 2 м'),
    ('микро', 'красный рычаг с рукой', 'кого застала тревога', 'закрывает лепестки руками изнутри', 'от 1 м'),
]


def game_boxes():
    p = os.path.join(HERE, 'rudny-yard.json')
    return json.load(open(p, encoding='utf8'))['solids'] if os.path.exists(p) else []


def hull(P):
    P = sorted(set(P))
    def half(Q):
        out = []
        for p in Q:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]
    return half(P) + half(P[::-1])


def area(P):
    return abs(sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))) / 2


def yards():
    """The area of the place before and after: the outline drawn round everything that stands, the road round it included."""
    b = [(x, z) for s in game_boxes() for x in (s[0], s[3]) for z in (s[2], s[5])] + [(45.5, 97), (87, 32.5), (93, 58), (93, 94)]
    n = [(x, z) for p in PARTS if p[0] in FRESH for x in p[2:4] for z in p[4:6]] + RING
    return area(hull(b)), area(hull(b + n))


def clashes():
    out = []
    for k, _, x0, x1, z0, z1, h, name, *_ in PARTS:
        for i, s in enumerate(game_boxes()):
            if x0 < s[3] - .05 and x1 > s[0] + .05 and z0 < s[5] - .05 and z1 > s[2] + .05:
                out.append((name, 'двор', i + 1))
        for p in PARTS:
            if p[0] > k and x0 < p[3] - .05 and x1 > p[2] + .05 and z0 < p[5] - .05 and z1 > p[4] + .05:
                out.append((name, p[7]))
        if k in FRESH and max(math.hypot(x, z) for x in (x0, x1) for z in (z0, z1)) > FLOOR_R + 4:
            out.append((name, 'лезет на вал'))
    return out


def plan():
    """The parts for rudny-plan.json."""
    box = lambda p: {'id': p[0], 'name': p[7], 'stage': p[1], 'min': [p[2], 0, p[4]], 'max': [p[3], p[6], p[5]], 'for': p[8], 'why': p[9]}
    return {
        'top': {'parts': [box(p) for p in PARTS], 'ring_road': [list(p) for p in RING], 'ring_width': 7, 'marks': [dict(zip(('level', 'mark', 'reader', 'does', 'from'), m)) for m in MARKS]},
        'way_in': {'lift': {'x': DISC[0], 'z': DISC[1], 'radius': DISC[2], 'top': 0, 'stop': LAND}, 'lock': {'upper_gate': LOCK[0], 'lower_gate': LOCK[1], 'radius': 4.7},
                   'portals': [{'z': 14.0, 'x': [74.6, 82.6], 'height': 8.5}], 'stop_line_z': -36.0,
                   'landing': {'x': [83.0, 91.0], 'z': [-51.4, -44.8], 'y': LAND, 'to': 'the scales, the shop «Первый бак», the bar «Дно»'}},
    }


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    a, b = yards()
    print('площадь двора: было %d м2, стало %d м2, в %.1f раза' % (a, b, b / a))
    print('мешают друг другу:', clashes() or 'ничто')
    v = math.pi * 4.7 ** 2 * (LOCK[0] - LOCK[1])
    air, bar_ = v * 60e3 * .0298 / (8.314 * 292), 60e3 * v
    print('камера замка %d м3, воздуха %d кг; половину отдаёт сама в пустой бак, остальное насос: %.0f МДж, за 90 с это %.0f кВт' % (v, air, bar_ * .5 * 1.1 / 1e6, bar_ * .5 * 1.1 / 90 / 1e3))
    print('ход Диска %.1f м, 1.5 м/с: %.0f с; вместе с замком %.0f с' % (-LAND, -LAND / 1.5, -LAND / 1.5 + 90))
