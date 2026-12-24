"""«Порт», the third look: three gates of the station against the three gates of the train.

Alex on the second look (24.12): very bad from outside; the hold is fine but
its work has to be thought through. By the schemes (transit.md) the platform is
three places to get in; between them it is calm, one waits, eats and looks into
the rooms of the train. Under it lies the freight level: a lane of rollers to
every hatch, one long lane along them, shelves behind it, the handler's post.
From outside: a light frame in big plates after Area18's CityFlight, a crown
over both ways, a foot under them, two cheeks between; in it the dark works with
three mouths and the lit rooms; the giant behind it stays dark.

      5.45 |---------------------------------------
           | gallery    |      |
      2.95 |------------| slot |  today's stop / the hall
      2.55 | the street |      |
      0    |---------------------------------------
           | lanes at -2.2 | the long lane | shelves in two tiers
     -3.4  | the handlers' walk at the lanes
     -4.9  |---------------------------------------
     -6.7  | the lower gallery and the lower street

z 0 the axis of the way, the edge at 6.62, the house's wall at 19.6.
"""
import math
import random

import numpy as np

from city import City, grid
from kit import NAMES
from look_leg import UPPER, LOWER, at, girder
from look_parts import FIRE, GOLD, PITCH, WARMW, Extra, light_word, seat_row, wall_at
from look_port import A1, B0, C0, COLS, E, EX0, EX1, EZ0, EZ1, GLASS_DOORS, H, LIFTS, TOP, UP, WALL, down, house, lower, mouth, slot
from look_port import hall as lift_hall
from look_raft import Outside
from look_rooms import BY, DC, DH, DW, G, GATES, UDW, citybox, frame8
from look_train import CASES, gain, panes, pierced

A0, GL = 6.62, 7.12                  # the edge, the glass
BAYS3 = [(-31.6, -22.0), (-14.0, -4.0), (4.0, 14.0), (22.0, 31.6)]
HANDS = [-27.0, -9.0, 9.0, 27.0]     # what holds the girders stands between the gates
F, WALK, LANE = -4.9, -3.4, BY       # the freight level's floor, the handlers' walk, the rollers
LONG = (10.9, 13.5)                  # the long lane
WALKS = [(-30.0, -19.45), (-16.55, -1.45), (1.45, 16.55), (19.45, 27.4)]
STAIRS = [(c, e) for c in GATES for e in (-1, 1)]     # from the walk down to the aisle, on both sides of every lane: one goes under it
# The page draws no seams of its own on 'cloth': here it is the smooth body of the station.
# 'concrete' is the giant behind it: dark, but not a hole in the picture.
PAINT = {'cloth': (.54, .505, .445), 'white': (.56, .525, .465), 'slate': (.070, .072, .077), 'concrete': (.150, .140, .126)}


def street(k, x, y, plain=False):
    """Three places to get in, dark and bright; between them windows as wide as a room of the train, and a counter to wait at."""
    f = k.ground(y, '-z')
    for c in GATES:
        # Before a gate the floor is pale: one sees from the end of the street where to stand.
        k.plates([c - G, c - DC, c, c + DC, c + G], [GL, 8.1, 8.98], y=y, mat='stone' if not plain else 'plate')
        for e in (-1, 1):
            m = c + e * DC
            for u in (-1, 1):
                k.box((m + u * (DW + .02) - .03, y - .02, GL), (m + u * (DW + .02) + .03, y + .004, 8.9), 'orange', .002)
            for j in range(3):
                k.chevron(f, m, -7.55 - j * .34, .30, 'dark')
            # Where to wait: round marks beside the door.
            for j in range(3):
                t, z = c + e * (3.75 + j * .75), 7.75 + (j % 2) * .5
                k.tube((t, y - .02, z), (t, y + .004, z), .24, 'orange', n=26)
                k.tube((t, y - .02, z), (t, y + .006, z), .20, 'plate', n=26)
        k.word(f, c, -8.86, .56, str(GATES.index(c) + 1), 'dark')
    for a, b in [(-E, -22.0)] + BAYS3[1:3] + [(22.0, E)]:
        n = max(2, round((b - a) / 2.6))
        k.plates([a + (b - a) * i / n for i in range(n + 1)], [GL, 8.05, 8.98], y=y)
    xs = [-E + 3 * i for i in range(27)]
    for a, b in zip(xs, xs[1:]):
        if plain:
            k.plates([a, b], [8.98, 9.70], y=y, mat='dark')
        else:
            k.grating(a + .04, 9.02, b - .04, 9.68, y, 'dark')
    k.plates(xs, [9.70, 10.3, A1], y=y)
    k.box((-E, y - .5, A0 + .02), (E, y - .09, 9.0), 'dark', .02)
    k.box((-E, y - .5, 9.7), (E, y - .09, A1 + .1), 'dark', .02)
    w = wall_at(k, (0, y, GL), (1, 0, 0), (0, 0, -1))
    O = Outside(w)
    for i, c in enumerate(GATES):
        # The station's gate: two dark pillars, a post between two doors, a board that says the line, where to, which gate.
        holes = [(c + e * DC - DW, c + e * DC + DW, 0, DH) for e in (-1, 1)]
        pierced(k, w, c - G, c + G, 0, H, holes, .0, .47, 'slate', .24, 'dark')
        for e in (-1, 1):
            p, q = sorted((c + e * 3.30, c + e * G))
            w.box(p, q, 0, H, -.32, .02, 'slate', .10)
            t = c + e * 3.27
            w.box(t - .022, t + .022, .1, 2.2, -.20, -.04, 'cold', 0)
            w.box(c + e * DC - 1.25, c + e * DC + 1.25, DH - .03, DH, -.02, .20, 'cold', 0)
        w.box(c - .30, c + .30, 0, H, -.20, .02, 'slate', .06)
        w.box(c - .16, c + .16, .95, 1.75, -.24, -.19, 'dark', .02)
        w.box(c - .11, c + .11, 1.02, 1.24, -.262, -.235, 'orange', .02)
        w.box(c - .05, c + .05, 1.08, 1.18, -.274, -.255, 'green', 0)
        w.box(c - .11, c + .11, 1.40, 1.68, -.252, -.235, 'cyan', 0)
        w.box(c - 3.28, c + 3.28, 2.17, H, -.36, .02, 'dark', .04)
        w.box(c - 3.1, c + 3.1, 2.21, 2.50, -.385, -.34, 'soot', .015)
        light_word(k, w, c - 2.72, 2.27, .18, 'К1' if not plain else 'К1', 'amber', -.39)
        light_word(k, w, c - .2, 2.27, .17, 'СТУПЕНИ · 1 МИН' if not plain else 'ЖИЛОЙ · 4 МИН', 'warm', -.39)
        light_word(k, w, c + 2.75, 2.26, .20, str(i + 1), 'amber', -.39)
        k.area(w.p(c, 2.12, -.45), (0, -1, .4), 6.0, .1, 0xe6eef2, 9)
    for a, b in BAYS3:
        # A window as long as a room; thin dark posts, a counter along it, stools.
        hole = [(a + .62, b - .62, .86, 2.10)]
        pierced(k, w, a, b, 0, H, hole, .0, .16, 'pale' if not plain else 'slate', .30, 'dark')
        pierced(k, w, a, b, -.45, H, hole, .19, .46, 'white', .30)
        frame8(w, hole[0], .28, .42, .50, 'white', .30)
        panes(x, w, hole, .30)
        for j in (1, 2):
            t = a + (b - a) * j / 3
            w.box(t - .05, t + .05, .86, 2.10, .10, .42, 'dark', .015)
        w.box(a + .5, b - .5, .98, 1.04, -.42, .02, 'wood', .02)
        w.box(a + .6, b - .6, .93, .965, -.10, -.04, 'warm', 0)
        for t in np.linspace(a + .8, b - .8, 5):
            w.box(t - .03, t + .03, 0, .98, -.16, -.10, 'dark', .008)
        for j in range(6):
            t = a + 1.35 + j * (b - a - 2.7) / 5
            w.tube((t, 0, -.62), (t, .62, -.62), .026, 'steel', n=9)
            w.tube((t, .62, -.62), (t, .68, -.62), .17, 'orange' if j % 3 else 'rust', n=20)
            w.tube((t, 0, -.62), (t, .02, -.62), .16, 'steel', n=18)
            if j % 2:
                w.tube((t + .1, 1.04, -.2), (t + .1, 1.13, -.2), .036, 'white', n=12, r2=.045)
        k.area(w.p((a + b) / 2, 2.2, -.2), (0, -1, .1), b - a - 1.4, .1, GOLD, 9)
    for s in (-1, 1):
        a, b = sorted((s * 31.6, s * E))
        w.box(a, b, -.45, H, .0, .46, 'wall', .02)
        for i in range(2):
            t = a + 2 + i * 3.6
            w.box(t - 1.5, t + 1.5, .12, 2.3, -.06, .02, 'dark', .03)
            k.louvre(w, t - 1.3, t + 1.3, 1.2, 2.15, d=-.10, deep=.08, pitch=.12, rim='dark')
            w.box(t - 1.25, t + 1.25, .25, 1.05, -.10, -.03, 'teal', .03)
    # The ceiling: over a gate a field of light, between them boards of wood with small warm lamps.
    for c in GATES:
        k.box((c - G, y + H - .02, GL), (c + G, y + H + .05, B0), 'pale', .015)
        k.box((c - 3.0, y + H - .10, 7.62), (c + 3.0, y + H, 8.52), 'dark', .02)
        for e in (-1, 1):
            k.box((c + e * 1.5 - 1.4, y + H - .115, 7.70), (c + e * 1.5 + 1.4, y + H - .09, 8.44), 'cold', 0)
            k.spot((c + e * 1.6, y + H - .16, 8.0), (c + e * 1.6, y, 8.0), 0xe6eef2, 30, angle=128, soft=.9, radius=.25, air=.3)
        k.area((c, y + 1.2, 8.0), (0, 1, 0), 7, 1.7, 0xffe6c8, 5)
    for a, b in [(-E, -22.0)] + BAYS3[1:3] + [(22.0, E)]:
        n = round((b - a) / .5)
        for i in range(n):
            t = a + (b - a) * (i + .5) / n
            k.box((t - .19, y + H - .04, GL + .02), (t + .19, y + H, B0), 'wood' if not plain else 'slate', .01)
        k.box((a, y + H + .02, GL), (b, y + H + .05, B0), 'soot', 0)
        m = max(2, round((b - a) / 2.5))
        for i in range(m):
            t = a + (b - a) * (i + .5) / m
            k.box((t - .5, y + H - .065, 7.96), (t + .5, y + H - .03, 8.10), 'warm', 0)
            k.spot((t, y + H - .10, 8.03), (t, y, 8.03), GOLD, 13, angle=130, soft=.9, radius=.2, air=.25)
        k.area(((a + b) / 2, y + 1.2, 8.0), (0, 1, 0), b - a - .6, 1.8, 0xffdcb0, 4)
    k.box((-E, y + H + .13, GL), (E, y + UP - .07, B0), 'dark', .02)


