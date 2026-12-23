#!/usr/bin/env python3
"""The seven containers all goods travel in (src/cases.mjs, src/region/net/crates.mjs).

    blender --background --factory-startup --python make_cases.py -- [samples]   the shading of the corners
    python -X utf8 make_cases.py                                                  shapes, stencils, the files
    python -X utf8 make_cases.py count                                            how many triangles

One frame, seven bodies: a crate, an open bin, a tank, a cold box, a sealed
case, a rack of batteries, a box of charges. They ride on trucks, belts and
ships, so no lamp's light is baked, only what a corner hides from the sky.
The look is that of the cargo containers of Star Citizen (docs/plans/showcase:
references by links): a heavy outer frame with cut corners, two big latches in
the good's colour, sunken doors, stencils, no dirt.

The sizes are the game's and stay: 1.16 m a side, doors at 0.532, a display
at 0.39 and a name at 0.09 on every side, the hinge at 0.48, the tap, the
socket. A side's own axes: x along it, y up, z out of it.

What is not a shape is in two pictures that all seven share: `cases_shade`
(the shading) and `cases_draw` (the tilt of round edges, bolts and grooves,
and one ink: light on dark paint, dark on light). Every flat face has its own
piece of them; mirrored and turned copies read the same piece.
"""
import json
import math
import os
import struct
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SHADE = os.path.join(tempfile.gettempdir(), 'cascade-cases-shade.npy')
SIZE = 2048
GUT = 3                       # texels round every piece
H, F, B = .58, .532, .520     # half a side; the front of a door; its sunken middle
HINGE = .48
X0, X1, Y0, Y1 = .0065, .4795, -.476, .296   # the right leaf
ROUND = .0042                 # how wide a worn-round edge is

# ---------- paint: colour, roughness, metal, the good's colour, own light ----------

PAINT = {
    'frame': (0x2b3239, .52, .2), 'cast': (0x171b1f, .5, .3), 'lid': (0x23292f, .6, .1), 'pad': (0x59636c, .55, .1), 'under': (0x121518, .8, 0),
    'tint': (0xffffff, .4, 0, 1), 'tint_d': (0xb4b4b4, .48, 0, 1), 'tint_k': (0x6c6c6c, .55, 0, 1),
    'bezel': (0x14181c, .38, .1), 'glass': (0x0b1013, .14, 0), 'steel': (0xb9c0c7, .3, .85), 'iron': (0x6d757d, .42, .7),
    'dark': (0x20262c, .55, .1), 'black': (0x0c0e10, .7, 0), 'rubber': (0x101316, .85, 0), 'orange': (0xe8752a, .45, 0), 'white': (0xeef1f3, .45, 0),
    'rim': (0xc3cad0, .45, .08), 'base': (0x8b959d, .5, .08), 'bed': (0x232a31, .5, .1), 'inner': (0xb6bec5, .6, 0),
    'wall': (0xd0d6db, .6, 0, 0, .2), 'lamp': (0xfff3df, .5, 0, 0, 2.4), 'ice': (0x58c8ff, .4, 0, 0, 2.2), 'green': (0x45e07a, .4, 0, 0, 2.2), 'red': (0xff4a36, .4, 0, 0, 2.2),
    'rock': (0x9a9a9a, .92, 0, 2), 'gem': (0xc8c8c8, .7, 0, 1),
}
# What a kind paints its own way.
KIND = {
    'crate': {'pad': (0xa9b2b9, .5, .1)},
    'cold': {'frame': (0xd9e0e5, .42, 0), 'cast': (0x5d6a74, .5, .2), 'lid': (0x9fabb4, .55, 0), 'pad': (0xe6ecef, .45, 0), 'rim': (0xf0f4f6, .38, 0), 'base': (0xcfd8dd, .45, 0), 'bed': (0x2b3b47, .45, 0), 'inner': (0xe6ecf0, .5, 0), 'wall': (0xf1f5f7, .5, 0, 0, .22), 'lamp': (0xbfe9ff, .5, 0, 0, 2.4)},
    'sealed': {'frame': (0x7c868f, .38, .55), 'cast': (0x23292f, .45, .3), 'lid': (0x1b1f24, .6, .1), 'pad': (0x343c44, .5, .15), 'rim': (0x8d979f, .32, .75), 'base': (0x252b31, .5, .15), 'bed': (0x14181c, .5, .1), 'inner': (0x3b424a, .6, 0), 'wall': (0x3f474f, .6, 0, 0, .22)},
    'rack': {'frame': (0xf2c230, .45, 0), 'cast': (0x1b1f24, .5, .3), 'lid': (0x23292f, .6, .1), 'pad': (0xd6a920, .5, 0), 'rim': (0x333b43, .45, .3), 'base': (0x2a3138, .5, .2), 'bed': (0x1d2328, .5, .1), 'inner': (0x2a3037, .6, 0), 'wall': (0x2a3037, .6, 0, 0, .25)},
    'charge': {'frame': (0x1a1e23, .5, .2), 'cast': (0x0f1215, .5, .3), 'lid': (0x15181c, .6, .1), 'pad': (0x9c281f, .5, 0), 'rim': (0xb02c21, .45, 0), 'base': (0x86221a, .5, 0), 'bed': (0x15181c, .5, .1), 'inner': (0x7c241c, .6, 0), 'wall': (0x6a3a33, .6, 0, 0, .22)},
    'bin': {'frame': (0x343c44, .52, .2), 'rim': (0x9fa8af, .5, .08), 'base': (0x79838b, .55, .08)},
    'tank': {'rim': (0xeef2f4, .3, 0), 'base': (0xc9d1d7, .42, 0), 'lid': (0x39424b, .55, .1)},
}
SLOTS = list(PAINT)

# ---------- shapes ----------


class Tile:
    """A piece of the pictures. Its axes are metres; a shape and its copies share it."""

    def __init__(self, u0, v0, u1, v1, dens, soft=(), ops=()):
        self.u0, self.v0, self.u1, self.v1, self.dens, self.soft, self.ops = u0, v0, u1, v1, dens, list(soft), list(ops)
        self.box = None


class Patch:
    """Triangles of one paint on one piece."""

    def __init__(self, p, n, uv, tri, mat, tile, only=False):
        self.p, self.n, self.uv, self.tri, self.mat, self.tile, self.only = p, n, uv, tri, mat, tile, only

    def moved(self, R, t=(0, 0, 0)):
        R = np.array(R, float)
        tri = self.tri if np.linalg.det(R) > 0 else self.tri[:, ::-1]
        return Patch(self.p @ R.T + np.array(t, float), self.n @ R.T, self.uv, tri, self.mat, self.tile, self.only)


def ears(q):
    """Triangles of a simple polygon given counterclockwise."""
    ix, out = list(range(len(q))), []
    cross = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(ix) > 3:
        best = None
        for k in range(len(ix)):
            a, b, c = ix[k - 1], ix[k], ix[(k + 1) % len(ix)]
            area = cross(q[a], q[b], q[c])
            if area <= 1e-12:
                continue
            if any(cross(q[a], q[b], q[p]) >= -1e-12 and cross(q[b], q[c], q[p]) >= -1e-12 and cross(q[c], q[a], q[p]) >= -1e-12 for p in ix if p not in (a, b, c)):
                continue
            # The fattest ear first: long slivers shade badly.
            size = max(math.dist(q[a], q[b]), math.dist(q[b], q[c]), math.dist(q[c], q[a])) ** 2 / area
            if best is None or size < best[0]:
                best = (size, k, (a, b, c))
        if best is None:
            break
        out.append(best[2])
        ix.pop(best[1])
    out.append(tuple(ix))
    return np.array(out, int)


AXES = {'z': lambda a, b, c: (a, b, c), 'y': lambda a, b, c: (a, c, -b), 'x': lambda a, b, c: (c, b, -a), '-y': lambda a, b, c: (a, -c, b), '-z': lambda a, b, c: (-a, b, -c)}


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def octo(x0, y0, x1, y1, bl=0, br=0, tr=0, tl=0):
    """A rectangle with cut corners: always eight points, some of them twice."""
    return [(x0 + bl, y0), (x1 - br, y0), (x1, y0 + br), (x1, y1 - tr), (x1 - tr, y1), (x0 + tl, y1), (x0, y1 - tl), (x0, y0 + bl)]


def grown(q, d):
    """A convex outline with every edge moved out by d."""
    q = [p for i, p in enumerate(q) if math.dist(p, q[i - 1]) > 1e-6]
    n, out = len(q), []
    for i in range(n):
        a, b, c = np.array(q[i - 1]), np.array(q[i]), np.array(q[(i + 1) % n])
        e, f = (b - a) / math.dist(a, b), (c - b) / math.dist(b, c)
        n0, n1 = np.array((e[1], -e[0])), np.array((f[1], -f[0]))
        s = n0 + n1
        out.append(tuple(b + s * d / max(.2, 1 + n0 @ n1)))
    return out


