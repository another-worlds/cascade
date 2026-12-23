"""The intake of «Тишина», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_intake.py -- [cull|grey|draft|final]

Where a sentence begins: one comes down the stairs, through a black arch with
red light in it, and stands on a mark under a lamp. Over the desk hangs an
orange sign as wide as the desk, two red pipes as thick as a man run over the
heads, behind the officer a lift's yellow gate stands in pale light. A wall with
a scale of heights, racks with other people's things, a guards' window high up.
The look follows the prison Klescher of Star Citizen (links in
docs/plans/showcase/README.md). The plan is intake.json; doors, lockers,
switches and people are drawn by src/region/. Writes intake_parts.bin,
intake_parts.json, intake_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Side, grid  # noqa: E402
from gear import coat, hose  # noqa: E402
from hard import Face  # noqa: E402
from jail import FLOOD, SIGN, TUBE, Jail, crate, loft, sack  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'intake.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, Y0, Z0, X1, TOP, Z1 = ROOM = PLAN['room']
BODY, DOORS = PLAN['bodies'], PLAN['doors']
DX0, DZ0, DX1, DZ1, DH = PLAN['desk']
MX, MZ = PLAN['mark']
HIGH = 3.02                                # where the high walls begin
LIT = (1, .13, .022)                       # what an orange sign throws


def floor(k):
    k.box((X0 - .3, -.45, Z0 - .3), (X1 + .3, -.32, Z1 + .3), 'dark', 0, dens=2)
    grate = (2.1, -39.42, 5.9, -39.10)
    xs = sorted({X0 - .26, -.7, 1.0, grate[0], grate[2], 7.6, 9.3, X1 + .26, 4.0})
    zs = sorted({Z0 - .26, -43.2, -41.5, grate[1], grate[3], -37.6, -35.8, Z1 + .26})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            if a >= grate[0] - .01 and b <= grate[2] + .01 and c >= grate[1] - .01 and d <= grate[3] + .01:
                continue
            k.box((a + .005, -.05, c + .005), (b - .005, 0, d - .005), 'plate', 0)
    k.channel(grate, 'neon', 4, SIGN)
    k.box((DX0 - .1, -.01, DZ0 - .44), (DX1 + .1, .005, DZ0 - .10), 'hazard', 0, faces=4)
    # The way: from the arch to the mark, from the mark to the block.
    for a, b in (((-1.5, -39.85), (9.0, -39.75)), ((MX - .05, MZ + .74), (MX + .05, -39.85))):
        k.box((a[0], -.01, a[1]), (b[0], .0045, b[1]), 'ora', 0, faces=4)
    k.word('В КОРПУС', (.45, .008, -40.12), 'T', .26, 1.5, '#a8481c', yaw=90)
    # The mark: a black disc in a yellow ring, two soles.
    for r, y, m in ((.74, .006, 'yell'), (.63, .010, 'mat')):
        k.tube((MX, -.02, MZ), (MX, y, MZ), r, m, n=48)
    for s in (-1, 1):
        k.obox((MX + s * .13, .008, MZ + .02), (.095, .012, .27), 'line', ry=-s * .10, cut=0, faces=4)
    k.word('СТОЯТЬ ЗДЕСЬ', (MX, .008, MZ + 1.02), 'T', .22, 1.45, '#b9913a', yaw=180)


def south(k):
    """Behind the desk: racks with things, the gate of a lift in pale light."""
    s = k.side('+z')
    a, b, h, deep = PLAN['bay']
    k.plates(s, X0 - .2, a - .30, 0, HIGH, rows=2)
    k.plates(s, b + .30, X1 + .2, 0, HIGH, rows=2)
    for t in (a - .16, b + .16):
        k.post(s, t, 0, TOP, half=.17, d=-.24)
    # The recess, its floor of bars, ribs along its sides.
    s.box(a - .1, b + .1, -.4, -.3, 0, deep + .1, 'dark', 0, dens=2)
    s.box(a, b, -.03, .004, .0, deep, 'grate', 0)
    s.box(a - .02, b + .02, -.05, .008, -.03, .02, 'steel', .004)
    s.box(a, b, h, h + .1, 0, deep, 'dark', 0)
    for t0, t1 in ((a - .08, a), (b, b + .08)):
        s.box(t0, t1, 0, h, 0, deep, 'upper', 0)
    for i in range(3):
        d = .28 + i * .42
        for t0, t1 in ((a, a + .07), (b - .07, b)):
            s.box(t0, t1, 0, h, d, d + .12, 'dark', .015)
        s.box(a, b, h - .09, h, d, d + .12, 'dark', .015)
    # The gate: two yellow leaves with beams across, rams, a hatched rim.
    m = (a + b) / 2
    s.box(a, b, 0, h, deep, deep + .06, 'dark', 0)
    for t0, t1, q in ((a + .10, m - .02, 1), (m + .02, b - .10, -1)):
        s.box(t0, t1, .10, h - .12, deep - .08, deep, 'yell', .02)
        rim = (t0, t0 + .17) if q > 0 else (t1 - .17, t1)
        s.box(*rim, .10, h - .12, deep - .10, deep - .07, 'hazard', 0)
        u0, u1 = (t0 + .24, t1) if q > 0 else (t0, t1 - .24)
        for y0, y1 in ((.22, .78), (1.02, 1.58), (2.16, 2.72)):
            k.block(s, [(u0, y0 + .12), (u0, y1 - .12), (u0 + .12, y1), (u1 - .05, y1), (u1 - .05, y0), (u0 + .12, y0)], deep - .07, deep - .19, 'yell', .035, .018)
        for y in (.90, 1.87):
            s.tube((u0 + .05, y, deep - .16), (u1 - .35, y, deep - .16), .045, 'dark', n=14)
            s.tube((u1 - .36, y, deep - .16), (u1 - .04, y, deep - .16), .026, 'steel', n=12)
        s.box(u1 - .14, u1, 1.72, 2.02, deep - .16, deep - .06, 'dark', .02)
    s.box(m - .30, m - .10, 1.78, 1.96, deep - .175, deep - .15, 'red', .004)
    k.tube_lamp(s.p(a + .25, h - .16, .20), s.p(b - .25, h - .16, .20), 34, (0, -1, .75), spread=160)
    k.tube_lamp(s.p(a + .7, h - .30, .10), s.p(b - .7, h - .30, .10))
    k.cone(s.p(m, h - .2, .1), s.p(m, 0, -1.6), TUBE, 15, 130, reach=6)
    # Its lintel; what one reads over the racks.
    k.block(s, [(a - .34, h), (a - .34, h + .30), (a - .10, h + .48), (b + .10, h + .48), (b + .34, h + .30), (b + .34, h)], .2, -.30, 'dark', .06, .025)
    k.word('ПОДЪЁМНИК · ТОЛЬКО КАРАУЛ', s.p(m, h + .23, -.31), s.inward(), .15, 2.6, '#c9c3a4')
    k.plates(s, X0 - .2, a - .34, HIGH, TOP, rows=2)
    k.plates(s, b + .34, X1 + .2, HIGH, TOP, rows=2)
    k.plates(s, a - .34, b + .34, h + .5, TOP, rows=1)
    k.word('01', s.p(10.0, 4.32, -.035), s.inward(), 1.35, 1.8, '#8d8b74')
    k.word('ГОРИЗОНТ', s.p(10.0, 3.42, -.035), s.inward(), .20, 1.3, '#8d8b74')
    for x0, x1 in ((-2.0, .7), (7.3, 10.2)):
        k.tube_lamp(s.p(x0, 3.12, -.30), s.p(x1, 3.12, -.30), 15, (0, -1, .55), drop=.6)
    for x0, x1 in ((-.9, 1.4), (6.6, 8.9)):
        k.tube_lamp(s.p(x0, 2.90, -.38), s.p(x1, 2.90, -.38), 9, (0, -1, .45), drop=.8)
    k.cone(s.p(8.6, 2.85, -.5), s.p(8.6, 0, -.9), TUBE, 9, 140, reach=5)
    k.cone(s.p(.1, 2.85, -.5), s.p(.1, 0, -.9), TUBE, 9, 140, reach=5)
    rack(k, BODY['jin_bags_w'], 'ВЕЩИ  А — К')
    rack(k, BODY['jin_bags_e'], 'ВЕЩИ  Л — Я')


def rack(k, b, text):
    r = k.r
    x0, _, z0, x1, h, z1 = b
    n = max(2, round((x1 - x0) / 1.25))
    for i in range(n + 1):
        x = x0 + .03 + (x1 - x0 - .06) * i / n
        for z in (z0 + .03, z1 - .03):
            k.box((x - .03, 0, z - .03), (x + .03, h, z + .03), 'yell' if z < z0 + .1 else 'dark', .006)
    ys = (.10, .62, 1.14, 1.66)
    for y in ys:
        k.box((x0, y - .035, z0), (x1, y, z1), 'dark', .006)
        k.box((x0, y - .045, z0 - .012), (x1, y + .012, z0), 'steel', .004)
    k.box((x0, h - .05, z0 - .01), (x1, h, z1), 'dark', .01)
    for i in range(n):
        p, q = x0 + .08 + (x1 - x0 - .06) * i / n, x0 - .02 + (x1 - x0 - .06) * (i + 1) / n
        for y in ys:
            t = p
            while t < q - .2:
                s = min(r.choice([.30, .36, .42, .52]), q - t)
                if s < .2:
                    break
                v = r.random()
                if v < .60:
                    crate(k, (t + .01, y, z0 + .04), (t + s - .01, y + r.choice([.26, .32, .38]), z1 - .05), r.choice(['upper', 'wall', 'upper', 'pale', 'yell']))
                elif v < .88:
                    sack(k, t + s / 2, y, (z0 + z1) / 2, min(1.0, s / .36), r.choice(['cloth', 'pale', 'cloth', 'blanket']))
                t += s
    c = (x0 + x1) / 2
    k.box((c - .8, h + .06, z0 - .02), (c + .8, h + .34, z0 + .03), 'dark', .015)
    k.word(text, (c, h + .20, z0 - .026), (0, 0, -1), .17, 1.4, '#c9c3a4')


def desk(k):
    """A black block with yellow plates on its front, a line of red under its lip."""
    w = Side(k, [DX0, 0, Z0, DX1, DH, DZ0], '+z')
    k.box((DX0 + .06, 0, DZ0 + .10), (DX1 - .06, DH - .08, DZ1 - .06), 'dark', .02)
    w.box(DX0 + .02, DX1 - .02, 0, .10, .04, .3, 'hazard', 0)
    c = (DX0 + DX1) / 2
    for s in (-1, 1):
        o = c + s * (DX1 - DX0) / 2
        k.block(w, [(o - s * .02, .13), (o - s * .02, .90), (o - s * .92, .90), (o - s * 1.12, .70), (o - s * 1.12, .33), (o - s * .92, .13)], .14, .0, 'yell', .045, .022)
        a, b = sorted((o - s * .22, o - s * .80))
        w.box(a, b, .36, .66, -.010, .02, 'dark', .012)
        for i in range(4):
            u0, u1 = sorted((o - s * (.28 + i * .13), o - s * (.36 + i * .13)))
            w.box(u0, u1, .42, .60, -.016, -.004, 'upper', .004)
        a, b = sorted((o - s * 1.155, o - s * 1.185))
        w.box(a, b, .20, .83, .02, .08, 'neon', 0)
    k.block(w, [(c - .78, .13), (c - .78, .78), (c - .66, .90), (c + .66, .90), (c + .78, .78), (c + .78, .13)], .14, .02, 'upper', .04, .02)
    k.word('ОФОРМЛЕНИЕ', w.p(c, .60, .012), w.inward(), .16, 1.1, '#d9a24a')
    w.box(c - .5, c + .5, .36, .385, .008, .03, 'neon', 0)
    # The top: a slab with a steel lip, the red line under it.
    k.box((DX0 - .02, DH - .085, DZ0 - .02), (DX1 + .02, DH, DZ1 + .02), 'dark', .018)
    k.box((DX0 + .02, DH - .058, DZ0 - .030), (DX1 - .02, DH - .030, DZ0 - .015), 'steel', .004)
    k.box((DX0 + .10, DH - .100, DZ0 + .03), (DX1 - .10, DH - .085, DZ0 + .05), 'neon', 0)
    # Where the palm goes, before the mark; screens that look at the officer; a tray of tags.
    k.box((MX - .20, DH, DZ0 + .03), (MX + .20, DH + .030, DZ0 + .36), 'dark', .012)
    k.box((MX - .15, DH + .028, DZ0 + .07), (MX + .15, DH + .034, DZ0 + .31), 'scr2', 0)
    for i in range(5):
        x = MX - .085 + i * .042
        k.box((x - .013, DH + .033, DZ0 + .20 - .03 * (i in (1, 2, 3))), (x + .013, DH + .037, DZ0 + .28), 'cyan', 0)
    k.box((MX - .07, DH + .033, DZ0 + .10), (MX + .07, DH + .037, DZ0 + .19), 'cyan', 0)
    for x, a in ((4.75, .16), (5.42, -.16)):
        F = Face(k, (x, DH + .32, DZ0 + .36), a, .10)
        F.box(-.31, .31, -.19, .20, -.05, -.004, 'dark', .015)
        F.box(-.29, .29, -.17, .18, -.006, .0, 'scr2', 0)
        F.box(-.25, -.02, .06, .13, -.001, .004, 'cyan', 0)
        for j in range(4):
            F.box(-.25, .02 + .05 * (j % 3), .01 - j * .04, .025 - j * .04, -.001, .004, 'scr', 0)
        F.box(.08, .25, -.12, .13, -.001, .003, 'back', 0)
        F.box(-.20, .20, -.10, .10, -.060, -.045, 'upper', .008)
        F.box(-.12, -.09, .13, .15, -.056, -.045, 'neon', 0)
        k.tube((x, DH, DZ0 + .40), (x, DH + .16, DZ0 + .38), .025, 'steel', n=10)
        k.box((x - .12, DH, DZ0 + .30), (x + .12, DH + .015, DZ0 + .52), 'dark', .005)
    k.box((3.35, DH, DZ0 + .12), (3.85, DH + .06, DZ0 + .40), 'upper', .01)
    for i in range(6):
        k.obox((3.42 + i * .07, DH + .075, DZ0 + .26), (.045, .09, .16), 'ora' if i % 3 else 'pale', rz=.25, cut=.006)
    k.obox((4.15, DH + .012, DZ0 + .50), (.30, .012, .21), 'line', ry=.2, cut=.002)


def portal(k):
    """Two black posts up to the roof, a cage beside the officer, a narrow sign over the desk, the great sign over it."""
    for key, s in (('jin_post_w', -1), ('jin_post_e', 1)):
        x0, _, z0, x1, _, z1 = BODY[key]
        k.box((x0, 0, z0), (x1, TOP, z1), 'dark', .03)
        k.box((x0 - .03, 0, z0 - .03), (x1 + .03, .55, z1 + .03), 'yell', .025)
        k.box((x0 - .034, .06, z0 - .034), (x1 + .034, .26, z1 + .034), 'hazard', 0)
        c = (x0 + x1) / 2
        k.box((c - .13, 1.34, z0 - .05), (c + .13, 1.70, z0), 'black', .012)
        k.word('Х', (c, 1.52, z0 - .056), (0, 0, -1), .20, .2, '#ff5030', 2.2)
        k.box((c - .10, 1.80, z0 - .03), (c + .10, 2.02, z0), 'upper', .008)
        # A cage from the post to the officer's place.
        e = x1 if s < 0 else x0
        a, b = sorted((e, e - s * .62))
        k.box((a, DH, z0 + .14), (b, 2.42, z0 + .148), 'grate', 0)
        e = b if s < 0 else a
        k.box((e - .02, DH, z0 + .12), (e + .02, 2.42, z0 + .17), 'dark', .006)
        for y in (3.1, 5.6):
            k.box((x0 - .05, y, z0 - .05), (x1 + .05, y + .16, z1 + .05), 'yell', .015)
    a, b = BODY['jin_post_w'][3], BODY['jin_post_e'][0]
    z = (BODY['jin_post_w'][2] + BODY['jin_post_w'][5]) / 2
    k.box((a, 2.42, z - .09), (b, 2.56, z + .09), 'dark', .015)
    k.box((a + .3, 2.40, z - .02), (b - .3, 2.425, z + .02), 'cold', 0)
    k.area(((a + b) / 2, 2.38, z), (0, -1, .12), b - a - .7, .10, TUBE, 13, 150)
    k.cone((4.0, 2.36, z), (4.0, .9, z + .9), TUBE, 9, 150, reach=4)
    m = (a + b) / 2
    k.shield((m, 2.83, z - .06), 3.5, .32, [('ЛИЦОМ К СТОЛУ  ·  РУКИ НА ВИДУ', .17, 0, 2.7)], yaw=math.pi, glow=9)
    x, y, sz, W, H = PLAN['sign']
    k.shield((x, y, sz), W, H, [('КАТОРГА «ТИШИНА»', .20, .33, 2.7), ('ПРИЁМ ЗАКЛЮЧЁННЫХ', .40, -.14, 4.1)], yaw=math.pi, glow=52)
    F = Face(k, (x, y, sz), math.pi)
    for v in (.17, -.42):
        F.box(-1.7, 1.7, v - .012, v + .012, .172, .175, 'dark', 0)
    k.cone((x, y - .2, sz - .4), (x, .5, -42.0), SIGN, 16, 130, reach=8)
    for s in (-1, 1):
        k.area((x + s * (W / 2 + .25), y, sz - .05), (s, .3, -.3), .5, 1.0, LIT, 20, 175)


def pipes(k):
    xw, xe, y, r = PLAN['pipes']
    for x in (xw, xe):
        k.fat((x, y, Z0 - .2), (x, y, Z1 + .2), r, 'ora', step=2.2, n=44)
        for z in (-43.4, -36.2):
            k.box((x - .10, y + r, z - .06), (x + .10, TOP, z + .06), 'dark', .01)
    for x, h, q, m in ((1.15, 5.95, .11, 'steel'), (1.45, 6.10, .07, 'yell'), (6.75, 6.02, .13, 'steel'), (9.35, 6.05, .10, 'upper'), (9.70, 6.12, .07, 'ora')):
        k.run((x, h, Z0 - .2), (x, h, Z1 + .2), q, m, 1.9, 'dark', n=14)


def west(k):
    w = k.side('-x')
    a, b = DOORS['corridor']
    k.plates(w, Z0 - .2, -42.14, 0, HIGH, rows=2, step=1.4)
    robes(k, w)
    k.post(w, -42.0, 0, TOP, half=.14)
    e = a - 1.29
    k.plates(w, -41.86, e, 0, HIGH, rows=1, step=1.7)
    c = (-41.86 + e) / 2
    w.box(c - .74, c + .74, .98, 2.46, -.05, .1, 'dark', .025)
    w.box(c - .69, c + .69, 1.03, 2.41, -.056, -.04, 'black', 0)
    w.box(c - .69, c + .69, 2.14, 2.16, -.061, -.05, 'neon', 0)
    k.word('ПОРЯДОК', w.p(c, 2.28, -.062), w.inward(), .15, 1.1, '#ff7a3a', 1.6)
    for i, text in enumerate(('1. ВЕЩИ СДАТЬ', '2. РОБУ НАДЕТЬ', '3. БРАСЛЕТ НЕ СНИМАТЬ', '4. СРОК ИДЁТ С ЭТОЙ МИНУТЫ')):
        k.word(text, w.p(c, 1.98 - i * .25, -.062), w.inward(), .105, 1.26, '#f0d9b0', .8)
    k.gate(w, a, b, 'КОРПУС 1', deep=.6, jaw=(1.1, .72), gaps=(.12, .25))
    k.area(w.p((a + b) / 2, 2.62, -.40), tuple(w.inward()), 1.7, .3, LIT, 8, 175)
    k.cone(w.p((a + b) / 2, 2.35, -.35), w.p((a + b) / 2, 0, -1.0), SIGN, 8, 140, reach=4.5)
    # The frame round the two lockers of the place.
    p, q = PLAN['lockers']
    for t0, t1 in ((p - .10, p - .005), (q + .005, q + .10)):
        w.box(t0, t1, 0, 2.46, -.62, .2, 'dark', .02)
        w.box(t0 - .003, t1 + .003, .03, .30, -.626, -.3, 'hazard', 0)
    w.box(p - .1, q + .1, 2.03, 2.46, -.60, .2, 'dark', .02)
    w.box(p - .11, q + .11, 2.00, 2.05, -.64, -.57, 'yell', .010)
    w.box(p + .05, q - .05, 2.005, 2.03, -.54, -.49, 'cold', 0)
    k.lit(w, (p + q) / 2, 2.25, -.645, .98, .20, 'ИЗЪЯТОЕ', 'signo', '#1c0c07')
    k.area(w.p((p + q) / 2, 2.0, -.52), (0, -1, 0), .05, q - p - .1, TUBE, 3.5, 160)
    k.plates(w, q + .1, Z1 + .2, 0, HIGH, rows=2)
    k.plates(w, a - 1.29, p - .1, 0, HIGH, rows=1, step=9, d=.06)
    watch(k, w)


def robes(k, w):
    """A corner to change in: a rail with yellow robes, a lamp, a screen on posts, a crate for one's own things."""
    x0, _, z0, x1, h, z1 = BODY['jin_robes']
    w.box(z0, z1, .06, 2.0, -.03, .1, 'dark', .02)
    w.box(z0 + .04, z1 - .04, .10, .46, -.46, .0, 'upper', .02)
    for t in (z0 + .1, (z0 + z1) / 2, z1 - .1):
        w.box(t - .02, t + .02, 1.84, 1.90, -.42, .0, 'dark', .006)
    w.tube((z0 + .04, 1.86, -.32), (z1 - .04, 1.86, -.32), .018, 'steel', n=10)
    for i in range(4):
        coat(k, X0 + .30, 1.86, z0 + .32 + i * .58, 'yell', 'dark', L=1.05)
        w.box(z0 + .12 + i * .56, z0 + .56 + i * .56, .46, .54 + .05 * (i % 2), -.42, -.08, ('yell', 'pale', 'yell', 'blanket')[i], .03)
    cx0, cz0, cx1, cz1 = PLAN['cabin']
    for z in (cz0 + .02, cz1 - .06):
        k.box((cx0 - .01, 0, z), (cx1 + .01, 2.05, z + .06), 'dark', .012)
    k.box((cx0 + .02, .16, cz0 + .06), (cx1 - .02, 1.98, cz1 - .06), 'wall', .012)
    k.box((cx0, 1.97, cz0), (cx1, 2.05, cz1), 'yell', .010)
    k.word('ПЕРЕОДЕТЬСЯ', (cx1 + .004, 1.62, (cz0 + cz1) / 2), (1, 0, 0), .17, 1.3, '#2a2a22')
    k.tube_lamp((-2.0, 2.45, -44.72), (-.8, 2.45, -44.72), 9, (0, -1, .4), drop=.5)
    k.cone((-1.4, 2.4, -44.6), (-1.6, 0, -43.7), TUBE, 6, 140, reach=4)


