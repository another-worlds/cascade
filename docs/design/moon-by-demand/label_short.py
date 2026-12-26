"""The sheet of a working that opens and falls in by itself: five steps of the same cut.

    python label_short.py FRAMES_DIR LOOK_DIR      (caves-short1 … short5 .jpg, made by caves.py)
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT, LOOK = sys.argv[1], sys.argv[2]
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
INK, GREY, BACK = (240, 240, 236), (196, 199, 198), (18, 20, 23)
STEPS = (
    ('1. Знак', (236, 236, 230), 'минуты', ('Блок скалы тронулся. Дрожь в', 'подошвах, на стене белая черта.'), 'Пойти на звук или мимо'),
    ('2. Открылась', (90, 214, 190), 'сразу', ('Щель шире плеч, край острый.', 'Внутри то, чего нет в зале.'), 'Поставить маяк, позвать своих'),
    ('3. Держит', (134, 200, 110), 'от двух часов до двух суток', ('Стойки с датчиком. Каждая даёт', 'время и стоит денег.'), 'Рубить и выносить'),
    ('4. Предупреждает', (236, 154, 44), 'не меньше минуты', ('Стойки гнутся, лампы янтарные,', 'мелкий камень катится к выходу.'), 'Бросить ящик и уйти'),
    ('5. Закрылась', (206, 88, 78), 'пока не откопают', ('Пустоты больше нет. Ящик остался', 'под камнем, маяк стоит.'), 'Слушать, стучат ли'),
)
W, H, cw, ch = 1920, 1130, 626, 352
im = Image.new('RGB', (W, H), BACK)
d = ImageDraw.Draw(im)
d.text((20, 12), 'Выработка-однодневка', font=f(34, True), fill=INK)
d.text((440, 25), 'почему в скале открывается то, чего вчера не было, и сколько у тебя времени', font=f(21), fill=GREY)
for i, (name, c, how_long, lines, do) in enumerate(STEPS):
    x, y = 12 + (i % 3) * (cw + 9), 74 + (i // 3) * 530
    im.paste(Image.open(os.path.join(OUT, 'caves-short%d.jpg' % (i + 1))).convert('RGB').resize((cw, ch), Image.LANCZOS), (x, y))
    d.rectangle([x, y, x + 8, y + ch + 158], fill=c)
    d.text((x + 22, y + ch + 6), name, font=f(27, True), fill=INK)
    d.text((x + cw - 6, y + ch + 14), how_long, font=f(19), fill=c, anchor='ra')
    for j, t in enumerate(lines):
        d.text((x + 22, y + ch + 48 + j * 27), t, font=f(20), fill=GREY)
    d.text((x + 22, y + ch + 112), do, font=f(21, True), fill=c)
x, y = 12 + 2 * (cw + 9), 604
d.rectangle([x, y, x + 8, y + ch + 158], fill=(92, 150, 224))
d.text((x + 24, y + 2), 'Почему это не лотерея', font=f(27, True), fill=INK)
for j, (a, b) in enumerate((('Причина рядом.', ('Главный зал снимает 1 275 тонн в сутки,', 'и блоки вокруг остаются без опоры.')), ('Место можно вычислить.', ('Где сегодня рубили и где мало столбов,', 'там завтра откроется.')),
                            ('Срок решён заранее.', ('Его не видно, но он не меняется от того,', 'что ты смотришь.')), ('У заработка есть цена.', ('Чем больше выносят, тем слабее столбы', 'и тем ближе обвал в зале.')))):
    yy = y + 54 + j * 112
    d.text((x + 24, yy), a, font=f(22, True), fill=INK)
    for q, t in enumerate(b):
        d.text((x + 24, yy + 32 + q * 27), t, font=f(20), fill=GREY)
im.save(os.path.join(LOOK, 'short-lived.jpg'), quality=90)
