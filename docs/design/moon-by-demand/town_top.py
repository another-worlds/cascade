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
    ('hall', 4, 87.2, 102.9, -52.0, -45.2, 4.9, 'Зал ожидания', 'тёплые капсулы с окном на Диск', 'смена ждала Диск в скафандрах, и кончался воздух'),
    ('lane', 4, 75.2, 82.0, -42.0, 20.5, 8.5, 'Аллея', 'от дороги прямо к Диску, портал и огни в полу', 'в темноте мимо ямы не проедешь'),
    ('stable', 4, 88.0, 108.0, 1.0, 24.0, 7.0, 'Стойло', 'три «Вола», заправка током, смена узлов', '«Волы» стояли у ворот и мешали докам'),
    ('pad_1', 4, -31.0, -7.0, -100.0, -76.0, 3.2, 'Площадка 2', 'еда и почта, раз в трое суток', 'первую площадку заняла руда'),
    ('pad_2', 5, 6.0, 30.0, -103.0, -79.0, 3.2, 'Площадка 3', 'санитарный борт, держат пустой', 'после завала на −178 ждали врача девять часов'),
    ('fins', 3, -102.0, -82.0, -52.0, -12.0, 15.0, 'Крыло', 'сбрасывает тепло города в небо', 'в первую неделю в закрытой пещере стало 41 градус'),
    ('watch', 2, -24.6, -1.0, -64.0, -57.0, 9.4, 'Ряд смены', 'шесть капсул, спит караул', 'эти капсулы не успели спустить'),
    ('empties', 4, -100.0, -60.0, 30.0, 60.0, 13.0, 'Порожняк', 'пустые ящики «Обоза», кран', '«Обоз» приходит пустым и ждать не любит'),
    ('gate', 5, 134.0, 142.0, 29.0, 53.0, 11.0, 'Перевал', 'пост на въезде, шлагбаум, прожекторы', 'после третьего захвата'),
    ('post_nw', 5, -110.0, -104.0, -113.0, -107.0, 14.0, 'Пост 2', 'видит площадки и Крыло', 'второй захват пришёл с воздуха'),
    ('post_sw', 5, -110.0, -104.0, 104.0, 110.0, 14.0, 'Пост 3', 'видит баки и порожняк', 'четвёртый захват пришёл пешком'),
]
RING = [(104, 38.6), (116, 20), (115, -10), (114, -36), (103, -60), (80, -82), (58, -98), (36, -110), (-36, -110), (-74, -80), (-78, 0), (-106, 20), (-104, 66), (-66, 92), (-40, 104), (0, 108), (34, 106), (50, 95)]      # the road round the yard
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
    ('микро', 'экран на столбе Диска: где Диск и какой воздух', 'пеший в скафандре, пока едет', 'не снимает шлем, пока не станет 60 кПа', 'от 2 м'),
    ('микро', 'красный рычаг на столбе Диска', 'кого застала тревога', 'закрывает лепестки над собой руками', 'от 1 м'),
]


# where each mark stands: x, y, z of the game; None where it is a row of things
WHERE = [[78.6, 15.9, -38.5], [8, 53, -48], [138.3, 7.4, 40.7], [78.6, .03, -10], [78.6, 1.2, -39.2], [78.6, .03, -36], [[-8.2, 3, -88], [28.8, 3, -91]], [78.6, .07, -47.4], [74.8, 1.5, -49], [82.4, 1.2, -45.8]]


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
    for (ax, az), (bx, bz) in zip(RING, RING[1:]):       # the road round the yard is seven metres wide
        L = math.hypot(bx - ax, bz - az)
        n = (-(bz - az) / L, (bx - ax) / L)
        for i in range(int(L * 2) + 1):
            for w in (-3.5, 0, 3.5):
                x, z = ax + (bx - ax) * i / (L * 2) + n[0] * w, az + (bz - az) * i / (L * 2) + n[1] * w
                for j, s in enumerate(game_boxes()):
                    if s[0] < x < s[3] and s[2] < z < s[5]:
                        out.append(('дорога', 'двор', j + 1))
                for p in PARTS:
                    if p[2] < x < p[3] and p[4] < z < p[5]:
                        out.append(('дорога', p[7]))
    return sorted(set(out), key=str)