def watch(k, w):
    """High over the block's door the guards' window: a cold room behind slats, somebody stands in it."""
    a, b, y0, y1, deep = -41.0, -36.4, 3.62, 4.92, 1.0
    k.plates(w, Z0 - .2, a - .22, HIGH, TOP, rows=2)
    k.plates(w, b + .22, Z1 + .2, HIGH, TOP, rows=2)
    k.plates(w, a - .22, b + .22, HIGH, y0 - .18, rows=1)
    k.plates(w, a - .22, b + .22, y1 + .18, TOP, rows=1)
    for p, q in ((a - .22, a), (b, b + .22)):
        w.box(p, q, y0 - .1, y1 + .1, -.16, .2, 'dark', .03)
    for p, q in ((y0 - .2, y0), (y1, y1 + .2)):
        w.box(a - .1, b + .1, p, q, -.20, .2, 'dark', .03)
    w.box(a - .16, b + .16, y0 - .205, y0 - .165, -.215, -.19, 'yell', .005)
    w.box(a, b, y0, y1, deep, deep + .05, 'upper', 0)
    w.box(a, b, y1, y1 + .05, .1, deep, 'dark', 0)
    w.box(a, b, y0 - .05, y0, .1, deep, 'dark', 0)
    for p, q in ((a - .05, a), (b, b + .05)):
        w.box(p, q, y0, y1, .1, deep, 'dark', 0)
    for i in range(4):
        p = a + .25 + i * 1.08
        w.box(p, p + .92, y0 + .50, y0 + 1.08, deep - .06, deep - .02, 'back' if i != 2 else 'dim', .004)
    k.area(w.p((a + b) / 2, y0 + .8, deep - .10), w.inward(), b - a - .4, .6, (.42, .66, 1), 12, 175)
    # Somebody.
    x, _, z = w.p(-39.5, 0, .55)
    k.ball((x, y0 + .92, z), (.10, .13, .10), 'black', 14)
    k.ball((x, y0 + .50, z), (.15, .30, .24), 'black', 16)
    n = 7
    for i in range(n):
        y = y0 + (i + .5) * (y1 - y0) / n
        k.slant(w, a, b, (y - .02, .04), (y + .02, .12), .006, 'dark', 0)
    for t in (a + (b - a) / 3, a + (b - a) * 2 / 3):
        w.box(t - .04, t + .04, y0, y1, -.02, .10, 'dark', .01)


