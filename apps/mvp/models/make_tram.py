"""A wagon of the lines «Кольцо 1» and «Виток» (city stage 8, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_tram.py -- [grey|draft|final|nocull]

After the train of Lorville (ПВ-050): yellow frames with cut corners across the
car at every doorway, moulded yellow seats with bent steel between them, deep
dark window frames, and the windows go on up into the roof: one sees the towers
from a seat. A ribbed lane between two yellow lines runs from end to end, small
orange lamps burn at the feet of the frames, the board over the way tells the
next stop. Outside a cool light hull with cut corners, one yellow line round
it, dark frames, a chin with lamps under the front window.

Everything is made once at the origin (tram.json): the page (src/tram.mjs) puts
the wagons on the line, slides the leaves and lays the sun through the windows,
for the wagon turns under it. The lamps and the day's grey light are baked.
Metres, x right, y 0 the floor, -z forward.
Writes tram_parts.bin, tram_parts.json and tram_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import City, Plane, grid  # noqa: E402

P = json.load(open(os.path.join(HERE, 'tram.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
FINE = 1.35 if MODE == 'final' else 1
L, IN, OUT, END, HIGH = P['half'], P['in'], P['out'], P['end'], P['high']
DW, DH, SILL, HEAD, DOORS = P['door_w'], P['door_h'], P['sill'], P['head'], P['doors']
(FX, FY), (RX, RY) = P['roof']
SLANT = math.hypot(FX - RX, RY - FY)
HOOPS, (TH, HW) = P['hoops'], P['hoop']
BOX = [-IN, 0, -END, IN, HIGH, END]
BAYS = [(-END, HOOPS[0] - TH / 2), (HOOPS[1] + TH / 2, HOOPS[2] - TH / 2), (HOOPS[3] + TH / 2, END)]
LAMPS = [-6.45, -4, -1.9, 0, 1.9, 4, 6.45]
WHITE, DAY, FIRE = 0xf3f0e6, 0xe9d6ba, 0xff7a2c
INSIDE = grid([-IN, 0, -END, IN, HIGH, END], 1.3, (1.65, 1.1), .3)
ROUND = [(s * d, y, z) for s in (-1, 1) for d, y in ((2.4, 1.65), (6, 1.65), (9, 5), (9, -3)) for z in range(-14, 15, 4)] + [(x, y, s * z) for s in (-1, 1) for x in (-3, 0, 3) for y, z in ((1.65, 11), (4, 16), (-1.5, 14))]


def para(w, t0, t1, y, h, lean, mat, d=-.004):
    """A slanting block of paint."""
    a, b = (t0, t1) if w.right > 0 else (t1, t0)
    w.quad([(a, y), (b, y + lean), (b, y + lean + h), (a, y + h)], mat, d)


def patch(k, pts, out, mat):
    """Four points round a piece of skin that looks out along `out`."""
    a, b, c, d = (np.array(p, float) for p in pts)
    if np.dot(np.cross(b - a, d - a), out) < 0:
        b, d = d, b
    k.sheet([[a, b], [d, c]], mat)


def corner(w, t, y, e, f, leg, d0, d1, mat, back=False):
    """A cut corner of an opening, filled: (t, y) is the corner, e and f (+1 or -1) the ways into the opening, `leg` is cut off both its sides. `back`: seen from behind too."""
    # A plate in one plane; behind it a bar gives the cut edge its thickness.
    r = math.sqrt(.5)
    h = leg * r - .012
    c, g = (t + e * (leg / 2 - r * .035), y + f * (leg / 2 - r * .035)), (e * r * h, -f * r * h)
    w.slab((c[0] - g[0], c[1] - g[1]), (c[0] + g[0], c[1] + g[1]), .07, d0 + .004, d1 - .004, mat, 0)
    o = .02
    q = [(t - e * o, y - f * o), (t + e * (leg + o), y - f * o), (t + e * (leg / 2 + .001), y + f * (leg / 2 + .001)), (t - e * o, y + f * (leg + o))]
    if e * f * w.right < 0:
        q = [q[0], q[3], q[2], q[1]]
    w.quad(q, mat, d0)
    if back:
        w.quad([q[0], q[3], q[2], q[1]], mat, d1)


def panes(z0, z1):
    """The panes of a window: as many as keep them near 1.3 m."""
    n = max(1, round((z1 - z0) / 1.3))
    return [(z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n) for i in range(n)]


def lit(t0, t1):
    """Does the pane go on up into the roof?"""
    return any(a - .01 < t0 and t1 < b + .01 for a, b in P['sky'])


# ---------------------------------------------------------------- inside

def floor(k):
    k.box((-IN, -.07, -END), (IN, -.05, END), 'soot', 0, dens=4)
    gates = [(z - .17, z + .17) for z in HOOPS]
    marks = [-END, *[v for g in gates for v in g], END]
    for i in range(0, len(marks), 2):
        a, c = marks[i], marks[i + 1]
        lobby = i in (2, 6)
        n = 1 if lobby else max(1, round((c - a) / 1.9))
        for j in range(n):
            u, v = a + (c - a) * j / n + .004, a + (c - a) * (j + 1) / n - .004
            for s in (-1, 1):
                x0, x1 = sorted((s * .485, s * (1.40 if lobby else IN)))
                k.box((x0, -.05, u), (x1, .0, v), 'teal' if lobby else 'plate', .004)
        # The lane: ribs across it between two yellow lines.
        k.box((-.385, -.05, a), (.385, -.006, c), 'dark', 0)
        m = max(1, int((c - a) / .085))
        for j in range(m):
            z = a + (c - a) * (j + .5) / m
            k.box((-.375, -.006, z - .021), (.375, .0, z + .021), 'slate', 0)
        for s in (-1, 1):
            x0, x1 = sorted((s * .395, s * .475))
            k.box((x0, -.05, a), (x1, .001, c), 'mustard', 0)
    for u, v in gates:
        k.box((-IN, -.05, u), (IN, .008, v), 'dark', .006)
        for z in (u + .035, v - .035):
            k.box((-HW - .02, .006, z - .010), (HW + .02, .013, z + .010), 'steel', .002)
    g = {s: k.ground(.002, '+x' if s > 0 else '-x') for s in (-1, 1)}
    for z in DOORS:
        for s in (-1, 1):
            # The step at the door: steel ribs, a black and yellow edge.
            x0, x1 = sorted((s * 1.405, s * (OUT + .02)))
            k.box((x0, -.05, z - DW / 2), (x1, .002, z + DW / 2), 'steel', .004)
            for j in range(4):
                x = s * (1.43 + j * .032)
                k.box((x - .009, .002, z - DW / 2 + .06), (x + .009, .007, z + DW / 2 - .06), 'dark', 0)
            a, c = sorted((s * 1.565, s * (OUT + .015)))
            k.box((a, .002, z - DW / 2), (c, .008, z + DW / 2), 'hazard', 0)
            w = g[s]
            t = z if s > 0 else -z
            k.word(w, t, 1.10, .105, 'ВЫХОД', 'ink', dens=70)
            for e in (-1, 1):
                k.chevron(w, t + e * .56, 1.15, .11, 'ink', 1)
            k.stripe(w, t - .80, t + .80, 1.30, 1.316, 'ink')
            for j in range(9):
                k.stripe(w, t - .78 + j * .195 - .004, t - .78 + j * .195 + .004, 1.316, 1.345, 'ink')
            k.stripe(w, t - .80, t - .62, .56, .576, 'ink')
            k.stripe(w, t + .62, t + .80, .56, .576, 'ink')
    # White marks where nobody's bag may stand.
    for a, c in ((-2.4, -2.1), (2.1, 2.4), (-5.9, -5.55), (5.55, 5.9)):
        for s in (-1, 1):
            t0, t1 = (a, c) if s > 0 else (-c, -a)
            k.stripe(g[s], t0, t1, .57, .59, 'ink')
            k.stripe(g[s], t0 + .05, t1 - .05, .63, .69, 'ink')


def ceiling(k):
    """A dark trough along the middle with pipes and ribs in it, white lamps under it, plates at its sides."""
    k.box((-1.12, HIGH + .02, -END), (1.12, HIGH + .05, END), 'soot', 0, dens=4)
    for s in (-1, 1):
        x0, x1 = sorted((s * .345, s * .405))
        k.box((x0, 2.335, -END), (x1, HIGH + .03, END), 'dark', .014)
        x0, x1 = sorted((s * .340, s * .352))
        k.box((x0, 2.328, -END), (x1, 2.340, END), 'mustard', 0)
        n = 12
        for i in range(n):
            a, c = -END + 2 * END * i / n, -END + 2 * END * (i + 1) / n
            x0, x1 = sorted((s * .415, s * 1.02))
            k.box((x0, 2.405, a + .008), (x1, HIGH + .03, c - .008), ('slate', 'dark', 'slate')[i % 3], .014)
        x0, x1 = sorted((s * 1.00, s * 1.12))
        k.box((x0, 2.375, -END), (x1, HIGH + .03, END), 'dark', .014)
        k.tube((s * .20, 2.42, -END), (s * .20, 2.42, END), .024, 'rust' if s < 0 else 'rubber', n=10, caps=False)
        k.tube((s * .13, 2.43, -END), (s * .13, 2.43, END), .012, 'steel', n=8, caps=False)
    n = 27
    for i in range(n + 1):
        z = -END + .06 + (2 * END - .12) * i / n
        k.box((-.345, 2.372, z - .020), (.345, HIGH, z + .020), 'dark', .005)
    for z in LAMPS:
        k.box((-.27, 2.318, z - .33), (.27, 2.372, z + .33), 'dark', .022)
        k.box((-.205, 2.306, z - .265), (.205, 2.322, z + .265), 'cold', .006)
        for s in (-1, 1):
            k.box((s * .235 - .012, 2.310, z - .30), (s * .235 + .012, 2.322, z + .30), 'steel', .003)
        k.area((0, 2.295, z), (0, -1, 0), .40, .52, WHITE, 5.5)


def sides(k):
    """Under the windows, round them, between them and the ceiling: one bay after another, on both sides."""
    for s in (-1, 1):
        w = k.side(BOX, '+x' if s > 0 else '-x')
        u = k.slope((s * FX, FY, 0), (s * RX, RY, 0), (0, 0, 1))
        for i, ((z0, z1), (a, c)) in enumerate(zip(BAYS, P['windows'])):
            mid = i == 1
            w.box(z0, z1, 0, .10, -.035, .07, 'dark', .012)
            k.cladding(w, z0, z1, .10, .85, 4 if mid else 2, 1, ('slate', 'dark') if mid else 'slate', .0, .07, .014, .02)
            w.box(z0, z1, .85, SILL, -.045, .085, 'dark', .016)
            w.box(z0, z1, SILL - .012, SILL + .004, -.050, -.020, 'steel', .004)
            Q = panes(a, c)
            # Posts from the sill up the wall and up the slant, a dark groove in each.
            for t in [Q[0][0], *[q[1] for q in Q]]:
                h = .105 if t in (Q[0][0], Q[-1][1]) else .075
                w.box(t - h, t + h, SILL - .02, FY + .03, -.040, .085, 'slate', .032)
                w.box(t - .012, t + .012, SILL + .08, FY - .02, -.046, -.03, 'soot', 0)
                u.box(t - h, t + h, -.03, SLANT + .05, -.040, .12, 'slate', .032)
                u.box(t - .012, t + .012, .04, SLANT - .02, -.046, -.03, 'soot', 0)
            for e0, e1 in ((z0, a), (c, z1)):
                if e1 - e0 > .12:
                    w.box(e0, e1, SILL, FY + .02, .0, .08, 'slate', .02)
                    u.box(e0, e1, -.02, SLANT + .05, .0, .10, 'slate', .02)
            for t0, t1 in Q:
                up = lit(t0, t1)
                for t, e in ((t0, 1), (t1, -1)):
                    # The corners are cut: a pane has eight sides.
                    h = .105 if t in (Q[0][0], Q[-1][1]) else .075
                    corner(w, t + e * h, SILL, e, 1, .24, -.030, .08, 'slate', back=True)
                    corner(u if up else w, t + e * h, SLANT if up else FY, e, -1, .24, -.030, .08, 'slate', back=True)
                w.box(t0, t1, FY - .018, FY + .022, .02, .08, 'dark', .008)
                # The grey day that comes in, only in the bake.
                k.area(w.p((t0 + t1) / 2, 1.44, .20), w.inward(), t1 - t0 - .2, .9, DAY, 2.6)
                if up:
                    k.area(u.p((t0 + t1) / 2, SLANT / 2, .20), u.inward(), t1 - t0 - .2, .5, DAY, 2.6)
            if mid:
                # The map of the line lies on a dark panel between the panes of the roof.
                W, H = P['strip']
                u.box(-1.375 + .06, 1.375 - .06, -.02, SLANT + .05, .0, .10, 'dark', .02)
                for v0, v1 in ((SLANT / 2 - H / 2 - .030, SLANT / 2 - H / 2 - .012), (SLANT / 2 + H / 2 + .012, SLANT / 2 + H / 2 + .030)):
                    u.box(-W / 2 - .02, W / 2 + .02, v0, v1, -.040, .01, 'mustard', .004)
                u.box(-W / 2 - .01, W / 2 + .01, SLANT / 2 - H / 2 - .012, SLANT / 2 + H / 2 + .012, -.018, .01, 'soot', 0)
                k.area(u.p(0, SLANT / 2, -.10), u.inward(), W, H, 0xffc070, 1.0)
        # Seats.
        for z0, z1 in P['benches']:
            k.shells(w, z0, z1, max(2, round((z1 - z0) / .54)), deep=P['bench_d'], frame='pale')
            for e in (z0, z1):
                w.box(e - .016, e + .016, .0, .42, -P['bench_d'] + .04, .0, 'dark', .01)
        # By the frame at both ends of the car: a cabinet with a black and yellow foot, or the fire bottle.
        for e in (-1, 1):
            t = e * 5.62
            if e * s > 0:
                w.box(t - .30, t + .30, .10, .80, -.13, .02, 'dark', .03)
                k.louvre(w, t - .24, t + .24, .42, .72, -.135, .05, 'slate', 'soot', .055, .6, None)
                w.box(t - .30, t + .30, .10, .22, -.136, -.10, 'hazard', 0)
                w.box(t + .16, t + .24, .30, .36, -.140, -.12, 'amber', 0)
            else:
                x, _, z = w.p(t, 0, -.105)
                w.box(t - .16, t + .16, .10, .82, -.03, .02, 'rust', .012)
                k.tube((x, .13, z), (x, .52, z), .072, 'rust', n=16)
                k.tube((x, .52, z), (x, .60, z), .072, 'rust', n=16, r2=.03)
                k.tube((x, .60, z), (x, .66, z), .020, 'dark', n=10)
                w.box(t - .09, t + .03, .655, .680, -.125, -.085, 'dark', .006)
                for v in (.24, .44):
                    w.box(t - .085, t + .085, v, v + .025, -.185, -.02, 'steel', .004)
                w.box(t - .05, t + .05, .32, .41, -.180, -.17, 'ink', 0)


def hoop(k, z, no):
    """A yellow frame across the car: posts, slants, a beam; a dark one behind it; a lamp at each foot; what hangs on it at the door's side."""
    door = min(DOORS, key=lambda d: abs(d - z))
    e = 1 if door > z else -1              # the way to the doorway
    a, c = z - TH / 2, z + TH / 2
    back = sorted((z - e * .17, z + e * (TH / 2 - .004)))
    r = math.sqrt(.5)
    k.box((-.84, 2.215, a), (.84, HIGH + .04, c), 'mustard', .026)
    k.box((-1.06, 2.33, back[0]), (1.06, HIGH + .04, back[1]), 'dark', .02)
    for s in (-1, 1):
        x0, x1 = sorted((s * HW, s * (IN + .05)))
        k.box((x0, .08, a), (x1, 1.90, c), 'mustard', .026)
        x0, x1 = sorted((s * (HW + .20), s * (IN + .05)))
        k.box((x0, .0, back[0]), (x1, 1.98, back[1]), 'dark', .02)
        p, q = np.array((s * HW, 1.74, z)), np.array((s * (HW - .475), 1.74 + .475, z))
        n = np.array((s * r, r, 0))
        k.bar(p + n * .16, q + n * .16, TH - .010, .32, 'mustard', up=n, cut=.026, more=.08)
        k.bar(p + n * .30, q + n * .30, .28, .20, 'dark', up=n, cut=.02, more=.10)
        # The foot with its lamp.
        x0, x1 = sorted((s * (HW - .10), s * (IN + .02)))
        f0, f1 = sorted((z - e * .16, z + e * (TH / 2 + .012)))
        k.box((x0, .0, f0), (x1, .155, f1), 'dark', .035)
        for zf, way in ((f0, -1), (f1, 1)):
            x0, x1 = sorted((s * (HW + .02), s * (HW + .20)))
            k.box((x0, .062, zf - .004), (x1, .108, zf + .004), 'amber', 0)
            k.area((s * (HW + .11), .10, zf + way * .035), (0, -.55, way), .18, .05, FIRE, 2.6)
        # Both faces: a groove, white slanting marks, the number, bolts.
        for zf, side in ((a, '+z'), (c, '-z')):
            w = k.side([-IN, 0, zf, IN, HIGH, zf], side)
            t0, t1 = sorted((s * (HW + .045), s * (HW + .055)))
            k.stripe(w, t0, t1, .30, 1.66, 'soot')
            for i in range(4):
                b = .62 + i * .20
                t0, t1 = sorted((s * (HW + .085), s * (HW + .175)))
                lean = .07 * (1 if (w.right > 0) == (s > 0) else -1)
                para(w, t0, t1, b - min(lean, 0), .105, lean, 'ink')
            k.word(w, s * (HW + .13), 1.52, .105, f'{no:02d}', 'soot', dens=80)
            for u, v in ((HW + .10, 1.76), (HW - .28, 2.16)):
                k.tube(w.p(s * u, v, .012), w.p(s * u, v, -.012), .017, 'steel', n=8)
        # At the door: a dark box with a button, a small orange lamp under it, a bent yellow pole.
        zf = c if e > 0 else a
        w = k.side([-IN, 0, zf, IN, HIGH, zf], '-z' if e > 0 else '+z')
        t0, t1 = sorted((s * (HW + .075), s * (HW + .235)))
        w.box(t0, t1, 1.06, 1.36, -.075, .01, 'dark', .018)
        w.box(t0 + .035, t1 - .035, 1.24, 1.31, -.080, -.07, 'soot', 0)
        w.box(t0 + .045, t1 - .045, 1.255, 1.268, -.083, -.078, 'cyan', 0)
        w.box((t0 + t1) / 2 - .022, (t0 + t1) / 2 + .022, 1.115, 1.160, -.088, -.07, 'signal', .006)
        w.box(t0 + .045, t1 - .045, .955, 1.005, -.030, .01, 'amber', .006)
        k.area(w.p((t0 + t1) / 2, .98, -.06), w.inward(), .07, .05, FIRE, .8)
        x, y = 1.035, z + e * .235
        way = [(x, .012), (x, .78), (x + .085, .90), (x + .085, 1.36), (x, 1.48), (x, 1.905)]
        for (u0, v0), (u1, v1) in zip(way, way[1:]):
            k.tube((s * u0, v0, y), (s * u1, v1, y), .0165, 'orange', n=10, caps=False)
        for u, v in way[1:-1]:
            k.ball((s * u, v, y), .0168, 'orange', n=10)
        k.tube((s * x, 1.895, y + e * .012), (s * x, 1.895, z + e * .05), .0165, 'orange', n=10)
        k.tube((s * x, .0, y), (s * x, .022, y), .042, 'dark', n=14)
    # The board of the next stop hangs on the two middle frames and looks into the car (src/tram.mjs draws it).
    if abs(z) < 3.5:
        zf = a if z > 0 else c
        w = k.side([-IN, 0, zf, IN, HIGH, zf], '+z' if z > 0 else '-z')
        w.box(-.66, .66, 2.190, 2.350, -.034, .02, 'dark', .014)
        w.box(-.64, .64, 2.180, 2.193, -.040, .0, 'sand', .003)
        k.area(w.p(0, 2.27, -.09), (0, -.4, w.inward()[2]), 1.2, .12, 0xffc070, 1.0)


