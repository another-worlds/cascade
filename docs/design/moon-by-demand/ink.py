"""What is written on things: the marks and the screens, from one table.

    python ink.py DIR            draws DIR/ink/*.png and DIR/ink/sizes.json for the Blender scripts (needs Pillow)
    python ink.py DIR --table    prints the table of marks for marks.md

A mark is the open passport of a thing (the language of the drawing): a situation, who stands near, what he must know. No reader, no
mark. Colours after ISO 3864: yellow with black is a danger, red is fire and what is forbidden, green is where it is safe, blue is
what one must do. Orange is high voltage. A screen says how things are now: what is well is dim, amber burns only at a fault.
"""
import json
import math
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFont

PX = 1500                    # pixels in a metre
Y, K_, W, RED, BLUE, GREEN, HV = (214, 158, 28), (20, 22, 25), (222, 219, 208), (176, 46, 28), (44, 100, 150), (58, 138, 92), (222, 108, 26)
FONT = 'C:/Windows/Fonts/bahnschrift.ttf'


def font(h, bold=True):
    f = ImageFont.truetype(FONT, max(8, int(h)))
    try:
        f.set_variation_by_name('Bold' if bold else 'SemiLight')
    except Exception:
        pass
    return f


def fit(d, t, h, wide, bold=True):
    """The font in which t is not wider than it may be."""
    f = font(h, bold)
    while d.textlength(t, font=f) > wide and h > 8:
        h *= .95
        f = font(h, bold)
    return f


# ---- signs without words

def icon(d, kind, cx, cy, s, c, back=None):
    """Drawn in a square of the side s round (cx, cy); y goes down."""
    P = lambda *q: [(cx + x * s, cy + y * s) for x, y in q]
    poly = lambda *q: d.polygon(P(*q), fill=c)
    line = lambda q, w: d.line(P(*q), fill=c, width=max(1, int(w * s)), joint='curve')
    dot = lambda x, y, r, f=c: d.ellipse([cx + (x - r) * s, cy + (y - r) * s, cx + (x + r) * s, cy + (y + r) * s], fill=f)
    rect = lambda x0, y0, x1, y1, f=c: d.rectangle([cx + x0 * s, cy + y0 * s, cx + x1 * s, cy + y1 * s], fill=f)

    def man(x, y, k, arms=True):
        dot(x, y - .36 * k, .09 * k)
        rect(x - .09 * k, y - .25 * k, x + .09 * k, y + .08 * k)
        rect(x - .085 * k, y + .08 * k, x - .015 * k, y + .42 * k)
        rect(x + .015 * k, y + .08 * k, x + .085 * k, y + .42 * k)
        if arms:
            line([(x - .13 * k, y - .22 * k), (x - .16 * k, y + .08 * k)], .055 * k)
            line([(x + .13 * k, y - .22 * k), (x + .16 * k, y + .08 * k)], .055 * k)
    if kind == 'bolt':
        poly((.12, -.45), (-.24, .06), (-.03, .06), (-.12, .45), (.24, -.06), (.03, -.06))
    elif kind == 'drop':
        poly((0, -.45), (.26, .06), (.26, .24), (.12, .40), (-.12, .40), (-.26, .24), (-.26, .06))
    elif kind == 'waste':
        poly((0, -.45), (.26, .06), (.26, .24), (.12, .40), (-.12, .40), (-.26, .24), (-.26, .06))
        line([(-.34, .38), (.34, -.34)], .09)
    elif kind == 'air':
        rect(-.18, -.16, .18, .44)
        rect(-.08, -.32, .08, -.18)
        rect(-.20, -.42, .20, -.33)
    elif kind == 'bed':
        rect(-.45, .16, .45, .26)
        rect(-.45, -.18, -.37, .40)
        rect(.37, .20, .45, .40)
        dot(-.24, .04, .10)
        rect(-.10, -.04, .42, .13)
    elif kind == 'hot':
        for x in (-.24, 0, .24):
            line([(x + .07 * math.sin(k * .9), .20 - k * .075) for k in range(8)], .075)
        rect(-.38, .28, .38, .38)
    elif kind == 'hand':          # a hand between two blocks that come together
        rect(-.45, -.42, .45, -.28)
        rect(-.45, .30, .45, .44)
        poly((-.45, -.06), (-.08, -.12), (.30, -.12), (.42, -.05), (.30, .01), (.06, .01), (.36, .06), (.34, .13), (-.06, .16), (-.45, .16))
    elif kind == 'between':       # a man between two cars
        rect(-.46, -.14, -.22, .30)
        rect(.22, -.14, .46, .30)
        dot(-.34, .36, .08)
        dot(.34, .36, .08)
        man(0, .02, .86, False)
    elif kind == 'nostep':
        poly((-.16, -.40), (.08, -.40), (.10, .02), (.36, .12), (.36, .26), (-.18, .26))
        line([(-.42, .42), (.42, -.42)], .10)
    elif kind == 'step':
        poly((-.16, -.40), (.08, -.40), (.10, .02), (.36, .12), (.36, .26), (-.18, .26))
        rect(-.36, .32, .42, .42)
    elif kind == 'jack':
        poly((0, -.34), (.40, .34), (-.40, .34))
    elif kind == 'turn':          # it rolls: a ring with an arrow
        d.arc([cx - .34 * s, cy - .34 * s, cx + .34 * s, cy + .34 * s], -60, 210, fill=c, width=int(.10 * s))
        poly((.06, -.48), (.36, -.30), (.05, -.12))
    elif kind == 'vacuum':        # a door, a man, the air goes out
        rect(-.46, -.42, -.36, .42)
        man(.18, .02, .84, False)
        for y in (-.22, .02, .26):
            line([(-.04, y), (-.26, y)], .05)
            poly((-.34, y), (-.22, y - .08), (-.22, y + .08))
    elif kind == 'one':
        man(0, .02, 1.0)
    elif kind == 'two':
        man(-.22, .02, .92)
        man(.22, .02, .92)
    elif kind == 'fire':
        poly((0, -.45), (.14, -.18), (.24, -.26), (.34, .10), (.20, .40), (-.20, .40), (-.34, .10), (-.22, -.12), (-.10, -.02))
    elif kind == 'saw':
        poly((-.45, .10), (.10, .10), (.10, .22), (-.45, .22))
        for k in range(5):
            poly((-.45 + k * .11, .22), (-.34 + k * .11, .22), (-.42 + k * .11, .32))
        poly((.10, -.06), (.44, -.06), (.44, .30), (.10, .30))
    elif kind == 'up':
        for x in (-.20, .20):
            poly((x, -.42), (x + .17, -.12), (x + .06, -.12), (x + .06, .30), (x - .06, .30), (x - .06, -.12), (x - .17, -.12))
        rect(-.42, .36, .42, .44)
    elif kind == 'shutter':
        rect(-.42, -.44, .42, -.30)
        poly((0, .02), (-.22, -.24), (.22, -.24))
        poly((-.42, .20), (.30, .20), (.42, .28), (.30, .36), (-.42, .36))
    elif kind == 'thread':
        for x in (-.24, .24):
            d.ellipse([cx + (x - .20) * s, cy - .20 * s, cx + (x + .20) * s, cy + .20 * s], outline=c, width=int(.08 * s))
        rect(-.46, .30, .46, .38)
    elif kind == 'plug':
        rect(-.20, -.10, .20, .22)
        rect(-.14, -.34, -.05, -.10)
        rect(.05, -.34, .14, -.10)
        rect(-.05, .22, .05, .45)
    elif kind == 'sharp':
        poly((-.44, .36), (-.30, -.20), (-.16, .16), (0, -.42), (.14, .12), (.30, -.24), (.44, .36))
    elif kind == 'dust':
        for x, y, r in ((-.28, -.2, .07), (.02, -.30, .05), (.26, -.14, .08), (-.12, .0, .06), (.16, .08, .05), (-.30, .14, .04)):
            dot(x, y, r)
        rect(-.42, .28, .42, .38)
    elif kind == 'cross':
        rect(-.13, -.40, .13, .40)
        rect(-.40, -.13, .40, .13)
    elif kind == 'mask':
        d.ellipse([cx - .30 * s, cy - .40 * s, cx + .30 * s, cy + .22 * s], outline=c, width=int(.09 * s))
        rect(-.12, .06, .12, .30)
        line([(0, .28), (.10, .42), (.36, .42)], .07)
    elif kind == 'belt':
        man(0, .02, 1.0, False)
        line([(-.30, -.20), (.30, .16)], .09)
    elif kind == 'height':
        rect(-.42, -.44, .42, -.36)
        rect(-.42, .36, .42, .44)
        line([(0, -.18), (0, .18)], .08)
        poly((0, -.34), (.13, -.12), (-.13, -.12))
        poly((0, .34), (.13, .12), (-.13, .12))
    elif kind == 'length':
        rect(-.46, -.30, -.38, .30)
        rect(.38, -.30, .46, .30)
        line([(-.18, 0), (.18, 0)], .08)
        poly((-.36, 0), (-.14, .13), (-.14, -.13))
        poly((.36, 0), (.14, .13), (.14, -.13))
    elif kind == 'walk':
        dot(.06, -.36, .09)
        line([(.04, -.24), (-.02, .06)], .13)
        line([(-.02, .06), (.18, .22), (.16, .44)], .085)
        line([(-.02, .06), (-.10, .26), (-.28, .42)], .085)
        line([(.02, -.18), (.24, -.02)], .065)
        line([(.0, -.18), (-.20, -.02)], .065)
    elif kind == 'deaf':          # an ear struck out: here one does not hear what comes
        d.arc([cx - .30 * s, cy - .42 * s, cx + .26 * s, cy + .16 * s], 150, 400, fill=c, width=int(.10 * s))
        line([(.20, .02), (.06, .22), (.04, .38), (-.12, .42)], .10)
        d.arc([cx - .14 * s, cy - .24 * s, cx + .12 * s, cy + .04 * s], 160, 380, fill=c, width=int(.07 * s))
        line([(-.42, .42), (.42, -.42)], .10)
    elif kind == 'fall':
        rect(-.46, .02, -.04, .12)
        rect(-.14, .02, -.04, .46)
        line([(.10, -.30), (.24, -.02)], .13)
        dot(.02, -.40, .085)
        line([(.24, -.02), (.10, .16)], .085)
        line([(.24, -.02), (.40, .14)], .085)
        line([(.14, -.22), (.38, -.30)], .065)
    elif kind == 'peak':          # the mark of «Перевал»: a way between two peaks
        poly((-.48, .32), (-.20, -.30), (-.02, .06), (-.14, .32))
        poly((.48, .32), (.20, -.30), (.06, .02), (.16, .32))
    elif kind == 'wrench':
        line([(-.28, .28), (.12, -.12)], .15)
        d.arc([cx - .02 * s, cy - .42 * s, cx + .42 * s, cy + .02 * s], 0, 270, fill=c, width=int(.12 * s))


