"""Hulls of flat faces for the samples of the local lines: an eight-sided body cut
from rings, and light plates of different depth on a dark skin (the CityFlight
station of Area18 and the Orison shuttle are both plated like this).

A face is a quad (a, b, c, d): a-b its foot from left to right for who looks at it
from outside or the other way, d-c its head. u runs along the foot, v up.
"""
import numpy as np

from look_rooms import facet


def ring8(y, ax, az, cx, cz):
    """An eight-sided ring at height y: the middle of the long sides reaches cx, of the ends cz."""
    return [np.array(p, float) for p in ((-cx, y, az), (cx, y, az), (ax, y, cz), (ax, y, -cz), (cx, y, -az), (-cx, y, -az), (-ax, y, -cz), (-ax, y, cz))]


SIDES = ('+z', '+x+z', '+x', '+x-z', '-z', '-x-z', '-x', '-x+z')


def faces(low, high):
    """The eight faces between two rings, by name: which way each one looks."""
    n = len(low)
    return {SIDES[i]: (low[i], low[(i + 1) % n], high[(i + 1) % n], high[i]) for i in range(n)}


def at(Q, u, v):
    a, b, c, d = Q
    return (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v


def part(Q, u0, u1, v0=0.0, v1=1.0):
    Q = [np.asarray(p, float) for p in Q]
    return at(Q, u0, v0), at(Q, u1, v0), at(Q, u1, v1), at(Q, u0, v1)


def size(Q):
    a, b, c, d = Q
    return (np.linalg.norm(b - a) + np.linalg.norm(c - d)) / 2, (np.linalg.norm(d - a) + np.linalg.norm(c - b)) / 2


def out(Q, heart):
    a, b, c, d = Q
    n = np.cross(c - a, d - b)
    n = n / np.linalg.norm(n)
    return n if n @ ((a + b + c + d) / 4 - np.asarray(heart, float)) > 0 else -n


def plate(k, Q, heart, d0=.0, d1=.10, mat='white', gap=.02, cut=.035, dens=None):
    """A plate that stands d1 out of the face: its front and four slanted edges. gap: how much is left free round it."""
    Q = [np.asarray(p, float) for p in Q]
    L, H = size(Q)
    g, h = min(.45, gap / max(L, 1e-6)), min(.45, gap / max(H, 1e-6))
    n = out(Q, heart)
    B = [p + n * d0 for p in part(Q, g, 1 - g, h, 1 - h)]
    e, f = min(.4, cut / L), min(.4, cut / H)
    F = [p + n * (d1 - d0) for p in part(B, e, 1 - e, f, 1 - f)]
    facet(k, F, mat, n, dens)
    m = sum(F) / 4
    for i in range(4):
        j = (i + 1) % 4
        to = (B[i] + B[j]) / 2 - m
        facet(k, [B[i], B[j], F[j], F[i]], mat, to - n * (to @ n) + n * .3, dens)


def field(k, Q, heart, cols=1, rows=1, mats='white', deep=(.10,), gap=.02, cut=.035, dens=None, skip=()):
    """Plates over a face. cols, rows: how many or their relative sizes; mats, deep: taken in turn; skip: (column, row) left dark."""
    def marks(q):
        q = [1] * q if isinstance(q, int) else list(q)
        return np.concatenate([[0], np.cumsum(q)]) / sum(q)
    U, V, i = marks(cols), marks(rows), 0
    for r, (v0, v1) in enumerate(zip(V, V[1:])):
        for c, (u0, u1) in enumerate(zip(U, U[1:])):
            m = mats if isinstance(mats, str) else mats[i % len(mats)]
            if m and (c, r) not in skip:
                plate(k, part(Q, u0, u1, v0, v1), heart, .0, deep[i % len(deep)], m, gap, cut, dens)
            i += 1


def under(k, Q, heart, mat='dark', t=.10, back='dark', dens=3):
    """The dark skin the plates stand on, closed from inside too."""
    Q = [np.asarray(p, float) for p in Q]
    n = out(Q, heart)
    facet(k, Q, mat, n, dens)
    if back:
        facet(k, [p - n * t for p in Q], back, -n, dens)


def strip(k, Q, heart, mat, d=.02, dens=None):
    """A flat strip of paint or light that lies d over a face."""
    Q = [np.asarray(p, float) for p in Q]
    n = out(Q, heart)
    facet(k, [p + n * d for p in Q], mat, n, dens)


def edge(k, p, q, wide, high, mat, heart, **o):
    """A bar along an edge of the hull; it looks away from the heart."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    A = (q - p) / np.linalg.norm(q - p)
    up = (p + q) / 2 - np.asarray(heart, float)
    up = up - A * (up @ A)
    k.bar(p, q, wide, high, mat, up=up, **o)


def giant_face(k, w, a, b, y0, y1, r, vent=.24, warm=False, dens=1.4):
    """One side of a giant as its neighbours have it: piers the whole height, tall calm plates between them, a few fields of slats, a pale belt, a hung room with a light."""
    n = max(2, round((b - a) / 8.6))
    T = np.linspace(a, b, n + 1)
    w.box(a, b, y0, y1, .95, 1.15, 'dark', 0, dens=.8)
    for i, (p, q) in enumerate(zip(T, T[1:])):
        y = y1
        while y > y0 + 1:
            h = min(r.choice((13.0, 19.0, 26.0)), y - y0)
            h = y - y0 if y - y0 - h < 6 else h
            if r.random() < vent and h > 8:
                w.box(p + .5, q - .5, y - h + .1, y - .1, .55, .95, 'dark', .02, dens=dens)
                m = int((h - 1.6) / 1.7)
                for j in range(m):
                    v = y - h + .9 + j * 1.7
                    w.box(p + 1.0, q - 1.0, v, v + .85, .02, .6, 'slate', .04, dens=dens)
                    if warm and j % 2:
                        w.box(p + 1.2, q - 1.2, v + 1.0, v + 1.35, .40, .54, 'furnace', 0)
            else:
                w.box(p + .5, q - .5, y - h + .1, y - .1, .10, .95, 'wall', .10, dens=dens)
                if h > 15:
                    w.box(p + 1.5, q - 1.5, y - h + 2.2, y - 2.6, -.12, .2, 'concrete', .08, dens=dens)
            y -= h
    for i, t in enumerate(T):
        y, o = y1, .72 if i in (0, n) else .55
        while y > y0 + 1:
            h = min(33.0, y - y0)
            h = y - y0 if y - y0 - h < 8 else h
            w.box(t - o, t + o, y - h + .08, y - .08, -.95, .6, 'cloth', .14, dens=dens)
            for v in np.arange(y - h + 5, y - 2, 11.0):
                if i % 2:
                    w.box(t - .14, t + .14, v, v + 1.5, -1.0, -.94, 'amber', 0)
            y -= h
    H = y1 - y0
    for j in range(max(1, round(H / 45))):
        v, i = y1 - H * (j + r.uniform(.35, .75)) / max(1, round(H / 45)), r.randrange(max(1, n - 1))
        w.box(T[i] + .56, T[min(n, i + 2)] - .56, v, v + 2.3, -.40, .3, 'white', .08, dens=dens)
    for j in range(max(1, round(H / 60))):
        i = r.randrange(n)
        p, q, v = T[i] + 1.0, T[i + 1] - 1.0, y1 - H * (j + r.uniform(.3, .8)) / max(1, round(H / 60))
        w.box(p, q, v, v + 4.4, -3.4, .3, 'cloth', .16, dens=dens)
        w.box(p - .15, q + .15, v + 4.2, v + 4.7, -3.6, .3, 'dark', .08, dens=dens)
        w.box(p + .8, q - .8, v + 1.3, v + 2.9, -3.45, -3.3, 'window', 0)
        w.box((p + q) / 2 - .15, (p + q) / 2 + .15, v + 1.2, v + 3.0, -3.52, -3.3, 'dark', .02)
        for t in (p + .6, q - .6):
            k.bar(w.p(t, v + .1, -3.0), w.p(t, v - 3.2, .2), .4, .4, 'dark', cut=.05)


def giant(k, xa, xb, za, zb, steps, seed=0, warm=False, lid=True):
    """The body of a works that goes down into the haze: steps (head, foot, how much wider), each stands on a dark ledge. lid: False leaves the top open."""
    from look_parts import wall_at
    import random
    r = random.Random(seed)
    for n, (y1, y0, g) in enumerate(steps):
        A, B, C, D = xa - g, xb + g, za - g, zb + g
        for o, along, into, a, b in (((0, 0, D), (1, 0, 0), (0, 0, -1), A, B), ((0, 0, C), (1, 0, 0), (0, 0, 1), A, B), ((A, 0, 0), (0, 0, 1), (1, 0, 0), C, D), ((B, 0, 0), (0, 0, 1), (-1, 0, 0), C, D)):
            giant_face(k, wall_at(k, o, along, into), a, b, y0, y1, r, vent=(.26, .10, 0)[min(n, 2)], warm=warm and n == 0, dens=(1.5, 1.2, .8)[min(n, 2)])
        if n or lid:
            k.box((A - 1.1, y1 - .5, C - 1.1), (B + 1.1, y1 + .25, D + 1.1), 'dark', .12, dens=1.2)
        else:
            for a, b, c, d in ((A - 1.1, B + 1.1, C - 1.1, C + .2), (A - 1.1, B + 1.1, D - .2, D + 1.1), (A - 1.1, A + .2, C + .2, D - .2), (B - .2, B + 1.1, C + .2, D - .2)):
                k.box((a, y1 - .5, c), (b, y1 + .25, d), 'dark', .10, dens=1.6)
        if n:
            for s, z in ((1, D), (-1, C)):
                k.box((A, y1 + .3, z + s * .75 - .08), (B, y1 + .42, z + s * .75 + .08), 'amber', 0)