def north(k):
    n = k.side('-z')
    k.plates(n, X0 - .2, 1.02, 0, HIGH, rows=2)
    k.post(n, 1.14, 0, TOP, half=.14)
    # The scale of heights.
    a, b = 1.35, 3.85
    n.box(1.26, 3.94, 0, .24, .0, .2, 'dark', .02)
    n.box(a, b, .25, 2.46, -.01, .2, 'pale', .02)
    n.box(1.26, 3.94, 2.47, HIGH, .0, .2, 'upper', .03)
    for i in range(12):
        y = 1.10 + i * .10
        half = i % 5 == 0
        for t0, t1 in (((a + .02, b - .02),) if half else ((a + .02, a + .52), (b - .52, b - .02))):
            n.box(t0, t1, y - (.012 if half else .006), y + (.012 if half else .006), -.016, .0, 'dark', 0)
        if i % 2 == 0:
            for t in (a + .70, b - .70):
                k.word(str(110 + i * 10), n.p(t, y + (.055 if half else 0), -.019), n.inward(), .085, .24, '#1a1a18')
    k.tube_lamp(n.p(a + .1, 2.72, -.42), n.p(b - .1, 2.72, -.42), 15, (0, -1, -.62), drop=.5)
    k.cone(n.p(2.6, 2.7, -.45), n.p(2.6, .9, -1.0), TUBE, 8, 140, reach=4)
    k.post(n, 4.08, 0, TOP, half=.14)
    # The bench of those who wait: a bar to be fastened to.
    for t0, t1 in ((4.24, 6.94), (6.96, 9.02)):
        k.bay(n, t0, t1, 'armour', None, shoulder=False)
        n.box(t0, t1, 2.50, HIGH, .0, .2, 'upper', .03)
    x0, _, z0, x1, h, z1 = BODY['jin_row']
    k.box((x0, .36, z0), (x1, .44, z1), 'dark', .015)
    m = 4
    for i in range(m):
        p, q = x0 + (x1 - x0) * i / m + .035, x0 + (x1 - x0) * (i + 1) / m - .035
        c = (p + q) / 2
        k.box((p, .43, z0 + .08), (q, .465, z1 - .01), 'steel', .012)
        k.box((p, .50, z0), (q, h, z0 + .05), 'upper', .015)
        k.tube((c - .05, .97, z0 + .10), (c + .05, .97, z0 + .10), .030, 'steel', n=12)
        for u in (-.04, .04):
            hose(k, [(c + u, .95, z0 + .11), (c + u * 2, .80, z0 + .13), (c + u * 2.4, .72, z0 + .12)], .006, 'steel', 4)
    for i in range(m + 1):
        x = x0 + (x1 - x0) * i / m
        k.box((x - .03, 0, z0 + .06), (x + .03, .37, z1 - .08), 'yell', .010)
        k.box((x - .02, .44, z0), (x + .02, .66, z1 - .12), 'dark', .010)
    k.tube((x0 - .1, 1.00, z0 + .10), (x1 + .1, 1.00, z0 + .10), .022, 'yell', n=12)
    for x in (x0 - .05, (x0 + x1) / 2, x1 + .05):
        k.box((x - .03, .96, z0 - .02), (x + .03, 1.04, z0 + .12), 'dark', .008)
    k.tube_lamp(n.p(5.0, 2.62, -.30), n.p(7.6, 2.62, -.30), 12, (0, -1, -.35), drop=.6)
    k.cone(n.p(6.9, 2.6, -.35), n.p(6.9, 0, -.8), TUBE, 8, 145, reach=4.5)
    k.post(n, 9.16, 0, TOP, half=.14)
    k.bay(n, 9.32, X1 + .2, 'tall', None, shoulder=False)
    n.box(9.32, X1 + .2, 2.50, HIGH, .0, .2, 'upper', .03)
    k.plates(n, X0 - .2, 4.0, HIGH, TOP, rows=2)
    k.plates(n, 4.16, X1 + .2, HIGH, TOP, rows=2)
    k.word('МОЛЧАТЬ', n.p(6.6, 3.92, -.035), n.inward(), .62, 3.2, '#8d8b74')