# ---- the shapes of marks. Each returns a picture with a clear ground.

def blank(w, h):
    im = Image.new('RGBA', (max(4, int(w * PX)), max(4, int(h * PX))), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def stripes(w, h, a=Y, b=K_):
    im, d = blank(w, h)
    H = im.height
    d.rectangle([0, 0, im.width, H], fill=a)
    q = max(H * .9, .030 * PX)
    x = -H * 2
    while x < im.width + H:
        d.polygon([(x, H), (x + q, H), (x + q + H, 0), (x + H, 0)], fill=b)
        x += 2 * q
    return im


def dashes(w, h, c=W, on=.16, off=.10):
    im, d = blank(w, h)
    x = 0
    while x < w:
        d.rectangle([x * PX, 0, min(w, x + on) * PX, im.height], fill=c)
        x += on + off
    return im


def corners(w, h, words, small=''):
    """Break in here: four corners three inches long and one inch wide, letters an inch high."""
    im, d = blank(w, h)
    a, b = .076 * PX, .025 * PX
    X, Z = im.width, im.height
    for x in (0, 1):
        for z in (0, 1):
            x0, z0 = x * X, z * Z
            sx, sz = (1 if not x else -1), (1 if not z else -1)
            d.rectangle(sorted_box(x0, z0, x0 + sx * a, z0 + sz * b), fill=Y)
            d.rectangle(sorted_box(x0, z0, x0 + sx * b, z0 + sz * a), fill=Y)
    f = font(.030 * PX)
    n = len(words)
    for i, t in enumerate(words):
        d.text((X / 2, Z / 2 + (i - (n - 1) / 2) * .040 * PX - (.012 * PX if small else 0)), t, font=f, fill=Y, anchor='mm')
    if small:
        d.text((X / 2, Z / 2 + (n / 2) * .040 * PX + .010 * PX), small, font=font(.015 * PX, False), fill=Y, anchor='mm')
    return im


def sorted_box(x0, y0, x1, y1):
    return [min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)]


GROUND = {'warn': (Y, K_), 'fire': (RED, W), 'safe': (GREEN, W), 'must': (BLUE, W), 'volt': (HV, K_), 'plain': (None, K_), 'light': (None, W), 'black': (K_, W)}


def plate(w, h, kind, sign, title='', small=(), tall=False):
    """A sign and the words beside it (or below). warn is a yellow plate, plain is only paint."""
    im, d = blank(w, h)
    g, c = GROUND[kind]
    X, Z = im.width, im.height
    if g:
        q = min(X, Z) * .12
        d.polygon([(q, 0), (X - q, 0), (X, q), (X, Z - q), (X - q, Z), (q, Z), (0, Z - q), (0, q)], fill=g)
    if not title:
        icon(d, sign, X / 2, Z / 2, min(X, Z) * .80, c)
        return im
    if tall:
        s = min(X * .80, Z * .62)
        icon(d, sign, X / 2, s * .60, s * .92, c)
        x, y, wide = X / 2, s * 1.10, X * .92
        anchor = 'ma'
    else:
        s = Z * .92 if sign else 0
        if sign:
            icon(d, sign, s * .56, Z / 2, s * .84, c)
        x, y, wide = (s * 1.10 if sign else Z * .16), 0, X - s * 1.10 - Z * .14
        anchor = 'la'
    small = [small] if isinstance(small, str) else list(small)
    hT = (Z - y) * (.50 if small else .72) if not tall else (Z - y) * (.42 if small else .8)
    f = font(hT)
    while d.textlength(title, font=f) > wide and hT > 8:
        hT *= .95
        f = font(hT)
    hs = min(hT * .56, (Z * .40) / max(1, len(small))) if small else 0
    total = hT + sum(hs * 1.18 for _ in small)
    y0 = y + (Z - y - total) / 2 - hT * (.04 if small else .10) + (hT * .09 if set(title) & set('ЙЁ') else 0)       # these letters stand higher
    d.text((x, y0), title, font=f, fill=c, anchor=anchor)
    for i, t in enumerate(small):
        fs = font(hs, False)
        k = hs
        while d.textlength(t, font=fs) > wide and k > 7:
            k *= .95
            fs = font(k, False)
        d.text((x, y0 + hT * 1.10 + i * hs * 1.18), t, font=fs, fill=c, anchor=anchor)
    return im


def ring_arrow(w, words, c=K_):
    im, d = blank(w, w)
    X = im.width
    d.arc([X * .08, X * .08, X * .92, X * .92], 150, 30, fill=c, width=int(X * .055))
    a = math.radians(30)
    x, y = X / 2 + X * .39 * math.cos(a), X / 2 + X * .39 * math.sin(a)
    d.polygon([(x - X * .10, y - X * .02), (x + X * .09, y - X * .05), (x - X * .03, y + X * .12)], fill=c)
    d.text((X / 2, X * .90), words, font=font(X * .13), fill=c, anchor='mm')
    return im