def gallery(k, x, y, plain=False):
    """For the train's upper deck: a door at every gate, big windows between them, a parapet to the slot."""
    xs = [-E + 3 * i for i in range(27)]
    k.plates(xs, [GL, 7.95, B0], y=y + UP)
    w = wall_at(k, (0, y + UP, GL), (1, 0, 0), (0, 0, -1))
    top = TOP - UP
    for c in GATES:
        pierced(k, w, c - G, c + G, 0, top, [(c - UDW, c + UDW, 0, 2.02)], .0, .47, 'slate', .24, 'dark')
        for e in (-1, 1):
            p, q = sorted((c + e * 1.32, c + e * 1.62))
            w.box(p, q, 0, 2.2, -.14, .02, 'slate', .05)
            seat_row(k, GL, 1, *sorted((c + e * 1.95, c + e * 3.75)), 4, y=y + UP, mat='teal')
        w.box(c - 1.6, c + 1.6, 2.06, 2.34, -.18, .02, 'dark', .03)
        light_word(k, w, c, 2.12, .15, f'ВЕРХНЯЯ ДВЕРЬ {GATES.index(c) + 1}', 'warm', -.19)
        w.box(c - 1.0, c + 1.0, 1.99, 2.02, .06, .20, 'cold', 0)
    for a, b in BAYS3:
        hole = [(a + .62, b - .62, .55, 2.05)]
        pierced(k, w, a, b, 0, top, hole, .0, .16, 'pale' if not plain else 'slate', .30, 'dark')
        pierced(k, w, a, b, -.42, top + .1, hole, .19, .46, 'white', .30)
        frame8(w, hole[0], .28, .42, .50, 'white', .30)
        panes(x, w, hole, .30)
        for j in (1, 2):
            t = a + (b - a) * j / 3
            w.box(t - .05, t + .05, .55, 2.05, .10, .42, 'dark', .015)
        w.box(a + .6, b - .6, 1.02, 1.08, -.26, -.03, 'wood', .02)
    for s in (-1, 1):
        a, b = sorted((s * 31.6, s * E))
        w.box(a, b, -.42, top, .0, .46, 'wall', .02)
        for i in range(2):
            t = a + 2 + i * 3.6
            w.box(t - 1.5, t + 1.5, .25, 2.05, -.34, .0, 'dark', .04)
            for j in range(3):
                for e in range(4):
                    w.box(t - 1.42 + e * .72, t - .74 + e * .72, .32 + j * .57, .85 + j * .57, -.37, -.33, CASES[(j * 3 + e + i) % 6], .015)
    for i in range(26):
        a = -E + i * 3
        gate = any(abs(a + 1.5 - c) < G for c in GATES)
        k.box((a + .02, y + TOP - .05, GL + .02), (a + 2.98, y + TOP + .02, B0 + .2), 'pale' if gate else ('wood' if not plain else 'slate'), .015)
        k.box((a + .7, y + TOP - .075, 7.90), (a + 2.3, y + TOP - .04, 8.06), 'cold' if gate else 'warm', 0)
        if i % 2:
            k.spot((a + 1.5, y + TOP - .12, 7.98), (a + 1.5, y + UP, 7.98), 0xe6eef2 if gate else GOLD, 11, angle=136, soft=.9, radius=.2, air=.25)
        k.area((a + 1.5, y + UP + 1.1, 7.9), (0, 1, 0), 2.7, 1.6, 0xffe6c8, 1.6)
    # The parapet: long light pieces with a wooden hand rail, light under its foot.
    p = wall_at(k, (0, y + UP, B0), (1, 0, 0), (0, 0, 1))
    P = Outside(p)
    n = 11
    for i in range(n):
        a = -33.6 + i * 67.2 / n
        p.box(a + .02, a + 67.2 / n - .02, -.42, .98, -.02, .12, 'pale' if not plain else 'slate', .03)
    p.box(-33.6, 33.6, .98, 1.05, -.08, .18, 'wood', .02)
    P.box(-33.6, 33.6, -.44, -.40, -.16, -.08, 'warm', 0)
    for i, c in enumerate(GATES):
        # Over the street at every gate its number, as tall as a child: seen from the whole hall.
        P.box(c - .62, c + .62, -.30, .86, -.17, -.11, 'dark', .03)
        k.word(P, c, -.12, .80, str(i + 1), 'amber', -.175)
    for s in (-1, 1):
        a, b = sorted((s * 33.8, s * 38.4))
        k.flight((a, y, 9.05, b, y + UP, 10.45), '-x' if s < 0 else '+x', 15, lit='cold')
        k.box((s * 38.42 - .02, y + UP - .1, GL), (s * E, y + UP, 10.5), 'plate', .01)
        for z in (9.02, 10.48):
            u, v = (s * 33.8, y + .02, z), (s * 38.4, y + UP + .02, z)
            k.rail(u, v, 'panel', top='steel', step=1.6)


