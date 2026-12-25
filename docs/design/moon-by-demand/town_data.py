"""The town «Подвес» under the mine «Рудный-7»: its cave, rooms, faces, people and money in one place. Every sheet reads this file.

    python town_data.py          prints the sums of rudny.md

x east, y north, z up, metres; the shaft and the yard stand by the data of the game (rudny.py). Stages of the place itself:
1 the hole, 2 the shaft, 3 the air, 4 the town, 5 the siege; 6 is what is missing.
"""
import math
import random
import sys

X0, X1, YC = -50.0, 100.0, 48.0          # the cave: 150 metres along x, its middle line under the headframe
SHAFT = (8.0, 48.0)
HOLE = (74.0, 48.0, 9.0)                 # where the roof fell in, long before people; it lies under the field of panels
SOIL, ROOF = 5.0, 9.4                    # loose ground and solid rock over the crown
WIDE, HIGH = 46.0, 34.0
CROWN = -(SOIL + ROOF)
FLOOR = CROWN - HIGH
TIERS = {'A': -23.6, 'B': -30.6, 'C': -37.6}   # floors of the hung streets
STAGES = {1: 'Дыра', 2: 'Ствол', 3: 'Воздух', 4: 'Город', 5: 'Осада', 6: 'чего не хватает'}


def girth(x):
    """How much of its full size the cave has at x: it narrows to both ends."""
    t = (x - X0) / (X1 - X0)
    return .46 + .54 * min(1, max(0, math.sin(math.pi * min(1, max(0, t * .96 + .02))) * 1.55)) ** .9


def top(x):
    return CROWN - (1 - girth(x)) * 13 - .6 * (1 + math.sin(x * .13)) - .3 * (1 + math.sin(x * .31 + 1))


def low(x):
    rub = 11.0 * max(0, 1 - ((x - HOLE[0]) / 21) ** 2) ** 1.2       # what fell from the roof lies under the hole
    return FLOOR + (1 - girth(x)) * 9 + rub + .5 * math.sin(x * .21)


# The eye of the drawings: from, to, metres across the picture. town.py shoots with it, label_town.py puts the names by it.
CAMERA = {'cut': ((25, -150, 55), (25, 56, -3.6), 203), 'cast': ((-60, -420, 62), (36, 60, -112), 590)}