def words(w, h, t, c=K_, sub=''):
    im, d = blank(w, h)
    k = im.height * (.62 if sub else .95)
    f = font(k)
    while d.textlength(t, font=f) > im.width * .98 and k > 8:
        k *= .96
        f = font(k)
    d.text((im.width / 2, im.height * (.34 if sub else .5)), t, font=f, fill=c, anchor='mm')
    if sub:
        d.text((im.width / 2, im.height * .82), sub, font=font(im.height * .22, False), fill=c, anchor='mm')
    return im


def road_board():
    """At the end of the ore road: what is straight on, what is to the right."""
    im, d = blank(5.0, 2.1)
    X, Z = im.width, im.height
    d.text((X * .04, Z * .05), 'РУДНЫЙ-7', font=font(Z * .36), fill=W)
    d.line([(X * .04, Z * .47), (X * .96, Z * .47)], fill=W, width=int(Z * .012))
    for i, (t, a) in enumerate((('Доки 1–2, забой', 180), ('Ворота, площадка', 90))):
        y = Z * (.61 + i * .24)
        cx, r = X * .075, Z * .085
        q = math.radians(a)
        e = (math.cos(q), -math.sin(q))
        d.line([(cx - e[0] * r, y - e[1] * r), (cx + e[0] * r, y + e[1] * r)], fill=W, width=int(Z * .03))
        d.polygon([(cx + e[0] * r * 1.5, y + e[1] * r * 1.5), (cx + e[0] * r * .4 - e[1] * r * .8, y + e[1] * r * .4 + e[0] * r * .8), (cx + e[0] * r * .4 + e[1] * r * .8, y + e[1] * r * .4 - e[0] * r * .8)], fill=W)
        d.text((X * .15, y), t, font=font(Z * .18, False), fill=W, anchor='lm')
    return im


def number(w, h, n, sub):
    """The number of a thing with the mark of its house."""
    im, d = blank(w, h)
    Z = im.height
    icon(d, 'peak', Z * .55, Z * .46, Z * .90, K_)
    d.text((Z * 1.15, Z * .02), n, font=font(Z * .66), fill=K_, anchor='la')
    d.text((Z * 1.18, Z * .74), sub, font=fit(d, sub, Z * .20, im.width - Z * 1.22, False), fill=K_, anchor='la')
    return im


# ---- the table: id, who reads it, in what situation, what it says, how far it is read; then how it is drawn