# ---- the freight level

def rollers(k, a, b, z0, z1, y, along='x', legs=None, step=.33):
    """A table of rollers: side beams, rollers across the way, legs down to `legs`."""
    if along == 'x':
        for z in (z0, z1):
            k.box((a, y - .20, z - .06), (b, y + .08, z + .06), 'orange', .02)
        n = round((b - a) / step)
        for i in range(n):
            t = a + (b - a) * (i + .5) / n
            k.tube((t, y - .06, z0 + .05), (t, y - .06, z1 - .05), .06, 'steel', n=8, caps=False)
    else:
        for t in (a, b):
            k.box((t - .06, y - .20, z0), (t + .06, y + .08, z1), 'orange', .02)
        n = round((z1 - z0) / step)
        for i in range(n):
            z = z0 + (z1 - z0) * (i + .5) / n
            k.tube((a + .05, y - .06, z), (b - .05, y - .06, z), .06, 'steel', n=8, caps=False)
    if legs is not None:
        for t in np.arange(a + .3, b, 3.2 if along == 'x' else 1.95):
            for z in ((z0, z1) if along == 'x' else (z0 + .3, 9.75)):       # the aisle beside the long lane stays free
                k.box((t - .10, legs, z - .10), (t + .10, y - .15, z + .10), 'dark', .02)