def east(k):
    e = k.side('+x')
    a, b = DOORS['stairs']
    over = lambda t0, t1: e.box(t0, t1, 2.50, HIGH, .0, .2, 'upper', .03)
    k.bay(e, Z0 - .2, -43.62, 'tall', None, shoulder=False)
    over(Z0 - .2, -43.62)
    k.post(e, -43.46, 0, TOP, half=.14)
    k.bay(e, -43.30, a - 1.42, 'mesh', None, shoulder=False)
    over(-43.30, a - 1.42)
    k.gate(e, a, b, 'К ЛЕСТНИЦЕ', deep=.8, jaw=(1.1, .92), gaps=(.12, .25))
    e.box(a - 1.42, b + 1.34, 0, HIGH, .10, .2, 'upper', 0)
    k.area(e.p((a + b) / 2, 2.62, -.40), tuple(e.inward()), 1.7, .3, LIT, 7, 175)
    k.cone(e.p((a + b) / 2, 2.35, -.35), e.p((a + b) / 2, 0, -1.2), SIGN, 7, 140, reach=4.5)
    k.post(e, -37.40, 0, TOP, half=.14)
    k.bay(e, -37.24, -35.5, 'cabinet', 'warm', shoulder=False)
    over(-37.24, -35.5)
    k.post(e, -35.36, 0, TOP, half=.12)
    k.bay(e, -35.22, Z1 + .2, 'pipes', None, shoulder=False)
    over(-35.22, Z1 + .2)
    k.plates(e, Z0 - .2, Z1 + .2, HIGH, TOP, rows=2)


