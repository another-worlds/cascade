"""Write the names on the drawings coloured by stages.

    python label_stages.py OUT_DIR     (post-stages.jpg, post-plan.jpg, study-cut.jpg and their marks, made by make_post17.py and study.py)
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
C = {1: (190, 82, 72), 2: (126, 166, 92), 3: (92, 150, 214), 4: (232, 150, 40)}
S = {1: '1. Первые', 2: '2. Война', 3: '3. Мир', 4: '4. Сейчас'}

# key, stage, where the plate stands, its two lines
POST = (
    ('barrel', 1, 540, 60, 'корма корабля первых', 'в ней ещё держится воздух'),
    ('collar', 4, 1010, 44, 'переходник', 'старое к стандартному'),
    ('roof', 3, 1290, 150, 'радио, радиаторы, воздух', 'добавил «Перевал»'),
    ('window', 2, 1420, 290, 'укрытие на четверых', 'спят, едят, снимают шлем'),
    ('pointer', 3, 540, 180, 'указатель', 'койка, воздух, вода, ток'),
    ('net', 4, 1500, 430, 'раскладная крыша, верстак', 'водители привезли сами'),
    ('crates', 4, 1560, 560, 'ящики для рудника', 'ждут своего «Вола»'),
    ('charge', 3, 1500, 790, 'зарядная стойка', 'ставили вместе с карманом'),
    ('stock', 4, 600, 545, 'плиты, катушка, вставки', 'чинит тот, кто остановился'),
    ('stump', 2, 60, 60, 'пень полевой мачты', 'срезали, кабель бросили'),
    ('pocket', 3, 60, 190, 'карман на 40 м', 'когда машин стало много'),
    ('slab', 2, 850, 985, 'военные плиты', 'клали наспех, просели'),
    ('tiles', 4, 60, 860, 'плиты из шлака', 'там, где гружёные разбили дорогу'),
)
TRAIN = (
    ('lamps', 3, 60, 70, 'огни и разъём', 'сюда цепляют ещё одно звено'),
    ('torn', 4, 640, 60, 'чужой барабан, рваный', 'взяли из военного состава вместо сгоревшего'),
    ('spine', 3, 1080, 330, 'хребет', 'на нём висит всё, по нему идёт ток'),
    ('fins', 3, 1240, 470, 'радиаторы', 'плоские, тепло уходит в небо'),
    ('mast', 3, 1560, 560, 'глаза', 'три камеры над дорогой'),
    ('cab', 3, 1540, 985, 'гондола', 'двое, стекло до самой земли'),
    ('plates', 4, 1090, 1000, 'щиты на шее', 'после налётов на Рудном спуске'),
    ('battery', 2, 760, 874, 'гнёзда стандарта', 'батареи и бортовой блок, как у всех'),
    ('shoe', 2, 714, 1000, 'колесо из башмаков', 'мотор в каждом, резины нет'),
    ('thread', 3, 60, 960, 'нить тока', 'перебили: хвост сам встаёт и зажигает янтарь'),
    ('bay', 2, 60, 640, 'блок тяги у каждого звена', 'своя батарея, свои тормоза'),
    ('pod', 3, 60, 820, 'барабан с рудой', 'люком вверх под погрузку, вниз над ямой'),
)

CUT = (
    ('bed', 4, 690, 110, 'койка', 'одна на двоих, спят по очереди'),
    ('air', 2, 1120, 30, 'очистка воздуха', 'показывает давление'),
    ('plant', 4, 1330, 122, 'лук и помидор', 'единственная зелень в рейсе'),
    ('galley', 3, 1500, 216, 'кухня', 'вода, печка, всё пристёгнуто'),
    ('lock', 2, 1560, 330, 'шлюз', 'щётки снимают пыль'),
    ('cab', 3, 1560, 860, 'кабина', 'один ведёт, второй спит'),
    ('ladder', 3, 1250, 950, 'лестница', 'складывается в дорогу'),
    ('wash', 2, 640, 960, 'душевая', 'сидят на колёсной арке'),
    ('tanks', 2, 300, 860, 'баки', 'вода, грязная вода, воздух'),
    ('table', 3, 60, 740, 'стол у окна', 'едят, чинят, смотрят, кто подъехал'),
    ('bays', 2, 60, 60, 'гнёзда стандарта', 'батареи и бортовой блок'),
)

GORN = (
    ('hall', 2, 60, 90, 'плавильный зал', 'стандарт войны, 75 на 47 метров'),
    ('roof', 3, 760, 40, 'радиаторы', 'жар печей уходит в небо'),
    ('gallery', 3, 60, 330, 'галерея', 'поднимает руду к печам'),
    ('board', 3, 60, 450, 'табло', 'кто сыплет, кто едет'),
    ('heap', 4, 60, 600, 'гора шлака', 'копилась годами, теперь убывает'),
    ('pit', 3, 60, 900, 'яма', 'барабан пустеет за 8 секунд'),
    ('train', 3, 420, 960, '«Обоз»', 'проходит, не останавливаясь'),
    ('tiles', 4, 830, 990, 'своя дорога', 'из своих же плит'),
    ('wheel', 4, 1180, 990, 'колесо с формами', '29 плит в минуту'),
    ('line', 4, 1560, 330, 'линия', 'светится 21 метр, 10 минут'),
    ('bed', 4, 1560, 450, 'короб', 'час под крышками, не то треснут'),
    ('old', 1, 1560, 990, 'первая печь', 'сопло корабля первых'),
    ('office', 3, 1560, 210, 'контора и шлюз', 'здесь работают 24 человека'),
)


def write(picture, marks, calls, out, own=None):
    im = Image.open(os.path.join(OUT, picture)).convert('RGB')
    M = json.load(open(os.path.join(OUT, marks)))
    M.update(own or {})
    W, H = im.size
    d = ImageDraw.Draw(im)
    f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
    plates = []
    for key, st, x, y, a, b in calls:
        px, py = M[key][0] * W, (1 - M[key][1]) * H
        w = max(d.textlength(a, f(25, True)), d.textlength(b, f(21)))
        cx = x - 14 if px < x else x + w + 14 if px > x + w else px
        cy = y + 30 if not x <= px <= x + w else (y - 4 if py < y else y + 64)
        d.line([(cx, cy), (px, py)], fill=(235, 235, 230), width=2)
        d.ellipse([px - 6, py - 6, px + 6, py + 6], fill=C[st], outline=(255, 255, 255), width=2)
        plates.append((st, x, y, w, a, b))
    for st, x, y, w, a, b in plates:
        d.rectangle([x - 14, y - 4, x + w + 14, y + 64], fill=(18, 20, 23))
        d.rectangle([x - 14, y - 4, x - 7, y + 64], fill=C[st])
        d.text((x, y), a, font=f(25, True), fill=(240, 240, 236))
        d.text((x, y + 31), b, font=f(21), fill=(190, 192, 192))
    x, y = (60, H - 48) if calls in (POST, GORN) else (1180, 40) if calls is TRAIN else (1340, H - 48)
    for st in (S if calls in (POST, GORN) else (2, 3, 4)):
        d.rectangle([x, y, x + 22, y + 22], fill=C[st])
        d.text((x + 32, y - 7), S[st], font=f(25, True), fill=(240, 240, 236))
        x += 190
    im.save(os.path.join(OUT, out), quality=90)


if os.path.exists(os.path.join(OUT, 'post-stages.jpg')):
    write('post-stages.jpg', 'marks.json', POST, 'post-stages-named.jpg', {'stock': [.634, .337]})   # the reel, the only one of the heap that the truck leaves in sight
if os.path.exists(os.path.join(OUT, 'post-plan.jpg')):
    write('post-plan.jpg', 'marks-plan.json', TRAIN, 'post-plan-named.jpg')
if os.path.exists(os.path.join(OUT, 'study-cut.jpg')):
    write('study-cut.jpg', 'marks-cut.json', CUT, 'haul-cut-named.jpg')
if os.path.exists(os.path.join(OUT, 'gorn-stages.jpg')):
    write('gorn-stages.jpg', 'marks-gorn-stages.json', GORN, 'gorn-stages-named.jpg')