class Part:
    def __init__(self):
        self.q = []

    def add(self, *parts):
        for p in parts:
            self.q += p.q
        return self

    def flat(self, pts, mat, dens=1.0, ops=(), soft=None):
        """One flat face, its points counterclockwise from outside; `soft`: which of its edges are round."""
        P = np.array(pts, float)
        keep = [i for i in range(len(P)) if np.linalg.norm(P[i] - P[i - 1]) > 1e-6]
        if len(keep) < 3:
            return self
        soft = [True] * len(P) if soft is None else [bool(s) for s in soft]
        # An edge belongs to its first point; a doubled point gives its edge up.
        soft = [soft[i] if np.linalg.norm(P[(i + 1) % len(P)] - P[i]) > 1e-6 else soft[(i + 1) % len(P)] for i in keep]
        P = P[keep]
        n = np.zeros(3)
        for i in range(len(P)):
            n += np.cross(P[i - 1], P[i])
        n /= np.linalg.norm(n)
        U, V = frame_of(n)
        uv = np.stack([P @ U, P @ V], 1)
        edges = []
        for i, s in enumerate(soft):
            if s:
                a, b = uv[i], uv[(i + 1) % len(uv)]
                e = (b - a) / np.linalg.norm(b - a)
                edges.append((*a, *b, e[1], -e[0]))
        (u0, v0), (u1, v1) = uv.min(0), uv.max(0)
        self.q.append(Patch(P, np.repeat(n[None], len(P), 0), uv, ears(uv), mat, Tile(u0, v0, u1, v1, dens, edges, ops)))
        return self

    def prism(self, q, c0, c1, mat, axis='z', side=None, skip=(), dens=1.0, sdens=None, ops=(), slope=0, back=False, front=True):
        """An outline from depth c0 out to c1: its front, its sides; `slope` widens the foot."""
        A, n = AXES[axis], len(q)
        q = [p for i, p in enumerate(q) if math.dist(p, q[i - 1]) > 1e-6] if slope else q
        n = len(q)
        foot = grown(q, slope) if slope else q
        skip = {s % n for s in skip}
        if front:
            self.flat([A(*p, c1) for p in q], mat, dens, ops, [i not in skip for i in range(n)])
        for i in range(n):
            if i in skip or math.dist(q[i], q[(i + 1) % n]) < 1e-6:
                continue
            a, b, a1, b1 = foot[i], foot[(i + 1) % n], q[i], q[(i + 1) % n]
            self.flat([A(*a, c0), A(*b, c0), A(*b1, c1), A(*a1, c1)], side or mat, sdens or dens * .8, (), [0, 1, 1, 1])
        if back:
            self.flat([A(*p, c0) for p in reversed(q)], mat, dens * .5)
        return self

    def ring(self, o, h, c0, c1, mat, axis='z', side=None, slope=0, dens=1.0, ops=(), out=True, inn=True, skip=()):
        """A frame between two outlines with as many points: the front in pieces, both walls."""
        A, n = AXES[axis], len(o)
        base = [tuple(np.array(p) + np.array(d) * slope) for p, d in zip(h, inward(h))] if slope else h
        for i in range(n):
            j = (i + 1) % n
            quad = [o[i], o[j], h[j], h[i]]
            if polygon(quad) > 1e-8:
                mine = [op for op in ops if inside(op_at(op), quad)]
                self.flat([A(*p, c1) for p in quad], mat, dens, mine, [out and i not in skip, 0, inn, 0])
            if out and i not in skip and math.dist(o[i], o[j]) > 1e-6:
                self.flat([A(*o[i], c0), A(*o[j], c0), A(*o[j], c1), A(*o[i], c1)], side or mat, dens * .7, (), [0, 1, 1, 1])
            if inn and math.dist(h[i], h[j]) > 1e-6 and abs(polygon([o[i], o[j], h[j], h[i]])) > 1e-8:
                self.flat([A(*base[j], c0), A(*base[i], c0), A(*h[i], c1), A(*h[j], c1)], side or mat, dens * .8, (), [0, 0, 1, 0])
        return self

    def box(self, a, b, mat, faces='xXyYzZ', dens=.8, ops=()):
        """A plain box; `faces`: which are drawn (x is the lower side along x, X the upper)."""
        (x0, y0, z0), (x1, y1, z1) = a, b
        Q = {'z': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], 'Z': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
             'x': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], 'X': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)],
             'y': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], 'Y': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)]}
        for f in faces:
            self.flat(Q[f], mat, dens, ops if f == 'Z' else ())
        return self

    def solid(self, planes, mat, dens=1.0, ops=None, drop=()):
        """What is left of space by planes (nx, ny, nz, d): a cut block."""
        for i, (nx, ny, nz, d) in enumerate(planes):
            if i in drop:
                continue
            n = np.array((nx, ny, nz), float)
            l = np.linalg.norm(n)
            n, d = n / l, d / l
            U, V = frame_of(n)
            q = [n * d + U * a + V * b for a, b in ((-3, -3), (3, -3), (3, 3), (-3, 3))]
            for j, (mx, my, mz, e) in enumerate(planes):
                if j != i and q:
                    m, out = np.array((mx, my, mz), float), []
                    for k in range(len(q)):
                        a, b = q[k - 1], q[k]
                        s, t = m @ a - e, m @ b - e
                        if (s > 1e-9) != (t > 1e-9):
                            out.append(a + (b - a) * (s / (s - t)))
                        if t <= 1e-9:
                            out.append(b)
                    q = out
            if len(q) >= 3:
                self.flat(q, mat, dens, (ops or {}).get(i, ()))
        return self

    def tube(self, c, axis, r, c0, c1, mat, seg=12, r1=None, caps=(False, True), dens=.8, ops=(), a0=0.0, a1=math.tau):
        """A round thing from c0 to c1 along an axis through c (its two other coordinates)."""
        A, r1 = AXES[axis], r if r1 is None else r1
        a = np.linspace(a0, a1, seg + 1)
        P, N, uv = [], [], []
        tilt = math.atan2(r - r1, c1 - c0)
        for x, ang in zip(np.linspace(0, 1, seg + 1), a):
            s, t = math.cos(ang), math.sin(ang)
            for q, (cc, rr) in enumerate(((c0, r), (c1, r1))):
                P.append(A(c[0] + s * rr, c[1] + t * rr, cc))
                o, e = np.array(A(0, 0, 0)), np.array(A(s * math.cos(tilt), t * math.cos(tilt), math.sin(tilt)))
                N.append(e - o)
                uv.append((x * (a1 - a0) * max(r, r1), q * math.hypot(c1 - c0, r - r1)))
        tri = []
        for i in range(seg):
            q = i * 2
            tri += [(q, q + 2, q + 3), (q, q + 3, q + 1)]
        uv = np.array(uv)
        w, h = uv.max(0)
        soft = [(0, h, w, h, 0, 1)] if caps[1] else []
        self.q.append(Patch(np.array(P), np.array(N), uv, np.array(tri), mat, Tile(0, 0, w, h, dens, soft)))
        ring = [(c[0] + math.cos(x) * r1, c[1] + math.sin(x) * r1) for x in a[:-1]]
        if caps[1]:
            self.flat([A(*p, c1) for p in ring], mat, dens, ops)
        if caps[0]:
            self.flat([A(c[0] + math.cos(x) * r, c[1] + math.sin(x) * r, c0) for x in a[:-1][::-1]], mat, dens)
        return self

    def lathe(self, prof, mat, seg, a0, a1, dens=.7, ops=()):
        """A profile of (radius, height) turned about the middle; smooth."""
        prof = np.array(prof, float)
        d = np.diff(prof, axis=0)
        fn = np.stack([d[:, 1], -d[:, 0]], 1)
        fn = -fn / np.linalg.norm(fn, axis=1, keepdims=True)
        vn = np.concatenate([fn[:1], fn[:-1] + fn[1:], fn[-1:]])
        vn /= np.linalg.norm(vn, axis=1, keepdims=True)
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(d, axis=1))])
        R, P, N, uv, tri = prof[:, 0].max(), [], [], [], []
        for x in np.linspace(a0, a1, seg + 1):
            for (r, y), (nr, ny), s in zip(prof, vn, l):
                P.append((math.sin(x) * r, y, math.cos(x) * r)); N.append((math.sin(x) * nr, ny, math.cos(x) * nr)); uv.append(((x - a0) * R, -s))
        k = len(prof)
        for i in range(seg):
            for j in range(k - 1):
                a = i * k + j
                tri += [(a, a + 1, a + k + 1), (a, a + k + 1, a + k)]
        uv = np.array(uv)
        self.q.append(Patch(np.array(P), np.array(N), uv, np.array(tri), mat, Tile(*uv.min(0), *uv.max(0), dens, (), ops)))
        return self

    def moved(self, R, t=(0, 0, 0)):
        o = Part()
        o.q = [p.moved(R, t) for p in self.q]
        return o

    def turned(self, q):
        s, c = round(math.sin(q * math.pi / 2)), round(math.cos(q * math.pi / 2))
        return self.moved([[c, 0, s], [0, 1, 0], [-s, 0, c]])

    def mirrored(self):
        return self.moved(np.diag([-1, 1, 1]))

    def count(self):
        return sum(len(p.tri) for p in self.q)


def frame_of(n):
    """The axes of a face's piece: v goes up where it can."""
    if abs(n[1]) > .9:
        U = np.array((1., 0, 0))
        U = U - n * (U @ n)
        U /= np.linalg.norm(U)
        return U, np.cross(n, U)
    V = np.array((0, 1., 0)) - n * n[1]
    V /= np.linalg.norm(V)
    return np.cross(V, n), V


def polygon(q):
    return sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(len(q))) / 2


def inward(q):
    """For every point of a hole's outline (doubled points too), the way to its middle."""
    n, out = len(q), []
    for i in range(n):
        a, b = i, i
        while math.dist(q[a - 1], q[i]) < 1e-6:
            a -= 1
        while math.dist(q[(b + 1) % n], q[i]) < 1e-6:
            b += 1
        p0, p, p1 = np.array(q[a - 1]), np.array(q[i]), np.array(q[(b + 1) % n])
        e, f = (p - p0) / math.dist(p, p0), (p1 - p) / math.dist(p1, p)
        n0, n1 = np.array((-e[1], e[0])), np.array((-f[1], f[0]))
        out.append(tuple((n0 + n1) / max(.2, 1 + n0 @ n1)))
    return out


def inside(p, q):
    return all((q[i][0] - q[i - 1][0]) * (p[1] - q[i - 1][1]) - (q[i][1] - q[i - 1][1]) * (p[0] - q[i - 1][0]) >= -1e-9 for i in range(len(q)))


def op_at(op):
    return op[1][0] if isinstance(op[1], (list, tuple)) else (op[1], op[2])


# ---------- the frame all share ----------