TRUCK, POST, OX, GORN, RUDNY, TOWN = 'Дальний «Обоз»', 'Пост «17»', '«Вол» в кармане', 'Двор «Горна»', 'Рудник «Рудный-7»', 'Город «Подвес»'
MARKS = {
    # what is outside on the train
    'tape': (TRUCK, 'весь борт понизу', 'обгоняет или едет навстречу ночью', 'водитель другой машины', 'где у состава борт и где он кончается', '100 м', lambda: dashes(1.04, .045)),
    'tape_red': (TRUCK, 'корма последнего звена', 'догоняет сзади', 'водитель другой машины', 'это корма, ближе нельзя', '100 м', lambda: dashes(1.04, .045, RED)),
    'long': (TRUCK, 'корма последнего звена', 'собрался обгонять', 'водитель другой машины', 'длина 38 м, обгонять долго', '30 м', lambda: plate(.62, .20, 'light', 'length', '38 м', 'звеньев 4')),
    'between': (TRUCK, 'опоры у каждой сцепки, с двух сторон', 'состав тронулся, а человек решил срезать путь', 'кто идёт мимо', 'между звеньями не вставать: на повороте они сходятся', '15 м', lambda: plate(.40, .52, 'warn', 'between', 'НЕ ВСТАВАТЬ', 'звенья сходятся', True)),
    'joint_tape': (TRUCK, 'вилка сцепки', 'то же, в темноте', 'кто идёт мимо', 'здесь сжимает', '15 м', lambda: stripes(.60, .06)),
    'number': (TRUCK, 'борт кабины', 'диспетчер, патруль или погрузчик ищет машину', 'любой', 'имя и хозяин', '30 м', lambda: number(.86, .24, 'ОД-04', '«ПЕРЕВАЛ» · ОБОЗ ДАЛЬНИЙ')),
    'height': (TRUCK, 'плита под носом', 'въезжает под крышу или в ворота', 'тот, кто машет водителю', 'высота 3,9 м', '20 м', lambda: plate(.34, .11, 'plain', 'height', '3,9 м')),
    'open': (TRUCK, 'ручка двери шлюза', 'лезет внутрь в перчатках', 'напарник, спасатель', 'куда крутить', '2 м', lambda: ring_arrow(.26, 'ОТКРЫТЬ')),
    'wait': (TRUCK, 'дверь шлюза', 'хочет войти, а внутри ещё нет воздуха или кто-то есть', 'напарник, гость', 'один человек, ждать зелёного', '5 м', lambda: plate(.36, .12, 'must', 'one', 'ОДИН', 'ждать зелёного')),
    'sill': (TRUCK, 'порог шлюза, край лестницы', 'спускается спиной вперёд', 'водитель', 'здесь край', '3 м', lambda: stripes(.84, .040)),
    'shutter': (TRUCK, 'ставня над окном', 'начался налёт, ставня пошла вниз', 'кто прислонился к окну', 'падает сама, руки убрать', '3 м', lambda: plate(.34, .115, 'warn', 'shutter', 'ПАДАЕТ САМА')),
    'shutter_tape': (TRUCK, 'кромка ставни', 'то же', 'кто прислонился к окну', 'кромка, которая бьёт', '5 м', lambda: stripes(1.02, .038)),
    'cut': (TRUCK, 'борт над койкой, с двух сторон', 'авария, люди внутри, дверь заклинило', 'спасатель', 'резать здесь: за стенкой нет труб и баков', '3 м', lambda: corners(.66, .40, ['РЕЗАТЬ', 'ЗДЕСЬ'], 'за стенкой койка, труб нет')),
    'give_air': (TRUCK, 'лючок рядом с дверью', 'воздух внутри кончается, люди живы', 'спасатель', 'сюда подать воздух снаружи', '3 м', lambda: plate(.36, .12, 'safe', 'air', 'ДАТЬ ВОЗДУХ', 'снаружи, до 2 человек')),
    'dead': (TRUCK, 'красная петля у двигателя', 'горит или режут борт', 'спасатель', 'обесточить всю голову одним рывком', '5 м', lambda: plate(.36, .12, 'fire', 'bolt', 'ОБЕСТОЧИТЬ', 'потянуть до конца')),
    'water': (TRUCK, 'бак', 'заправляют на посту', 'кто держит шланг', 'питьевая вода, сколько входит', '3 м', lambda: plate(.21, .21, 'light', 'drop', 'ВОДА', '115 л', True)),
    'waste': (TRUCK, 'бак рядом', 'то же, шланги похожи', 'кто держит шланг', 'грязная вода, сюда питьевую не лить', '3 м', lambda: plate(.21, .21, 'light', 'waste', 'СТОК', '115 л', True)),
    'volt': (TRUCK, 'отсеки батарей, нить на сцепке', 'полез чинить', 'ремонтник', 'ток высокого напряжения: сначала красный ключ', '2 м', lambda: plate(.30, .10, 'volt', 'bolt', 'СНАЧАЛА КЛЮЧ', 'потом крышка')),
    'hot': (TRUCK, 'радиаторы на крыше', 'лезет на крышу за катушкой', 'водитель', 'горячо, не браться', '3 м', lambda: plate(.30, .10, 'warn', 'hot', 'ГОРЯЧО')),
    'hot_tape': (TRUCK, 'край радиаторов', 'то же, в темноте', 'водитель', 'отсюда начинается горячее', '5 м', lambda: stripes(2.56, .05)),
    'nostep': (TRUCK, 'солнечные панели, радиаторы', 'идёт по крыше', 'водитель', 'сюда не наступать', '2 м', lambda: plate(.16, .16, 'plain', 'nostep')),
    'step': (TRUCK, 'надколёсные щитки', 'лезет на борт', 'водитель', 'сюда наступать можно', '2 м', lambda: plate(.12, .12, 'plain', 'step')),
    'jack': (TRUCK, 'площадка у каждой тележки', 'меняет колесо', 'ремонтник', 'домкрат ставить сюда', '3 м', lambda: plate(.17, .19, 'light', 'jack', '12 т', '', True)),
    'wheel': (TRUCK, 'ступица', 'обходит машину перед дорогой', 'водитель', 'риски сошлись: болты не отвернулись; код узла', '2 м', lambda: words(.13, .045, 'К-41', W)),
    'thread': (TRUCK, 'гнездо на сцепке', 'цепляет звено в темноте', 'напарник', 'рыжий к рыжему: ток, серый к серому: приказы', '1 м', lambda: plate(.32, .10, 'light', 'thread', 'ТОК · ПРИКАЗ', 'рыжий к рыжему')),
    'roll': (TRUCK, 'обручи барабана', 'стоит под погрузкой', 'грузчик', 'барабан поворачивается', '10 м', lambda: plate(.30, .30, 'warn', 'turn')),
    'load': (TRUCK, 'барабан', 'грузит', 'грузчик', 'люк вверх, не больше 7,2 т', '10 м', lambda: plate(.46, .17, 'plain', 'up', '7,2 т', 'люк вверх')),
    'charge': (TRUCK, 'гнездо зарядки', 'подъехал к стойке', 'водитель', 'сюда вставить руку стойки', '5 м', lambda: plate(.28, .10, 'volt', 'plug', 'ЗАРЯДКА')),
    # inside the room
    'vacuum': (TRUCK, 'внутренняя дверь шлюза', 'спросонья открывает не ту дверь', 'тот, кто проснулся', 'за этой дверью может не быть воздуха', '2 м', lambda: plate(.20, .28, 'warn', 'vacuum', 'ВОЗДУХА НЕТ', 'пока не зелёный', True)),
    'dust': (TRUCK, 'порог шлюза внутри', 'вошёл в пыльном', 'водитель', 'пыль остаётся здесь: ею нельзя дышать', '2 м', lambda: plate(.24, .085, 'must', 'dust', 'ПЫЛЬ ЗДЕСЬ')),
    'way_out': (TRUCK, 'пол и люк под койкой', 'погас свет, в комнате дым', 'оба', 'куда ползти: светится без тока', '3 м', lambda: plate(.30, .075, 'safe', 'walk', 'К ЛЮКУ')),
    'fire_hole': (TRUCK, 'щиты с проводкой', 'дымит за обшивкой', 'водитель', 'сюда сунуть носик огнетушителя, щит не открывать', '1 м', lambda: plate(.115, .115, 'fire', 'fire')),
    'heater': (TRUCK, 'печка', 'лезет за супом', 'водитель', 'горячо', '1 м', lambda: plate(.075, .075, 'warn', 'hot')),
    'drink': (TRUCK, 'кран', 'наливает', 'водитель', 'эту воду пить можно', '1 м', lambda: plate(.070, .070, 'safe', 'drop')),
    'belt': (TRUCK, 'край койки', 'ложится, машина едет', 'тот, кто спит', 'пристегнуться', '1 м', lambda: plate(.22, .08, 'must', 'belt', 'НА ХОДУ')),
    'mask': (TRUCK, 'коробка над койкой', 'пробило борт', 'тот, кто спит', 'маска, воздуха на 10 минут', '1 м', lambda: plate(.25, .09, 'safe', 'mask', 'МАСКА', '10 минут')),
    'pull': (TRUCK, 'рукоятка под окном', 'увидел вспышку на Солнце или налёт', 'тот, кто за столом', 'закрыть ставню рукой', '1 м', lambda: plate(.24, .085, 'warn', 'shutter', 'СТАВНЯ')),
    # the «Вол»: the marks lie over the drawing of another session
    'ox_number': (OX, 'дверь', 'ищут машину', 'любой', 'имя и хозяин', '30 м', lambda: number(.80, .22, 'ВЛ-12', '«ПЕРЕВАЛ» · ВОЛ')),
    'ox_load': (OX, 'борт кузова', 'грузит', 'погрузчик', '6 ящиков, не больше 7,2 т', '10 м', lambda: plate(.44, .14, 'plain', 'up', '7,2 т', '6 ящиков')),
    'ox_side': (OX, 'замок борта', 'открывает борт снизу', 'грузчик', 'борт падает на руки', '3 м', lambda: plate(.30, .10, 'warn', 'hand', 'БОРТ ПАДАЕТ')),
    'ox_height': (OX, 'козырёк', 'въезжает под крышу поста', 'тот, кто машет водителю', 'высота 3,3 м: под крышу 2,9 нельзя', '20 м', lambda: plate(.34, .11, 'plain', 'height', '3,3 м')),
    'ox_cut': (OX, 'задняя стенка кабины', 'авария, дверь заклинило', 'спасатель', 'резать здесь', '3 м', lambda: corners(.40, .46, ['РЕЗАТЬ', 'ЗДЕСЬ'], 'труб нет')),
    # the yard of «Горн»
    'g_silent': (GORN, 'переход через путь состава', 'идёт к воротам спиной к дороге', 'рабочий', 'звука на Луне нет: состав не услышишь, посмотри', '20 м', lambda: plate(.70, .94, 'warn', 'deaf', 'НЕ СЛЫШНО', 'посмотри сам', True)),
    'g_pit': (GORN, 'край ямы', 'подметает у решётки', 'рабочий', 'яма 4 м, под ней дробилка', '10 м', lambda: plate(.70, .24, 'warn', 'fall', 'ЯМА 4 м', 'внизу дробилка')),
    'g_tape': (GORN, 'край ямы, край линии', 'то же, в темноте', 'рабочий', 'дальше нельзя', '20 м', lambda: stripes(2.4, .10)),
    'g_speed': (GORN, 'перед ямой', 'ведёт состав над ямой', 'водитель', 'ехать 2 км/ч и не останавливаться, барабаны откроются сами', '40 м', lambda: plate(.80, .30, 'must', 'turn', '2 км/ч', 'не останавливайся')),
    'g_black': (GORN, 'конец линии, короб', 'берёт плиту: она уже чёрная', 'грузчик', 'чёрная плита тоже жжёт, ещё 300 градусов', '10 м', lambda: plate(.86, .28, 'warn', 'hot', 'ЧЁРНОЕ ТОЖЕ ЖЖЁТ', 'трогать через час')),
    'g_walk': (GORN, 'дорожка вдоль линии', 'идёт на смену', 'рабочий', 'здесь ходить можно', '20 м', lambda: plate(.62, .62, 'light', 'walk')),
    'g_stamp': (GORN, 'сама плита', 'через год плита лопнула под колесом', 'тот, кто чинит дорогу', 'кто её отлил и когда', '1 м', lambda: words(.10, .05, 'Н 12', (30, 12, 8))),
    # the post
    'bay': (POST, 'плиты кармана', 'заезжает', 'водитель', 'место одной машины, длиннее 40 м не войдёт', '40 м', None),
    'stop_line': (POST, 'плиты кармана', 'ищет, где встать под зарядку', 'водитель', 'передние колёса сюда, рука стойки достанет', '20 м', None),
    'keep_out': (POST, 'въезд и выезд кармана', 'хочет встать с краю', 'водитель', 'здесь не вставать, здесь едут', '30 м', None),
    'walkers': (POST, 'край кармана против трапа', 'идёт от машины к двери', 'человек, водитель', 'здесь ходят', '20 м', lambda: plate(.62, .62, 'light', 'walk')),
    'mind_arm': (POST, 'рука зарядной стойки', 'стойка сама тянется к машине', 'кто стоит рядом', 'рука движется', '5 м', lambda: stripes(.70, .05)),
    'post_volt': (POST, 'зарядная стойка, гнездо ТОК', 'берётся за разъём', 'водитель', 'ток высокого напряжения', '3 м', lambda: plate(.13, .13, 'volt', 'bolt')),
    'post_dead': (POST, 'красный гриб на стойке', 'кого-то бьёт током', 'любой', 'отключить', '5 м', lambda: plate(.24, .085, 'fire', 'bolt', 'СТОП')),
    'stairs': (POST, 'первая и последняя ступень', 'поднимается в скафандре, ног не видно', 'любой', 'край ступени', '5 м', lambda: stripes(1.62, .045)),
    'air_on': (POST, 'вентиль ВОЗДУХ', 'набирает воздух', 'тот, у кого он кончается', 'до щелчка вправо, белый патрон', '2 м', lambda: ring_arrow(.30, 'ДО ЩЕЛЧКА')),
    'post_cut': (POST, 'борт над окном аптечки', 'дверь заклинило, внутри люди', 'спасатель', 'резать здесь', '3 м', lambda: corners(.60, .34, ['РЕЗАТЬ ЗДЕСЬ'], 'за стенкой комната')),
    'post_shutter': (POST, 'ставни окна', 'налёт или вспышка', 'кто стоит под окном', 'падают сами', '5 м', lambda: plate(.50, .17, 'warn', 'shutter', 'ПАДАЕТ САМА', 'не стоять под окном')),
    'post_tape': (POST, 'кромки ставен', 'то же', 'кто стоит под окном', 'кромка, которая бьёт', '10 м', lambda: stripes(1.70, .050)),
    'aid': (POST, 'аптечка', 'ранен', 'любой', 'здесь аптечка', '10 м', lambda: plate(.18, .18, 'safe', 'cross')),
    'roof': (POST, 'край раскладной крыши', 'заезжает к верстаку', 'водитель', 'высота 2,9 м: «Вол» выше', '20 м', lambda: plate(.50, .16, 'warn', 'height', '2,9 м', '«Вол» не пройдёт')),
    'roof_tape': (POST, 'край раскладной крыши', 'то же, ночью', 'водитель', 'край на высоте головы кабины', '30 м', lambda: stripes(1.9, .06)),
    'sharp': (POST, 'рваный край кормы', 'лезет за добычей', 'любой', 'режет скафандр', '10 м', lambda: plate(.44, .15, 'warn', 'sharp', 'РВЁТ КОСТЮМ')),
    'knock': (POST, 'дверь в корме', 'думает, что внутри пусто', 'любой', 'там держится воздух, стучать', '3 м', lambda: plate(.34, .115, 'must', 'air', 'СТУЧИ', 'внутри воздух')),
    'slow': (POST, 'столбики вокруг заплаты', 'едет мимо рабочего', 'водитель', 'люди, 10 км/ч', '40 м', lambda: plate(.15, .22, 'warn', 'walk', '10', '', True)),
    'mast': (POST, 'щиток мачты', 'открывает', 'кто чинит', 'ток высокого напряжения', '2 м', lambda: plate(.12, .12, 'volt', 'bolt')),
    # the mine «Рудный-7»: situations from sheet 3 of the model of the world
    'r_board': (RUDNY, 'щит в конце Рудной дороги', 'спускается в кратер, перед ним развилка', 'водитель «Обоза»', 'доки прямо, ворота правее: назад 36 метров не сдать', '120 м', lambda: road_board()),
    'r_fall': (RUDNY, 'черта вокруг копра', 'идёт коротким путём к подъёму', 'любой', 'сверху падает руда, ближе 6 м не стоять', '25 м', lambda: plate(.70, .94, 'warn', 'fall', 'СВЕРХУ РУДА', '6 метров', True)),
    'r_below': (RUDNY, 'рубильник подъёма', 'тревога, хочет всё обесточить и бежать', 'машинист, слесарь', 'в клети могут быть люди: сначала поднять', '3 м', lambda: plate(.46, .16, 'fire', 'two', 'ЛЮДИ ВНИЗУ', 'не обесточивать')),
    'r_hang': (RUDNY, 'нога бункера', 'лезет выбивать застрявшую руду', 'слесарь', 'сначала закрыть заслонку, потом лезть', '6 м', lambda: plate(.50, .17, 'warn', 'hand', 'РУДА ВИСИТ', 'закрой заслонку')),
    'r_home': (RUDNY, 'плиты двора, стена у доков', 'тревога, света нет', 'любой', 'к двери модуля сюда: светится без тока', '40 м', lambda: plate(.90, .30, 'safe', 'walk', 'К ДВЕРИ')),
    'r_tally': (RUDNY, 'доска у двери модуля', 'сменяется, уходит вниз или домой', 'все четырнадцать', 'жетон на доске: человек здесь; крючок пуст: он внизу, без него не запирать', '2 м', lambda: plate(.62, .11, 'must', 'one', 'СНЯЛ ЖЕТОН: ТЫ ВНИЗУ', 'вернулся, повесь')),
    # the town under the mine
    't_cage': (TOWN, 'перила у каждой лестницы', 'идёт на смену, на улице темно', 'забойщик', 'клеть там', '20 м', lambda: plate(.95, .26, 'safe', 'walk', 'К КЛЕТИ')),
    't_drop': (TOWN, 'перила всех улиц', 'ставит вещь на край', 'любой', 'под тобой люди: упавший ключ и на Луне бьёт', '6 м', lambda: plate(.95, .26, 'warn', 'drop', 'НЕ РОНЯЙ', 'внизу люди')),
    't_void': (TOWN, 'труба, на каждой улице', 'несёт груз рядом со стеклом', 'любой', 'за стеклом воздуха нет', '8 м', lambda: plate(1.10, .34, 'fire', 'vacuum', 'ЗА СТЕКЛОМ ПУСТО', 'грузом не задеть')),
    't_a': (TOWN, 'начало улицы', 'сошёл с лестницы', 'приезжий', 'какая это улица и как она глубоко', '25 м', lambda: words(.80, .80, 'А', W, '24 метра')),
    't_b': (TOWN, 'то же', 'вышел из клети', 'приезжий', 'то же', '25 м', lambda: words(.80, .80, 'Б', W, '31 метр')),
    't_row': (TOWN, 'балка над дверью', 'ищет чужой дом', 'врач, почта', 'номер ряда', '15 м', lambda: words(.62, .24, 'РЯД 4', W)),
    't_home': (TOWN, 'стена в «Норах», у каждой развилки', 'ушёл за жилой и потерял дорогу', 'старатель', 'домой сюда; рисуют рукой, краской', '5 м', lambda: plate(.70, .26, 'light', 'walk', 'ДОМОЙ')),
    't_never': (TOWN, 'то же', 'видит боковой ход', 'старатель', 'туда не ходи', '5 м', lambda: plate(.62, .24, 'light', 'cross', 'НЕ ХОДИ')),
    't_debt': (TOWN, 'доска в баре «Дно»', 'вошёл и ищет своё имя', 'каждый, кто должен', 'жетон висит, пока долг не отдан; их видят все', '4 м', lambda: plate(1.10, .22, 'light', '', 'ДОЛГИ', 'снял жетон: отдал')),
    't_max': (TOWN, 'пост давления, оба замка', 'хочет добавить воздуха', 'дежурный', 'выше шестидесяти нельзя: приподнимет кровлю', '4 м', lambda: plate(.95, .34, 'fire', 'up', 'НЕ ВЫШЕ 60 кПа', 'поднимет кровлю')),
}

