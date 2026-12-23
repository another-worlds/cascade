"""«Досмотр» and the way out to the ship (city stage 4, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_customs.py -- [grey|draft|final|nocull]

What glows at the end of «Терминал 1». As the customs of Teasa in Lorville
(ПВ-050): dark steel, haze, flat cyan-white lamps that hang tilted under the
ceiling and lay long pools over dark plates, black ribbed ducts, a room for
interviews behind a mesh. One walks through a scanner whose ring of light runs
along with the body; the bags ride through a tunnel of their own; an officer
sits in a warm booth. Then a sleeve of heavy ribs with amber lamps at the feet,
and the day of the berth at its end.

The open air is cut in hub.json (gate, gangway), what stops the body besides
is in customs.json; both make the colliders too (tools/gen-places.mjs).
Writes customs_parts.bin, customs_parts.json and customs_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import City, grid, unit  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'customs.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
XG, _, Z0, _, _, Z1 = R['gate']['box']
XB, _, GZ0, _, GH, GZ1 = R['gangway']['box']
XE, XB = -80.7, -99.8            # where the portals of the terminal end; where the berth's own portal begins
ROOF, BEAM = 5.0, 4.58
ICE, FIRE, DAY = 0xb4ecfa, 0xff8636, 0xffcf9a
SC = PLAN['scanner']
DENS = 22


def eyes():
    out = grid([XG, 0, Z0, XE, 0, Z1], 1.5, (1.65, .9), .5) + grid([XB, 0, GZ0, XG, 0, GZ1], 1.6, (1.65,), .5)
    out += [(x, 1.65, z) for x in (-78, -72, -64, -55, -45, -36) for z in (-19, -16.5, -14)]
    return out + [(x, 1.65, z) for x in (-102, -106, -112, -120) for z in (-20, -16.5, -12)]


def floor(k):
    """Dark plates with inlaid lines, the lane of the scanner marked, the yellow lead on to the ship."""
    k.dens = 32
    k.box((XB, -.5, Z0 - .2), (XE + .1, -.07, Z1 + .2), 'soot', 0, dens=2)
    xs, zs = [XG, -89.4, SC['x'][0], SC['x'][1], XE], [Z0, SC['z'][0], -16.95, SC['z'][1], -13.7, -12.3, Z1]
    k.plates(xs, zs)
    for x in xs[1:-1]:
        k.box((x - .02, -.02, Z0), (x + .02, .003, Z1), 'steel', 0)
    for z in (SC['z'][0], SC['z'][1], -13.7):
        k.box((XG, -.02, z - .02), (XE, .003, z + .02), 'steel', 0)
    n, w, e = (k.ground(0, u) for u in ('-z', '-x', '+x'))
    for a, c in zip(xs, xs[1:]):
        k.stripe(n, a + .014, c - .014, 16.38, 16.62, 'mustard')
    # Before the scanner one waits: a band, two feet, a word.
    m = (SC['z'][0] + SC['z'][1]) / 2
    k.hatch(w, -SC['z'][1] + .1, -SC['z'][0] - .1, 82.86, 83.08, 'mustard', .34)
    k.word(w, -m + .0, 81.35, .34, 'ПО ОДНОМУ', wide=.9, at='middle')
    for o in (-1, 1):
        k.stripe(w, -m - .78 + o * .14 - .06, -m - .78 + o * .14 + .06, 82.30, 82.62, 'mustard')
    k.word(w, 13.0, 81.25, .5, 'Б', at='middle')
    k.chevron(w, 13.0, 82.3, .34)
    # After it: which way.
    k.word(w, -m, 87.35, .9, '1', wide=1.1, at='middle')
    k.chevron(w, -m, 88.95, .42)
    k.word(e, m, -90.7, .42, 'ГОРОД', wide=.75, at='middle')
    k.chevron(e, m, -89.9, .34)
    k.hatch(n, PLAN['booth'][0] + .1, PLAN['booth'][3] - .1, -PLAN['booth'][2] + .12, -PLAN['booth'][2] + .28, 'mustard', .34)
    # The sleeve: a grate down the middle between two rows of plates.
    marks = list(np.arange(XG, XB - .01, -1.3)) + [XB]
    marks = sorted(set(round(float(v), 3) for v in marks))
    k.plates(marks, [GZ0, -18.05, -16.62], gap=.008)
    k.plates(marks, [-16.38, -14.95, GZ1], gap=.008)
    k.box((XB, -.07, -16.62), (XG, .0, -16.38), 'mustard', 0)
    for z in (-18.05, -14.95):
        k.box((XB, -.02, z - .02), (XG, .003, z + .02), 'steel', 0)
    k.word(w, 15.68, 95.9, .42, 'СУДНО', wide=.7, at='middle')
    k.chevron(w, 15.68, 96.8, .34)
    k.dens = DENS


def flat(k, x, y, z, lean, power=0, to=None, wide=1.35, angle=82, air=.28, mat='cold'):
    """A flat lamp in a dark tray on two arms; lean: how it looks toward the lane, in radians round x."""
    c, s = math.cos(lean), math.sin(lean)
    N = np.array((0, -c, -s))
    P = np.array((x, y, z), float)
    k.obox(P - N * .075, (wide + .14, .13, .62), 'dark', rx=lean, cut=.04)
    k.obox(P + N * -.005, (wide, .02, .48), mat, rx=lean, cut=0)
    k.obox(P - N * .15, (wide * .6, .06, .30), 'slate', rx=lean, cut=.015)
    for o in (-1, 1):
        k.box((x + o * wide * .36 - .02, y + .1, z - .02), (x + o * wide * .36 + .02, ROOF, z + .02), 'dark', .005)
    if power:
        q = P + N * .05
        t = np.array(to, float) if to else q + N * (q[1] / max(.2, c))
        k.spot(tuple(q), tuple(t), ICE, power * math.pi * float(((q - t) ** 2).sum()), angle=angle, soft=.35, reach=9, air=air, radius=.20)


def duct(k, p, q, r, sag, bands=2):
    """A black ribbed hose of air, hung in straps."""
    p, q = np.array(p, float), np.array(q, float)
    n = max(4, round(np.linalg.norm(q - p) / .19))
    P = [p + (q - p) * i / n - (0, sag * abs(math.sin(math.pi * bands * i / n)), 0) for i in range(n + 1)]
    for i, (a, b) in enumerate(zip(P, P[1:])):
        m = a + (b - a) * .52
        k.tube(a, m, r, 'rubber', n=18, caps=False)
        k.tube(m, b, r * .87, 'soot', n=18, caps=False)
    for i in range(bands + 1):
        c = P[round(n * i / bands)]
        k.tube(c - (p - q) / np.linalg.norm(p - q) * .05, c + (p - q) / np.linalg.norm(p - q) * .05, r * 1.10, 'mustard', n=18, caps=False)
        k.tube((c[0], c[1] + r, c[2]), (c[0], ROOF, c[2]), .014, 'steel', n=6, caps=False)


def ceiling(k):
    """Beams with knees, plates between them, two ducts, trays of cables."""
    k.box((XG - .3, ROOF, Z0 - .5), (XE + .3, ROOF + .1, Z1 + .5), 'soot', 0, dens=5)
    xs = (-82.0, -84.9, -87.9, -90.8)
    for x in xs:
        k.ibeam((x, BEAM + .2, Z0), (x, BEAM + .2, Z1), .32, .42, 'dark')
        for z, s in ((Z0, 1), (Z1, -1)):
            k.bar((x, 3.55, z + s * .10), (x, BEAM + .02, z + s * .95), .26, .22, 'dark', up=(0, s * .6, .8), cut=.03, more=.08)
            k.box((x - .17, 0, min(z, z + s * .0) - .12), (x + .17, BEAM, max(z, z + s * .0) + .02), 'dark', .03)
    for a, c in zip((XG, *xs[::-1]), (*xs[::-1], XE)):
        if abs(c - a) > 1.4:
            k.box((a + .24, ROOF - .10, Z0 + .3), (c - .24, ROOF - .02, -15.4), 'slate', .03)
            k.box((a + .24, ROOF - .10, -15.2), (c - .24, ROOF - .02, Z1 - .3), 'slate', .03)
    duct(k, (XE - .1, 4.30, -13.05), (XG + .2, 4.30, -13.35), .34, .16, 3)
    duct(k, (XE - .1, 4.40, -18.80), (XG + .2, 4.40, -18.88), .20, .10, 3)
    for z in (-14.05,):
        k.box((XG + .2, 4.40, z - .13), (XE - .1, 4.44, z + .13), 'steel', .008)
        for q in range(4):
            k.tube((XG + .2, 4.465, z - .09 + q * .06), (XE - .1, 4.465, z - .09 + q * .06), .022, ('rubber', 'rust', 'rubber', 'rubber')[q], n=6, caps=False)


def scanner(k):
    """Two arches with a yellow throat and low sides between them; a ring of light runs from one to the other."""
    (xb, xa), (z0, z1), top, d, wide = SC['x'], SC['z'], SC['top'], SC['post'], SC['wide']
    for i, x in enumerate((xa, xb + d)):
        u = k.side([x, 0, 0, 0, 0, 0], '-x')
        k.gate(u, z0, z1, top, corner=.55, jamb=wide, d0=0, d1=d, mat='slate', lit='cold', hatch=i == 0)
        # A line of cold light down each throat.
        for z, s in ((z0, 1), (z1, -1)):
            k.box((x - .40, .45, z - .02 if s > 0 else z - .012), (x - .34, top - .8, z + .012 if s > 0 else z + .02), 'cyan', 0)
        # Over the arch a head up to the beam.
        u.box(z0 - wide, z1 + wide, top + wide + .02, BEAM, .10, d - .10, 'dark', .04)
        # What closes the gap to the north wall.
        u.box(Z0, z0 - wide + .02, 0, BEAM, .06, d - .06, 'dark', .02)
    u = k.side([xa, 0, 0, 0, 0, 0], '-x')
    m = (z0 + z1) / 2
    k.board(u, m, top + wide + .36, 2.7, .40, 'ИДЁТ НАБЛЮДЕНИЕ', 'c-led', d=-.02, spill=(0xff5a22, 6))
    e = k.side([0, 0, 0, xb, 0, 0], '+x')
    k.board(e, m, top + wide + .36, 2.7, .40, 'ВЫХОД В ГОРОД', 'c-name', d=-.02, arrow='^', spill=(0xffd9a0, 4))
    for t in (z0 - .28, z1 + .28):
        u.box(t - .11, t + .11, 1.5, 2.3, -.03, .05, 'dark', .02)
        u.box(t - .07, t + .07, 1.98, 2.22, -.045, -.02, 'cyan', 0)
        for j in range(3):
            u.box(t - .06, t + .06, 1.58 + j * .11, 1.62 + j * .11, -.04, -.02, ('amber', 'cyan', 'cyan')[j], 0)
    # The sides: yellow panels with cut corners in a dark frame, a rail for the ring in the floor.
    for z, s in ((z0 - .15, 1), (z1 + .15, -1)):
        q = k.side([xb + d, 0, z, xa - d, 0, z], '-z' if s > 0 else '+z')
        a, c = xb + d, xa - d
        q.box(a, c, 0, .14, -.02, .2, 'dark', .02)
        q.box(a, c, 1.02, 1.10, -.03, .2, 'dark', .02)
        for i in range(2):
            u0, u1 = a + (c - a) * i / 2 + .03, a + (c - a) * (i + 1) / 2 - .03
            q.box(u0, u1, .16, 1.0, .0, .16, 'mustard', .05)
            q.box(u0 + .16, u1 - .16, .42, .86, -.012, .05, 'dark', .04)
            q.box(u0 + .26, u1 - .26, .62, .66, -.022, .0, 'cyan', 0)
            k.hatch(q, u0 + .1, u1 - .1, .20, .32, 'soot', .24)
        k.box((a, -.01, z + s * .12 - .025), (c, .012, z + s * .12 + .025), 'steel', .004)
        k.bar((a - .1, top + .62, z - s * .12), (c + .1, top + .62, z - s * .12), .16, .2, 'dark', cut=.03)
    k.box((xb + d + .2, top + .46, m - .30), (xa - d - .2, top + .56, m + .30), 'dark', .04)
    k.box((xb + d + .3, top + .445, m - .20), (xa - d - .3, top + .465, m + .20), 'cold', 0)
    k.area(((xa + xb) / 2, top + .42, m), (0, -1, 0), 1.7, .4, ICE, 30)
    # The ring.
    k.room('customs_ring', 26)
    g = len(k.rooms) - 1
    u = k.side([xa - d - .25, 0, 0, 0, 0, 0], '-x')
    k.gate(u, z0 + .07, z1 - .07, top - .10, corner=.50, jamb=.06, d0=-.06, d1=.06, mat='dark', lip=None, lit=None, hatch=False)
    k.gate(u, z0 + .085, z1 - .085, top - .115, corner=.50, jamb=.02, d0=-.022, d1=.022, mat='cyan', lip=None, lit=None, hatch=False)
    for z in (z0 + .05, z1 - .05):
        k.box((xa - d - .34, .0, z - .05), (xa - d - .16, .16, z + .05), 'mustard', .02)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'slide', 'move': [-(xa - xb - 2 * d - .5), 0, 0], 'back': [0, 0, 0], 'speed': .8, 'wait': 1.1})


def belt(k):
    """The bags' own way: a belt with trays through a tunnel, shelves with what was taken behind a mesh."""
    x0, _, z0, x1, h, z1 = PLAN['belt']
    a0, _, b0, a1, H, b1 = PLAN['tunnel']
    s = k.side([x0, 0, z0, x1, 0, z0], '+z')   # its face to the lane
    s.box(x0, x1, .0, .12, .06, .8, 'dark', .02)
    n = 6
    for i in range(n):
        u, v = x0 + (x1 - x0) * i / n + .02, x0 + (x1 - x0) * (i + 1) / n - .02
        s.box(u, v, .12, h - .12, .02, .2, 'mustard' if i % 3 != 1 else 'slate', .035)
        if i % 3 != 1:
            k.hatch(s, u + .08, v - .08, .17, .29, 'soot', .24, .016)
    s.box(x0, x1, h - .12, h + .02, .0, .12, 'dark', .02)
    s.box(x0, x1, h - .07, h - .03, -.012, .01, 'steel', 0)
    k.box((x0 + .1, h - .10, z0 + .12), (x1 - .1, h - .03, z1 - .1), 'rubber', 0)
    k.box((x0, 0, z1 - .10), (x1, h + .02, z1), 'dark', .02)
    # Hoods at the ends, the tunnel with curtains and a screen.
    for u, v in ((x0, x0 + .62), (x1 - .62, x1)):
        k.box((u, h, z0 - .02), (v, h + .52, z1 + .02), 'slate', .07)
        k.box((u - .01, h + .40, z0 - .035), (v + .01, h + .45, z1), 'mustard', .01)
    for u, o in ((x0 + .62, 1), (x1 - .62, -1)):
        k.box((u - .01, h + .02, z0 + .14), (u + .01, h + .40, z1 - .14), 'soot', 0)
    k.box((a0, h + .02, b0), (a1, H, b1), 'slate', .09)
    k.box((a0, 0, b0), (a1, h - .1, b0 + .3), 'slate', .06)
    t = k.side([a0, 0, b0, a1, 0, b0], '+z')
    for y in (h + .06, H - .16):
        t.box(a0 + .06, a1 - .06, y, y + .05, -.02, .02, 'mustard', .006)
    m = (a0 + a1) / 2
    t.box(m - .66, m + .10, h + .20, H - .24, -.03, .04, 'black', .02)
    for j in range(3):
        t.box(m - .60 + j * .22, m - .44 + j * .22, h + .28, h + .42 + (j * 5 % 3) * .06, -.04, -.02, ('amber', 'cyan', 'amber')[j], 0)
    t.box(m + .30, m + .86, h + .22, h + .42, -.02, .04, 'dark', .02)
    t.box(m + .36, m + .46, h + .28, h + .36, -.035, -.01, 'red', 0)
    k.number(t, m + .58, .16, .52, 'Р', 'ink', -.004)
    for u, o in ((a0, -1), (a1, 1)):
        k.box((u + o * .015 - .012, h + .02, z0 + .12), (u + o * .015 + .012, h + .46, z1 - .12), 'soot', 0)
        k.box((u - .06, h + .46, z0 + .05), (u + .06, h + .54, z1 - .05), 'mustard', .015)
        k.box((u + o * .02 - .05, H - .10, b0 + .1), (u + o * .02 + .05, H - .06, b1 - .1), 'signal', 0)
    # Behind: shelves in a lit niche, a mesh before them, the name over it.
    w = k.side([XG, 0, Z0, XE, 0, Z1], '+z')
    c0, c1, deep = x0 + .1, XE - .12, 1.3
    w.box(c0, c1, .95, 2.62, deep, deep + .1, 'wall', 0)
    w.box(c0, c1, 2.58, 2.68, .0, deep, 'dark', 0)
    w.box(c0, c1, .85, .95, .0, deep, 'steel', 0)
    for u in (c0, c1 - .06):
        w.box(u, u + .06, .9, 2.6, .0, deep, 'slate', 0)
    k.goods(w, c0 + .1, c1 - .1, (.95, 1.52, 2.06), .55, deep - .04, ('slate', 'rust', 'mustard', 'teal', 'dark', 'pale'), (.30, .70), (.20, .42), (.04, .22), rim='dark')
    k.netting(w, c0, c1, .98, 2.56, .04, 5)
    w.box(c0 + .2, c1 - .2, 2.52, 2.55, .28, .36, 'cold', 0)
    k.area(w.p((c0 + c1) / 2, 2.50, .32), (0, -1, .5), c1 - c0 - .6, .1, 0xcdeefa, 26)
    w.box(c0 - .1, c1 + .1, 2.66, 3.34, -.12, .3, 'dark', .05)
    w.box(c0 - .1, c1 + .1, 2.70, 2.74, -.14, -.1, 'mustard', .008)
    k.board(w, (c0 + c1) / 2 + .3, 3.02, 2.9, .42, 'БАГАЖ', 'c-shop', d=-.16, tag='yellow|freight', sub='РУЧНАЯ КЛАДЬ · ИНСТРУМЕНТ', spill=(0xffd890, 6))
    k.cladding(w, c0, c1, 3.38, BEAM, [1, 1.6, 1], 1, ('slate', 'wall', 'slate'), .04, .3)
    w.box(c0, c1, 0, .9, .0, .3, 'dark', 0)
    # The trays ride: one step on it is the same row again.
    k.room('customs_belt', 24)
    g = len(k.rooms) - 1
    step, n = .98, int((x1 - x0) / .98)
    for i in range(n):
        x = x1 - .30 - i * step
        z = (z0 + z1) / 2
        k.box((x - .34, h - .02, z - .27), (x + .34, h + .03, z + .27), 'slate', .015)
        for q in (-1, 1):
            k.box((x + q * .33 - .015, h + .0, z - .27), (x + q * .33 + .015, h + .10, z + .27), 'slate', .006)
            k.box((x - .34, h + .0, z + q * .26 - .015), (x + .34, h + .10, z + q * .26 + .015), 'slate', .006)
        k.box((x - .22, h + .03, z - .17), (x + .22, h + .26, z + .17), 'rust', .06)
        k.box((x - .05, h + .26, z - .10), (x + .05, h + .30, z + .10), 'dark', .012)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'loop', 'move': [-step, 0, 0], 'back': [0, 0, 0], 'speed': .24})