def lobbies(k):
    """At the doors: a housing over each with the board of the stops, an air grille over it."""
    for z in DOORS:
        for s in (-1, 1):
            w = k.side(BOX, '+x' if s > 0 else '-x')
            a, c = z - DW / 2 - .01, z + DW / 2 + .01
            w.box(a, c, DH, 2.300, -.047, .06, 'dark', .022)
            w.box(a, c, DH - .012, DH + .012, -.055, -.02, 'mustard', .004)
            w.box(a + .05, c - .05, DH - .004, DH + .002, -.018, .02, 'cold', 0)
            v = k.slope((s * 1.453, 2.287, 0), (s * 1.06, 2.405, 0), (0, 0, 1))
            v.box(a, c, .0, .41, .0, .018, 'slate', .004)
            k.louvre(v, z - .62, z + .62, .09, .31, -.012, .03, 'dark', 'soot', .034, .6, None)
            k.area(w.p(z, 2.22, -.10), (w.inward()[0], -.5, 0), 1.6, .15, 0xffc070, 1.2)
            k.area(w.p(z, 1.5, .10), w.inward(), 1.1, .9, DAY, 1.6)
    # A rail over the seats in the middle bay with a few loops.
    for s in (-1, 1):
        x, y = s * .80, 2.135
        k.tube((x, y, BAYS[1][0]), (x, y, BAYS[1][1]), .0165, 'orange', n=10, caps=False)
        for z in (-1.9, 0, 1.9):
            k.tube((x, y, z), (x, 2.41, z), .012, 'steel', n=8, caps=False)
        for z in (-2.35, -1.45, -.95, -.45, .45, .95, 1.45, 2.35):
            for o in (-1, 1):
                k.tube((x, y + .012, z + o * .010), (x, y - .155, z + o * .050), .007, 'rubber', n=6)
            k.tube((x, y - .160, z - .062), (x, y - .160, z + .062), .013, 'dark', n=8)


