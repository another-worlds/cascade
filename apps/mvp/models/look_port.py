"""«Порт», the second, dense look. Alex on the first one (24.12): sparse too.

Today's stop stays where it is (its edge at z 10.9, x -31…3). Before it, where
an empty apron with a roof 9 m up was, now lies a low street 2.6 m wide between
a thick wall of glass and a row of columns; over it a gallery for the train's
second deck; under it a hall where the freight of the train's belly is taken
off, which one sees through the floor. The same again on the lower way. After
Area18's CityFlight (the wall that comes over one's head at 2.6 m) and Levski's
customs (gates one goes through one by one).

      9.6  /--- the brow, an arm to the girder ---- the house
      5.6 |--------------------------------------------
          | gallery    | slot |  today's stop / hall's second floor
     2.95 |------------|  of  |
     2.55 | the street   light|  today's stop / hall 3.2 m, the lifts
      0   |--------------------------------------------
          | freight: arms, containers in two tiers
    -4.9  |--------------------------------------------
    -6.7  | the lower gallery and the lower street, its floor at -12

z 0 the axis of the way, the edge at 6.45, the house's wall at 19.6.
"""
import math
import random

import numpy as np

from city import City, grid
from look_parts import BAYS, FIRE, GOLD, PITCH, RIBS, SKIN, TEAL, WARMW, Extra, light_word, seat_row, tapered, tower, wall_at
from look_quay import ARMS
from look_raft import Outside
from look_spine import HI, girder
from look_train import CASES, FREIGHT, container, gain, panes, pierced

A0, GL, B0, C0, A1, WALL = 6.45, 6.95, 8.9, 9.75, 10.9, 19.6      # edge, glass, the gallery's end, the columns, the stop, the house
H, UP, TOP = 2.55, 2.95, 5.45
E = 39.0
COLS = [-37.6, -30.65, -22.3, -14, -5.7, 2.75, 12.6, 20.4, 28.8, 37.6]     # before the ribs of today's stop, clear of its doors
GLASS_DOORS = [-26.3, -18.3, -9.7, -1.7]                               # the doors of today's stop
LIFTS = (8.6, 17.8, 27.0)
EX0, EX1, EZ0, EZ1 = 19.8, 35.2, 12.95, 15.05                          # the slanting passage down
SLOT = 17.5                                                            # before the lifts the hall is open to the second floor


# ---- one level: a street and a gallery over it

def street(k, x, y, plain=False):
    """The floor with what tells one where to stand; the glass; the low ceiling with an open channel."""
    f = k.ground(y, '-z')
    xs = [-E + 3 * i for i in range(27)]
    k.plates(xs, [GL, 7.62], y=y, mat='dark')
    k.plates(xs, [8.32, 8.98], y=y)
    for a, b in zip(xs, xs[1:]):
        for j in range(8):
            k.box((a + .02, y - .03, 7.65 + j * .083), (b - .02, y + .010, 7.695 + j * .083), 'plate', 0)
        for z in (7.63, 8.31):
            k.box((a + .01, y - .05, z - .035), (b - .01, y + .004, z + .035), 'mustard', .004)
    k.box((-E, y - .10, 7.62), (E, y - .032, 8.32), 'dark', 0)
    # Along the columns the floor is a grating: the freight goes on under it.
    for a, b in zip(xs, xs[1:]):
        if plain:
            k.plates([a, b], [8.98, 9.70], y=y, mat='dark')
        else:
            k.grating(a + .04, 9.02, b - .04, 9.68, y, 'dark')
    k.plates(xs, [9.70, 10.3, A1], y=y)
    k.box((-E, y - .5, A0 + .02), (E, y - .09, 9.0), 'dark', .02)
    k.box((-E, y - .5, 9.7), (E, y - .09, A1 + .1), 'dark', .02)
    for c in BAYS:
        for e in (-1, 1):
            k.hatch(f, c + (-1.55 if e < 0 else 1.10), c + (-1.10 if e < 0 else 1.55), -8.28, -7.0, 'mustard', .40, lean=e)
        for j in range(3):
            k.chevron(f, c, -7.45 - j * .30, .28, 'ink' if j else 'mustard')
        k.word(f, c, -8.92, .42, str(BAYS.index(c) + 1), 'ink')
        for t in (-1.35, 1.35):
            k.stripe(f, c + t - .025, c + t + .025, -8.9, -8.35, 'ink')
    # The wall of glass: thick, a portal at every door, deep windows between.
    w = wall_at(k, (0, y, GL), (1, 0, 0), (0, 0, -1))
    O = Outside(w)
    holes = []
    for c in BAYS:
        holes += [(c - 1.1, c + 1.1, 0, 2.14)] + [(c + e * m - .58, c + e * m + .58, .92, 2.06) for e in (-1, 1) for m in (2.35, 3.68)]
    pierced(k, w, -27, 27, 0, H, holes, .0, .49, 'wall' if not plain else 'slate', .24, 'mustard' if not plain else 'dark')
    panes(x, w, [h for h in holes if h[2] > 0], .30)
    for s in (-1, 1):
        a, b = sorted((s * 27, s * E))
        w.box(a, b, 0, H, .0, .44, 'wall', .02)
        for i in range(4):
            t = a + 1.5 + i * 3
            if i % 2 == (s > 0):
                w.box(t - 1.3, t + 1.3, .12, 2.3, -.05, .02, 'dark', .03)
                k.louvre(w, t - 1.15, t + 1.15, 1.2, 2.15, d=-.09, deep=.08, pitch=.12, rim='dark')
                w.box(t - 1.1, t + 1.1, .25, 1.05, -.09, -.03, 'teal', .03)
                w.box(t + .75, t + .95, .62, .70, -.12, -.08, 'steel', .005)
            else:
                k.number(w, t, .7, 1.3, 'К2' if s < 0 else 'К1', 'ink', -.004)
        k.hatch(w, a + .1, b - .1, .02, .11, 'mustard', .3, -.004)
    for c in BAYS:
        # The portal: a frame as thick as a man, a board over it, lamps at its feet, the leaf's rail.
        k.gate(w, c - 1.12, c + 1.12, 2.16, corner=.26, jamb=.36, d0=-.26, d1=.10, lit='cold')
        w.box(c - .95, c + .95, 2.24, 2.50, -.34, -.20, 'soot', .02)
        light_word(k, w, c - .38, 2.29, .15, ('К2 · 1 МИН' if not plain else 'К2 · 4 МИН'), 'amber', -.345)
        k.word(w, c + .66, 2.285, .16, str(BAYS.index(c) + 1), 'warm', -.345)
        for e in (-1, 1):
            t = c + e * 1.30
            w.box(t - .07, t + .07, 1.02, 1.38, -.34, -.24, 'dark', .015)
            w.box(t - .04, t + .04, 1.22, 1.31, -.352, -.335, 'signal' if e < 0 else 'amber', 0)
            k.spot(w.p(t, .5, -.42), w.p(t + e * .2, 0, -1.2), FIRE, 1.2, angle=150, soft=.9, radius=.08, air=0)
        O.box(c - 1.4, c + 1.4, 2.2, 2.5, -.50, -.42, 'dark', .02)
        O.box(c - 1.2, c + 1.2, 2.16, 2.20, -.47, -.40, 'cold', 0)
        # To lean on, under the windows.
        for e in (-1, 1):
            a, b = sorted((c + e * 1.75, c + e * 4.25))
            w.box(a, b, .55, .80, -.12, .0, 'rubber', .03)
            w.box(a, b, .80, .86, -.16, .02, 'steel', .01)
            w.box(a, b, .0, .16, -.03, .02, 'dark', .01)
    for i in range(18):
        a = -27 + i * 3
        O.box(a + .03, a + 2.97, -.52, -.02, -.50, .2, ('slate', 'dark')[i % 2], .03)
    O.box(-E, E, -.30, -.24, -.525, -.44, 'warm', 0)
    # The ceiling, 2.55: panels on both sides of a channel with mains; a beam to every column.
    for a, b in zip(xs, xs[1:]):
        m = (a + b) / 2
        for z0, z1 in ((GL + .02, 7.50), (8.38, B0)):
            k.box((a + .02, y + H - .04, z0), (b - .02, y + H + .02, z1), 'pale' if not plain else 'wall', .015)
        k.box((m - .60, y + H - .10, 7.66), (m + .60, y + H + .02, 8.22), 'dark', .03)
        for o in (-.29, .29):
            k.box((m + o - .23, y + H - .115, 7.73), (m + o + .23, y + H - .09, 8.15), 'cold' if round(a / 3) % 3 else 'warm', 0)
        k.area((m, y + 1.2, 8.0), (0, 1, 0), 2.6, 1.9, 0xffe6c8, 2.4)
        if round(a / 3) % 2 == 0:
            k.spot((m + .7, y + H - .16, 7.95), (m + .7, y, 7.95), 0xe6eef2 if round(a / 6) % 2 else GOLD, 24, angle=132, soft=.9, radius=.25, air=.3)
    for z, r, m in ((7.56, .05, 'rust'), (7.62, .03, 'mustard'), (8.26, .06, 'steel'), (8.33, .035, 'rubber')):
        k.tube((-E, y + H + .06, z), (E, y + H + .06, z), r, m, n=9, caps=False)
    k.box((-E, y + H + .13, GL), (E, y + UP - .07, B0), 'dark', .02)