# what a crate says of itself: the danger always, the price never
CRATES = {
    'box_water': ('ВОДА', '800 кг', 'РУДНЫЙ-7', 'не класть на бок', 'drop'), 'box_food': ('ЕДА', '250 кг', 'РУДНЫЙ-7', 'держать холодной', 'up'),
    'box_cells': ('БАТАРЕИ', '400 кг', 'РУДНЫЙ-7', 'не ронять, горят', 'bolt'), 'box_parts': ('ДЕТАЛИ', '300 кг', 'РУДНЫЙ-7', 'не выше двух', 'wrench'),
}


def box_label(t, kg, to, how, sign):
    im, d = blank(.42, .20)
    X, Z = im.width, im.height
    d.rectangle([0, 0, X, Z], fill=(206, 203, 192))
    icon(d, sign, Z * .42, Z * .42, Z * .62, K_)
    d.text((Z * .82, Z * .05), t, font=fit(d, t, Z * .30, X - Z * .90), fill=K_)
    d.text((Z * .83, Z * .36), kg, font=font(Z * .17), fill=K_)
    d.text((Z * .83, Z * .54), 'в ' + to, font=fit(d, 'в ' + to, Z * .15, X - Z * .90, False), fill=K_)
    warn = sign == 'bolt'
    d.rectangle([0, Z * .74, X, Z], fill=HV if warn else (60, 64, 68))
    d.text((X / 2, Z * .87), how, font=font(Z * .16, False), fill=K_ if warn else W, anchor='mm')
    return im


