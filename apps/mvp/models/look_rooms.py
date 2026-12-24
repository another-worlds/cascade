"""The third look of the train: three dark gates that stay, eight rooms that change.

Alex on the second look (24.12): fine inside, but make sections with different
things in them; the hold is fine, but think its work through; from outside very
bad. The schemes of the whole transport say what stands where and why
(docs/design/city-update/transit.md): a frame of three gates carries doors,
stairs, wheels and freight; between two gates stands a room, and it brings its
own outer wall, so one reads from outside what is inside.

    x  -31.2      -22      -14       -4        4        14       22      31.2
       /  the view | gate 1 | tea     | gate 2 | the hall | gate 3 | shops  \\
       \\  saloon   |        | cabins  |        | (two     |        | saloon /
                                                storeys)

The section of a room, z across, y 0 the main deck:

      5.62      /---- roof ----\\
      3.75     /  upper room    \\      the hull is light, in big pieces
      2.95    |------------------|
      2.45    |  lower room      |     walls 0.46 m, frames 0.14 proud of them
      0       |------------------|
     -0.35     \\ machines, dark /     one line of the line's colour
     -2.2       \\______________/

The gates are 0.45 m proud of the rooms and dark from the belly to the rail. Six
boxes of the city go round in a ring under each of them.
"""
import math
import random

import numpy as np

from city import City
from look_parts import FIRE, GOLD, WARMW, Extra, light_word, seat_row, wall_at
from look_raft import Outside, bogie
from look_train import CASES, H, HEAD, IN, KNEE, OUT, SLANT, TOP, UP, gain, panes, pierced

GATES = (-18.0, 0.0, 18.0)
G, GO = 4.0, 6.53                    # half a gate along the way, its face
CB = 1.32                            # half of the stairs' block
DC, DW, DH = 1.75, 1.40, 2.15        # a door: from the gate's middle, its half, its height
UDW, UDH = 1.20, 1.98
PART = .28                           # the wall between a gate and a room, inside the gate
OPEN = (1.66, 3.86)                  # the way through it
PAINT = {'white': (.60, .565, .50), 'pale': (.36, .335, .295), 'slate': (.070, .072, .077), 'wall': (.150, .137, .120)}
RING = [(-2.56, 1.28), (0, 1.28), (2.56, 1.28), (2.56, -1.28), (0, -1.28), (-2.56, -1.28)]
BY = -2.16                           # what the boxes roll on


def wall_in(k, s, z=IN, y=0.0):
    """The inner face of a side; d grows outward."""
    return wall_at(k, (0, y, s * z), (1, 0, 0), (0, 0, s))


def lean_in(k, s):
    """The upper wall that leans over the head."""
    return k.slope((0, KNEE[1], s * KNEE[0]), (0, HEAD[1], s * HEAD[0]), (1, 0, 0))


def frame8(w, hole, wide, d0, d1, mat, cut=.3):
    """A thick frame with cut corners round an opening of a wall."""
    p, q, u, v = hole
    h = wide / 2
    p, q, u, v = p - h, q + h, u - h, v + h
    c = cut + h * .6
    P = [(p, u + c), (p, v - c), (p + c, v), (q - c, v), (q, v - c), (q, u + c), (q - c, u), (p + c, u), (p, u + c)]
    for A, B in zip(P, P[1:]):
        w.slab(A, B, wide, d0, d1, mat, .035, more=wide * .20)


def facet(k, P, mat, to, dens=None):
    """A flat piece of three or four points that looks towards `to`."""
    a, b, c, d = [np.asarray(p, float) for p in (P if len(P) == 4 else (*P, P[2]))]
    if np.cross(b - a, d - a) @ np.asarray(to, float) < 0:
        a, b, c, d = b, a, d, c
    k.sheet([[a, b], [d, c]], mat, dens)


def skin(k, P, mat, heart, back='dark', t=.08):
    """A plate of the hull in flat triangles: it looks away from `heart`; its back stands a little inside, or one of the two would lie in the other's shadow."""
    P = [np.asarray(p, float) for p in P]
    for T in ([P] if len(P) == 3 else [(P[0], P[1], P[2]), (P[0], P[2], P[3])]):
        n = np.cross(T[1] - T[0], T[2] - T[0])
        n /= np.linalg.norm(n)
        n = n if n @ (sum(T) / 3 - np.asarray(heart, float)) > 0 else -n
        facet(k, T, mat, n)
        facet(k, [p - n * t for p in T], back, -n)


def behind(k, w, a, b, y0, y1, d=.15):
    """The dark behind a seam of the hull. A sheet almost without texels: the bake keeps it though hardly an eye sees it (kit.py, BACKING)."""
    facet(k, [w.p(a, y0, d), w.p(b, y0, d), w.p(b, y1, d), w.p(a, y1, d)], 'dark', w.D, .5)


def bands(k, w, a, b, y0, y1, holes, d0, d1, mat, cut):
    """The outer wall in long strips, as a hull is plated: whole ones under and over the openings, short pieces only between them."""
    u, v = min(h[2] for h in holes) - .02, max(h[3] for h in holes) + .02
    for lo, hi in ((y0, u), (v, y1)):
        n = max(1, math.ceil((hi - lo) / .76))
        for i in range(n):
            w.box(a, b, lo + (hi - lo) * i / n + (.012 if i else 0), lo + (hi - lo) * (i + 1) / n - (.012 if i < n - 1 else 0), d0, d1, mat, .035)
            if i:
                y = lo + (hi - lo) * i / n
                behind(k, w, a, b, y - .10, y + .10, d0 + .01)
    xs = [a] + [t for h in sorted(holes) for t in h[:2]] + [b]
    for p, q in zip(xs[::2], xs[1::2]):
        for y in (u, v):
            behind(k, w, p, q, y - .10, y + .10, d0 + .01)
    pierced(k, w, a, b, u, v, holes, d0, d1, mat, cut)


def across(k, t, s, z0, mat, thick=.10):
    """A wall across an upper room, cut to the lean of the hull."""
    h, (zk, yk), zh = thick / 2, KNEE, HEAD[0]
    k.box((t - h, UP, min(s * z0, s * zk)), (t + h, yk, max(s * z0, s * zk)), mat, .01)
    k.box((t - h, yk, min(s * z0, s * zh)), (t + h, TOP, max(s * z0, s * zh)), mat, .01)
    for e in (-1, 1):
        facet(k, [(t + e * h, yk, s * zh), (t + e * h, yk, s * zk), (t + e * h, TOP, s * zh)], mat, (e, 0, 0))


def lamp(k, x, y, z, w=1.0, d=.45, mat='cold', col=0xe6eef2, power=11, along='x', floor=None):
    """A flat lamp in a ceiling at height y."""
    a, b = (w, d) if along == 'x' else (d, w)
    k.box((x - a / 2 - .05, y - .05, z - b / 2 - .05), (x + a / 2 + .05, y + .02, z + b / 2 + .05), 'dark', .012)
    k.box((x - a / 2, y - .065, z - b / 2), (x + a / 2, y - .045, z + b / 2), mat, 0)
    if power:
        k.spot((x, y - .09, z), (x, (y - 2.4) if floor is None else floor, z), col, power, angle=132, soft=.9, radius=.2, air=.25)


def slab(k, a, b, y, skip=None):
    """What a floor lies on. skip: (x0, x1, z) an opening round the middle."""
    y0, y1 = (y - .42, y - .075) if y < 1 else (H + .06, y - .02)
    for z0, z1 in ((-IN, -1.6), (1.6, IN)):
        k.box((a, y0, z0), (b, y1, z1), 'dark', .01)
    if skip:
        k.box((a, y0, -1.6), (skip[0], y1, 1.6), 'dark', .01)
        k.box((skip[1], y0, -1.6), (b, y1, 1.6), 'dark', .01)
    else:
        k.box((a, y0, -1.6), (b, y1, 1.6), 'dark', .01)


# ---- the hull of a room: light, in big pieces

def side_low(k, x, s, a, b, holes, inner='wall', cut=.3, frame=.30, rim='dark'):
    """The lower half of a room's own wall."""
    w = wall_in(k, s)
    pierced(k, w, a, b, 0, H, holes, .0, .13, inner, cut, rim)
    bands(k, w, a + .02, b - .02, -.10, 2.50, holes, .17, .46, 'white', cut)
    for h in holes:
        frame8(w, h, frame, .42, .60, 'white', cut)
    panes(x, w, holes, .28)
    knees(k, w, a, b)
    skirt(k, s, a, b)


def knees(k, w, a, b):
    """Between the two rows of windows: two long strips with a dark seam, a back behind every seam."""
    behind(k, w, a, b, 2.36, 2.70, .20)
    w.box(a + .02, b - .02, 2.53, 3.16, .17, .46, 'white', .05)
    behind(k, w, a, b, 3.06, 3.30, .38)
    w.box(a + .02, b - .02, 3.20, 3.84, .17, .46, 'white', .05)


def skirt(k, s, a, b):
    """The line of the line's colour, and the hull that turns in under it."""
    w = wall_in(k, s)
    w.box(a + .01, b - .01, -.35, -.13, .17, .50, 'orange', .03)
    c = k.slope((0, -1.02, s * 5.36), (0, -.37, s * 6.02), (1, 0, 0))
    n = max(1, round((b - a) / 3.4))
    for i in range(n):
        c.box(a + (b - a) * i / n + .02, a + (b - a) * (i + 1) / n - .02, .0, .93, .0, .20, 'slate', .04)


def side_up(k, x, s, a, b, holes, inner='wall', cut=.18, frame=.22, foot=True):
    """The upper half: it leans in over the head and ends in the roof's edge."""
    u = lean_in(k, s)
    if foot:
        w = wall_in(k, s, KNEE[0])
        w.box(a, b, UP, KNEE[1] + .02, .0, .30, inner, .02)
        # The knee: two dark sheets, one on each side of the bend.
        behind(k, wall_in(k, s), a, b, KNEE[1] - .15, KNEE[1] + .13, .30)
        behind(k, u, a, b, -.30, .06, .24)
    pierced(k, u, a, b, .0, SLANT, holes, .0, .13, inner, cut, 'dark')
    bands(k, u, a + .02, b - .02, -.26, SLANT + .10, holes, .17, .45, 'white', cut)
    for h in holes:
        frame8(u, h, frame, .42, .56, 'white', cut)
    panes(x, u, holes, .28)
    u.box(a + .02, b - .02, SLANT + .13, SLANT + .36, .05, .50, 'white', .07)
    behind(k, u, a, b, SLANT - .06, SLANT + .22, .19)


def roof(k, a, b, r):
    """Over the upper rooms: low boxes on both sides of the rail."""
    k.box((a, TOP + .10, -4.50), (b, TOP + .36, 4.50), 'slate', .05)
    for s in (-1, 1):
        t = a + .5
        while t < b - 1.4:
            l = min(r.choice((1.6, 2.4, 3.2)), b - .5 - t)
            h = r.choice((.28, .42, .55))
            z0, z1 = sorted((s * 2.5, s * r.choice((3.6, 3.9))))
            k.box((t, TOP + .34, z0), (t + l, TOP + .36 + h, z1), ('white', 'slate', 'dark')[round(l * 5) % 3], .07)
            t += l + r.choice((.3, .5, .9))


def machines(k, a, b, r, glass=None):
    """Under a room: two beams the whole train hangs its rooms on, tanks, pipes, radiators. Set back, so the hull throws a shadow on it.
    glass: (x0, x1) where nothing may stand, one looks down through it."""
    for s in (-1, 1):
        z0, z1 = sorted((s * 2.70, s * 3.25))
        k.box((a, -1.95, z0), (b, -.42, z1), 'slate', .08)
        t, i = a + .25, r.randrange(3)
        while t < b - 1.2:
            l = min((2.7, 1.9, 2.3)[i % 3], b - .25 - t)
            if i % 3 == 0:
                k.tube((t + .1, -1.38, s * 4.15), (t + l - .1, -1.38, s * 4.15), .50, 'steel', n=22)
                for q in (t + .35, t + l - .35):
                    k.tube((q - .06, -1.38, s * 4.15), (q + .06, -1.38, s * 4.15), .53, 'dark', n=22)
            elif i % 3 == 1:
                k.box((t, -1.95, min(s * 3.4, s * 4.95)), (t + l, -.80, max(s * 3.4, s * 4.95)), 'slate', .10)
                W = Outside(wall_in(k, s, 4.95))
                k.louvre(W, t + .18, t + l - .18, -1.78, -.98, d=-.05, deep=.10, pitch=.16, rim='dark')
            else:
                k.box((t, -1.85, min(s * 3.4, s * 4.80)), (t + l, -.85, max(s * 3.4, s * 4.80)), 'dark', .12)
                for j in range(3):
                    q = t + l * (j + .5) / 3
                    k.box((q - l * .13, -1.65, min(s * 4.78, s * 4.88)), (q + l * .13, -1.05, max(s * 4.78, s * 4.88)), 'slate', .04)
            t += l + .16
            i += 1
        for y, z, q, m in ((-.72, 5.02, .09, 'rust'), (-.92, 5.05, .05, 'steel'), (-2.06, 3.7, .10, 'rust')):
            k.tube((a - .1, y, s * z), (b + .1, y, s * z), q, m, n=10, caps=False)
        k.box((a + .6, -.52, min(s * 5.05, s * 5.25)), (b - .6, -.46, max(s * 5.05, s * 5.25)), 'dark', 0)
    if glass is None:
        k.box((a, -1.7, -2.70), (b, -.42, 2.70), 'dark', .05)
        for z in (-1.8, -.9, 0, .9, 1.8):
            k.tube((a, -1.82, z), (b, -1.82, z), .14 if abs(z) < 1 else .10, 'slate', n=11, caps=False)
    else:
        for p, q in ((a, glass[0]), (glass[1], b)):
            k.box((p, -1.7, -2.70), (q, -.42, 2.70), 'dark', .05)
        for z0, z1 in ((-2.72, -1.62), (1.62, 2.72)):
            k.box((glass[0], -1.7, z0), (glass[1], -.42, z1), 'dark', .05)