def cargo(k, x):
    """Three lanes to three hatches, one long lane, shelves at its own height, a post from which one sees all three."""
    c0 = -.55
    k.box((-E, -6.6, A0 + .4), (E, F - .02, WALL), 'dark', .05)
    k.plates([-E + 6 * i for i in range(14)], [A0 + .4, 10.6, 14.0, 18.8], y=F, mat='dark', dens=6)
    k.box((-E, F, 18.8), (E, c0, WALL), 'dark', .05, dens=4)
    inn = wall_at(k, (0, 0, A0 + .42), (1, 0, 0), (0, 0, -1))
    ys = [-3.3, -.55]
    for (a, b) in [(-E, -22 + 2.0)] + [(-14 - 2.0, -4 + 2.0), (4 - 2.0, 14 + 2.0)] + [(22 - 2.0, E)]:
        n = max(2, round((b - a) / 3))
        for i in range(n):
            p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            inn.box(p + .02, q - .02, F, ys[1], -.02, .06, ('wall', 'slate')[i % 2], .03, dens=7)
    # The handlers' walk: a grating at the height where a box is at the hands.
    for a, b in WALKS:
        k.grating(a, 7.25, b, 9.85, WALK, 'steel')
        for z in (7.2, 9.9):
            k.box((a, WALK - .22, z - .07), (b, WALK - .02, z + .07), 'dark', .02)
        for t in np.arange(a + .4, b, 3.3):
            for z in (7.4, 9.7):
                k.box((t - .07, F, z - .07), (t + .07, WALK - .2, z + .07), 'dark', .015)
    for i, c in enumerate(GATES):
        # The mouth: a striped lintel, the lock's green lamps, the lane.
        for e in (-1, 1):
            t = c + e * 1.62
            inn.box(t - .30, t + .30, F, c0, -.30, .10, 'slate', .05)
            inn.box(t - e * .33 - .03, t - e * .33 + .03, -2.1, -.95, -.24, -.10, 'green' if i != 2 else 'red', 0)
        inn.box(c - 1.95, c + 1.95, -.92, c0, -.36, .10, 'dark', .04)
        inn.box(c - 1.85, c + 1.85, -.90, -.66, -.39, -.33, 'hazard', .015)
        k.word(inn, c + inn.right * 2.55, -2.0, .9, str(i + 1), 'ink', -.03)
        rollers(k, c - 1.33, c + 1.33, A0 + .10, LONG[0] - .1, LANE, 'z', F)
        k.area((c, c0 - .1, 8.6), (0, -1, 0), 2.6, .3, 0xdfeaf2, 90)
        k.box((c - 1.3, c0 - .10, 8.45), (c + 1.3, c0 - .04, 8.75), 'cold', 0)
        # Beside the lane steps from the walk to the floor: a handler goes under the lane to the next gate. Rails wherever one could fall.
        for e in (-1, 1):
            p, q = sorted((c + e * 1.9, c + e * 4.3))
            k.flight((p, F, 10.02, q, WALK, 10.72), '+x' if e > 0 else '-x', 8, lit='cold', edge='orange')
            u, v = sorted((c + e * 4.3, c + e * 5.2))
            k.box((u, WALK - .16, 9.95), (v, WALK, 10.74), 'steel', .02)
            k.rail((u, WALK, 10.70), (v, WALK, 10.70), 'bars', top='orange', high=.95, step=.9)
            k.rail((c + e * 5.16, WALK, 9.98), (c + e * 5.16, WALK, 10.70), 'bars', top='orange', high=.95, step=.8)
            k.rail((c + e * 1.95, F + .1, 10.70), (c + e * 4.3, WALK, 10.70), 'bars', top='orange', high=.95, step=1.2)
            k.rail((c + e * 1.50, WALK, 7.35), (c + e * 1.50, WALK, 9.8), 'bars', top='orange', high=.95, step=1.2)
    for a, b in WALKS:
        cuts = sorted(sorted((c + e * 4.3, c + e * 5.2)) for c, e in STAIRS if a < c + e * 4.7 < b)
        xs = [a + .05] + [t for q in cuts for t in q] + [b - .05]
        for p, q in zip(xs[::2], xs[1::2]):
            k.rail((p, WALK, 9.90), (q, WALK, 9.90), 'bars', top='orange', high=.95, step=1.5)
    # The long lane, turning tables where a short lane meets it.
    rollers(k, -31.0, 27.4, LONG[0], LONG[1], LANE, 'x', F)
    for c in GATES:
        k.box((c - 1.4, LANE - .10, LONG[0] + .02), (c + 1.4, LANE + .015, LONG[1] - .02), 'dark', .03)
        k.tube((c, LANE + .012, 12.2), (c, LANE + .03, 12.2), 1.18, 'steel', n=40)
        k.tube((c, LANE + .028, 12.2), (c, LANE + .036, 12.2), .95, 'dark', n=40)
        for j in range(4):
            k.box((c - .8, LANE + .034, 11.6 + j * .36), (c + .8, LANE + .05, 11.72 + j * .36), 'orange', 0)
    # Over every lane a board says what it does now: read from both ends of the walk.
    for c, word, m in zip(GATES, ('1 · ВЫГРУЗКА', '2 · ПУСТЫЕ НА БОРТ', '3 · ЗАКРЫТ'), ('cyan', 'amber', 'red')):
        for e in (-1, 1):
            b = wall_at(k, (c + e * 1.98, 0, 0), (0, 0, 1), (-e, 0, 0))
            b.box(7.30, 9.80, -1.16, -.80, -.06, .02, 'dark', .02)
            b.box(7.30, 9.80, -1.20, -1.17, -.07, .02, m, 0)
            light_word(k, b, 8.55, -1.07, .19, word, 'warm', -.065)
            for t in (7.5, 9.6):
                k.tube(b.p(t, -.80, -.02), b.p(t, c0, -.02), .02, 'steel', n=7, caps=False)
    # On the wall between the lanes: what a handler takes in the hands.
    for a in (-14.6, -7.3, 3.3, 10.6):
        inn.box(a, a + 1.9, -2.55, -1.15, -.05, .0, 'wood', .02)
        for i in range(5):
            t = a + .22 + i * .36
            inn.box(t - .02, t + .02, -1.32, -1.28, -.14, -.04, 'steel', 0)
            k.tube(inn.p(t, -1.32, -.10), inn.p(t, -1.80 - .13 * (i % 3), -.10), .028, ('orange', 'rust', 'teal', 'orange', 'mustard')[i], n=8)
            if i % 2:
                inn.box(t - .07, t + .07, -1.98, -1.80, -.13, -.07, 'steel', .02)
        inn.box(a + 2.2, a + 2.85, -2.45, -1.30, -.22, .0, 'orange', .04)
        inn.box(a + 2.27, a + 2.78, -1.62, -1.40, -.24, -.21, 'dark', .01)
        inn.box(a + 2.32, a + 2.73, -1.56, -1.46, -.25, -.235, 'cyan', 0)
        inn.box(a + 3.1, a + 3.7, -2.10, -1.50, -.12, .0, 'white', .03)
        inn.box(a + 3.36, a + 3.44, -1.98, -1.62, -.14, -.11, 'green', 0)
        inn.box(a + 3.22, a + 3.58, -1.84, -1.76, -.14, -.11, 'green', 0)
    # Where all is: the lanes and the shelves as one drawing, every box a lit square.
    for a in (-24.6, 21.0):
        inn.box(a, a + 3.0, -2.75, -1.05, -.10, .0, 'dark', .03)
        for i in range(3):
            inn.box(a + .55 + i * .95 - .10, a + .55 + i * .95 + .10, -1.75, -1.22, -.115, -.095, 'steel', 0)
            inn.box(a + .55 + i * .95 - .08, a + .55 + i * .95 + .08, -1.42, -1.26, -.125, -.11, ('cyan', 'amber', 'red')[i], 0)
        inn.box(a + .2, a + 2.8, -1.93, -1.77, -.115, -.095, 'steel', 0)
        for j in range(2):
            for i in range(9):
                if (i * 5 + j * 3) % 4:
                    inn.box(a + .22 + i * .29, a + .42 + i * .29, -2.25 - j * .25, -2.08 - j * .25, -.115, -.095, ('teal', 'orange', 'cyan', 'amber')[(i + j) % 4], 0)
    # The way on foot from the lift to the walk, painted on the floor, and the hand gear at every turning table.
    for z in (9.98, 10.76):
        for a, b in ((-30.0, -22.4), (-19.8, -16.2), (-13.6, -4.4), (-1.8, 1.8), (4.4, 13.6), (16.2, 19.8), (22.4, 27.0)):
            k.box((a, F - .02, z - .03), (b, F + .004, z + .03), 'white', 0)
    for c in GATES:
        k.box((c + 1.70, LANE - .80, LONG[0] - .14), (c + 2.10, LANE - .22, LONG[0] - .05), 'orange', .03)
        k.tube((c + 1.9, LANE - .50, LONG[0] - .14), (c + 1.9, LANE - .50, LONG[0] - .22), .05, 'steel', n=10)
        k.box((c + 1.72, LANE - .54, LONG[0] - .25), (c + 2.08, LANE - .46, LONG[0] - .21), 'dark', .02)
    # What is on the way: gate 1 has just let a full one in, at gate 2 an empty one waits, gate 3 is shut: nothing for this station.
    citybox(k, -18.0, 8.35, 'teal', 24, 'ПОРТ', LANE + .02)
    citybox(k, 0.0, 9.55, 'pale', 35, 'ПУСТОЙ', LANE + .02)
    for t, mt, no, to in ((-25.6, 'orange', 11, 'ПОРТ'), (-9.4, 'rust', 6, 'ДОКИ'), (8.2, 'pale', 38, 'ПУСТОЙ'), (23.4, 'teal', 13, 'ПОРТ')):
        citybox(k, t, 12.2, mt, no, to, LANE + .02)
    inn.box(18 - 1.3, 18 + 1.3, -2.2, -.92, -.06, .02, 'dark', .02)
    k.shutter(inn, 18 - 1.28, 18 + 1.28, -2.18, -.94, mat='slate', d=-.08, pitch=.18, foot='hazard')
    # The shelves: the upper tier at the height of the rollers, a box slides over; the lower one on the floor for empty ones.
    r, i = random.Random(5), 0
    for a in np.arange(-31.0, 25.0, 2.8):
        if -3.4 < a < 3.0 or a > 16.0:
            continue
        for y0, full in ((LANE, .72), (F + .16, .8)):
            k.box((a - .02, y0 - .16, 14.05), (a + 2.78, y0, 16.8), 'dark', .02)
            for u in (.45, 2.3):
                k.box((a + u - .06, y0 - .02, 14.05), (a + u + .06, y0 + .03, 16.75), 'steel', .01)
            if r.random() < full:
                pale = y0 < LANE
                citybox(k, a + 1.38, 15.42, 'pale' if pale else ('teal', 'orange', 'rust', 'teal', 'mustard')[i % 5], 50 + i * 3 % 47, 'ПУСТОЙ' if pale else ('ПОРТ', 'ДОКИ', 'СКЛАД')[i % 3], y0 + .04, faces=(-1,))
            i += 1
        for z in (14.1, 16.75):
            k.box((a - .10, F, z - .08), (a + .04, c0, z + .08), 'orange', .02)
        S = wall_at(k, (0, 0, 14.02), (1, 0, 0), (0, 0, 1))
        S.box(a + .9, a + 1.9, LANE - .15, LANE - .02, -.03, .02, 'soot', .006)
        S.box(a + 1.0, a + 1.6, LANE - .10, LANE - .06, -.04, -.025, ('green', 'amber')[i % 2], 0)
    # The post: a glazed cabin over the shelves' gap, its floor at the walk's height, right across from gate 2.
    k.box((-2.7, WALK - .25, 14.2), (2.7, WALK, 17.4), 'dark', .04)
    for t in (-2.6, 2.6):
        for z in (14.3, 17.3):
            k.box((t - .10, F, z - .10), (t + .10, c0, z + .10), 'slate', .03)
    P = wall_at(k, (0, 0, 14.25), (1, 0, 0), (0, 0, 1))
    hole = [(-2.35, 2.35, WALK + .95, WALK + 2.15)]
    pierced(k, P, -2.7, 2.7, WALK - .02, c0, hole, .0, .14, 'wall', .22, 'dark')
    panes(x, P, hole, .08)
    light_word(k, P, 0, WALK + 2.36, .22, 'РАЗДАТЧИК', 'amber', -.02)
    k.box((-2.3, WALK + .78, 14.45), (2.3, WALK + .84, 15.1), 'wood', .02)
    D = wall_at(k, (0, 0, 14.75), (1, 0, 0), (0, .35, -1))
    for j, m in enumerate(('cyan', 'amber', 'cyan')):
        D.box(-1.8 + j * 1.3, -.8 + j * 1.3, WALK + .74, WALK + 1.08, -.02, .02, 'dark', .015)
        D.box(-1.76 + j * 1.3, -.84 + j * 1.3, WALK + .78, WALK + 1.04, -.032, -.018, m, 0)
    k.box((-2.5, WALK, 17.2), (2.5, c0, 17.35), 'wall', .02)
    k.box((-2.0, c0 - .10, 15.4), (2.0, c0 - .06, 15.7), 'warm', 0)
    k.area((0, c0 - .14, 15.5), (0, -1, 0), 4, .6, GOLD, 22)
    x.man(1.35, 15.45, .3, 'stand', None, WALK)
    # At the east end: the freight lift up into the house, and a hatch that is being mended.
    L = wall_at(k, (0, 0, 14.4), (1, 0, 0), (0, 0, 1))
    k.gate(L, 17.2, 20.6, -1.0, corner=.3, jamb=.4, d0=-.3, d1=.3, lit='cold', lip='orange', y0=F)
    L.box(17.2, 20.6, F, -1.0, 1.6, 1.8, 'slate', .03)
    k.box((17.2, F, 14.5), (20.6, F + .14, 16.2), 'steel', .02)
    light_word(k, L, 18.9, -.86, .22, 'ЛИФТ ГРУЗА', 'amber', -.32)
    k.area((18.9, -1.1, 15.2), (0, -1, 0), 3, .5, 0xdfeaf2, 70)
    k.machine([22.4, F, 14.3, 24.4, F + 2.1, 15.4], '-z', 'rust', 'cold')
    k.box((25.0, F, 14.3), (27.4, F + .9, 15.3), 'steel', .03)
    k.goods(wall_at(k, (0, 0, 15.6), (1, 0, 0), (0, 0, 1)), 25.0, 27.4, (F + 1.2, F + 1.8, F + 2.4), -.4, .0)
    k.box((-E, c0 - .02, A0 + .4), (E, c0 + .03, 18.8), 'pale', .02, dens=5)
    for a in np.arange(-36, 37, 6):
        if a > EX0 + 6:
            k.box((a - .16, c0 - .36, A0 + .4), (a + .16, c0 + .02, EZ0 - .3), 'dark', .03, dens=6)
            continue
        k.box((a - .16, c0 - .36, A0 + .4), (a + .16, c0 + .02, 18.8), 'dark', .03, dens=6)
        k.box((a + 1.4, c0 - .34, 12.05), (a + 4.6, c0 - .22, 12.35), 'dark', .02)
        k.box((a + 1.5, c0 - .36, 12.10), (a + 4.5, c0 - .34, 12.30), 'warm', 0)
        k.area((a + 3, c0 - .40, 12.2), (0, -1, 0), 3, .3, GOLD, 60)
        k.box((a + 1.6, c0 - .16, 9.05), (a + 4.4, c0 - .08, 9.30), 'dark', .02)
        k.box((a + 1.7, c0 - .175, 9.10), (a + 4.3, c0 - .155, 9.25), 'cold', 0)
        k.area((a + 3, c0 - .2, 9.18), (0, -1, 0), 3, .3, 0xe6eef2, 60)
        k.area((a + 3, F + .2, 9.0), (0, 1, 0), 5, 3, 0xffe6c8, 26)
        k.area((a + 3, LANE + 1.35, 12.2), (0, 1, 0), 5.4, 5.5, 0xffe6c8, 26)
        k.box((a + 1.4, c0 - .34, 15.25), (a + 4.6, c0 - .26, 15.5), 'dark', .02)
        k.box((a + 1.5, c0 - .355, 15.30), (a + 4.5, c0 - .335, 15.45), 'warm', 0)
        k.area((a + 3, c0 - .38, 15.38), (0, -1, 0), 3, .3, GOLD, 40)
    for z, q, m in ((7.0, .12, 'rust'), (10.35, .13, 'steel'), (10.7, .08, 'rust')):
        k.tube((-E, c0 - .20, z), (E, c0 - .20, z), q, m, n=12, caps=False, dens=6)
    for a, z, yw, p in ((-15.9, 8.4, 1.3, 'tablet'), (2.4, 8.9, 1.4, 'tablet'), (-6.4, 8.6, .3, 'tablet'), (12.4, 8.2, 2.8, 'stand')):
        x.man(a, z, yw, p, None, WALK)
    x.man(23.4, 13.9, PI, 'stand', None, F)


