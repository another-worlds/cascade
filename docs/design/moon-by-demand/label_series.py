"""Lay the four sheets of the series round the mine: the unit, the train, the base, the base and the station. Each sheet shows the one before it.

    python label_series.py FRAMES_DIR LOOK_DIR PATH/TO/run.json PATH/TO/world.json [unit oboz base link]

Frames: series.py, x-ox and x-post-apart of xray.py, town-cut of town.py. Tonnes: the model of the world.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT, LOOK, RUN, WORLD = sys.argv[1:5]
WHAT = sys.argv[5:] or ['unit', 'oboz', 'base', 'link']
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
C = {0: (150, 156, 160), 1: (206, 88, 78), 2: (134, 172, 100), 3: (92, 150, 224), 4: (236, 154, 44), 5: (164, 124, 224)}
INK, GREY, SOFT, BACK = (240, 240, 236), (190, 192, 192), (214, 216, 214), (18, 20, 23)
here = os.path.dirname(os.path.abspath(__file__))


def pic(name, w=None, box=None):
    p = name if os.path.isabs(name) else os.path.join(OUT, name + '.jpg')
    a = Image.open(p).convert('RGB')
    if box:
        a = a.crop([int(v * s) for v, s in zip(box, (a.width, a.height) * 2)])
    return a.resize((w, round(w * a.height / a.width)), Image.LANCZOS) if w else a


def eye(e, l, scale, w, h):
    """The orthographic eye of series.py: a point of the scene to dots."""
    sub = lambda a, b: [a[i] - b[i] for i in range(3)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
    cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    unit = lambda a: [c / math.sqrt(dot(a, a)) for c in a]
    fw = unit(sub(l, e))
    r = unit(cross(fw, [0, 0, 1]))
    u = cross(r, fw)
    return lambda p: (w / 2 + dot(sub(p, e), r) / scale * w, h / 2 - dot(sub(p, e), u) / scale * w)


def plate(d, st, x, y, a, b):
    w = max(d.textlength(a, f(24, True)), d.textlength(b, f(19)))
    d.rectangle([x - 14, y - 4, x + w + 14, y + 60], fill=BACK)
    d.rectangle([x - 14, y - 4, x - 7, y + 60], fill=C[st] if isinstance(st, int) else st)
    d.text((x, y - 1), a, font=f(24, True), fill=INK)
    d.text((x, y + 30), b, font=f(19), fill=GREY)


def calls(d, px, rows, dy=0):
    todo = []
    for p, st, x, y, a, b in rows:
        X, Y = px(p)
        Y += dy
        y += dy
        w = max(d.textlength(a, f(24, True)), d.textlength(b, f(19)))
        x = min(x, 1902 - w)
        cx = x - 14 if X < x else x + w + 14 if X > x + w else X
        cy = y + 28 if not x <= X <= x + w else (y - 4 if Y < y else y + 60)
        d.line([(cx, cy), (X, Y)], fill=(235, 235, 230), width=2)
        d.ellipse([X - 5, Y - 5, X + 5, Y + 5], fill=C[st] if isinstance(st, int) else st, outline=(255, 255, 255), width=2)
        todo.append((st, x, y, a, b))
    for t in todo:
        plate(d, *t)


def new(h, title, sub, tx):
    im = Image.new('RGB', (1920, h), BACK)
    d = ImageDraw.Draw(im)
    d.text((30, 16), title, font=f(34, True), fill=INK)
    d.text((tx, 30), sub, font=f(21), fill=GREY)
    return im, d


def wrap(d, t, font, wide):
    out, line = [], ''
    for w in t.split():
        q = (line + ' ' + w).strip()
        if d.textlength(q, font=font) > wide and line:
            out.append(line)
            line = w
        else:
            line = q
    return out + [line]


def cell(im, d, x, y, w, h, a, st, name, right, text, left):
    """One stage: its picture, its name, what happened, what of it is in the way since."""
    im.paste(a, (x, y))
    d.rectangle([x, y, x + 7, y + h - 6], fill=C[st] if isinstance(st, int) else st)
    yy = y + a.height + 6
    d.text((x + 18, yy), name, font=f(24, True), fill=INK)
    if right:
        d.text((x + w - 6, yy + 6), right, font=f(18), fill=GREY, anchor='ra')
    yy += 36
    for t in wrap(d, text, f(19), w - 26):
        d.text((x + 18, yy), t, font=f(19), fill=SOFT)
        yy += 25
    if left:
        yy += 5
        for t in wrap(d, left, f(19, True), w - 26):
            d.text((x + 18, yy), t, font=f(19, True), fill=C[st] if isinstance(st, int) else st)
            yy += 25


def unit():
    im, d = new(84 + 860 + 60 + 250 + 200 + 60 + 330 + 62, '1. Коробка «Ток»', 'та же коробка стоит в «Воле», в «Обозе» и на посту дороги', 330)
    im.paste(pic('series-unit', 1920), (0, 84))
    M = json.load(open(os.path.join(OUT, 'marks-series-unit.json')))
    px = lambda k: (M[k][0] * 1920, (1 - M[k][1]) * 860)
    calls(d, px, (('contacts', 2, 40, 40, 'Контакты', 'сзади: спереди браться безопасно'), ('case', 2, 330, 640, 'Корпус', '27 × 27 × 55 см, это рука в перчатке'), ('plate', 3, 560, 40, 'Пластина', 'уносит тепло в раму'),
                  ('cells', 3, 760, 560, 'Шестнадцать ячеек', 'пробило одну, живут пятнадцать'), ('mind', 5, 1180, 470, 'Ум', 'считает износ и говорит о нём сам'),
                  ('teeth', 2, 1290, 40, 'Четыре зуба', 'держат на ухабах'), ('face', 4, 1600, 420, 'Лицо', 'снято с соседней машины'), ('lock', 2, 1640, 40, 'Замок', 'четверть оборота'),
                  ('first', 1, 860, 760, 'Ящик первых', 'с него всё началось, ни к чему не подходит')), 84)
    calls(d, eye((-1.0, -4.2, 2.3), (-.02, -.05, .40), 2.72, 1920, 860), (((.06, -.045, .742), 4, 900, 40, 'Чужая ячейка', 'длиннее своей, держится на ленте'),), 84)
    y = 84 + 860 + 10
    d.text((30, y), 'Как она такой стала', font=f(28, True), fill=INK)
    d.text((330, y + 9), 'пять этапов, свои у этой вещи', font=f(19), fill=GREY)
    a = pic('series-units', 1920)
    y += 48
    im.paste(a.crop((0, 90, 1920, 350)), (0, y))
    for i, (st, name, t, left) in enumerate((
            (1, '1. Пайка', 'Ячейки с корабля первых спаяли в ящике из его обшивки. Сгорела одна, режут все.', 'Кабели до сих пор у каждого хозяина свои.'),
            (2, '2. Стандарт', 'Под обстрелом паять некогда. Одно лицо, четыре зуба, замок на четверть оборота.', 'Меньше коробки не бывает: перчатка не влезет.'),
            (3, '3. Завод', 'Ячейки делает «Север», соль для них возят из «Семи ветров», двести тонн в сутки.', 'Нет соли, нет ни одной новой коробки.'),
            (5, '4. Ум', 'Коробка помнит, сколько прожила, и сама просит замены.', 'С тех пор верят ей, а не глазам.'),
            (4, '5. Заплаты', 'Чужое лицо, две ячейки другого завода, ум перешит.', 'Говорит «норма», и это неправда.'))):
        x = 30 + i * 378
        yy = y + 266
        d.rectangle([x - 12, yy, x - 5, yy + 170], fill=C[st])
        d.text((x, yy - 2), name, font=f(24, True), fill=INK)
        yy += 34
        for q in wrap(d, t, f(18), 340):
            d.text((x, yy), q, font=f(18), fill=SOFT)
            yy += 24
        for q in wrap(d, left, f(18, True), 340):
            d.text((x, yy + 5), q, font=f(18, True), fill=C[st])
            yy += 24
    y += 266 + 196
    d.text((30, y), 'Где она стоит', font=f(28, True), fill=INK)
    d.text((250, y + 9), 'одна коробка, два гнезда: 2 × 2 и 3 × 2. Так сходится старый спор размеров «Вола» и «Обоза»', font=f(19), fill=GREY)
    y += 46
    W3 = 614
    for i, (a, big, t) in enumerate(((pic('x-ox', None, (.10, .16, .92, .84)), '«Вол»: одна из четырёх', 'гнёзда два на два: тепло, ток, ум, тяга. Рисунок старый'), (pic('series-long', None, (.30, .20, .92, .78)), '«Обоз»: 24', 'четыре кассеты за зелёными дверцами, в каждой по шесть'),
                                     (pic('x-post-apart', None, (.0, .10, 1, .92)), 'Пост «17»: 24', 'четыре такие же кассеты: свет и тепло на тридцать часов'))):
        x = 30 + i * (W3 + 9)
        k = max(W3 / a.width, 330 / a.height)
        a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
        a = a.crop(((a.width - W3) // 2, (a.height - 330) // 2, (a.width + W3) // 2, (a.height + 330) // 2))
        im.paste(a, (x, y))
        d.text((x, y + 338), big, font=f(25, True), fill=INK)
        d.text((x, y + 372), t, font=f(18), fill=GREY)
    im.save(os.path.join(LOOK, 'series-1-unit.jpg'), quality=90)


def oboz():
    im, d = new(84 + 860 + 60 + 258 + 190 + 60 + 300 + 50, '2. «Обоз»', 'та же коробка внутри, тот же рудник в конце дороги', 230)
    im.paste(pic('series-long', 1920), (0, 84))
    px = eye((13, 10.5, 7.5), (0, -6.0, 1.25), 21.5, 1920, 860)
    calls(d, px, (((1.12, -1.7, 1.9), 2, 700, 640, '24 коробки «Ток»', 'четыре кассеты по шесть, за двумя дверцами с каждого борта'), ((1.2, -9.0, 2.6), 3, 420, 30, 'Барабан', 'семь тонн руды, люк вверх под погрузку'), ((1.25, -5.3, .75), 2, 330, 700, 'Платформа', 'мотор в каждом колесе, ток по нити'),
                  ((1.1, 1.6, 2.2), 3, 1000, 30, 'Комната', 'койка на двоих, стол у окна, душ'), ((.7, 5.4, 2.1), 3, 1560, 300, 'Кабина', 'один ведёт, второй спит'), ((1.22, 1.75, 2.72), 4, 1500, 30, 'Ставня', 'опускается, когда стреляют'),
                  ((1.0, 4.05, .55), 3, 1500, 640, 'Лестница', 'складывается на ходу'), ((5.0, -15, .9), 4, 40, 560, 'Фонари дороги', 'ток по двум нитям, вторую протянули недавно')), 84)
    y = 84 + 860 + 10
    d.text((30, y), 'Как он рос', font=f(28, True), fill=INK)
    d.text((200, y + 9), 'этапы у него свои, и каждый оставил неудобство', font=f(19), fill=GREY)
    y += 48
    w = 460
    for i, (v, st, name, r, t, left) in enumerate((
            ('grow1', 2, '1. Платформы', 'война', 'Мотор в каждом колесе, ток идёт по нити от головы. Перебили нить, хвост встаёт сам.', 'Длина осталась военной: 36 метров, во двор рудника не войти.'),
            ('grow2', 3, '2. Рудный состав', 'мир', 'Барабан берёт столько же, сколько «Вол». В составе их четыре, здесь нарисованы два, водитель один.', 'Он спит в кресле.'),
            ('grow3', 3, '3. Дальний', 'мир', 'Между двигателем и кабиной вставили комнату. Теперь можно ехать вдвоём и неделю.', 'Стал длиннее, 38 метров: чинят на дороге.'),
            ('grow4', 4, '4. Сейчас', 'налёты', 'Щиты на шее, барабан с чужого состава вместо сгоревшего.', 'Щиты тяжёлые, руды в рейсе меньше.'))):
        cell(im, d, 30 + i * (w + 9), y, w, 258 + 176, pic('series-' + v, w), st, name, r, t, left)
    y += 258 + 190
    d.text((30, y), 'Что в нём и куда он едет', font=f(28, True), fill=INK)
    y += 46
    W3 = 614
    run = json.load(open(RUN, encoding='utf8'))
    n = next(t['per_day'] for t in run['trips'] if t['ship'] == 'oboz')
    for i, (a, big, t) in enumerate(((pic('series-units', None, (.78, .22, 1, .80)), 'Лист 1: коробка', 'одна из двадцати четырёх, последнего этапа'), (pic('series-base', None, (.17, .33, .56, .72)), 'Лист 4: дорога', 'Рудная, 3,4 километра, %d рейса в сутки' % round(n)),
                                     (pic('town-cut', None, (.13, .40, .87, .92)), 'Лист 3: конец дороги', '«Рудный-7», руда едет сквозь город'))):
        x = 30 + i * (W3 + 9)
        k = max(W3 / a.width, 300 / a.height)
        a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
        a = a.crop(((a.width - W3) // 2, (a.height - 300) // 2, (a.width + W3) // 2, (a.height + 300) // 2))
        im.paste(a, (x, y))
        d.text((x, y + 306), big, font=f(24, True), fill=INK)
        d.text((x + d.textlength(big, font=f(24, True)) + 14, y + 312), t, font=f(18), fill=GREY)
    im.save(os.path.join(LOOK, 'series-2-oboz.jpg'), quality=90)


PLACE = {'kupol': 'settlement', 'pereval': 'hub', 'ice': 'icework', 'gorn': 'smelter', 'sever': 'works', 'farm': 'farm', 'rudny': 'outpost', 'camp': 'camp', 'kordon': 'garrison', 'tishina': 'prison'}
KIND = {'ore_fe': 'ore', 'ore_ti': 'ore', 'ore_cu': 'ore', 'ore_li': 'ore', 'water': 'water', 'food': 'food', 'metal': 'metal', 'alloy': 'metal', 'parts': 'metal', 'cells': 'metal', 'modules': 'metal', 'ammo': 'metal', 'meds': 'food', 'wares': 'metal'}
KC = {'ore': ((240, 140, 70), 'руда и соль'), 'water': ((90, 180, 245), 'вода'), 'food': ((130, 214, 130), 'еда'), 'metal': ((226, 222, 210), 'металл и детали')}


def loads():
    """Tonnes a day on every road, both ways together, by the shortest way."""
    run, world = json.load(open(RUN, encoding='utf8')), json.load(open(WORLD, encoding='utf8'))
    G = {}
    for r in world['roads']['list']:
        G.setdefault(r['a'], {})[r['b']] = r['km'][0]
        G.setdefault(r['b'], {})[r['a']] = r['km'][0]
    out = {}
    for x in run['flow']:
        if x['a'] not in G or x['b'] not in G or not set(x['by']) & {'truck', 'oboz', 'tank'}:
            continue
        best = {x['a']: (0, [x['a']])}
        todo = [x['a']]
        while todo:
            todo.sort(key=lambda q: best[q][0])
            q = todo.pop(0)
            for n, km in G[q].items():
                v = best[q][0] + km
                if n not in best or v < best[n][0]:
                    best[n] = (v, best[q][1] + [n])
                    todo.append(n)
        for a, b in zip(best[x['b']][1], best[x['b']][1][1:]):
            k = tuple(sorted((a, b)))
            out.setdefault(k, {}).setdefault(KIND[x['good']], 0)
            out[k][KIND[x['good']]] += x['t_day']
    return out


def base():
    im, d = new(84 + 1080 + 60 + 258 + 168 + 60 + 740 + 10, '4. Вся база', 'одиннадцать мест на 10 × 7 километров; значки намного больше настоящих', 260)
    im.paste(pic('series-base', 1920), (0, 84))
    M = json.load(open(os.path.join(OUT, 'marks-series-base.json')))
    px = lambda k: (M[k][0] * 1920, (1 - M[k][1]) * 1080)
    calls(d, px, (('settlement', 1, 760, 30, '«Купол», 240 человек', 'первый дом и порт: всё сходится сюда'), ('icework', 1, 1430, 30, '«Ледник», 18', 'вода: 1 300 тонн в сутки'), ('prison', 1, 40, 250, '«Тишина», 34', 'старый ствол, теперь каторга'),
                  ('farm', 3, 240, 90, 'Оранжереи, 20', 'еда и половина всей воды'), ('hub', 3, 1230, 210, '«Перевал», 60', 'склад на развилке'), ('smelter', 2, 30, 520, '«Горн», 24', '%s тонн руды в сутки' % f"{round(sum(x['t_day'] for x in json.load(open(RUN, encoding='utf8'))['flow'] if x['b'] == 'gorn' and x['good'].startswith('ore')), -1):,.0f}".replace(',', ' ')), ('works', 2, 1330, 440, '«Север», 30', 'детали: %s тонн в сутки' % round(sum(x['t_day'] for x in json.load(open(RUN, encoding='utf8'))['flow'] if x['a'] == 'sever' and x['good'] == 'parts'))),
                  ('garrison', 2, 1130, 610, '«Кордон», 26', 'отбивает рудник'), ('camp', 4, 1500, 330, '«Семь ветров», 11', 'соль для коробок «Ток»'), ('raiders', 4, 1420, 740, '«Ржавая», 12', 'сюда уходит краденое'), ('outpost', 2, 30, 640, '«Рудный-7»', 'с дороги видно 14 человек, всего 144'),
                  ('mine_town', 1, 1000, 830, 'Лист 3: город под рудником', 'глубина увеличена, как и значки')), 84)
    r5 = next(r for r in json.load(open(os.path.join(OUT, '..', 'data', 'mvp-region.json'), encoding='utf8'))['roads'] if r['id'] == 'r5')['pts']
    a5, b5 = r5[len(r5) // 2 - 1], r5[len(r5) // 2]
    P = eye((-34, -196, 92), (3, -33, -16.5), 184, 1920, 1080)
    calls(d, P, ((((a5[0] + b5[0]) * .005, -(a5[1] + b5[1]) * .005, .5), 2, 30, 760, 'Рудная дорога', 'лист 2: здесь ходит «Обоз»'),), 84)
    y = 84 + 1080 + 10
    d.text((30, y), 'Как росла база', font=f(28, True), fill=INK)
    d.text((260, y + 9), 'эти четыре очереди Лёша принял 25 декабря', font=f(19), fill=GREY)
    y += 48
    w = 460
    for i, (v, st, name, t, left) in enumerate((
            ('base1', 1, '1. Первые', 'Пришли за рудой: два ствола и лёд. Тропы напрямик, вещи штучные.', 'Прямую тропу к воде бросили, теперь лишний километр.'),
            ('base2', 2, '2. Война', 'Нужен металл, и сразу. «Горн» ставят между старым стволом и новым рудником.', 'Рудную клали наспех: она уже главных, а везёт почти столько же.'),
            ('base3', 3, '3. Мир', 'Торговля. Широкие дороги ведут к «Перевалу» и в порт.', 'Рудную не трогали: работает, и ладно.'),
            ('base', 4, '4. Сейчас', 'Старатели, налёты, заплаты. Дороги кладут там, где разбило.', 'Охраны одна застава на тридцать пять километров.'))):
        cell(im, d, 30 + i * (w + 9), y, w, 258 + 154, pic('series-' + v, w), st, name, '', t, left)
    y += 258 + 168
    d.text((30, y), 'Что по ней едет', font=f(28, True), fill=INK)
    d.text((280, y + 9), 'тонн в сутки в обе стороны, по модели мира; чем толще, тем больше', font=f(19), fill=GREY)
    y += 48
    a = pic('series-base', 1920).point(lambda v: int(v * .34 + 8)).crop((0, 60, 1920, 800))
    im.paste(a, (0, y))
    ROADS = {r['id']: r for r in json.load(open(os.path.join(OUT, '..', 'data', 'mvp-region.json'), encoding='utf8'))['roads']}
    P = eye((-34, -196, 92), (3, -33, -16.5), 184, 1920, 1080)
    NAME = {v: k for k, v in PLACE.items()}
    L = loads()
    tags = []
    for r in ROADS.values():
        k = tuple(sorted((NAME.get(r['a'], r['a']), NAME.get(r['b'], r['b']))))
        if k not in L:
            continue
        pts = [P((q[0] * .01, -q[1] * .01, .3)) for q in r['pts']]
        pts[0], pts[-1] = [P((*[c * .01 * s for c, s in zip(NODE[q], (1, -1))], .3)) for q in (r['a'], r['b'])]
        pts = [(x, yy - 60 + y) for x, yy in pts]
        load = [q for q in sorted(L[k].items(), key=lambda q: -q[1]) if q[1] >= 3]
        if not load:
            continue
        wide = {g: max(2, v / 60) for g, v in load}
        off = -sum(wide.values()) / 2
        for g, v in load:
            q = off + wide[g] / 2
            off += wide[g]
            line = []
            for i, (px_, py_) in enumerate(pts):
                a_, b_ = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
                L_ = math.hypot(b_[0] - a_[0], b_[1] - a_[1]) or 1
                line.append((px_ - (b_[1] - a_[1]) / L_ * q, py_ + (b_[0] - a_[0]) / L_ * q))
            d.line(line, fill=KC[g][0], width=max(2, round(wide[g])), joint='curve')
        seg = [math.dist(a_, b_) for a_, b_ in zip(pts, pts[1:])]      # the number stands in the middle of the way
        go, m = sum(seg) / 2, pts[0]
        for (a_, b_), s_ in zip(zip(pts, pts[1:]), seg):
            if go <= s_:
                m = (a_[0] + (b_[0] - a_[0]) * go / s_, a_[1] + (b_[1] - a_[1]) * go / s_)
                break
            go -= s_
        tags.append((m, sum(L[k].values())))
    for (x, yy), v in tags:
        t = f'{round(v, -1) if v > 100 else round(v):,.0f}'.replace(',', ' ')
        w_ = d.textlength(t, font=f(19, True))
        d.rectangle([x - w_ / 2 - 6, yy - 13, x + w_ / 2 + 6, yy + 13], fill=BACK)
        d.text((x, yy - 1), t, font=f(19, True), fill=INK, anchor='mm')
    for k, n in PLACE.items():
        x, yy = P((NODE[n][0] * .01, -NODE[n][1] * .01, .3))
        yy += y - 60
        t = {'kupol': '«Купол»', 'pereval': '«Перевал»', 'ice': '«Ледник»', 'gorn': '«Горн»', 'sever': '«Север»', 'farm': 'Оранжереи', 'rudny': '«Рудный-7»', 'camp': '«Семь ветров»', 'kordon': '«Кордон»', 'tishina': '«Тишина»'}[k]
        d.ellipse([x - 9, yy - 9, x + 9, yy + 9], fill=INK, outline=BACK, width=3)
        w_ = d.textlength(t, font=f(19, True))
        d.rectangle([x - w_ / 2 - 6, yy - 42, x + w_ / 2 + 6, yy - 16], fill=BACK)
        d.text((x, yy - 30), t, font=f(19, True), fill=INK, anchor='mm')
    for i, (c, t) in enumerate(KC.values()):
        d.rectangle([1560, y + 560 + i * 34, 1600, y + 574 + i * 34], fill=c)
        d.text((1614, y + 552 + i * 34), t, font=f(20), fill=SOFT)
    im.save(os.path.join(LOOK, 'series-4-base.jpg'), quality=90)
    return L


def link():
    im, d = new(84 + 1080 + 60 + 258 + 168 + 60 + 270 + 10, '5. База и «Архипелаг»', 'Луна радиусом 300 километров, пояс льда вокруг неё и станция в поясе; острова увеличены', 470)
    im.paste(pic('series-link', 1920), (0, 84))
    M = json.load(open(os.path.join(OUT, 'marks-series-link.json')))
    px = lambda k: (M[k][0] * 1920, (1 - M[k][1]) * 1080)
    run = json.load(open(RUN, encoding='utf8'))
    fl = {(x['a'], x['b'], x['good']): x['t_day'] for x in run['flow']}
    trips = {(t['ship'], t['a'], t['b']): t['per_day'] for t in run['trips']}
    up = sum(v for (a, b, g), v in fl.items() if (a, b) == ('kupol', 'arch'))
    down = trips['boat', 'arch', 'kupol']
    boats = trips['boat', 'kupol', 'arch']
    gate = sum(v for (a, b, g), v in fl.items() if (a, b) == ('kupol', 'gate'))
    sp = lambda v: f'{round(v):,}'.replace(',', ' ')
    calls(d, px, (('base', 2, 60, 330, 'База', 'лист 4: порт «Купола», три площадки'), ('station', 3, 1250, 900, '«Архипелаг»', '35 000 человек, десять связок по три острова на тросе'), ('up', (240, 160, 60), 330, 760, 'Вверх, %s рейса в сутки' % round(boats), '%s т деталей «Севера», %s т еды' % (sp(fl['kupol', 'arch', 'parts']), sp(fl['kupol', 'arch', 'food']))),
                  ('down', (90, 170, 245), 60, 560, 'Вниз, %s рейсов' % round(down), '%s т воды; ещё %s раза лодка идёт вниз пустой' % (sp(fl['arch', 'kupol', 'water']), round(boats - down))), ('water', (60, 140, 245), 1180, 40, 'Вода из пояса', '729 000 т в сутки: питьё «Ворот» и ход кораблей'),
                  ('metal', (214, 210, 200), 1340, 640, 'К «Воротам», %s рейсов' % round(trips['boat', 'kupol', 'gate']), '%s т металла, %s т еды, %s т титанового сплава' % tuple(sp(fl['kupol', 'gate', g]) for g in ('metal', 'food', 'alloy'))), ('ice', 0, 60, 900, 'Пояс', 'лёд и камень, от 560 до 660 км от середины Луны')), 84)
    y = 84 + 1080 + 10
    d.text((30, y), 'Как они нашли друг друга', font=f(28, True), fill=INK)
    d.text((420, y + 9), 'предложение: в лоре этой истории нет', font=f(19), fill=GREY)
    y += 48
    w = 460
    for i, (v, st, name, t, left) in enumerate((
            ('link1', 1, '1. Посадка', 'Корабль первых сел и больше не взлетел. Из его кормы сделали дома.', 'Обратной дороги нет в плане базы до сих пор.'),
            ('link2', 2, '2. Лодки', '«Горн» уже плавит. Титан для войны увозят лодками, семь тонн за рейс.', 'Лодка рассчитана на груз, поэтому людям в ней тесно.'),
            ('link3', 3, '3. Порт и острова', 'В «Куполе» три площадки. В поясе ставят первые связки: там лёд.', 'Острова не умеют чинить себя: детали делают внизу.'),
            ('link', 4, '4. Сейчас', 'Связок десять. Пояс даёт «Воротам» воду, база чинит пояс.', 'Встал рудник, через две недели это заметят на «Воротах».'))):
        cell(im, d, 30 + i * (w + 9), y, w, 258 + 154, pic('series-' + v, w), st, name, '', t, left)
    y += 258 + 168
    d.text((30, y), 'Зачем всё это', font=f(28, True), fill=INK)
    d.text((240, y + 9), 'цепочка от одного забоя до двух с половиной миллионов человек, тонн в сутки', font=f(19), fill=GREY)
    y += 48
    sever = os.path.join(here, '..', 'workshop-sever', 'sheet.jpg')
    row = ((pic('town-cut', None, (.13, .44, .87, .92)), '«Рудный-7»', '%s т железной руды' % sp(fl['rudny', 'gorn', 'ore_fe'])), (pic('series-base', None, (.36, .30, .52, .44)), '«Горн»', '%s т металла' % sp(sum(v for (a, b, g), v in fl.items() if a == 'gorn' and g == 'metal'))),
           (pic(os.path.abspath(sever), None, (.42, .06, .90, .30)), '«Север»', '%s т деталей' % sp(sum(v for (a, b, g), v in fl.items() if a == 'sever' and g == 'parts'))), (pic('series-base', None, (.38, .12, .58, .26)), 'Порт «Купола»', '%s т наверх, 4,5 минуты' % sp(up)),
           (pic('series-link', None, (.33, .50, .72, .78)), '«Архипелаг»', '729 000 т воды'), (None, '«Ворота»', '2 500 000 человек'))
    w = 300
    for i, (a, big, t) in enumerate(row):
        x = 30 + i * (w + 12)
        if a:
            k = max(w / a.width, 200 / a.height)
            a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
            im.paste(a.crop(((a.width - w) // 2, (a.height - 200) // 2, (a.width + w) // 2, (a.height + 200) // 2)), (x, y))
        else:
            d.rectangle([x, y, x + w, y + 200], fill=(26, 30, 35))
            for j in range(9):
                for q in range(16):
                    if (j * 7 + q * 5) % 11 < 8:
                        d.rectangle([x + 22 + q * 16, y + 28 + j * 17, x + 27 + q * 16, y + 33 + j * 17], fill=(255, 214, 150) if (j + q) % 3 else (150, 190, 240))
        if i:
            d.polygon([(x - 18, y + 88), (x - 18, y + 112), (x + 4, y + 100)], fill=INK)
        d.text((x, y + 206), big, font=f(23, True), fill=INK)
        d.text((x, y + 236), t, font=f(18), fill=GREY)
    im.save(os.path.join(LOOK, 'series-5-link.jpg'), quality=90)


NODE = {n['id']: n['pos'] for n in json.load(open(os.path.join(OUT, '..', 'data', 'mvp-region.json'), encoding='utf8'))['nodes']}
for k in WHAT:
    globals()[k]()
if 'base' in WHAT:
    for k, v in sorted(loads().items(), key=lambda q: -sum(q[1].values())):
        print(k, {g: round(t) for g, t in v.items()})