# ---- a gate: doors, stairs, wheels, freight

def way_through(k, x, c, e, low, high):
    """The wall between a gate and a room, in the gate's own length. low, high: the names over its openings (None: no way there)."""
    X0, X1 = c + e * G, c + e * (G - PART)
    for X, f in ((X1, e), (X0, -e)):
        # Two faces: from the gate one looks along e, from the room against it. out = away from who looks.
        w = wall_at(k, (X, 0, 0), (0, 0, 1), (f, 0, 0))
        mat = 'pale' if f == e else 'wall'
        holes = [(-OPEN[1], -OPEN[0], 0, 2.12), (OPEN[0], OPEN[1], 0, 2.12)] + ([(-1.25, 1.25, .98, 2.02)] if low else [])
        pierced(k, w, -IN, IN, 0, H, holes, .0, PART / 2, mat, .26, 'dark', (-.03, .06))
        if f == e:
            for h in holes[:2]:
                m = (h[0] + h[1]) / 2
                w.box(m - .95, m + .95, 2.17, 2.41, -.07, .02, 'soot', .015)
                light_word(k, w, m, 2.215, .14, low or '', 'warm', -.078)
                w.box(h[0] + .2, h[1] - .2, 2.095, 2.115, .04, .10, 'warm', 0)
            panes(x, w, holes[2:], PART / 2)
        top = TOP + (.0 if high != 'ЗАЛ' or f == e else .0)
        up = [(-1.05, 1.05, UP, UP + 2.02)] if high else []
        pierced(k, w, -IN if f == e else -KNEE[0], IN if f == e else KNEE[0], UP, top, up, .0, PART / 2, mat, .24, 'dark', (-.03, .06))
        if f == e and high:
            w.box(-.95, .95, UP + 2.06, UP + 2.27, -.07, .02, 'soot', .015)
            light_word(k, w, 0, UP + 2.095, .13, high, 'warm', -.078)
    x0, x1 = sorted((X0, X1))
    k.box((x0, H, -IN), (x1, UP, IN), 'dark', .02)


def block(k, x, c, kind):
    """The stairs' block in the middle of a gate: two flights side by side; its long faces look at the doors and are different in every gate."""
    a, b = c - 2.9, c + 2.9
    for (x0, x1, to, z0, z1) in ((a + .05, c + 1.45, '+x', .06, 1.24), (c - 1.45, b - .05, '-x', -1.24, -.06)):
        k.flight((x0, 0, z0, x1, UP, z1), to, 15, lit='cold')
        up = 1 if to == '+x' else -1
        for z in (z0 + .06, z1 - .06):
            p, q = ((x0, 0, z), (x1, UP, z)) if up > 0 else ((x1, 0, z), (x0, UP, z))
            k.bar(np.array(p) + (0, .95, 0), np.array(q) + (0, .95, 0), .05, .05, 'steel', cut=.012)
        k.area(((x0 + x1) / 2, 2.6, (z0 + z1) / 2), (0, -1, 0), 3.4, .8, WARMW, 12)
        # Past the top of a flight the block is a store under the landing.
        p, q = (c + 1.5, b) if up > 0 else (a, c - 1.5)
        k.box((p, 0, z0), (q, H, z1), 'dark', .02)
    k.box((a + .1, 0, -.04), (b - .1, UP + .02, .04), 'slate', .01)
    for e, t in ((-1, a), (1, b)):
        w = wall_at(k, (t, 0, 0), (0, 0, 1), (-e, 0, 0))
        w.box(-CB, CB, 2.12, H, -.02, .16, 'dark', .02)
        near = 1 if e < 0 else -1                               # on this half the flight goes up
        p, q = sorted((near * .06, near * 1.26))
        light_word(k, w, (p + q) / 2, 2.20, .13, 'НАВЕРХ', 'cyan', -.03)
        p, q = sorted((-near * .06, -near * 1.26))
        w.box(p, q, 0, 2.10, -.02, .02, 'slate', .02)
        w.box(p + .10, q - .10, .10, 2.0, -.045, .0, 'pale', .03)
        w.box((p + q) / 2 - .2, (p + q) / 2 + .2, 1.0, 1.05, -.075, -.03, 'steel', .008)
        for z in (-CB, 0, CB):
            w.box(z - .06, z + .06, 0, H, -.05, .16, 'dark', .02)
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * CB), (1, 0, 0), (0, 0, -s))
        w.box(a, b, 0, H, .0, .06, 'slate', .01)
        w.box(a, b, 0, .16, -.05, .02, 'dark', .015)
        w.box(a, b, 2.20, H, -.05, .02, 'dark', .02)
        w.box(a + .2, b - .2, 2.165, 2.20, -.10, -.02, 'warm', 0)
        k.area(w.p(c, 2.15, -.12), (0, -1, s * .12), 5.2, .08, WARMW, 3.2)
        KINDS[kind](k, w, c, s)


def b_post(k, w, c, s):
    """The city's post: whoever waits at the door takes a parcel."""
    n, m, W, Y0, Y1 = 9, 5, .50, .22, 2.10
    for i in range(n):
        for j in range(m):
            t, y, dy = c - 2.25 + W * i, Y0 + (Y1 - Y0) * j / m, (Y1 - Y0) / m
            if (i, j) in ((4, 2), (4, 3)):
                continue
            if (i, j) in ((2, 3), (6, 1), (7, 3)):
                w.box(t + .02, t + W - .02, y + .02, y + dy - .02, -.035, -.02, 'warm', 0)
                w.box(t + .08, t + W - .12, y + .02, y + dy * .62, -.16, -.03, k.r.choice(('sand', 'rust', 'teal')), .015)
                w.box(t - .01, t + .01, y + .02, y + dy - .02, -.44, -.04, 'teal', .005)
                continue
            w.box(t + .010, t + W - .010, y + .010, y + dy - .010, -.12, .0, 'teal' if (i * 7 + j * 3) % 8 else 'pale', .014)
            w.box(t + W - .11, t + W - .06, y + dy * .42, y + dy * .58, -.135, -.12, 'steel', .003)
            if (i * 5 + j * 7) % 7 == 0:
                w.box(t + .06, t + .10, y + dy - .09, y + dy - .06, -.128, -.12, 'amber', 0)
    w.box(c - .24, c + .24, .99, 1.70, -.14, .0, 'dark', .03)
    w.box(c - .19, c + .19, 1.20, 1.64, -.152, -.135, 'cyan', 0)
    w.box(c - .15, c + .15, 1.06, 1.11, -.152, -.135, 'amber', 0)
    light_word(k, w, c, 2.26, .13, 'ПОЧТА', 'cyan', -.06)


def b_map(k, w, c, s):
    """The map of both rings, as long as the block; under it a rest to lean on."""
    w.box(c - 2.6, c + 2.6, 1.06, 2.08, -.06, .0, 'soot', .02)
    R = w.right
    for j, (mat, u0, u1, v) in enumerate((('orange', -2.35, 2.35, .60), ('cyan', -1.5, 1.9, .30))):
        y0 = 1.57 - v * .62
        y1 = y0 + v * 1.24
        P = [(c + u0 + v, y0), (c + u0, (y0 + y1) / 2), (c + u0 + v, y1), (c + u1 - v, y1), (c + u1, (y0 + y1) / 2), (c + u1 - v, y0), (c + u0 + v, y0)]
        for A, B in zip(P, P[1:]):
            w.slab(A, B, .045, -.075, -.055, mat, 0, more=.01)
        n = 9 if not j else 6
        for i in range(n):
            f = i / n * (len(P) - 1)
            A, B = np.array(P[int(f)]), np.array(P[int(f) + 1])
            t, y = A + (B - A) * (f - int(f))
            w.box(t - .05, t + .05, y - .05, y + .05, -.085, -.055, 'warm' if i != 2 else 'green', 0)
    k.word(w, c - R * .2, 1.50, .13, 'ВЫ ЗДЕСЬ', 'ink', -.066)
    w.box(c - 2.5, c + 2.5, .72, .94, -.12, .0, 'rubber', .04)
    w.box(c - 2.5, c + 2.5, .20, .62, -.05, .0, 'pale', .03)
    light_word(k, w, c, 2.26, .13, 'КОЛЬЦО 1 · КОЛЬЦО 2', 'warm', -.06)


def b_works(k, w, c, s):
    """The gate's machine: the drive of the ring of boxes, gauges, pipes behind a mesh."""
    w.box(c - 2.55, c + 2.55, .22, 2.10, -.02, .0, 'dark', .02)
    for t, m in ((c - 1.75, 'orange'), (c + 1.75, 'orange')):
        k.wheel(w.p(t, 1.18, -.13), 'z', .62, wide=.16, mat=m, spokes=6, n=26)
        w.box(t - .74, t + .74, .30, .42, -.24, .0, 'slate', .02)
    w.box(c - .85, c + .85, .34, 2.02, -.24, .0, 'slate', .05)
    w.box(c - .70, c + .70, 1.30, 1.90, -.262, -.23, 'soot', .02)
    for i, (l, m) in enumerate(((1.1, 'amber'), (.7, 'cyan'), (.95, 'amber'))):
        w.box(c - .60, c - .60 + l, 1.74 - i * .15, 1.79 - i * .15, -.275, -.255, m, 0)
    for i in range(4):
        w.tube((c - .52 + i * .35, 1.02, -.24), (c - .52 + i * .35, 1.02, -.30), .10, 'steel', n=16)
        w.tube((c - .52 + i * .35, 1.02, -.30), (c - .52 + i * .35, 1.02, -.306), .08, 'ink', n=16)
    k.louvre(w, c - .70, c + .70, .44, .84, d=-.27, deep=.06, pitch=.10, rim='dark')
    for y, r, m in ((.52, .055, 'rust'), (1.98, .045, 'steel')):
        for p, q in ((c - 2.5, c - .85), (c + .85, c + 2.5)):
            w.tube((p, y, -.13), (q, y, -.13), r, m, n=11, caps=False)
    k.netting(w, c - 2.5, c - .9, .45, 2.05, -.30, 3)
    k.netting(w, c + .9, c + 2.5, .45, 2.05, -.30, 3)
    light_word(k, w, c, 2.26, .13, 'МАШИНА ТРЮМА', 'warm', -.06)


KINDS = {'post': b_post, 'map': b_map, 'works': b_works}


def gate_low(k, x, c, no, kind):
    """The main deck of a gate: light, wide, nothing in the way of who gets off; a window in the floor over the box that goes to this station."""
    f = k.ground(0)
    xs = [c - G, c - 3.15, c - DC, c - .75, c + .75, c + DC, c + 3.15, c + G]
    k.plates([c - G, c - 2.9], [-3.0, -1.0, 1.0, 3.0])
    k.plates([c + 2.9, c + G], [-3.0, -1.0, 1.0, 3.0])
    slab(k, c - G, c + G, 0, (c - 2.9, c + 2.9))
    for s in (-1, 1):
        k.plates([c - 2.9, c - 1.45, c, c + 1.45, c + 2.9], sorted((s * CB, s * 3.0)))
        for p, q in zip(xs, xs[1:]):
            if q - p > 1.45:
                # The window: a frame, thick glass, the box under it.
                z0, z1 = sorted((s * 4.9, s * IN))
                k.plates([p, q], [z0, z1])
                for a, b2 in ((p, p + .09), (q - .09, q)):
                    k.box((a, -.07, min(s * 3.0, s * 4.9)), (b2, .006, max(s * 3.0, s * 4.9)), 'steel', .006)
                for z in (3.04, 4.86, 3.95):
                    k.box((p, -.07, s * z - .045), (q, .006, s * z + .045), 'steel', .006)
                x.pane((p, .001, s * 3.0), (q, .001, s * 3.0), (q, .001, s * 4.9), (p, .001, s * 4.9))
                continue
            k.plates([p, q], sorted((s * 3.0, s * 4.3)))
            k.plates([p, q], sorted((s * 4.3, s * IN)), mat='plate')
        g = k.ground(0, '-z' if s < 0 else '+z')
        S = 1 if s < 0 else -1
        for e in (-1, 1):
            m = c + e * DC
            for u in (-1, 1):
                z0, z1 = sorted((s * 3.2, s * 5.55))
                k.box((m + u * (DW + .02) - .03, -.02, z0), (m + u * (DW + .02) + .03, .004, z1), 'orange', .002)
            for j in range(3):
                k.chevron(g, S * m, 4.55 + j * .30, .26, 'ink')
    # Its side walls: two wide doors, a post with the button and the eye that counts free places.
    for s in (-1, 1):
        w = wall_in(k, s)
        holes = [(c + e * DC - DW, c + e * DC + DW, 0, DH) for e in (-1, 1)]
        pierced(k, w, c - G + PART, c + G - PART, 0, H, holes, .0, .13, 'pale', .22, 'dark')
        for e in (-1, 1):
            m = c + e * DC
            w.box(m - 1.1, m + 1.1, 2.17, 2.20, -.05, .02, 'cold', 0)
            light_word(k, w, m, 2.25, .12, 'ВЫХОД' if e * s > 0 else 'СТУПЕНИ', 'warm' if e * s > 0 else 'amber', -.02)
            for t in (c + e * 3.42,):
                w.box(t - .10, t + .10, .0, 2.12, -.10, .02, 'dark', .02)
                w.box(t - .03, t + .03, .4, 1.9, -.112, -.095, 'warm', 0)
        w.box(c - .20, c + .20, .90, 1.95, -.05, .02, 'dark', .02)
        w.box(c - .12, c + .12, 1.02, 1.26, -.075, -.045, 'orange', .02)
        w.box(c - .06, c + .06, 1.08, 1.20, -.088, -.07, 'green', 0)
        w.box(c - .13, c + .13, 1.50, 1.82, -.062, -.045, 'cyan', 0)
        for e in (-1, 1):
            # Poles between the two streams, a loop to hold.
            p = c + e * .42
            k.tube((p, 0, s * 4.98), (p, H, s * 4.98), .022, 'orange', n=10)
            p = c + e * 3.3
            k.tube((p, 0, s * 4.6), (p, H, s * 4.6), .022, 'orange', n=10)
    # The ceiling: bright, one ring of light round the block.
    for s in (-1, 1):
        for p, q in zip((c - 3.72, c - 1.9, c, c + 1.9), (c - 1.9, c, c + 1.9, c + 3.72)):
            k.box((p + .01, H - .03, min(s * 3.02, s * 5.6)), (q - .01, H + .04, max(s * 3.02, s * 5.6)), 'pale', .015)
        k.box((c - 3.72, H - .02, min(s * 1.34, s * 2.55)), (c + 3.72, H + .05, max(s * 1.34, s * 2.55)), 'pale', .015)
        k.box((c - 3.6, H + .06, min(s * 2.5, s * 3.1)), (c + 3.6, H + .10, max(s * 2.5, s * 3.1)), 'soot', 0)
        for z, r, m in ((2.65, .05, 'rust'), (2.80, .035, 'steel'), (2.93, .045, 'rust')):
            k.tube((c - 3.7, H + .02, s * z), (c + 3.7, H + .02, s * z), r, m, n=9, caps=False)
        k.box((c - 3.4, H - .05, s * 2.0 - .07), (c + 3.4, H - .015, s * 2.0 + .07), 'cold', 0)
        k.area((c, H - .07, s * 2.0), (0, -1, 0), 6.6, .14, 0xe6eef2, 9)
        for e in (-1, 1):
            lamp(k, c + e * DC, H - .03, s * 4.2, 1.5, .5, 'cold', 0xe6eef2, 14, floor=0)
        k.area((c, 1.4, s * 3.6), (0, 1, 0), 6, 3, 0xffe6c8, 3.4)
    for e in (-1, 1):
        k.box((c + e * 2.92 if e > 0 else c - 3.72, H - .02, -1.34), (c + 3.72 if e > 0 else c - 2.92, H + .05, 1.34), 'pale', .015)
        lamp(k, c + e * 3.35, H - .02, 0, 1.6, .3, 'warm', GOLD, 6, 'z', 0)
    x.man(c - .2, 3.45, 2.6, 'tablet') if kind == 'map' else None