PI = math.pi


# ---- outside

def body(k):
    """The light body under the street: big plates that turn in at the foot, three dark mouths with a box's width of light in each."""
    w = wall_at(k, (0, 0, A0 + .36), (1, 0, 0), (0, 0, 1))              # seen from the rift: d < 0 stands out to the rift
    O = w
    top, foot = -.50, -4.3
    cells = []
    for a, b in ((-E, -20.4), (-15.6, -2.4), (2.4, 15.6), (20.4, E)):
        n = max(3, round((b - a) / 4.4))
        cells += [(a + (b - a) * i / n, a + (b - a) * (i + 1) / n) for i in range(n)]
    r = random.Random(3)
    for i, (a, b) in enumerate(cells):
        O.box(a + .025, b - .025, foot + .02, top, -.34, .05, 'cloth', .10, dens=5)
        kind = (i * 3 + 1) % 5
        m = (a + b) / 2
        if kind == 0:
            k.louvre(O, a + .7, b - .7, -3.6, -1.6, d=-.42, deep=.14, pitch=.24, rim='cloth')
        elif kind == 2:
            O.box(a + .5, b - .5, -3.7, -1.3, -.40, -.30, 'cloth', .06, dens=5)
            O.box(m - .3, m + .3, -2.55, -2.45, -.46, -.38, 'steel', .02)
        elif kind == 3:
            O.box(a + .6, a + 1.2, -1.7, -1.2, -.42, -.30, 'dark', .03)
            O.box(a + .7, a + 1.1, -1.5, -1.4, -.44, -.41, 'amber' if r.random() < .5 else 'dark', 0)
    O.box(-E, E, top - .02, top + .20, -.40, .05, 'dark', .04, dens=5)
    O.box(-E, E, top - .20, top - .06, -.375, -.30, 'orange', .015)
    # The foot: a second row that leans in under the body.
    s = k.slope((0, -6.5, 9.4), (0, foot, A0 + .02), (1, 0, 0))
    L = float(np.hypot(2.2, 9.4 - A0 - .02))
    for i in range(15):
        a = -E + i * 5.2
        s.box(a + .04, a + 5.16, .0, L, .0, .4, 'cloth' if i % 4 else 'slate', .10, dens=4)
    k.box((-E, -6.62, 9.0), (E, -6.4, WALL), 'dark', .05, dens=3)
    for i, c in enumerate(GATES):
        # The mouth: dark jambs as thick as the train's pillars, a lintel in stripes, light from inside.
        for e in (-1, 1):
            p, q = sorted((c + e * 1.40, c + e * 2.4))
            O.box(p, q, foot - .1, top + .1, -.46, .05, 'slate', .12)
            O.box(c + e * 1.52 - .04, c + e * 1.52 + .04, -2.1, -1.0, -.49, -.45, 'green' if i != 2 else 'red', 0)
        O.box(c - 2.4, c + 2.4, -.98, top + .1, -.46, .05, 'slate', .06)
        O.box(c - 1.4, c + 1.4, -.96, -.70, -.50, -.44, 'hazard', .02)
        O.box(c - 2.4, c + 2.4, foot - .1, -2.36, -.46, .05, 'slate', .10)
        k.word(O, c, -3.55, .95, str(i + 1), 'ink', -.466)
        k.area((c, -1.05, A0 + .3), (0, -.6, -1), 2.4, .2, WARMW, 40)