def seen(view, p, w=1920, h=1080):
    """Where a point of the place falls on the picture, in dots from its left upper corner."""
    e, l, scale = CAMERA[view]
    sub = lambda a, b: [a[i] - b[i] for i in range(3)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
    cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    unit = lambda a: [c / math.sqrt(dot(a, a)) for c in a]
    f = unit(sub(l, e))
    r = unit(cross(f, [0, 0, 1]))
    u, d = cross(r, f), sub(p, e)
    return w / 2 + dot(d, r) / scale * w, h / 2 - dot(d, u) / scale * w


# key, stage, x0, x1, tier or height of the floor, row (b back, f front, m middle), height, name, what is done there, who works there in one shift
ROOMS = [
    ('scale', 1, 83, 91, -27.4, 'b', 4.2, 'Весы', 'старатели сдают руду, платят тут же', 'весовщик'),
    ('shop', 1, 72, 80, -22.8, 'b', 4.2, 'Лавка «Первый бак»', 'этот бак опустили в дыру первым', 'лавочник'),
    ('bar', 1, 60.5, 68.5, -26.6, 'b', 4.2, 'Бар «Дно»', 'стойка из крышки люка', 'бармен'),
    ('artel', 1, 71, 79, -31.0, 'b', 4.2, 'Дом артели', 'общий котёл старателей, четыре койки', '–'),
    ('stage', 2, 1, 15, 'B', 'm', 3.4, 'Клетевая', 'здесь останавливается клеть', 'стволовой'),
    ('lamps', 2, -4, 1.6, 'B', 'b', 3.4, 'Жетонная', 'снял жетон, значит, ты внизу', 'слесарь скафандров'),
    ('suits', 2, 14.4, 26.6, 'B', 'b', 3.4, 'Скафандровая', 'сушка, баллоны, заплаты', 'слесарь скафандров'),
    ('bar_a', 2, -16, -5, 'A', 'b', 3.3, 'Казарма А', 'две смены забойщиков, койки в три яруса', '–'),
    ('bar_b', 2, 14.4, 27, 'A', 'b', 3.3, 'Казарма Б', 'вахта, которая уедет', '–'),
    ('clinic', 2, -16, -5, 'B', 'b', 3.3, 'Лазарет', 'четыре койки и стол', 'фельдшер, сестра'),
    ('oxygen', 3, -26, -6, 'F', 'b', 9.0, 'Кислородный цех', 'дышат тем, что вынули из руды', 'аппаратчик'),
    ('water', 3, -38, -28, 'F', 'b', 7.0, 'Вода', 'одна и та же вода по кругу', '–'),
    ('gauge', 3, -27, -18, 'B', 'b', 3.4, 'Пост давления', 'шестьдесят килопаскалей, не больше', 'дежурный'),
    ('lock_w', 3, -48, -40, -38.5, 'm', 6.0, 'Западный замок', 'дальше «Иней» и старые выработки', 'сторож'),
    ('lock_e', 3, 92, 99, -36.0, 'm', 6.0, 'Восточный замок', 'дальше «Рёбра» и норы', '–'),
    ('canteen', 4, 28, 44, 'B', 'b', 3.6, 'Столовая', 'чай кипит при 86 градусах', 'трое'),
    ('kitchen', 4, 44.6, 52, 'B', 'b', 3.6, 'Кухня', 'четверть тонны еды в сутки', 'двое'),
    ('school', 4, 30, 42, 'A', 'b', 3.4, 'Школа', 'девятнадцать детей, один класс', 'учитель'),
    ('homes_1', 4, 43, 58, 'A', 'b', 3.4, 'Семейный ряд', 'стены из ткани: воздух держит камень', '–'),
    ('homes_2', 4, 28, 43, 'C', 'b', 3.4, 'Нижний ряд', 'с порога видно весь торг', '–'),
    ('bath', 4, 44, 52, 'C', 'b', 3.4, 'Баня и прачечная', 'греется теплом цеха', 'двое'),
    ('garden', 4, 53, 68, 'C', 'b', 4.4, 'Огород', 'зелень к столу и куда выйти', 'двое'),
    ('office', 4, 1, 11, 'A', 'b', 3.4, 'Контора', 'табель, маркшейдер, касса', 'четверо'),
    ('works', 4, 10, 25, 'F', 'b', 6.4, 'Мастерская', 'зубья, канаты, насосы', 'четверо'),
    ('market', 4, 30, 50, 'F', 'b', 4.0, 'Торг', 'полный в день, когда платят', '–'),
    ('refuge', 5, -12, 0, 'C', 'b', 3.4, 'Убежище', 'стальные двери, воздух на трое суток', '–'),
    ('arms', 5, 1, 9, 'C', 'b', 3.4, 'Оружейная', 'ключи у двоих', '–'),
    ('eyes', 5, -4.4, .4, 'A', 'b', 3.4, 'Глаза', 'двор и дорога на экранах', 'дежурный по двору'),
    ('store', 5, 11, 24, 'C', 'b', 3.4, 'Запас', 'еды на тридцать суток осады', 'кладовщик'),
]

# The south side of the street: more places to sleep. The drawings of the cut do not show it, the plan and the picture do.
SOUTH = [
    ('homes_1', 4, 14, 29, 'A', 3.4, 'Ряд 3'), ('homes_1', 4, 52, 66, 'A', 3.4, 'Ряд 4'), ('homes_1', 4, -14, 1, 'A', 3.4, 'Ряд 5'), ('homes_1', 4, -30, -18, 'A', 3.4, 'Ряд 6'),
    ('homes_2', 4, 33, 48, 'B', 3.4, 'Ряд 7'), ('bar_b', 2, -16, -4, 'B', 3.3, 'Казарма В'),
    ('homes_2', 4, 18, 33, 'C', 3.4, 'Ряд 8'), ('homes_2', 4, -32, -20, 'C', 3.4, 'Ряд 9'), ('bar_b', 2, 40, 52, 'C', 3.3, 'Казарма Г'),
]


def beds():
    n = 0
    for key, _, x0, x1, *_ in ROOMS + SOUTH:
        n += int((x1 - x0) / 2.3) * 3 if key.startswith('bar_') else 12 if key.startswith('homes') else 4 if key == 'artel' else 0
    return n


# The workings and caves. key, stage, centre, radii, name, character, what one meets there
CAVES = [
    ('frost', 3, (-84, 52, -46), (17, 9, 8), 'Иней', 'дыхание города утекает сюда и замерзает', 'по толщине инея слесарь ищет щель'),
    ('ribs', 1, (134, 40, -52), (30, 10, 10), 'Рёбра', 'малая лавовая труба, уступы и базальтовые сосульки', 'идут по уступу, внизу щебень'),
    ('sun', 5, (196, 66, -30), (17, 16, 26), 'Колодец', 'дыра в небо: две недели солнца, две недели ночи', 'сюда спускаются «Ржавые»'),
    ('burrow', 1, (118, 84, -92), (10, 8, 7), 'Норы', 'лазы в рост человека, карты нет', 'красят стрелки: домой, вода, не ходи'),
    ('glass', 1, (58, 96, -104), (26, 8, 13), 'Стекло', 'удар расплавил камень: чёрные зеркальные стены', 'чужой фонарь виден из-за поворота'),
    ('comb', 2, (-58, 40, -138), (44, 30, 8), 'Соты', 'железо: зал на столбах', 'столбы трогать нельзя, а в них железо'),
    ('bubble', 4, (-128, 74, -98), (17, 17, 14), 'Пузырь', 'газовый пузырь в лаве, гладкий, как яйцо', 'склад без хозяина'),
    ('mirror', 2, (92, 40, -232), (27, 15, 17), 'Зеркала', 'титан: чёрные пластины ростом с человека', 'весь титан системы'),
    ('silent', 5, (46, 84, -178), (13, 9, 7), 'Тихий зал', 'завал первой осады, двери заварены', 'одиннадцать жетонов на двери'),
]

# The burrows: knots and the crawlways between them. WAYS: stage, half width, points; a way that wanders is drawn once here, so the plan and the solid agree.
KNOTS = [(112, 60, -66), (126, 78, -78), (104, 92, -84), (130, 96, -96), (114, 80, -104), (96, 100, -100), (140, 74, -104), (122, 60, -92), (88, 78, -86), (150, 92, -84), (104, 66, -110), (76, 88, -92)]
LINKS = [(0, 1), (1, 2), (1, 3), (2, 4), (3, 4), (2, 5), (3, 6), (4, 7), (7, 1), (2, 8), (3, 9), (4, 10), (10, 7), (5, 11), (8, 11), (9, 6), (0, 8)]
_r = random.Random(5)


def _wander(a, b, n, side):
    return [a] + [tuple(a[k] + (b[k] - a[k]) * i / n + _r.uniform(-1, 1) * side * (.55 if k == 2 else 1) for k in range(3)) for i in range(1, n)] + [b]


WAYS = [(1, 1.25, _wander(KNOTS[a], KNOTS[b], 5, 5.0)) for a, b in LINKS] + [
    (1, 1.5, _wander((112, 43, -44), KNOTS[0], 4, 4)), (1, 1.6, _wander(KNOTS[11], (70, 96, -100), 3, 3)), (1, 1.6, _wander((40, 96, -108), (8, 51, -120), 5, 6)),
    (5, 1.4, _wander(KNOTS[9], (190, 70, -52), 6, 6)),                     # the way of the smugglers
    (2, 2.4, _wander((118, 44, -228), (150, 60, -206), 4, 5)),             # begun after copper in the war and left
    (3, 3.0, [(-49, 48, -36), (-58, 49, -40), (-68, 51, -44)]), (3, 2.0, _wander((-98, 54, -50), (-122, 70, -86), 5, 6)),
    (4, 1.7, _wander((-126, 66, -110), (-92, 44, -134), 5, 5)), (5, 2.4, _wander((12, 50, -178), (36, 78, -178), 4, 2)), (5, 4.0, [(170, 51, -47), (180, 58, -48), (190, 63, -46)]),
    (2, 2.8, [(4, 48, -138), (-8, 44, -138), (-18.4, 40, -138)]), (2, 2.8, [(12, 48, -232), (30, 45, -233), (56, 41, -232), (70, 40, -232)]),
]
RIBS = [(97, 48, -34), (106, 46, -42), (120, 41, -50), (140, 38, -54), (160, 42, -52), (172, 52, -46)]
STOPS = (-30.6, -120, -138, -178, -232)      # where the cage stops

# Posts of one shift; ROUND: kept day and night, three shifts with days off, 4.4 people for a post (the model of the world: 7 posts, 31 people)
ROUND = [('Двор наверху', 7, 'забойщик у выхода жилы, два грузчика, машинист подъёма, слесарь, дробильщик, дежурный'),
         ('Забои', 6, 'по двое у железа и титана, двое крепят кровлю'),
         ('Воздух и вода', 2, 'пост давления и кислородный цех'),
         ('Ствол и замки', 2, 'стволовой и сторож замка'),
         ('Скафандры', 1, 'слесарь на сушке')]
DAY = [('Кухня и столовая', 5), ('Мастерская', 4), ('Контора', 4), ('Лазарет', 2), ('Огород', 2), ('Школа', 1), ('Баня и прачечная', 2), ('Лавка, бар, весы', 4), ('Склад и уборка', 3)]
ARTEL, CHILDREN, OLD = 16, 19, 2
K_ROUND = 31 / 7


def people():
    r = [(n, p, round(p * K_ROUND)) for n, p, _ in ROUND]
    return r, sum(q for _, _, q in r), sum(q for _, q in DAY)


def total():
    _, a, b = people()
    return a + b + ARTEL + CHILDREN + OLD


PRICE, SELLS, BUYS, WAGE = {'железная': (1330, 16.7), 'титановая': (239, 31), 'медная': (6.84, 27)}, .85, 1.12, 150        # tonnes a day and credits for a tonne: the model of the world, v5


def money():
    """Credits a day: what the ore brings, what goes out, what is left to the owner."""
    ore = {k: t * p * SELLS for k, (t, p) in PRICE.items()}
    _, a, b = people()
    out = {'зарплата': (a + b) * WAGE, 'еда': 1.83 * total() / 1000 * 184 * BUYS, 'детали': .275 * 400 * BUYS, 'вода': .0288 * 37.5 * BUYS}
    return ore, out, sum(ore.values()) - ore['медная'] - sum(out.values())        # the copper belongs to the artel


def volume(n=600):
    s = (X1 - X0) / n
    return sum(s * math.pi / 4 * WIDE * girth(x) * (top(x) - low(x)) for x in (X0 + (i + .5) * s for i in range(n)))


def rooms_table():
    for st in range(1, 6):
        print('| **%d. %s** | | |' % (st, STAGES[st]))
        for r in ROOMS:
            if r[1] == st:
                print('| %s | %s | %s |' % (r[7], r[8], r[9]))


if __name__ == '__main__':
    if '--rooms' in sys.argv:
        sys.stdout.reconfigure(encoding='utf8')
        rooms_table()
        raise SystemExit
    r, a, b = people()
    print('круглые сутки', a, r, '| днём', b, '| артель', ARTEL, 'дети', CHILDREN, 'старики', OLD, '| всего', total(), '| мест для сна', beds())
    P = 60e3
    print('крыша давит, кПа: грунт', round(SOIL * 1800 * 1.62 / 1e3, 1), 'камень', round(ROOF * 3000 * 1.62 / 1e3, 1), 'вместе', round((SOIL * 1800 + ROOF * 3000) * 1.62 / 1e3, 1), 'воздух', P / 1e3)
    V, rho = volume(), P * .0298 / (8.314 * 292)
    print('объём', round(V), 'м3; воздуха', round(V * rho / 1000), 'т; комнат', len(ROOMS), 'пещер', len(CAVES))
    N = total()
    o2 = .84 * N
    print('кислорода на дыхание', round(o2), 'кг/сут; из ильменита по 105 кг/т:', round(o2 / 105, 2), 'т чистого ильменита; еда', round(1.83 * N), 'вода оборот', 10 * N)
    co2 = 1000 * V * .044 / (8.314 * 292)
    print('без тока: кислорода в воздухе', round(V * rho * .38 / 1000), 'т, на', round(V * rho * .38 / o2), 'сут; углекислого газа 1 кПа накопится за', round(co2 / N), 'сут')
    A = math.pi * .05 ** 2
    q = .6 * A * math.sqrt(1.4 * 8.314 * 292 / .0298) * (2 / 2.4) ** 3
    print('дырка 10 см: до 40 кПа за', round(V / q * math.log(1.5) / 3600, 1), 'ч; в модуле 806 м3', round(806 / q * math.log(1.5) / 60, 1), 'мин')
    ore, out, rest = money()
    print('деньги, кр/сут:', {k: round(v) for k, v in ore.items()}, '=', round(sum(ore.values())), '|', {k: round(v) for k, v in out.items()}, '| владельцу', round(rest), '| артель на человека', round(ore['медная'] / ARTEL, 1), '| осада, 3,5 суток из 18:', round(sum(ore.values()) * 3.5), 'кр')