def gate_up(k, x, c, no):
    """The upper deck of a gate: the landing round the two flights, a door to the galleries of the stations that have one."""
    a, b = c - 2.9, c + 2.9
    skip = [(a, .0, c + 1.45, CB), (c - 1.45, -CB, b, .0)]
    k.plates([c - G, a, c - 1.45, c + 1.45, b, c + G], [-CB, 0, CB], y=UP, skip=skip, deep=.2)
    for s in (-1, 1):
        k.plates([c - G, c - 2.4, c - UDW, c + UDW, c + 2.4, c + G], sorted((s * CB, s * 3.3)), y=UP, deep=.2)
        k.plates([c - G, c - UDW, c + UDW, c + G], sorted((s * 3.3, s * IN)), y=UP, mat='plate', deep=.2)
    slab(k, c - G, c + G, UP, (a, b))
    for p, q in (((a, UP, CB), (c + 1.45, UP, CB)), ((c - 1.45, UP, -CB), (b, UP, -CB)), ((a, UP, .02), (a, UP, CB)), ((b, UP, -.02), (b, UP, -CB)), ((c - 1.45, UP, -.02), (c + 1.45, UP, .02)), ((a, UP, 0), (c - 1.45, UP, 0)), ((c + 1.45, UP, 0), (b, UP, 0))):
        k.rail(p, q, 'panel', top='steel', step=1.45)
    for s in (-1, 1):
        w = wall_in(k, s, IN, UP)
        slots = [(c + e * 2.75 - .45, c + e * 2.75 + .45, .75, 1.98) for e in (-1, 1)]
        pierced(k, w, c - G + PART, c + G - PART, 0, TOP - UP + .05, [(c - UDW, c + UDW, 0, UDH)] + slots, .0, .13, 'pale', .2, 'dark')
        panes(x, w, slots, .28)
        w.box(c - .9, c + .9, UDH + .04, UDH + .07, -.05, .02, 'cold', 0)
        for e in (-1, 1):
            p, q = sorted((c + e * 1.75, c + e * 3.65))
            seat_row(k, s * IN, -s, p, q, 4, y=UP, mat='orange')
            w.box(p, q, 2.02, 2.05, -.36, .0, 'dark', .01)
            for j in range(3):
                t = p + .05 + j * .62
                w.box(t, t + k.r.uniform(.34, .54), 2.05, 2.05 + k.r.uniform(.12, .2), -.33, -.05, k.r.choice(CASES), .03)
        for e in (-1, 1):
            lamp(k, c + e * 2.4, TOP - .02, s * 3.6, 1.6, .4, 'warm', GOLD, 9, floor=UP)
        lamp(k, c, TOP - .02, s * 4.5, 1.6, .4, 'cold', 0xe6eef2, 8, floor=UP)
        k.area((c, UP + 1.2, s * 3.4), (0, 1, 0), 6, 3, 0xffe6c8, 2.4)
        for p, q in ((c - 3.72, c - 1.25), (c - 1.23, c + 1.23), (c + 1.25, c + 3.72)):
            k.box((p, TOP - .01, min(s * 1.5, s * 5.6)), (q, TOP + .06, max(s * 1.5, s * 5.6)), 'pale', .015)
    # The wheels' housing hangs into the middle of the ceiling: one hears it here.
    k.box((c - 2.7, TOP - .22, -1.45), (c + 2.7, TOP + .08, 1.45), 'slate', .08)
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * 1.46), (1, 0, 0), (0, 0, -s))
        w.box(c - 2.5, c + 2.5, TOP - .17, TOP - .12, -.02, .02, 'warm', 0)
    k.area((c, TOP - .25, 0), (0, -1, 0), 5, 2, GOLD, 8)


def gate_out(k, c, no, to, left):
    """The dark portal: two pillars from the belly to the rail, two wide doors, the board, the upper door, the freight hatch under them."""
    D = GO - IN
    for s in (-1, 1):
        w = wall_in(k, s)
        W = Outside(w)
        for e in (-1, 1):
            p, q = sorted((c + e * 3.24, c + e * G))
            m = (p + q) / 2
            w.box(p, q, -1.05, 5.25, .13, D, 'slate', .16)
            k.bar((m, -.95, s * (GO - .45)), (m, -2.42, s * (GO - 1.05)), q - p, .90, 'slate', up=(0, .38, s * .92), cut=.14, more=.12)
            k.bar((m, 5.15, s * (GO - .45)), (m, 6.62, s * 4.75), q - p, .90, 'slate', up=(0, .76, s * .64), cut=.14, more=.14)
            # A line of light down the pillar's inner edge: the gate is found from the other bank by it.
            t = c + e * 3.20
            w.box(t - .025, t + .025, -.7, 4.9, D - .30, D - .10, 'cold', 0)
            # Beside the upper door the wall is recessed: a slot window, a panel under it.
            u, v = sorted((c + e * 1.34, c + e * 3.22))
            m2 = c + e * 2.75
            pierced(k, w, u, v, UP - .02, 5.22, [(m2 - .45, m2 + .45, UP + .75, UP + 1.98)], .15, .52, 'slate', .16)
        w.box(c - .33, c + .33, -.02, 2.20, .13, D - .10, 'slate', .08)
        W.box(c - .15, c + .15, 1.02, 1.30, -D + .06, -D + .12, 'orange', .02)
        W.box(c - .07, c + .07, 1.09, 1.22, -D + .045, -D + .07, 'green', 0)
        W.box(c - .16, c + .16, 1.46, 1.84, -D + .07, -D + .12, 'cyan', 0)
        # Door heads and sill.
        w.box(c - 3.22, c + 3.22, DH, 2.24, .13, D - .06, 'dark', .02)
        for e in (-1, 1):
            w.box(c + e * DC - 1.2, c + e * DC + 1.2, DH - .035, DH, .34, .56, 'cold', 0)
            for u in (-1, 1):
                t = c + e * DC + u * (DW + .03)
                w.box(t - .035, t + .035, 0, DH, .30, D - .16, 'dark', .012)
        w.box(c - 3.22, c + 3.22, -.36, -.02, .13, D + .02, 'dark', .04)
        w.box(c - 3.2, c + 3.2, -.10, -.03, D - .02, D + .035, 'steel', .012)
        # The board: the line, where to, the number of the gate.
        w.box(c - 3.22, c + 3.22, 2.24, UP, .13, D - .02, 'dark', .05)
        W.box(c - 3.05, c + 3.05, 2.32, 2.88, -D - .02, -D + .10, 'soot', .02)
        R = W.right
        k.word(W, c - R * 1.15, 2.44, .32, to, 'warm', -D - .028)
        k.word(W, c + R * 2.72, 2.42, .37, str(no), 'amber', -D - .028)
        # The upper door's portal.
        w.box(c - 1.36, c + 1.36, UP + UDH, 5.24, .13, .70, 'slate', .05)
        for e in (-1, 1):
            w.box(c + e * 1.28 - .09, c + e * 1.28 + .09, UP, UP + UDH + .02, .13, .70, 'dark', .03)
        w.box(c - 1.0, c + 1.0, UP + UDH - .03, UP + UDH, .34, .54, 'cold', 0)
        # The head: a leaning plate with the wheels' louvre.
        h = k.slope((0, 5.22, s * (IN + .56)), (0, 6.70, s * 4.62), (1, 0, 0))
        L = math.hypot(1.48, IN + .56 - 4.62)
        h.box(c - 3.26, c + 3.26, .0, L, .0, .22, 'slate', .05)
        k.louvre(Outside(h), c - 2.7, c + 2.7, .55, 1.45, d=-.26, deep=.12, pitch=.18, rim='dark')
        # The housing beside the rail.
        z0, z1 = sorted((s * 2.12, s * 4.85))
        k.box((c - 3.7, 6.35, z0), (c + 3.7, 7.05, z1), 'slate', .22)
        z0, z1 = sorted((s * 2.2, s * 3.9))
        k.box((c - 2.6, 6.9, z0), (c + 2.6, 7.42, z1), 'dark', .16)
        for e in (-1, 1):
            k.box((c + e * 3.3 - .16, 7.02, s * 4.2 - .08), (c + e * 3.3 + .16, 7.12, s * 4.2 + .08), 'amber', 0)
        hatch_out(k, c, s, no)
    for e in (-1, 1):
        # The gate's flanks: what one sees of it past the rooms.
        w = wall_at(k, (c + e * G, 0, 0), (0, 0, 1), (-e, 0, 0))
        for z0, z1, y0, y1 in ((-5.35, 5.35, -2.42, -.44), (-4.9, 4.9, TOP + .12, 6.65)):
            w.box(z0, z1, y0, y1, .02, .25, 'slate', .05)
        k.box((c + e * (G - .25) - .02, 5.2, 4.4), (c + e * (G - .25) + .02, 6.3, 6.0), 'slate', 0)
    bogie(k, c)


def hatch_out(k, c, s, no):
    """The freight hatch: a striped lintel, green lamps of the lock, an opening as wide as a box."""
    D = GO - IN - .30
    w = wall_in(k, s)
    W = Outside(w)
    w.box(c - 1.62, c + 1.62, -.92, -.38, .0, D, 'dark', .05)
    W.box(c - 1.42, c + 1.42, -.86, -.62, -D - .03, -D + .05, 'hazard', .02)
    for e in (-1, 1):
        t = c + e * 1.50
        w.box(t - .14, t + .14, -2.42, -.90, -.5, D, 'dark', .04)
        W.box(t - .045, t + .045, -2.15, -1.05, -D - .02, -D + .02, 'green', 0)
        u, v = sorted((c + e * 1.66, c + e * 3.22))
        w.box(u, v, -2.42, -.38, -.2, D - .22, 'slate', .06)
        k.louvre(W, u + .22, v - .22, -1.35, -.70, d=-D + .17, deep=.09, pitch=.14, rim='dark')
        w.box(u + .22, v - .22, -2.22, -1.50, D - .24, D - .14, 'slate', .04)
        w.box((u + v) / 2 - .2, (u + v) / 2 + .2, -1.92, -1.86, D - .15, D - .08, 'steel', .01)
    w.box(c - 1.62, c + 1.62, -2.60, -2.38, -.6, D + .10, 'dark', .04)