def plan():
    """The parts for rudny-plan.json."""
    box = lambda p: {'id': p[0], 'name': p[7], 'stage': p[1], 'min': [p[2], 0, p[4]], 'max': [p[3], p[6], p[5]], 'for': p[8], 'why': p[9], **({'on': 'the crest of the crater: set it on the ground, about 10 to 14 metres up'} if p[0] in ('post_nw', 'post_sw', 'gate') else {}), **({'shape': 'eight sides'} if p[0] in ('disc', 'pad_1', 'pad_2') else {})}
    return {
        'top': {'parts': [box(p) for p in PARTS], 'pipes': {'from': 'the wing to the shaft', 'line': [[-81.4, .8, -48], [-80.2, -.1, -48.2], [-71.6, -.1, -49.4], [-70.4, .8, -49.6], [2, .8, -60]], 'about': 'two pipes of 0.44 m, hot and cold; under the ring road they lie in the ground'}, 'ring_road': [list(p) for p in RING], 'ring_width': 7, 'marks': [{**dict(zip(('level', 'mark', 'reader', 'does', 'from'), m)), 'at': a} for m, a in zip(MARKS, WHERE)]},
        'way_in': {'lift': {'x': DISC[0], 'z': DISC[1], 'radius': DISC[2], 'top': 0, 'stop': LAND}, 'lock': {'upper_gate': LOCK[0], 'lower_gate': LOCK[1], 'radius': 4.7, 'petals': 8, 'petal_length': 4.9, 'fill_s': 30, 'pump_s': 180},
                   'crown': {'corners': 8, 'claws': 'one at every corner, 22.5 degrees from the axes', 'radius_and_height': [[5.75, -.4], [5.75, 2.6], [6.6, 5.6], [8.9, 9.6], [9.6, 12.4], [8.3, 15.2]], 'ring': {'radius': 9.6, 'y': [14.8, 16.3]}, 'drum': {'radius': 2.7, 'y': [15.6, 17.9]},
                             'ropes': {'radius': 4.15, 'pairs': 4}, 'car': {'posts_radius': 4.12, 'height': 6.0}, 'west_claws_below_3_m': 5.2},
                   'portals': [{'z': 14.0, 'x': [74.6, 82.6], 'height': 8.5}], 'stop_line_z': -36.0,
                   'landing': {'x': [83.0, 91.0], 'edge': 'cut round after the lift, a gap of 0.1 m', 'z': [-51.4, -44.8], 'y': LAND, 'to': 'the scales, the shop «Первый бак», the bar «Дно»'}},
    }


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    a, b = yards()
    print('площадь двора: было %d м2, стало %d м2, в %.1f раза' % (a, b, b / a))
    print('мешают друг другу:', clashes() or 'ничто')
    a = math.pi * 4.7 ** 2
    v = a * (LOCK[0] - LOCK[1])
    air, work = v * 60e3 * .0298 / (8.314 * 292), 60e3 * v / .75
    ride = -LAND / 1.5
    print('камера замка %d м3, воздуха %d кг; вниз его впускает город сам, вверх надо откачать обратно в город: %.0f МДж с потерями, за 180 с это %.0f кВт' % (v, air, work / 1e6, work / 180 / 1e3))
    print('воздух давит на верхние лепестки силой %.0f тс' % (a * 60e3 / 9810))
    print('ход Диска %.1f м, 1.5 м/с: %.0f с; вниз %.0f с, вверх %.0f с' % (-LAND, ride, 10 + 10 + 30 + ride, ride + 10 + 180 + 10))