def booth(k):
    """The officer's booth: yellow panels, a band of openings with cut corners, warm light, screens."""
    x0, _, z0, x1, h, z1 = PLAN['booth']
    n = k.side([x0, 0, z0, x1, 0, z0], '+z')
    e = k.side([x1, 0, z0, x1, 0, z1], '-x')
    for w, a, c, parts in ((n, x0, x1, 3), (e, z0, z1, 2)):
        w.box(a, c, 0, .12, -.03, .2, 'dark', .02)
        for i in range(parts):
            u, v = a + (c - a) * i / parts + .015, a + (c - a) * (i + 1) / parts - .015
            w.box(u, v, .12, .98, .0, .14, 'mustard' if (i + parts) % 2 else 'slate', .04)
            w.box(u + .14, v - .14, .36, .84, -.012, .04, 'dark', .04)
        k.hatch(w, a + .1, c - .1, .16, .29, 'soot', .24)
        w.box(a - .04, c + .04, .98, 1.05, -.10, .5, 'steel', .015)
        w.box(a, c, 2.36, h - .02, -.10, .3, 'dark', .05)
        w.box(a - .02, c + .02, 2.40, 2.44, -.12, -.07, 'mustard', .008)
        w.box(a - .02, c + .02, h - .10, h - .06, -.12, -.07, 'mustard', .008)
        for i in range(parts + 1):
            u = min(max(a + (c - a) * i / parts, a + .05), c - .05)
            w.box(u - .05, u + .05, 1.0, 2.4, .02, .12, 'dark', .015)
            for o in (-1, 1):
                if a < u + o * .3 < c:
                    w.slab((u + o * .02, 2.06), (u + o * .34, 2.38), .08, .03, .10, 'dark', .01, more=.05)
    k.box((x0 - .3, h - .3, z0 - .08), (x1 + .10, h, z1), 'dark', .04)
    k.box((x0, 0, z1 - .06), (x1, h - .1, z1 + .1), 'pale', 0)
    k.box((x0 - .1, 0, z0), (x0, h - .1, z1), 'wall', 0)
    k.board(n, (x0 + x1) / 2, h + .32, 2.2, .42, 'КОНТРОЛЬ', 'c-name', d=-.06, tag='1', spill=(0xffd9a0, 4))
    # Inside: a desk with two screens and a stamp's lamp, files behind.
    k.box((x0 + .1, .70, z0 + .14), (x1 - .1, .75, z0 + .72), 'steel', .01)
    for x, m in ((x0 + .8, 'cyan'), (x1 - .8, 'amber')):
        k.box((x - .26, .84, z0 + .36), (x + .26, 1.18, z0 + .40), 'black', .012)
        for j in range(3):
            k.box((x - .21, .91 + j * .075, z0 + .398), (x - .21 + (.38, .22, .30)[j], .932 + j * .075, z0 + .406), m, 0)
    b = k.side([x0, 0, z0, x1, 0, z1 - .06], '+z')
    k.goods(b, x0 + .1, x1 - .1, (1.35, 1.75, 2.12), -.30, .0, ('slate', 'rust', 'pale', 'mustard', 'ink'), (.10, .28), (.14, .26), (.01, .06), rim='dark')
    k.box((x0 + .5, h - .36, z0 + .8), (x1 - .5, h - .32, z0 + .9), 'warm', 0)
    k.area(((x0 + x1) / 2, h - .40, (z0 + z1) / 2 - .2), (0, -1, 0), 1.9, 1.0, 0xffc98a, 40)
    k.area(((x0 + x1) / 2, 1.7, z0 + .1), (0, -.3, -1), 2.2, 1.1, 0xffc58a, 7)