def ends(k):
    """The great window over the end of the car in a thick dark frame, a ledge, a rail to lean on, orange lamps at the floor."""
    x0, y0, x1, y1 = P['front']
    for s in (-1, 1):
        w = k.side(BOX, '+z' if s > 0 else '-z')
        w.box(-1.24, 1.24, 0, .09, -.035, .10, 'dark', .012)
        k.cladding(w, -1.24, 1.24, .09, y0 - .07, [1, 1.7, 1.7, 1], 1, ('slate', 'dark', 'dark', 'slate'), .0, .09, .014, .02)
        for e in (-1, 1):
            # The corner: a leaning post on the slant between the side and the end, orange light at its foot.
            q = Plane(k, (e * IN, 0, s * 7.58), (-e * .28, 0, s * .28), (0, 1, 0), (e * .28, 0, s * .28))
            q.box(-.03, .426, 0, .09, -.030, .05, 'dark', .012)
            q.box(-.03, .426, .09, .62, .0, .05, 'slate', .014)
            q.box(-.03, .426, .62, 2.12, -.012, .05, 'slate', .02)
            q.box(.11, .29, .150, .200, -.012, .02, 'amber', 0)
            k.area(q.p(.20, .175, -.05), tuple(np.add(q.inward(), (0, -.7, 0))), .18, .05, FIRE, 2.6)
            for i in range(4):
                lean = .08 * (1 if (q.right > 0) == (e * s > 0) else -1)
                para(q, .14, .26, .86 + i * .22 - min(lean, 0), .115, lean, 'ink', -.016)
            # Over the corner the roof's slant meets the end.
            f = [(e * 1.10, 2.00, s * (END + .012)), (e * 1.46, 2.00, s * (END + .012)), (e * 1.06, 2.44, s * (END + .012)), (e * 1.00, 2.44, s * (END + .012))]
            patch(k, f, (0, 0, -s), 'slate')
        k.louvre(w, -.62, .62, .17, .45, -.012, .05, 'slate', 'soot', .058, .6, None)
        w.box(-1.24, 1.24, y0 - .07, y0, -.12, .12, 'dark', .024)
        w.box(-1.08, 1.08, y0 - .052, y0 - .018, -.125, -.10, 'hazard', 0)
        for e in (-1, 1):
            a, c = sorted((e * x1, e * 1.25))
            w.box(a, c, y0 - .02, y1 + .06, -.055, .12, 'slate', .02)
            a, c = sorted((e * (x1 - .012), e * (x1 + .018)))
            w.box(a, c, y0 + .22, y1 - .22, -.068, -.03, 'mustard', .006)
            for y, f in ((y0, 1), (y1, -1)):
                corner(w, e * x1, y, -e, f, .27, -.045, .12, 'slate', back=True)
        w.box(-1.16, 1.16, y1, HIGH + .03, -.065, .12, 'dark', .03)
        w.box(x0 + .22, x1 - .22, y1 - .006, y1 + .016, -.072, -.03, 'mustard', .005)
        k.lampline(w, -.46, .46, y1 + .20, 'signal', -.070, .026)
        k.word(w, 0, y1 + .075, .055, 'НЕ ПРИСЛОНЯТЬСЯ', 'ink', -.069, dens=90)
        w.tube((x0 + .10, 1.02, -.17), (x1 - .10, 1.02, -.17), .020, 'orange', n=12)
        for x in (x0 + .16, 0, x1 - .16):
            w.tube((x, 1.02, -.17), (x, y0 - .02, -.06), .013, 'steel', n=8)
        # The handle that stops the train.
        w.box(.98, 1.12, 2.12, 2.28, -.095, -.05, 'rust', .012)
        w.box(1.01, 1.09, 2.17, 2.20, -.112, -.09, 'ink', .006)
        k.area(w.p(0, 1.34, .25), w.inward(), 2.1, 1.2, DAY, 3.5)