def citybox(k, px, pz, mat, no, to, y0=BY + .04, half=1.23, faces=(-1, 1)):
    """A box of the city, 2.5 x 2.5 x 1.25 m, 4 SCU: cast corners, ribs, its number and where it goes, on its sides and its lid."""
    y1 = y0 + 1.22
    k.box((px - half + .05, y0 + .04, pz - half + .05), (px + half - .05, y1 - .04, pz + half - .05), mat, .03)
    for a in (-1, 1):
        for b in (-1, 1):
            cx, cz = px + a * (half - .09), pz + b * (half - .09)
            k.box((cx - .09, y0, cz - .09), (cx + .09, y1, cz + .09), 'dark', .02)
            for y in (y0 - .005, y1 - .15):
                k.box((cx - .11, y, cz - .11), (cx + .11, y + .155, cz + .11), 'steel', .02)
        k.box((px - half, y1 - .09, pz + a * (half - .06) - .06), (px + half, y1, pz + a * (half - .06) + .06), 'dark', .015)
        k.box((px - half, y0, pz + a * (half - .06) - .06), (px + half, y0 + .09, pz + a * (half - .06) + .06), 'dark', .015)
        k.box((px + a * (half - .06) - .06, y1 - .09, pz - half), (px + a * (half - .06) + .06, y1, pz + half), 'dark', .015)
    for s in faces:
        W = Outside(wall_at(k, (0, 0, pz + s * (half - .05)), (1, 0, 0), (0, 0, s)))
        for i in range(7):
            t = px - .87 + i * .29
            if abs(t - px) > .66:
                W.box(t - .07, t + .07, y0 + .14, y1 - .14, -.05, .02, mat, .015)
        k.word(W, px, y0 + .56, .34, str(no), 'ink', -.006)
        k.word(W, px, y0 + .24, .19, to, 'ink', -.006)
    g = k.ground(y1 - .035, '-z' if pz <= 0 else '+z')
    S = 1 if pz <= 0 else -1
    k.word(g, S * px, -S * pz - .02, .50, str(no), 'ink', -.006)
    k.word(g, S * px, -S * pz - .46, .24, to, 'ink', -.006)


def hold(k, x, c, load, out):
    """Under a gate: six places of a ring, one always free; on both sides a way to the hatch. load: what stands on the places, out: the box at the hatch."""
    f = BY
    k.box((c - G + .25, f - .30, -5.3), (c + G - .25, f - .06, 5.3), 'dark', .03)
    for e in (-1, 1):
        w = wall_at(k, (c + e * (G - .25), 0, 0), (0, 0, 1), (e, 0, 0))
        w.box(-5.3, 5.3, f - .1, -.42, -.02, .02, 'wall', .01)
        for z0, z1 in ((-2.6, -.1), (.1, 2.6)):
            w.box(z0, z1, -.62, -.55, -.10, .0, 'warm', 0)
            k.area(w.p((z0 + z1) / 2, -.66, -.14), (-e, -.6, 0), 2.3, .1, WARMW, 14)
    # The ring: two lanes along the train, two across at its ends; rollers, side beams, the drive's chain.
    for z in (-2.60, 0, 2.60):
        k.box((c - 3.75, f - .06, z - .05), (c + 3.75, f + .10, z + .05), 'orange' if z else 'dark', .015)
    for i in range(24):
        t = c - 3.68 + i * .32
        for z in (-1.28, 1.28):
            k.tube((t, f - .03, z - 1.2), (t, f - .03, z + 1.2), .055, 'steel', n=8, caps=False)
    for s in (-1, 1):
        for j in range(9):
            z = s * (2.82 + j * .33)
            k.tube((c - 1.2, f - .03, z), (c + 1.2, f - .03, z), .055, 'steel', n=8, caps=False)
        for e in (-1, 1):
            z0, z1 = sorted((s * 2.7, s * 5.6))
            k.box((c + e * 1.32 - .05, f - .06, z0), (c + e * 1.32 + .05, f + .16, z1), 'orange', .015)
            # Beside the way out: the drive of the ring and the battery of the lock, their lamps.
            u, v = sorted((c + e * 1.55, c + e * 3.6))
            k.box((u, f, min(s * 3.0, s * 5.2)), (v, -.60, max(s * 3.0, s * 5.2)), 'slate', .06)
            k.box((c + e * 1.52 - .02, -1.1, min(s * 3.3, s * 5.0)), (c + e * 1.52 + .02, -1.02, max(s * 3.3, s * 5.0)), 'green' if s * e > 0 else 'amber', 0)
        k.box((c - 1.0, -.52, s * 4.2 - .09), (c + 1.0, -.46, s * 4.2 + .09), 'cold', 0)
        k.area((c, -.55, s * 4.2), (0, -1, 0), 2.0, .2, 0xd6ecff, 26)
        k.area((c, -.62, s * 5.3), (0, -1, -s * .5), 2.2, .12, WARMW, 16)
    for (dx, dz), q in zip(RING, load):
        if q:
            citybox(k, c + dx, dz, *q)
        else:
            # The free place: its number on the rollers' bed.
            g = k.ground(f + .03, '-z')
            k.box((c + dx - .55, f + .0, dz - .30), (c + dx + .55, f + .028, dz + .30), 'dark', .01)
            k.word(g, c + dx, -dz - .16, .30, 'ПУСТО', 'amber', -.004)
    for s, q in out.items():
        citybox(k, c, s * 4.42, *q)


def leaves(k, x, s):
    """The leaves of one side's doors, shut: a room of their own, so the page may open that side at a stop. Glass from the knee up, a soft band across it."""
    w = wall_in(k, s)
    W = Outside(w)
    for c in GATES:
        for m, half, y0, high in ((c - DC, DW, 0, DH), (c + DC, DW, 0, DH), (c, UDW, UP, UDH)):
            for e in (-1, 1):
                p, q = sorted((m + e * .012, m + e * (half - .02)))
                pierced(k, w, p, q, y0 + .02, y0 + high - .03, [(p + .11, q - .11, y0 + .34, y0 + high - .16)], .22, .31, 'slate', .13, 'dark', (-.012, .02))
                for v in (w, W):
                    d = .205 if v is w else -.325
                    v.box(p + .09, q - .09, y0 + .98, y0 + 1.06, d, d + .02, 'orange', .006)
                x.pane(w.p(p + .11, y0 + .34, .26), w.p(q - .11, y0 + .34, .26), w.p(q - .11, y0 + high - .16, .26), w.p(p + .11, y0 + high - .16, .26), room='shut+' if s > 0 else 'shut-')


# ---- the rooms

def floor_of(k, a, b, bands, y=0.0, step=2.5):
    """Plates in lengths of about `step`; bands: (z0, z1, material) of one half, both halves alike."""
    n = max(1, round((b - a) / step))
    xs = [a + (b - a) * i / n for i in range(n + 1)]
    for z0, z1, m in bands:
        for s in ((-1, 1) if z0 > 0 else (1,)):
            k.plates(xs, sorted((s * z0, s * z1)), y=y, mat=m, deep=.07 if y < 1 else .2)


def tea(k, x, a, b):
    """A bar in the middle, booths at one long window on both sides: people eat here while the ring goes round."""
    m = (a + b) / 2
    floor_of(k, a, b, [(-1.25, 1.25, 'plate'), (1.25, 4.02, 'plate'), (4.02, IN, 'wood')])
    slab(k, a, b, 0)
    hole = [(a + .72, b - .72, .82, 2.06)]
    for s in (-1, 1):
        side_low(k, x, s, a, b, hole, 'wood', .34, .32)
        w = wall_in(k, s)
        for t in (m - 1.44, m + 1.44):
            w.box(t - .05, t + .05, .82, 2.06, .20, .40, 'dark', .015)
        w.box(a + .5, b - .5, 2.09, 2.13, -.10, .0, 'warm', 0)
        k.area(w.p(m, 2.08, -.14), (0, -1, -s * .4), 9, .08, GOLD, 9)
        # Four booths: two benches with high backs, a table, a lamp low over it.
        for i in range(4):
            c = m - 3.45 + i * 2.30
            z0, z1 = sorted((s * 3.98, s * 5.56))
            k.box((c - .31, .73, z0), (c + .31, .775, z1), 'wood', .015)
            k.box((c - .33, .70, z0), (c + .33, .73, z1), 'dark', .01)
            k.box((c - .05, 0, s * 5.2 - .05), (c + .05, .71, s * 5.2 + .05), 'dark', .01)
            for e in (-1, 1):
                p, q = sorted((c + e * .46, c + e * .96))
                k.box((p, .10, z0), (q, .40, z1), 'dark', .03)
                k.box((p, .40, z0), (q, .49, z1), 'rust', .035)
                p, q = sorted((c + e * .93, c + e * 1.05))
                k.box((p, .30, z0), (q, 1.12, z1), 'rust', .035)
                k.box((c + e * 1.10 - .06, .0, z0), (c + e * 1.10 + .06, 1.18, z1), 'wood', .02)
            for dx, dz, r, h, mt in ((-.14, 4.42, .035, .09, 'white'), (.15, 4.95, .035, .09, 'orange'), (.02, 5.36, .05, .17, 'teal')):
                k.tube((c + dx, .775, s * dz), (c + dx, .775 + h, s * dz), r, mt, n=12, r2=r * 1.2)
            if i % 2 == (s > 0):
                k.tube((c - .12, .775, s * 4.72), (c - .12, .80, s * 4.72), .11, 'white', n=18)
                k.tube((c - .12, .80, s * 4.72), (c - .12, .825, s * 4.72), .085, 'orange', n=16)
            k.tube((c, 1.72, s * 5.0), (c, H, s * 5.0), .012, 'dark', n=6, caps=False)
            k.tube((c, 1.56, s * 5.0), (c, 1.72, s * 5.0), .16, 'dark', n=20, r2=.05)
            k.tube((c, 1.545, s * 5.0), (c, 1.56, s * 5.0), .135, 'warm', n=20)
            k.spot((c, 1.52, s * 5.0), (c, .7, s * 5.0), GOLD, 5, angle=140, soft=.9, radius=.12, air=.3)
            look = s * math.pi / 2
            if (i * 3 + (s > 0)) % 4 != 2:
                x.man(c - .72, s * (4.5 if i % 2 else 5.1), -math.pi / 2, 'sit')
            if (i * 5 + (s > 0) * 2) % 3 != 0:
                x.man(c + .72, s * (5.1 if i % 3 else 4.5), math.pi / 2, 'sit')
    # The bar: two counters, stools outside, two lanes for who works in it, the stove between them.
    A, B = m - 3.3, m + 2.0
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * 1.72), (1, 0, 0), (0, 0, -s))
        w.box(A, B, 0, 1.02, .06, .20, 'wood', .02)
        for i in range(11):
            t = A + (B - A) * (i + .5) / 11
            w.box(t - .20, t + .20, .22, .92, .03, .07, 'wood', .012)
        w.box(A - .05, B + .05, 1.02, 1.08, -.10, .52, 'dark', .015)
        w.box(A, B, .16, .20, .0, .06, 'warm', 0)
        k.area(w.p((A + B) / 2, .22, -.04), (0, -1, s * .4), 5, .06, GOLD, 2.4)
        for i in range(6):
            t = A + .45 + i * .88
            w.tube((t, 0, -.34), (t, .66, -.34), .028, 'steel', n=10)
            w.tube((t, .66, -.34), (t, .73, -.34), .17, 'rust', n=20)
            w.tube((t, 0, -.34), (t, .025, -.34), .17, 'steel', n=18)
            if (i * 5 + (s > 0) * 3) % 6 in (0, 1, 4):
                x.man(t, s * 2.05, 0 if s > 0 else math.pi, 'sit', None, .26)
            w.tube((t + .1, 1.08, .06), (t + .1, 1.17, .06), .036, ('white', 'teal', 'orange')[i % 3], n=12, r2=.045)
            if i % 2:
                w.tube((t - .2, 1.08, .12), (t - .2, 1.105, .12), .12, 'white', n=18)
                w.tube((t - .2, 1.105, .12), (t - .2, 1.15, .12), .07, 'orange', n=12, r2=.03)
        # Over the counter a low hood with the bill on its edge.
        w.box(A - .05, B + .05, 1.98, H, -.02, .30, 'dark', .03)
        w.box(A + .1, B - .1, 1.95, 1.98, .02, .20, 'warm', 0)
        k.area(w.p((A + B) / 2, 1.94, .1), (0, -1, 0), 5, .2, GOLD, 13)
        light_word(k, w, m - .65, 2.10, .20, 'ЧАЙ · ЛАПША · ПИРОГИ', 'amber', -.028)
    k.box((A + .3, 0, -.36), (B - .5, .92, .36), 'steel', .02)
    for i, (t, r, h, mt) in enumerate(((A + .75, .20, .30, 'steel'), (A + 1.35, .24, .16, 'dark'), (A + 2.0, .22, .34, 'steel'), (A + 2.7, .24, .14, 'dark'))):
        k.tube((t, .92, 0), (t, .92 + h, 0), r, mt, n=22)
        if h < .2:
            k.tube((t, .92 + h, 0), (t, .925 + h, 0), r * .85, 'orange', n=20)
    k.tube((B - 1.1, .92, 0), (B - 1.1, 1.62, 0), .19, 'brass', n=22)
    k.tube((B - 1.1, 1.62, 0), (B - 1.1, 1.74, 0), .19, 'steel', n=22, r2=.05)
    k.box((A + .3, 1.80, -.5), (B - .5, 2.02, .5), 'steel', .04)
    k.box((A + .5, 1.785, -.3), (B - .7, 1.80, .3), 'cold', 0)
    k.area(((A + B) / 2, 1.76, 0), (0, -1, 0), 4, .5, 0xe6eef2, 9)
    x.man(m - 1.9, .80, math.pi, 'stand')
    x.man(m + .5, -.80, 0, 'stand')
    # The end of the bar: a cold case with cakes, bottles over it.
    k.box((B + .35, 0, -1.55), (b - .35, .42, 1.55), 'dark', .02)
    for z in (-1.5, 1.5):
        k.box((B + .35, .42, z - .04), (b - .35, 1.95, z + .04), 'dark', .015)
    k.box((B + .35, 1.90, -1.55), (b - .35, 2.10, 1.55), 'wood', .02)
    for j in range(4):
        y = .46 + j * .36
        k.box((B + .40, y, -1.45), (b - .40, y + .02, 1.45), 'steel', .004)
        for i in range(11):
            z = -1.3 + i * .26
            for t in (B + .56, b - .56):
                if j < 2:
                    k.tube((t, y + .02, z), (t, y + .09, z), .085, k.r.choice(('sand', 'rust', 'white', 'orange')), n=12, r2=.06)
                else:
                    k.tube((t, y + .02, z), (t, y + .26, z), .042, k.r.choice(('teal', 'rust', 'pale', 'orange', 'brass')), n=9)
    k.box((B + .5, 1.87, -1.3), (b - .5, 1.90, 1.3), 'cold', 0)
    k.area(((B + b) / 2, 1.86, 0), (0, -1, 0), .8, 2.6, 0xd6ecff, 6)
    # The ceiling: boards of wood across, dark gaps, a warm line.
    n = 30
    for i in range(n):
        p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        for s in (-1, 1):
            k.box((p + .03, H - .05, min(s * 1.75, s * 5.55)), (q - .03, H, max(s * 1.75, s * 5.55)), 'wood', .008)
    k.box((a, H + .03, -IN), (b, H + .06, IN), 'soot', 0)
    for s in (-1, 1):
        for i in range(4):
            lamp(k, a + 1.25 + i * 2.5, H - .05, s * 3.3, .9, .12, 'warm', GOLD, 9, floor=0)
        k.area((m, 1.0, s * 3.4), (0, 1, 0), 9, 2.4, 0xffd8a8, 3)