def interview(k):
    """Behind the mesh: a table under one hard lamp, two chairs, a dark screen; they talk to those who hide something."""
    x0, _, zb, x1, h, zf = PLAN['interview']
    w = k.side([x0, 0, zf, x1, 0, zf], '-z')
    deep = zf - zb
    w.box(x0, x1, -.02, 0, .0, deep, 'plate', 0)
    w.box(x0, x1, 0, h + .2, deep, deep + .1, 'slate', 0)
    for u in (x0 - .06, x1):
        w.box(u, u + .06, 0, h + .2, .1, deep, 'wall', 0)
    w.box(x0, x1, h + .1, h + .2, .0, deep, 'dark', 0)
    for u in (x0 + .05, x1 - .05):
        w.box(u - .10, u + .10, 0, h, -.10, .3, 'dark', .03)
        w.box(u - .105, u + .105, 0, .8, -.11, -.05, 'hazard', 0)
    w.box(x0 - .05, x1 + .05, h - .02, h + .66, -.14, .3, 'dark', .05)
    w.box(x0 - .06, x1 + .06, h + .02, h + .06, -.16, -.1, 'mustard', .008)
    k.netting(w, x0 + .15, x1 - .15, .06, h - .05, .04, 3)
    k.board(w, (x0 + x1) / 2, h + .34, 2.7, .42, 'КОМНАТА ОПРОСА', 'c-name', d=-.18, tag='4', spill=(0xffd9a0, 4))
    m, z = (x0 + x1) / 2, zf - 1.55
    k.box((m - .75, .70, z - .38), (m + .75, .76, z + .38), 'steel', .015)
    k.box((m - .10, 0, z - .10), (m + .10, .70, z + .10), 'dark', .02)
    k.box((m - .42, 0, z - .30), (m + .42, .04, z + .30), 'dark', .01)
    k.box((m - .16, .76, z - .12), (m + .14, .775, z + .10), 'pale', 0)
    k.box((m + .34, .76, z - .06), (m + .46, .86, z + .06), 'rust', .02)
    for x, o in ((m - 1.25, 1), (m + 1.25, -1)):
        k.box((x - .22, .42, z - .22), (x + .22, .47, z + .22), 'slate', .015)
        k.box((x - o * .22 - .02, .47, z - .20), (x - o * .22 + .02, .95, z + .20), 'slate', .012)
        for a in (-.18, .18):
            for b in (-.18, .18):
                k.box((x + a - .015, 0, z + b - .015), (x + a + .015, .42, z + b + .015), 'dark', 0)
    v = k.side([x0, 0, zb, x1, 0, zb], '-z')
    v.box(m - .9, m + .9, 1.15, 2.15, -.05, .02, 'black', .02)
    for j in range(4):
        v.box(m - .75, m - .75 + (1.2, .7, 1.0, .5)[j], 1.35 + j * .16, 1.38 + j * .16, -.06, -.04, 'cyan', 0)
    k.tube((m, h + .1, z), (m, 2.12, z), .012, 'rubber', n=6, caps=False)
    k.tube((m, 1.98, z), (m, 2.12, z), .26, 'dark', n=20, r2=.10)
    k.tube((m, 1.965, z), (m, 1.985, z), .22, 'cold', n=20)
    k.spot((m, 1.93, z), (m, 0, z), 0xdff4ff, 1.5 * math.pi * 1.9 ** 2, angle=104, soft=.4, reach=5, air=.25, radius=.12)