# ---- the screens: how it is now. The state is the one of the pictures.

NOW = dict(battery=(82, 80, 81, 79, 83, 80), room=70, lock=0, oxygen=21, water=74, waste=31, air_h=61, charge=62, charge_left=24, beds=1, post_air=71, post_water=43, post_power=2, road=3.4, at=1.7, trap=1.83)
BG, DIM, MID, LIT, AMB, CY, GR = (7, 11, 14), (74, 92, 100), (128, 152, 160), (208, 224, 226), (255, 142, 40), (96, 205, 235), (110, 214, 150)


def screen(w, h, draw, px=1100):
    im = Image.new('RGB', (int(w * px), int(h * px)), BG)
    d = ImageDraw.Draw(im)
    draw(d, im.width, im.height, im)
    return im


def bar(d, x, y, w, h, v, c=MID):
    d.rectangle([x, y, x + w, y + h], outline=DIM, width=max(1, int(h * .10)))
    d.rectangle([x + h * .2, y + h * .2, x + h * .2 + (w - h * .4) * v, y + h * .8], fill=c)


def s_route(d, X, Z, im):
    """The road ahead as a strip: where I am, what is dark, where they shoot."""
    d.text((X * .04, Z * .05), 'РУДНАЯ ДОРОГА', font=font(Z * .10), fill=LIT)
    d.text((X * .96, Z * .05), '3,4 км', font=font(Z * .10, False), fill=MID, anchor='ra')
    x0, x1, y = X * .08, X * .92, Z * .52
    P = lambda k: x0 + (x1 - x0) * k / NOW['road']
    d.line([(x0, y), (x1, y)], fill=DIM, width=int(Z * .035))
    d.line([(P(NOW['at']), y), (x1, y)], fill=MID, width=int(Z * .035))
    for k in range(18):
        q = k * .2
        if q <= NOW['road']:
            dark = 1.75 <= q <= 2.5
            d.rectangle([P(q) - Z * .008, y - Z * .10, P(q) + Z * .008, y - Z * .045], fill=AMB if dark else DIM)
    d.polygon([(P(1.7), y + Z * .05), (P(1.7) - Z * .05, y + Z * .15), (P(1.7) + Z * .05, y + Z * .15)], fill=CY)
    d.text((P(1.7), y + Z * .17), 'ПОСТ 17', font=font(Z * .085), fill=CY, anchor='ma')
    d.text((x0, y - Z * .20), 'ГОРН', font=font(Z * .08, False), fill=MID, anchor='la')
    d.text((x1, y - Z * .20), 'РУДНЫЙ-7', font=font(Z * .08, False), fill=MID, anchor='ra')
    d.line([(P(1.76), y - Z * .25), (P(2.5), y - Z * .25)], fill=AMB, width=2)
    d.text((P(2.13), y - Z * .35), 'нет света', font=font(Z * .075, False), fill=AMB, anchor='ma')
    t = 'Рудный спуск, 130 м вперёд: стреляют'
    d.text((X * .04, Z * .84), t, font=fit(d, t, Z * .085, X * .92), fill=AMB)


def s_train(d, X, Z, im):
    """The train from the side: each link has its battery, its brakes, its thread."""
    d.text((X * .04, Z * .05), 'СОСТАВ', font=font(Z * .10), fill=LIT)
    d.text((X * .96, Z * .05), 'СТОИТ · ТОРМОЗ', font=font(Z * .085, False), fill=MID, anchor='ra')
    n = 3
    w = X * .92 / n
    for i in range(n):
        x = X * .04 + i * w
        v = (62, 64, 61)[i]
        d.polygon([(x + w * .10, Z * .30), (x + w * .80, Z * .30), (x + w * .90, Z * .42), (x + w * .80, Z * .56), (x + w * .10, Z * .56), (x, Z * .42)], outline=MID, width=2)
        for q in (.2, .7):
            d.ellipse([x + w * q - Z * .05, Z * .56, x + w * q + Z * .05, Z * .66], outline=MID, width=2)
        d.text((x + w * .45, Z * .43), '%d %%' % v, font=font(Z * .11), fill=LIT, anchor='mm')
        d.text((x + w * .45, Z * .72), ('ГОЛОВА', 'ЗВЕНО 2', 'ЗВЕНО 3')[i], font=font(Z * .075, False), fill=MID, anchor='ma')
        if i:
            d.line([(x - w * .08, Z * .43), (x + w * .0, Z * .43)], fill=CY, width=3)
    d.text((X * .04, Z * .86), 'нить цела · заряжается 24 мин', font=font(Z * .085, False), fill=MID)


def s_life(d, X, Z, im):
    d.text((X * .05, Z * .05), 'ВНУТРИ', font=font(Z * .10), fill=LIT)
    for i, (t, v, k) in enumerate((('давление', '70 кПа', .70), ('кислород', '21 кПа', .62), ('воздуха', '61 ч', .74), ('вода', '170 л', .74), ('сток', '71 л', .31))):
        y = Z * (.24 + i * .15)
        d.text((X * .05, y), t, font=font(Z * .085, False), fill=MID)
        d.text((X * .95, y), v, font=font(Z * .09), fill=LIT, anchor='ra')
        d.rectangle([X * .05, y + Z * .108, X * .95, y + Z * .116], fill=(28, 38, 42))
        d.rectangle([X * .05, y + Z * .108, X * (.05 + .90 * k), y + Z * .116], fill=MID)


def s_eyes(d, X, Z, im):
    """What the three eyes over the road see: the picture is our own frame of the same road."""
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'look', 'post-cab.jpg')
    if os.path.exists(p):
        q = Image.open(p).convert('L').convert('RGB')
        k = max(X / q.width, Z / q.height) * 1.5
        q = q.resize((int(q.width * k), int(q.height * k)))
        a, b = int(q.width * .46 - X / 2), int(q.height * .60 - Z / 2)
        im.paste(q.crop((a, b, a + X, b + Z)))
    c = X * .5
    for i, t in enumerate(('10', '20', '40')):
        y = Z * (.88 - i * .16)
        h = X * (.30 - i * .085)
        d.line([(c - h, y), (c - h * .75, y)], fill=CY, width=2)
        d.line([(c + h * .75, y), (c + h, y)], fill=CY, width=2)
        d.text((c + h + X * .015, y), t + ' м', font=font(Z * .07, False), fill=CY, anchor='lm')
    d.text((X * .03, Z * .04), 'ГЛАЗА · ВПЕРЁД', font=font(Z * .08), fill=LIT)