def cut(line, z):
    """A broken line of the leg up to z: what goes on behind the wall of the edge would stand in the way of those who walk there."""
    return [p for p in line if p[0] > z] + [(z, at(line, z))]


def hand(k, x, top, bot, wide=3.0, mat='cloth'):
    """The leg's hand, held out by the house: the same work, the same shape."""
    y = 8.9 if top is UPPER[0] else 8.9 - PITCH
    top, bot = cut(top, -A0 - .40), cut(bot, -A0 - .40)
    zs = sorted({z for z, _ in top} | {z for z, _ in bot}, reverse=True)
    x0, x1 = x - wide / 2, x + wide / 2
    for a, b in zip(zs, zs[1:]):
        A, B = (at(top, a), at(bot, a)), (at(top, b), at(bot, b))
        k.sheet([[(x1, A[1], -a), (x1, B[1], -b)], [(x1, A[0], -a), (x1, B[0], -b)]][::-1], 'wall')
        k.sheet([[(x0, B[1], -b), (x0, A[1], -a)], [(x0, B[0], -b), (x0, A[0], -a)]][::-1], 'wall')
    for line, up in ((top, 1), (bot, -1)):
        for (z0, y0), (z1, y1) in zip(line, line[1:]):
            k.bar((x, y0 - up * .30, -z0), (x, y1 - up * .30, -z1), wide + .9, .62, mat, up=(0, up, 0), cut=.12, more=.08)
    for z in (-5.2,):
        k.box((x - wide / 2 - .28, at(bot, z) + .4, -z - .14), (x + wide / 2 + .28, at(top, z) - .4, -z + .14), 'dark', .04)
    for s in (-1, 1):
        k.box((x - 2.0, y - 1.15, s * 1.72), (x + 2.0, y + .25, s * 2.02), mat, .10)


def brow(k):
    """Over the gallery: a light cornice, then the house's own dark storeys with rooms in them; the name of the station once, big."""
    y0 = TOP + .25
    k.box((-E, y0, GL + .3), (E, 13.2, A1), 'dark', .1, dens=2)
    k.box((-E, y0, A1), (3.6, 13.2, WALL), 'dark', .1, dens=2)
    k.box((3.6, 7.75, A1), (E, 13.2, WALL), 'dark', .1, dens=2)
    f = wall_at(k, (0, 0, A0 + .1), (1, 0, 0), (0, 0, 1))
    xs = [-E] + [c + e * G for c in GATES for e in (-1, 1)] + [E]
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        if i % 2:
            f.box(a, b, y0 - .3, 7.0, -.05, .8, 'slate', .10, dens=6)
            continue
        n = max(1, round((b - a) / 5))
        for j in range(n):
            p, q = a + (b - a) * j / n, a + (b - a) * (j + 1) / n
            f.box(p + .02, q - .02, y0 - .1, 6.5, -.02, .8, 'white', .10, dens=6)
        f.box(a + .3, b - .3, 6.62, 6.74, .10, .8, 'warm', 0)
        f.box(a, b, 6.8, 7.1, -.10, .8, 'white', .06, dens=6)
    # The house over it: two storeys of rooms behind deep dark frames.
    g = wall_at(k, (0, 0, 9.4), (1, 0, 0), (0, 0, 1))
    k.box((-E, 7.0, A0 + .3), (E, 7.25, 9.6), 'slate', .05, dens=5)
    cells = [-E, -29.4, -24.6, -14.8, -11.2, -6.8, 6.8, 11.2, 20.6, 24.6, 29.4, E]
    for i, (a, b) in enumerate(zip(cells, cells[1:])):
        g.box(a + .05, b - .05, 7.3, 13.1, .0, .6, ('wall', 'slate')[i % 2], .16, dens=4)
        if i % 2 == 0 and b - a > 3:
            for y in (8.2, 10.6):
                p, q = a + .8, b - .8
                g.box(p - .25, q + .25, y - .25, y + 1.75, -.30, .1, 'slate', .12, dens=5)
                g.box(p, q, y, y + 1.5, -.32, -.2, 'window' if (i + round(y)) % 5 else 'dark', 0)
                for t in np.linspace(p, q, max(2, round((q - p) / 2.2)) + 1)[1:-1]:
                    g.box(t - .06, t + .06, y, y + 1.5, -.40, -.2, 'dark', .02)
    for x in HANDS:
        hand(k, x, *UPPER)
        hand(k, x, *LOWER)
    for i in range(13):
        t = -36 + i * 6
        k.area((t, 13.2, 6.2), (0, -1, .2), 5, .3, WARMW, 170)
        k.area((t, 6.68, 6.4), (0, -1, -.1), 5, .2, GOLD, 90)
    girder(k, -E, E, 0)
    girder(k, -E, E, -PITCH)