def walls(k):
    """What is left of the walls: slats and plates before the scanner, pipes and lines behind it, the pillar, the head over the exit."""
    n = k.side([XG, 0, Z0, XE, 0, Z1], '-z')
    s = k.side([XG, 0, Z0, XE, 0, Z1], '+z')
    x0, x1 = PLAN['interview'][0], PLAN['interview'][3]
    for a, c, lo in ((XG - .1, x0 - .04, 0), (x0 - .04, x1 + .04, PLAN['interview'][4] + .2), (x1 + .04, XE + .1, 0)):
        n.box(a, c, lo, ROOF, .42, .5, 'soot', 0, dens=4)
    # Before the arch.
    a, c = SC['x'][1] + .02, XE - .02
    k.louvre(n, a, c, .1, 1.05, .02, .25, pitch=.12, rim='slate')
    k.cladding(n, a, c, 1.10, 3.45, 1, [1, .16], ('slate', 'dark'), .04, .3)
    k.board(n, (a + c) / 2, 2.15, 1.7, 1.15, 'НЕЛЬЗЯ', 'c-led', sub='ОРУЖИЕ|ОБРАЗЦЫ ПОРОДЫ|ЧУЖОЙ ГРУЗ', d=-.04, spill=(0xff5a22, 7))
    k.cladding(n, a, c, 3.5, BEAM, 1, 1, 'dark', .04, .3)
    # Beside the scanner: pale plates, a cyan line, pipes over them.
    a, c = SC['x'][0] + .02, SC['x'][1] - .02
    k.cladding(n, a, c, 1.12, 2.85, 3, [1.4, 1], ('wall', 'pale', 'wall', 'slate', 'slate', 'slate'), .06, .3)
    k.lampline(n, a + .8, c - .8, 2.95, 'cyan', .02, .05)
    k.mains(n, a, c, 3.12, [(.10, 'rust'), (.06, 'steel'), (.06, 'steel')], .10, 1.1)
    k.cladding(n, a, c, 3.80, BEAM, 2, 1, 'dark', .04, .3)
    # West of it: a strip between the interview room and the exit, and over the room.
    k.cladding(n, x0 - .02, x1 + .02, PLAN['interview'][4] + .70, BEAM, 3, 1, ('slate', 'wall', 'slate'), .02, .3)
    if SC['x'][0] - x1 > .3:
        k.cladding(n, x1 + .14, SC['x'][0] - .02, .1, BEAM, 1, [.5, 2.6, 1.2], ('dark', 'slate', 'wall'), .04, .3)
    s.box(XG - .1, XE + .1, 2.7, ROOF, 1.45, 1.5, 'soot', 0, dens=4)
    k.cladding(s, XG, PLAN['belt'][0] + .1, 3.0, BEAM, 2, 1, ('slate', 'dark'), .04, .3)
    s.box(PLAN['booth'][3], PLAN['belt'][0], 0, 1.0, -2.25, .3, 'dark', .02)
    k.cladding(s, PLAN['booth'][3], PLAN['belt'][0] + .1, 1.0, 3.0, 1, 1, 'slate', .0, .3)
    # The pillar between the two ways, from the terminal's jambs inwards.
    a0, _, b0, a1, _, b1 = PLAN['pillar']
    k.box((a0, 0, b0 + .02), (a1, ROOF, b1 - .02), 'dark', .06)
    for z, q in ((b0 + .02, '+z'), (b1 - .02, '-z')):
        w = k.side([a0, 0, z, a1, 0, z], q)
        w.box(a0 + .12, a1 - .15, .14, 1.02, -.03, .1, 'mustard', .05)
        k.hatch(w, a0 + .2, a1 - .25, .20, .33, 'soot', .24, -.034)
        w.box(a0 + .12, a1 - .15, 1.10, 3.3, -.02, .1, 'slate', .05)
        w.box(a0 + .22, a0 + .27, 1.3, 3.1, -.045, -.01, 'cyan', 0)
    w = k.side([a0, 0, b0 + .02, a1, 0, b0 + .02], '+z')
    k.board(w, (a0 + a1) / 2 + .1, 2.2, 1.3, 1.5, 'К ВЫЛЕТУ ГОТОВ', 'c-poster', sub='ПРОВЕРЬ СКАФАНДР', d=-.07, tag='gate', spill=(0xffa050, 4))
    e = k.side([0, 0, b0, a0, 0, b1], '+x')
    e.box(b0 + .2, b1 - .2, .2, 1.1, -.03, .05, 'hazard', .02)
    e.box((b0 + b1) / 2 - .03, (b0 + b1) / 2 + .03, 1.4, 3.6, -.03, .02, 'cold', 0)
    # Back to the town: letters over the two mouths.
    e = k.side([0, 0, 0, XE, 0, 0], '+x')
    e.box(Z0, Z1, 4.42, ROOF, -.26, .02, 'slate', .04)
    k.word(e, -17.0, 4.51, .36, 'ТЕРМИНАЛ 1', 'ink', -.26, deep=.05, dens=40)
    k.word(e, -12.7, 4.51, .36, 'ВЫХОД', 'ink', -.26, deep=.05, dens=40)
    # The exit: a deep portal, its number and name.
    u = k.side([XG, 0, 0, 0, 0, 0], '-x')
    k.gate(u, GZ0, GZ1, GH, corner=.8, jamb=.5, d0=-.22, d1=.35, lit='warm')
    u.box(Z0, Z1, GH + .45, ROOF, .05, .3, 'soot', 0)
    u.box(GZ0 + .1, GZ1 + .3, GH + .56, BEAM + .2, -.12, .3, 'slate', .05)
    k.word(u, (GZ0 + GZ1) / 2 + .15, GH + .68, .52, 'ПЛОЩАДКА 1', 'ink', -.12, deep=.07, wide=1.0, dens=34)
    k.area(u.p((GZ0 + GZ1) / 2, GH + .50, -.62), (.45, 1, 0), 3.6, .1, 0xffe2ba, 10)
    u.box(GZ1 + .5, Z1, 0, ROOF, .02, .3, 'dark', .02)