def s_lock(d, X, Z, im, inside=False):
    d.text((X / 2, Z * .06), 'ШЛЮЗ', font=font(Z * .10), fill=LIT, anchor='ma')
    d.text((X / 2, Z * .22), '0', font=font(Z * .26), fill=LIT, anchor='ma')
    d.text((X / 2, Z * .50), 'кПа', font=font(Z * .09, False), fill=MID, anchor='ma')
    for i, t in enumerate(('пусто', 'щётки', 'воздух')):
        y = Z * (.64 + i * .11)
        d.rectangle([X * .10, y, X * .18, y + Z * .06], fill=GR if i == 0 else (30, 40, 44))
        d.text((X * .26, y - Z * .015), t, font=font(Z * .085, False), fill=LIT if i == 0 else DIM)


def s_air(d, X, Z, im):
    d.text((X * .06, Z * .06), 'ВОЗДУХ', font=font(Z * .15), fill=LIT)
    for i, (t, v) in enumerate((('углекислый', '0,4 кПа'), ('пыль', '0,1 мг'), ('фильтр', '9 дней'))):
        y = Z * (.32 + i * .21)
        d.text((X * .06, y), t, font=font(Z * .12, False), fill=MID)
        d.text((X * .94, y), v, font=font(Z * .13), fill=LIT, anchor='ra')


def s_heat(d, X, Z, im):
    d.text((X / 2, Z * .10), 'СУП', font=font(Z * .24, False), fill=MID, anchor='ma')
    d.text((X / 2, Z * .40), '2:40', font=font(Z * .46), fill=LIT, anchor='ma')


def s_wash(d, X, Z, im):
    d.text((X * .08, Z * .08), 'ВОДА ПО КРУГУ', font=font(Z * .16, False), fill=MID)
    d.text((X * .08, Z * .32), '92 %', font=font(Z * .36), fill=LIT)
    d.text((X * .08, Z * .76), 'душ 4 мин', font=font(Z * .16, False), fill=MID)


def s_node(code, line):
    def f(d, X, Z, im):
        d.text((X * .05, Z / 2), code, font=font(Z * .56), fill=MID, anchor='lm')
        d.text((X * .95, Z / 2), line, font=font(Z * .50, False), fill=MID, anchor='rm')
    return f


def s_charge(d, X, Z, im):
    """The post that charges: who, how much, when he may go."""
    d.text((X * .07, Z * .04), 'ОД-04', font=font(Z * .085), fill=LIT)
    d.text((X * .93, Z * .05), 'стойка 2', font=font(Z * .060, False), fill=MID, anchor='ra')
    d.text((X * .07, Z * .17), '62', font=font(Z * .30), fill=LIT)
    d.text((X * .60, Z * .33), '%', font=font(Z * .12), fill=MID)
    bar(d, X * .07, Z * .54, X * .86, Z * .09, .62, CY)
    d.text((X * .07, Z * .68), 'готово', font=font(Z * .062, False), fill=MID)
    d.text((X * .93, Z * .66), '24 мин', font=font(Z * .085), fill=LIT, anchor='ra')
    d.text((X * .07, Z * .79), 'рука держит', font=font(Z * .062, False), fill=MID)
    d.rectangle([X * .86, Z * .80, X * .93, Z * .85], fill=GR)
    d.text((X * .07, Z * .89), 'до порта хватит', font=font(Z * .062, False), fill=MID)
    d.rectangle([X * .86, Z * .90, X * .93, Z * .95], fill=GR)


def s_board(d, X, Z, im):
    """The board on the wall of the shelter: what one must know before one drives on. It is read from the lay-by."""
    s_route(d, int(X * .66), Z, im)
    x = X * .69
    d.line([(x, Z * .08), (x, Z * .92)], fill=(34, 46, 50), width=2)
    for i, (t, v, c) in enumerate((('налёт', '7 мин назад', AMB), ('вспышек', 'не ждут', LIT), ('навстречу', '2 «Вола»', LIT), ('чинят', 'плиту, 10 км/ч', LIT))):
        y = Z * (.09 + i * .215)
        d.text((x + X * .02, y), t, font=font(Z * .075, False), fill=MID)
        d.text((x + X * .02, y + Z * .075), v, font=font(Z * .10), fill=c)


def s_door(d, X, Z, im):
    d.text((X / 2, Z * .06), 'ВНУТРИ', font=font(Z * .11, False), fill=MID, anchor='ma')
    d.text((X / 2, Z * .18), '3 / 4', font=font(Z * .24), fill=LIT, anchor='ma')
    d.text((X / 2, Z * .50), '70 кПа', font=font(Z * .14), fill=LIT, anchor='ma')
    d.rectangle([X * .12, Z * .72, X * .88, Z * .92], fill=(22, 60, 42))
    d.text((X / 2, Z * .82), 'ВХОДИ', font=font(Z * .13), fill=GR, anchor='mm')


def s_valve(name, v, unit, sub):
    def f(d, X, Z, im):
        d.text((X * .06, Z * .08), name, font=font(Z * .24, False), fill=MID)
        d.text((X * .94, Z * .04), v, font=font(Z * .42), fill=LIT, anchor='ra')
        d.text((X * .94, Z * .50), unit, font=font(Z * .20, False), fill=MID, anchor='ra')
        d.text((X * .06, Z * .74), sub, font=font(Z * .19, False), fill=MID)
    return f


def s_have(v, unit):
    def f(d, X, Z, im):
        d.text((X * .47, Z * .5), v, font=font(Z * .80), fill=LIT, anchor='rm' if unit else 'mm')
        if unit:
            d.text((X * .54, Z * .54), unit, font=font(Z * .50, False), fill=MID, anchor='lm')
    return f


def s_wrist(d, X, Z, im):
    d.text((X / 2, Z * .40), '31', font=font(Z * .66), fill=LIT, anchor='mm')
    d.text((X / 2, Z * .84), 'мин', font=font(Z * .22, False), fill=MID, anchor='mm')