def inside(k):
    k.room('in', 30 * FINE, sun=1, eyes=INSIDE + [p for p in ROUND if abs(p[1] - 1.65) < .1])
    floor(k)
    ceiling(k)
    sides(k)
    for i, z in enumerate(HOOPS):
        hoop(k, z, i + 1)
    lobbies(k)
    ends(k)


# ---------------------------------------------------------------- outside

def flank(k, s):
    """One side of the hull, seen from outside: d goes into the car."""
    foot, top = (OUT, 2.03), (1.13, 2.545)
    H = math.hypot(foot[0] - top[0], top[1] - foot[1])
    w = Plane(k, (s * OUT, 0, 0), (0, 0, 1), (0, 1, 0), (-s, 0, 0))
    u = Plane(k, (s * foot[0], foot[1], 0), (0, 0, 1), (s * (top[0] - foot[0]), top[1] - foot[1], 0), (-s * (top[1] - foot[1]), -(foot[0] - top[0]), 0))
    solid = [(-L + .36, -4.99), (-2.99, 2.99), (4.99, L - .36)]
    for (z0, z1), (a, c) in zip(solid, P['windows']):
        mid = abs(z0 + z1) < .1
        # Below the windows: calm light panels under a yellow edge.
        k.cladding(w, z0, z1, -.08, SILL - .05, 3 if mid else 1, 1, 'pale', .0, .05, .012, .022)
        w.box(z0, z1, SILL - .055, SILL - .005, -.012, .05, 'mustard', .008)
        Q = panes(a, c)
        for t in [Q[0][0], *[q[1] for q in Q]]:
            w.box(t - .07, t + .07, SILL - .02, foot[1] + .02, -.018, .08, 'dark', .024)
            u.box(t - .07, t + .07, -.02, H + .02, -.018, .08, 'dark', .024)
        for e0, e1 in ((z0, a), (c, z1)):
            if e1 - e0 > .1:
                w.box(e0, e1, SILL - .01, foot[1] + .01, .0, .06, 'pale', .02)
                u.box(e0, e1, -.01, H, .0, .06, 'pale', .02)
        for t0, t1 in Q:
            for t, e in ((t0, 1), (t1, -1)):
                leg = .28 if t in (Q[0][0], Q[-1][1]) else .25
                corner(w, t + e * .07, SILL - .005, e, 1, leg, .005, .055, 'dark')
                if lit(t0, t1):
                    corner(u, t + e * .07, H, e, -1, leg, .005, .055, 'dark')
                else:
                    corner(w, t + e * .07, foot[1] - .035, e, -1, leg, .005, .055, 'dark')
            if not lit(t0, t1):
                u.box(t0 + .08, t1 - .08, .0, H, .0, .06, 'pale', .02)
            w.box(t0, t1, foot[1] - .03, foot[1] + .01, .015, .06, 'mustard', .006)
    # The doorways: a dark header, yellow edges, an orange lamp.
    for z in DOORS:
        w.box(z - .99, z + .99, DH, 2.33, .010, .06, 'dark', .02)
        a, c = sorted((s * 1.26, s * 1.592))
        k.box((a, 2.315, z - .99), (c, 2.368, z + .99), 'dark', .022)
        u.box(z - .99, z + .99, .40, H, .0, .06, 'pale', .02)
        for e in (-1, 1):
            w.box(z + e * (DW / 2 + .020) - .020, z + e * (DW / 2 + .020) + .020, -.06, DH + .02, -.010, .05, 'mustard', .008)
        w.box(z - .30, z + .30, DH + .06, DH + .10, -.006, .02, 'amber', 0)
        w.box(z - DW / 2, z + DW / 2, -.13, -.02, -.020, .08, 'steel', .012)
    # Frames round the hull where the yellow ones stand inside, a clamp of each on the roof.
    for z in HOOPS:
        w.box(z - .07, z + .07, -.10, foot[1] + .03, -.022, .05, 'slate', .02)
        u.box(z - .07, z + .07, -.03, H + .03, -.022, .05, 'slate', .02)
        a, c = sorted((s * .52, s * 1.17))
        k.box((a, 2.50, z - .15), (c, 2.665, z + .15), 'slate', .045)
        a, c = sorted((s * .60, s * .74))
        k.box((a, 2.655, z - .09), (c, 2.72, z + .09), 'dark', .02)
    for z in (-6.15, -.95, 6.15):
        w.box(z - .55, z + .55, .405, .430, -.006, .02, 'cyan', 0)
    for z in (1.2, -6.9):
        k.louvre(w, z - .40, z + .40, .10, .34, -.004, .04, 'slate', 'soot', .055, .6, None)
    # The roof's edge with the yellow line, the skirt under the floor.
    a, c = sorted((s * .44, s * 1.15))
    for z0, z1 in ((-L + .40, HOOPS[0] - .16), (HOOPS[0] + .16, HOOPS[1] - .16), (HOOPS[1] + .16, -.006), (.006, HOOPS[2] - .16), (HOOPS[2] + .16, HOOPS[3] - .16), (HOOPS[3] + .16, L - .40)):
        k.box((a, 2.47, z0), (c, 2.575, z1), 'pale', .03)
    a, c = sorted((s * 1.125, s * 1.155))
    k.box((a, 2.555, -L + .42), (c, 2.585, L - .42), 'mustard', .006)
    lo = Plane(k, (s * 1.30, -.66, 0), (0, 0, 1), (s * .30, .58, 0), (-s * .58, .30, 0))
    HL = math.hypot(.30, .58)
    for z0, z1 in ((-L + .42, -6.30), (-3.45, 3.45), (6.30, L - .42)):
        n = max(1, round((z1 - z0) / 1.8))
        for i in range(n):
            p, q = z0 + (z1 - z0) * i / n + .01, z0 + (z1 - z0) * (i + 1) / n - .01
            lo.box(p, q, 0, HL, .0, .05, ('slate', 'dark')[i % 2], .02)
            k.louvre(lo, p + .25, q - .25, .18, HL - .16, -.004, .04, 'dark', 'soot', .06, .6, None)
    w.box(-L + .40, L - .40, -.105, -.075, -.012, .05, 'dark', .008)
    k.tube((s * .60, 2.62, -7.2), (s * .60, 2.62, 7.2), .034, 'rust' if s < 0 else 'steel', n=10)