def arch(k):
    """The arch that looks through whoever comes: black blocks, red light on their inner sides."""
    n, s = BODY['jin_arch_n'], BODY['jin_arch_s']
    H = 2.36
    for (x0, _, z0, x1, h, z1), q in ((n, 1), (s, -1)):
        inner, outer = (z1, z0) if q > 0 else (z0, z1)
        A = [(x0 - .06, 0, outer), (x1 + .06, 0, outer), (x1 + .06, 0, inner), (x0 - .06, 0, inner)]
        B = [(x0 + .04, H, outer), (x1 - .04, H, outer), (x1 - .04, H, inner), (x0 + .04, H, inner)]
        loft(k, A, B, 'dark', .03)
        c = (x0 + x1) / 2
        for u in (-.13, .13):
            a, b = sorted((inner - q * .002, inner + q * .012))
            k.box((c + u - .018, .25, a), (c + u + .018, 2.2, b), 'neon', 0)
        a, b = sorted((inner - q * .02, inner + q * .010))
        k.box((c - .06, .30, a), (c + .06, 2.1, b), 'black', .004)
        for d, x in ((-1, x0 - .035), (1, x1 + .035)):
            k.box((min(x, x + d * .03), .55, min(outer, inner) + .06), (max(x, x + d * .03), 1.75, max(outer, inner) - .06), 'yell', .012)
        k.box((x0 - .10, 0, z0 - .04), (x1 + .10, .12, z1 + .04), 'hazard', 0)
    k.box((n[0] - .02, H, n[2] - .02), (n[3] + .02, H + .40, s[5] + .02), 'dark', .04)
    k.box((n[0] + .10, H - .015, n[5] + .1), (n[3] - .10, H + .005, s[2] - .1), 'neon', 0)
    c, m = (n[0] + n[3]) / 2, (n[2] + s[5]) / 2
    for d in (-1, 1):
        x = c + d * .285
        k.box((min(x, x - d * .03), H + .09, m - .82), (max(x, x - d * .03), H + .31, m + .82), 'signo', 0)
        k.word('ПО ОДНОМУ', (x + d * .005, H + .20, m), (d, 0, 0), .15, 1.4, '#1c0c07')
        k.area((x + d * .03, H + .2, m), (d, -.3, 0), 1.6, .2, LIT, 4, 175)
    for z in (n[2] + .1, s[5] - .1):
        k.box((c - .05, H + .4, z - .05), (c + .05, TOP, z + .05), 'dark', .01)
    for d in (-1, 1):
        k.area((c, 1.3, m), (0, 0, d), .3, 1.8, (1, .05, .02), 2.2, 178)