def s_gorn(d, X, Z, im):
    """The board over the pit: who pours, who comes, what the works give for it."""
    d.text((X * .025, Z * .05), 'ПРИЁМ РУДЫ', font=font(Z * .11), fill=LIT)
    for i, (n, t, c) in enumerate((('ОБ-02', 'сыплет, барабан 2 из 4', CY), ('ОБ-05', 'через 18 минут', LIT), ('ОБ-01', 'через 37 минут', MID))):
        y = Z * (.24 + i * .17)
        d.text((X * .025, y), n, font=font(Z * .12), fill=c)
        d.text((X * .17, y + Z * .015), t, font=font(Z * .10, False), fill=c)
    d.line([(X * .50, Z * .08), (X * .50, Z * .92)], fill=(34, 46, 50), width=3)
    for i, (t, v) in enumerate((('руда', '94 т/ч'), ('металл', '49 т/ч'), ('шлак', '45 т/ч'), ('плит в минуту', '29'))):
        x, y = X * (.53 + (i % 2) * .23), Z * (.08 + (i // 2) * .30)
        d.text((x, y), t, font=font(Z * .09, False), fill=MID)
        d.text((x, y + Z * .09), v, font=font(Z * .15), fill=LIT)
    d.text((X * .53, Z * .72), 'Рудная, левая полоса', font=font(Z * .09, False), fill=MID)
    bar(d, X * .53, Z * .84, X * .27, Z * .08, .71, CY)
    d.text((X * .975, Z * .81), '18 часов', font=font(Z * .11), fill=LIT, anchor='ra')
    d.text((X * .025, Z * .82), 'яма свободна на 60 %', font=font(Z * .10, False), fill=MID)


def s_line(d, X, Z, im):
    """How the line cools: counted for a tile of 26 kilograms that shines with one face."""
    d.text((X * .05, Z * .05), 'ЛИНИЯ', font=font(Z * .12), fill=LIT)
    d.text((X * .95, Z * .06), '2,2 м в минуту', font=font(Z * .10, False), fill=MID, anchor='ra')
    T, P = 1573.0, []
    for k in range(633):
        P.append(T - 273)
        T -= .9 * 5.67e-8 * (T ** 4 - 250 ** 4) * .1559 / (26 * 1050)
    x0, x1, y0, y1 = X * .16, X * .95, Z * .82, Z * .26
    pt = [(x0 + (x1 - x0) * i / 632, y0 - (y0 - y1) * (t - 700) / 650) for i, t in enumerate(P)]
    d.line([(x0, y0), (x1, y0)], fill=DIM, width=2)
    for a, b in zip(pt, pt[1:]):
        k = (a[0] - x0) / (x1 - x0)
        d.line([a, b], fill=(255, int(180 - 120 * k), int(60 - 50 * k)), width=5)
    for t in (1300, 1000, 800):
        y = y0 - (y0 - y1) * (t - 700) / 650
        d.text((x0 - X * .02, y), str(t), font=font(Z * .085, False), fill=MID, anchor='rm')
    d.text((x0, Z * .86), '0', font=font(Z * .085, False), fill=MID, anchor='ma')
    d.text((x1, Z * .86), '11 мин', font=font(Z * .085, False), fill=MID, anchor='ra')


def s_dock(d, X, Z, im):
    """At the stand of the loader: which drum is under the arm, how much is in it, who comes next."""
    d.text((X * .05, Z * .06), 'ДОК 1', font=font(Z * .16), fill=LIT)
    d.text((X * .95, Z * .08), 'барабан 2 из 4', font=font(Z * .10, False), fill=MID, anchor='ra')
    for i, v in enumerate((1, .5, 0, 0)):
        bar(d, X * (.05 + i * .235), Z * .34, X * .20, Z * .16, v, CY if v == .5 else MID)
    d.text((X * .05, Z * .58), 'ящиков 9 из 24', font=font(Z * .13), fill=LIT)
    d.text((X * .05, Z * .78), 'следом «Вол», 12 минут', font=font(Z * .10, False), fill=MID)


def s_tally(d, X, Z, im):
    """By the door: how many are in, how many are below, what the hoist does."""
    for i, (a, b, c) in enumerate((('здесь', '9', LIT), ('внизу', '4', AMB), ('не вернулся', '1', CY))):
        x = X * (.05 + i * .29)
        d.text((x, Z * .08), a, font=font(Z * .105, False), fill=MID)
        d.text((x, Z * .20), b, font=font(Z * .42), fill=c)
    d.line([(X * .05, Z * .70), (X * .95, Z * .70)], fill=(34, 46, 50), width=3)
    d.text((X * .05, Z * .76), 'клеть внизу · подъём под током', font=font(Z * .13, False), fill=MID)


def s_hoist(d, X, Z, im):
    d.text((X * .06, Z * .05), 'КЛЕТЬ', font=font(Z * .10), fill=LIT)
    d.rectangle([X * .10, Z * .20, X * .24, Z * .94], outline=DIM, width=3)
    d.rectangle([X * .10, Z * .20, X * .24, Z * .32], fill=(70, 24, 18))
    d.rectangle([X * .115, Z * .80, X * .225, Z * .86], fill=CY)
    d.text((X * .32, Z * .20), 'запас 27 м', font=font(Z * .085, False), fill=AMB)
    d.text((X * .32, Z * .74), '−240 м', font=font(Z * .13), fill=LIT)
    d.text((X * .32, Z * .88), 'внизу 4', font=font(Z * .085, False), fill=AMB)


def s_press(d, X, Z, im):
    """What the whole town looks at: the pressure of its air."""
    d.text((X * .05, Z * .07), 'ВОЗДУХ', font=font(Z * .13), fill=LIT)
    d.text((X * .05, Z * .26), '59,6', font=font(Z * .44), fill=CY)
    d.text((X * .62, Z * .47), 'кПа', font=font(Z * .16, False), fill=LIT)
    d.text((X * .62, Z * .30), 'предел 60', font=font(Z * .10, False), fill=AMB)
    d.line([(X * .05, Z * .80), (X * .95, Z * .80)], fill=DIM, width=2)
    n = 60
    d.line([(X * (.05 + .90 * i / n), Z * (.80 - .035 * math.sin(i * .35) - .02 * math.sin(i * .9))) for i in range(n + 1)], fill=CY, width=4)
    d.text((X * .05, Z * .85), 'кислород 35 %', font=font(Z * .10, False), fill=LIT)
    d.text((X * .95, Z * .85), 'в городе 131', font=font(Z * .10, False), fill=LIT, anchor='ra')


SCREENS = {
    'press': (2.2, 1.2, s_press),
    'dock': (.56, .34, s_dock), 'tally': (.62, .30, s_tally), 'hoist': (.40, .46, s_hoist),
    'gorn': (5.0, 1.55, s_gorn), 'line': (.56, .34, s_line),
    'route': (.34, .22, s_route), 'train': (.34, .22, s_train), 'life': (.22, .22, s_life), 'eyes': (.40, .24, s_eyes), 'lock': (.15, .26, s_lock), 'air': (.24, .16, s_air), 'heat': (.09, .07, s_heat), 'wash': (.14, .10, s_wash),
    'window': (.30, .11, lambda d, X, Z, im: [d.text((X * (.27 + i * .48), Z * .12), a, font=font(Z * .24, False), fill=MID, anchor='ma') or d.text((X * (.27 + i * .48), Z * .42), b, font=font(Z * .36), fill=LIT, anchor='ma') for i, (a, b) in enumerate((('внутри', '70 кПа'), ('снаружи', '0')))]),
    'node_b': (.30, .034, s_node('Б-11', 'НОРМА · 62 %')), 'node_v': (.30, .034, s_node('В-51', 'НОРМА')), 'node_t': (.26, .034, s_node('М-31', 'НОРМА')), 'node_o': (.30, .034, s_node('О-21', 'НОРМА')),
    'charge': (.30, .40, s_charge), 'board': (1.42, .52, s_board), 'door': (.16, .22, s_door), 'valve_water': (.26, .12, s_valve('ВОДА', '430', 'литров', 'холодная, пить можно')), 'valve_air': (.26, .12, s_valve('ВОЗДУХ', '6,2', 'МПа', 'полный через 3 мин')), 'valve_volt': (.26, .12, s_valve('ТОК', '0', 'кВт', 'свободно')),
    'have_bed': (.20, .075, s_have('1', 'из 4')), 'have_air': (.20, .075, s_have('71', '%')), 'have_water': (.20, .075, s_have('43', '%')), 'have_power': (.20, .075, s_have('1', 'из 2')), 'wrist': (.044, .056, s_wrist),
}


def make(out):
    D = os.path.join(out, 'ink')
    os.makedirs(D, exist_ok=True)
    sizes = {}
    r = random.Random(4)
    for k, row in MARKS.items():
        if row[6]:
            im = row[6]()
            im.save(os.path.join(D, k + '.png'))
            sizes[k] = (im.width / PX, im.height / PX)
    for k, row in CRATES.items():
        im = box_label(*row)
        im.convert('RGBA').save(os.path.join(D, k + '.png'))
        sizes[k] = (im.width / PX, im.height / PX)
    for k, (w, h, f) in SCREENS.items():
        px = 420 if w > 2 else 1100 if w > .5 else 2400 if w > .12 else 5000
        screen(w, h, f, px).save(os.path.join(D, 'scr_' + k + '.png'))
        sizes['scr_' + k] = (w, h)
    json.dump(sizes, open(os.path.join(D, 'sizes.json'), 'w'))
    print(len(sizes), 'pictures in', os.path.basename(D))


def table():
    for thing in (TRUCK, POST, OX, GORN, RUDNY, TOWN):
        print('\n### %s\n\n| Где | В какой ситуации | Кто читает | Что узнаёт | Откуда видно |\n| --- | --- | --- | --- | --- |' % thing)
        for k, (t, where, when, who, what, far, _) in MARKS.items():
            if t == thing:
                print('| %s | %s | %s | %s | %s |' % (where, when, who, what, far))


if __name__ == '__main__':
    if '--table' in sys.argv:
        sys.stdout.reconfigure(encoding='utf8')
        table()
    else:
        make(sys.argv[1])
