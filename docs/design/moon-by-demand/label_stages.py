"""Write the names on the drawing of the post by stages.

    python label_stages.py OUT_DIR     (post-stages.jpg and marks.json made by make_post17.py)
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
im = Image.open(os.path.join(OUT, 'post-stages.jpg')).convert('RGB')
M = json.load(open(os.path.join(OUT, 'marks.json')))
M['stock'] = [.634, .337]     # the reel, the only one of the heap that the truck leaves in sight
W, H = im.size
d = ImageDraw.Draw(im)
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
C = {1: (190, 82, 72), 2: (126, 166, 92), 3: (92, 150, 214), 4: (232, 150, 40)}
S = {1: '1. Первые', 2: '2. Война', 3: '3. Мир', 4: '4. Сейчас'}
CALL = (
    ('barrel', 1, 560, 60, 'бочка разведчиков', 'теперь кладовая'),
    ('collar', 4, 1010, 44, 'переходник', 'старое к стандартному'),
    ('roof', 3, 1290, 150, 'радио, радиаторы, воздух', 'добавил «Перевал»'),
    ('shelter', 2, 1420, 290, 'военный модуль', 'укрытие на четверых'),
    ('net', 4, 1500, 430, 'навес и верстак', 'водители сделали сами'),
    ('crates', 4, 1560, 560, 'ящики для рудника', 'ждут своего «Вола»'),
    ('charge', 3, 1500, 790, 'зарядная стойка', 'ставили вместе с карманом'),
    ('stock', 4, 600, 545, 'плиты, катушка, вставки', 'чинит тот, кто остановился'),
    ('stump', 2, 60, 60, 'пень полевой мачты', 'срезали, кабель бросили'),
    ('pocket', 3, 60, 190, 'карман на 40 м', 'когда машин стало много'),
    ('slab', 2, 850, 985, 'военные плиты', 'клали наспех, просели'),
    ('tiles', 4, 60, 860, 'плиты из шлака', 'там, где гружёные разбили дорогу'),
)
for key, st, x, y, a, b in CALL:
    px, py = M[key][0] * W, (1 - M[key][1]) * H
    w = max(d.textlength(a, f(25, True)), d.textlength(b, f(21)))
    left = px > x + w
    d.line([(x + w + 14 if left else x - 14, y + 30), (px, py)], fill=(235, 235, 230), width=2)
    d.ellipse([px - 6, py - 6, px + 6, py + 6], fill=C[st], outline=(255, 255, 255), width=2)
    d.rectangle([x - 14, y - 4, x + w + 14, y + 64], fill=(18, 20, 23))
    d.rectangle([x - 14, y - 4, x - 7, y + 64], fill=C[st])
    d.text((x, y), a, font=f(25, True), fill=(240, 240, 236))
    d.text((x, y + 31), b, font=f(21), fill=(190, 192, 192))
x = 60
for st in S:
    d.rectangle([x, H - 48, x + 22, H - 26], fill=C[st])
    d.text((x + 32, H - 55), S[st], font=f(25, True), fill=(240, 240, 236))
    x += 190
im.save(os.path.join(OUT, 'post-stages-named.jpg'), quality=90)