def roof(k):
    k.box((X0 - .3, TOP, Z0 - .3), (X1 + .3, TOP + .1, Z1 + .3), 'dark', 0, dens=2)
    for z in (-43.4, -40.7, -38.2, -36.0):
        k.box((X0, TOP - .34, z - .13), (X1, TOP - .30, z + .13), 'upper', .008)
        k.box((X0, TOP - .30, z - .02), (X1, TOP, z + .02), 'dark', 0)
    k.tray('x', -40.0, X0, X1, 6.02, .22, 6)
    k.tray('z', 4.9, Z0, Z1, 5.84, .18, 5)
    # Hoses that hang in loops.
    for P, q in (([(9.3, 5.9, -36.4), (9.2, 3.7, -36.2), (8.7, 3.6, -36.0), (8.6, 5.6, -35.7)], .028), ([(9.9, 5.9, -36.9), (9.8, 4.2, -36.6), (9.3, 4.0, -36.4), (9.1, 5.9, -36.1)], .022), ([(.9, 5.9, -36.2), (1.0, 4.0, -36.0), (1.4, 4.2, -35.8), (1.5, 5.9, -35.6)], .024)):
        hose(k, P, q, 'rubber', 14)
    k.flood((10.55, 5.7, -44.2), (5.4, 0, -40.4), 150, arm=(10.55, TOP - .3, -44.6))
    k.flood((10.55, 5.7, -34.9), (6.4, 0, -39.4), 60, cells=(3, 2), size=.5, arm=(10.55, TOP - .3, -34.6), air=.2)
    k.flood((MX, 6.0, MZ + 1.5), (MX, 0, MZ), 92, cells=(2, 2), size=.40, angle=42, arm=(MX, TOP, MZ + 1.7), air=.8, reach=9)
    k.beam([MX - .62, 0, MZ - .62, MX + .62, 5.9, MZ + .62], FLOOD, .26, slant=(0, -.24), soft=.55, foot=.2)