def chassis():
    """A quarter of the frame: the post and the castings between side 0 and side 1, the beams and the header of side 0."""
    k = Part()
    pts = [(.484, .470), (.486, .536), (.512, .572), (.549, .572), (.572, .549), (.572, .512), (.536, .486), (.470, .484)]
    bars = [('slot', 0, y, .0065, .032) for y in (-.27, 0, .27)]
    for i in range(7):
        (ax, az), (bx, bz) = pts[i], pts[i + 1]
        ops = ()
        if i in (2, 4):
            u = (ax + bx) / 2 if i == 2 else -(az + bz) / 2
            ops = [('line', [(u, -.36), (u, .36)], .008, .003)] + [('bolt', u, y, .0065) for y in (-.40, .40)]
        k.flat([(ax, -.45, az), (bx, -.45, bz), (bx, .45, bz), (ax, .45, az)], 'frame', .8, ops, [0, 1, 0, 1])
    for s in (1, -1):
        c, g, r = .036, .905, 1 / math.sqrt(2)
        ov = lambda u, v: [('hole', u, v, .026, .015)]
        k.solid([(1, 0, 0, H), (0, s, 0, H), (0, 0, 1, H), (-1, 0, 0, -.435), (0, -s, 0, -.435), (0, 0, -1, -.435),
                 (1, s, 0, 2 * H - c), (0, s, 1, 2 * H - c), (1, 0, 1, 2 * H - c), (1, s, 1, 3 * H - .088), (-1, -s, 0, -g), (0, -s, -1, -g)],
                'cast', 1.1, {0: ov(-.503, s * .503), 2: ov(.503, s * .503), 1: ov(.503, -s * .503)})
    # The upper beam: a slot for a hand in its middle.
    L = .44
    k.flat([(-L, .486, .572), (L, .486, .572), (L, .543, .572), (-L, .543, .572)], 'frame', .9,
           [('slot', 0, .514, .085, .012)] + [('bolt', x, .514, .007) for x in (-.40, -.135, .135, .40)] + [('line', [(-.37, .514), (-.17, .514)], .009, .003), ('line', [(.17, .514), (.37, .514)], .009, .003)], [1, 0, 1, 0])
    k.flat([(-L, .543, .572), (L, .543, .572), (L, .572, .543), (-L, .572, .543)], 'frame', .5, (), [1, 0, 1, 0])
    k.flat([(-L, .572, .543), (L, .572, .543), (L, .572, .486), (-L, .572, .486)], 'frame', .5, (), [1, 0, 1, 0])
    k.flat([(-L, .486, .520), (L, .486, .520), (L, .486, .572), (-L, .486, .572)], 'frame', .4, (), [0, 0, 1, 0])
    k.flat([(L, .54, .486), (-L, .54, .486), (-L, .572, .486), (L, .572, .486)], 'frame', .4, (), [0, 0, 1, 0])
    # The lower beam with two pockets for a loader's forks.
    low = [(-L, -.572), (-.350, -.572), (-.326, -.512), (-.134, -.512), (-.110, -.572), (.110, -.572), (.134, -.512), (.326, -.512), (.350, -.572), (L, -.572), (L, -.486), (-L, -.486)]
    k.flat([(x, y, .572) for x, y in low], 'frame', .9, [('text', 0, -.529, .030, 'К-116', 0), ('ink', [(-.095, -.541), (-.083, -.517), (-.071, -.541)]), ('ink', [(.071, -.541), (.083, -.517), (.095, -.541)])]
           + [('bolt', s * x, -.529, .008) for s in (-1, 1) for x in (.385,)] + [('hazard', s * .23 - .085, -.505, s * .23 + .085, -.493, .022) for s in (-1, 1)])
    for i in (1, 2, 3, 5, 6, 7):
        a, b = low[i], low[i + 1]
        k.flat([(*a, .47), (*b, .47), (*b, .572), (*a, .572)], 'dark', .5, (), [0, 0, 1, 0])
    for s in (-1, 1):
        k.flat([(s * .23 - .12, -.572, .47), (s * .23 + .12, -.572, .47), (s * .23 + .12, -.505, .47), (s * .23 - .12, -.505, .47)], 'black', .3, (), [0] * 4)
    for a, b in ((-L, -.35), (-.11, .11), (.35, L)):
        k.flat([(a, -.572, .486), (b, -.572, .486), (b, -.572, .572), (a, -.572, .572)], 'under', .2, (), [0] * 4)
    k.flat([(-.484, -.486, .572), (.484, -.486, .572), (.484, -.486, .470), (-.484, -.486, .470)], 'frame', .5, (), [1, 0, 0, 0])
    # The header: a band in the good's colour, a dark screen in a deep frame.
    k.flat([(-.4815, .300, .528), (.4815, .300, .528), (.4815, .490, .528), (-.4815, .490, .528)], 'tint_d', .45, (), [1, 0, 0, 0])
    k.flat([(-.484, .300, .470), (.484, .300, .470), (.484, .300, .528), (-.484, .300, .528)], 'tint_d', .3, (), [0, 0, 1, 0])
    out, hole = octo(-.328, .305, .328, .477, .02, .02, .02, .02), octo(-.304, .3180, .304, .4620, .004, .004, .004, .004)
    k.ring(out, hole, .528, .550, 'bezel', slope=0, ops=[('bolt', s * .316, y, .0055) for s in (-1, 1) for y in (.34, .39, .44)])
    k.flat([(-.304, .318, .5375), (.304, .318, .5375), (.304, .462, .5375), (-.304, .462, .5375)], 'glass', .3, (), [0] * 4)
    return k


def latch():
    """The right latch of a header: a block, a lip, three teeth."""
    k = Part()
    k.prism([(.339, .309), (.476, .309), (.476, .420), (.423, .473), (.339, .473)], .528, .543, 'tint_d', slope=.004, ops=[('bolt', .350, .321, .005), ('bolt', .465, .321, .005)])
    for x in (.3665, .4075, .4485):
        k.prism(octo(x - .0125, .331, x + .0125, .398, .004, .004), .543, .5635, 'tint', slope=.002)
    k.prism([(.346, .405), (.4705, .405), (.4705, .4175), (.4205, .4675), (.346, .4675)], .543, .5585, 'tint', slope=.005, ops=[('slot', .394, .436, .026, .0065)])
    return k


def socket():
    """What a rack has instead: a plug for a vehicle."""
    k, c = Part(), (.395, .39)
    k.prism([(.339, .309), (.476, .309), (.476, .420), (.423, .473), (.339, .473)], .528, .536, 'dark', slope=.004)
    k.ring(*(([(c[0] + math.cos(a) * r, c[1] + math.sin(a) * r) for a in np.linspace(0, math.tau, 17)[:-1]]) for r in (.058, .044)), .536, .552, 'orange', slope=.003)
    k.flat([(c[0] + math.cos(a) * .044, c[1] + math.sin(a) * .044, .5385) for a in np.linspace(0, math.tau, 17)[:-1]], 'black', 1, (), [0] * 16)
    for a in (90, 210, 330):
        k.tube((c[0] + math.cos(math.radians(a)) * .02, c[1] + math.sin(math.radians(a)) * .02), 'z', .0065, .5385, .549, 'steel', 8)
    return k


def lid():
    """The top: a plate, a round seat for a clamp or a beam in a ring of the good's colour."""
    k = Part()
    k.flat([(x, .545, -z) for x, z in octo(-.487, -.487, .487, .487, .05, .05, .05, .05)], 'lid', .3)
    ring = lambda r, n=24: [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(0, math.tau, n + 1)[:-1]]
    k.ring(ring(.178), ring(.128), .545, .5655, 'tint', axis='y', slope=.006, dens=.8)
    k.flat([(x, .552, -y) for x, y in ring(.128)], 'dark', .8, [('line', [(-.09, 0), (.09, 0)], .012, .004), ('line', [(0, -.09), (0, .09)], .012, .004)], [0] * 24)
    k.tube((0, 0), 'y', .052, .552, .5665, 'steel', 6, r1=.046, ops=[('hole', 0, 0, .022, .022)])
    return k


def pad():
    """A quarter of the top: a plate with a grip under the feet."""
    q = [(.026, .222), (.222, .026), (.452, .026), (.452, .372), (.372, .452), (.026, .452)]
    ops = [('studs', .235, .10, .43, .36, .034, .0075), ('studs', .10, .235, .235, .43, .034, .0075), ('bolt', .245, .045, .008), ('bolt', .045, .245, .008), ('bolt', .43, .045, .008), ('bolt', .045, .43, .008),
           ('ink', [(.444, .30), (.444, .369), (.369, .444), (.30, .444)])]
    return Part().prism(q, .545, .5575, 'pad', axis='y', slope=.004, dens=.75, ops=ops)


def floor():
    return Part().flat([(x, -.55, z) for x, z in octo(-.5, -.5, .5, .5, .05, .05, .05, .05)], 'under', .15)


# ---------- doors ----------


def grip(k, x, y0, y1, z0, z1, mat='steel', w=.02, t=.013):
    """A bar for a hand on two bent feet."""
    a, b = w / 2, .024
    out, inn = [(y0, z0), (y0 + b, z1), (y1 - b, z1), (y1, z0)], [(y0 + t * 1.6, z0), (y0 + b + t * .7, z1 - t), (y1 - b - t * .7, z1 - t), (y1 - t * 1.6, z0)]
    for i in range(3):
        (p, q), (r, s) = out[i], out[i + 1]
        k.flat([(x - a, p, q), (x + a, p, q), (x + a, r, s), (x - a, r, s)], mat, .8)
        (P, Q), (R, S) = inn[i], inn[i + 1]
        k.flat([(x - a, R, S), (x + a, R, S), (x + a, P, Q), (x - a, P, Q)], mat, .3)
        k.flat([(x + a, p, q), (x + a, P, Q), (x + a, R, S), (x + a, r, s)], mat, .6)
        k.flat([(x - a, P, Q), (x - a, p, q), (x - a, r, s), (x - a, R, S)], mat, .6)
    return k


def back(z=.492, mat='inner', ops=None):
    """What an open leaf shows from inside: its back and its edges."""
    k = Part()
    x1, y0, y1 = X1 - .0015, Y0 + .0015, Y1 - .0015
    k.flat([(x1, y0, z), (X0, y0, z), (X0, y1, z), (x1, y1, z)], mat, .45, ops if ops is not None else [
        ('pad', [(-.44, -.44), (-.045, -.44), (-.045, .26), (-.44, .26)], .004), ('line', [(-.42, -.42), (-.065, .24)], .02, .004), ('line', [(-.42, .24), (-.065, -.42)], .02, .004)])
    k.box((X0, y0, z), (x1, y1, F - .008), 'rubber', 'xXyY', .3)
    return k


def bed(k, z0=B, dens=.35):
    """Half of the seat of the name plate."""
    return k.prism([(X0, -.104), (.272, -.104), (.304, -.072), (.304, .250), (.272, .282), (X0, .282)], z0, .5345, 'bed', skip=(5,), slope=.003, dens=dens, sdens=.8,
                   ops=[('bolt', .291, y, .0055) for y in (-.06, .24)])


def hinges(k, ys=(-.30, .17), z=.5465, mat='iron'):
    for y in ys:
        k.prism(octo(.4475, y - .052, X1, y + .052, .008, 0, 0, .008), F - .002, z, mat, slope=.002, ops=[('line', [(.45, y + d), (.48, y + d)], .003, .002) for d in (-.017, .017)])


def hollow(k, x0, y0, x1, y1, z=B):
    """A dark place behind a handle."""
    return k.flat([(x0, y0, z + .0008), (x1, y0, z + .0008), (x1, y1, z + .0008), (x0, y1, z + .0008)], 'black', .5, (), [0] * 4)