def sleeve(k):
    """The way through the ship's collar: heavy ribs, folds of cloth between them, amber lamps at the feet, the day at the end."""
    n = 8
    X = [XG - .42 - (XG - XB - .5) * i / n for i in range(n + 1)]
    m = (GZ0 + GZ1) / 2
    k.box((XB, GH + .5, GZ0 - .6), (XG, GH + .6, GZ1 + .6), 'soot', 0, dens=5)
    for z in (GZ0 - .56, GZ1 + .5):
        k.box((XB, -.1, z), (XG, GH + .6, z + .06), 'soot', 0, dens=5)
    for i, x in enumerate(X):
        u = k.side([x, 0, 0, 0, 0, 0], '-x')
        k.gate(u, GZ0, GZ1, GH, corner=.85, jamb=.34, d0=-.13, d1=.13, mat='dark' if i % 2 else 'slate', lip=None, lit=None, hatch=False)
        for t, s in ((GZ0, 1), (GZ1, -1)):
            u.box(t - .10 if s > 0 else t + .015, t - .015 if s > 0 else t + .10, .02, .62, -.145, .145, 'hazard' if i % 4 == 0 else 'mustard', 0)
            if i % 2 == 0:
                u.box(t - .06 if s > 0 else t - .012, t + .012 if s > 0 else t + .06, .74, .80, -.09, .09, 'amber', 0)
        if i % 2 == 0:
            u.box(m - 1.1, m + 1.1, GH - .03, GH + .02, -.05, .05, 'warm', 0)
        # Up to the shoulder cushions with a thin warm lamp over them, bay after bay: a dotted line to the ship. Over it the folds.
        if i < n:
            a, c = X[i + 1] + .15, X[i] - .15
            for z, s in ((GZ0, '-z'), (GZ1, '+z')):
                v = k.side([a, 0, z, c, 0, z], s)
                v.box(a, c, 0, 2.2, .26, .3, 'soot', 0)
                for j in range(4):
                    v.box(a + .01, c - .01, .10 + j * .49, .56 + j * .49, .11, .28, 'rust' if (i * 3 + j) % 8 == 5 else 'wall' if (i + j) % 3 == 0 else 'slate', .06)
                v.box(a - .02, c + .02, 2.09, 2.17, .0, .3, 'dark', .012)
                v.box(a + .03, c - .03, 2.072, 2.092, .02, .055, 'warm', 0)
                k.area(v.p((a + c) / 2, 2.06, .04), (0, -1, -.3 if s == '-z' else .3), c - a - .06, .04, 0xffcf9a, 3.4)
            for j in range(3):
                q = k.side([x - (X[i] - X[i + 1]) * (j + 1) / 4, 0, 0, 0, 0, 0], '-x')
                k.gate(q, GZ0 - .14, GZ1 + .14, GH + .14, corner=.92, jamb=.20, d0=-.045, d1=.045, mat='rubber' if j % 2 else 'slate', lip=None, lit=None, y0=2.18, hatch=False)
    # A rail for the hand on both sides, cables along the ceiling.
    for z, s in ((GZ0, 1), (GZ1, -1)):
        k.tube((X[0], 1.06, z - s * .035), (X[-1], 1.06, z - s * .035), .030, 'mustard', n=12)
    for q in range(3):
        k.tube((X[0], GH + .10, m - .3 + q * .1), (X[-1], GH + .10, m - .3 + q * .1), .026, ('rust', 'rubber', 'rubber')[q], n=8, caps=False)
    u = k.side([X[2] + .13, 0, 0, 0, 0, 0], '-x')
    k.board(u, m, GH - .36, 3.0, .44, 'ВЫХОД К СУДНУ', 'c-name', d=-.03, tag='1', spill=(0xffd9a0, 4))
    e = k.side([0, 0, 0, X[2] - .13, 0, 0], '+x')
    k.board(e, m, GH - .36, 3.0, .44, 'ДОСМОТР · ГОРОД', 'c-name', d=-.03, arrow='^', spill=(0xffd9a0, 4))
    for i in range(0, n + 1, 2):
        for z, s in ((GZ0 + .05, 1), (GZ1 - .05, -1)):
            k.area((X[i], .74, z), (0, -.8, s), .3, .1, 0xff9a40, 3.6)
    for i in (1, 5):
        k.area((X[i] - .3, GH - .08, m), (0, -1, 0), 1.0, 2.2, 0xffd2a0, 17)


