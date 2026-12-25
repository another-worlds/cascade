"""Write the names of the modules on the pictures of xray.py: the colour of a plate is the system it belongs to.

    python label_modules.py OUT_DIR     (x-*.jpg and marks-x-*.json)
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

from modules import MODULES, SYSTEMS

OUT = sys.argv[1]
f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
RGB = {'power': (242, 122, 40), 'order': (240, 205, 40), 'air': (110, 220, 240), 'water': (60, 120, 245), 'waste': (150, 104, 56), 'heat': (240, 62, 48), 'drive': (168, 86, 230), 'life': (214, 210, 196), None: (120, 132, 140), 'ore': (196, 104, 60), 'metal': (120, 180, 250), 'slag': (255, 130, 30)}
# picture: key, where its plate stands, short name (None: from the list), what is said under it
SHEETS = {
    'haul': (('fins', 30, 60, 'радиаторы', 'плоские, на крыше'), ('brain', 330, 40, 'бортовой блок', 'второй держит запас'), ('cooler', 330, 140, 'насос тепла', 'меняет один человек'), ('bus', 650, 40, 'шина тока', 'идёт по хребту'),
             ('scrub', 650, 140, 'очистка воздуха', 'меняют изнутри'), ('bed', 960, 140, 'койка', 'под ней люк'), ('eyes', 1130, 40, 'глаза и ухо', 'снимают с крыши'), ('galley', 1400, 150, 'кухня', 'одним куском'),
             ('battery', 30, 300, 'батарея', 'выкатывает один человек'), ('thread', 30, 900, 'нить', 'ток и приказы звеньям'), ('drive', 340, 900, 'блок тяги', 'по одному на тележку'), ('water', 340, 990, 'вода', 'два бака врозь'),
             ('waste', 640, 990, 'сток', 'снимают снизу'), ('oxygen', 930, 900, 'баллоны', 'хватит и двух'), ('wheel', 930, 990, 'мотор в колесе', 'двое и домкрат'), ('steer', 1250, 900, 'привод поворота', 'меняет один человек'),
             ('lockpump', 1560, 880, 'насос шлюза', 'и щётки от пыли'), ('loop', 1560, 780, 'вода по кругу', 'под душевой')),
    'post': (('p_oxygen', 30, 180, 'баллоны', 'хватит и одного'), ('p_bus', 30, 300, 'щит', 'ток с дороги'), ('p_tools', 30, 440, 'кладовая дороги', 'вставки, нить'), ('p_battery', 30, 620, 'батарея', 'та же, что в «Обозе»'), ('p_waste', 30, 860, 'сток', 'снимают снизу'),
             ('p_heat', 620, 60, 'радиаторы', 'тепло уходит в небо'), ('p_scrub', 1000, 40, 'очистка воздуха', 'та же, что в «Обозе»'), ('p_radio', 1390, 60, 'радио', 'порт и дорога'), ('p_room', 1680, 600, 'комната', 'целой ячейкой'),
             ('p_lock', 760, 960, 'насос шлюза', 'бережёт воздух'), ('p_water', 1400, 960, 'вода', 'два бака врозь')),
    'haul-apart': (('big_block', 30, 180, 'блок двигателя', 'снимают краном', None), ('battery', 30, 660, 'батарея', 'один человек'), ('brain', 30, 770, 'бортовой блок', 'один человек'), ('water', 30, 880, 'вода', 'двое, снизу'), ('oxygen', 340, 960, 'баллоны', 'один человек'),
                   ('waste', 640, 960, 'сток', 'двое, снизу'), ('wheel', 950, 960, 'мотор в колесе', 'двое и домкрат'), ('big_bogie', 1250, 930, 'тележка', 'своя тяга, свои тормоза', None), ('big_spine', 1180, 60, 'хребет', 'ток, приказы, подвес', None),
                   ('big_room', 1500, 210, 'жилая секция', 'из формы барабана', None), ('big_lock', 1600, 400, 'шлюз', 'дверь, щётки, насос', None), ('big_bridge', 1600, 900, 'кабина', 'два кресла', None)),
    'post-apart': (('big_ring', 30, 200, 'переходник', 'к корме первых', None), ('p_scrub', 30, 430, 'очистка воздуха', 'один человек'), ('p_bus', 30, 530, 'щит', 'мастер'), ('p_battery', 30, 640, 'батарея', 'один человек'), ('p_waste', 30, 820, 'сток', 'двое, снизу'),
                   ('big_way', 330, 960, 'вход со шлюзом', 'краном', None), ('big_store', 330, 60, 'кладовая дороги', 'ячейка 3', None), ('big_roof', 660, 40, 'воздух и тепло', 'с крыши', None), ('big_radio', 1390, 60, 'радио', 'один человек', None),
                   ('big_hall', 1500, 230, 'прихожая', 'ячейка 2', None), ('big_room', 1560, 390, 'комната', 'ячейка 1', None), ('big_window', 1620, 620, 'окно со ставнями', 'краном', None), ('p_water', 1400, 960, 'вода', 'двое, снизу'), ('big_legs', 1000, 960, 'опоры', 'сами держат ровно', None)),
    'ox': (('o_cargo', 420, 200, 'ящики', 'кран или погрузчик'), ('o_battery', 860, 110, 'батарейный отсек', 'открыть 4 секунды'), ('o_cooler', 1260, 110, 'радиатор', 'слева, открыть 4 секунды'), ('o_brain', 60, 860, 'бортовой блок', 'открыть 3,4 секунды'),
           ('o_wheel', 460, 900, 'мотор в колесе', 'открыть 3,5 секунды'), ('o_motor', 980, 900, 'блок тяги', 'слева, открыть 4 секунды'), ('o_steer', 1480, 880, 'тяга руля', 'открыть 4 секунды')),
    'gorn-flow': (('pit', 60, 900, 'руда, 94 тонны в час', 'состав каждые 18 минут', 'ore'), ('ore', 60, 330, 'галерея', 'руда идёт к печам', 'ore'), ('furn1', 330, 60, 'печь 1', 'железо', 'metal'), ('furn2', 660, 60, 'печь 2', 'титан', 'metal'),
                  ('out', 60, 500, 'металл, 49 тонн в час', 'уходит ящиками', 'metal'), ('heat', 1000, 60, 'жар', 'через крышу в небо', 'heat'), ('ladle', 1560, 200, 'ковш для шлака', 'держит его жидким', 'slag'), ('wheel', 700, 960, 'шлак, 45 тонн в час', 'льётся в формы', 'slag'),
                  ('line', 1180, 900, 'плиты, 29 в минуту', 'светятся 10 минут', 'slag'), ('arm', 1560, 900, 'на дороги округа', 'всё замостит за 54 дня', 'slag')),
}


def write(name, calls):
    own = name.startswith('gorn')
    im = Image.open(os.path.join(OUT, ('%s.jpg' if own else 'x-%s.jpg') % name)).convert('RGB')
    if im.width < 1920:
        im = im.resize((1920, 1080), Image.LANCZOS)
    M = json.load(open(os.path.join(OUT, ('marks-%s.json' if own else 'marks-x-%s.json') % name)))
    d = ImageDraw.Draw(im)
    apart = name.endswith('apart')
    plates = []
    for key, x, y, title, sub, *big in calls:
        px, py = M[key][0] * 1920, (1 - M[key][1]) * 1080
        if big:
            c, a = RGB[big[0]], title
        else:
            _, code, _, system, n, *_ = MODULES[key]
            c, a = RGB[system], '%s  %s%s' % (code, title, ' ×%d' % n if n > 1 else '')
        w = max(d.textlength(a, f(23, True)), d.textlength(sub, f(20)))
        cx = x - 14 if px < x else x + w + 14 if px > x + w else px
        cy = y + 30 if not x <= px <= x + w else (y - 4 if py < y else y + 62)
        d.line([(cx, cy), (px, py)], fill=(235, 235, 230) if not apart else (40, 46, 50), width=2)
        d.ellipse([px - 6, py - 6, px + 6, py + 6], fill=c, outline=(255, 255, 255), width=2)
        plates.append((x, y, w, a, sub, c))
    for x, y, w, a, sub, c in plates:
        d.rectangle([x - 14, y - 4, x + w + 14, y + 62], fill=(18, 20, 23))
        d.rectangle([x - 14, y - 4, x - 7, y + 62], fill=c)
        d.text((x, y), a, font=f(23, True), fill=(240, 240, 236))
        d.text((x, y + 30), sub, font=f(20), fill=(190, 192, 192))
    if not apart and not own:
        used = {MODULES[q[0]][3] for q in calls}
        for i, (k, (_, word)) in enumerate((k, v) for k, v in SYSTEMS.items() if k in used):
            y = 40 + i * 34
            d.rectangle([1740, y, 1760, y + 20], fill=RGB[k])
            d.text((1772, y - 7), word, font=f(23, True), fill=(230, 232, 232))
    im.save(os.path.join(OUT, ('%s-named.jpg' if own else 'x-%s-named.jpg') % name), quality=90)


for name, calls in SHEETS.items():
    if os.path.exists(os.path.join(OUT, 'x-%s.jpg' % name)) or os.path.exists(os.path.join(OUT, '%s.jpg' % name)):
        write(name, calls)
