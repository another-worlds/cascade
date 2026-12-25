"""Write the names on the drawings of the town under the mine «Рудный-7».

    python label_town.py FRAMES_DIR LOOK_DIR [cut cast]     (town-cut.jpg, town-cast.jpg of town.py)
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

import town_data as D

OUT, LOOK, WHAT = sys.argv[1], sys.argv[2], sys.argv[3:] or ['cut', 'cast']
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
C = {0: (150, 156, 160), 1: (206, 88, 78), 2: (134, 172, 100), 3: (164, 124, 224), 4: (92, 150, 224), 5: (236, 154, 44), 6: (236, 236, 230)}
SHORT = {'shop': 'Лавка', 'bar': 'Бар', 'artel': 'Дом артели', 'bath': 'Баня', 'homes_1': 'Семейный ряд', 'homes_2': 'Нижний ряд', 'gauge': 'Давление', 'oxygen': 'Кислородный цех', 'suits': 'Скафандровая', 'lamps': 'Жетоны', 'bar_a': 'Казарма А', 'bar_b': 'Казарма Б'}
MID = D.YC + 6

# point, stage, place of the plate, its two lines
CUT = (
    ((8, 48, 30), 2, 60, 60, 'Копёр, 54 м', 'снизу руда, внутрь люди: одна дыра на всё'),
    ((30, 48, 7), 2, 1190, 200, 'Подъём', 'машинист слышит город по телефону'),
    ((8, 45, -11), 2, 60, 170, 'Труба без воздуха', 'скипы с рудой идут сквозь город, их видно в стекло'),
    ((57, 54, 1.6), 4, 1190, 310, 'Поле панелей', 'с дороги не видно, что под ним крышка'),
    ((79, 48, -6.7), 3, 1500, 60, 'Крышка', 'сводом вниз не вышло: воздух давит снизу'),
    ((75, 48, -21), 1, 1500, 170, 'Первый трос', 'по нему спустились старатели, он так и висит'),
    ((-62, 50, -37), 3, 60, 905, '«Иней»', 'сюда утекает дыхание города и замерзает'),
    ((113, 50, -36), 1, 1560, 905, '«Рёбра»', 'малая труба, дальше норы и дыра в небо'),
    ((66, 52, -30.4), 4, 1180, 985, 'Качели', 'на Луне одно качание длится семь с половиной секунд'),
    ((86, 54, -45), 1, 1560, 800, 'Обвал', 'острый щебень: поэтому дома и подвесили'),
    ((-14, 50, -47), 3, 330, 985, 'Дорога по дну', 'гудит и пылит, на полу никто не живёт'),
    ((20, 53, -35.2), 5, 700, 985, 'Осада достроила своё', 'убежище, оружейная, запас на месяц'),
)
CAST = (
    ((8, 48, 30), 2, 330, 40, 'Копёр', 'всё, что видно с дороги'),
    ((0, 26, -30), 1, 60, 150, '«Подвес», город', '150 метров, 144 человека, 60 килопаскалей'),
    ((74, 48, -6), 1, 1010, 40, 'Дыра', 'с неё всё началось; закрыта крышкой'),
    ((-84, 44, -44), 3, 60, 300, '«Иней»', 'дыхание города утекает и замерзает на стенах'),
    ((-128, 60, -98), 4, 60, 490, '«Пузырь»', 'газ в лаве надул шар; склад без хозяина'),
    ((-58, 30, -138), 2, 60, 700, '«Соты», железо', 'столбы держат кровлю, а в них лучшая руда'),
    ((134, 32, -52), 1, 1510, 300, '«Рёбра»', 'малая лавовая труба, базальтовые сосульки'),
    ((196, 54, -34), 5, 1510, 150, '«Колодец»', 'две недели солнца, две ночи; отсюда лезут «Ржавые»'),
    ((130, 74, -88), 1, 1510, 480, '«Норы», медь', 'лазы в рост человека, карты ни у кого нет'),
    ((46, 90, -104), 1, 1510, 590, '«Стекло»', 'удар расплавил камень: стены как чёрное зеркало'),
    ((46, 80, -178), 5, 1510, 760, '«Тихий зал»', 'завал первой осады, двери заварены'),
    ((92, 30, -232), 2, 1510, 900, '«Зеркала», титан', 'чёрные пластины ростом с человека'),
    ((8, 45, -205), 2, 330, 860, 'Ствол, 240 метров', 'четыре остановки, один подъём'),
)


def plate(d, st, x, y, a, b):
    w = max(d.textlength(a, f(24, True)), d.textlength(b, f(19)))
    if x + w + 14 > 1916:
        x = 1902 - w
    d.rectangle([x - 14, y - 4, x + w + 14, y + 60], fill=(18, 20, 23))
    d.rectangle([x - 14, y - 4, x - 7, y + 60], fill=C[st])
    d.text((x, y - 1), a, font=f(24, True), fill=(240, 240, 236))
    d.text((x, y + 30), b, font=f(19), fill=(190, 192, 192))
    return x, w


def legend(d, x, y, keys):
    for i, k in enumerate(keys):
        d.rectangle([x, y + i * 33, x + 20, y + 20 + i * 33], fill=C[k])
        d.text((x + 30, y - 7 + i * 33), '%d. %s' % (k, D.STAGES[k]), font=f(23, True), fill=(240, 240, 236))


def draw(name, calls, view):
    im = Image.open(os.path.join(OUT, 'town-%s.jpg' % name)).convert('RGB')
    if im.width < 1920:
        im = im.resize((1920, 1080), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for p, st, x, y, a, b in calls:
        X, Y = D.seen(view, p)
        w = max(d.textlength(a, f(24, True)), d.textlength(b, f(19)))
        x = min(x, 1902 - w)
        cx = x - 14 if X < x else x + w + 14 if X > x + w else X
        cy = y + 28 if not x <= X <= x + w else (y - 4 if Y < y else y + 60)
        d.line([(cx, cy), (X, Y)], fill=(235, 235, 230), width=2)
        d.ellipse([X - 5, Y - 5, X + 5, Y + 5], fill=C[st], outline=(255, 255, 255), width=2)
    for p, st, x, y, a, b in calls:
        plate(d, st, x, y, a, b)
    return im, d


if 'cut' in WHAT:
    im, d = draw('cut', CUT, 'cut')
    for key, st, x0, x1, z, row, h, nm, *_ in D.ROOMS:           # a small name over every room
        if key in ('lock_w', 'lock_e', 'stage'):
            continue
        base = D.low((x0 + x1) / 2) + .6 if z == 'F' else D.TIERS.get(z, z) if isinstance(z, str) else z
        X, Y = D.seen('cut', ((x0 + x1) / 2, MID, base + h + .35))
        t = SHORT.get(key, nm)
        w = d.textlength(t, font=f(15, True))
        d.rectangle([X - w / 2 - 5, Y - 21, X + w / 2 + 5, Y - 1], fill=(18, 20, 23))
        d.rectangle([X - w / 2 - 5, Y - 3, X + w / 2 + 5, Y - 1], fill=C[st])
        d.text((X, Y - 13), t, font=f(15, True), fill=(236, 236, 232), anchor='mm')
    for t, p in (('Западный замок', (-46, 48, -31.8)), ('Восточный замок', (95.6, 48, -30.2))):
        X, Y = D.seen('cut', p)
        w = d.textlength(t, font=f(15, True))
        d.rectangle([X - w / 2 - 5, Y - 21, X + w / 2 + 5, Y - 1], fill=(18, 20, 23))
        d.rectangle([X - w / 2 - 5, Y - 3, X + w / 2 + 5, Y - 1], fill=C[3])
        d.text((X, Y - 13), t, font=f(15, True), fill=(236, 236, 232), anchor='mm')
    X = 26                                                       # depths, and what the roof weighs
    for z0, z1, t in ((0, -5, '5 м грунта'), (-5, -14.4, '9,4 м камня')):
        a, b = D.seen('cut', (0, 48, z0))[1], D.seen('cut', (0, 48, z1))[1]
        d.line([(X, a + 2), (X, b - 2)], fill=(24, 26, 28), width=4)
        d.text((X + 14, (a + b) / 2), t, font=f(18, True), fill=(24, 26, 28), anchor='lm')
    legend(d, 760, 40, (1, 2, 3, 4, 5))
    im.save(os.path.join(LOOK, 'town-cut.jpg'), quality=90)
if 'cast' in WHAT:
    im, d = draw('cast', CAST, 'cast')
    legend(d, 60, 860, (1, 2, 3, 4, 5))
    a, b = D.seen('cast', (0, 60, -262)), D.seen('cast', (100, 60, -262))
    L = b[0] - a[0]
    d.line([(960, 1040), (960 + L, 1040)], fill=(236, 236, 230), width=4)
    d.text((960 + L / 2, 1024), '100 метров', font=f(19), fill=(236, 236, 230), anchor='mm')
    im.save(os.path.join(LOOK, 'town-cast.jpg'), quality=90)
