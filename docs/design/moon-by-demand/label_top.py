"""The names on the scheme of the grown yard, the sheet of outlines, and the hall of the town before and after.

    python label_top.py FRAMES_DIR LOOK_DIR [map shape pair]
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT, LOOK, WHAT = sys.argv[1], sys.argv[2], sys.argv[3:] or ['map', 'shape', 'pair']
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
C = {1: (206, 88, 78), 2: (134, 172, 100), 3: (164, 124, 224), 4: (92, 150, 224), 5: (236, 154, 44)}
S = {1: '1. Дыра', 2: '2. Ствол', 3: '3. Воздух', 4: '4. Город', 5: '5. Осада'}
INK, GREY, BACK = (240, 240, 236), (190, 192, 192), (18, 20, 23)
MAP = (
    ('disc', 4, 1290, 60, 'Диск «Подвес»', 'вход в город: люди и одна машина'), ('hall', 4, 1545, 150, 'Зал ожидания', 'тёплые капсулы с окном на Диск'), ('stable', 4, 1545, 300, 'Стойло', '«Волы», ток, смена узлов'),
    ('lane', 4, 1545, 396, 'Аллея', 'от дороги прямо к Диску'), ('gate', 5, 1545, 640, 'Перевал', 'пост и имя рудника над дорогой'), ('vein', 1, 1545, 740, 'Выход жилы', 'с него всё началось'),
    ('docks', 4, 1290, 900, 'Доки', '«Обоз» грузится здесь'), ('pad1', 1, 900, 960, 'Площадка 1', 'сюда садились старатели'), ('yard', 2, 520, 960, 'Старый двор', 'стоит, где стоял'),
    ('empties', 4, 60, 900, 'Порожняк', 'пустые ящики и кран'), ('post_sw', 5, 60, 1000, 'Пост 3', 'видит баки и порожняк'), ('tanks', 2, 60, 800, 'Баки', 'топливо лодок войны'),
    ('fins', 3, 60, 300, 'Крыло', 'сбрасывает тепло города в небо'), ('post_nw', 5, 60, 60, 'Пост 2', 'видит площадки и Крыло'), ('watch', 2, 330, 60, 'Ряд смены', 'капсулы, которые не спустили'),
    ('pad_1', 4, 330, 160, 'Площадка 2', 'еда и почта'), ('head', 2, 700, 60, 'Копёр', 'руда вверх, забойщики вниз'), ('pad_2', 4, 985, 60, 'Площадка 3', 'для врача, держат пустой'),
)


def plate(d, st, x, y, a, b):
    w = max(d.textlength(a, f(23, True)), d.textlength(b, f(18)))
    d.rectangle([x - 14, y - 4, x + w + 14, y + 56], fill=BACK)
    d.rectangle([x - 14, y - 4, x - 7, y + 56], fill=C[st])
    d.text((x, y - 2), a, font=f(23, True), fill=INK)
    d.text((x, y + 28), b, font=f(18), fill=GREY)


if 'map' in WHAT:
    im = Image.open(os.path.join(OUT, 'rudny-topmap.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS)
    M = json.load(open(os.path.join(OUT, 'marks-rudny-topmap.json')))
    d = ImageDraw.Draw(im)
    for k, st, x, y, a, b in MAP:
        X, Y = M[k][0] * 1920, (1 - M[k][1]) * 1080
        w = max(d.textlength(a, f(23, True)), d.textlength(b, f(18)))
        x = min(x, 1902 - w)
        cx = x - 14 if X < x else x + w + 14 if X > x + w else X
        cy = y + 26 if not x <= X <= x + w else (y - 4 if Y < y else y + 56)
        d.line([(cx, cy), (X, Y)], fill=(235, 235, 230), width=2)
        d.ellipse([X - 5, Y - 5, X + 5, Y + 5], fill=C[st], outline=(255, 255, 255), width=2)
    for k, st, x, y, a, b in MAP:
        plate(d, st, min(x, 1902 - max(d.textlength(a, f(23, True)), d.textlength(b, f(18)))), y, a, b)
    for i in range(1, 6):
        d.rectangle([700 + i * 0, 0, 700, 0], fill=C[i])
        d.rectangle([1640, 880 + i * 33, 1660, 900 + i * 33], fill=C[i])
        d.text((1670, 873 + i * 33), S[i], font=f(23, True), fill=INK)
    im.save(os.path.join(LOOK, 'rudny-top-stages.jpg'), quality=90)
if 'shape' in WHAT:
    a = Image.open(os.path.join(OUT, 'old', 'rudny-shape.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS)
    b = Image.open(os.path.join(OUT, 'rudny-shape.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS)
    im = Image.new('RGB', (1920, 1000), a.getpixel((5, 5)))
    im.paste(a.crop((120, 340, 820, 600)), (90, 150))
    im.paste(b.crop((120, 340, 880, 600)), (90, 590))
    im.paste(b.crop((980, 90, 1760, 1080)).resize((780, 990), Image.LANCZOS), (1000, 5))
    d = ImageDraw.Draw(im)
    for x, y, t, u in ((110, 60, 'Было: дом из реек', 'по силуэту это сарай: деталями не поможешь'), (110, 500, 'Стало: капсула из двух половин', 'срез, как у кабины «Обоза», и стеклянный нос'), (1180, 850, 'Вход: Диск', 'восемь лап, барабан, лепестки')):
        d.text((x, y), t, font=f(34, True), fill=(20, 22, 24))
        d.text((x, y + 44), u, font=f(22), fill=(60, 64, 66))
    im.save(os.path.join(LOOK, 'rudny-shapes.jpg'), quality=90)
if 'pair' in WHAT:
    a = Image.open(os.path.join(LOOK, 'town-hall-first.jpg')).convert('RGB')
    b = Image.open(os.path.join(LOOK, 'town-hall.jpg')).convert('RGB')
    im = Image.new('RGB', (1920, 590), BACK)
    d = ImageDraw.Draw(im)
    for i, (p, t, u) in enumerate(((a, 'Было, 02:47', '«вполне может быть пещера из 19 века»'), (b, 'Стало', 'то же место, тот же план, те же люди'))):
        im.paste(p.resize((955, 537), Image.LANCZOS), (i * 965, 53))
        d.text((i * 965 + 14, 6), t, font=f(28, True), fill=INK)
        d.text((i * 965 + 220, 13), u, font=f(21), fill=GREY)
    im.save(os.path.join(LOOK, 'town-hall-pair.jpg'), quality=90)