def hull(k):
    k.room('out', 10 * FINE, sun=1, eyes=ROUND)
    k.box((-1.32, -.46, -L + .36), (1.32, -.075, L - .36), 'dark', .04)
    for s in (-1, 1):
        flank(k, s)
    # The spine of the roof: machines under flat lids.
    k.box((-.46, 2.44, -L + .42), (.46, 2.55, L - .42), 'dark', .02)
    for z, l, h, m in ((-6.35, 1.9, .16, 'slate'), (-4.0, 1.7, .11, 'dark'), (-1.45, 2.4, .20, 'slate'), (1.45, 2.4, .20, 'dark'), (4.0, 1.7, .11, 'slate'), (6.35, 1.9, .16, 'dark')):
        k.box((-.43, 2.44, z - l / 2), (.43, 2.575 + h, z + l / 2), m, .06)
        for i in range(5):
            t = z - l / 2 + l * (i + .75) / 5.5
            k.box((-.32, 2.572 + h, t - .05), (.32, 2.582 + h, t + .05), 'soot', 0)
    # What holds the beam between its rollers.
    for z in (-5.0, 5.0):
        k.box((-1.12, -.66, z - 1.08), (1.12, -.42, z + 1.08), 'dark', .05)
        for s in (-1, 1):
            k.box((s * .92 - .16, -1.78, z - .95), (s * .92 + .16, -.44, z + .95), 'slate', .07)
            k.box((s * 1.10 - .03, -1.52, z - .74), (s * 1.10 + .03, -.82, z + .74), 'mustard', .03)
            k.box((s * 1.125 - .012, -1.36, z - .55), (s * 1.125 + .012, -.98, z + .55), 'dark', .01)
            k.box((s * 1.10 - .034, -.80, z - .74), (s * 1.10 + .034, -.72, z + .74), 'hazard', 0)
            for t in (-.5, .5):
                k.tube((s * .74, -1.35, z + t), (s * .74, -1.05, z + t), .11, 'rubber', n=16)
    # The ends: cut corners, a thick light frame round the window with a yellow lip.
    x0, y0, x1, y1 = P['front']
    for e in (-1, 1):
        w = Plane(k, (0, 0, e * L), (1, 0, 0), (0, 1, 0), (0, 0, -e))
        for s in (-1, 1):
            q = Plane(k, (s * OUT, 0, e * (L - .36)), (-s * .24, 0, e * .36), (0, 1, 0), (-s * .36, 0, -e * .24))
            n = math.hypot(.24, .36)
            q.box(-.01, n + .01, -.08, 2.10, .0, .06, 'pale', .02)
            q.box(.05, n - .05, .30, .325, -.006, .02, 'cyan', 0)
            a, c = sorted((s * (x1 + .02), s * 1.37))
            w.box(a, c, y0 - .10, y1 + .10, .0, .12, 'pale', .03)
            for y, f in ((y0 - .04, 1), (y1 + .04, -1)):
                corner(w, s * (x1 + .02), y, -s, f, .33, .004, .12, 'pale')
            a, c = sorted((s * (x1 + .028), s * (x1 + .060)))
            w.box(a, c, y0 + .22, y1 - .22, -.012, .05, 'mustard', .006)
            # Where the roof's slant, the cut corner and the brow meet.
            patch(k, [(s * 1.598, 2.03, e * (L - .37)), (s * 1.36, 2.10, e * L), (s * 1.15, 2.19, e * L), (s * 1.13, 2.545, e * (L - .42))], (s, 1, e), 'pale')
        w.box(-1.37, 1.37, -.08, y0 - .04, .0, .12, 'pale', .03)
        w.box(-.92, .92, y0 - .072, y0 - .040, -.012, .05, 'mustard', .006)
        w.box(-1.37, 1.37, y1 + .04, 2.20, .0, .12, 'pale', .02)
        b = Plane(k, (0, 2.19, e * L), (1, 0, 0), (0, .37, -e * .42), (0, -.42, -e * .37))
        b.box(-1.16, 1.16, .0, math.hypot(.37, .42), .0, .06, 'pale', .02)
        b.box(-.46, .46, .10, .40, -.010, .03, 'dark', .02)
        w.box(-1.05, 1.05, -.62, -.09, .06, .46, 'dark', .06)
        k.box((-.30, -.52, e * L), (.30, -.24, e * (L + .27)), 'dark', .05)