def lamps(k):
    """Flat cold lamps under the beams, the fire of the terminal at one end, the day of the berth at the other."""
    flat(k, -81.75, 3.72, -18.75, -.62, .75, (-81.9, 0, -17.0), air=.04)
    flat(k, -81.75, 3.72, -15.42, .62, .55, (-82.1, 0, -17.2), air=0)
    flat(k, -82.6, 3.55, -13.12, .30, .60, (-82.8, 0, -13.0), wide=1.1, air=0)
    flat(k, -87.55, 3.80, -14.85, .50, .95, (-88.0, 0, -16.6), air=.04)
    flat(k, -90.3, 3.80, -18.75, -.55, .55, (-90.2, 0, -16.9), air=0)
    flat(k, -87.4, 3.70, -12.9, .20, .45, (-87.4, 0, -13.6), wide=1.0, air=0)
    for m, wide, p in ((-17.0, 4.0, 10), (-12.8, 2.0, 5)):
        k.area((XE + .4, 2.0, m), (-1, -.15, 0), 3.4, wide, FIRE, p)
    k.area((XB - .3, 1.9, (GZ0 + GZ1) / 2), (1, -.05, 0), 3.0, 4.6, DAY, 60)
    k.jet((-86.9, .0, -14.6), (.1, 2.0, .1), .10, .50, (.16, .24, .26), 1.0, speed=1.0)
    k.jet((-93.3, .0, -18.7), (.2, 1.9, .3), .08, .42, (.30, .24, .16), .9, speed=1.0)