def cabins(k, x, a, b):
    """Six rooms with a door along a quiet passage: to sleep, to feed a child, to talk alone. A small window with a blind each."""
    n, y = 3, UP
    W = (b - a) / n
    k.plates([a + W * i for i in range(n + 1)], [-1.12, 0, 1.12], y=y, mat='wall', deep=.2)
    slab(k, a, b, UP)
    holes = [(a + W * (i + .5) - .72, a + W * (i + .5) + .72, .34, 1.32) for i in range(n)]
    for s in (-1, 1):
        k.plates([a + W * i for i in range(n + 1)], sorted((s * 1.24, s * KNEE[0])), y=y, mat='wood', deep=.2)
        side_up(k, x, s, a, b, holes, 'linen')
        u = lean_in(k, s)
        for i, h in enumerate(holes):
            # A blind: every room keeps it as it likes.
            f = (.62, .18, .40, .30, .75, .12)[i + (3 if s > 0 else 0)]
            for j in range(round(f * 14)):
                u.box(h[0] + .03, h[1] - .03, h[3] - .05 - j * .07, h[3] - .015 - j * .07, .15, .185, 'linen', .006)
        w = wall_at(k, (0, y, s * 1.12), (1, 0, 0), (0, 0, s))
        v = Outside(wall_at(k, (0, y, s * 1.24), (1, 0, 0), (0, 0, s)))
        for i in range(n):
            p, q = a + W * i, a + W * (i + 1)
            c = p + (.95 if s > 0 else W - .95)
            opened = (i, s) in ((1, 1), (2, -1))
            for t0, t1, y0, y1 in ((p, c - .48, 0, TOP - y), (c + .48, q, 0, TOP - y), (c - .48, c + .48, 2.02, TOP - y)):
                if y0 < 1:
                    w.box(t0, t1, 0, .98, .0, .12, 'wood', .012)
                    w.box(t0, t1, .98, 1.03, -.03, .12, 'wood', .008)
                    w.box(t0, t1, 1.03, y1, .0, .12, 'linen', .012)
                else:
                    w.box(t0, t1, y0, y1, .0, .12, 'linen', .012)
            for t in (c - .50, c + .50):
                w.box(t - .04, t + .04, 0, TOP - y, -.03, .14, 'dark', .01)
            w.box(c - .5, c + .5, 2.0, 2.06, -.03, .14, 'dark', .01)
            if opened:
                w.box(c + .50 if s < 0 else c - 1.42, c + 1.42 if s < 0 else c - .50, .01, 2.0, -.05, -.01, 'teal', .015)
            else:
                w.box(c - .46, c + .46, .01, 2.0, .03, .08, 'teal', .015)
                w.box(c + (.30 if s < 0 else -.36), c + (.36 if s < 0 else -.30), .92, 1.14, -.01, .03, 'steel', .008)
            t = c + (.86 if s < 0 else -.86) * (1 if not opened else -1)
            k.word(w, t, 1.36, .24, str(no_room(i, s)), 'soot', -.006)
            w.box(t - .10, t + .10, 1.74, 1.80, -.07, .0, 'dark', .01)
            w.box(t - .08, t + .08, 1.72, 1.74, -.065, -.01, 'warm', 0)
            k.spot(w.p(t, 1.70, -.05), w.p(t, .4, -.12), GOLD, 1.6, angle=110, soft=.9, radius=.05, air=.2)
            cabin(k, x, p, q, s, opened, (i + (s > 0)) % 2)
        for i in range(n + 1):
            t = min(max(a + W * i, a + .05), b - .05)
            across(k, t, s, 1.24, 'linen')
            w.box(t - .05, t + .05, 0, TOP - y, -.025, .125, 'dark', .01)
    for i in range(n):
        c = a + W * (i + .5)
        k.box((c - W / 2 + .05, TOP - .06, -1.10), (c + W / 2 - .05, TOP + .02, 1.10), 'linen', .015)
        lamp(k, c, TOP - .06, 0, 1.2, .14, 'warm', GOLD, 8, floor=y)
        k.area((c, y + 1.0, 0), (0, 1, 0), 3, 2, 0xffd8a8, 1.2)


def no_room(i, s):
    return 11 + i + (3 if s > 0 else 0)


def cabin(k, x, p, q, s, opened, kind):
    """One room, 3.2 x 4.2 m: a bed under the window, a chair and a table, a lamp, somebody's things."""
    y, m = UP, (p + q) / 2
    z = lambda v: s * v  # noqa: E731
    b0, b1 = p + .12, q - .12
    k.box((b0, y, min(z(4.55), z(5.5))), (b1 - .55, y + .34, max(z(4.55), z(5.5))), 'wood', .02)
    k.box((b0 + .02, y + .34, min(z(4.58), z(5.48))), (b1 - .57, y + .47, max(z(4.58), z(5.48))), 'linen', .05)
    k.box((b0 + .75, y + .44, min(z(4.54), z(5.50))), (b1 - .54, y + .52, max(z(4.54), z(5.50))), 'blanket' if kind else 'teal', .04)
    k.box((b0 + .08, y + .46, min(z(4.70), z(5.36))), (b0 + .55, y + .60, max(z(4.70), z(5.36))), 'white', .06)
    k.box((b1 - .50, y, min(z(4.6), z(5.4))), (b1 - .05, y + .52, max(z(4.6), z(5.4))), 'wood', .02)
    k.tube((b1 - .28, y + .52, z(5.0)), (b1 - .28, y + .70, z(5.0)), .02, 'brass', n=9)
    k.tube((b1 - .28, y + .70, z(5.0)), (b1 - .28, y + .88, z(5.0)), .11, 'warm', n=16, r2=.07)
    k.spot((b1 - .28, y + .92, z(4.9)), (m, y + .4, z(4.3)), GOLD, 4, angle=170, soft=1, radius=.1, air=.2)
    # Along one side a desk with a seat, over it shelves; along the other hooks.
    t0 = p + .06 if kind else q - .52
    k.box((t0, y + .70, min(z(2.5), z(3.9))), (t0 + .46, y + .74, max(z(2.5), z(3.9))), 'wood', .012)
    k.box((t0 + .02, y, min(z(3.82), z(3.88))), (t0 + .44, y + .70, max(z(3.82), z(3.88))), 'wood', .01)
    e = 1 if kind else -1
    g = wall_at(k, (p + .05 if kind else q - .05, 0, 0), (0, 0, 1), (-e, 0, 0))
    k.goods(g, min(z(2.5), z(3.9)), max(z(2.5), z(3.9)), (y + 1.25, y + 1.62), -.24, .0, wide=(.05, .22), high=(.12, .24), gap=(.01, .08), rim='wood')
    g.box(min(z(2.6), z(3.2)), max(z(2.6), z(3.2)), y + .86, y + 1.14, -.05, -.03, 'cyan', 0)
    h = wall_at(k, (q - .05 if kind else p + .05, 0, 0), (0, 0, 1), (e, 0, 0))
    k.jacket(h, z(2.6), y + 1.75, 'rust' if kind else 'slate')
    c = t0 + .23 + e * .58
    k.box((c - .21, y + .40, z(3.2) - .21), (c + .21, y + .46, z(3.2) + .21), 'rust', .02)
    k.box((c + e * .19 - .025, y + .46, z(3.2) - .20), (c + e * .19 + .025, y + .92, z(3.2) + .20), 'rust', .02)
    for u in (-.17, .17):
        for v in (-.17, .17):
            k.tube((c + u, y, z(3.2) + v), (c + u, y + .40, z(3.2) + v), .014, 'steel', n=7)
    k.box((p + .06, TOP - .03, min(z(1.26), z(4.1))), (q - .06, TOP + .03, max(z(1.26), z(4.1))), 'pale', .015)
    lamp(k, m, TOP - .03, z(2.8), .7, .12, 'warm', GOLD, 6, floor=y)
    if opened:
        x.man(c, z(3.2), math.pi / 2 * e, 'sit', None, y)
    elif kind:
        x.man(m - .2, z(4.35), 0 if s > 0 else math.pi, 'sit', None, y + .06)


def tree(k, px, pz, y0, high, r, seed, n=230, wide=1.05):
    """A small tree: a leaning trunk, a few limbs, leaves as blades in three clouds."""
    q = random.Random(seed)
    P = [np.array((px, y0, pz))]
    for i in range(4):
        P.append(P[-1] + np.array((q.uniform(-.10, .10), high * .15, q.uniform(-.10, .10))))
    for i, (u, v) in enumerate(zip(P, P[1:])):
        k.tube(tuple(u), tuple(v), .075 - i * .011, 'wood', n=9, r2=.075 - (i + 1) * .011, caps=False)
    C = []
    for i in range(5):
        g = math.tau * (i / 5 + q.uniform(-.06, .06))
        e = P[-1] + np.array((math.cos(g) * wide * .55, high * q.uniform(.05, .30), math.sin(g) * wide * .55))
        k.tube(tuple(P[-1 - i % 2]), tuple(e), .032, 'wood', n=7, r2=.014, caps=False)
        C.append((e, wide * q.uniform(.42, .58)))
    C.append((P[-1] + np.array((0, high * .34, 0)), wide * .6))
    for i in range(n):
        c, R = C[i % len(C)]
        d = np.array([q.gauss(0, 1) for _ in range(3)])
        d /= np.linalg.norm(d)
        p = c + d * R * q.uniform(.55, 1.0) * np.array((1, .72, 1))
        s = q.uniform(.10, .19)
        k.obox(tuple(p), (s * 1.7, .008, s), 'leaf', rx=q.uniform(-.8, .8), ry=q.uniform(0, 6.3), rz=q.uniform(-.8, .8), cut=0)


def low_green(k, x0, z0, x1, z1, y, seed, n=90, high=.34):
    """Grass and low leaves in a box of earth."""
    q = random.Random(seed)
    for _ in range(n):
        p = np.array((q.uniform(x0, x1), y, q.uniform(z0, z1)))
        g, h = q.uniform(0, 6.3), high * q.uniform(.5, 1.15)
        t = p + (math.cos(g) * h * .45, h, math.sin(g) * h * .45)
        k.bar(p, t, .055, .008, 'leaf', up=(-math.sin(g), 0, math.cos(g)), cut=0)


