"""Write the names on the rifle taken apart.

    python label_arms.py FRAMES_DIR LOOK_DIR       (arms-apart.jpg and its marks, made by arms.py)
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT, LOOK = sys.argv[1], sys.argv[2]
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
MOVES, STAYS, HOT = (236, 130, 50), (196, 200, 200), (206, 88, 78)
CALLS = (
    ('sight', STAYS, 820, 60, 'Прицел', 'рамка на двух ногах, прорезь сверху'),
    ('bolt', MOVES, 1000, 250, 'Затвор', 'рукоятка под палец перчатки'),
    ('body', STAYS, 50, 400, 'Корпус', 'номер на табличке, а не наклейка'),
    ('stock', MOVES, 50, 880, 'Приклад', 'шесть рисок: каждый ставит свою'),
    ('ring', MOVES, 1010, 420, 'Кольцо ствола', 'четверть оборота, как на узлах «Вола»'),
    ('barrel', HOT, 1430, 470, 'Ствол', 'снимается целиком, жжёт'),
    ('brake', STAYS, 1560, 840, 'Тормоз', 'без него на Луне стрелок опрокинется'),
    ('hold', STAYS, 1180, 900, 'Цевьё', 'всегда холодное'),
    ('safety', MOVES, 50, 1000, 'Предохранитель', 'красный сектор виден товарищу'),
    ('trigger', MOVES, 400, 1110, 'Спуск', 'жмут всей кистью'),
    ('magazine', MOVES, 880, 1100, 'Магазин', 'пустеет снизу, это видно в окно'),
)
im = Image.open(os.path.join(OUT, 'arms-apart.jpg')).convert('RGB').resize((1920, 1200), Image.LANCZOS)
M = json.load(open(os.path.join(OUT, 'marks-arms-apart.json')))
d = ImageDraw.Draw(im)
todo = []
for key, c, x, y, a, b in CALLS:
    X, Y = M[key][0] * 1920, (1 - M[key][1]) * 1200
    w = max(d.textlength(a, f(24, True)), d.textlength(b, f(19)))
    x = min(x, 1902 - w)
    cx = x - 14 if X < x else x + w + 14 if X > x + w else X
    cy = y + 28 if not x <= X <= x + w else (y - 4 if Y < y else y + 60)
    d.line([(cx, cy), (X, Y)], fill=(235, 235, 230), width=2)
    d.ellipse([X - 5, Y - 5, X + 5, Y + 5], fill=c, outline=(255, 255, 255), width=2)
    todo.append((c, x, y, w, a, b))
for c, x, y, w, a, b in todo:
    d.rectangle([x - 14, y - 4, x + w + 14, y + 60], fill=(18, 20, 23))
    d.rectangle([x - 14, y - 4, x - 7, y + 60], fill=c)
    d.text((x, y - 1), a, font=f(24, True), fill=(240, 240, 236))
    d.text((x, y + 30), b, font=f(19), fill=(190, 192, 192))
for i, (c, t) in enumerate(((MOVES, 'двигается рукой'), (HOT, 'не берут голой рукой'), (STAYS, 'стоит на месте'))):
    d.rectangle([40, 40 + i * 34, 60, 60 + i * 34], fill=c)
    d.text((72, 34 + i * 34), t, font=f(21), fill=(226, 228, 226))
im.save(os.path.join(LOOK, 'arms-apart.jpg'), quality=90)