def noses(k):
    """What only the first and the last wagon have: a chin with two lamps, a brow over the window; cold in front, red behind."""
    for name, m in (('nose', 'cold'), ('tail', 'red')):
        k.room(name, 9 * FINE, sun=1, eyes=ROUND)
        z = -L
        k.box((-1.30, -.62, z - .34), (1.30, .02, z + .02), 'pale', .13)
        k.box((-1.06, .0, z - .20), (1.06, .40, z + .02), 'slate', .10)
        k.box((-1.31, -.075, z - .350), (1.31, -.045, z - .05), 'mustard', .006)
        w = Plane(k, (0, 0, z - .34), (1, 0, 0), (0, 1, 0), (0, 0, 1))
        for s in (-1, 1):
            w.box(s * .86 - .30, s * .86 + .30, -.44, -.16, -.012, .05, 'soot', .03)
            w.box(s * .86 - .25, s * .86 + .25, -.38, -.22, -.022, .02, m, .01)
            for j in range(3):
                w.box(s * .86 - .25 + j * .19, s * .86 - .235 + j * .19, -.39, -.21, -.030, .02, 'dark', 0)
        k.louvre(w, -.42, .42, -.46, -.14, -.006, .06, 'slate', 'soot', .06, .6, 'dark')
        k.box((-1.00, 2.12, z - .20), (1.00, 2.30, z + .05), 'slate', .07)
        k.box((-.72, 2.175, z - .206), (.72, 2.205, z - .19), m, 0)