def label(x0, y0, x1, y1, z, mat, ops, dens=1.25):
    """A stencil of one leaf only (a mirrored one could not be read)."""
    return Part().flat([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat, dens, ops, [0] * 4)


def rim(k, c=.034, hole=(.021, -.441, .441, .264), h=.05, z=F, slope=.007, mat='rim', ops=()):
    """The raised edge of a leaf round its sunken middle; the middle itself in two pieces, below the name and beside it."""
    x0, y0, x1, y1 = hole
    k.ring(octo(X0, Y0, X1, Y1, 0, c, c, 0), octo(x0, y0, x1, y1, 0, h, h, 0), B - .004, z, mat, slope=slope, ops=ops, skip=(6, 7))
    ends(k, y0, y1, z, slope, mat)


def ends(k, y0, y1, z, slope, mat='rim'):
    """Where the raised edge of a leaf stops at the joint."""
    for a, b in ((Y0, y0), (y1, Y1)):
        k.flat([(X0, a, B - .004), (X0, a + slope, z), (X0, b - slope, z), (X0, b, B - .004)], mat, .4, (), [0] * 4)


def middle(k, hole=(.021, -.441, .441, .264), h=.05, low=(), side=(), z=B, mat='base'):
    x0, y0, x1, y1 = hole
    k.flat([(x, y, z) for x, y in [(x0, y0), (x1 - h, y0), (x1, y0 + h), (x1, -.098), (x0, -.098)]], mat, 1, low, [0] * 5)
    k.flat([(x, y, z) for x, y in [(.268, -.098), (x1, -.098), (x1, y1 - h), (x1 - h, y1), (.268, y1)]], mat, 1, side, [0] * 5)


def leaf_crate():
    k, hole = Part(), (X0, -.441, .441, .264)
    middle(k, hole, low=[('line', [(.115, -.425), (.425, -.115)], .004, .002), ('bolt', .115, -.42, .0075), ('bolt', .415, -.118, .0075), ('line', [(.33, -.425), (.425, -.33)], .004, .002)],
           side=[('vent', .335, -.03, .415, .10, 6), ('bolt', .372, -.075, .0075), ('bolt', .372, .20, .0075), ('line', [(.32, .135), (.43, .135)], .004, .002)])
    rim(k, hole=hole, ops=[('bolt', .461, y, .007) for y in (-.40, -.18, .0, .245)] + [('bolt', x, -.4585, .007) for x in (.08, .24, .40)] + [('bolt', .372, .28, .006)])
    k.prism(rect(X0, -.441, .0205, -.1055), B, F, 'rim', skip=(0, 2, 3), dens=.8)
    bed(k)
    # Two slanting bands in the good's colour: with the other leaf they make an arrow down to the joint.
    k.prism([(.150, -.441), (.236, -.441), (.441, -.236), (.441, -.150)], B, .5298, 'tint', slope=.004, skip=(0, 2), ops=[('line', [(.193, -.441), (.441, -.193)], .004, .002)])
    k.prism([(.266, -.441), (.296, -.441), (.441, -.296), (.441, -.266)], B, .5270, 'tint_d', slope=.003, skip=(0, 2))
    hollow(k, .024, -.338, .094, -.112)
    grip(k, .055, -.322, -.120, B, .559)
    hinges(k)
    b = back()
    R = label(.108, -.290, .262, -.122, B + .0006, 'base', [('arrow', .140, -.172, .07), ('arrow', .180, -.172, .07), ('text', .160, -.232, .026, 'ВЕРХ', 0)])
    L = label(-.262, -.290, -.108, -.122, B + .0006, 'base', [('text', -.185, -.160, .036, 'К-116', 0), ('text', -.185, -.198, .0165, 'БРАТЬ ЗА УГЛЫ', 0), ('text', -.185, -.222, .0165, 'ИЛИ ВИЛАМИ', 0), ('ink', rect(-.25, -.180, -.12, -.177))])
    return k, b, L, R


def leaf_cold():
    k, hole = Part(), (.0065, -.424, .420, .264)
    middle(k, hole, .045, z=.524, low=[('line', [(.10, -.335), (.41, -.335)], .004, .002), ('bolt', .40, -.315, .007), ('bolt', .115, -.315, .007)], side=[('pad', octo(.325, -.05, .40, .225, .015, .015, .015, .015), .004)])
    # A thick soft-edged door with a groove for its seal.
    rim(k, .055, hole, .045, .5425, .014, ops=[('line', [(.452, -.40), (.452, .22)], .006, .003), ('line', [(.05, -.452), (.38, -.452)], .006, .003), ('line', [(.05, .283), (.38, .283)], .004, .002)])
    bed(k, .524)
    k.prism(rect(.0065, -.402, .420, -.352), .524, .5275, 'bed', skip=(1, 3), dens=.4)
    k.prism(rect(.0065, -.386, .420, -.366), .5275, .5315, 'ice', skip=(1, 3), dens=.3)
    k.prism(octo(.336, -.03, .389, .205, .012, .012, .012, .012), .524, .5305, 'tint', slope=.003, ops=[('line', [(.35, y), (.375, y)], .004, .002) for y in (.02, .0875, .155)])
    hollow(k, .028, -.328, .094, -.112, .524)
    grip(k, .055, -.318, -.124, .524, .559, 'white')
    hinges(k, (-.27, .15), .552, 'cast')
    b = back(.480, ops=[('pad', octo(-.45, -.45, -.035, .27, .05, .05, .05, .05), .006), ('line', [(-.43, -.43), (-.055, -.43), (-.055, .25), (-.43, .25), (-.43, -.43)], .008, .004)])
    # The right one has the cooler's fan, the left one what it holds.
    R, c = Part(), (.272, -.222)
    ring = lambda r, n=20: [(c[0] + math.cos(a) * r, c[1] + math.sin(a) * r) for a in np.linspace(0, math.tau, n + 1)[:-1]]
    R.ring(ring(.088), ring(.072), .524, .5395, 'rim', slope=.004)
    R.flat([(x, y, .5265) for x, y in ring(.072)], 'bed', 1.2, [('fan', *c, .066)], [0] * 20)
    L = Part().prism(octo(-.385, -.300, -.150, -.140, .02, .02, .02, .02), .524, .5305, 'bed', slope=.003, dens=1.2,
                     ops=[('snow', -.335, -.200, .062), ('text', -.232, -.186, .042, 'ХОЛОД', 0), ('text', -.232, -.226, .0165, 'НЕ ДЕРЖАТЬ', 0), ('text', -.232, -.250, .0165, 'ОТКРЫТЫМ', 0), ('ink', rect(-.372, -.283, -.163, -.279))])
    return k, b, L, R


def leaf_sealed():
    k, hole = Part(), (.0065, -.452, .4555, .272)
    middle(k, hole, .06, low=[('line', [(.10, -.43), (.10, -.12)], .004, .002)], side=[('line', [(.32, .13), (.44, .13)], .004, .002), ('line', [(.32, .04), (.44, .04)], .004, .002)])
    # Steel round the edge: it is a case, not a box.
    k.ring(octo(X0, Y0, X1, Y1, 0, .045, .045, 0), octo(X0, -.452, .4555, .272, 0, .06, .06, 0), B - .004, .5365, 'rim', slope=.003, skip=(6, 7), ops=[('bolt', .467, y, .0055) for y in (-.36, -.16, .06, .20)])
    ends(k, -.452, .272, .5365, .003)
    # Pressed ribs from the corners to the middle.
    k.prism([(.332, -.452), (.3955, -.452), (.4555, -.392), (.4555, -.342), (.322, -.2085), (.262, -.2685), (.262, -.382)], B, .5290, 'pad', slope=.006, ops=[('bolt', .425, -.375, .009), ('bolt', .29, -.262, .009), ('line', [(.30, -.30), (.40, -.40)], .010, .003)])
    k.prism([(.0065, -.452), (.300, -.452), (.245, -.397), (.0065, -.397)], B, .5270, 'pad', slope=.004, skip=(0, 3), ops=[('vent', .115, -.438, .225, -.411, 2)])
    k.prism([(.325, .147), (.4365, .147), (.4365, .210), (.3935, .253), (.325, .253)], B, .5290, 'pad', slope=.005, ops=[('bolt', .345, .167, .008), ('bolt', .415, .167, .008)])
    # Two bolts of the lock on every leaf, in the good's colour.
    for y in (-.03, .085):
        k.prism(octo(.336, y - .027, .425, y + .027, .010, .010, .010, .010), B, .5300, 'tint', slope=.004, ops=[('hole', .355, y, .007, .007)])
        k.box((.425, y - .013, B), (.4555, y + .013, .5310), 'steel', 'yYZ', .5)
    bed(k)
    hollow(k, .146, -.338, .214, -.112)
    grip(k, .18, -.322, -.128, B, .559)
    b = back(.482)
    L, R = Part(), Part()
    seal = Part().prism([(0, -.300), (.066, -.300), (.088, -.278), (.088, -.142), (.066, -.120), (0, -.120)], B, .5480, 'orange', skip=(5,), slope=.003, ops=[('bolt', .073, -.268, .006), ('bolt', .073, -.152, .006)])
    seal.box((.0, -.226, .5480), (.052, -.194, .5545), 'steel', 'XyYZ', .8, [('slot', .024, -.21, .012, .004)])
    sL, sR = seal.mirrored(), Part().add(seal)
    sR.add(label(.006, -.182, .062, -.130, .5486, 'orange', [('text', .034, -.147, .0108, 'ПЛОМБА', 0), ('text', .034, -.168, .0108, '№ 0417', 0)], 1.4))
    sR.box((.030, -.286, .5480), (.050, -.274, .5510), 'green', 'xXyYZ', .5)
    return k, b, L, R, sL, sR


def leaf_rack():
    """A gate: bars and braces, the batteries seen behind it."""
    k = Part()
    o, h = octo(X0, Y0, X1, Y1, 0, .034, .034, 0), octo(.034, -.446, .4495, .266, .02, .05, .05, .02)
    k.ring(o, h, .506, .5325, 'rim', slope=.0, ops=[('bolt', .465, y, .0065) for y in (-.40, -.17, .02, .24)] + [('bolt', x, -.461, .0065) for x in (.10, .25, .40)], skip=(6, 7))
    k.prism([(X0, -.104), (.272, -.104), (.304, -.072), (.304, .250), (.272, .282), (X0, .282)], .514, .5345, 'bed', skip=(5,), dens=.35, sdens=.7)
    # Braces: one slants down to the hinge, one holds the plate from the side.
    k.prism([(.226, -.104), (.4495, -.3275), (.4495, -.292), (.2615, -.104)], .510, .5290, 'rim', skip=(1, 3), dens=.9)
    k.prism([(.034, -.330), (.034, -.3655), (.1145, -.446), (.150, -.446)], .510, .5290, 'rim', skip=(0, 2), dens=.9)
    k.prism(rect(.304, .072, .4495, .100), .510, .5290, 'rim', skip=(1, 3), dens=.9)
    k.prism(octo(X0, -.340, .096, -.108, 0, .012, .012, 0), .512, .5300, 'bed', skip=(6, 7), dens=.6)
    grip(k, .055, -.322, -.126, .530, .559)
    hinges(k, (-.30, .17), .5465)
    # From behind: the same bars.
    b = Part()
    b.ring(*[[(-x, y) for x, y in reversed(q)] for q in (o, h)], -.52, -.506, 'inner', axis='-z', dens=.4, out=False, inn=False)
    b.flat([(x, y, .514) for x, y in reversed([(X0, -.104), (.272, -.104), (.304, -.072), (.304, .250), (.272, .282), (X0, .282)])], 'inner', .3)
    for q in ([(.226, -.104), (.4495, -.3275), (.4495, -.292), (.2615, -.104)], [(.034, -.330), (.034, -.3655), (.1145, -.446), (.150, -.446)], rect(.304, .072, .4495, .100), rect(X0, -.340, .096, -.108)):
        b.flat([(x, y, .510) for x, y in reversed(q)], 'inner', .3)
    b.flat([(X0, Y0, .506), (X0, Y0, .5325), (X0, Y1, .5325), (X0, Y1, .506)], 'rim', .3)
    return k, b, Part(), Part()


def cells():
    """The batteries of one side: nine, a green line on each."""
    k = Part()
    first = Part()
    x, y, w, h = 0, 0, .142, .1125
    first.prism(octo(x - w, y - h, x + w, y + h, .022, .022, .022, .022), .394, .452, 'tint', slope=.0, dens=.9, sdens=.35,
                ops=[('pad', rect(x - .12, y - .088, x + .12, y - .028), .004), ('slot', x, y + .010, .075, .014), ('bolt', x - .118, y + .085, .006), ('bolt', x + .118, y + .085, .006), ('text', x, y - .058, .034, '48 В', 0)])
    first.box((x - .085, y + .061, .452), (x + .085, y + .078, .4555), 'green', 'xXyYZ', .4)
    for cy in (-.355, -.105, .145):
        for cx in (-.305, 0, .305):
            k.add(first.moved(np.eye(3), (cx, cy, 0)))
    k.flat([(-.475, -.48, .396), (.475, -.48, .396), (.475, .30, .396), (-.475, .30, .396)], 'black', .15, (), [0] * 4)
    k.flat([(-.484, -.472, .505), (.484, -.472, .505), (.484, -.472, .394), (-.484, -.472, .394)], 'dark', .3, (), [0] * 4)
    k.flat([(-.014, -.476, .5045), (.014, -.476, .5045), (.014, .30, .5045), (-.014, .30, .5045)], 'black', .1, (), [0] * 4)
    for a, b in ((-.492, -.452), (.452, .492)):
        k.flat([(a, -.476, .498), (b, -.476, .498), (b, .30, .498), (a, .30, .498)], 'dark', .3, (), [0] * 4)
    return k


def leaf_charge():
    k, hole = Part(), (.0065, -.436, .434, .258)
    middle(k, hole, .075, low=[('line', [(.0065, -.418), (.36, -.418)], .004, .002)])
    # Armour: a heavy frame with deep cut corners.
    k.ring(octo(X0, Y0, X1, Y1, 0, .06, .06, 0), octo(X0, -.436, .434, .258, 0, .075, .075, 0), B - .004, .5385, 'rim', slope=.010, skip=(6, 7), ops=[('bolt', .458, y, .009) for y in (-.33, -.17, -.01, .15)] + [('bolt', x, -.456, .009) for x in (.06, .19, .32)])
    ends(k, -.436, .258, .5385, .010)
    # A strip of danger beside the hinge.
    k.prism([(.334, -.415), (.372, -.415), (.418, -.369), (.418, .195), (.372, .241), (.334, .241)], B, .5300, 'bed', slope=.004, ops=[('hazard', .334, -.415, .418, .241, .062)])
    bed(k)
    # The sign of a blast.
    c, q = (.214, -.262), lambda r: [(c[0], c[1] - r), (c[0] + r, c[1]), (c[0], c[1] + r), (c[0] - r, c[1])]
    k.prism(q(.112), B, .5290, 'white', slope=.003, dens=1.2, ops=[('frame', q(.098), q(.091)), ('blast', *c, .062)])
    hollow(k, .024, -.338, .094, -.112)
    grip(k, .055, -.322, -.120, B, .559)
    hinges(k, (-.25, .13), .551, 'bed')
    b = back(.482)
    R = label(.105, -.432, .325, -.386, B + .0006, 'base', [('text', .215, -.409, .025, 'ВЗРЫВООПАСНО', 0)])
    L = label(-.325, -.432, -.105, -.386, B + .0006, 'base', [('text', -.215, -.409, .025, 'НЕ БРОСАТЬ', 0)])
    return k, b, L, R


def room(half):
    """Inside a box with an open door: walls with a soft light of their own, a shelf, a lamp over the door."""
    k = Part()
    y0, y1, z0, z1, s = -.46, .285, -half + .005, .47, -.1
    rails = [('line', [(-half + .03, y), (half - .03, y)], .012, .004) for y in (-.32, .04, .20)]
    k.flat([(-half, y0, z0), (half, y0, z0), (half, y1, z0), (-half, y1, z0)], 'wall', .4, rails, [0] * 4)
    side = [('line', [(-z1 + .03, y), (-z0 - .03, y)], .012, .004) for y in (-.32, .04, .20)]
    k.flat([(-half, y0, z1), (-half, y0, z0), (-half, y1, z0), (-half, y1, z1)][::1], 'wall', .4, [('line', [(z0 + .03, y), (z1 - .03, y)], .012, .004) for y in (-.32, .04, .20)][:0], [0] * 4)
    k.q[-1] = turned_in(k.q[-1])
    k.flat([(half, y0, z0), (half, y0, z1), (half, y1, z1), (half, y1, z0)], 'wall', .4, side[:0], [0] * 4)
    k.q[-1] = turned_in(k.q[-1])
    k.flat([(-half, y0, z1), (half, y0, z1), (half, y0, z0), (-half, y0, z0)], 'wall', .4, [('studs', -half + .04, -z1 + .04, half - .04, -z0 - .04, .05, .009)], [0] * 4)
    k.flat([(-half, y1, z0), (half, y1, z0), (half, y1, z1), (-half, y1, z1)], 'wall', .3, (), [0] * 4)
    k.box((-half, s - .022, z0), (half, s, z1 - .055), 'wall', 'yYZ', .4)
    k.box((-half, s - .025, z1 - .055), (half, s + .002, z1 - .043), 'steel', 'yYZ', .5)
    k.box((-.85 * half, y1 - .010, z1 - .068), (.85 * half, y1, z1 - .036), 'lamp', 'xXyzZ', .3)
    # The door's frame with its seal.
    k.ring(rect(-.4835, -.486, .4835, .300), rect(-half, y0, half, y1), .4702, .478, 'rubber', out=False, dens=.4)
    return k


def turned_in(p):
    """A wall that looks into the room."""
    c = p.p.mean(0)
    if p.n[0] @ c > 0:
        return Patch(p.p, -p.n, p.uv, p.tri[:, ::-1], p.mat, p.tile)
    return p


def plug():
    """Behind the joint and the cut corners of shut doors it is dark."""
    k = Part()
    for x0, y0, x1, y1 in ((-.03, -.476, .03, .284), (-.39, .284, .39, .30), (.39, .20, .492, .30), (-.492, .20, -.39, .30), (.39, -.484, .492, -.39), (-.492, -.484, -.39, -.39)):
        k.flat([(x0, y0, .498), (x1, y0, .498), (x1, y1, .498), (x0, y1, .498)], 'black', .1, (), [0] * 4)
    return k


# ---------- the open bin and the tank ----------


def bin_side():
    k = Part()
    k.flat([(-.486, -.486, .500), (.486, -.486, .500), (.486, .305, .500), (-.486, .305, .500)], 'base', .8, (), [0] * 4)
    # Pressed ribs, the strong band at the foot, the seat of the name.
    for x in (-.432, -.352, .352, .432):
        k.prism(rect(x - .022, -.392, x + .022, .286), .500, .5250, 'rim', slope=.012, dens=.8)
    for x in (-.264, -.176, -.088, 0, .088, .176, .264):
        k.prism(rect(x - .024, -.392, x + .024, -.122), .500, .5250, 'rim', slope=.012, dens=.8)
    k.prism(rect(-.484, -.476, .484, -.414), .500, .5290, 'rim', slope=.006, dens=.8, ops=[('bolt', x, -.445, .008) for x in (-.45, -.27, -.09, .09, .27, .45)] + [('hazard', -.24, -.462, -.12, -.428, .03), ('hazard', .12, -.462, .24, -.428, .03)])
    k.prism(octo(-.304, -.104, .304, .282, .032, .032, .032, .032), .500, .5345, 'bed', slope=.004, dens=.35, sdens=.8, ops=[('bolt', s * .291, y, .0055) for s in (-1, 1) for y in (-.06, .24)])
    # The inner side of the rim over the load.
    k.flat([(.486, .30, .478), (-.486, .30, .478), (-.486, .545, .478), (.486, .545, .478)], 'dark', .3, (), [0] * 4)
    k.flat([(-.486, .545, .528), (.486, .545, .528), (.486, .545, .478), (-.486, .545, .478)], 'dark', .2, (), [0] * 4)
    return k


def ore():
    """What was dug: a heap with lumps, up to a hand under the rim."""
    k, r, n = Part(), np.random.default_rng(7), 9
    g = np.linspace(-.478, .478, n)
    y = .398 + .075 * np.cos(g[:, None] / .478 * 1.2) * np.cos(g[None] / .478 * 1.2) + r.uniform(-.028, .028, (n, n))
    dx, dz = r.uniform(-.03, .03, (2, n, n))
    dx[0] = dx[-1] = 0
    dz[:, 0] = dz[:, -1] = 0
    P = [[(g[i] + dx[i, j], y[i, j], g[j] + dz[i, j]) for j in range(n)] for i in range(n)]
    for i in range(n - 1):
        for j in range(n - 1):
            a, b, c, d = P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]
            for t in (((a, b, c), (a, c, d)) if (i + j) % 2 else ((a, b, d), (b, c, d))):
                k.flat(t, 'rock' if r.random() < .72 else 'gem', .5, (), [0] * 3)
    f = (1 + 5 ** .5) / 2
    V = np.array([(-1, f, 0), (1, f, 0), (-1, -f, 0), (1, -f, 0), (0, -1, f), (0, 1, f), (0, -1, -f), (0, 1, -f), (f, 0, -1), (f, 0, 1), (-f, 0, -1), (-f, 0, 1)]) / math.sqrt(1 + f * f)
    T = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for q in range(17):
        s = r.uniform(.075, .15)
        c = np.array((r.uniform(-.36, .36), 0, r.uniform(-.36, .36)))
        i, j = (int(round((c[a] + .478) / .956 * (n - 1))) for a in (0, 2))
        c[1] = y[i, j] + s * r.uniform(.05, .32)
        W = V * s * r.uniform(.78, 1.12, (12, 1)) * np.array((1, r.uniform(.65, .95), r.uniform(.8, 1.05)))
        t = r.uniform(0, math.tau)
        W = W @ np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]]) + c
        for a in T:
            q3 = W[list(a)]
            if np.cross(q3[1] - q3[0], q3[2] - q3[0])[1] > -.55 * np.linalg.norm(np.cross(q3[1] - q3[0], q3[2] - q3[0])):
                k.flat(q3, 'rock' if q % 5 < 3 else 'gem', .6, (), [0] * 3)
    return k


