"""The small marks and the screen of the rifle «Попутчик», drawn finer than those of ink.py: they are read from a hand's length.

    python arms_ink.py TRUCK_DIR          after ink.py: it adds its pictures to the same folder and to sizes.json
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

PX = 14000                 # pixels in a metre
K_, W, RED, SOFT = (24, 26, 29, 255), (226, 224, 214, 255), (190, 44, 28, 255), (120, 126, 128, 255)
FD = 'C:/Windows/Fonts/bahnschrift.ttf'


def font(h, wide=False):
    f = ImageFont.truetype(FD, max(6, int(h)))
    try:
        f.set_variation_by_axes([700, 100 if wide else 87])
    except OSError:
        pass
    return f


def new(w, h, back=(0, 0, 0, 0)):
    im = Image.new('RGBA', (int(w * PX), int(h * PX)), back)
    return im, ImageDraw.Draw(im), im.width, im.height


def line(d, t, x, y, h, c, a='mm'):
    d.text((x, y), t, font=font(h), fill=c, anchor=a)


def number(n='07'):
    im, d, X, Z = new(.064, .020, (52, 57, 62, 255))
    d.rectangle([0, 0, X - 1, Z - 1], outline=(110, 116, 120, 255), width=int(Z * .035))
    line(d, 'К-26 · ' + n, X * .5, Z * .40, Z * .52, W)
    line(d, 'КОРДОН', X * .5, Z * .79, Z * .22, W)
    return im


def round_(d, x, y, L, h, c):
    """A cartridge as a picture: the bullet looks where it will fly."""
    d.rectangle([x, y - h / 2, x + L * .62, y + h / 2], fill=c)
    d.polygon([(x + L * .66, y - h * .36), (x + L * .82, y - h * .30), (x + L, y), (x + L * .82, y + h * .30), (x + L * .66, y + h * .36)], fill=c)


def calibre():
    im, d, X, Z = new(.066, .024, (30, 33, 36, 255))
    round_(d, X * .06, Z * .32, X * .34, Z * .26, W)
    line(d, '6,5×39', X * .72, Z * .32, Z * .36, W)
    line(d, 'РАЗРЯДИ', X * .06, Z * .76, Z * .24, W, 'lm')
    for i, (n, x) in enumerate((('1', .58), ('2', .80))):
        line(d, n, X * x, Z * .76, Z * .30, W)
        s, cx, cy = Z * .13, X * (x + .075), Z * .76
        d.polygon([(cx - s, cy - s * .8), (cx + s, cy - s * .8), (cx, cy + s)] if i == 0 else [(cx + s * .8, cy - s), (cx + s * .8, cy + s), (cx - s, cy)], fill=W)
    return im


def hot():
    im, d, X, Z = new(.080, .013)
    s = Z * .92
    d.polygon([(s * .56, Z * .04), (s * 1.08, Z * .94), (s * .04, Z * .94)], fill=W)
    for k in range(3):
        x = s * (.36 + k * .20)
        d.line([(x + s * .04 * math.sin(q * .8), Z * (.82 - q * .055)) for q in range(8)], fill=K_, width=int(Z * .07))
    line(d, 'ГОРЯЧО · НЕ БЕРИ', s * 1.35, Z * .54, Z * .70, W, 'lm')
    return im


def words(w, h, t, c=W):
    im, d, X, Z = new(w, h)
    q = Z * .9
    while d.textlength(t, font=font(q)) > X * .98:
        q *= .95
    line(d, t, X / 2, Z / 2, q, c)
    return im


def scale():
    """The magazine is read from above: the spring presses the rounds up, so it empties from below."""
    im, d, X, Z = new(.014, .118)
    for i in range(5):
        y = Z * (.02 + .96 * i / 4)
        d.rectangle([0, y - X * .05, X * .30, y + X * .05], fill=W)
        if i:
            line(d, str(i * 10), X * .66, min(max(y, X * .3), Z - X * .3), X * .46, W)
    return im


def hatch():
    im, d, X, Z = new(.096, .0075)
    for i in range(11):
        x = X * (.10 + i * .080)
        d.polygon([(x, Z), (x + X * .032, Z), (x + X * .032 + Z * .8, 0), (x + Z * .8, 0)], fill=K_)
    d.polygon([(X * .06, 0), (X * .06, Z), (0, Z / 2)], fill=K_)
    return im


def mode(kind):
    im, d, X, Z = new(.0085, .0085)
    if kind == 'lock':
        d.rectangle([X * .20, Z * .44, X * .80, Z * .94], fill=K_)
        d.arc([X * .30, Z * .08, X * .70, Z * .70], 180, 360, fill=K_, width=int(X * .11))
    n = {'one': 1, 'three': 3}.get(kind, 0)
    for i in range(n):
        x = X * (.5 + (i - (n - 1) / 2) * .32)
        d.rectangle([x - X * .10, Z * .44, x + X * .10, Z * .94], fill=K_)
        d.polygon([(x - X * .10, Z * .38), (x + X * .10, Z * .38), (x, Z * .04)], fill=K_)
    return im


def tri(right):
    im, d, X, Z = new(.0080, .0095)
    d.polygon([(0, 0), (X, Z / 2), (0, Z)] if right else [(X, 0), (0, Z / 2), (X, Z)], fill=K_)
    return im


def sight():
    """What the shooter sees: how far, how long the round flies, where to hold, who has not answered, what is left, how hot it is."""
    P = 26000
    im = Image.new('RGBA', (int(.074 * P), int(.050 * P)), (6, 10, 13, 255))
    d = ImageDraw.Draw(im)
    X, Z = im.width, im.height
    CY, AMB, LIT, DIM = (120, 220, 245, 255), (255, 150, 50, 255), (216, 230, 232, 255), (70, 92, 102, 255)
    f = lambda h: font(h)
    d.rectangle([0, Z * .62, X, Z * .63], fill=(24, 34, 40, 255))
    d.polygon([(0, Z * .62), (X * .22, Z * .55), (X * .40, Z * .60), (X * .62, Z * .53), (X * .84, Z * .59), (X, Z * .56), (X, Z * .80), (0, Z * .80)], fill=(20, 28, 33, 255))
    tx, ty = X * .64, Z * .50                    # a truck far off, and who does not answer
    d.rectangle([tx - X * .07, ty, tx + X * .05, ty + Z * .07], fill=(120, 140, 146, 255))
    d.rectangle([tx + X * .02, ty - Z * .03, tx + X * .07, ty + Z * .07], fill=(150, 168, 172, 255))
    s = X * .115
    d.line([(tx, ty - s), (tx + s, ty + Z * .03), (tx, ty + s + Z * .03), (tx - s, ty + Z * .03), (tx, ty - s)], fill=AMB, width=int(X * .006))
    d.text((tx, ty - s - Z * .07), 'НЕТ ОТВЕТА', font=f(Z * .075), fill=AMB, anchor='mm')
    cx, cy = X * .50, Z * .53
    for a, b, c, e in ((-.12, 0, -.03, 0), (.03, 0, .12, 0), (0, .04, 0, .16)):
        d.line([(cx + a * X, cy + b * Z), (cx + c * X, cy + e * Z)], fill=LIT, width=int(X * .006))
    d.ellipse([cx - X * .006, cy - X * .006, cx + X * .006, cy + X * .006], fill=LIT)
    lx, ly = tx + X * .15, ty + Z * .02          # hold here
    d.ellipse([lx - X * .022, ly - X * .022, lx + X * .022, ly + X * .022], outline=CY, width=int(X * .007))
    d.line([(tx + X * .08, ty + Z * .02), (lx - X * .03, ly)], fill=CY, width=int(X * .004))
    d.text((X * .05, Z * .06), '312', font=f(Z * .20), fill=LIT, anchor='la')
    d.text((X * .235, Z * .145), 'м', font=f(Z * .10), fill=DIM, anchor='la')
    d.text((X * .05, Z * .27), '0,40 с', font=f(Z * .09), fill=CY, anchor='la')
    d.text((X * .95, Z * .80), '23', font=f(Z * .20), fill=LIT, anchor='ra')
    for i in range(40):
        x = X * (.05 + .60 * i / 40)
        d.rectangle([x, Z * .90, x + X * .010, Z * .95], fill=LIT if i < 23 else DIM)
    d.text((X * .95, Z * .06), '64°', font=f(Z * .12), fill=LIT, anchor='ra')
    d.rectangle([X * .78, Z * .20, X * .95, Z * .225], fill=DIM)
    d.rectangle([X * .78, Z * .20, X * .87, Z * .225], fill=AMB)
    return im, P


def cooling():
    """On the bench of the armourer: how hot the barrel is, when a hand may take it."""
    P = 9000
    im = Image.new('RGBA', (int(.22 * P), int(.12 * P)), (6, 10, 13, 255))
    d = ImageDraw.Draw(im)
    X, Z = im.width, im.height
    AMB, LIT, DIM = (255, 150, 50, 255), (216, 230, 232, 255), (70, 92, 102, 255)
    d.text((X * .05, Z * .08), 'СТВОЛ К-26 · 07', font=font(Z * .12), fill=LIT)
    d.text((X * .05, Z * .26), '210°', font=font(Z * .42), fill=AMB)
    d.text((X * .95, Z * .34), 'в руку через', font=font(Z * .11), fill=DIM, anchor='ra')
    d.text((X * .95, Z * .47), '9 мин', font=font(Z * .22), fill=LIT, anchor='ra')
    P_ = [(X * (.05 + .90 * i / 60), Z * (.94 - .20 * math.exp(-i / 22))) for i in range(61)]
    d.line(P_, fill=DIM, width=int(Z * .012))
    d.line(P_[:16], fill=AMB, width=int(Z * .022))
    y = Z * (.94 - .20 * math.exp(-40 / 22))
    d.line([(X * .05, y), (X * .95, y)], fill=(60, 120, 90, 255), width=int(Z * .008))
    return im, P


if __name__ == '__main__':
    out = os.path.join(sys.argv[1], 'ink')
    S = json.load(open(os.path.join(out, 'sizes.json')))
    P = {'a_number': number(), 'a_calibre': calibre(), 'a_hot': hot(), 'a_hold': words(.044, .0085, 'ДЕРЖИ ЗДЕСЬ'), 'a_name': words(.044, .0085, 'ПОПУТЧИК', K_), 'a_batch': words(.036, .0048, '«СЕВЕР» · ПАРТИЯ 3', SOFT), 'a_scale': scale(), 'a_hatch': hatch(),
         'a_lock': mode('lock'), 'a_one': mode('one'), 'a_three': mode('three'), 'a_right': tri(True), 'a_left': tri(False)}
    for k, im in P.items():
        im.save(os.path.join(out, k + '.png'))
        S[k] = (im.width / PX, im.height / PX)
    for n in ('05', '06', '08', '09', '10'):
        P['a_number_' + n] = number(n)
        P['a_number_' + n].save(os.path.join(out, 'a_number_%s.png' % n))
        S['a_number_' + n] = S['a_number']
    im, p = cooling()
    im.save(os.path.join(out, 'scr_cool.png'))
    S['scr_cool'] = (im.width / p, im.height / p)
    im, p = sight()
    im.save(os.path.join(out, 'scr_sight.png'))
    S['scr_sight'] = (im.width / p, im.height / p)
    json.dump(S, open(os.path.join(out, 'sizes.json'), 'w'))
    print(len(P) + 1, 'pictures of the rifle')