def hall(k, x, a, b):
    """Two storeys behind glass from the floor to the roof. Trees at the glass, seats round them, the rift under a glass floor; a bridge goes over."""
    m = (a + b) / 2
    g0, g1 = m - 2.4, m + 2.4
    for s in (-1, 1):
        k.plates([a, a + 1.6, g0, m, g1, b - 1.6, b], sorted((s * 1.5, s * 3.4)), mat='stone')
        k.plates([a, a + 2.5, m, b - 2.5, b], sorted((s * 3.4, s * IN)), mat='stone')
    for p, q in ((a, g0), (g1, b)):
        k.plates([p, (p + q) / 2, q], [-1.5, 0, 1.5], mat='stone')
    slab(k, a, b, 0, (g0, g1))
    # The glass floor: 4.8 x 3 m, four beams, light along its edge; under it the rift.
    for z in (-1.5, -.5, .5, 1.5):
        k.box((g0, -.40, z - .05), (g1, .004, z + .05), 'steel', .01)
    for i in range(5):
        t = g0 + (g1 - g0) * i / 4
        k.box((t - .05, -.40, -1.5), (t + .05, .004, 1.5), 'steel', .01)
    x.pane((g0, .003, -1.5), (g1, .003, -1.5), (g1, .003, 1.5), (g0, .003, 1.5))
    for i in range(48):
        t = g0 + .10 + (g1 - g0 - .20) * (i + .5) / 48
        k.box((t - .012, .0, -1.44), (t + .012, .006, 1.44), 'pale', 0)
    for s in (-1, 1):
        k.box((g0 + .06, -.12, min(s * 1.40, s * 1.44)), (g1 - .06, -.09, max(s * 1.40, s * 1.44)), 'cold', 0)
    # The outer wall: a bay proud of the hull, a white frame half a metre thick, two mullions.
    for s in (-1, 1):
        w = wall_in(k, s)
        hole = [(a + .52, b - .52, .34, 4.86)]
        pierced(k, w, a + .02, b - .02, -.10, 5.24, hole, .06, .70, 'white', .62)
        w.box(a, b, 0, .34, -.02, .08, 'stone', .02)
        for t in (m - 1.52, m + 1.52):
            w.box(t - .09, t + .09, .30, 4.90, .14, .58, 'white', .04)
        w.box(a + .5, b - .5, 2.76, 2.88, .22, .46, 'white', .03)
        panes(x, w, hole, .36)
        u = k.slope((0, 5.18, s * (OUT + .20)), (0, 5.62, s * 4.35), (1, 0, 0))
        u.box(a + .02, b - .02, .0, math.hypot(.44, OUT + .20 - 4.35), -.02, .22, 'white', .07)
        skirt(k, s, a, b)
        # At the glass: a bed with a tree at one end, a long seat round it, a rest to lean on along the rest of it.
        e = -s
        t0, t1 = (a + .5, a + 3.7) if e < 0 else (b - 3.7, b - .5)
        z0, z1 = sorted((s * 3.75, s * 5.45))
        k.box((t0, 0, z0), (t1, .44, z1), 'pale', .05)
        k.box((t0 + .1, .44, z0 + .1), (t1 - .1, .47, z1 - .1), 'rust', .0)
        c = (t0 + t1) / 2
        tree(k, c, s * 4.65, .46, 3.5, 1.0, 5 if s > 0 else 9, n=300, wide=1.25)
        low_green(k, t0 + .2, z0 + .2, t1 - .2, z1 - .2, .46, 3 if s > 0 else 4, n=130)
        sz = s * 3.52
        k.box((t0 + .1, .34, min(sz, sz - s * .44)), (t1 - .1, .46, max(sz, sz - s * .44)), 'wood', .025)
        k.box((t0 + .3, .0, min(sz - s * .10, sz - s * .34)), (t1 - .3, .34, max(sz - s * .10, sz - s * .34)), 'dark', .02)
        k.box((t0 + .2, .30, min(sz - s * .38, sz - s * .42)), (t1 - .2, .33, max(sz - s * .38, sz - s * .42)), 'warm', 0)
        k.area((c, .29, s * 3.2), (0, -1, 0), 3, .2, GOLD, 3)
        for i in range(3):
            if (i + (s > 0)) % 3 != 1:
                x.man(t0 + .6 + i * 1.0, s * 3.36, math.pi if s > 0 else 0, 'sit')
        p, q = (t1 + .5, b - .6) if e < 0 else (a + .6, t0 - .5)
        w.box(p, q, 1.02, 1.08, -.34, -.04, 'wood', .02)
        for t in np.linspace(p + .2, q - .2, 4):
            w.box(t - .025, t + .025, 0, 1.03, -.22, -.16, 'steel', .008)
        # Two tables on one leg between the rest and the floor of glass.
        for t in (p + 1.1, q - 1.1):
            k.tube((t, 0, s * 4.05), (t, .74, s * 4.05), .035, 'dark', n=12)
            k.tube((t, .74, s * 4.05), (t, .78, s * 4.05), .38, 'wood', n=28)
            k.tube((t, 0, s * 4.05), (t, .02, s * 4.05), .26, 'steel', n=24)
            for g in (0, 2.1, 4.2):
                cx, cz = t + math.cos(g + t) * .66, s * 4.05 + math.sin(g + t) * .60
                k.tube((cx, 0, cz), (cx, .42, cz), .022, 'steel', n=9)
                k.tube((cx, .42, cz), (cx, .47, cz), .19, 'orange', n=20)
                if g in (0, 4.2):
                    x.man(cx, cz, math.atan2(-(t - cx), -(s * 4.05 - cz)), 'sit', None, .02)
            k.tube((t + .1, .78, s * 4.0), (t + .1, .87, s * 4.0), .036, 'white', n=12, r2=.045)
        x.man((p + q) / 2 + .3, s * 5.12, math.pi if s > 0 else 0, 'lean')
    # The bridge of the upper deck: thin, glass rails, light under it.
    k.plates([a, a + 2.5, m, b - 2.5, b], [-1.0, 0, 1.0], y=UP, deep=.05)
    k.box((a, UP - .30, -1.0), (b, UP - .06, 1.0), 'dark', .05)
    for s in (-1, 1):
        k.box((a, UP - .34, min(s * .92, s * 1.06)), (b, UP + .06, max(s * .92, s * 1.06)), 'white', .03)
        k.box((a + .1, UP - .355, min(s * .60, s * .72)), (b - .1, UP - .335, max(s * .60, s * .72)), 'warm', 0)
        k.area((m, UP - .37, s * .66), (0, -1, 0), 9.6, .12, GOLD, 14)
        k.tube((a, UP + 1.08, s * .98), (b, UP + 1.08, s * .98), .028, 'steel', n=10, caps=False)
        for i in range(6):
            t = a + .2 + (b - a - .4) * i / 5
            k.box((t - .02, UP, s * .98 - .02), (t + .02, UP + 1.08, s * .98 + .02), 'steel', .005)
        x.pane((a, UP + .08, s * .98), (b, UP + .08, s * .98), (b, UP + 1.02, s * .98), (a, UP + 1.02, s * .98))
    # A ring of light under a dark ceiling, slats round it.
    N, y = 28, TOP - .24
    R = [(m + 3.7 * math.cos(math.tau * i / N), 2.95 * math.sin(math.tau * i / N)) for i in range(N + 1)]
    for (x0, z0), (x1, z1) in zip(R, R[1:]):
        k.bar((x0, y, z0), (x1, y, z1), .22, .16, 'dark', cut=.02, more=.02)
        k.bar((x0, y - .085, z0), (x1, y - .085, z1), .15, .02, 'warm', cut=0, more=.01)
        k.area(((x0 + x1) / 2, y - .12, (z0 + z1) / 2), (0, -1, 0), .8, .3, GOLD, 9)
    for i in range(6):
        g = math.tau * (i + .5) / 6
        k.tube((m + 3.7 * math.cos(g), y, 2.95 * math.sin(g)), (m + 3.7 * math.cos(g), TOP, 2.95 * math.sin(g)), .014, 'steel', n=7, caps=False)
    k.box((a, TOP + .04, -4.6), (b, TOP + .10, 4.6), 'dark', .01)
    for i in range(20):
        t = a + (b - a) * (i + .5) / 20
        for s in (-1, 1):
            k.box((t - .10, TOP - .06, min(s * 1.6, s * 5.2)), (t + .10, TOP + .04, max(s * 1.6, s * 5.2)), 'wood', .012)
    for s in (-1, 1):
        k.area((m, 1.4, s * 3.4), (0, 1, 0), 9, 3, 0xffe6c8, 5)
        for t in (a + 2.1, b - 2.1):
            k.spot((t, TOP - .1, s * 3.6), (t, 0, s * 3.9), 0xfff0d8, 26, angle=90, soft=.8, radius=.15, air=.3)
        # The ends: the wall of the gate goes on up, a line of light where the bridge meets it.
        for X, e in ((a, -1), (b, 1)):
            w = wall_at(k, (X, 0, 0), (0, 0, 1), (e, 0, 0))
            p, q = sorted((s * 1.1, s * IN))
            w.box(p, q, H, TOP + .05, -.02, .02, 'pale', .02)
            w.box(p + .3, q - .3, H + .22, H + .27, -.05, .0, 'warm', 0)
            if e * s > 0:
                # On one half a green wall, on the other boards of wood: the end of the hall is a thing of its own.
                w.box(p + .35, q - .35, H + .42, TOP - .22, -.10, .02, 'soot', .03)
                g = random.Random(17 + int(e))
                for _ in range(330):
                    t, y1 = g.uniform(p + .42, q - .42), g.uniform(H + .5, TOP - .3)
                    c = w.p(t, y1, -.14 - g.uniform(0, .10))
                    k.obox(tuple(c), (.24, .008, .13), 'leaf', rx=g.uniform(-.9, .9), ry=g.uniform(0, 6.3), rz=g.uniform(-1.2, 1.2), cut=0)
            else:
                m2 = round((q - p - .7) / .20)
                w.box(p + .35, q - .35, H + .42, TOP - .22, -.03, .02, 'soot', .01)
                for i in range(m2):
                    t = p + .35 + (q - p - .7) * (i + .5) / m2
                    w.box(t - .07, t + .07, H + .42, TOP - .22, -.09, .0, 'wood', .012)
    x.stroll([a + .3, 2.3], [b - .3, 2.3], 1)
    x.stroll([a + .2, .35], [b - .2, .35], 1, 1.1, UP)
    x.man(m + .4, -1.0, 2.7, 'stand')
    x.man(m - 1.0, .7, -.8, 'folded')


def nose(k, x, e, low_mat):
    """A bow: the glass goes round the corner at the height of the eyes, a white brow over it, a chin under it; it leans back to the rail."""
    X = lambda v: e * v  # noqa: E731
    # The plan of its lower half: along the side, a cut corner, the front.
    A, B, C = (22.0, OUT), (28.0, OUT), (31.0, 3.6)
    out3 = [((A, B), 1), ((B, C), 1), ((C, (C[0], -C[1])), 0), (((B[0], -B[1]), (C[0], -C[1])), 1), (((A[0], -A[1]), (B[0], -B[1])), 1)]
    for i, ((p, q), _) in enumerate(out3):
        P, Q = np.array((X(p[0]), 0, p[1])), np.array((X(q[0]), 0, q[1]))
        L = float(np.linalg.norm(Q - P))
        T = (Q - P) / L
        o = np.cross(T, (0, 1, 0))
        o = o if o @ (np.array((X(26.0), 0, 0)) - (P + Q) / 2) < 0 else -o
        w = wall_at(k, P - o * .46, T, o)
        W = Outside(w)
        side, front = i in (0, 4), i == 2
        # The band of glass: from the middle of the side round the corner; only thin posts stand in it.
        g0, g1 = (2.2 if side else .10), (L - .10)
        hole = [(g0, g1, .70, 2.12)]
        pierced(k, w, 0, L, 0, H, hole, .0, .12, low_mat, .10 if not side else .3, 'dark')
        bands(k, w, 0, L, -.10, 2.36, hole, .17, .46, 'white', .10 if not side else .34)
        panes(x, w, hole, .30)
        n = 3 if front else 1
        for j in range(1, n + (0 if front else 0)):
            t = L * j / n
            w.box(t - .05, t + .05, .70, 2.12, .16, .42, 'dark', .015)
        for t in (0, L):
            if not (side and t == 0):
                w.box(t - .10, t + .10, .62, 2.20, .12, .44, 'dark', .03)
        # The brow: thick, proud of the glass, a thin lamp under its edge. The chin with the line's colour.
        w.box(-.04, L + .04, 2.20, 2.95, .17, .72, 'white', .10)
        behind(k, w, 0, L, 2.80, 3.10, .40)
        w.box(.10, L - .10, 2.165, 2.20, .50, .62, 'cold' if front and e > 0 else ('red' if front else 'dark'), 0)
        w.box(-.03, L + .03, 2.99, 3.40, .17, .50, 'white', .05)
        behind(k, w, 0, L, 3.30, 3.52, .40)
        w.box(-.03, L + .03, 3.43, 3.84, .17, .50, 'white', .05)
        w.box(-.03, L + .03, .28, .62, .40, .58, 'white', .06)
        w.box(-.02, L + .02, -.35, -.13, .17, .50, 'orange', .03)
        w.box(.0, L, -1.05, -.37, .02, .36, 'slate', .08)
        if front:
            k.word(W, L / 2, 2.38, .56, 'К1', 'slate', -.735)
            for t in (.85, L - .85):
                # Two lamps on each side, deep in the chin.
                for d in (-.36, .36):
                    W.box(t + d - .28, t + d + .28, -.02, .20, -.50, -.40, 'dark', .03)
                    W.box(t + d - .22, t + d + .22, .03, .15, -.515, -.49, 'cold' if e > 0 else 'red', 0)
        # Inside: a rest to lean on along the glass.
        if not side:
            w.box(.35, L - .35, .98, 1.05, -.34, -.06, 'wood', .02)
            w.box(.35, L - .35, .60, .64, -.05, .0, 'dark', .01)
            for t in np.linspace(.6, L - .6, 4 if front else 2):
                w.box(t - .025, t + .025, 0, .99, -.24, -.18, 'steel', .008)
    # Over the brow: the head leans back in three planes to the roof.
    P = lambda q, y, z: np.array((X(q), y, z))  # noqa: E731
    F, heart = 28.6, P(26.0, 2.0, 0)
    for s in (-1, 1):
        skin(k, (P(28.0, 3.84, s * (OUT + .02)), P(31.02, 3.84, s * 3.62), P(F, 5.62, s * 3.1), P(27.3, 5.62, s * 4.40)), 'white', heart)
        # Between the end of the upper wall and the bow's edge.
        skin(k, (P(27.24, 3.86, s * 6.06), P(28.0, 3.86, s * 6.09), P(27.24, 5.63, s * 4.42)), 'white', heart)
        skin(k, (P(27.3, 5.62, s * 4.40), P(F, 5.62, s * 3.1), P(F - .3, 5.62, 0), P(27.3, 5.62, 0)), 'slate', heart)
        skin(k, (P(28.0, -1.0, s * 5.5), P(30.6, -1.0, s * 3.3), P(28.4, -2.0, s * 2.6), P(27.0, -2.0, s * 3.4)), 'slate', heart)
    skin(k, (P(31.02, 3.84, 3.62), P(31.02, 3.84, -3.62), P(F, 5.62, -3.1), P(F, 5.62, 3.1)), 'white', heart)
    skin(k, (P(30.6, -1.0, 3.3), P(30.6, -1.0, -3.3), P(28.4, -2.0, -2.6), P(28.4, -2.0, 2.6)), 'slate', heart)
    skin(k, (P(22.2, -2.0, 3.4), P(28.4, -2.0, 2.6), P(28.4, -2.0, -2.6), P(22.2, -2.0, -3.4)), 'dark', heart)
    # A dark plate let into the front slope: the eyes of the train and the horn; ribs on the slope's edges.
    f = k.slope((X(31.02), 3.84, 0), (X(F), 5.62, 0), (0, 0, 1))
    S = math.hypot(31.02 - F, 1.78)
    f.box(-2.1, 2.1, .55, S - .55, -.02 if f.D[0] * e < 0 else .02, .07, 'black', .03)
    f.box(-1.7, 1.7, S * .5 - .03, S * .5 + .03, .06, .09, 'cold' if e > 0 else 'red', 0)
    for s in (-1, 1):
        k.bar(P(31.0, 3.84, s * 3.62), P(F, 5.62, s * 3.1), .20, .16, 'white', cut=.04, more=.04)
        k.bar(P(28.0, 3.86, s * OUT), P(27.3, 5.62, s * 4.40), .20, .16, 'white', cut=.04, more=.04)