def tank_side():
    """A quarter of the tank about side 0, its frame's struts, the seat of the name, the tap."""
    k, a = Part(), math.pi / 4
    k.lathe([(.12, .536), (.30, .520), (.415, .480), (.470, .425), (.485, .365), (.485, -.365), (.470, -.425), (.415, -.480), (.30, -.520)], 'rim', 7, -a, a, .75)
    for y, h in ((-.325, .045), (-.255, .012)):
        prof = [(.4845, y + h), (.4925, y + h - .004), (.4925, y - h + .004), (.4845, y - h)]
        k.lathe(prof, 'tint', 7, -a, a, .5)
    k.prism(octo(-.304, -.104, .304, .282, .032, .032, .032, .032), .512, .5345, 'bed', dens=.35, sdens=.8, back=True, ops=[('bolt', s * .291, y, .0055) for s in (-1, 1) for y in (-.06, .24)])
    for y in (.055, .215):
        for s in (-1, 1):
            k.box((min(s * .30, s * .492), y - .014, .505), (max(s * .30, s * .492), y + .014, .527), 'frame', 'yYzZ', .6)
    # A strut across the lower corner away from the tap.
    k.prism([(-.492, -.290), (-.492, -.332), (-.332, -.492), (-.290, -.492)], .512, .548, 'frame', skip=(0, 2), back=True, ops=[('bolt', -.46, -.345, .008), ('bolt', -.345, -.46, .008)])
    x, y, z = .31, -.108, .497
    k.tube((x, y + .052), 'z', .021, z - .175, z + .012, 'steel', 10, caps=(False, True))
    k.tube((x, y + .052), 'z', .034, z - .12, z - .095, 'iron', 10, caps=(True, True))
    k.tube((x, -z), 'y', .019, y, y + .05, 'steel', 10, caps=(True, False))
    k.tube((x, -z), 'y', .029, y + .030, y + .078, 'iron', 10, caps=(True, True))
    k.box((x - .010, y + .078, z - .012), (x + .112, y + .091, z + .012), 'tint', 'xXyYzZ', .8)
    # What a can stands on: a grate over the lower beam.
    k.box((x - .11, -.490, .400), (x + .11, -.478, .560), 'steel', 'xXyzZ', .6)
    k.flat([(x - .11, -.478, .560), (x + .11, -.478, .560), (x + .11, -.478, .400), (x - .11, -.478, .400)], 'steel', 1, [('slot', x, -v, .085, .0065) for v in (.425, .45, .475, .50, .525)])
    k.add(label(.345, -.300, .455, -.190, .5000, 'bed', [('text', .40, -.225, .030, 'СЛИВ', 0), ('ink', [(.40, -.284), (.418, -.250), (.382, -.250)])]))
    k.box((.345, -.300, .488), (.455, -.190, .4995), 'bed', 'xXyYz', .4)
    k.box((.455, -.262, .488), (.492, -.228, .4995), 'frame', 'yYzZ', .4)
    return k