def gallery(k, x, y, plain=False):
    """For the train's second deck: 1.9 m wide, its own glass, a parapet to the slot."""
    xs = [-E + 3 * i for i in range(27)]
    k.plates(xs, [GL, 7.9, B0], y=y + UP)
    w = wall_at(k, (0, y + UP, GL), (1, 0, 0), (0, 0, -1))
    O = Outside(w)
    top = TOP - UP
    holes = []
    for c in BAYS:
        holes += [(c - .95, c + .95, 0, 2.0)] + [(c + e * 2.95 - 1.15, c + e * 2.95 + 1.15, .85, 2.02) for e in (-1, 1)]
    pierced(k, w, -27, 27, 0, top, holes, .0, .49, 'wall', .24, 'dark')
    panes(x, w, [h for h in holes if h[2] > 0], .30)
    for s in (-1, 1):
        a, b = sorted((s * 27, s * E))
        w.box(a, b, 0, top, .0, .44, 'wall', .02)
        for i in range(3):
            t = a + 2 + i * 4
            if i % 2:
                w.box(t - 1.5, t + 1.5, .25, 2.05, -.34, .0, 'dark', .04)
                for j in range(3):
                    for e in range(4):
                        w.box(t - 1.42 + e * .72, t - .74 + e * .72, .32 + j * .57, .85 + j * .57, -.37, -.33, CASES[(j * 3 + e + i) % 6], .015)
                        w.box(t - .92 + e * .72, t - .86 + e * .72, .52 + j * .57, .62 + j * .57, -.385, -.365, 'steel', .003)
            else:
                w.box(t - 1.6, t + 1.6, .75, 2.05, -.07, .02, 'soot', .02)
                w.box(t - 1.6, t + 1.6, 2.09, 2.14, -.13, .02, 'mustard', .006)
                light_word(k, w, t, 1.55, .30, 'К2', 'amber', -.08)
                light_word(k, w, t, 1.10, .20, 'ТОРГОВЫЙ · СТУПЕНИ', 'warm', -.08, wide=.8)
                k.area(w.p(t, 2.1, -.3), (0, -1, .3), 3, .1, WARMW, 1.6)
                w.box(t - 1.5, t + 1.5, .40, .47, -.40, .0, 'mustard', .02)
                w.box(t - 1.4, t + 1.4, .0, .40, -.30, .0, 'dark', .03)
        O.box(a + .1, b - .1, .1, top - .1, -.50, -.40, 'dark', .04)
        k.louvre(O, a + 1, b - 1, .5, 1.9, d=-.54, deep=.1, pitch=.16, rim='slate')
    for c in BAYS:
        k.gate(w, c - .97, c + .97, 2.02, corner=.24, jamb=.26, d0=-.18, d1=.10, lit='warm', hatch=False)
        w.box(c - .5, c + .5, 2.10, 2.30, -.24, -.14, 'soot', .015)
        light_word(k, w, c, 2.14, .12, f'ВЕРХ {BAYS.index(c) + 1}', 'amber', -.246)
    for r in RIBS:
        O.box(r - .45, r + .45, -UP - .5, top, -.50, -.30, 'dark', .05)
        O.box(r - .06, r + .06, .3, top - .3, -.515, -.49, 'amber', 0)
    for i in range(17):
        # A frame over the gallery every 4.5 m, a pale panel and a lamp between two of them.
        a = -36 + i * 4.5
        t = y + TOP
        k.box((a - .17, t - .26, GL - .05), (a + .17, t + .02, B0 + .25), 'mustard', .03)
        k.box((a - .07, t - .285, GL), (a + .07, t - .25, B0 + .2), 'dark', .004)
        k.bar((a, t - .62, GL), (a, t - .16, GL + .46), .34, .24, 'mustard', up=(0, 1, -1), cut=.03)
        w.box(a - .17, a + .17, 0, top - .5, -.20, .0, 'mustard', .03)
        w.box(a - .06, a + .06, 1.0, 1.8, -.215, -.195, 'warm' if i % 2 else 'amber', 0)
        if i < 16:
            k.box((a + .2, t - .06, GL + .02), (a + 4.3, t + .01, 7.72), 'pale', .015)
            k.box((a + .2, t - .06, 8.14), (a + 4.3, t + .01, B0 + .2), 'pale', .015)
            k.area((a + 2.25, y + UP + 1.1, 7.9), (0, 1, 0), 4, 1.7, 0xffe6c8, 2.2)
            k.spot((a + 2.25, t - .16, 7.93), (a + 2.25, y + UP, 7.93), GOLD if i % 3 else 0xe6eef2, 9, angle=136, soft=.9, radius=.2, air=.25)
    # The parapet: solid, with a lamp line under its hand rail; words on it are read from the street.
    p = wall_at(k, (0, y + UP, B0), (1, 0, 0), (0, 0, 1))
    P = Outside(p)
    gaps = [(-E, -33.6), (33.6, E)]
    for i in range(22):
        a = -33.6 + i * 67.2 / 22
        b = a + 67.2 / 22
        p.box(a + .02, b - .02, -.42, .98, -.02, .12, ('slate', 'slate', 'dark')[i % 3], .03)
        if i % 3 == 0:
            k.hatch(P, a + .2, b - .2, -.34, -.16, 'mustard', .4, -.126)
        elif i % 3 == 1 and not plain:
            k.word(P, (a + b) / 2, .28, .34, ('ВЕРХНЯЯ ПАЛУБА', 'К2 · ТОРГОВЫЙ', 'ЛИФТЫ · ЗАЛ')[(i // 3) % 3], 'ink', -.126, wide=.8)
    p.box(-33.6, 33.6, .98, 1.06, -.08, .18, 'mustard', .02)
    p.box(-33.6, 33.6, .90, .93, -.05, -.02, 'warm', 0)
    P.box(-33.6, 33.6, -.44, -.40, -.16, -.08, 'cold', 0)
    # Stairs at both ends, from the street up.
    for s in (-1, 1):
        a, b = sorted((s * 33.8, s * 38.4))
        k.flight((a, y, 9.05, b, y + UP, 10.45), '-x' if s < 0 else '+x', 15, lit='cold')
        k.box((s * 38.42 - .02, y + UP - .1, GL), (s * E, y + UP, 10.5), 'plate', .01)
        for z in (9.02, 10.48):
            u, v = (s * 33.8, y + .02, z), (s * 38.4, y + UP + .02, z)
            k.rail(u, v, 'panel', step=1.6)


def slot(k, y, plain=False):
    """Between the gallery and the stop: columns, a conveyor with the post, benches, machines; light comes down here."""
    for i, c in enumerate(COLS):
        t = y + TOP + .2
        k.box((c - .46, y, C0), (c + .46, t, C0 + .92), 'dark', .14)
        k.box((c - .34, y + .5, C0 - .03), (c + .34, y + 2.24, C0 + .95), 'wall', .03)
        k.box((c - .54, y, C0 - .08), (c + .54, y + .34, C0 + 1.0), 'dark', .06)
        k.box((c - .50, y + .34, C0 - .04), (c + .50, y + .44, C0 + .96), 'mustard', .03)
        k.box((c - .56, y + 2.30, C0 - .10), (c + .56, y + H + .02, C0 + 1.02), 'mustard', .05)
        # The beam from the column to the glass, over the street.
        k.box((c - .30, y + H - .22, GL), (c + .30, y + H + .06, C0 + .1), 'dark', .05)
        k.box((c - .34, y + H - .16, GL + .3), (c + .34, y + H - .10, C0 - .1), 'mustard', .01)
        w = wall_at(k, (0, y, C0), (1, 0, 0), (0, 0, 1))
        k.number(w, c, .72, .92, str(i + 1), 'ink', -.036)
        w.box(c - .30, c + .30, 1.74, 2.18, -.05, .02, 'soot', .015)
        w.box(c - .24, c + .24, 1.80 + .16, 1.80 + .20, -.06, -.045, 'cyan' if i % 2 else 'amber', 0)
        w.box(c - .24, c + .10, 1.80 + .06, 1.80 + .10, -.06, -.045, 'warm', 0)
        for e in (-1, 1):
            # One side of a column is a lamp, the other a lit poster as tall as a man: colour every eight metres.
            if e > 0 or plain:
                k.box((c + e * .455, y + .7, C0 + .40), (c + e * .475, y + 2.1, C0 + .52), 'warm', 0)
                continue
            v = wall_at(k, (c - .46, y, 0), (0, 0, 1), (1, 0, 0))
            m = C0 + .46
            v.box(m - .36, m + .36, .62, 2.20, -.05, .01, 'soot', .02)
            v.box(m - .31, m + .31, .68, 2.14, -.062, -.045, ('cyan', 'amber', 'cyan', 'window')[i % 4], 0)
            v.box(m - .31, m + .31, .68, 1.02, -.068, -.05, 'soot', 0)
            k.word(v, m, .80, .13, ('К2', 'ДОКИ', 'ВОДА', 'ЧАЙ')[i % 4], 'warm', -.074)
            for j in range(3):
                k.chevron(v, m, 1.20 + j * .26, .34, 'soot', d=-.070)
            k.area(v.p(m, 1.5, -.12), (-1, -.2, 0), .6, 1.3, (0x6fe6ff, 0xffa040, 0x6fe6ff, 0xffd49a)[i % 4], 3.2)
            k.spot((c + e * .62, y + 1.9, C0 + .46), (c + e * 1.0, y, C0 + .46), WARMW, 6, angle=140, soft=.9, radius=.12, air=.2)
    # Over the stop's glass, opposite the gallery: plates, lit boards, pipes; a wall and not a hole.
    if not plain:
        w = wall_at(k, (0, 0, 10.46), (1, 0, 0), (0, 0, 1))
        k.cladding(w, -E, 3.3, 3.42, 5.42, 14, 1, ('wall', 'slate', 'wall'), .0, .06, dens=10)
        w.box(-E, 3.3, 3.34, 3.42, -.10, .04, 'mustard', .012)
        for i, t in enumerate(range(-34, 2, 6)):
            w.box(t - 1.9, t + 1.9, 3.72, 4.92, -.12, .02, 'soot', .03)
            w.box(t - 1.95, t + 1.95, 4.92, 4.98, -.24, .02, 'mustard', .008)
            if i % 2:
                light_word(k, w, t, 4.36, .34, ('К2 · 1 МИН', 'КАСКАД', 'ДОКИ · КРАНЫ')[(i // 2) % 3], 'amber', -.13, wide=.9)
                light_word(k, w, t, 3.96, .18, ('ТОРГОВЫЙ · СТУПЕНИ', 'ГОРОД РАБОТАЕТ', 'СМЕНА 2')[(i // 2) % 3], 'warm', -.13, wide=.9)
            else:
                w.box(t - 1.75, t + 1.75, 3.84, 4.80, -.135, -.115, ('teal', 'rust', 'mustard')[(i // 2) % 3], 0)
                k.chevron(w, t, 4.0, .6, 'ink', d=-.14)
            k.area(w.p(t, 4.86, -.45), (0, -1, .5), 3.4, .1, WARMW, 3)
        for y0, r, m in ((5.12, .07, 'rust'), (5.28, .04, 'steel')):
            k.tube((-E, y0, 10.34), (3.3, y0, 10.34), r, m, n=10, caps=False)
    # The stop's glass gets a wall as thick as the one across the street: windows into the stop, lit posters, its doors stay open.
    if not plain:
        w = wall_at(k, (0, 0, 10.70), (1, 0, 0), (0, 0, 1))
        holes, cells = [(c - 1.12, c + 1.12, 0, 2.32) for c in GLASS_DOORS], []
        for a, b in ((-38.7, -27.5), (-25.1, -19.5), (-17.1, -10.9), (-8.5, -2.9), (-.5, 3.6)):
            n = round((b - a) / 1.42)
            for i in range(n):
                cells.append((a + (b - a) * (i + .5) / n, i))
        holes += [(t - .52, t + .52, 1.14, 2.14) for t, i in cells if i % 2]
        pierced(k, w, -E, 3.7, 0, 3.36, holes, .0, .14, 'wall', .2, 'dark', rd=(-.05, .02))
        for t, i in cells:
            if i % 2:
                w.box(t - .60, t + .60, 1.06, 1.12, -.10, .02, 'steel', .008)
            elif i % 4:
                w.box(t - .56, t + .56, 1.16, 2.16, -.05, .02, 'dark', .02)
                k.louvre(w, t - .48, t + .48, 1.24, 2.08, d=-.08, deep=.07, pitch=.12, rim='slate')
            else:
                w.box(t - .56, t + .56, 1.12, 2.20, -.05, .02, 'soot', .02)
                w.box(t - .49, t + .49, 1.19, 2.13, -.062, -.045, ('teal', 'rust', 'slate')[round(abs(t)) % 3], 0)
                k.chevron(w, t, 1.62, .40, 'warm', d=-.068)
                w.box(t - .40, t + .40, 1.30, 1.36, -.066, -.06, 'ink', 0)
        for c in GLASS_DOORS:
            k.gate(w, c - 1.14, c + 1.14, 2.34, corner=.24, jamb=.20, d0=-.16, d1=.06, lit='warm', hatch=False)
        w.box(-E, 3.6, 2.42, 2.52, -.14, .02, 'mustard', .015)
        w.box(-E, 3.6, 2.38, 2.42, -.10, -.04, 'warm', 0)
        for i in range(10):
            k.area(w.p(-36.8 + i * 4.2, 2.36, -.16), (0, -1, -.15), 3.6, .1, WARMW, 7)
    # The conveyor: rails, rollers, the post in its boxes; it goes into the hall's wall.
    a, b, yy = -E, (4.6 if not plain else 14.0), y + 3.05
    for z in (9.36, 10.02):
        k.box((a, yy - .16, z - .05), (b, yy + .06, z + .05), 'mustard', .02)
    n = round((b - a) / .42)
    for i in range(n):
        t = a + (b - a) * (i + .5) / n
        k.tube((t, yy - .02, 9.40), (t, yy - .02, 9.98), .035, 'steel', n=7, caps=False)
    for i in range(round((b - a) / 3)):
        t = a + 1.2 + i * 3
        k.box((t - .05, yy, 9.28), (t + .05, y + TOP + .2, 9.34), 'dark', .01)
        k.box((t - .05, yy - .24, 9.28), (t + .05, yy - .14, 10.1), 'dark', .01)
        k.box((t + .2, yy - .20, 9.62), (t + 2.6, yy - .17, 9.76), 'cold', 0)
    r = random.Random(5 if plain else 4)
    t = a + .4
    while t < b - 1.2:
        l = r.choice((.6, .8, 1.1))
        k.crate((t, yy + .03, 9.42), (t + l, yy + .03 + r.choice((.42, .55, .7)), 9.96), r.choice(('teal', 'mustard', 'rust', 'pale', 'slate')), 'dark', .02)
        t += l + r.choice((.12, .3, .5, 1.6))
    # Things between the columns, their backs to the stop's glass.
    if not plain:
        for i, (p, q) in enumerate(((-29.9, -27.7), (-24.9, -23.0), (-21.6, -19.6), (-16.8, -14.7), (-13.3, -11.1), (-8.2, -6.4), (-5.0, -3.1), (-.3, 2.1))):
            if i in (1, 4, 6):
                k.machine([p + .1, 0, 9.85, p + 1.35, 2.05, 10.65], '-z', ('rust', 'teal', 'mustard')[i % 3], 'cold')
                k.area(((p + p + 1.45) / 2, 1.3, 9.8), (0, -.4, -1), .9, 1.0, 0xd6ecff, 3)
                k.barrel(q - .2, 10.4, h=.8, r=.24)
            else:
                k.box((p, 0, 10.46), (q, 1.02, 10.84), 'slate', .04)
                k.box((p - .03, 1.02, 10.42), (q + .03, 1.10, 10.86), 'mustard', .02)
                k.box((p + .1, .92, 10.44), (q - .1, .95, 10.47), 'warm', 0)
                seat_row(k, 10.46, -1, p + .1, q - .1, 4, mat='orange' if i % 2 else 'mustard')
    # Light falls into the slot from its ceiling.
    for i in range(13):
        t = -36 + i * 6
        k.box((t - 2.4, y + TOP - .02, 9.55), (t + 2.4, y + TOP + .02, 9.87), 'cold' if i % 3 else 'warm', 0)
        k.area((t, y + TOP - .06, 9.7), (0, -1, .1), 4.6, .3, 0xe2edf4 if i % 3 else GOLD, 58 if not plain else 34)
        k.box((t - 2.4, y + TOP - .06, 7.82), (t + 2.4, y + TOP - .02, 8.04), 'warm' if i % 3 else 'cold', 0)
        # A wash on what stands over the stop's glass, from under the conveyor.
        k.area((t, y + 3.0, 10.05), (0, .8, 1), 4.6, .2, GOLD, 9)
    k.box((-E, y + TOP, GL - .4), (E, y + TOP + .25, A1 + .1), 'dark', .02)


# ---- the hall at the lifts

def hall(k, x):
    """East of the stop: gates one goes through one by one, lockers, tea, the way down; the ceiling is 3.2, and only before the lifts it opens to the second floor."""
    c0 = 3.7
    R = 3.2
    k.plates([c0, 6.6, 9.6, 12.6, 15.6, 18.6, 21.6, 24.6, 27.6, 31.3], [A1, EZ0 - .15])
    k.plates([c0, 6.6, 9.6, 12.6, 15.6, 18.6, 21.6, 24.6, 27.6, 31.3], [EZ0 - .15, 14, EZ1 + .15])
    k.plates([31.3, 33.3, 35.3], [A1, EZ0 - .15])
    k.plates([35.3, 37, E], [A1, EZ0 - .15, 14, EZ1 + .15])
    k.plates([c0 + 3 * i for i in range(12)] + [E], [EZ1 + .15, 17.4, WALL - .1])
    k.box((c0, -.45, A1), (31.3, -.08, WALL), 'dark', .02)
    k.box((35.3, -.45, A1), (E, -.08, WALL), 'dark', .02)
    # The wall of today's stop at the hall's west end: a poster as high as the hall, a bench under it.
    Z = wall_at(k, (4.12, 0, 0), (0, 0, 1), (-1, 0, 0))
    Z.box(A1 + .1, WALL - .2, 0, 3.3, .0, .2, 'wall', .02)
    for z in (11.3, 12.1, 16.2, 17.1, 18.0):
        Z.box(z, z + .72, .3, 2.7, -.05, .02, 'slate' if z < 16.5 else 'dark', .03)
        k.louvre(Z, z + .08, z + .64, 1.7, 2.5, d=-.09, deep=.07, pitch=.12, rim='dark')
    Z.box(A1 + .1, WALL - .2, 2.86, 2.94, -.10, .02, 'mustard', .012)
    Z.box(12.9, 15.1, .9, 2.9, -.06, .02, 'soot', .02)
    Z.box(13.0, 15.0, 1.0, 2.8, -.075, -.05, 'teal', 0)
    k.chevron(Z, 14.0, 1.5, 1.0, 'mustard', d=-.08)
    light_word(k, Z, 14.0, 1.12, .24, 'КАСКАД', 'warm', -.085)
    k.area(Z.p(14, 2.85, -.4), (-.5, -1, 0), 2, .1, WARMW, 5)
    for z in (11.9, 17.2):
        k.area(Z.p(z, 2.8, -.3), (-.3, -1, 0), 1.6, .1, WARMW, 7)
    f = k.ground(0, '+z')
    for c in LIFTS:
        for j in range(3):
            k.chevron(f, -c, 16.2 + j * .55, .5, 'mustard' if j < 1 else 'ink')
    W = wall_at(k, (0, 0, WALL), (1, 0, 0), (0, 0, 1))
    # The lifts: the arrows stand on the wall as high as the open slot is.
    for i, c in enumerate(LIFTS):
        k.gate(W, c - 1.7, c + 1.7, 2.9, corner=.7, jamb=.62, d0=-.75, d1=.4, lit='warm')
        for e in (-1, 1):
            p, q = sorted((c + e * .03, c + e * 1.68))
            W.box(p, q, 0, 2.9, .10, .24, 'mustard', .04)
            W.box(p + .26, q - .26, .4, 2.45, .06, .12, 'slate', .03)
            W.box((p + q) / 2 - .06, (p + q) / 2 + .06, .7, 2.2, .03, .08, 'warm', 0)
        for j in range(2):
            k.chevron(W, c, 4.0 + j * 1.15, 1.6, 'mustard' if i == 2 else 'ink', way=1, d=-.24, thick=.42)
        W.box(c - 2.3, c + 2.3, 3.55, 3.75, -.85, .0, 'dark', .05)
        W.box(c - 2.1, c + 2.1, 3.52, 3.55, -.75, -.55, 'warm', 0)
        k.area(W.p(c, 3.45, -.9), (0, -1, -.2), 3.6, .2, GOLD, 42)
        k.area(W.p(c, 3.8, -.8), (0, 1, .35), 3.6, .2, WARMW, 34)
        t = c + 2.62
        W.box(t - .16, t + .16, 1.0, 1.5, -.30, -.18, 'dark', .02)
        W.box(t - .10, t + .10, 1.18, 1.40, -.315, -.295, 'cyan', 0)
        W.box(t - .05, t + .05, 1.06, 1.13, -.315, -.295, 'amber', 0)
    b = [c0, *[v for c in LIFTS for v in (c - 2.35, c + 2.35)], E]
    for i, (p, q) in enumerate(zip(b[::2], b[1::2])):
        k.cladding(W, p, q, 0, 3.1, max(1, round((q - p) / 1.6)), [1.0, 1.5], ('slate', 'wall'), -.20, .3)
    k.cladding(W, c0, E, 3.1, 7.4, 12, [1.4, 2], ('slate', 'wall', 'slate'), -.20, .3, dens=9)
    # At the end of the lane: the line's board as big as a wall, lockers under it.
    W.box(33.4, 38.6, 1.45, 2.85, -.30, -.18, 'soot', .03)
    for v in (1.40, 2.83):
        W.box(33.3, 38.7, v, v + .08, -.34, -.16, 'mustard', .015)
    k.word(W, 37.9, 1.85, .62, 'К2', 'amber', -.31)
    k.word(W, 37.1, 2.28, .27, 'ТОРГОВЫЙ · 1 МИН', 'warm', -.31, at='left', wide=.8)
    k.word(W, 37.1, 1.72, .27, 'СТУПЕНИ · 9 МИН', 'warm', -.31, at='left', wide=.8)
    k.area(W.p(36, 2.1, -.45), (0, -.3, -1), 5, 1.2, WARMW, 5)
    for i in range(9):
        W.box(33.42 + i * .575, 33.96 + i * .575, .18, 1.30, -.60, -.18, ('teal', 'slate', 'teal', 'mustard')[i % 4], .02)
        W.box(33.82 + i * .575, 33.88 + i * .575, .7, .82, -.62, -.59, 'steel', .003)
    # Between two lifts: parcel lockers, a bench, a machine with water.
    for j in range(5):
        for i in range(7):
            t0, y0 = 11.15 + i * .56, .25 + j * .52
            W.box(t0 + .01, t0 + .55, y0 + .01, y0 + .51, -.62, -.2, 'teal' if (i * 3 + j) % 7 else 'mustard', .015)
            W.box(t0 + .42, t0 + .47, y0 + .2, y0 + .3, -.635, -.62, 'steel', .003)
            if (i * 5 + j * 3) % 8 == 0:
                W.box(t0 + .06, t0 + .10, y0 + .42, y0 + .45, -.63, -.62, 'amber', 0)
    seat_row(k, WALL - .22, -1, 20.5, 24.3, 7, mat='orange')
    k.machine([29.9, 0, WALL - 1.05, 31.2, 2.1, WALL - .2], '-z', 'rust', 'cold')
    k.machine([31.4, 0, WALL - 1.05, 32.7, 2.1, WALL - .2], '-z', 'teal', 'cold')
    # The gates between the hall and the street: five narrow arches.
    G = wall_at(k, (0, 0, A1 + .1), (1, 0, 0), (0, 0, 1))
    for i in range(6):
        t = 4.6 + i * 1.32
        k.box((t - .16, 0, A1 + .1), (t + .16, 2.35, A1 + 1.5), 'dark', .05)
        for e in (-1, 1):
            k.box((t + e * .14, .56, A1 + .24), (t + e * .175, .86, A1 + 1.36), 'wall', .012)
            k.box((t + e * .14, 1.30, A1 + .24), (t + e * .175, 2.10, A1 + 1.36), 'wall', .012)
            k.box((t + e * .168, 1.62, A1 + .5), (t + e * .184, 1.90, A1 + .9), 'cyan' if (i + e) % 3 else 'amber', 0)
        k.box((t - .18, .9, A1 + .2), (t + .18, 1.02, A1 + 1.4), 'mustard', .02)
        k.box((t - .19, 0, A1 + .06), (t + .19, .5, A1 + 1.54), 'hazard', .02)
        for z in (A1 + .09, A1 + 1.51):
            k.box((t - .07, 1.25, z - .02), (t + .07, 1.42, z + .02), 'signal' if i % 5 != 3 else 'red', 0)
        for e in (-1, 1):
            k.box((t + e * .155, 1.2, A1 + .4), (t + e * .17, 1.24, A1 + 1.2), 'cyan', 0)
        if i < 5:
            G.box(t + .16, t + 1.16, 2.18, 2.35, .0, 1.4, 'dark', .03)
            G.box(t + .26, t + 1.06, 2.15, 2.18, .5, .8, 'cold', 0)
            k.word(G, t + .66, 2.22, .10, ('К2', 'К2', 'ВЫХОД', 'ЗАКРЫТО', 'К2')[i], 'amber' if i != 3 else 'red', -.004)
            k.spot((t + .66, 2.1, A1 + .75), (t + .66, 0, A1 + .75), 0xd6ecff, 2.4, angle=120, radius=.12, air=.2)
    # Beside them: the ticket room, thick, a window with somebody in it, posters, a door.
    for a, b in ((11.55, 19.2),):
        pierced(k, G, a, b, 0, R, [(12.9, 15.7, 1.02, 2.2)], .0, .32, 'slate', .26, 'mustard')
        G.box(12.7, 15.9, .94, 1.02, -.28, .5, 'steel', .015)
        G.box(13.2, 15.4, 2.36, 2.72, -.10, .02, 'soot', .02)
        light_word(k, G, 14.3, 2.44, .20, 'СПРАВКА', 'warm', -.11)
        k.door(G, 17.4, 18.6, .0, 2.1, leaf='mustard', lamp='warm')
        k.box((a, 0, A1 + .4), (a + .15, R, EZ0 - .1), 'slate', .02)
        k.box((b - .15, 0, A1 + .4), (b, R, EZ0 - .1), 'slate', .02)
        k.box((a, 0, EZ0 - .22), (b, R, EZ0 - .1), 'pale', .01)
        k.goods(wall_at(k, (0, 0, EZ0 - .24), (1, 0, 0), (0, 0, 1)), a + .4, b - 2.2, (.5, .95, 1.4, 1.85), -.24, .0)
        k.area((14.3, 2.9, 11.9), (0, -1, 0), 3, .6, GOLD, 26)
        x.man(14.2, 12.1, math.pi, 'stand')
    # From here on it is the wall of the way down, on the street's side: seats and the big map.
    k.box((19.2, 0, A1 + .1), (31.2, R, A1 + .42), 'slate', .03)
    for i in range(4):
        t = 20.7 + i * 3
        G.box(t - 1.4, t + 1.4, .2, 2.9, -.05, .02, ('dark', 'teal', 'dark', 'rust')[i], .04)
    G.box(19.6, 24.6, .75, 2.45, -.09, -.04, 'soot', .03)
    for j, m in enumerate(('amber', 'cyan')):
        yy = 1.85 - j * .5
        G.box(19.9, 24.3, yy, yy + .03, -.10, -.08, m, 0)
        for i in range(8):
            G.box(19.95 + i * .6, 20.03 + i * .6, yy - .025, yy + .055, -.106, -.08, 'warm', 0)
            G.box(19.85 + i * .6, 20.20 + i * .6, yy - .14, yy - .11, -.10, -.08, 'ink', 0)
    G.box(19.6, 24.6, 2.52, 2.57, -.16, -.02, 'warm', 0)
    k.area(G.p(22.1, 2.5, -.25), (0, -1, .4), 4.6, .1, WARMW, 7)
    seat_row(k, A1 + .04, -1, 25.4, 30.4, 9, mat='mustard')
    # The way down: its mouth, a rail round it, a lit arch.
    for a, b in (((31.3, EZ0 - .1), (35.3, EZ0 - .1)), ((31.3, EZ1 + .1), (35.3, EZ1 + .1)), ((31.3, EZ0 - .1), (31.3, EZ1 + .1))):
        k.rail((a[0], 0, a[1]), (b[0], 0, b[1]), 'panel', step=1.35)
    M = wall_at(k, (31.2, 0, 0), (0, 0, 1), (-1, 0, 0))
    M.box(EZ0 - .3, EZ1 + .3, 2.2, R, .0, .3, 'dark', .04)
    light_word(k, M, 14.0, 2.52, .36, 'К2 · ОБРАТНО', 'amber', -.01)
    # In the middle: tea and noodles, luggage in cages, a pillar of posters.
    x0, x1, z0, z1 = 12.4, 18.6, 13.35, 15.6
    k.box((x0, 0, z0), (x1, .95, z1), 'rust', .05)
    k.box((x0 - .16, .95, z0 - .10), (x1 + .16, 1.03, z1 + .22), 'steel', .02)
    k.box((x0 - .1, .84, z0 - .06), (x1 + .1, .92, z1 + .16), 'mustard', .01)
    k.box((x0 + .2, 2.35, z0), (x1 - .2, 2.62, z1 + .25), 'dark', .05)
    k.box((x0 + .3, 2.32, z1 + .06), (x1 - .3, 2.36, z1 + .14), 'warm', 0)
    S = Outside(wall_at(k, (0, 0, z1 + .25), (1, 0, 0), (0, 0, 1)))
    light_word(k, S, (x0 + x1) / 2, 2.40, .17, 'ЛАПША · ЧАЙ · ХЛЕБ', 'warm', -.006)
    for a in (x0 + .25, x1 - .25):
        k.box((a - .08, 1.0, z0 + .1), (a + .08, 2.4, z0 + .26), 'dark', .02)
        k.box((a - .08, 1.0, z1 - .1), (a + .08, 2.4, z1 + .06), 'dark', .02)
    q = wall_at(k, (0, 0, z0 + .15), (1, 0, 0), (0, 0, -1))
    k.goods(q, x0 + .5, x1 - .5, (1.08, 1.45, 1.85), -.24, .0, wide=(.10, .30), high=(.10, .26), gap=(.02, .08))
    for i in range(13):
        t = x0 + .5 + i * .43
        if i % 4 != 3:
            k.tube((t, 1.03, z1 - .25), (t, 1.03 + (.10, .22, .13, .3)[i % 4], z1 - .25), (.07, .05, .09)[i % 3], ('white', 'teal', 'orange', 'brass')[i % 4], n=12)
    for t in (x0 + 1.0, x0 + 2.4, x1 - 2.4, x1 - 1.0):
        k.tube((t, 0, z1 + .62), (t, .64, z1 + .62), .035, 'dark', n=10)
        k.tube((t, .64, z1 + .62), (t, .70, z1 + .62), .18, 'mustard', n=16)
    k.area(((x0 + x1) / 2, 2.28, (z0 + z1) / 2 + .3), (0, -1, .1), 5.2, 1.0, GOLD, 34)
    x.man(14.4, 14.7, 0, 'stand')
    x.man(16.6, 14.6, .3, 'stand')
    for i in range(3):
        a = 4.4 + i * 1.75
        L = wall_at(k, (0, 0, 15.2), (1, 0, 0), (0, 0, -1))
        k.box((a, 0, 13.7), (a + 1.7, 2.3, 15.2), 'dark', .04)
        k.box((a + .06, 2.3, 13.7), (a + 1.64, 2.36, 15.2), 'mustard', .015)
        for j in range(3):
            for e in range(2):
                p, y0 = a + .06 + e * .8, .12 + j * .72
                L.box(p, p + .78, y0, y0 + .70, -.05, .02, ('slate', 'teal', 'slate', 'mustard')[(i + j * 2 + e) % 4], .02)
                L.box(p + .6, p + .68, y0 + .3, y0 + .42, -.07, -.05, 'steel', .004)
                if (i + j + e) % 3 == 0:
                    L.box(p + .1, p + .16, y0 + .55, y0 + .6, -.06, -.045, 'amber', 0)
        F = Outside(wall_at(k, (0, 0, 13.7), (1, 0, 0), (0, 0, 1)))
        F = wall_at(k, (0, 0, 13.7), (1, 0, 0), (0, 0, 1))
        for j in range(4):
            for e in range(2):
                p, y0 = a + .06 + e * .8, .12 + j * .54
                F.box(p, p + .78, y0, y0 + .52, -.05, .02, ('teal', 'wall', 'teal', 'rust', 'mustard')[(i * 2 + j + e * 3) % 5], .02)
                F.box(p + .6, p + .67, y0 + .2, y0 + .32, -.07, -.05, 'steel', .004)
                F.box(p + .08, p + .30, y0 + .36, y0 + .41, -.058, -.048, 'amber' if (i + j + e) % 3 else 'cyan', 0)
        light_word(k, F, a + .85, 2.42, .16, 'БАГАЖ', 'warm', -.02)
    k.kiosk(36.9, 13.6, posters=('crane', 'gate', 'water', 'crane'))
    k.kiosk(12.3, 16.6, posters=('gate', 'water', 'crane', 'gate'))
    # Along the wall of the way down, on the lifts' side: seats, machines, a shelf of parcels, thick posts between them.
    T0 = EZ1 + .16
    for i, t in enumerate((19.75, 23.35, 26.95, 30.55)):
        k.box((t - .32, 0, T0), (t + .32, R, T0 + .95), 'dark', .08)
        k.box((t - .36, 0, T0 - .02), (t + .36, .34, T0 + 1.0), 'mustard', .04)
        k.number(Outside(wall_at(k, (0, 0, T0 + .95), (1, 0, 0), (0, 0, 1))), t, 1.0, .7, str(i + 1), 'ink', -.006)
        k.box((t - .18, 2.0, T0 + .94), (t + .18, 2.06, T0 + .97), 'warm', 0)
        k.spot((t, 2.0, T0 + 1.05), (t, 0, T0 + 1.6), GOLD, 3, angle=140, soft=.9, radius=.1, air=0)
    k.box((19.4, 0, T0 - .04), (31.2, R, T0 + .02), 'wall', .01)
    seat_row(k, T0 + .04, 1, 20.2, 22.9, 5, mat='mustard')
    k.machine([23.9, 0, T0, 25.1, 2.1, T0 + .85], '+z', 'mustard', 'cold')
    k.machine([25.2, 0, T0, 26.4, 2.1, T0 + .85], '+z', 'teal', 'cold')
    Q = Outside(wall_at(k, (0, 0, T0 + .02), (1, 0, 0), (0, 0, 1)))
    k.goods(Q, 27.5, 30.1, (.15, .72, 1.28, 1.80), -.62, .0, wide=(.3, .62), high=(.26, .46), gap=(.03, .1))
    for t in (21.55, 28.8):
        Q.box(t - 1.1, t + 1.1, 1.25 if t < 22 else 2.42, 2.2 if t < 22 else 2.9, -.05, .02, 'soot', .02)
        light_word(k, Q, t, 1.80 if t < 22 else 2.56, .20, 'К2 · 1 МИН' if t < 22 else 'ПОСЫЛКИ', 'amber', -.06)
    # The low ceiling: beams, a channel, lamps; over the lane to the lifts it stops.
    for a in np.arange(c0, E - .1, 3.0):
        b = min(a + 3.0, E)
        k.box((a - .14, R - .22, A1 + .1), (a + .14, R + .1, SLOT), 'dark', .04)
        for z0, z1 in ((A1 + .1, 12.7), (13.5, 15.2)):
            k.box((a + .16, R - .04, z0), (b - .16, R + .02, z1), 'pale', .015)
        k.box((a + .6, R - .10, 12.86), (b - .6, R - .02, 13.34), 'dark', .02)
        k.box((a + .7, R - .115, 12.94), (b - .7, R - .10, 13.26), 'cold', 0)
        k.box((a + .16, R - .04, 16.2), (b - .16, R + .02, SLOT - .1), 'pale', .015)
        k.box((a + .6, R - .10, 15.5), (b - .6, R - .02, 15.9), 'dark', .02)
        k.box((a + .7, R - .115, 15.56), (b - .7, R - .10, 15.84), 'warm', 0)
        k.spot(((a + b) / 2, R - .2, 15.7), ((a + b) / 2, 0, 15.9), GOLD, 26, angle=132, soft=.9, radius=.2, air=.3)
        k.area(((a + b) / 2, 1.3, 12.0), (0, 1, 0), 2.6, 2.0, 0xffe6c8, 2.6)
        k.area(((a + b) / 2, 1.3, 16.8), (0, 1, 0), 2.6, 2.4, 0xffe6c8, 2.6)
        if round(a) % 2:
            k.spot(((a + b) / 2, R - .2, 13.1), ((a + b) / 2, 0, 12.6), 0xe6eef2, 18, angle=132, soft=.9, radius=.2, air=.2)
    for z, r, m in ((12.76, .06, 'rust'), (13.42, .05, 'steel'), (15.34, .07, 'rust'), (16.05, .04, 'mustard')):
        k.tube((c0, R + .06, z), (E, R + .06, z), r, m, n=10, caps=False)
    k.box((c0, R + .14, A1 + .1), (E, R + .4, SLOT), 'dark', .02)
    # The second floor: its balcony to the lifts, rooms with lamps behind it; and its face to the slot.
    y = R + .4
    k.plates([c0 + 3 * i for i in range(12)] + [E], [15.2, SLOT], y=y)
    k.rail((c0, y, SLOT - .06), (E, y, SLOT - .06), 'panel', step=1.5)
    V = Outside(wall_at(k, (0, y, 15.2), (1, 0, 0), (0, 0, 1)))
    U = wall_at(k, (0, y, A1 + .1), (1, 0, 0), (0, 0, 1))
    for i in range(9):
        a = c0 + .2 + i * 3.88
        for P, n in ((V, 0), (U, 1)):
            if n and 11.0 < a + 1.9 < 20.5:
                continue
            P.box(a, a + 3.84, .0, .9, -.12, .1, ('slate', 'dark')[i % 2], .03)
            P.box(a, a + 3.84, 2.05, 3.6 if not n else 2.3, -.12, .1, ('dark', 'slate')[i % 2], .03)
            P.box(a + .15, a + 3.69, .92, 2.03, -.02, .05, 'window' if (i + n) % 4 != 2 else 'soot', 0)
            for t in (a + .1, a + 1.3, a + 2.5, a + 3.74):
                P.box(t - .06, t + .06, .88, 2.07, -.10, .02, 'dark', .015)
            if (i + n) % 3 == 0:
                for j in range(7):
                    P.box(a + .2, a + 1.25, 1.12 + j * .12, 1.16 + j * .12, -.05, -.02, 'dark', 0)
    k.box((c0, 7.4, A1 + .1), (E, 7.7, WALL), 'dark', .04)
    for i in range(6):
        t = 7 + i * 6
        k.box((t - 2.2, 7.36, 17.6), (t + 2.2, 7.40, 18.0), 'cold', 0)
        k.area((t, 7.32, 17.8), (0, -1, .1), 4.4, .4, 0xe2edf4, 46)
    # The dispatcher sits over the street and sees both ways.
    k.cab(wall_at(k, (0, 0, A1 + .1), (1, 0, 0), (0, 0, 1)), 12.4, 19.6, 3.1, 1.75, high=2.1)
    x.man(15.2, 10.1, math.pi, 'sit', None, 3.32)
    x.man(17.0, 10.1, math.pi, 'sit', None, 3.32)
    # The big board where the street and the hall meet.
    a, b, y0, y1 = 20.8, 33.4, 3.45, 5.25
    U0 = wall_at(k, (0, 0, A1 - .15), (1, 0, 0), (0, 0, 1))
    U0.box(a, b, y0, y1, 0, .25, 'soot', .05)
    for v in (y0 - .04, y1 - .06):
        U0.box(a - .1, b + .1, v, v + .10, -.05, .28, 'mustard', .02)
    k.word(U0, b - 1.2, y0 + .5, .95, 'К2', 'amber', -.02)
    k.word(U0, b - 2.6, y0 + 1.0, .40, 'ТОРГОВЫЙ · 1 МИН', 'warm', -.02, at='left')
    k.word(U0, b - 2.6, y0 + .38, .30, 'ЖИЛАЯ · СКЛАД · СТУПЕНИ', 'warm', -.02, at='left')


def down(k, x):
    """The slanting passage between the two streets: 2.1 m wide, 2.3 high, lamps along it, windows where it goes through the freight hall."""
    p, q = np.array((EX0, -PITCH, 0.0)), np.array((EX1, 0.0, 0.0))
    d = q - p
    L = float(np.linalg.norm(d))
    d /= L
    up = np.array((-d[1], d[0], 0.0))
    k.flight((EX0, -PITCH, EZ0 + .1, EX1, 0, EZ1 - .1), '+x', 48, lit='cold')
    k.bar(p - up * .55 + (0, 0, 14), q - up * .55 + (0, 0, 14), EZ1 - EZ0 + .3, .3, 'dark', up=up, cut=.03)
    n = 12
    for i in range(n):
        a, b = p + d * L * i / n, p + d * L * (i + 1) / n
        y = (a[1] + b[1]) / 2
        if a[0] > 31.6:
            break
        glass = -5.6 < y + 1.2 < -1.0
        for z, s in ((EZ0, -1), (EZ1, 1)):
            o = np.array((0, 0, z + s * .08))
            for lo, hi in (((-.4, 2.5),) if not glass else ((-.4, .85), (1.95, 2.5))):
                k.bar(a + up * (lo + hi) / 2 + o + d * .02, b + up * (lo + hi) / 2 + o - d * .02, .16, hi - lo, 'slate' if i % 2 else 'dark', up=up, cut=.02)
            if glass:
                k.bar(a + up * .85 + o, a + up * 1.95 + o, .2, .14, 'mustard', up=(0, 0, 1), cut=.02)
                g = np.array((0, 0, z))
                x.pane(a + up * .85 + g, b + up * .85 + g, b + up * 1.95 + g, a + up * 1.95 + g)
            k.bar(a + up * .95 + (0, 0, z - s * .09), b + up * .95 + (0, 0, z - s * .09), .05, .05, 'mustard', up=up, cut=.012)
            k.bar(a + up * .12 + d * .15 + (0, 0, z - s * .02), b + up * .12 - d * .15 + (0, 0, z - s * .02), .04, .04, 'amber', up=up, cut=0)
        k.bar(a + up * 2.55 + (0, 0, 14), b + up * 2.55 + (0, 0, 14), EZ1 - EZ0 + .3, .16, 'dark', up=up, cut=.02)
        k.bar(a + up * 2.44 + d * .2 + (0, 0, 14), b + up * 2.44 - d * .2 + (0, 0, 14), .3, .04, 'warm' if i % 2 else 'cold', up=up, cut=0)
        m = (a + b) / 2 + up * 2.38 + (0, 0, 14)
        k.area(m, -up, 1.0, .4, GOLD if i % 2 else 0xdfe9f0, 11)


# ---- under the street: the freight

def mouth(k):
    """The top of the way down: walls from the stairs to the floor, a lamp line and the arrows of the lower way on them."""
    for z, s in ((EZ0, -1), (EZ1, 1)):
        w = wall_at(k, (0, 0, z), (1, 0, 0), (0, 0, s))
        for i in range(3):
            a = 31.3 + i * 1.34
            w.box(a + .01, a + 1.33, -4.2 + i * .9, -.06, .0, .16, ('slate', 'wall', 'slate')[i], .02)
        w.box(31.4, 35.2, -.62, -.52, -.04, .02, 'warm', 0)
        k.hatch(w, 31.4, 35.2, -.44, -.24, 'mustard', .4, -.004)
        k.area(w.p(33.2, -.5, -.12), (0, -1, -s * .5), 3.4, .1, GOLD, 4)
        for j in range(3):
            k.chevron(w, 34.4 - j * .5, -1.45 - j * .4, .4, 'mustard', way=-1, d=-.004)


def cargo(k, x):
    """The train's belly opens to it: arms, a roller table, containers on shelves. All of the city's goods go under the passengers' feet."""
    f, c = -4.9, -.55
    k.box((-E, -6.6, A0 + .1), (E, f - .02, WALL), 'dark', .05)
    k.plates([-E + 6 * i for i in range(14)], [A0 + .3, 9.4, 11.9, 15.4], y=f, mat='dark', dens=6)
    e = wall_at(k, (0, 0, A0), (1, 0, 0), (0, 0, 1))
    for i in range(26):
        e.box(-E + i * 3 + .03, -E + 3 + i * 3 - .03, -6.45, -5.0, -.02, .3, ('wall', 'slate', 'wall')[i % 3], .05, dens=6)
    k.hatch(e, -E + .3, E - .3, -5.35, -5.08, 'mustard', .8, -.026)
    e.box(-E, E, -5.72, -5.62, -.06, .02, 'warm', 0)
    k.word(e, -20, -6.35, .5, 'ГРУЗ · НЕ СТОЯТЬ ПОД СТРЕЛОЙ', 'ink', -.026)
    k.word(e, 20, -6.35, .5, 'ГРУЗ · ПОРТ', 'ink', -.026)
    k.box((-E, f, 18.8), (E, c, WALL), 'dark', .05, dens=4)
    # Shelves along the back: two tiers of containers, their fronts to the rift.
    r = random.Random(8)
    i = 0
    for a in np.arange(-E + .5, 27.4, 4.2):
        for t in (0, 1):
            y0 = f + .12 + t * 2.02
            k.box((a - .15, y0 - .12, 12.3), (a + 4.05, y0, 18.6), 'mustard' if t else 'dark', .02, dens=5)
            container(k, a + .06, a + 3.84, -1, FREIGHT[(i * 5) % 12], 200 + i * 3, y0 + .02, y0 + 1.78, -15.6, -12.4)
            i += 1
        k.box((a - .21, f, 12.2), (a - .03, c, 12.5), 'mustard', .03)
        k.box((a - .22, f, 12.16), (a - .02, f + .8, 12.54), 'hazard', .03)
    # The rails the arms go on, and the arms: one holds a container half way to the train.
    for z in (7.3, 10.6):
        k.box((-E, f, z - .14), (E, f + .10, z + .14), 'steel', .02)
    for j, X in enumerate((-29.2, -15.8, -2.4, 11.2, 24.6)):
        k.box((X - 1.2, f + .10, 7.1), (X + 1.2, f + .75, 10.8), 'mustard', .08)
        k.box((X - 1.22, f + .3, 7.08), (X + 1.22, f + .5, 10.82), 'hazard', .02)
        k.tube((X, f + .75, 9.0), (X, f + 1.35, 9.0), .62, 'dark', n=24)
        out = 7.0 if j % 2 == 0 else 8.4
        s, h = np.array((X, f + 1.3, 9.0)), np.array((X, -1.15, 10.2 if j % 2 == 0 else 10.8))
        g = np.array((X, -1.35, out))
        k.bar(s, h, .62, .54, 'mustard', up=(0, .3, -1), cut=.08)
        k.tube(h - (.5, 0, 0), h + (.5, 0, 0), .36, 'dark', n=20)
        k.bar(h, g, .46, .40, 'mustard', cut=.06)
        k.box((X - 1.6, g[1] - .42, g[2] - .25), (X + 1.6, g[1] - .16, g[2] + .25), 'dark', .04)
        for t in (-1.5, 1.5):
            k.box((X + t - .1, g[1] - 1.0, g[2] - .3), (X + t + .1, g[1] - .2, g[2] + .3), 'hazard', .03)
        if j % 2 == 0:
            container(k, X - 1.9, X + 1.9, -1, FREIGHT[(j * 3 + 1) % 12], 330 + j, g[1] - 2.1, g[1] - .45, -9.1, -6.9)
        k.box((X - .1, h[1] + .35, h[2] - .1), (X + .1, h[1] + .5, h[2] + .1), 'amber', 0)
    # Between two arms a container waits on rollers, somebody checks its paper; crates are stacked along the edge.
    for j, X in enumerate((-35.6, -22.5, -9.1, 4.4, 17.9)):
        k.box((X - 2.1, f, 8.6), (X + 2.1, f + .30, 11.7), 'dark', .04)
        for i in range(9):
            k.tube((X - 1.9 + i * .475, f + .33, 8.6), (X - 1.9 + i * .475, f + .33, 11.7), .07, 'steel', n=9)
        container(k, X - 1.9, X + 1.9, -1, FREIGHT[(j * 5 + 3) % 12], 410 + j * 6, f + .42, f + 2.05, -11.6, -8.7)
        for i in range(3):
            q = X - 1.7 + i * 1.25
            k.crate((q, f, 6.95), (q + 1.0, f + .8, 7.85), CASES[(i + j) % 6], 'dark', .03)
            if (i + j) % 3:
                k.crate((q + .1, f + .8, 7.0), (q + .85, f + 1.35, 7.7), CASES[(i * 2 + j + 1) % 6], 'mustard', .03)
    # On the floor between them: crates, barrels, a cart.
    for i in range(22):
        X = -37 + i * 3.4 + r.uniform(-.5, .5)
        if X < 28 or min(abs(X - q) for q in (-29.2, -15.8, -2.4, 11.2, 24.6)) < 2.6:
            continue
        s = r.uniform(.7, 1.2)
        k.crate((X - s / 2, f, 7.7 + (i % 3) * .9), (X + s / 2, f + s * .8, 7.7 + (i % 3) * .9 + s * .9), r.choice(('teal', 'rust', 'pale', 'slate')), 'mustard')
        if i % 2:
            k.crate((X - s * .3, f + s * .8, 7.9 + (i % 3) * .9), (X + s * .3, f + s * 1.35, 7.9 + (i % 3) * .9 + s * .5), 'mustard', 'dark')
    # The ceiling: beams, mains, lamps that hang low; plates also under the stop, and light on the shelves.
    for i in range(13):
        a = -E + i * 6
        for z0, z1 in ((A0 + .15, 9.0), (9.7, 12.0), (12.0, 15.4), (15.4, 18.8)):
            if z0 == 12.0 and a + 6 > EX0 + 7 and a < EX1 + .5:
                continue                                                  # the way down goes through here
            k.box((a + .03, c - .07, z0 + .02), (a + 5.97, c - .01, z1 - .02), 'wall' if (i + round(z0)) % 3 else 'slate', .02, dens=6)
        k.area((a + 3, c - .12, 12.0), (0, -1, .45), 5, .2, WARMW, 40)
    for a in np.arange(-36, 37, 6):
        k.box((a - .2, c - .45, A0 + .1), (a + .2, c + .02, 18.8), 'dark', .04, dens=6)
        for z, m, col, p in ((8.4, 'cold', 0xdfeaf2, 130), (11.6, 'warm', GOLD, 95)):
            k.box((a + 1.4, c - .50, z - .16), (a + 4.6, c - .36, z + .16), 'dark', .03)
            k.box((a + 1.5, c - .52, z - .11), (a + 4.5, c - .50, z + .11), m, 0)
            k.area((a + 3, c - .56, z), (0, -1, 0), 3, .3, col, p * .55)
    for z, q, m in ((7.0, .16, 'rust'), (9.6, .13, 'steel'), (10.1, .09, 'mustard'), (12.0, .18, 'rust')):
        k.tube((-E, c - .22, z), (E, c - .22, z), q, m, n=12, caps=False, dens=6)
    for a, z, y in ((-23.6, 8.25, .1), (-7.6, 8.3, .3), (4.0, 8.25, -.3), (20.6, 9.2, -1.6), (31.5, 8.8, .2), (-26.4, 11.4, 1.6), (7.4, 10.2, -1.5)):
        x.man(a, z, y, 'tablet', None, f)


def lower(k, x):
    """Behind the lower street: no stop here but stores, pipes, a wall of works; at the east end the foot of the way up."""
    y = -PITCH
    W = wall_at(k, (0, y, A1 + .2), (1, 0, 0), (0, 0, 1))
    k.cladding(W, -E, 16.4, 0, TOP, 18, [1.2, 1.5, 1.2, 1.4], ('slate', 'dark', 'slate', 'wall'), .0, .4, dens=8)
    for i, a in enumerate(np.arange(-35.5, 15, 7.2)):
        if i % 3 == 0:
            k.door(W, a - .6, a + .6, .0, 2.1, leaf='mustard', lamp='warm')
            k.word(W, a + 1.5, 1.1, .5, f'Н{i + 1}', 'ink', -.01)
        elif i % 3 == 1:
            seat_row(k, A1 + .15, -1, a - 1.6, a + 1.6, 6, y=y, mat='orange')
            W.box(a - 1.6, a + 1.6, 1.25, 2.1, -.05, .02, 'soot', .02)
            W.box(a - 1.4, a + .9, 1.75, 1.80, -.065, -.045, 'amber', 0)
            W.box(a - 1.4, a + .3, 1.5, 1.54, -.065, -.045, 'cyan', 0)
        else:
            W.box(a - 1.8, a + 1.8, .3, 2.1, -.25, .02, 'teal', .05)
            for j in range(4):
                W.box(a - 1.6 + j * .85, a - .9 + j * .85, .5, 1.9, -.29, -.2, 'dark', .03)
                W.box(a - 1.3 + j * .85, a - 1.2 + j * .85, 1.6, 1.68, -.30, -.28, ('amber', 'signal', 'cyan', 'amber')[j], 0)
    for j, (z, r, m) in enumerate(((.18, .09, 'rust'), (.40, .05, 'steel'), (.52, .04, 'mustard'))):
        k.tube((-E, y + 2.72 + z, A1 - .05), (16, y + 2.72 + z, A1 - .05), r, m, n=11, caps=False)
    # The east end: low, bright, the arch of the way up in it.
    a0 = 16.4
    k.plates([a0, 18.2, EX0], [A1, 12.9, 15.1, 17], y=y)
    k.plates([EX0 + 3 * i for i in range(7)] + [E], [A1, EZ0 - .1], y=y)
    k.box((a0, y - .4, A1), (E, y - .08, 17), 'dark', .03)
    k.box((a0 - .3, y, A1 + .2), (a0, y + 3.0, 17.2), 'slate', .03)
    k.box((a0, y, 17.0), (EX0 + 5, y + 3.0, 17.3), 'slate', .03)
    k.box((a0, y + 2.9, A1 - .1), (E, y + 3.3, 17.2), 'dark', .04)
    k.box((EX0 + .9, y, EZ1 + .2), (EX0 + 1.2, y + 3.0, 17.2), 'slate', .03)
    k.box((EX0 + 3, y, EZ0 - .12), (E, y + 3.0, EZ0 + .1), 'slate', .03)
    k.box((E - .3, y, A1), (E, y + 3.0, EZ0), 'slate', .03)
    M = wall_at(k, (EX0 + .3, y, 0), (0, 0, 1), (1, 0, 0))
    k.gate(M, EZ0 + .02, EZ1 - .02, 2.45, corner=.4, jamb=.4, d0=-.35, d1=.2, lit='warm')
    light_word(k, M, 14.0, 2.62, .22, 'ВВЕРХ · ЛИФТЫ', 'amber', -.37)
    B = wall_at(k, (0, y, EZ0 - .13), (1, 0, 0), (0, 0, 1))
    k.machine([24.0, y, 11.95, 25.3, y + 2.05, 12.8], '-z', 'rust', 'cold')
    k.machine([25.5, y, 11.95, 26.8, y + 2.05, 12.8], '-z', 'mustard', 'cold')
    seat_row(k, 12.8, -1, 28.0, 33.0, 9, y=y, mat='orange')
    k.goods(B, 34.0, 38.4, (.3, .9, 1.5), -.5, .0)
    for t in (18.1, 22, 26, 30, 34, 37.5):
        k.box((t - .9, y + 2.86, 11.7), (t + .9, y + 2.90, 12.0), 'cold' if t > 20 else 'warm', 0)
        k.area((t, y + 2.84, 11.85), (0, -1, 0), 1.8, .3, 0xe2edf4 if t > 20 else GOLD, 17)


# ---- the mass

def brow(k):
    """Over the street a brow of four metres with rooms in it, and from it the arms that hold the girders: short and as thick as the train's frames."""
    y0, y1 = TOP + .25, 9.5
    k.box((-E, y0, GL), (E, y1, A1), 'dark', .1, dens=2)
    k.box((-E, y0, A1), (3.6, y1, WALL), 'dark', .1, dens=2)
    k.box((3.6, 7.75, A1), (E, y1, WALL), 'dark', .1, dens=2)
    F = wall_at(k, (0, 0, A0 + .1), (1, 0, 0), (0, 0, 1))
    k.cladding(F, -E, E, y0, 7.3, 26, 1, ('wall', 'slate', 'wall', 'wall'), .0, .5, gap=.04, cut=.05, dens=6)
    k.cladding(F, -E, E, 8.35, y1, 17, 1, ('wall', 'slate', 'wall'), .0, .5, gap=.05, cut=.06, dens=6)
    for i in range(20):
        a = -E + .1 + i * 3.9
        lit = i % 5 not in (1, 3)
        F.box(a + .12, a + 3.70, 7.40, 8.25, .20, .30, 'window' if lit else 'soot', 0)
        for t in (a, a + 1.3, a + 2.6):
            F.box(t - .10, t + .10, 7.28, 8.37, -.02, .3, 'dark', .03)
    F.box(-E, E, 7.26, 7.36, -.10, .3, 'mustard', .02)
    F.box(-E, E, y0 - .05, y0 + .06, -.08, .2, 'mustard', .02)
    F.box(-E, E, y0 + .10, y0 + .15, -.05, .02, 'warm', 0)
    S = k.slope((0, y1, A0 + .1), (0, 13.2, 10.2), (1, 0, 0))
    k.cladding(S, -E, E, .0, 5.1, 13, [2, 3], ('wall', 'slate', 'wall', 'slate'), .0, .6, gap=.07, cut=.08, dens=4)
    # The name stands on the visor's edge, higher than a storey, lit from below.
    k.word(wall_at(k, (0, 0, 2.5), (1, 0, 0), (0, 0, 1)), 9, 11.0, 3.4, 'ПОРТ', 'pale', 0, deep=.45, wide=1.12)
    for t in (2.6, 6.9, 11.1, 15.4):
        k.box((t - .12, 10.4, 3.0), (t + .12, 14.2, 3.3), 'dark', .03)
    for y in (10.85, 14.3):
        k.box((2.2, y - .10, 2.75), (15.8, y + .10, 3.1), 'dark', .04)
    k.box((2.6, 10.62, 1.5), (15.4, 10.74, 1.75), 'dark', .02)
    k.box((2.7, 10.74, 1.55), (15.3, 10.77, 1.70), 'warm', 0)
    k.area((9, 10.8, 1.4), (0, 1, .55), 12.6, .2, WARMW, 150)
    for x in ARMS:
        # Over the upper girder; its root is as deep as the brow.
        tapered(k, (x, 13.0, 11.0), (x, 11.6, -2.6), 2.2, 4.3, 2.5, 'slate', n=6, cut=.14)
        tapered(k, (x, 13.12, 11.0), (x, 11.72, -2.7), .9, 4.6, 2.8, 'dark', n=6, cut=.06)
        k.bar((x, 13.16, 10.8), (x, 11.78, -2.7), 2.3, .12, 'mustard', cut=.03)
        for s in (-1, 1):
            k.box((x - 1.2, HI - 1.35, s * 1.80), (x + 1.2, HI + .9, s * 2.3), 'mustard', .08)
            k.box((x - .5, HI - 1.0, s * 2.28), (x + .5, HI + .4, s * 2.42), 'dark', .04)
        k.box((x - .9, 9.3, -3.1), (x + .9, 11.5, -2.6), 'hazard', .06)
        k.box((x - .14, 11.6, -3.0), (x + .14, 11.9, -2.7), 'red', 0)
        # Beside the freight hall: the arm of the lower girder.
        k.box((x - 1.0, -4.5, 1.2), (x + 1.0, -2.75, A0 + .5), 'slate', .10)
        k.box((x - .5, -4.62, 1.1), (x + .5, -2.70, A0 + .6), 'dark', .06)
        for s in (-1, 1):
            k.box((x - 1.05, -PITCH + HI - 1.2, s * 1.78), (x + 1.05, -PITCH + HI + .45, s * 2.2), 'mustard', .06)
    # Between the arms the brow goes on over the train as a thick visor, in three pieces of different depth.
    for i, (a, b) in enumerate(zip(ARMS, ARMS[1:])):
        for j in range(3):
            p, q = a + 1.35 + j * 5.1, a + 1.35 + j * 5.1 + 4.98
            z = (2.7, 3.7, 2.7)[(i + j) % 3]
            k.box((p, 9.62, z), (q, 10.55, 7.6), ('wall', 'slate')[(i + j) % 2], .12, dens=6)
            k.box((p + .3, 9.55, z + .35), (q - .3, 9.63, 6.4), 'dark', .03, dens=8)
            k.box((p + .5, 9.51, z + .8), (q - .5, 9.56, z + 1.1), 'warm', 0)
            k.box((p + .2, 9.7, z - .04), (q - .2, 9.84, z + .02), 'mustard', .02)
        k.area(((a + b) / 2, 9.45, 4.6), (0, -1, -.1), 14, .5, GOLD, 380)
        k.area(((a + b) / 2, 8.9, 5.6), (0, .2, 1), 14, .3, GOLD, 90)
    for i in range(13):
        t = -36 + i * 6
        k.area((t, 15.9, 7.6), (0, -1, .55), 5, .3, WARMW, 330)
        k.area((t, 10.9, 5.2), (0, .8, 1), 5, .3, GOLD, 210)
        k.box((t - 1.6, 10.58, 5.3), (t + 1.6, 10.74, 5.6), 'dark', .03)
        k.box((t - 1.5, 10.74, 5.36), (t + 1.5, 10.78, 5.54), 'warm', 0)
        k.area((t, -12.4, 5.6), (0, -1, .35), 5, .3, GOLD, 120)
    girder(k, -E, E, 0)
    girder(k, -E, E, -PITCH, path=False)


def house(k):
    """The house the station is cut into: its blind front stands on the brow, the dam goes on under it."""
    X = 41.0
    front = wall_at(k, (0, 0, 10.2), (1, 0, 0), (0, 0, 1))
    k.cladding(front, -X, X, 13.2, 16.4, 21, 1, ('dark', 'slate'), .3, 1.4, gap=.08, cut=.08, dens=3)
    front.box(-X, X, 16.3, 17.1, -1.2, .8, 'dark', .15, dens=2)
    k.hatch(front, -X + 1, X - 1, 16.45, 16.95, 'mustard', 1.6, -1.22)
    front.box(-X + 1, X - 1, 16.20, 16.28, -.9, -.6, 'warm', 0)
    k.cladding(front, -X, X, 17.1, 101, [9, 14, 9, 18, 12, 9], [8, 12, 15, 11, 20, 16], SKIN, -.8, 3.0, gap=.35, cut=.25, dens=.9)
    for t, y, w, h in ((-19, 34, 9, 1.5), (12, 24, 14, 1.5), (27, 52, 6, 1.4), (-6, 66, 8, 1.4), (-28, 22, 7, 1.4)):
        front.box(t - w / 2 - .6, t + w / 2 + .6, y - .6, y + h + .6, -1.7, .2, 'dark', .2, dens=2)
        front.box(t - w / 2, t + w / 2, y, y + h, -1.73, -1.65, 'window', 0)
        front.box(t - w / 2 - 1, t + w / 2 + 1, y - 1.0, y - .6, -3.2, .2, 'slate', .1, dens=2)
    # Under the lower street: a deep foot that comes out as far as the edge, then the dam.
    foot = wall_at(k, (0, 0, A0 + .1), (1, 0, 0), (0, 0, 1))
    k.cladding(foot, -E, E, -15.6, -12.5, 13, 1, ('wall', 'slate'), .0, 1.0, gap=.07, cut=.08, dens=3)
    foot.box(-E, E, -12.95, -12.8, -.10, .02, 'warm', 0)
    k.hatch(foot, -E + .4, E - .4, -13.6, -13.15, 'mustard', 1.2, -.024)
    under = k.slope((0, -24, 15.5), (0, -15.6, A0 + .1), (1, 0, 0))
    k.cladding(under, -X, X, 0, 12.2, 9, [5, 5], ('dark', 'slate', 'dark'), .0, 1.2, gap=.12, cut=.1, dens=2)
    for x in ARMS:
        tapered(k, (x, -15.4, 13.4), (x, -47, 14.8), 2.6, 7.2, 1.3, 'slate', up=(0, 0, 1), n=8, cut=.16)
        k.bar((x, -16.2, 6.25), (x, -45.5, 13.0), .8, .2, 'mustard', up=(0, 0, 1), cut=.03)
        k.box((x - 1.5, -16.0, 5.9), (x + 1.5, -13.4, 7.6), 'dark', .12, dens=4)
    dam = k.slope((0, -150, -3.0), (0, -22, 17.5), (1, 0, 0))
    L = math.hypot(128, 20.5)
    k.cladding(dam, -X, X, 0, L, [14, 9, 18, 9, 14], [34, 24, 30, 22, 20], SKIN, .0, 3.0, gap=.35, cut=.25, dens=.9)
    for t, y, w, h in ((-14, L - 44, 8, 1.4), (18, L - 62, 10, 1.4), (-24, L - 88, 7, 1.4)):
        dam.box(t - w / 2 - .6, t + w / 2 + .6, y - .6, y + h + .6, -.9, .2, 'dark', .2, dens=2)
        dam.box(t - w / 2, t + w / 2, y, y + h, -.93, -.85, 'window', 0)
    tower(k, -X - 25, -X + 1.6, [(-150, 3.4, -96), (-96, 5.6, -58), (-58, 7.6, -24), (-24, 7.2, 30), (30, 7.0, 62), (62, 9.0, 104)], WALL + 10, -1, 3)
    tower(k, X - 1.6, X + 18, [(-150, 2.4, -84), (-84, 6.0, -40), (-40, 7.2, 16), (16, 6.4, 44), (44, 9.4, 78)], WALL + 10, -1, 4)
    for s in (-1, 1):
        a = s * (X + 4.5)
        k.box((a - 3.4, 5.6, 5.4), (a + 3.4, 6.0, 7.4), 'dark', .06)
        k.box((a - .6, 6.0, 7.10), (a + .6, 8.1, 7.24), 'mustard', .02)
        k.box((a - .5, 8.3, 6.8), (a + .5, 8.42, 7.2), 'warm', 0)
        k.rail((a - 3.3, 6.0, 5.55), (a + 3.3, 6.0, 5.55), 'panel', step=1.6)


def crowd(x):
    r = random.Random(23)
    for y in (0, -PITCH):
        for c in BAYS:
            for i in range(r.choice((2, 3, 4)) if not y else 1):
                # In a row beside the door, as the floor says.
                e = r.choice((-1, 1))
                x.man(c + e * (1.6 + i * .62), 7.5 + r.uniform(-.1, .25), math.pi - e * .5 + r.uniform(-.3, .3), r.choice(('stand', 'folded', 'tablet', 'stand')), None, y)
            if r.random() < .8:
                x.man(c + r.uniform(-3, 3), 8.6 + r.uniform(-.1, .1), r.uniform(-.6, .6) + math.pi / 2 * r.choice((-1, 1)), r.choice(('talk', 'stand')), None, y)
        for c in (-20, -6, 8, 24):
            x.man(c + r.uniform(-2, 2), 8.35, r.uniform(-.4, .4), r.choice(('lean', 'stand', 'tablet')), None, y + UP)
    for p, q, i in ((-29.9, -27.7, 1), (-21.6, -19.6, 0), (-16.8, -14.7, 3), (-8.2, -6.4, 2), (-.3, 2.1, 1)):
        x.man(p + .1 + (q - p - .2) * (i + .5) / 4, 10.12, math.pi, 'sit')
        if i % 2:
            x.man(p + .1 + (q - p - .2) * ((i + 2) % 4 + .5) / 4, 10.12, math.pi, 'sit')
    for i in (1, 3, 4, 7):
        x.man(25.4 + 5.0 * (i + .5) / 9, A1 - .30, math.pi, 'sit')
    for c in LIFTS:
        for i in range(3):
            x.man(c + (i - 1) * .75 + r.uniform(-.15, .15), 17.9 + r.uniform(-.3, .3), r.uniform(-.3, .3), r.choice(('stand', 'folded', 'tablet')))
    for a, z, y, p in ((13.4, 16.2, math.pi, 'stand'), (14.8, 16.25, math.pi, 'stand'), (15.4, 16.5, 2.4, 'talk'), (17.6, 16.2, math.pi, 'folded'), (7.6, 15.75, math.pi, 'tablet'), (22.6, 17.0, 1.2, 'talk'), (23.3, 17.1, -1.4, 'talk'), (24.6, 16.8, 3.0, 'stand'), (28.4, 16.75, 3.3, 'tablet'), (5.3, 12.9, 0, 'stand'), (7.9, 11.6, 0, 'stand'), (36.9, 12.2, 2.6, 'tablet')):
        x.man(a, z, y, p)
    x.stroll([-33, 8.62], [33, 8.62], 3)
    x.stroll([33, 7.98], [-33, 7.98], 2)
    x.stroll([5, 17.05], [33, 17.05], 2)
    x.stroll([-33, 7.7], [33, 7.7], 2, 1.2, UP)
    x.stroll([33, 8.2], [-33, 8.2], 2, 1.2, -PITCH)


def make(finish, mode):
    k, x = City('look-port', 113, []), Extra()
    k.signs = []
    S = [(a, 1.65, z) for a in np.arange(-37, 38, 3.4) for z in (7.4, 8.6)] + [(a, 1.65, 10.2) for a in GLASS_DOORS]
    G = [(a, UP + 1.65, 8.0) for a in np.arange(-37, 38, 4)]
    HL = [(a, 1.65, z) for a in np.arange(4.5, 38.6, 3.1) for z in (12.6, 16.2, 18.2)] + [(a, 1.65, 11.8) for a in (5.3, 6.6, 7.9, 9.2)] + [(36.6, 1.65, 14)]
    D = [(EX0 + (EX1 - EX0) * t, -PITCH * (1 - t) + 1.65, 14) for t in np.linspace(0, 1, 9)]
    T = [(a, y, z) for a in np.arange(-26, 27, 6.5) for y in (1.65, 4.6) for z in (3.5, 5.4)] + [(a, 1.65, z) for a in BAYS for z in (-4, 0)]
    low = [(a, y - PITCH, z) for a in np.arange(-36, 37, 6) for y, z in ((1.65, 7.6), (1.65, 8.7), (4.6, 8.0))] + [(a, 1.65 - PITCH, 11.8) for a in (18, 24, 30, 36)] + [(18, 1.65 - PITCH, 14)]
    out = [(a, y, z) for a in (-90, -40, 0, 40, 90) for y, z in ((2, -22), (-12, -40), (20, -60), (50, -110), (-60, -90))] + [(a, y, -10) for a in (-50, -20, 20, 50) for y in (2, -8, 12)]
    k.room('street', 15, sun=1, eyes=S + G + HL[::6] + T, seen=400)
    street(k, x, 0)
    slot(k, 0)
    gain(k, 0, 0, 2.1)
    n, m = len(k.spots), len(k.areas)
    k.room('gallery', 11, sun=1, eyes=S + G + T, seen=400)
    gallery(k, x, 0)
    gain(k, n, m, 2.4)
    n, m = len(k.spots), len(k.areas)
    k.room('hall', 13, sun=1, eyes=S[::2] + G[::2] + HL + D[-3:], seen=300)
    hall(k, x)
    gain(k, n, m, 2.3)
    n, m = len(k.spots), len(k.areas)
    k.room('down', 11, sun=1, eyes=D + HL[-1:] + low[-1:], seen=200)
    down(k, x)
    mouth(k)
    gain(k, n, m, 1.6)
    n, m = len(k.spots), len(k.areas)
    k.room('cargo', 9, sun=1, eyes=S + D + out[-12:] + T[::3] + [(a, -8, -6) for a in (-20, 0, 20)], seen=500)
    cargo(k, x)
    gain(k, n, m, 1.5)
    n, m = len(k.spots), len(k.areas)
    k.room('low', 8, sun=1, eyes=low + D[:3] + out, seen=500)
    street(k, x, -PITCH, True)
    gallery(k, x, -PITCH, True)
    slot(k, -PITCH, True)
    lower(k, x)
    gain(k, n, m, 2.0)
    k.room('brow', 7, sun=1, eyes=T + S[::3] + G[::3] + out, seen=3000)
    brow(k)
    k.room('giant', 2, sun=1, eyes=T[::6] + out, seen=9000)
    house(k)
    crowd(x)
    # Floors.
    for y in (0, -PITCH):
        x.floor(-33.4, GL + .25, 33.4, 9.66, y)
        for a, b in ((-38.6, -33.3), (33.3, 38.6)):
            x.floor(a, GL + .25, b, 8.95, y)
        for c in BAYS:
            x.floor(c - .95, A0 - .3, c + .95, GL + .4, y)
            x.floor(c - .8, A0 - .3, c + .8, GL + .4, y + UP)
        x.floor(-38.6, GL + .2, 38.6, B0 - .2, y + UP)
        for s in (-1, 1):
            a, b = sorted((s * 33.8, s * 38.4))
            x.floor(a, 9.15, b, 10.35, *((y + UP, y) if s < 0 else (y, y + UP)))
            a, b = sorted((s * 38.1, s * 38.8))
            x.floor(a, GL + .2, b, 10.35, y + UP)
            a, b = sorted((s * 33.0, s * 34.0))
            x.floor(a, 8.8, b, 10.35, y)
    for a, b in zip(COLS, COLS[1:]):
        # Between two columns one may go up to the seats.
        x.floor(a + .75, 9.5, b - .75, 10.0 if b < 12 else 10.4)
    for c in GLASS_DOORS:
        x.floor(c - .8, 9.5, c + .8, A1 + .4)
    for i in range(5):
        t = 5.26 + i * 1.32
        x.floor(t - .30, 9.6, t + .30, 13.0)
    x.floor(4.4, 12.55, 11.4, 13.45)
    x.floor(9.9, 12.55, 12.0, 17.0)
    x.floor(4.4, 15.4, 11.8, 16.4)
    x.floor(4.4, 16.38, 38.6, WALL - .95)
    x.floor(31.3, 15.3, 38.6, 16.4)
    x.floor(35.4, 11.2, 38.6, 16.5)
    x.floor(31.5, 9.6, 38.6, 12.7)
    x.floor(EX0 + .1, EZ0 + .3, EX1 + .1, EZ1 - .3, -PITCH, 0)
    x.floor(EX1 - .1, EZ0 + .3, 36.2, EZ1 - .3)
    x.floor(16.8, 9.5, EX0 + .3, 16.6, -PITCH)
    x.floor(16.8, 9.5, 38.4, 11.8, -PITCH)
    k.group = 0
    for p in grid([-38, 0, 7.4, 38, 4, 8.8], 2.6, (1.15,), .4) + grid([4, 0, 11.6, 38, 4, 18.6], 3.0, (1.15,), .4) + grid([-38, 0, 7.4, 38, 4, 8.8], 4.5, (1.15 - PITCH, UP + 1.0), .4) + [(float(a), -3.8, 8.6) for a in range(-34, 35, 8)] + [(14.3, 1.2, 12.1), (15.5, 1.2, 14.5), (16, 4.2, 10.1)]:
        k.probe(p)
    finish(k, x, 'port', blocks=[[-31, -.6, A1 + .3, 3, 5.7, WALL]], sky=(.44, .39, .33), sun=1.6)