def nose_floor(k, e, mat, ceil):
    P = lambda q, y, z: np.array((e * q, y, z))  # noqa: E731
    a, b, z0, z1 = 28.0, 30.75, IN, 3.45
    for y, m, up in ((0.0, mat, 1), (-.40, 'dark', -1), (H, ceil, -1), (H + .3, 'dark', 1)):
        facet(k, (P(a, y, z0), P(b, y, z1), P(b, y, -z1), P(a, y, -z0)), m, (0, up, 0))


def view(k, x, e=-1):
    """The room at the front: dim, so that one sees the way; two rows of deep seats, then the glass."""
    a, b = -28.0, -22.0
    floor_of(k, a, b, [(-1.4, 1.4, 'plate'), (1.4, IN, 'slate')])
    slab(k, a, b, 0)
    nose_floor(k, e, 'slate', 'wood')
    facet(k, [(a, H + .045, -IN), (b, H + .045, -IN), (b, H + .045, IN), (a, H + .045, IN)], 'dark', (0, -1, 0), .5)
    for i, X in enumerate((-24.4, -26.6)):
        # Seats in pairs that look ahead, a lamp at their feet; the way between them stays free.
        for s in (-1, 1):
            for j in range(4):
                z = s * (1.52 + j * 1.03)
                k.box((X - .10, .12, z - .40), (X + .62, .40, z + .40), 'dark', .05)
                k.box((X - .12, .38, z - .42), (X + .62, .50, z + .42), 'teal', .05)
                k.bar((X + .60, .42, z), (X + .82, 1.16, z), .84, .14, 'teal', up=(1, .3, 0), cut=.045)
                for d in (-.45, .45):
                    k.box((X - .10, .48, z + d - .04), (X + .62, .66, z + d + .04), 'wood', .02)
                if (i * 5 + j * 3 + (s > 0)) % 4 != 1:
                    x.man(X + .22, z, math.pi / 2, 'sit', None, .02)
            k.box((X - .06, .06, min(s * 1.15, s * 5.0)), (X - .04, .10, max(s * 1.15, s * 5.0)), 'amber', 0)
            k.area((X - .10, .10, s * 3.1), (-1, -.5, 0), .1, 2.8, FIRE, 1.6)
    for s in (-1, 1):
        w = wall_in(k, s)
        w.box(-23.9, -22.4, .30, 2.1, -.10, .0, 'slate', .03)
        w.box(-23.75, -22.55, 1.0, 1.95, -.125, -.095, 'soot', .02)
        for j, (l, m) in enumerate(((1.0, 'cyan'), (.7, 'warm'), (.85, 'cyan'), (.4, 'amber'))):
            w.box(-23.65, -23.65 + l, 1.78 - j * .18, 1.82 - j * .18, -.137, -.12, m, 0)
        k.area(w.p(-23.2, 1.5, -.2), (0, 0, -s), 1.1, .8, 0x86ecea, 2.5)
        for z0, z1 in ((1.5, 3.4), (3.5, 5.5)):
            for p, q in ((-28.0, -25.1), (-25.05, -22.0)):
                k.box((p + .02, H - .04, min(s * z0, s * z1)), (q - .02, H + .04, max(s * z0, s * z1)), 'wood', .02)
        for X in (-23.2, -25.5, -27.6):
            lamp(k, X, H - .04, s * 3.4, .5, .10, 'warm', GOLD, 4.5, floor=0)
        # What lies in the lap of the room: a soft light up to the ceiling, or it is a black lid.
        k.area((-25.2, .9, s * 3.4), (0, 1, 0), 5.2, 3.2, 0xffe6c8, 5)
    k.area((-29.2, .9, 0), (0, 1, 0), 1.6, 5.0, 0xffe6c8, 2.5)
    k.box((-28.0, H - .02, -1.45), (-22.0, H + .04, 1.45), 'slate', .02)
    k.box((-29.6, H - .05, -.04), (-22.2, H - .02, .04), 'cold', 0)
    k.area((-25.5, H - .08, 0), (0, -1, 0), 6.5, .2, 0xcfe4f0, 7)
    k.area((-29.2, H - .06, 0), (0, -1, 0), 1.5, 4, 0xcfe4f0, 3.5)
    g = k.ground(0, '-x')
    k.word(g, 0, 28.7, .30, 'СТУПЕНИ · 2 МИН', 'ink')
    for z, p in ((-1.9, 'lean'), (.5, 'lean'), (1.7, 'stand')):
        x.man(-29.95, z, math.pi / 2, p)