def tank_top():
    k = Part()
    # The deck the tank stands on.
    k.flat([(x, -.490, -z) for x, z in octo(-.486, -.486, .486, .486, .05, .05, .05, .05)], 'dark', .5)
    k.tube((0, 0), 'y', .20, .522, .5425, 'base', 20, r1=.194, ops=[('bolt', math.cos(a) * .175, math.sin(a) * .175, .009) for a in np.linspace(0, math.tau, 11)[:-1]])
    k.tube((0, 0), 'y', .125, .5425, .5600, 'tint', 20, r1=.118, ops=[('line', [(-.09, 0), (.09, 0)], .012, .004), ('line', [(0, -.09), (0, .09)], .012, .004)])
    k.tube((0, 0), 'y', .046, .5600, .5720, 'steel', 6, r1=.041)
    return k


# ---------- far ones ----------


def far(name):
    k, c, S = Part(), KIND[name], H
    q = Part()   # what a side repeats
    for y0, y1, m in ((-S, -.44, 'cast'), (-.44, .44, 'frame'), (.44, S, 'cast')):
        for (ax, az), (bx, bz) in (((.44 if m == 'cast' else .49, .576), (.552, .576)), ((.552, .576), (.576, .552)), ((.576, .552), (.576, .44 if m == 'cast' else .49))):
            q.flat([(ax, y0, az), (bx, y0, bz), (bx, y1, bz), (ax, y1, az)], m, 0)
    q.flat([(.44, S, .576), (.576, S, .576), (.576, S, .44), (.44, S, .44)], 'cast', 0)
    for y0, y1 in ((.486, .572), (-.572, -.486)):
        q.flat([(-.49, y0, .570), (.49, y0, .570), (.49, y1, .570), (-.49, y1, .570)], 'frame', 0)
    q.flat([(-.49, .572, .570), (.49, .572, .570), (.49, .572, .47), (-.49, .572, .47)], 'frame', 0)
    q.flat([(-.482, .30, .530), (.482, .30, .530), (.482, .486, .530), (-.482, .486, .530)], 'tint_d', 0)
    q.flat([(-.31, .315, .534), (.31, .315, .534), (.31, .465, .534), (-.31, .465, .534)], 'glass', 0)
    plate = lambda z: q.flat([(-.28, -.08, z), (.28, -.08, z), (.28, .26, z), (-.28, .26, z)], 'white', 0)
    if name == 'tank':
        k.lathe([(.12, .536), (.30, .520), (.44, .46), (.485, .38), (.485, -.38), (.44, -.46), (.30, -.52)], 'rim', 16, 0, math.tau, 0)
        k.lathe([(.492, -.27), (.492, -.38)], 'tint', 16, 0, math.tau, 0)
        q.flat([(-.30, -.10, .53), (.30, -.10, .53), (.30, .28, .53), (-.30, .28, .53)], 'bed', 0)
    else:
        q.flat([(-.49, -.49, .524), (.49, -.49, .524), (.49, .30, .524), (-.49, .30, .524)], {'rack': 'base', 'sealed': 'base', 'bin': 'rim'}.get(name, 'rim'), 0)
        q.flat([(-.30, -.10, .528), (.30, -.10, .528), (.30, .28, .528), (-.30, .28, .528)], 'bed', 0)
    plate(.532)
    at = lambda p, m, z=.530: q.flat([(x, y, z) for x, y in p], m, 0)
    for s in (-1, 1):
        m = (lambda p: p) if s > 0 else (lambda p: [(-x, y) for x, y in reversed(p)])
        if name == 'crate':
            at(m([(.150, -.441), (.236, -.441), (.441, -.236), (.441, -.150)]), 'tint')
        if name == 'cold':
            at(m(rect(0, -.39, .42, -.362)), 'ice'); at(m(rect(.336, -.03, .389, .205)), 'tint')
        if name == 'sealed':
            at(m(rect(0, -.30, .088, -.12)), 'orange'); at(m(rect(.45, -.47, .48, .29)), 'rim')
        if name == 'charge':
            at(m(rect(.334, -.415, .418, .241)), 'bed'); at(m([(.214, -.374), (.326, -.262), (.214, -.150), (.102, -.262)]), 'white')
        if name == 'rack':
            for y in (-.355, .145):
                at(m(rect(.163, y - .11, .447, y + .11)), 'tint', .5265); at(m(rect(.22, y + .06, .39, y + .078)), 'green', .5272)
    for i in range(4):
        k.add(q.turned(i))
    if name == 'bin':
        r = np.random.default_rng(3)
        top = [(-.48, .38, .48), (.48, .38, .48), (.48, .38, -.48), (-.48, .38, -.48)]
        mid = (.03, .52, -.04)
        for i in range(4):
            k.flat([top[i], top[(i + 1) % 4], mid], 'rock' if i % 2 else 'gem', 0)
    elif name != 'tank':
        k.flat([(-.48, .548, .48), (.48, .548, .48), (.48, .548, -.48), (-.48, .548, -.48)], 'pad', 0)
        k.flat([(x, .552, -y) for x, y in ((math.cos(a) * .17, math.sin(a) * .17) for a in np.linspace(0, math.tau, 9)[:-1])], 'tint', 0)
    return k


# ---------- all together ----------


def everything():
    """Parts by name, and for every kind what it is made of: once, on every side, on the shut sides."""
    P, sets = {}, {}
    P['side'], P['latch'], P['socket'], P['lid'], P['pad'], P['floor'], P['plug'] = chassis(), latch(), socket(), lid(), pad(), floor(), plug()
    P['latchL'] = P['latch'].mirrored()
    P['room'], P['room_rack'] = room(.455), room(.385)
    P['cells'], P['bin'], P['ore'], P['tank'], P['tank_top'] = cells(), bin_side(), ore(), tank_side(), tank_top()
    for name, make in (('crate', leaf_crate), ('cold', leaf_cold), ('sealed', leaf_sealed), ('rack', leaf_rack), ('charge', leaf_charge)):
        k, b, L, R, *seal = make()
        for q in L.q + R.q + [p for x in seal for p in x.q]:
            q.only = True       # what one leaf has and the other has not
        P[f'{name}_R'], P[f'{name}_L'] = Part().add(k, R), k.mirrored().add(L)
        P[f'{name}_Rb'], P[f'{name}_Lb'] = b, b.mirrored()
        if seal:
            P[f'{name}_Ls'], P[f'{name}_Rs'] = seal
        sets[name] = {'once': ['lid', 'floor'], 'side': ['side', 'latchL', 'socket' if name == 'rack' else 'latch', 'pad'],
                      'shut': [f'{name}_L', f'{name}_R', *([f'{name}_Ls', f'{name}_Rs'] if seal else []), 'cells' if name == 'rack' else 'plug'],
                      'room': 'room_rack' if name == 'rack' else 'room'}
    sets['bin'] = {'once': ['floor', 'ore'], 'side': ['side', 'latchL', 'latch', 'bin'], 'shut': []}
    sets['tank'] = {'once': ['floor', 'tank_top'], 'side': ['side', 'latchL', 'latch', 'tank'], 'shut': []}
    for name in KIND:
        P[f'far_{name}'] = far(name)
    return P, sets