def frame(k):
    """The light frame: a crown over both ways and a foot under them, 3.6 m out to the rift, and two cheeks behind the ways. The ways go through it."""
    X, Z, C0, C1, F0, F1 = 41.4, 3.0, 13.5, 18.8, -15.4, -19.0
    f = wall_at(k, (0, 0, Z), (1, 0, 0), (0, 0, 1))
    xs = [-X, -31.0, -20.4, -9.8, 9.8, 20.4, 31.0, X]
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        a, b = a + .05, b - .05
        # The crown: a lip with the light under it, a dark seam, one tall plate, a plate that leans back to the house.
        k.box((a, C0, Z + .25), (b, C0 + .95, 11.0), 'cloth', .22, dens=2.5)
        k.box((a, C0 + 1.12, Z), (b, C1, 11.0), 'cloth', .35, dens=2.5)
        u = k.slope((0, C1 - .10, Z + .30), (0, C1 + 2.6, 9.2), (1, 0, 0))
        u.box(a, b, .0, math.hypot(2.7, 5.9), -.9, .05, 'cloth', .25, dens=2)
        # The foot: the same, upside down.
        k.box((a, F0 - .80, Z + .25), (b, F0, 10.0), 'cloth', .20, dens=2.5)
        k.box((a, F1, Z), (b, F0 - .97, 10.0), 'cloth', .35, dens=2.5)
        v = k.slope((0, F1 - 5.6, 14.0), (0, F1 + .10, Z + .35), (1, 0, 0))
        v.box(a, b, .0, math.hypot(5.7, 10.65), .05, .9, 'cloth', .25, dens=1.5)
    k.box((-X + .4, C0 + .3, Z + .6), (X - .4, C1 + .5, 11.4), 'slate', .05, dens=1.5)
    k.box((-X + .4, F1 + .3, Z + .6), (X - .4, F0 - .3, 10.4), 'slate', .05, dens=1.5)
    k.box((-X + 1.0, C0 - .05, Z + .70), (X - 1.0, C0 + .02, Z + .95), 'warm', 0)
    k.box((-X + 1.0, F0 - .02, Z + .70), (X - 1.0, F0 + .05, Z + .95), 'warm', 0)
    for i in range(10):
        t = -36 + i * 8
        k.area((t, C0 - .15, Z + .4), (0, .55, -1), 7, .2, WARMW, 130)
        k.area((t, F0 + .15, Z + .4), (0, -.55, -1), 7, .2, GOLD, 90)
        k.area((t, C0 - .15, Z + .9), (0, -1, 0), 7, .2, WARMW, 150)
    # What lies on the big plates, after CityFlight: ribs over the joints, grilles, hatches in thick rims. Each plate has a thing of its own.
    k.word(f, 0, C0 + 1.75, 2.7, 'ПОРТ', 'slate', -.02, deep=.22, wide=1.25)
    for x in xs[1:-1]:
        for y0, y1 in ((C0 + 1.0, C1 - .3), (F1 + .3, F0 - .85)):
            f.box(x - .55, x + .55, y0, y1, -.24, .4, 'cloth', .12, dens=3)
            for y in (y0 + .35, y1 - .35):
                k.tube(f.p(x, y, -.24), f.p(x, y, -.31), .13, 'steel', n=12)
    cells = [(a + .9, b - .9) for a, b in zip(xs, xs[1:])]
    for i, (a, b) in enumerate(cells):
        for top, y0, y1 in ((True, C0 + 1.75, C1 - .65), (False, F1 + .65, F0 - 1.45)):
            if top and i == 3:
                continue
            kind, m = (i * 2 + top) % 3, (a + b) / 2
            if kind == 0:
                k.louvre(f, a + .3, b - .3, y0, y1, d=-.10, deep=.18, pitch=.36, rim='cloth')
            elif kind == 1:
                f.box(a + .3, m - .2, y0, y1, -.07, .05, 'white', .04, dens=3)
                f.box(m + .2, b - .3, y0, y1, -.07, .05, 'white', .04, dens=3)
                for t in (a + .9, b - .9):
                    f.box(t - .3, t + .3, (y0 + y1) / 2 - .05, (y0 + y1) / 2 + .05, -.15, -.06, 'steel', .015)
            else:
                frame8(f, (a + 1.0, b - 1.0, y0 + .3, y1 - .3), .42, -.16, .05, 'cloth', .4)
                f.box(a + .8, b - .8, y0 + .1, y1 - .1, -.03, .05, 'slate', .02, dens=3)
                f.box(m - .6, m + .6, y1 - .75, y1 - .60, -.06, .0, 'amber', 0)
    # The cheeks stand behind the ways, from the foot to the crown; their corners are cut as every opening of the train.
    w = wall_at(k, (0, 0, A0 + .02), (1, 0, 0), (0, 0, 1))
    ys = [F0, -9.4, -3.2, 3.0, 8.6, C0]
    for s in (-1, 1):
        for a, b in zip(ys, ys[1:]):
            p, q = sorted((s * 36.7, s * X))
            w.box(p, q, a + .05, b - .05, .02, 3.6, 'cloth', .30, dens=2.5)
        for y0, y1 in ((C0 - 3.0, C0 + .2), (F0 + 3.0, F0 - .2)):
            w.slab((s * 37.4, y0), (s * 34.0, y1), 1.7, .06, 3.0, 'cloth', .2, dens=2.5)
        for i, (a, b) in enumerate(zip(ys, ys[1:])):
            for t in (s * 37.75, s * 40.35):
                if (i + (abs(t) > 39)) % 2:
                    w.box(t - .62, t + .62, a + .7, b - .7, -.05, .05, 'white', .03, dens=3)
                else:
                    k.louvre(w, t - .55, t + .55, (a + b) / 2 - 1.1, (a + b) / 2 + 1.1, d=-.04, deep=.12, pitch=.26, rim='cloth')
        t = s * 39.05
        w.box(t - .12, t + .12, F0 + 1.5, C0 - 1.5, -.05, .05, 'slate', .02, dens=2)
        for y in (-8.0, -1.4, 5.2, 11.0):
            w.box(t - .07, t + .07, y - .8, y + .8, -.08, -.04, 'warm', 0)


def crowd(x):
    r = random.Random(29)
    for y in (0, -PITCH):
        for c in GATES:
            for e in (-1, 1):
                for j in range(3 if not y else 1):
                    if r.random() < .8:
                        x.man(c + e * (3.75 + j * .75), 7.8 + (j % 2) * .5, 3.14 - e * .6 + r.uniform(-.3, .3), r.choice(('stand', 'folded', 'tablet', 'stand', 'talk')), None, y)
        for a, b in BAYS3:
            for j in range(6):
                if r.random() < (.5 if not y else .2):
                    x.man(a + 1.35 + j * (b - a - 2.7) / 5, GL + .64, 0, 'sit', None, y + .20)
        for a in (-26, -9.2, 8.4, 25):
            x.man(a + r.uniform(-1.5, 1.5), 7.6, r.uniform(-.4, .4), r.choice(('lean', 'stand')), None, y + UP)
    for p, q, i in ((-29.9, -27.7, 1), (-21.6, -19.6, 0), (-16.8, -14.7, 3), (-8.2, -6.4, 2), (-.3, 2.1, 1)):
        x.man(p + .1 + (q - p - .2) * (i + .5) / 4, 10.12, 3.14, 'sit')
        if i % 2:
            x.man(p + .1 + (q - p - .2) * ((i + 2) % 4 + .5) / 4, 10.12, 3.14, 'sit')
    for i in (1, 3, 4, 7):
        x.man(25.4 + 5.0 * (i + .5) / 9, A1 - .30, 3.14, 'sit')
    for c in LIFTS:
        for i in range(3):
            x.man(c + (i - 1) * .75 + r.uniform(-.15, .15), 17.9 + r.uniform(-.3, .3), r.uniform(-.3, .3), r.choice(('stand', 'folded', 'tablet')))
    for a, z, y, p in ((13.4, 16.2, 3.14, 'stand'), (15.4, 16.5, 2.4, 'talk'), (17.6, 16.2, 3.14, 'folded'), (7.6, 15.75, 3.14, 'tablet'), (22.6, 17.0, 1.2, 'talk'), (23.3, 17.1, -1.4, 'talk')):
        x.man(a, z, y, p)
    x.stroll([-33, 8.6], [33, 8.6], 3)
    x.stroll([33, 8.35], [-33, 8.35], 2)
    x.stroll([5, 17.05], [33, 17.05], 2)
    x.stroll([-33, 8.3], [33, 8.3], 2, 1.2, UP)
    x.stroll([33, 8.5], [-33, 8.5], 2, 1.2, -PITCH)