def main():
    k = City('customs', 53, HUB['rooms'], glow={'signal': 9, 'cyan': 6, 'cold': 12})
    k.room('gate', DENS, eyes=eyes(), seen=70)
    floor(k)
    ceiling(k)
    walls(k)
    belt_first = len(k.rooms)
    booth(k)
    interview(k)
    sleeve(k)
    lamps(k)
    stuff = PLAN['solid'] + [PLAN['pillar']]
    for x, y, z in grid([XG, 0, Z0, XE, 0, Z1], 1.7, (1.15,), .45) + grid([XB, 0, GZ0, XG, 0, GZ1], 2.0, (1.15,), .6):
        if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[4] > 1.0 for t in stuff):
            k.probe((x, y, z))
    for p in ((-90.3, 1.2, -12.3), (-89.4, 1.15, -21.4), (-90.6, 1.15, -20.4)):
        k.probe(p)
    # What moves comes after what stands: each has a room of its own.
    assert belt_first == len(k.rooms)
    scanner(k)
    k.group, k.dens = 0, DENS
    belt(k)
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (2048, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 2048)))
    blocks = [[XB, ROOF + .2, Z0 - 4, XE, 12, Z1 + 4], [XB, -3, Z0 - 4, XE, -.6, Z1 + 4], [XB, -1, Z0 - 4.2, XE, 12, Z0 - 3.4], [XB, -1, Z1 + 1.8, XE, 12, Z1 + 2.4]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.05, .05, .05), sun=0)
    k.write(HERE)


main()