SWING = {'crate': 1.95, 'cold': 1.85, 'sealed': 1.75, 'rack': 2.0, 'charge': 1.95}


def whole(P, S):
    k = Part()
    for n in S['once']:
        k.add(P[n])
    for q in range(4):
        for n in S['side'] + S['shut']:
            k.add(P[n].turned(q))
    return k


def opened(P, S, name):
    """The same with side 0 open and its leaves turned out."""
    k = Part().add(P[S['room']])
    for n in S['once']:
        k.add(P[n])
    for q in range(4):
        for n in S['side'] + (S['shut'] if q else []):
            k.add(P[n].turned(q))
    a = SWING[name]
    for s, n in ((-1, 'L'), (1, 'R')):
        c, t = math.cos(a), math.sin(a) * s
        R, hinge = np.array([[c, 0, t], [0, 1, 0], [-t, 0, c]]), np.array((s * HINGE, 0, F))
        k.add(Part().add(P[f'{name}_{n}'], P[f'{name}_{n}b']).moved(R, hinge - R @ hinge))
    return k


def tiles_of(P):
    seen, out = set(), []
    for k in P.values():
        for q in k.q:
            if id(q.tile) not in seen and q.tile.dens > 0:
                seen.add(id(q.tile))
                out.append(q.tile)
    return out


def pack(tiles):
    """Every piece its place in the picture, as large as they all fit."""
    def fit(scale):
        sizes = [(max(3, math.ceil((t.u1 - t.u0) * t.dens * scale)), max(3, math.ceil((t.v1 - t.v0) * t.dens * scale))) for t in tiles]
        order = sorted(range(len(tiles)), key=lambda i: (-sizes[i][1], -sizes[i][0]))
        sky, out = [(4, 0, SIZE - 4)], [None] * len(tiles)     # the first texels stay empty: what has no piece reads them
        for i in order:
            w, h = sizes[i][0] + 2 * GUT, sizes[i][1] + 2 * GUT
            best = None
            for s in range(len(sky)):
                x, y, room, e = sky[s][0], 0, w, s
                if x + w > SIZE:
                    break
                while room > 0:
                    y = max(y, sky[e][1])
                    room -= sky[e][2]
                    e += 1
                    if room > 0 and e >= len(sky):
                        y = SIZE
                        break
                if y + h <= SIZE and (best is None or (y + h, x) < best[:2]):
                    best = (y + h, x, y)
            if best is None:
                return None
            _, x, y = best
            out[i] = (x + GUT, y + GUT, *sizes[i])
            new = []
            for a, b, l in sky:
                if a + l <= x or a >= x + w:
                    new.append((a, b, l))
                    continue
                if a < x:
                    new.append((a, b, x - a))
                if a + l > x + w:
                    new.append((x + w, b, a + l - x - w))
            new.append((x, y + h, w))
            new.sort()
            sky = []
            for s in new:
                if sky and sky[-1][1] == s[1] and sky[-1][0] + sky[-1][2] == s[0]:
                    sky[-1] = (sky[-1][0], s[1], sky[-1][2] + s[2])
                else:
                    sky.append(s)
        return out
    lo, hi = 200, 1400
    while hi - lo > 6:
        mid = (lo + hi) / 2
        if fit(mid):
            lo = mid
        else:
            hi = mid
    for t, b in zip(tiles, fit(lo)):
        t.box = b
    return lo


def texels(p):
    """Where a patch reads the pictures, in texels from the lower left."""
    t = p.tile
    if t.dens <= 0:
        return np.full((len(p.uv), 2), 1.5)
    x, y, w, h = t.box
    k = np.array(((w - 1) / max(1e-9, t.u1 - t.u0), (h - 1) / max(1e-9, t.v1 - t.v0)))
    return (p.uv - np.array((t.u0, t.v0))) * k + np.array((x + .5, y + .5))


# ---------- the shading (Blender) ----------


def shade(samples):
    import bpy
    P, sets = everything()
    tiles = tiles_of(P)
    print(f'cases: {len(tiles)} pieces, {pack(tiles):.0f} texels a metre', flush=True)
    scenes = [(whole(P, S), (i * 6., 0, 0)) for i, S in enumerate(sets.values())]
    scenes += [(opened(P, S, n), (i * 6., 0, 8.)) for i, (n, S) in enumerate(sets.items()) if S['shut']]
    # What only one leaf has comes in scenes of its own: its shadow must not lie on the piece both leaves read.
    scenes = [(k, at, False) for k, at in scenes] + [(whole(P, S), (i * 6., 0, 16.), True) for i, S in enumerate(sets.values()) if S['shut']]
    own, rest, done = ([], [], [], []), ([], []), set()
    for k, at, extra in scenes:
        for p in k.q:
            if p.only and not extra:
                continue
            mine = id(p.tile) not in done and p.tile.dens > 0 and p.only == extra
            if mine:
                done.add(id(p.tile))
            to = own if mine else rest
            base = sum(len(a) for a in to[0])
            to[0].append(p.p + np.array(at))
            to[1].append(p.tri + base)
            if mine:
                own[2].append(texels(p) / SIZE)
                own[3].append(p.n)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    def mesh(name, V, T, uv=None, nor=None):
        V, T = np.concatenate(V), np.concatenate(T)
        V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)       # the page's axes to Blender's
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel())
        me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.astype(np.int32).ravel())
        me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, dtype=np.int32))
        me.update()
        if uv is not None:
            me.uv_layers.new(name='uv').data.foreach_set('uv', np.concatenate(uv)[T.ravel()].astype(np.float32).ravel())
        me.validate()
        ob = bpy.data.objects.new(name, me)
        sc.collection.objects.link(ob)
        return ob
    a, b = mesh('own', own[0], own[1], own[2]), mesh('rest', rest[0], rest[1])
    img = bpy.data.images.new('shade', SIZE, SIZE, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new('sky')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    ao, em, out, tex = N.new('ShaderNodeAmbientOcclusion'), N.new('ShaderNodeEmission'), N.new('ShaderNodeOutputMaterial'), N.new('ShaderNodeTexImage')
    ao.samples = 16
    ao.inputs['Distance'].default_value = .42
    tex.image = img
    N.active = tex
    L.new(ao.outputs['AO'], em.inputs['Color'])
    L.new(em.outputs['Emission'], out.inputs['Surface'])
    for ob in (a, b):
        ob.data.materials.append(m)
    sc.render.engine = 'CYCLES'
    pref = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            pref.compute_device_type = kind
            pref.get_devices()
            for d in pref.devices:
                d.use = d.type == kind
            sc.cycles.device = 'GPU'
            break
        except TypeError:
            continue
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.render.bake.margin = GUT
    sc.render.bake.margin_type = 'EXTEND'
    bpy.context.view_layer.objects.active = a
    a.select_set(True)
    b.select_set(False)
    bpy.ops.object.bake(type='EMIT')
    px = np.empty(SIZE * SIZE * 4, np.float32)
    img.pixels.foreach_get(px)
    np.save(SHADE, px.reshape(SIZE, SIZE, 4)[..., 0].astype(np.float16))
    print(f'cases: shading is in {SHADE}', flush=True)


# ---------- stencils, bolts, round edges (PIL) ----------


SS = 4
FONT = 'C:/Windows/Fonts/bahnschrift.ttf'


def blurred(a, sigma):
    n = max(1, int(math.ceil(sigma * 2.5)))
    k = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * sigma * sigma))
    k = (k / k.sum()).astype(np.float32)
    for axis in (0, 1):
        p = np.pad(a, [(n, n) if i == axis else (0, 0) for i in (0, 1)], 'edge')
        a = sum(w * (p[i:i + a.shape[0]] if axis == 0 else p[:, i:i + a.shape[1]]) for i, w in enumerate(k))
    return a


