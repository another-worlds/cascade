"""The names on the cave «Пузырь» cut open.

    python label_bubble.py FRAMES_DIR LOOK_DIR      (caves-bubble_cut.jpg and marks-bubble.json, made by caves.py)
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT, LOOK = sys.argv[1], sys.argv[2]
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
INK, GREY, BACK, C = (240, 240, 236), (190, 192, 192), (18, 20, 23), (92, 150, 224)
CALLS = (
    ('up', 1130, 40, 'К «Инею»', 'клеть с кассетой уходит вверх', (92, 150, 224)), ('mast', 60, 90, 'Мачта', 'лифт внутри, свет в углах', C), ('pad', 1500, 190, 'Опора', 'давит в камень, лампа следит за ним', C),
    ('leg', 60, 210, 'Двенадцать ног', 'держат всё посередине: пола здесь нет', C), ('arm', 1500, 470, 'Рука', 'ставит кассету в мачту', C), ('wheel', 60, 420, 'Два кольца', 'по ним едут 24 места, у каждого номер', C),
    ('open', 1500, 640, 'Открытая кассета', 'кристаллы считают вдвоём', (90, 214, 190)), ('tent', 1500, 555, 'Палатка', 'здесь спит тот, кто сторожит', (236, 154, 44)), ('cable', 60, 560, 'Кабель', 'ток взят у «Сот», без спроса', (236, 154, 44)),
    ('sort', 1500, 860, 'Стол', 'сортируют под лиловой лампой', (90, 214, 190)), ('down', 60, 900, 'Из «Сот»', 'сани с тем, что откололи', (206, 88, 78)),
)
im = Image.open(os.path.join(OUT, 'caves-bubble_cut.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS)
M = json.load(open(os.path.join(OUT, 'marks-bubble.json')))
d = ImageDraw.Draw(im)
W = {}
for k, x, y, a, b, c in CALLS:
    X, Y = M[k][0] * 1920, (1 - M[k][1]) * 1080
    w = max(d.textlength(a, f(24, True)), d.textlength(b, f(19)))
    x = min(x, 1900 - w)
    W[k] = (x, w)
    cx = x - 14 if X < x else x + w + 14 if X > x + w else X
    cy = y + 28 if not x <= X <= x + w else (y - 4 if Y < y else y + 60)
    d.line([(cx, cy), (X, Y)], fill=(235, 235, 230), width=2)
    d.ellipse([X - 5, Y - 5, X + 5, Y + 5], fill=c, outline=(255, 255, 255), width=2)
for k, x, y, a, b, c in CALLS:
    x, w = W[k]
    d.rectangle([x - 14, y - 4, x + w + 14, y + 60], fill=BACK)
    d.rectangle([x - 14, y - 4, x - 7, y + 60], fill=c)
    d.text((x, y - 1), a, font=f(24, True), fill=INK)
    d.text((x, y + 30), b, font=f(19), fill=GREY)
d.text((60, 30), '«Пузырь»', font=f(34, True), fill=INK)
d.line([(1500, 1010), (1500 + 10 / 62 * 1920, 1010)], fill=INK, width=4)
d.text((1500 + 5 / 62 * 1920, 994), '10 метров', font=f(19), fill=INK, anchor='mm')
im.save(os.path.join(LOOK, 'bubble-cut.jpg'), quality=90)