def main():
    k = Jail('intake', 71, ROOM)
    walk = grid(ROOM, 1.5, (1.65,), .4) + grid(ROOM, 2.6, (1.1,), .5)
    solid = [*BODY.values(), [DX0, 0, DZ0, DX1, DH, DZ1]]
    walk = [p for p in walk if not any(b[0] - .1 < p[0] < b[3] + .1 and p[1] < b[4] + .1 and b[2] - .1 < p[2] < b[5] + .1 for b in solid)]
    walk += [(MX, 1.65, MZ), (12.6, 1.65, -39.8), (15.0, 2.0, -39.8), (18.0, 3.4, -39.8), (-3.6, 1.65, -38.1), (-6.0, 1.65, -38.1), (-10.0, 1.65, -38.1), (-16.0, 1.65, -38.1)]
    k.room('intake', 26, sun=0, eyes=walk)
    floor(k)
    south(k)
    desk(k)
    north(k)
    east(k)
    west(k)
    arch(k)
    flat = [[b[0], b[2], b[3], b[5]] for b in solid]
    k.specks([X0, 0, Z0, X1, 3, Z1], flat, step=1.7)
    for p in ((4, 1.5, -36.6), (4, .9, -36.6), (-2.0, 1.4, -36.0), (-2.0, .6, -36.0), (-2.0, 1.4, -35.3), (-2.0, .6, -35.3), (-2.32, 1.23, PLAN['switches'][0]), (11.12, 1.23, PLAN['switches'][1]), (-2.5, 1.2, -38.1), (11.4, 1.2, -39.8), (MX, 1.6, MZ), (MX, .8, MZ)):
        k.probe(p)
    k.room('intake_high', 12, sun=0, eyes=walk)
    portal(k)
    pipes(k)
    roof(k)
    k.lift(PLAN['lift'])
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