def leaves(k):
    """The two leaves of the doorway on the right at z -4, shut: dark frames, a pane with cut corners, a seam of slanting ribs."""
    z, (a, c) = DOORS[0], P['leaf']
    for name, z0, z1, e in (('leaf-a', z - DW / 2, z, 1), ('leaf-b', z, z + DW / 2, -1)):
        k.room(name, 26 * FINE, sun=1, eyes=[p for p in INSIDE + ROUND if abs(p[2] - z) < 7])
        k.rooms[-1]['moving'] = True
        k.box((a, .012, z0), (c, .16, z1), 'dark', .008)
        k.box((a + .003, .16, z0), (c - .003, SILL - .02, z1), 'slate', .008)
        k.box((a, HEAD, z0), (c, DH, z1), 'dark', .008)
        s, o = (z1 - .10, z0) if e > 0 else (z0, z1 - .07)
        k.box((a, SILL - .02, o), (c, HEAD, o + .07), 'dark', .008)
        k.box((a - .004, .16, s), (c + .004, HEAD, s + .10), 'dark', .003)
        if e < 0:
            # A rubber lip over the seam.
            for x in (a - .007, c + .007):
                k.box((x - .006, .03, z - .013), (x + .006, DH - .01, z + .013), 'rubber', .004)
        k.box((a - .003, SILL - .055, z0), (c + .003, SILL - .02, z1), 'mustard', .006)
        for x, side in ((a - .004, '+x'), (c + .004, '-x')):
            w = k.side([x, 0, z0, x, HIGH, z1], side)
            lean = .055 * e * (1 if w.right > 0 else -1)
            for i in range(13):
                y = .24 + (HEAD - .36) * i / 13
                para(w, s + .014, s + .086, y - min(lean, 0), .055, lean, 'sand')
            w.box(z0 + .20, z1 - .20, .34, .66, -.002, .01, 'dark', .008)
            for t, q in ((o + .07 if e > 0 else s + .10, 1), (s if e > 0 else o, -1)):
                for y, f in ((SILL - .02, 1), (HEAD, -1)):
                    corner(w, t, y, q, f, .17, .0025, .034, 'dark')


def main():
    k = City('tram', 61, (), paint={'orange': (.78, .47, .020), 'teal': (.052, .078, .045), 'pale': (.245, .262, .290), 'cold': (.93, .97, 1), 'plate': (.074, .072, .070)},
             glow={'cold': 5, 'amber': 12, 'signal': 7, 'cyan': 4, 'red': 9})
    inside(k)
    hull(k)
    noses(k)
    leaves(k)
    k.group = 0
    # Where the people get their light: away from the frames and the poles.
    for z in (-7.1, -6.1, -4, -2.2, -1.1, 0, 1.1, 2.2, 4, 6.1, 7.1):
        for x in (-.85, 0, .85):
            k.probe((x, 1.15, z))
    for z in (-6.2, -2.2, 2.2, 6.2):
        k.lamp((0, HIGH - .25, z), 0xffdcb4, 3.2, 5)
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (2048, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 2048)))
    k.bake([], samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1200), sky=(.15, .13, .108), sun=0)
    k.write(HERE)


if __name__ == '__main__':
    main()