def shops(k, x, e=1):
    """Four small shops with shutters, an island of goods: people take food and small things on the way."""
    a, b = 22.0, 28.0
    floor_of(k, a, b, [(-1.0, 1.0, 'plate'), (1.0, IN, 'stone')])
    slab(k, a, b, 0)
    nose_floor(k, e, 'stone', 'pale')
    trade = {(-1, 0): ('ФРУКТЫ', 'warm', ('orange', 'leaf', 'sand', 'rust', 'mustard')), (1, 0): ('ХЛЕБ', 'warm', ('sand', 'wood', 'sand', 'pale')), (-1, 1): ('КНИГИ', 'cyan', ('teal', 'rust', 'mustard', 'ink', 'blanket')), (1, 1): ('МЕЛОЧИ', 'pink', ('teal', 'orange', 'pale', 'mustard', 'slate'))}
    for s in (-1, 1):
        for j in (0, 1):
            p = a + .15 + j * 2.95
            q = p + 2.75
            word, lit, mats = trade[(s, j)]
            col = {'warm': GOLD, 'cyan': 0x86ecea, 'pink': 0xff8ab0}[lit]
            w = wall_at(k, (0, 0, s * 3.02), (1, 0, 0), (0, 0, s))
            back = wall_in(k, s)
            # The front: a counter, two posts, a shutter rolled up under the sign.
            w.box(p, q - .75, 0, .92, .0, .42, ('rust', 'wood', 'teal', 'slate')[j * 2 + (s > 0)], .03)
            w.box(p - .02, q - .73, .92, .97, -.08, .46, 'steel', .015)
            for t in (p, q):
                w.box(t - .06, t + .06, 0, H, -.04, .14, 'dark', .02)
            w.box(p, q, 2.02, H, .0, .34, 'dark', .03)
            for i in range(4):
                w.box(p + .05, q - .05, 1.98 + i * .035, 2.01 + i * .035, .06, .24, 'steel', .006)
            light_word(k, w, (p + q) / 2, 2.12, .20, word, lit, -.012)
            w.box(p + .1, q - .1, 1.965, 1.985, .10, .20, 'warm', 0)
            k.area(w.p((p + q) / 2, 1.95, .5), (0, -1, 0), 2.4, 1.2, GOLD, 16)
            # What lies on the counter and on the shelves at the back.
            for i in range(5):
                t = p + .22 + i * .38
                w.box(t - .16, t + .16, .97, 1.08, .02, .36, 'wood', .012)
                for u in range(6):
                    k.ball(tuple(w.p(t - .10 + (u % 3) * .10, 1.11 + .02 * (u % 2), .10 + (u // 3) * .16)), (.052, .05, .052), k.r.choice(mats), 8) if (j == 0) else w.box(t - .13 + (u % 3) * .09, t - .055 + (u % 3) * .09, 1.08, 1.08 + k.r.uniform(.05, .16), .06 + (u // 3) * .15, .17 + (u // 3) * .15, k.r.choice(mats), .006)
            back.box(p, q, 0, H, -.02, .02, 'wood', .01)
            k.goods(back, p + .10, q - .10, (.35, .80, 1.25, 1.68), -.42, -.02, mats, (.12, .34), (.14, .34), (.01, .05), 'wood')
            for t in (p, q):
                k.box((t - .04, 0, min(s * 3.3, s * 5.6)), (t + .04, H, max(s * 3.3, s * 5.6)), 'wall', .01)
            x.man(p + 1.0, s * 4.35, 0 if s > 0 else math.pi, 'stand')
        # From outside: no window here but shutters with light behind them, one lit sign.
        w = wall_in(k, s)
        pierced(k, w, a, 24.2, 0, H, [], .0, .13, 'wall', .2)
        W = Outside(w)
        w.box(22.55, 24.0, .72, 2.10, .40, .50, 'dark', .03)
        k.shutter(W, 22.62, 23.93, .78, 2.04, mat='slate', d=-.52, pitch=.16, foot='dark')
        w.box(22.62, 23.93, .74, .78, .50, .54, 'warm', 0)
        frame8(w, (22.55, 24.0, .72, 2.10), .26, .42, .60, 'white', .26)
    # The island: two faces of goods under a low lamp.
    k.box((23.0, 0, -.92), (26.9, .30, .92), 'dark', .03)
    k.box((23.0, .30, -.05), (26.9, 1.55, .05), 'wood', .015)
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * .05), (1, 0, 0), (0, 0, -s))
        k.goods(w, 23.1, 26.8, (.32, .74, 1.14), -.76, -.02, ('teal', 'rust', 'orange', 'pale', 'sand', 'mustard'), (.10, .24), (.14, .28), (.02, .07), 'wood')
    k.box((23.0, 1.95, -.40), (26.9, 2.08, .40), 'dark', .03)
    k.box((23.1, 1.935, -.30), (26.8, 1.95, .30), 'warm', 0)
    k.area((24.95, 1.92, 0), (0, -1, 0), 3.6, .6, GOLD, 13)
    for t in (23.2, 26.7):
        k.tube((t, 2.05, 0), (t, H, 0), .015, 'steel', n=7, caps=False)
    for s in (-1, 1):
        for p, q in ((22.0, 24.0), (24.0, 26.0), (26.0, 28.0)):
            k.box((p + .02, H - .04, min(s * .05, s * 3.2)), (q - .02, H + .04, max(s * .05, s * 3.2)), 'pale', .02)
            lamp(k, (p + q) / 2, H - .04, s * 2.0, .9, .16, 'warm', GOLD, 9, floor=0)
        k.box((22.0, H - .02, min(s * 3.3, s * 5.6)), (28.0, H + .06, max(s * 3.3, s * 5.6)), 'wall', .02)
        k.area((25, 1.2, s * 2.1), (0, 1, 0), 5.5, 1.8, 0xffe6c8, 2.6)
        x.man(24.2 + s * .6, s * 2.45, math.pi if s > 0 else 0, 'tablet')
        x.man(26.4 - s * .4, s * 1.55, 0 if s > 0 else math.pi, 'stand')
    for z in (-1.5, 1.5):
        k.tube((29.3, 0, z), (29.3, 1.02, z), .035, 'dark', n=12)
        k.tube((29.3, 1.02, z), (29.3, 1.06, z), .34, 'wood', n=26)
        k.tube((29.3, 0, z), (29.3, .02, z), .24, 'steel', n=22)
        k.tube((29.25, 1.06, z + .1), (29.25, 1.15, z + .1), .036, 'white', n=12, r2=.045)
        x.man(28.75, z + .2, -math.pi / 2, 'stand')
    k.box((28.2, H - .05, -.9), (30.2, H - .02, .9), 'warm', 0)
    k.area((29.2, H - .07, 0), (0, -1, 0), 2, 3, GOLD, 12)
    x.man(29.95, .1, -math.pi / 2, 'lean')


def saloon(k, x, a, b, e):
    """The upper room at a bow: seats in fours at big even windows, a quiet light."""
    n = 3
    floor_of(k, a, b, [(-.94, .94, 'plate'), (.94, KNEE[0], 'slate')], y=UP, step=2.0)
    slab(k, a, b, UP)
    W = (b - a) / n
    for s in (-1, 1):
        hole = [(a + .34, b - .34, .32, 1.52)]
        side_up(k, x, s, a, b, hole, 'wall', .20, .24)
        u = lean_in(k, s)
        for i in (1, 2):
            u.box(a + W * i - .05, a + W * i + .05, .32, 1.52, .10, .42, 'dark', .015)
        for i in range(n):
            c = a + W * (i + .5)
            for t, f in ((c - .88, 1), (c + .88, -1)):
                if f == -e and i == (n - 1 if e > 0 else 0):
                    continue
                z0, z1 = sorted((s * 3.05, s * 5.0))
                w = k.side([t, 0, z0, t, 0, z1], '-x' if f > 0 else '+x')
                k.shells(w, z0, z1, 3, y=UP, deep=.52, mat='orange' if (i + (e > 0)) % 2 else 'teal')
                for j in range(3):
                    if (i * 5 + j * 3 + (f > 0) + (s > 0) * 2) % 5 in (0, 3):
                        x.man(t + f * .34, z0 + (z1 - z0) * (j + .5) / 3, -f * math.pi / 2, 'sit', None, UP)
                # A pair of its own on the inner side; a narrow way and a low shelf stand between it and the four.
                z0, z1 = sorted((s * .86, s * 2.30))
                w = k.side([t, 0, z0, t, 0, z1], '-x' if f > 0 else '+x')
                k.shells(w, z0, z1, 2, y=UP, deep=.52, mat='teal' if (i + (e > 0)) % 2 else 'orange')
                for j in range(2):
                    if (i * 3 + j * 2 + (f > 0) * 2 + (s > 0)) % 5 in (1, 2):
                        x.man(t + f * .34, z0 + (z1 - z0) * (j + .5) / 2, -f * math.pi / 2, 'sit', None, UP)
                p, q = sorted((t - f * .26, t + f * .24))
                k.box((p, UP, min(s * 2.44, s * 2.98)), (q, UP + .70, max(s * 2.44, s * 2.98)), 'wood', .02)
                k.box((p - .01, UP + .70, min(s * 2.42, s * 3.0)), (q + .01, UP + .73, max(s * 2.42, s * 3.0)), 'dark', .01)
                k.tube((t, UP + .73, s * 2.71), (t, UP + .86, s * 2.71), .07, 'warm', n=14, r2=.045)
            k.box((c - .20, UP + .68, min(s * 4.2, s * 5.35)), (c + .20, UP + .72, max(s * 4.2, s * 5.35)), 'wood', .012)
            k.box((c - .03, UP, s * 4.95 - .05), (c + .03, UP + .68, s * 4.95 + .05), 'dark', .01)
            # On the inner side a pair that looks at the aisle, a rack behind its head.
            lamp(k, c, TOP - .02, s * 2.6, 1.0, .22, 'warm', GOLD, 8, floor=UP)
            k.box((c - W / 2 + .02, TOP - .01, min(s * 1.15, s * 4.1)), (c + W / 2 - .02, TOP + .06, max(s * 1.15, s * 4.1)), 'pale', .02)
            k.tube((c - W / 2 + .1, UP + 2.0, s * 1.25), (c + W / 2 - .1, UP + 2.0, s * 1.25), .022, 'steel', n=9)
        k.area(((a + b) / 2, UP + 1.1, s * 3.2), (0, 1, 0), b - a - .4, 3, 0xffe6c8, 2.2)
    k.box((a, TOP - .10, -1.12), (b, TOP + .06, 1.12), 'dark', .03)
    k.box((a + .2, TOP - .115, -.10), (b - .2, TOP - .10, .10), 'cold', 0)
    k.area(((a + b) / 2, TOP - .14, 0), (0, -1, 0), b - a - .4, .25, 0xe6eef2, 6)
    # Its far end: a wall with luggage and a lit word.
    X = b if e > 0 else a
    w = wall_at(k, (X, 0, 0), (0, 0, 1), (e, 0, 0))
    for s in (-1, 1):
        across(k, X + e * .06, s, 0, 'wall', .12)
    k.goods(w, -3.6, 3.6, (UP + .12, UP + .62, UP + 1.12), -.46, -.02, CASES, (.3, .62), (.24, .42), (.03, .10), 'dark')
    w.box(-1.5, 1.5, UP + 1.62, UP + 2.02, -.10, .0, 'soot', .02)
    light_word(k, w, 0, UP + 1.72, .20, 'СТУПЕНИ · 2 МИН', 'amber', -.108, wide=.9)
    k.box((min(X, X - e * .02), UP, -4.1), (max(X, X - e * .02), TOP, 4.1), 'wall', 0)


# ---- all of it

def crowd(x):
    r = random.Random(7)
    for c in GATES:
        for s in (-1, 1):
            look = 0 if s > 0 else math.pi
            for t, z in ((-3.35, 4.9), (3.4, 4.35), (-.55, 4.7), (2.2, 2.2), (-1.4, 2.1)):
                if r.random() < .62:
                    x.man(c + t + r.uniform(-.1, .1), s * (z + r.uniform(-.1, .1)), look + r.uniform(-.8, .8) + (math.pi if r.random() < .4 else 0), r.choice(('stand', 'tablet', 'folded', 'stand', 'talk')))
            for j in range(2):
                if r.random() < .55:
                    x.man(c + (-1 if j else 1) * 2.45, s * (IN - .35), look, 'sit', None, UP)
        x.man(c + 3.4, .7, -1.2, 'stand')
    x.stroll([-27, 1.9], [27, 1.9], 2)
    x.stroll([27, -1.95], [-27, -1.95], 2)


LOAD = {
    -18.0: ([('teal', 14, 'ЖИЛОЙ-2'), None, ('orange', 22, 'СТУПЕНИ'), ('rust', 9, 'СКЛАД'), ('pale', 40, 'ПУСТОЙ'), ('teal', 17, 'ЖИЛОЙ-4')], {}),
    0.0: ([('orange', 27, 'СТУПЕНИ'), ('teal', 12, 'ТОРГОВЫЙ'), None, ('pale', 33, 'ПУСТОЙ'), ('rust', 8, 'ДОКИ'), None], {1: ('orange', 31, 'ПОРТ'), -1: ('orange', 26, 'ПОРТ')}),
    18.0: ([None, ('pale', 41, 'ПУСТОЙ'), ('rust', 5, 'СКЛАД'), ('teal', 19, 'ЖИЛОЙ-1'), None, ('orange', 28, 'СТУПЕНИ')], {1: ('teal', 16, 'ПОРТ')}),
}


def make(finish, mode):
    k, x = City('look-rooms', 141, [], paint=PAINT), Extra()
    k.signs = []
    q = random.Random(11)
    low = [(a, 1.65, s * z) for a in np.arange(-27.5, 28, 2.4) for s in (-1, 1) for z in (2.3, 3.6)]
    mid = [(c + d, 1.65, z) for c in GATES for d in (-3.4, 3.4) for z in (-.6, .6)] + [(e * 29.4, 1.65, z) for e in (-1, 1) for z in (-2, 0, 2)]
    steps = [(c + o, y, z) for c in GATES for o, y, z in ((-2, 1.9, .65), (0, 3.6, .65), (2, 1.9, -.65), (0, 3.6, -.65))]
    up = [(a, UP + 1.65, z) for a in np.arange(-27, 28, 2.2) for z in (-.5, .5)] + [(c + d, UP + 1.65, z) for c in GATES for d in (-3.3, 0, 3.3) for z in (-3.2, 3.2)] + [(a, UP + 1.5, s * 2.4) for a in (-9.0, -5.7, -12.3) for s in (-1, 1)] + [(e * a, UP + 1.6, s * 2.4) for e in (-1, 1) for a in (23.2, 25.2, 26.6) for s in (-1, 1)]
    near = [(a, y, s * z) for a in np.arange(-44, 45, 8) for s in (-1, 1) for y, z in ((1.65, 9), (4.6, 8.4), (-3.2, 8.6), (-6, 9), (10, 9), (4, 20))]
    far = [(a, y, z) for a in (-120, -60, 0, 60, 120) for y in (-60, 5, 60) for z in (-90, 90)] + [(e * 90, y, z) for e in (-1, 1) for y in (-14, 2, 14) for z in (-12, 12)]
    under = [(c + d, -1.4, s * z) for c in GATES for d in (-.6, .6) for s in (-1, 1) for z in (6.4, 7.4)]
    see = lambda a, b, P: [p for p in P if a - 2.5 <= p[0] <= b + 2.5]  # noqa: E731

    k.room('gates', 16, sun=1, eyes=low + mid + steps + up + near[::3], seen=500)
    kinds = ('post', 'map', 'works')
    names = [(('СМОТРОВАЯ', 'САЛОН'), ('ЧАЙНАЯ', 'КОМНАТЫ')), (('ЧАЙНАЯ', 'КОМНАТЫ'), ('ЗАЛ', 'ЗАЛ')), (('ЗАЛ', 'ЗАЛ'), ('ЛАВКИ', 'САЛОН'))]
    for i, c in enumerate(GATES):
        gate_low(k, x, c, i + 1, kinds[i])
        block(k, x, c, kinds[i])
        gate_up(k, x, c, i + 1)
        for e, nm in zip((-1, 1), names[i]):
            way_through(k, x, c, e, *nm)
    gain(k, 0, 0, 2.6)
    for name, a, b, make_room, dens, eyes, seen, g in (
            ('tea', -14, -4, tea, 17, low, 1200, 2.4),
            ('cabins', -14, -4, cabins, 13, up, 1200, 2.4),
            ('hall', 4, 14, hall, 13, low + up, 1200, 2.2)):
        n, m = len(k.spots), len(k.areas)
        k.room(name, dens, sun=1, eyes=see(a, b, eyes) + near + far[::2], seen=seen)
        make_room(k, x, a, b)
        gain(k, n, m, g)
    for name, f, a, b, g in (('view', view, -31, -22, 3.0), ('shops', shops, 22, 31, 2.2)):
        n, m = len(k.spots), len(k.areas)
        k.room(name, 16, sun=1, eyes=see(a, b, low + mid) + near + far[::2], seen=1200)
        f(k, x)
        gain(k, n, m, g)
    for name, a, b, e in (('saloon-', -27.3, -22, -1), ('saloon+', 22, 27.3, 1)):
        n, m = len(k.spots), len(k.areas)
        k.room(name, 13, sun=1, eyes=see(a, b, up) + near + far[::2], seen=1200)
        saloon(k, x, a, b, e)
        gain(k, n, m, 2.6)
    for s in (-1, 1):
        k.room('shut+' if s > 0 else 'shut-', 13, sun=1, eyes=[e for e in low + up + near if e[2] * s >= 0][::2], seen=700)
        leaves(k, x, s)
    n, m = len(k.spots), len(k.areas)
    k.room('hold', 11, sun=1, eyes=low[::2] + under + near, seen=700)
    for c in GATES:
        hold(k, x, c, *LOAD[c])
    gain(k, n, m, 1.6)
    k.room('hull', 8, sun=1, eyes=near + far + up[::9], seen=4000)
    for i, c in enumerate(GATES):
        gate_out(k, c, i + 1, 'СТУПЕНИ', None)
    machines(k, -28, -22, q)
    machines(k, -14, -4, q)
    machines(k, 4, 14, q, glass=(6.6, 11.4))
    machines(k, 22, 28, q)
    for a, b in ((-27.6, -22), (-14, -4), (4, 14), (22, 27.6)):
        roof(k, a, b, q)
    k.room('bow', 12, sun=1, eyes=[p for p in low + mid if abs(p[0]) > 22] + near + far, seen=4000)
    nose(k, x, -1, 'slate')
    nose(k, x, 1, 'wall')
    crowd(x)
    floors(x)
    k.group = 0
    for a in np.arange(-27, 28, 2.4):
        for s in (-1, 1):
            k.probe((float(a), 1.15, s * 2.6))
            k.probe((float(a), 1.15, s * 4.9))
            k.probe((float(a), UP + 1.0, s * 3.2))
    for p in [(e * 29.4, 1.15, z) for e in (-1, 1) for z in (-1.8, 1.8)] + [(-10.9, 1.2, .8), (-8.5, 1.2, -.8)]:
        k.probe(p)
    finish(k, x, 'rooms')


def floors(x):
    """Where one may walk."""
    for c in GATES:
        for s in (-1, 1):
            z0, z1 = sorted((s * 1.62, s * 5.3))
            x.floor(c - 3.5, z0, c + 3.5, z1)
            for e in (-1, 1):
                a, b = sorted((s * 5.0, s * 6.9))
                x.floor(c + e * DC - 1.2, a, c + e * DC + 1.2, b)
                a, b = sorted((s * 1.9, s * 3.62))
                p, q = sorted((c + e * 3.3, c + e * 4.5))
                x.floor(p, a, q, b)
            z0, z1 = sorted((s * 1.55, s * 4.7))
            x.floor(c - 3.5, z0, c + 3.5, z1, UP)
            z0, z1 = sorted((s * 4.5, s * 6.9))
            x.floor(c - 1.0, z0, c + 1.0, z1, UP)
        for e in (-1, 1):
            p, q = sorted((c + e * 3.0, c + e * 3.6))
            x.floor(p, -2.2, q, 2.2)
            p, q = sorted((c + e * 3.0, c + e * 4.5))
            x.floor(p, -.85, q, .85, UP)
            p, q = sorted((c + e * 3.0, c + e * 3.6))
            x.floor(p, -2.0, q, 2.0, UP)
        x.floor(c - 3.3, .12, c + 1.45, 1.18, 0, UP)
        x.floor(c + 1.40, .12, c + 3.3, 1.8, UP)
        x.floor(c - 1.45, -1.18, c + 3.3, -.12, UP, 0)
        x.floor(c - 3.3, -1.8, c - 1.40, -.12, UP)
    for s in (-1, 1):
        a, b = sorted((s * 2.45, s * 4.25))
        x.floor(-14.2, a, -3.8, b)
        a, b = sorted((s * 1.75, s * 3.0))
        x.floor(3.8, a, 14.2, b)
        a, b = sorted((s * 1.12, s * 2.95))
        x.floor(21.8, a, 28.4, b)
        a, b = sorted((s * 1.9, s * 3.62))
        x.floor(-23.4, a, -21.8, b)
    x.floor(4.2, -1.8, 13.8, 1.8)
    x.floor(-3.8 - 10.4, -.7, -3.8, .7, UP)
    x.floor(3.8, -.7, 14.2, .7, UP)
    x.floor(-23.4, -3.5, -22.3, 3.5)
    x.floor(-30.1, -.85, -22.4, .85)
    x.floor(-29.9, -3.0, -28.0, 3.0)
    x.floor(27.4, -2.9, 30.1, 2.9)
    for a, b in ((-27.0, -21.8), (21.8, 27.0)):
        x.floor(a, -.75, b, .75, UP)