def make(finish, mode):
    k, x = City('look-berth', 151, [], paint=PAINT), Extra()
    k.signs = []
    S = [(a, 1.65, z) for a in np.arange(-37, 38, 3.4) for z in (7.6, 8.6)] + [(a, 1.65, 10.2) for a in GLASS_DOORS]
    J = [(a, UP + 1.65, 8.0) for a in np.arange(-37, 38, 4)]
    HL = [(a, 1.65, z) for a in np.arange(4.5, 38.6, 3.1) for z in (12.6, 16.2, 18.2)] + [(a, 1.65, 11.8) for a in (5.3, 6.6, 7.9, 9.2)] + [(36.6, 1.65, 14)]
    D = [(EX0 + (EX1 - EX0) * t, -PITCH * (1 - t) + 1.65, 14) for t in np.linspace(0, 1, 9)]
    T = [(c + d, y, z) for c in GATES for d in (-2, 2) for y, z in ((1.65, 3.5), (1.65, 5.4), (4.6, 4.8))] + [(a, y, 3.6) for a in (-26, -9, 9, 26) for y in (1.65, 4.6)]
    W = [(a, WALK + 1.65, z) for a in np.arange(-29, 28, 4.5) for z in (7.7, 9.4)] + [(0, WALK + 1.65, 15.4), (18, F + 1.65, 13.8), (24, F + 1.65, 13.8), (-30, F + 1.65, 10.4), (-9, F + 1.65, 10.4), (12, F + 1.65, 10.4)]
    low = [(a, y - PITCH, z) for a in np.arange(-36, 37, 6) for y, z in ((1.65, 7.7), (1.65, 8.7), (4.6, 8.0))] + [(a, 1.65 - PITCH, 11.8) for a in (18, 24, 30, 36)] + [(18, 1.65 - PITCH, 14)]
    out = [(a, y, z) for a in (-90, -40, 0, 40, 90) for y, z in ((2, -22), (-12, -40), (20, -60), (50, -110), (-60, -90))] + [(a, y, -10) for a in (-50, -20, 20, 50) for y in (2, -8, 12, 17, -18)] + [(a, y, -40) for a in (-60, 0, 60) for y in (30, -30)]
    k.room('street', 14, sun=1, eyes=S + J + HL[::6] + T, seen=400)
    street(k, x, 0)
    slot(k, 0)
    gain(k, 0, 0, 2.1)
    n, m = len(k.spots), len(k.areas)
    k.room('gallery', 11, sun=1, eyes=S + J + T, seen=400)
    gallery(k, x, 0)
    gain(k, n, m, 2.2)
    n, m = len(k.spots), len(k.areas)
    k.room('hall', 12, sun=1, eyes=S[::2] + J[::2] + HL + D[-3:], seen=300)
    lift_hall(k, x)
    gain(k, n, m, 2.3)
    n, m = len(k.spots), len(k.areas)
    k.room('down', 11, sun=1, eyes=D + HL[-1:] + low[-1:], seen=200)
    down(k, x)
    mouth(k)
    gain(k, n, m, 1.6)
    n, m = len(k.spots), len(k.areas)
    k.room('cargo', 10, sun=1, eyes=W + D + S[::4], seen=300)
    cargo(k, x)
    gain(k, n, m, 1.7)
    n, m = len(k.spots), len(k.areas)
    k.room('low', 8, sun=1, eyes=low + D[:3] + out, seen=500)
    street(k, x, -PITCH, True)
    gallery(k, x, -PITCH, True)
    slot(k, -PITCH, True)
    lower(k, x)
    gain(k, n, m, 1.8)
    k.room('brow', 7, sun=1, eyes=T + S[::3] + J[::3] + out, seen=3000)
    body(k)
    brow(k)
    frame(k)
    k.room('giant', 2, sun=1, eyes=T[::6] + out, seen=9000)
    n = len(k.prims)
    house(k)
    # The yellow of the second look goes: a stripe that marks no danger only shouts.
    for p in k.prims[n:]:
        # One big dark plate among the lighter ones reads as a hole.
        if NAMES[int(p[1])] in ('mustard', 'slate') or NAMES[int(p[1])] == 'dark' and sorted(p[7:10])[1] > 1.2:
            p[1] = NAMES.index('concrete')
    crowd(x)
    floors(x)
    k.group = 0
    for p in grid([-38, 0, 7.6, 38, 4, 8.8], 2.6, (1.15,), .4) + grid([4, 0, 11.6, 38, 4, 18.6], 3.0, (1.15,), .4) + grid([-38, 0, 7.6, 38, 4, 8.8], 4.5, (1.15 - PITCH, UP + 1.0), .4) + [(float(a), WALK + 1.1, 8.6) for a in range(-29, 27, 5)] + [(0.0, WALK + 1.1, 15.6)]:
        k.probe(p)
    finish(k, x, 'berth', blocks=[[-31, -.6, A1 + .3, 3, 5.7, WALL]], sky=(.44, .39, .33), sun=1.6)


def floors(x):
    for y in (0, -PITCH):
        x.floor(-33.4, GL + .75, 33.4, 9.66, y)
        for a, b in ((-38.6, -33.3), (33.3, 38.6)):
            x.floor(a, GL + .25, b, 8.95, y)
        for c in GATES:
            x.floor(c - 3.1, GL + .3, c + 3.1, 8.2, y)
            for e in (-1, 1):
                x.floor(c + e * DC - 1.2, A0 - .4, c + e * DC + 1.2, GL + .5, y)
            x.floor(c - 1.0, A0 - .4, c + 1.0, GL + .4, y + UP)
        x.floor(-38.6, GL + .55, 38.6, B0 - .2, y + UP)
        for s in (-1, 1):
            a, b = sorted((s * 33.8, s * 38.4))
            x.floor(a, 9.15, b, 10.35, *((y + UP, y) if s < 0 else (y, y + UP)))
            a, b = sorted((s * 38.1, s * 38.8))
            x.floor(a, GL + .2, b, 10.35, y + UP)
            a, b = sorted((s * 33.0, s * 34.0))
            x.floor(a, 8.8, b, 10.35, y)
    for a, b in zip(COLS, COLS[1:]):
        x.floor(a + .75, 9.5, b - .75, 10.0 if b < 12 else 10.4)
    for c in GLASS_DOORS:
        x.floor(c - .8, 9.5, c + .8, A1 + .4)
    for i in range(5):
        t = 5.26 + i * 1.32
        x.floor(t - .30, 9.6, t + .30, 13.0)
    for q in ((4.4, 12.55, 11.4, 13.45), (9.9, 12.55, 12.0, 17.0), (4.4, 15.4, 11.8, 16.4), (4.4, 16.38, 38.6, WALL - .95), (31.3, 15.3, 38.6, 16.4), (35.4, 11.2, 38.6, 16.5), (31.5, 9.6, 38.6, 12.7)):
        x.floor(*q)
    x.floor(EX0 + .1, EZ0 + .3, EX1 + .1, EZ1 - .3, -PITCH, 0)
    x.floor(EX1 - .1, EZ0 + .3, 36.2, EZ1 - .3)
    x.floor(16.8, 9.5, EX0 + .3, 16.6, -PITCH)
    x.floor(16.8, 9.5, 38.4, 11.8, -PITCH)
    # The freight level: the walk, the steps on both sides of every lane, the aisle under the lanes, the floor before the shelves, the post.
    for a, b in WALKS:
        x.floor(a + .2, 7.5, b - .2, 9.7, WALK)
    for c, e in STAIRS:
        a, b = sorted((c + e * 4.3, c + e * 5.1))
        x.floor(a, 9.5, b, 10.55, WALK)
        a, b = sorted((c + e * 1.9, c + e * 4.35))
        x.floor(a, 10.1, b, 10.6, *((F, WALK) if e > 0 else (WALK, F)))
        a, b = sorted((c + e * .0, c + e * 2.0))
        x.floor(a, 10.1, b, 10.6, F)
    for a, b in ((-17.6, -16.2), (-1.6, 1.0), (17.6, 19.8)):
        x.floor(a, 10.1, b, 11.4, F)
    x.floor(-30.4, 11.2, 27.0, 13.7, F)
    x.floor(-2.3, 15.3, 2.3, 16.9, WALK)