def draw(tiles):
    """The second picture: the tilt of the surface in red and green, the ink in blue."""
    from PIL import Image, ImageDraw, ImageFont
    out = np.full((SIZE, SIZE, 3), 128, np.uint8)
    fonts = {}

    def font(px):
        px = max(6, int(round(px)))
        if px not in fonts:
            f = ImageFont.truetype(FONT, px)
            try:
                f.set_variation_by_axes([700, 80])
            except OSError:
                pass
            fonts[px] = f
        return fonts[px]
    for t in tiles:
        x, y, w, h = t.box
        kx, ky = (w - 1) / max(1e-9, t.u1 - t.u0), (h - 1) / max(1e-9, t.v1 - t.v0)
        tilt = np.zeros((h, w, 2), np.float32)
        ink = np.zeros((h, w), np.float32)
        gu = t.u0 + (np.arange(w)) / kx
        gv = t.v0 + (np.arange(h)) / ky
        if t.ops:
            W, HH = w * SS, h * SS
            X, Y = (lambda u: ((u - t.u0) * kx + .5) * SS), (lambda v: HH - ((v - t.v0) * ky + .5) * SS)
            pts = lambda q: [(X(a), Y(b)) for a, b in q]
            mark, hole, up = Image.new('L', (W, HH)), Image.new('L', (W, HH)), np.zeros((HH, W), np.float32)
            dm, dh = ImageDraw.Draw(mark), ImageDraw.Draw(hole)

            def lift(fn, d):
                nonlocal up
                m = Image.new('L', (W, HH))
                fn(ImageDraw.Draw(m))
                up += np.asarray(m, np.float32) / 255 * d

            def disc(q, u, v, rx, ry=None, fill=255):
                ry = rx if ry is None else ry
                q.ellipse([X(u - rx), Y(v + ry), X(u + rx), Y(v - ry)], fill=fill)

            def pill(q, u, v, a, b, fill=255):
                q.rounded_rectangle([X(u - a), Y(v + b), X(u + a), Y(v - b)], radius=min(X(u + b) - X(u), abs(X(u + a) - X(u))), fill=fill)
            for op in t.ops:
                o, a = op[0], op[1:]
                if o == 'bolt':
                    u, v, r = a
                    lift(lambda q: disc(q, u, v, r * 1.25), -.0012); lift(lambda q: disc(q, u, v, r * .92), .0030)
                    disc(dh, u, v, r * .34, fill=150)
                elif o == 'hole':
                    u, v, rx, ry = a
                    lift(lambda q: disc(q, u, v, rx * 1.12, ry * 1.18), -.004); disc(dh, u, v, rx * .9, ry * .88)
                elif o == 'slot':
                    u, v, p, q0 = a
                    lift(lambda q: pill(q, u, v, p, q0), -.004); pill(dh, u, v, p * .97, q0 * .72, 235)
                elif o == 'line':
                    q0, wd, d = a
                    lift(lambda q: q.line(pts(q0), fill=255, width=max(1, int(wd * kx * SS)), joint='curve'), -d)
                    if wd <= .005:
                        dh.line(pts(q0), fill=120, width=max(1, int(wd * .6 * kx * SS)))
                elif o == 'pad':
                    lift(lambda q: q.polygon(pts(a[0]), fill=255), a[1])
                elif o == 'vent':
                    u0, v0, u1, v1, n = a
                    p = (v1 - v0) / n
                    for i in range(n):
                        c = v0 + p * (i + .5)
                        lift(lambda q: pill(q, (u0 + u1) / 2, c, (u1 - u0) / 2, p * .32), -.004); pill(dh, (u0 + u1) / 2, c, (u1 - u0) / 2 * .97, p * .24, 225)
                elif o == 'studs':
                    u0, v0, u1, v1, p, r = a
                    m = Image.new('L', (W, HH)); q = ImageDraw.Draw(m)
                    j, v = 0, v0
                    while v <= v1 + 1e-6:
                        u = u0 + (p / 2 if j % 2 else 0)
                        while u <= u1 + 1e-6:
                            disc(q, u, v, r); u += p
                        v += p * .866; j += 1
                    up += np.asarray(m, np.float32) / 255 * .0024
                elif o == 'ink':
                    dm.polygon(pts(a[0]), fill=235)
                elif o == 'frame':
                    dm.polygon(pts(a[0]), fill=235); dm.polygon(pts(a[1]), fill=0)
                elif o == 'text':
                    u, v, hh, s, turn = a
                    # `hh` is the height of a capital letter.
                    dm.text((X(u), Y(v)), s, font=font(hh / .72 * ky * SS), fill=235, anchor='mm')
                elif o == 'hazard':
                    u0, v0, u1, v1, p = a
                    m = Image.new('L', (W, HH)); q = ImageDraw.Draw(m)
                    s = u0 - (v1 - v0) - p
                    while s < u1 + p:
                        q.polygon(pts([(s, v0), (s + p / 2, v0), (s + p / 2 + v1 - v0, v1), (s + v1 - v0, v1)]), fill=235); s += p
                    clip = Image.new('L', (W, HH)); ImageDraw.Draw(clip).rectangle([X(u0), Y(v1), X(u1), Y(v0)], fill=255)
                    mark.paste(m, (0, 0), Image.fromarray(np.minimum(np.asarray(clip), np.where(np.asarray(m) > 0, 255, 0).astype(np.uint8))))
                elif o == 'arrow':
                    u, v, s = a
                    dm.polygon(pts([(u, v + s / 2), (u + s * .27, v + s * .12), (u + s * .10, v + s * .12), (u + s * .10, v - s / 2), (u - s * .10, v - s / 2), (u - s * .10, v + s * .12), (u - s * .27, v + s * .12)]), fill=235)
                elif o == 'snow':
                    u, v, s = a
                    for i in range(6):
                        e, f = math.sin(i * math.pi / 3), math.cos(i * math.pi / 3)
                        at = lambda p, q: (X(u + (p * f + q * e) * s), Y(v + (q * f - p * e) * s))
                        wd = max(1, int(.10 * s * kx * SS))
                        dm.line([at(0, 0), at(0, .5)], fill=235, width=wd); dm.line([at(-.15, .46), at(0, .30), at(.15, .46)], fill=235, width=wd)
                elif o == 'blast':
                    u, v, s = a
                    star = [(u + math.sin(i * math.pi / 8) * s * (1 if i % 2 == 0 else .42), v + math.cos(i * math.pi / 8) * s * (1 if i % 2 == 0 else .42)) for i in range(16)]
                    dm.polygon(pts(star), fill=235)
                elif o == 'fan':
                    u, v, s = a
                    for i in range(5):
                        r0, r1 = s * (1 - i * .19), s * (1 - i * .19 - .10)
                        lift(lambda q: (disc(q, u, v, r0), disc(q, u, v, r1, fill=0)), -.003)
                        disc(dh, u, v, r0, fill=225); disc(dh, u, v, r1, fill=0)
                    for i in range(3):
                        e, f = math.cos(i * math.pi / 3), math.sin(i * math.pi / 3)
                        dh.line([(X(u - e * s), Y(v - f * s)), (X(u + e * s), Y(v + f * s))], fill=0, width=max(1, int(.007 * kx * SS)))
                    disc(dh, u, v, s * .16, fill=0)
                else:
                    raise ValueError(o)
            # Height to slope: a little soft, so that a step is a round edge and not a cut.
            hi = blurred(up, SS * .55)[::-1]
            gy, gx = np.gradient(hi)
            s = np.stack([-gx * kx * SS, -gy * ky * SS], -1)
            tilt += s.reshape(h, SS, w, SS, 2).mean((1, 3))
            small = lambda im: np.asarray(im, np.float32)[::-1].reshape(h, SS, w, SS).mean((1, 3)) / 255
            m, d = small(mark), small(hole)
            ink = np.where(d > .02, -np.maximum(d, 0) * (1 - m), m)
        # Edges: the surface leans outwards over their last millimetres.
        for ax, ay, bx, by, ox, oy in t.soft:
            d = -((gu[None, :] - ax) * ox + (gv[:, None] - ay) * oy)
            e = np.array((bx - ax, by - ay)); l = np.linalg.norm(e); e /= l
            s = (gu[None, :] - ax) * e[0] + (gv[:, None] - ay) * e[1]
            across = abs(ox) * (t.u1 - t.u0) + abs(oy) * (t.v1 - t.v0)
            wide = max(min(ROUND, across * .3), 1.3 / min(kx, ky))
            on = np.clip(1 - np.maximum(d, 0) / wide, 0, 1) * (s > -wide) * (s < l + wide) * .85
            tilt[..., 0] += on * ox
            tilt[..., 1] += on * oy
        n = np.concatenate([tilt, np.ones((h, w, 1), np.float32)], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        px = np.stack([n[..., 0] * 127 + 128, n[..., 1] * 127 + 128, ink * 127 + 128], -1)
        px = np.pad(np.clip(np.round(px), 0, 255).astype(np.uint8), ((GUT, GUT), (GUT, GUT), (0, 0)), 'edge')
        out[y - GUT:y + h + GUT, x - GUT:x + w + GUT] = px
    return out


def write():
    from PIL import Image
    P, sets = everything()
    tiles = tiles_of(P)
    dens = pack(tiles)
    used = sum((t.box[2] + 2 * GUT) * (t.box[3] + 2 * GUT) for t in tiles) / SIZE ** 2
    V, I, head = bytearray(), [], {}
    nv = 0
    for name, k in P.items():
        if name.endswith('_L') or name.endswith('_Lb') or name.endswith('_Ls') or name == 'latchL':
            pass
        i0, v0 = len(I), nv
        for p in k.q:
            uv = np.clip(np.round(texels(p) / SIZE * 65535), 0, 65535).astype(int)
            for a, n, t in zip(p.p, p.n, uv):
                V += struct.pack('<3hBx3bxHH', *(int(round(c * 40000)) for c in a), SLOTS.index(p.mat), *(int(round(c * 127)) for c in n), *t)
            I += [int(j) + nv - v0 for j in p.tri.ravel()]
            nv += len(p.p)
        head[name] = [v0, nv - v0, i0, len(I) - i0]
    if len(V) % 4:
        V += bytes(4 - len(V) % 4)
    paint = lambda q: [f'#{q[0]:06x}', *q[1:3], *(q[3:] or (0,)), *((0,) if len(q) < 5 else ())]
    base = {s: paint(PAINT[s]) for s in SLOTS}
    data = {'verts': nv, 'parts': head, 'slots': SLOTS, 'paint': base, 'kinds': {n: {'paint': {s: paint(q) for s, q in KIND[n].items()}, **sets[n]} for n in KIND}}
    with open(os.path.join(HERE, 'cases.bin'), 'wb') as f:
        f.write(V + np.array(I, '<u2').tobytes())
    with open(os.path.join(HERE, 'cases.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    Image.fromarray(draw(tiles)[::-1]).save(os.path.join(HERE, 'cases_draw.webp'), lossless=True, quality=100, method=6)
    if os.path.exists(SHADE):
        s = np.load(SHADE).astype(np.float32)
        s[:8, :8] = 1
        Image.fromarray(np.clip(np.round(s[::-1] * 255), 0, 255).astype(np.uint8)).convert('RGB').save(os.path.join(HERE, 'cases_shade.webp'), quality=88, method=6)
    size = lambda n: os.path.getsize(os.path.join(HERE, n)) // 1024
    print(f'cases: {len(tiles)} pieces, {dens:.0f} texels a metre, {used * 100:.0f} % full; {nv} points, {len(I) // 3} triangles;', ', '.join(f'{n} {size(n)} KB' for n in ('cases.bin', 'cases.json', 'cases_draw.webp', 'cases_shade.webp') if os.path.exists(os.path.join(HERE, n))))


def count():
    P, sets = everything()
    for n, S in sets.items():
        line = f'{n:7} shut {whole(P, S).count():5}  far {P["far_" + n].count():4}'
        if S['shut']:
            line += f'  open {opened(P, S, n).count():5}'
        print(line)
    print({n: k.count() for n, k in P.items()})
    print(f'{pack(tiles_of(P)):.0f} texels a metre')


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if 'bpy' in sys.modules or os.path.basename(sys.executable).lower().startswith('blender'):
        shade(int(args[0]) if args else 24)
    elif args[:1] == ['count']:
        count()
    else:
        write()
