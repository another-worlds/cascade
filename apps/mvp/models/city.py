"""The city's own shapes (city stage 1, ADR 0090): what the main places of the
walk are built of. The review ПВ-050 found what our rooms lack beside
Lorville: walls that lean, portals with cut corners, trusses, long runs of
pipes, words painted on the floor and the walls, one paint for the whole
structure. They are here, on top of dress.py and kit.py, which stay as they are.

    c = City('court', 7, plan)
    w = c.side(box, '-x')            a wall, t along it in the place's metres
    p = c.lean(...)                  the same at a slant
    c.word(w, t, y, h, 'ДВОР 7')     letters made of strokes, no picture

A wall is a Plane: t along it, y up it, d into it (negative: into the room).
Metres, x right, y up, -z forward.
"""
import json
import math
import os

import numpy as np

import kit as K
from dress import Dress, grid  # noqa: F401

# ---------------------------------------------------------------- the paint

# One dark hull, two calm panels, one yellow of the structure; the second colour of a place comes with the place.
PAINT = {
    'wall': (.145, .131, .113), 'pale': (.330, .305, .268), 'dark': (.035, .034, .034), 'plate': (.088, .084, .079), 'concrete': (.170, .163, .150), 'teal': (.032, .115, .122),
    'orange': (.52, .135, .022), 'warm': (1, .66, .34), 'cold': (.68, .87, 1), 'steel': (.20, .205, .21),
}
GLOW = {'warm': 15, 'cold': 13, 'amber': 9, 'red': 9, 'signal': 7, 'window': 1.1, 'furnace': 18}
# What the city adds to the kit's materials, always the same list: the page draws all kits of the city with one program.
MORE = {
    'slate': ((.080, .080, .080), .5, .1, 0),     # the big forms: a dark neutral hull
    'mustard': ((.44, .245, .036), .5, 0, 0),     # the structure
    'sand': ((.66, .44, .13), .5, 0, 0),          # its lit edge
    'rust': ((.165, .028, .017), .5, 0, 0),       # dark red mains
    'ink': ((.56, .55, .51), .75, 0, 0),          # white paint: words, hatching
    'soot': ((.016, .016, .017), .75, 0, 0),      # black paint
    'signal': ((1, .135, .035), .4, 0, 6),        # a thin red-orange line lamp, calmer than the kit's red
}
for _name, _m in MORE.items():
    if _name not in K.MATS:
        K.NAMES.append(_name)
    K.MATS[_name] = _m

AMBER, WARM, COLD, SKY, FLOOD = 0xffa04a, 0xffb46a, 0xb4dcff, 0x9fe6ee, 0x8ad4ea


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def frame(a, b):
    """The turn that lays x along a and y along b (z: a x b), as (x, y, z, w)."""
    a, b = unit(a), unit(b)
    m = np.stack([a, b, np.cross(a, b)], 1)
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = math.sqrt(t + 1) * 2
        q = ((m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4)
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = math.sqrt(m[i, i] - m[j, j] - m[k, k] + 1) * 2
        q = [0, 0, 0, (m[k, j] - m[j, k]) / s]
        q[i], q[j], q[k] = s / 4, (m[j, i] + m[i, j]) / s, (m[k, i] + m[i, k]) / s
    return tuple(float(v) for v in q)


class Plane:
    """A wall at any slant: p(t, y, d) = o + t along + y up + d into it."""

    def __init__(self, kit, o, along, up, into):
        self.k, self.o = kit, np.asarray(o, float)
        self.T, self.Y, self.D = unit(along), unit(up), unit(into)
        self.right = 1 if np.dot(np.cross(self.T, self.Y), self.D) < 0 else -1  # which way of t is to the right of who looks at it
        self.flat = all(np.abs(v).max() > .99999 for v in (self.T, self.Y, self.D))

    def p(self, t, y, d=0.0):
        return tuple(self.o + self.T * t + self.Y * y + self.D * d)

    def inward(self):
        return tuple(float(round(-v, 6)) for v in self.D)

    def box(self, t0, t1, y0, y1, d0, d1, mat, cut=.012, dens=None, **o):
        if self.flat:
            return self.k.box(self.p(t0, y0, d0), self.p(t1, y1, d1), mat, cut, dens=dens, **o)
        h = np.abs((t1 - t0, y1 - y0, d1 - d0)) / 2
        if h.min() < 1e-4:
            return
        self.k._add(K.BOX, mat, self.p((t0 + t1) / 2, (y0 + y1) / 2, (d0 + d1) / 2), h, frame(self.T, self.Y), min(cut, h.min() * .8), 63, dens)

    def slab(self, a, b, wide, d0, d1, mat, cut=.012, more=0.0, dens=None):
        """A bar in the wall's plane from a to b (t, y), `wide` across, `more` longer at both ends."""
        A = self.T * (b[0] - a[0]) + self.Y * (b[1] - a[1])
        L = float(np.linalg.norm(A)) + 2 * more
        B = np.cross(self.D, unit(A))
        h = np.array((L, wide, abs(d1 - d0))) / 2
        self.k._add(K.BOX, mat, self.p((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (d0 + d1) / 2), h, frame(A, B), min(cut, h.min() * .8), 63, dens)

    def tube(self, a, b, r, mat, **o):
        self.k.tube(self.p(*a), self.p(*b), r, mat, **o)

    def quad(self, pts, mat, d=-.004, dens=None):
        """Four points (t, y), counter-clockwise for who looks at the wall: paint."""
        a, b, c, e = (self.p(t, y, d) for t, y in pts)
        self.k.sheet([[a, b], [e, c]], mat, dens)


# ---------------------------------------------------------------- letters

def _oct(x0, y0, x1, y1, c=.95):
    return [(x0, y0 + c), (x0, y1 - c), (x0 + c, y1), (x1 - c, y1), (x1, y1 - c), (x1, y0 + c), (x1 - c, y0), (x0 + c, y0), None]


# Strokes on a field 6 high: the width, then lines of points (a stroke is 1 thick; None at the end closes it) and Q: a filled quad.
_BOWL = [(.5, 6), (.5, .5), (2.6, .5), (3.5, 1.4), (3.5, 2.5), (2.6, 3.4), (1, 3.4)]
GLYPHS = {
    'А': (4, [(.5, 0), (.5, 4.5), (1.5, 5.5), (2.5, 5.5), (3.5, 4.5), (3.5, 0)], [(1, 2.3), (3, 2.3)]),
    'Б': (4, [(3.4, 5.5), (.5, 5.5), (.5, .5), (2.6, .5), (3.5, 1.4), (3.5, 2.4), (2.6, 3.3), (1, 3.3)]),
    'В': (4, [(.5, 0), (.5, 6)], [(1, 5.5), (2.4, 5.5), (3.3, 4.6), (3.3, 4.0), (2.4, 3.1), (1, 3.1)], [(2.75, 2.95), (3.5, 2.2), (3.5, 1.4), (2.6, .5), (1, .5)]),
    'Г': (3.6, [(3.6, 5.5), (.5, 5.5), (.5, 0)]),
    'Д': (4.4, [(1.1, 1.5), (1.1, 4.5), (2.1, 5.5), (3.3, 5.5), (3.3, 1.5)], [(0, 1), (4.4, 1)], [(.4, .5), (.4, -.5)], [(4.0, .5), (4.0, -.5)]),
    'Е': (3.7, [(3.7, 5.5), (.5, 5.5), (.5, .5), (3.7, .5)], [(1, 3), (3.2, 3)]),
    'Ж': (5.2, [(2.6, 0), (2.6, 6)], [(.5, 5.9), (1.4, 3), (.5, .1)], [(4.7, .1), (3.8, 3), (4.7, 5.9)], [(1.7, 3), (3.5, 3)]),
    'З': (4, [(.5, 5.5), (2.5, 5.5), (3.4, 4.6), (3.4, 4.0), (2.5, 3.1), (1.4, 3.1)], [(2.75, 2.95), (3.5, 2.2), (3.5, 1.4), (2.6, .5), (.5, .5)]),
    'И': (4, [(.5, 0), (.5, 6)], [(3.5, 0), (3.5, 6)], ('Q', (1, .2), (3, 4.4), (3, 5.8), (1, 1.6))),
    'Й': (4, [(.5, 0), (.5, 6)], [(3.5, 0), (3.5, 6)], ('Q', (1, .2), (3, 4.4), (3, 5.8), (1, 1.6)), ('Q', (1.2, 6.5), (2.8, 6.5), (2.8, 7.2), (1.2, 7.2))),
    'К': (4, [(.5, 0), (.5, 6)], [(3.4, 5.9), (1.7, 3), (3.4, .1)], [(1, 3), (1.5, 3)]),
    'Л': (4.2, [(0, .5), (.75, .5), (1.6, 1.6), (1.6, 5.5), (3.7, 5.5), (3.7, 0)]),
    'М': (5, [(.5, 0), (.5, 6)], [(4.5, 0), (4.5, 6)], [(1.0, 5.2), (2.5, 2.7), (4.0, 5.2)]),
    'Н': (4, [(.5, 0), (.5, 6)], [(3.5, 0), (3.5, 6)], [(1, 3), (3, 3)]),
    'О': (4, _oct(.5, .5, 3.5, 5.5)),
    'П': (4, [(.5, 0), (.5, 5.5), (2.5, 5.5), (3.5, 4.5), (3.5, 0)]),
    'Р': (4, [(.5, 0), (.5, 5.5), (2.6, 5.5), (3.5, 4.6), (3.5, 3.5), (2.6, 2.6), (1, 2.6)]),
    'С': (3.8, [(3.8, 5.5), (1.4, 5.5), (.5, 4.6), (.5, 1.4), (1.4, .5), (3.8, .5)]),
    'Т': (4, [(0, 5.5), (4, 5.5)], [(2, 5), (2, 0)]),
    'У': (4, [(.5, 6), (.5, 3.7), (1.4, 2.8), (3, 2.8)], [(3.5, 6), (3.5, 1.4), (2.6, .5), (.6, .5)]),
    'Ф': (5, [(2.5, 0), (2.5, 6)], _oct(.5, 1.5, 4.5, 5.0, .9)),
    'Х': (4, [(.6, .1), (3.4, 5.9)], [(.6, 5.9), (3.4, .1)]),
    'Ц': (4.4, [(.5, 6), (.5, 1.2), (3.3, 1.2), (3.3, 6)], [(3.3, 1.2), (4.4, 1.2)], [(3.9, .7), (3.9, -.2)]),
    'Ч': (4, [(.5, 6), (.5, 3.7), (1.4, 2.8), (3, 2.8)], [(3.5, 6), (3.5, 0)]),
    'Ш': (5, [(.5, 6), (.5, .5), (4.5, .5), (4.5, 6)], [(2.5, 1), (2.5, 6)]),
    'Щ': (5.6, [(.5, 6), (.5, 1.2), (4.5, 1.2), (4.5, 6)], [(2.5, 1.7), (2.5, 6)], [(4.5, 1.2), (5.6, 1.2)], [(5.1, .7), (5.1, -.2)]),
    'Ъ': (4.6, [(0, 5.5), (1.1, 5.5), (1.1, .5), (3.2, .5), (4.1, 1.4), (4.1, 2.5), (3.2, 3.4), (1.6, 3.4)]),
    'Ы': (5.6, _BOWL, [(5.1, 0), (5.1, 6)]),
    'Ь': (4, _BOWL),
    'Э': (3.9, [(.3, 5.5), (2.5, 5.5), (3.4, 4.6), (3.4, 1.4), (2.5, .5), (.3, .5)], [(1.4, 3), (2.9, 3)]),
    'Ю': (5.6, [(.5, 0), (.5, 6)], [(1, 3), (1.8, 3)], _oct(2.3, .5, 5.1, 5.5, .9)),
    'Я': (4, [(3.5, 0), (3.5, 5.5), (1.4, 5.5), (.5, 4.6), (.5, 3.5), (1.4, 2.6), (3, 2.6)], ('Q', (.2, 0), (1.4, 0), (2.5, 2.1), (1.3, 2.1))),
    '0': (4, _oct(.5, .5, 3.5, 5.5)),
    '1': (3, [(.6, 5.5), (2.1, 5.5), (2.1, 0)]),
    '2': (4, [(.5, 5.5), (2.6, 5.5), (3.5, 4.6), (3.5, 3.9), (2.6, 3), (1.4, 3), (.5, 2.1), (.5, .5), (3.6, .5)]),
    '3': (4, [(.5, 5.5), (2.5, 5.5), (3.4, 4.6), (3.4, 4.0), (2.5, 3.1), (1.4, 3.1)], [(2.75, 2.95), (3.5, 2.2), (3.5, 1.4), (2.6, .5), (.5, .5)]),
    '4': (4, [(.5, 6), (.5, 2.4), (3, 2.4)], [(3.5, 6), (3.5, 0)]),
    '5': (4, [(3.6, 5.5), (.5, 5.5), (.5, 3.4), (2.6, 3.4), (3.5, 2.5), (3.5, 1.4), (2.6, .5), (.4, .5)]),
    '6': (4, [(3.5, 5.5), (1.4, 5.5), (.5, 4.6), (.5, 1.4), (1.4, .5), (2.6, .5), (3.5, 1.4), (3.5, 2.4), (2.6, 3.3), (1, 3.3)]),
    '7': (4, [(.2, 5.5), (3.5, 5.5), (3.5, 4.1), (1.75, 0)]),
    '8': (4, _oct(.6, 3.1, 3.4, 5.5, .8), _oct(.5, .5, 3.5, 3.1, .8)),
    '9': (4, [(.5, .5), (2.6, .5), (3.5, 1.4), (3.5, 4.6), (2.6, 5.5), (1.4, 5.5), (.5, 4.6), (.5, 3.6), (1.4, 2.7), (3, 2.7)]),
    '-': (3, [(.3, 3), (2.7, 3)]), '·': (2, ('Q', (.4, 2.4), (1.6, 2.4), (1.6, 3.6), (.4, 3.6))), '.': (1.6, ('Q', (.3, 0), (1.3, 0), (1.3, 1), (.3, 1))), ' ': (2.2,),
}


def strokes(line, w=1.0):
    """A line of points as quads with clean corners, counter-clockwise."""
    closed = line[-1] is None
    P = [np.array(p, float) for p in (line[:-1] if closed else line)]
    n = len(P)
    seg = [(P[i], P[(i + 1) % n]) for i in range(n if closed else n - 1)]
    N = [np.array((-(b - a)[1], (b - a)[0])) / np.linalg.norm(b - a) for a, b in seg]

    def corner(i, j):
        """The half width at the joint of the segments i and j."""
        return (N[i] + N[j]) / (1 + float(N[i] @ N[j])) * w / 2
    out = []
    for i, (a, b) in enumerate(seg):
        m0 = corner(i - 1, i) if i or closed else N[i] * w / 2
        m1 = corner(i, (i + 1) % len(seg)) if i + 1 < len(seg) or closed else N[i] * w / 2
        out.append((a - m0, b - m1, b + m1, a + m0))
    return out


def glyph(ch):
    """(width, quads) of a letter on the field 6 high."""
    g = GLYPHS[ch]
    quads = []
    for q in g[1:]:
        quads += [tuple(np.array(v, float) for v in q[1:])] if q[0] == 'Q' else strokes(q)
    return g[0], quads


def bent(P):
    """The normals of a net's points, four for each of its pieces in the order of kit.mesh(), in Blender's axes."""
    P = np.asarray(P, float)

    def along(axis):
        g = np.gradient(P, axis=axis) if P.shape[axis] > 2 else np.repeat(np.diff(P, axis=axis), 2, axis)
        a, b = P.take(0, axis), P.take(-1, axis)
        if P.shape[axis] > 3 and np.abs(a - b).max() < 1e-4:
            # A net that closes on itself has no edge there.
            m = (P.take(1, axis) - P.take(-2, axis)) / 2
            for i in (0, -1):
                g[(slice(None), i) if axis else (i,)] = m
        return g
    N = np.cross(along(1), along(0))
    L = np.linalg.norm(N, axis=2, keepdims=True)
    out = []
    for i in range(P.shape[1] - 1):
        for r in range(P.shape[0] - 1):
            flat = np.cross(P[r, i + 1] - P[r, i], P[r + 1, i] - P[r, i]) + np.cross(P[r + 1, i] - P[r + 1, i + 1], P[r, i + 1] - P[r + 1, i + 1])
            l = np.linalg.norm(flat)
            flat = flat / l if l > 1e-12 else np.array((0., 1, 0))
            q = [N[a, b] / L[a, b] if L[a, b] > 1e-9 else flat for a, b in ((r, i), (r, i + 1), (r + 1, i + 1), (r + 1, i))]
            q = [v if v @ flat > .05 else flat for v in q]
            out.append([(v[0], -v[2], v[1]) for v in q])
    return out


def blurred(q, axis, s):
    """A field smoothed along an axis by a bell of s texels; its edges stay where they are."""
    n = int(math.ceil(2.5 * s))
    if s < .3 or q.shape[axis] < 2:
        return q
    k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2)
    e = np.pad(q, [(n, n) if i == axis else (0, 0) for i in range(3)], 'edge')
    return sum(w * e[tuple(slice(m, m + q.shape[axis]) if i == axis else slice(None) for i in range(3))] for m, w in enumerate(k / k.sum())).astype(q.dtype)


# ---------------------------------------------------------------- the city

class City(Dress):
    def __init__(self, name, seed=1, plan=(), paint=None, glow=None):
        super().__init__(name, seed, plan, paint={**PAINT, **(paint or {})}, glow={**GLOW, **(glow or {})}, pools=True)
        self.far = {}  # room: metres it is seen from, where the page's own number is wrong

    def room(self, name, dens=14.0, sun=0, eyes=(), seen=None):
        super().room(name, dens, sun, eyes)
        if seen:
            self.far[name] = seen

    def mesh(self):
        """Soft things are nets of flat pieces: the bake sees them bent, or low light would draw every piece."""
        ob = super().mesh()
        me, out = ob.data, []
        for p in self.prims:
            if p[0] == K.BOX:
                out += [None] * bin(int(p[15]) & 63).count('1')
            elif p[0] != K.SHEET:
                n = int(p[14])
                out += [None] * (n * (1 if p[0] == K.TUBE else max(4, n // 2)))
            else:
                out += bent(self.sheets[int(p[15])])
        N = np.empty((len(out) * 4, 3), np.float32)
        for i, q in enumerate(out):
            N[i * 4:i * 4 + 4] = me.polygons[i].normal if q is None else q
        me.polygons.foreach_set('use_smooth', np.ones(len(out), bool))
        me.normals_split_custom_set(N)
        return ob

    def bake(self, *a, **o):
        """The light of a soft thing runs on from piece to piece."""
        light = super().bake(*a, **o)
        for (j, _), (x, y, w, h) in self.place.items():
            p = self.prims[j]
            if p[0] == K.SHEET and int(p[14]) >= 8:
                rows, cols = len(self.sheets[int(p[15])]) - 1, int(p[14])
                q = light[y:y + h, x:x + w]
                for axis, s in ((0, .55 * h / rows), (1, .55 * w / cols)):
                    q = blurred(q, axis, s)
                light[y:y + h, x:x + w] = q
        return light

    def write(self, folder, quality=90):
        super().write(folder, quality)
        path = os.path.join(folder, f'{self.name}_parts.json')
        head = json.load(open(path, encoding='utf8'))
        for r in head['rooms']:
            if r['name'] in self.far:
                r['seen'] = self.far[r['name']]
        with open(path, 'w', encoding='utf8', newline='\n') as f:
            json.dump(head, f, ensure_ascii=False, separators=(',', ':'))

    # ---- planes

    def side(self, box, s):
        """A straight wall of a box; t and y are the place's metres."""
        x0, _, z0, x1, _, z1 = box
        o, T, D = {'-x': ((x0, 0, 0), (0, 0, 1), (-1, 0, 0)), '+x': ((x1, 0, 0), (0, 0, 1), (1, 0, 0)), '-z': ((0, 0, z0), (1, 0, 0), (0, 0, -1)), '+z': ((0, 0, z1), (1, 0, 0), (0, 0, 1))}[s]
        w = Plane(self, o, T, (0, 1, 0), D)
        w.t0, w.t1, w.s = (z0, z1, s) if 'x' in s else (x0, x1, s)
        return w

    def slope(self, foot, top, along):
        """A leaning wall: from the foot line to the top line (points of the cross-section), t along `along` in the place's metres, y from the foot up the slant."""
        foot, top, along = np.asarray(foot, float), np.asarray(top, float), np.asarray(along, float)
        up = top - foot
        n = np.cross(along, up)
        into = n if n[1] > 0 else -n  # away from who stands under it
        return Plane(self, foot, along, up, into)

    def ground(self, y=0.0, up='-z'):
        """The floor as a wall that lies: who looks along `up` reads the words on it. t to the right, y away from the eyes; o = 0."""
        U = {'-z': (0, 0, -1), '+z': (0, 0, 1), '-x': (-1, 0, 0), '+x': (1, 0, 0)}[up]
        return Plane(self, (0, y, 0), np.cross(U, (0, 1, 0)), U, (0, -1, 0))

    # ---- bars between two points

    def bar(self, p, q, wide, high, mat, up=(0, 1, 0), cut=.012, more=0.0, dens=None):
        """A beam from p to q: `high` along up, `wide` across it."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        A = q - p
        L = float(np.linalg.norm(A)) + 2 * more
        A = unit(A)
        S = unit(np.cross(A, up))
        U = np.cross(S, A)
        h = np.array((L, high, wide)) / 2
        self._add(K.BOX, mat, (p + q) / 2, h, frame(A, U), min(cut, h.min() * .8), 63, dens)

    def ibeam(self, p, q, wide, high, mat, up=(0, 1, 0), edge=None, **o):
        """An I-beam: two flanges and a web between them."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        A = unit(q - p)
        S = unit(np.cross(A, up))
        U = np.cross(S, A)
        t = max(.03, high * .12)
        for s in (-1, 1):
            c = U * s * (high / 2 - t / 2)
            self.bar(p + c, q + c, wide, t, edge or mat, up, **o)
        self.bar(p, q, wide * .3, high - 2 * t, mat, up, **o)

    def cable(self, p, q, sag, r=.02, mat='rubber', n=9):
        """A cable that hangs between two points."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        P = [p + (q - p) * i / n - np.array((0, sag * 4 * (i / n) * (1 - i / n), 0)) for i in range(n + 1)]
        for a, b in zip(P, P[1:]):
            self.tube(a, b, r, mat, n=6, caps=False)

    def truss(self, p, q, high, wide, mat='dark', step=1.15, deck='grate', bar=.13, lit=None):
        """A lattice bridge along x or z: four chords, slants on both sides, a deck."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        L = float(np.linalg.norm(q - p))
        A = (q - p) / L
        S = unit(np.cross(A, (0, 1, 0)))
        n = max(2, round(L / step))
        U = np.array((0, high, 0))
        for s in (-1, 1):
            a = p + S * s * wide / 2
            for h in (0, 1):
                self.bar(a + U * h, a + U * h + A * L, bar, bar * 1.35, mat, cut=.015)
            for i in range(n):
                u, v = a + A * L * i / n, a + A * L * (i + 1) / n
                if i % 2:
                    u, v = v, u
                self.bar(u, v + U, bar * .55, bar * .7, mat, cut=.008)
            for i in range(0, n + 1, 2):
                u = a + A * min(L - bar, max(bar, L * i / n))
                self.bar(u, u + U, bar * .7, bar * .7, mat, up=S, cut=.008)
            if lit:
                self.bar(a - np.array((0, bar * .75, 0)) + A * L * .12, a - np.array((0, bar * .75, 0)) + A * L * .88, .035, .02, lit, cut=0)
        for i in range(0, n + 1):
            u = p + A * L * i / n
            self.bar(u - S * wide / 2, u + S * wide / 2, bar * .6, bar * .6, mat, cut=.008)
        if deck:
            c = (p + q) / 2 + np.array((0, bar * .7, 0))
            self._add(K.BOX, deck, c, (L / 2, .015, wide / 2 - bar / 2), frame(A, (0, 1, 0)), 0)

    # ---- walls

    def gate(self, w, t0, t1, top, corner=.9, jamb=.5, d0=-.6, d1=.3, mat='dark', lip='mustard', lit='cold', y0=0.0, hatch=True):
        """An opening with cut corners in the wall w: a thick frame, a yellow lip round it, a line of light in its throat."""
        ins = [(t0, y0), (t0, top - corner), (t0 + corner, top), (t1 - corner, top), (t1, top - corner), (t1, y0)]

        def ring(wide, a, b, m, gap=0.0, cut=.03, from_y=0.0):
            # The slanting pieces stand a little proud: the joints of the straight ones end under them.
            for i, (p, q) in enumerate(zip(ins, ins[1:])):
                p, q = np.array(p, float), np.array(q, float)
                A = (q - p) / np.linalg.norm(q - p)
                out = np.array((-A[1], A[0]))  # to the left of the way up, over and down: away from the opening
                c = out * (gap + wide / 2)
                slant = i in (1, 3)
                if i == 0:
                    p = p + (0, from_y)
                if i == 4:
                    q = q + (0, from_y)
                k = .02 if slant else 0
                w.slab(p + c, q + c, wide, a - k, b + k, m, cut, more=(gap + wide) * .4142 + (.03 if slant else 0))
        ring(jamb, d0, d1, mat)
        if lip:
            # The lip and the hatching stand a few millimetres into the opening: in the jamb's own plane they would flicker.
            ring(.11, d0 - .05, d0 + .16, lip, gap=-.006, cut=.012, from_y=1.15 if hatch else 0)
            ring(.05, d0 - .03, d0 + .02, 'sand', gap=jamb - .03, cut=.006)
        if hatch:
            for t, s in ((t0, -1), (t1, 1)):
                w.box(t - s * .008, t + s * .12, y0, y0 + 1.15, d0 - .06, d0 + .3, 'hazard', 0)
                w.box(t + s * .02, t + s * (jamb + .1), y0, y0 + .34, d0 - .1, d1, mat, .04)
        if lit:
            c = (corner + .1) * 1.0
            w.box(t0 + c, t1 - c, top + .02, top - .015, d0 + .32, d0 + .38, lit, 0)
            for (p, q) in ((ins[1], ins[2]), (ins[3], ins[4])):
                p, q = np.array(p, float), np.array(q, float)
                e = (q - p) * .12
                w.slab(p + e, q - e, .03, d0 + .32, d0 + .38, lit, 0)

    def door(self, w, t0, t1, y, high=2.15, leaf='mustard', lamp='cold', d=0.0):
        """A shut door of the works in a dark frame: a leaf with a slit of light, a lamp under a hood, a call panel beside it."""
        for a, b in ((t0, t0 + .16), (t1 - .16, t1)):
            w.box(a, b, y, y + high + .18, d - .16, d + .3, 'dark', .03)
        w.box(t0 - .04, t1 + .04, y + high, y + high + .24, d - .22, d + .3, 'dark', .04)
        w.box(t0 + .16, t1 - .16, y, y + high, d + .04, d + .12, leaf, .02)
        w.box(t0 + .16, t1 - .16, y, y + .22, d + .02, d + .06, 'steel', .01)
        m = (t0 + t1) / 2
        w.box(m - .16, m + .16, y + 1.18, y + 1.72, d + .02, d + .06, 'dark', .02)
        w.box(m - .11, m + .11, y + 1.24, y + 1.66, d + .012, d + .03, 'window', 0)
        self.hatch(w, t0 + .2, t1 - .2, y + .3, y + .42, 'soot', .2, d + .036)
        w.box(t0 + .24, t1 - .24, y + high - .035, y + high, d - .12, d - .05, lamp, 0)
        w.box(t1 + .1, t1 + .32, y + 1.1, y + 1.5, d - .06, d + .2, 'dark', .02)
        w.box(t1 + .15, t1 + .27, y + 1.36, y + 1.42, d - .07, d - .05, 'cyan', 0)

    def cladding(self, w, t0, t1, y0, y1, cols=1, rows=1, mat='wall', d=.08, deep=.3, gap=.03, cut=.03, dens=None):
        """A field of calm panels; cols and rows: how many, or their relative sizes; mat: one, or a list taken in turn."""
        def marks(a, b, n):
            q = [1] * n if isinstance(n, int) else n
            c = np.concatenate([[0], np.cumsum(q)]) / sum(q)
            return a + (b - a) * c
        T, Y, i = marks(t0, t1, cols), marks(y0, y1, rows), 0
        for v0, v1 in zip(Y, Y[1:]):
            for u0, u1 in zip(T, T[1:]):
                m = mat if isinstance(mat, str) else mat[i % len(mat)]
                i += 1
                if m:
                    w.box(u0 + gap / 2, u1 - gap / 2, v0 + gap / 2, v1 - gap / 2, d, d + deep, m, cut, dens=dens)

    def lampline(self, w, t0, t1, y, mat='signal', d=-.02, high=.06, box=True, parts=1, gap=.35):
        """A line lamp in its housing; in several pieces it reads as a signal along the wall."""
        if box:
            w.box(t0 - .12, t1 + .12, y - high * 1.35, y + high * 1.35, d - .01, d + .2, 'soot', .015)
        L = (t1 - t0 - gap * (parts - 1)) / parts
        for i in range(parts):
            a = t0 + i * (L + gap)
            w.box(a, a + L, y - high / 2, y + high / 2, d - .03, d + .02, mat, 0)

    def mains(self, w, t0, t1, y, run, d=.2, step=2.2, clamp='dark'):
        """Pipes along a wall: run = [(radius, material)…] one over another, held by clamps every `step`."""
        q = y
        for r, m in run:
            w.tube((t0, q + r, d), (t1, q + r, d), r, m, n=14 if r > .08 else 10, caps=False)
            n = max(1, round((t1 - t0) / step))
            for i in range(n):
                t = t0 + (t1 - t0) * (i + .5) / n
                w.tube((t - .045, q + r, d), (t + .045, q + r, d), r * 1.16 + .008, clamp, n=14 if r > .08 else 10)
            q += 2 * r + .05
        n = max(1, round((t1 - t0) / step))
        for i in range(n):
            t = t0 + (t1 - t0) * (i + .5) / n
            w.box(t - .035, t + .035, y - .05, q, d, d + .3, clamp, .008)
        return q

    def louvre(self, w, t0, t1, y0, y1, d=.05, deep=.2, mat='dark', back='soot', pitch=.13, tilt=.6, rim='wall'):
        """Slats in a frame."""
        if rim:
            for a, b, c, e in ((t0, t1, y0, y0 + .07), (t0, t1, y1 - .07, y1), (t0, t0 + .07, y0 + .07, y1 - .07), (t1 - .07, t1, y0 + .07, y1 - .07)):
                w.box(a, b, c, e, d - .04, d + deep, rim, .012)
        w.box(t0, t1, y0, y1, d + deep - .02, d + deep, back, 0)
        n = max(2, int((y1 - y0 - .14) / pitch))
        up = w.Y * math.cos(tilt) + w.D * math.sin(tilt)
        for i in range(n):
            y = y0 + .07 + (y1 - y0 - .14) * (i + .5) / n
            c = w.p((t0 + t1) / 2, y, d + deep * .45)
            self._add(K.BOX, mat, c, ((t1 - t0) / 2 - .07, pitch * .62, .008), frame(w.T, up), .004)

    def hatch(self, w, t0, t1, y0, y1, mat='ink', step=.36, d=-.004, lean=1):
        """Slanting stripes of paint in a band."""
        H, n = y1 - y0, max(1, int((t1 - t0 - (y1 - y0)) / step))
        s = w.right * lean
        for i in range(n + 1):
            a = t0 + (t1 - t0 - H - step * .5) * i / n
            pts = [(a, y0), (a + step * .5, y0), (a + step * .5 + H, y1), (a + H, y1)] if s > 0 else [(a + H, y0), (a + H + step * .5, y0), (a + step * .5, y1), (a, y1)]
            if w.right < 0:
                pts = [pts[1], pts[0], pts[3], pts[2]]
            w.quad(pts, mat, d)

    def word(self, w, t, y, h, text, mat='ink', d=-.004, deep=0.0, space=1.0, wide=1.0, at='middle', slim=1.0, dens=None):
        """Letters of strokes on a plane, their foot at y: painted (deep 0) or standing out by `deep`. Returns the width."""
        k = h / 6
        G = [glyph(c) for c in text]
        W = sum(g[0] for g in G) * k * wide + space * k * (len(G) - 1)
        x = {'middle': -W / 2, 'left': 0, 'right': -W}[at]
        for gw, quads in G:
            for q in quads:
                pts = [(t + w.right * (x + p[0] * k * wide), y + p[1] * k) for p in q]
                if deep:
                    c = [w.p(a, b, d - deep) for a, b in pts]
                    e = [w.p(a, b, d) for a, b in pts]
                    self.sheet([[c[0], c[1]], [c[3], c[2]]], mat, dens)
                    for i in range(4):
                        j = (i + 1) % 4
                        self.sheet([[e[i], e[j]], [c[i], c[j]]], mat, dens)
                else:
                    w.quad(pts, mat, d, dens)
            x += gw * k * wide + space * k
        return W

    def chevron(self, w, t, y, h, mat='ink', way=1, d=-.004, thick=.36):
        """An arrow head that points up the plane (way 1), or to the right (way 2), or to the left (-2)."""
        L = h * 1.15
        P = [(-L / 2, -h / 2), (0, h / 2 - h * thick), (L / 2, -h / 2), (L / 2, -h / 2 + h * thick), (0, h / 2), (-L / 2, -h / 2 + h * thick)]
        if abs(way) == 2:
            P = [(p[1] * (1 if way > 0 else -1), -p[0] * (1 if way > 0 else -1)) for p in P]
        for q in ((P[0], P[1], P[4], P[5]), (P[1], P[2], P[3], P[4])):
            w.quad([(t + w.right * a, y + b) for a, b in q], mat, d)

    def stripe(self, w, t0, t1, y0, y1, mat, d=-.003):
        """A painted band; its sides run along the plane's axes."""
        a, b = (t0, t1) if w.right > 0 else (t1, t0)
        w.quad([(a, y0), (b, y0), (b, y1), (a, y1)], mat, d)

    # ---- what people hold and walk on

    def rail(self, p, q, kind='panel', top='mustard', high=1.08, step=1.5, up0=.0):
        """A railing from p to q (its foot line, level or on a stair): posts, a yellow hand, dark panels or bars."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        L = float(np.linalg.norm(q - p))
        n = max(1, round(L / step))
        H = np.array((0, high, 0))
        for i in range(n + 1):
            a = p + (q - p) * i / n
            self.bar(a + (0, up0, 0), a + H - (0, .02, 0), .05, .07, 'dark', up=unit(np.cross(q - p, (0, 1, 0))), cut=.01)
        self.bar(p + H, q + H, .075, .05, top, cut=.014, more=.03)
        if kind == 'panel':
            for i in range(n):
                a, b = p + (q - p) * (i + .07) / n, p + (q - p) * (i + .93) / n
                m = np.array((0, .46, 0))
                self.bar(a + m, b + m, .03, .56, 'slate', cut=.008)
                self.bar(a + (0, .86, 0), b + (0, .86, 0), .025, .03, 'steel', cut=.006)
        else:
            for h in (.35, .62, .86):
                self.bar(p + (0, h, 0), q + (0, h, 0), .025, .03, 'steel', cut=.006)
        self.bar(p + (0, .07, 0), q + (0, .07, 0), .02, .13, 'dark', cut=.004)

    def flight(self, box, to, n, side='dark', lit='cold', clear=.0, edge='sand'):
        """Chunky steps in a box, from its low end up `to` its high end; the last rise is the floor above."""
        x0, y0, z0, x1, y1, z1 = box
        run = (x1 - x0 if 'x' in to else z1 - z0) / (n - 1)
        r = (y1 - y0) / n
        for i in range(n - 1):
            y = y0 + r * (i + 1)
            a = i * run
            if to == '-z':
                A, B = (x0, z1 - a - run), (x1, z1 - a)
            elif to == '+z':
                A, B = (x0, z0 + a), (x1, z0 + a + run)
            elif to == '-x':
                A, B = (x1 - a - run, z0), (x1 - a, z1)
            else:
                A, B = (x0 + a, z0), (x0 + a + run, z1)
            m = clear
            if 'z' in to:
                s = -1 if to == '-z' else 1
                nose = B[1] if s < 0 else A[1]
                self.box((A[0] + m, y - .09, A[1] - (.05 if s > 0 else 0)), (B[0] - m, y, B[1] + (.05 if s < 0 else 0)), 'plate', .018)
                self.box((A[0] + m + .02, y - .004, nose + s * .0 - (.05 if s > 0 else -.0)), (B[0] - m - .02, y + .003, nose + (.05 if s < 0 else 0)), edge, 0)
                if lit and i % 2 == 0:
                    # Set into the riser, not before it: it lights the step below and the riser stays dark.
                    self.box((A[0] + m + .3, y - .134, nose + s * .024 - .006), (B[0] - m - .3, y - .118, nose + s * .024 + .006), lit, 0)
                self.box((A[0] + m, y - r, nose + s * .03 - .01), (B[0] - m, y - .09, nose + s * .03 + .01), 'dark', 0)
            else:
                s = -1 if to == '-x' else 1
                nose = B[0] if s < 0 else A[0]
                self.box((A[0] - (.05 if s > 0 else 0), y - .09, A[1] + m), (B[0] + (.05 if s < 0 else 0), y, B[1] - m), 'plate', .018)
                self.box((nose - (.05 if s > 0 else 0), y - .004, A[1] + m + .02), (nose + (.05 if s < 0 else 0), y + .003, B[1] - m - .02), edge, 0)
                self.box((nose + s * .03 - .01, y - r, A[1] + m), (nose + s * .03 + .01, y - .09, B[1] - m), 'dark', 0)

    # ---- floors, girders, machines

    def plates(self, xs, zs, y=0.0, mat='plate', skip=(), gap=.012, deep=.07, dens=None):
        """A floor of plates between the marks; skip: boxes (x0, z0, x1, z1) that stay open."""
        for a, b in zip(xs, xs[1:]):
            for c, d in zip(zs, zs[1:]):
                if not any(q[0] < (a + b) / 2 < q[2] and q[1] < (c + d) / 2 < q[3] for q in skip):
                    self.box((a + gap, y - deep, c + gap), (b - gap, y, d - gap), mat, .012, dens=dens)

    def lattice(self, p, q, high, mat='dark', bar=.14, step=None, up=(0, 1, 0), posts=True):
        """A flat girder from p to q: two chords and a zigzag between them; p and q run in the lower chord."""
        p, q, U = np.asarray(p, float), np.asarray(q, float), np.asarray(up, float) * high
        L = float(np.linalg.norm(q - p))
        n = max(2, round(L / (step or high)))
        side = unit(np.cross(q - p, U))
        for o in (0, 1):
            self.bar(p + U * o, q + U * o, bar, bar * 1.25, mat, up=up, cut=.015)
        for i in range(n):
            a, b = p + (q - p) * i / n, p + (q - p) * (i + 1) / n
            if i % 2:
                a, b = b, a
            self.bar(a, b + U, bar * .6, bar * .7, mat, up=side, cut=.008)
            if posts and i % 2:
                self.bar(a, a + U, bar * .55, bar * .6, mat, up=side, cut=.008)

    def wheel(self, c, axis, r, wide=.22, mat='mustard', spokes=6, n=24, hub='dark'):
        """A pulley or a flywheel: a rim of short bars, spokes, a hub. axis: 'x' or 'z'."""
        c, A = np.asarray(c, float), np.array((1., 0, 0) if axis == 'x' else (0, 0, 1.))
        S, U = (np.array((0, 0, 1.)), np.array((0, 1., 0))) if axis == 'x' else (np.array((1., 0, 0)), np.array((0, 1., 0)))
        at = lambda t, q: c + S * math.cos(t) * q + U * math.sin(t) * q  # noqa: E731
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            m = at((a + b) / 2, 1) - c
            for o in (-1, 1):
                self.bar(at(a, r) + A * o * wide * .42, at(b, r) + A * o * wide * .42, wide * .22, r * .11, mat, up=m, cut=.008, more=.012)
            self.bar(at(a, r * .955), at(b, r * .955), wide * .7, r * .05, 'steel', up=m, cut=.004, more=.006)
        for i in range(spokes):
            t = 2 * math.pi * (i + .5) / spokes
            self.bar(at(t, r * .12), at(t, r * .93), wide * .5, r * .11, mat, up=A, cut=.01)
        self.tube(c - A * wide * .75, c + A * wide * .75, r * .19, hub, n=18)

    def tank(self, x, z, y0, y1, r, mat='teal', bands=4, n=26):
        """A standing vessel: a body with steel bands, a dark foot, a shoulder."""
        self.tube((x, y0, z), (x, y0 + .3, z), r * 1.05, 'dark', n=n)
        self.tube((x, y0 + .3, z), (x, y1 - .35, z), r, mat, n=n, caps=False)
        self.tube((x, y1 - .35, z), (x, y1, z), r, mat, n=n, r2=r * .62)
        for i in range(bands):
            y = y0 + .3 + (y1 - y0 - .65) * (i + .5) / bands
            self.tube((x, y - .05, z), (x, y + .05, z), r * 1.025, 'steel' if i % 2 else 'dark', n=n)

    def barrel(self, x, z, y=0.0, h=1.05, r=.31, mat='dark', band='steel'):
        """A ribbed drum with a lid."""
        self.tube((x, y, z), (x, y + h, z), r, mat, n=20)
        for a in (.06, .36, .68):
            self.tube((x, y + h * a, z), (x, y + h * a + .05, z), r * 1.07, mat, n=20)
        self.tube((x, y + h * .5, z), (x, y + h * .5 + .015, z), r * 1.03, band, n=20)
        self.tube((x, y + h, z), (x, y + h + .05, z), r * .86, 'dark', n=20)

    def downlight(self, p, floor, color, bright=1.0, lens=None, angle=84, size=.24, stem=.28, to=None, **o):
        """A lamp with a shade over a spot of floor; bright: how light the patch is."""
        x, y, z = p
        self.tube((x, y + .02, z), (x, y + stem, z), size * .4, 'dark', n=16)
        self.tube((x, y - .12, z), (x, y + .06, z), size, 'dark', n=20, r2=size * .42)
        self.tube((x, y - .13, z), (x, y - .10, z), size * .84, lens or ('cold' if color == COLD else 'warm'), n=20)
        q = to or (x, floor, z)
        d2 = sum((a - b) ** 2 for a, b in zip((x, y, z), q))
        self.spot((x, y - .16, z), q, color, bright * math.pi * d2, angle=angle, radius=.15, **o)

    def number(self, w, t, y, h, text, mat='ink', d=-.004, dens=None):
        """A number stencilled in a frame with cut corners, hatching under it; h: the frame's height."""
        W = h * .62
        a, b, k, c = t - W / 2, t + W / 2, h * .035, h * .12
        for u0, u1, v0, v1 in ((a, b - c, y + h - k, y + h), (a + c, b, y, y + k), (a, a + k, y + c, y + h), (b - k, b, y, y + h - c)):
            w.box(u0, u1, v0, v1, d, d + .006, mat, 0)
        for p, q in (((b - c, y + h - k / 2), (b - k / 2, y + h - c)), ((a + k / 2, y + c), (a + c, y + k / 2))):
            w.slab(p, q, k, d, d + .006, mat, 0, more=k * .3)
        self.word(w, t, y + h * .32, h * .54, text, mat, d, wide=.9, dens=dens)
        self.hatch(w, a + k * 2.4, b - k * 2.4, y + h * .10, y + h * .20, mat, h * .1, d)

    def shutter(self, w, t0, t1, y0, y1, mat='slate', d=.06, pitch=.22, foot='hazard'):
        """A roller shutter: broad slats, a black and yellow foot."""
        n = max(2, round((y1 - y0 - .16) / pitch))
        w.box(t0, t1, y0, y1, d + .05, d + .12, 'soot', 0)
        for i in range(n):
            a = y0 + .16 + (y1 - y0 - .16) * i / n
            w.box(t0, t1, a + .012, a + (y1 - y0 - .16) / n - .012, d, d + .07, mat, .022)
        w.box(t0, t1, y0, y0 + .16, d - .03, d + .08, foot, .02)

    def pane(self, b, face):
        """The front of a thing as a wall that looks to `face`, and how deep the thing is."""
        x0, y0, z0, x1, y1, z1 = b
        q, s = {'+x': ([x1, y0, z0, x1, y1, z1], '-x'), '-x': ([x0, y0, z0, x0, y1, z1], '+x'), '+z': ([x0, y0, z1, x1, y1, z1], '-z'), '-z': ([x0, y0, z0, x1, y1, z0], '+z')}[face]
        return self.side(q, s), x1 - x0 if 'x' in face else z1 - z0

    def machine(self, b, face, mat='rust', light='cold'):
        """A street machine, as the red ones of the couriers: a heavy head with a lamp, a dark window with goods, a screen, a tray.

        The game sells from it: it draws its cans on the shelves, its prices over the screen and its tray in the
        hatch, so these three lie where every machine of the page has them (models/dress.py, t_vending)."""
        w, D = self.pane(b, face)
        y0, y1, a, c = b[1], b[4], w.t0, w.t1
        q = a + (c - a) * .68
        paint = [self.r.choice(['mustard', 'teal', 'pale', 'ink', 'rust', 'sand']) for _ in range(16)]
        w.box(a, c, y0 + .1, y1 - .22, .07, D, mat, .03)
        w.box(a + .04, c - .04, y0, y0 + .12, .12, D, 'dark', .02)
        w.box(a - .02, c + .02, y1 - .26, y1, -.02, D, mat, .06)
        w.box(a + .08, c - .08, y1 - .17, y1 - .11, -.035, .0, light, 0)
        for t in (a, c - .055):
            w.box(t, t + .055, y0 + .1, y1 - .24, .02, .10, mat, .015)
        # The window: five shelves, a kind of thing on each.
        w.box(a + .07, q, y0 + .5, y1 - .27, .05, .1, 'soot', .01)
        for i in range(5):
            y = y0 + .56 + i * (y1 - y0 - .78) / 5
            w.box(a + .1, q - .03, y, y + .015, .035, .07, 'steel', 0)
            for j in range(5):
                t = a + .15 + j * (q - a - .26) / 4
                w.tube((t, y + .015, .055), (t, y + .155, .055), .033, paint[i * 3 if j % 4 else i * 3 + 1], n=8)
        w.box(a + .1, q - .03, y1 - .295, y1 - .28, .025, .05, light, 0)
        # The screen and what is under it: a slot for the card, three keys, slits for the air.
        w.box(q + .05, c - .07, y0 + 1.15, y0 + 1.55, .05, .08, 'dark', .01)
        w.box(q + .08, c - .1, y0 + 1.3, y0 + 1.5, .045, .06, 'cyan', 0)
        w.box(q + .09, c - .11, y0 + 1.2, y0 + 1.225, .042, .06, 'amber', 0)
        w.box(q + .08, c - .1, y0 + .92, y0 + 1.08, .055, .08, 'steel', .008)
        w.box(q + .11, c - .13, y0 + .99, y0 + 1.005, .050, .06, 'black', 0)
        for i in range(6):
            w.box(q + .07, c - .09, y0 + .24 + i * .085, y0 + .28 + i * .085, .055, .09, 'soot', .006)
        # The hatch where the thing falls, danger marks over it.
        w.box(a + .1, q - .06, y0 + .18, y0 + .42, .05, .08, 'black', .01)
        self.hatch(w, a + .1, q - .03, y0 + .445, y0 + .485, 'ink', .12, .062)

    # ---- lamps and things

    def shells(self, w, t0, t1, n, y=0.0, deep=.58, mat='orange', frame='steel'):
        """Moulded seats side by side against a wall: each a bent shell, a bent tube between two of them, as in the train of Lorville."""
        q = deep / .585
        prof = [(-.565, .330), (-.585, .365), (-.585, .415), (-.565, .443), (-.53, .456), (-.46, .454), (-.36, .448), (-.27, .454), (-.21, .482), (-.176, .55), (-.15, .65), (-.125, .80), (-.105, .895), (-.08, .930), (-.045, .930), (-.02, .895)]
        P = np.array([(d * q, v) for d, v in prof])
        T = np.gradient(P, axis=0)
        N = np.stack([-T[:, 1], T[:, 0]], 1) / np.linalg.norm(T, axis=1, keepdims=True)
        w.box(t0 + .03, t1 - .03, y + .12, y + .41, -deep * .80, -.0, 'dark', .02)
        w.box(t0 + .02, t1 - .02, y + .41, y + .90, -.055, .0, 'dark', .01)
        for i in range(n):
            a, b = t0 + (t1 - t0) * i / n + .014, t0 + (t1 - t0) * (i + 1) / n - .014
            net = []
            for (d, v), (nd, nv) in zip(P, N):
                row = [w.p((a + b) / 2 + (b - a) / 2 * u, y + v + nv * .022 * u ** 4, d + nd * .022 * u ** 4) for u in np.linspace(-1, 1, 7)]
                net.append(row if w.right > 0 else row[::-1])
            self.sheet(net, mat)
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            L = [(-.47 * q, .10), *[(d + nd * .012, v + nv * .012) for (d, v), (nd, nv) in zip(P[::2], N[::2])], (-.012, .86)]
            for (d0, v0), (d1, v1) in zip(L, L[1:]):
                w.tube((t, y + v0, d0), (t, y + v1, d1), .0135, frame, n=8, caps=False)

    def flood(self, p, to, size=.34, mat='cold', stem=None):
        """A flood lamp's body at p that looks at `to`; stem: where its bracket holds."""
        p, to = np.asarray(p, float), np.asarray(to, float)
        A = unit(to - p)
        up = (0, 1, 0) if abs(A[1]) < .95 else (1, 0, 0)
        S = unit(np.cross(A, up))
        U = np.cross(S, A)
        q = frame(S, U)  # z looks back
        self._add(K.BOX, 'dark', p - A * size * .35, (size * .62, size * .5, size * .35), q, .03)
        self._add(K.BOX, 'steel', p - A * size * .78, (size * .45, size * .36, size * .1), q, .01)
        self._add(K.BOX, mat, p + A * .008, (size * .5, size * .38, .01), q, 0)
        for s in (-1, 1):
            self._add(K.BOX, 'mustard', p + A * size * .1 + S * s * size * .66, (.02, size * .54, size * .3), q, .006)
        if stem is not None:
            self.bar(p - A * size * .7, stem, .07, .07, 'dark', up=up if abs(unit(np.asarray(stem, float) - p + A * size * .7)[1]) < .95 else (1, 0, 0), cut=.01)

    def bollard(self, x, z, y=0.0, h=1.0, lit='cold'):
        """A post that shows where the way ends: a cold strip, a yellow and black head."""
        self.box((x - .12, y, z - .12), (x + .12, y + h, z + .12), 'dark', .03)
        self.box((x - .14, y, z - .14), (x + .14, y + .08, z + .14), 'steel', .02)
        self.box((x - .125, y + h - .2, z - .125), (x + .125, y + h - .06, z + .125), 'hazard', .03)
        for a in (-1, 1):
            self.box((x - .02, y + .2, z + a * .118), (x + .02, y + h - .28, z + a * .124), lit, 0)
            self.box((x + a * .118, y + .2, z - .02), (x + a * .124, y + h - .28, z + .02), lit, 0)

    def lamppost(self, x, z, y=0.0, h=3.6, to=(1, 0), color=COLD, bright=1.0, lens='cold', angle=96):
        """A post with a twin lamp on a short arm."""
        dx, dz = to
        self.box((x - .16, y, z - .16), (x + .16, y + .9, z + .16), 'dark', .04)
        self.box((x - .17, y + .86, z - .17), (x + .17, y + .94, z + .17), 'mustard', .02)
        self.box((x - .07, y + .9, z - .07), (x + .07, y + h, z + .07), 'dark', .02)
        self.bar((x, y + h - .1, z), (x + dx * 1.0, y + h + .12, z + dz * 1.0), .09, .1, 'dark', cut=.015)
        for s in (.55, 1.05):
            c = (x + dx * s, y + h + .02 + .2 * (s - .5) * .5, z + dz * s)
            self.box((c[0] - .2, c[1] - .06, c[2] - .2), (c[0] + .2, c[1] + .06, c[2] + .2), 'dark', .03)
            self.box((c[0] - .15, c[1] - .075, c[2] - .15), (c[0] + .15, c[1] - .055, c[2] + .15), lens, 0)
        p = (x + dx * .85, y + h - .09, z + dz * .85)
        self.spot(p, (p[0] + dx * .5, y, p[2] + dz * .5), color, bright * math.pi * (h - .1) ** 2, angle=angle, radius=.15)

    def board(self, w, t, y, width, height, text, style='c-board', sub=None, d=-.05, tag=None, arrow=None, note=None, spill=None):
        """A lit board in a frame with cut corners; the page writes it (src/city/signs.mjs)."""
        a, b, c, e = t - width / 2, t + width / 2, y - height / 2, y + height / 2
        w.box(a - .09, b + .09, c - .09, e + .09, d + .01, d + .15, 'dark', .05)
        for u0, u1, v0, v1 in ((a - .12, b + .12, e + .06, e + .1), (a - .12, b + .12, c - .1, c - .06)):
            w.box(u0, u1, v0, v1, d - .03, d + .12, 'mustard', .01)
        for u in (a - .1, b + .1):
            w.box(u - .025, u + .025, c + .1, e - .1, d - .02, d + .1, 'mustard', .01)
        s = {'pos': [round(v, 3) for v in w.p(t, y, d)], 'facing': [round(v, 4) for v in w.inward()], 'w': width, 'h': height, 'text': text, 'style': style}
        for k, v in (('sub', sub), ('tag', tag), ('arrow', arrow), ('note', note)):
            if v:
                s[k] = v
        self.signs.append(s)
        if spill:
            f = w.inward()
            self.area(w.p(t, y, d - .12), (f[0], -.4, f[2]), width, height, spill[0], spill[1])

    def kiosk(self, x, z, y=0.0, posters=('crane', 'gate', 'water', 'crane'), words=(('СМЕНА 2', 'ДОКИ · КРАНЫ'),) * 4, half=.38, h=2.75):
        """A square column with a lit poster on every side, a yellow head with cut corners."""
        self.box((x - half - .1, y, z - half - .1), (x + half + .1, y + .16, z + half + .1), 'dark', .04)
        self.box((x - half, y + .14, z - half), (x + half, y + h - .3, z + half), 'dark', .05)
        for a, b, m, o in ((h - .52, h - .3, 'mustard', .05), (h - .3, h - .06, 'dark', .1), (h - .06, h, 'mustard', .06)):
            self.box((x - half - o, y + a, z - half - o), (x + half + o, y + b, z + half + o), m, .05)
        self.box((x - half - .03, y + .5, z - half - .03), (x + half + .03, y + .58, z + half + .03), 'mustard', .01)
        for i, s in enumerate(('+z', '+x', '-z', '-x')):
            w = self.side([x + half, 0, z + half, x - half, 0, z - half], s)  # the faces look out: the box is turned inside out
            t = x if 'z' in s else z
            text, sub = words[i]
            w.box(t - half * .94, t + half * .94, y + .62, y + h - .56, -.02, .06, 'steel', .015)
            f = w.inward()
            self.signs.append({'pos': [round(v, 3) for v in w.p(t, y + .62 + (h - 1.18) / 2, -.022)], 'facing': [round(v, 4) for v in f], 'w': round(half * 1.72, 3), 'h': round(h - 1.30, 3), 'text': text, 'sub': sub, 'style': 'c-poster', 'tag': posters[i]})
            self.area(w.p(t, y + 1.4, -.1), (f[0], -.3, f[2]), half * 1.6, 1.3, 0xffb86a, 2.2)

    def cab(self, w, t0, t1, y0, deep, high=2.1, wall='slate'):
        """An operator's cabin that hangs on the wall w, `deep` metres into the room: a real little room behind a band of openings with cut corners, a desk with screens, a lamp. Somebody sits in it (the people's list of the place)."""
        F, T = y0 + .22, y0 + high  # its floor, the underside of its roof
        a, b = F + .56, T - .05     # the band
        w.box(t0 - .1, t1 + .1, y0, F, -deep - .1, .1, 'dark', .07)
        w.box(t0 - .12, t1 + .12, y0 + .06, y0 + .13, -deep - .12, -deep - .08, 'mustard', .01)
        w.box(t0 - .14, t1 + .14, T, T + .2, -deep - .34, .1, 'dark', .07)
        w.box(t0 - .15, t1 + .15, T + .08, T + .15, -deep - .37, -deep - .3, 'mustard', .015)
        w.box(t0 + .06, t1 - .06, T - .02, T, -deep + .06, .0, 'pale', 0)
        # Three sides: a parapet, posts, corners cut by short bars.
        sides = [(w, t0, t1, -deep, 3)]
        for s, t in ((-1, t0), (1, t1)):
            sides.append((Plane(self, w.p(t, 0, 0), w.D, w.Y, w.T * -s), -deep, .1, 0, 2))
        for v, q0, q1, d, n in sides:
            v.box(q0, q1, F - .02, a, d, d + .08, wall, .02)
            v.box(q0 - .02, q1 + .02, a - .04, a + .03, d - .04, d + .12, 'dark', .012)
            for i in range(n + 1):
                q = q0 + (q1 - q0) * i / n
                q = min(max(q, q0 + .05), q1 - .05)
                v.box(q - .05, q + .05, a, T, d - .01, d + .09, 'dark', .015)
                for e in (-1, 1):
                    if q0 < q + e * .2 < q1:
                        v.slab((q + e * .02, b - .30), (q + e * .32, b), .09, d, d + .08, 'dark', .01, more=.05)
        # Inside: the lamp, the desk along the glass, its screens, a rack on the back wall.
        m = (t0 + t1) / 2
        f = w.inward()
        # The lamp hangs, so the ceiling is lit too: from the yard one sees the ceiling, the lamp and a head.
        w.box(t0 + .4, t1 - .4, T - .30, T - .25, -deep * .45, -deep * .45 + .09, 'warm', 0)
        w.box(t0 + .35, t1 - .35, T - .25, T - .22, -deep * .45 - .03, -deep * .45 + .12, 'dark', .008)
        for q in (t0 + .7, t1 - .7):
            w.box(q - .012, q + .012, T - .22, T, -deep * .45 + .03, -deep * .45 + .055, 'dark', 0)
        self.area(w.p(m, T - .33, -deep * .45), (f[0] * .25, -1, f[2] * .25), t1 - t0 - .8, .12, WARM, 26, spread=175)
        self.area(w.p(m, T - .20, -deep * .45), (f[0] * .5, 1, f[2] * .5), t1 - t0 - .8, .3, WARM, 9, spread=178)
        w.box(t0 + .1, t1 - .1, F + .66, F + .71, -deep + .1, -deep + .62, 'steel', .012)
        w.box(t0 + .15, t1 - .15, F, F + .66, -deep + .12, -deep + .2, 'dark', .01)
        for i, c in enumerate(('cyan', 'amber', 'cyan')):
            q = m + (i - 1) * .72
            w.box(q - .27, q + .27, F + .74, F + 1.08, -deep + .30, -deep + .34, 'black', .015)
            for r in range(3):
                w.box(q - .22, q - .22 + (.40, .26, .33)[(r + i) % 3], F + .82 + r * .08, F + .845 + r * .08, -deep + .335, -deep + .345, c, 0)
        w.box(t0, t1, F, T, -.12, .1, 'pale', .0)
        w.box(t0 + .3, t1 - .3, F + .25, F + 1.12, -.20, .05, 'dark', .02)
        for i in range(5):
            q = t0 + .5 + (t1 - t0 - 1.0) * i / 4
            w.box(q - .16, q + .16, F + .5, F + 1.02, -.22, -.14, 'slate', .012)
            w.box(q - .1, q - .06, F + .9, F + .94, -.235, -.21, ('amber', 'cyan', 'red', 'cyan', 'amber')[i], 0)
        return F

    def crate(self, a, b, mat='slate', edge='mustard', cut=.05):
        """A cargo case: a hull with thick edges, two bands, a label."""
        (x0, y0, z0), (x1, y1, z1) = a, b
        self.box((x0 + .03, y0 + .03, z0 + .03), (x1 - .03, y1 - .03, z1 - .03), mat, cut)
        e = .07
        for x in (x0, x1 - e):
            for z in (z0, z1 - e):
                self.box((x, y0, z), (x + e, y1, z + e), edge, .02)
        for y in (y0, y1 - e):
            for z in (z0, z1 - e):
                self.box((x0, y, z), (x1, y + e, z + e), edge, .02)
            for x in (x0, x1 - e):
                self.box((x, y, z0), (x + e, y + e, z1), edge, .02)

    # ---- a shop

    def netting(self, w, t0, t1, y0, y1, d=0.0, n=None, mat='grate', rim='dark'):
        """A framed panel of mesh in n fields."""
        n = n or max(1, round((t1 - t0) / 1.3))
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            w.box(t - .025, t + .025, y0, y1, d - .03, d + .03, rim, .008)
        for y in (y0, y1):
            w.box(t0 - .025, t1 + .025, y - .025, y + .025, d - .032, d + .032, rim, .008)
        for i in range(n):
            a, b = t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n
            w.box(a + .025, b - .025, y0 + .025, y1 - .025, d - .004, d + .004, mat, 0)

    def goods(self, w, t0, t1, ys, d0, d1, mats=('mustard', 'rust', 'teal', 'wall', 'slate', 'pale'), wide=(.22, .55), high=(.16, .40), gap=(.03, .16), rim='steel'):
        """Shelves on a wall with boxes on them; ys: the heights of the shelves, d0..d1 how deep they stand."""
        for y in ys:
            w.box(t0, t1, y - .035, y, d0, d1, rim, .008)
            t = t0 + .06
            while t < t1 - wide[0]:
                l, h = float(self.r.uniform(*wide)), float(self.r.uniform(*high))
                e = float(self.r.uniform(.03, .1))
                w.box(t, min(t + l, t1 - .04), y, y + h, d0 + e, d1 - .03, str(self.r.choice(list(mats))), .018)
                t += l + float(self.r.uniform(*gap))

    def jacket(self, w, t, y, mat='slate', trim='dark', d=-.02, s=1.0):
        """A work jacket on a hanger, flat against a wall or a mesh; y: its hem."""
        def b(a, c, e, f, g, h, m, cut=.02):
            w.box(t + a * s, t + c * s, y + e * s, y + f * s, d + g * s, d + h * s, m, cut * s)
        b(-.21, .21, .02, .58, -.13, 0, mat, .045)
        b(-.22, .22, 0, .07, -.138, .0, trim, .02)
        b(-.012, .012, .03, .56, -.14, -.12, trim, 0)
        b(-.17, -.05, .34, .42, -.143, -.12, trim, .01)
        b(-.09, .09, .56, .66, -.11, -.02, trim, .03)
        for q in (-1, 1):
            w.slab((t + q * .20 * s, y + .52 * s), (t + q * .36 * s, y + .03 * s), .135 * s, d - .12 * s, d - .01 * s, mat, .035 * s)
            w.slab((t + q * .355 * s, y + .045 * s), (t + q * .38 * s, y - .03 * s), .14 * s, d - .124 * s, d - .006 * s, trim, .02 * s)
        w.tube((t, y + .64 * s, d - .05 * s), (t, y + .76 * s, d - .05 * s), .008, 'steel', n=6, caps=False)

    def suit(self, x, y, z, yaw=0.0, mat='pale', trim='mustard', visor='black'):
        """A work suit for the outside on its stand: soles, guards on the shins and knees, a belt with pouches, a hard chest, hoses to the life support on the back, a helmet with two lamps. yaw 0 looks along -z, as people do."""
        c, s = math.cos(yaw), math.sin(yaw)

        def D(a, b, e=0.0):  # to the right, up, forward
            return (a * c - e * s, b, -a * s - e * c)

        def P(a, b, e=0.0):
            d = D(a, b, e)
            return (x + d[0], y + d[1], z + d[2])

        def B(a, b, e, size, m, cut=.02):
            self.obox(P(a, b, e), size, m, ry=yaw, cut=cut)

        def R(p, q, wide, high, m, up, cut=.012):
            self.bar(P(*p), P(*q), wide, high, m, up=D(*up), cut=cut)

        def T(p, q, r, m, n=16, r2=None, caps=False):
            self.tube(P(*p), P(*q), r, m, n=n, r2=r2, caps=caps)
        # The stand: a plate, a post behind, a fork under the belt.
        B(0, .012, -.08, (.54, .024, .60), 'dark', .008)
        T((0, 0, -.33), (0, 1.0, -.33), .024, 'steel', 10, caps=True)
        B(0, .985, -.24, (.10, .05, .22), 'steel', .01)
        for q in (-1, 1):
            # Boots with a thick sole and a cap on the toes.
            B(q * .115, .022, .045, (.135, .044, .33), 'soot', .012)
            B(q * .115, .092, .072, (.124, .105, .245), 'dark', .035)
            B(q * .115, .155, -.008, (.128, .20, .15), 'dark', .03)
            B(q * .115, .078, .19, (.112, .072, .052), trim, .02)
            T((q * .115, .225, -.005), (q * .115, .29, -.005), .088, trim)
            # The shin and its guard, the knee.
            T((q * .115, .26, -.01), (q * .110, .50, 0), .070, mat, r2=.080)
            R((q * .115, .295, .070), (q * .110, .465, .082), .112, .034, trim, (0, 0, 1))
            self.ball(P(q * .110, .535, .004), (.080, .078, .084), 'dark', n=14)
            R((q * .110, .492, .080), (q * .110, .588, .088), .106, .05, mat, (0, 0, 1), .02)
            # The thigh with a strap and a pocket.
            T((q * .110, .565, 0), (q * .098, .885, -.005), .084, mat, 18, r2=.108)
            T((q * .106, .70, 0), (q * .104, .735, 0), .102, 'dark', 18)
            B(q * .208, .715, 0, (.045, .17, .13), 'slate', .015)
        B(0, .925, -.005, (.335, .17, .225), mat, .05)
        B(0, 1.005, -.005, (.365, .062, .255), 'dark', .015)
        B(0, 1.005, .128, (.075, .05, .02), trim, .008)
        for a in (-.135, .135):
            B(a, .985, .135, (.085, .095, .05), 'slate', .012)
        B(.200, .945, .02, (.05, .15, .11), 'slate', .015)
        for h, wd in ((1.055, .300), (1.096, .285), (1.137, .296)):
            B(0, h, 0, (wd, .032, .205), 'dark', .012)
        # The chest: a hull, a yoke, the box with the screen; hoses run round to the back.
        B(0, 1.285, 0, (.400, .30, .255), mat, .07)
        B(0, 1.425, -.01, (.430, .085, .235), mat, .035)
        B(0, 1.262, .128, (.250, .19, .05), 'slate', .02)
        B(0, 1.372, .130, (.300, .022, .03), trim, .006)
        B(-.045, 1.295, .156, (.110, .07, .008), 'black', .003)
        B(-.060, 1.305, .162, (.060, .028, .004), 'cyan', 0)
        for i, m in enumerate(('amber', 'cyan', 'red')):
            B(.052 + .032 * i, 1.305, .157, (.018, .018, .012), m, 0)
        for a in (-.075, 0, .075):
            T((a, 1.205, .150), (a, 1.205, .174), .019, 'steel', 10, caps=True)
        for q in (-1, 1):
            H = [(q * .075, 1.205, .168), (q * .128, 1.162, .188), (q * .196, 1.150, .125), (q * .226, 1.175, .010), (q * .205, 1.225, -.110)]
            for p0, p1 in zip(H, H[1:]):
                T(p0, p1, .017, 'rubber', 8)
            R((q * .125, 1.468, .100), (q * .125, 1.385, .134), .05, .014, 'dark', (0, 0, 1), .004)
        # The life support: a pack, two bottles in bands, slots, a small light.
        B(0, 1.27, -.195, (.335, .44, .125), 'slate', .03)
        B(0, 1.47, -.175, (.270, .07, .11), trim, .02)
        for q in (-1, 1):
            T((q * .155, 1.075, -.245), (q * .155, 1.415, -.245), .052, mat, 18, caps=True)
            self.ball(P(q * .155, 1.415, -.245), (.052, .045, .052), mat, n=12)
            for h in (1.13, 1.35):
                T((q * .155, h, -.245), (q * .155, h + .03, -.245), .056, 'dark', 18)
            T((q * .155, 1.45, -.245), (q * .155, 1.49, -.245), .018, 'steel', 8, caps=True)
        for i in range(4):
            B(0, 1.13 + .045 * i, -.262, (.150, .02, .012), 'dark', .004)
        B(0, 1.352, -.262, (.110, .012, .010), 'amber', 0)
        for q in (-1, 1):
            # The arm: a pauldron in two plates, an elbow, a guard on the forearm, a cuff, a glove.
            self.ball(P(q * .235, 1.40, -.005), (.085, .088, .088), 'dark', n=16)
            R((q * .172, 1.494, -.005), (q * .322, 1.438, -.005), .215, .040, trim, (0, 1, 0), .014)
            R((q * .322, 1.448, -.005), (q * .350, 1.325, -.005), .190, .034, trim, (q, 0, 0), .012)
            T((q * .262, 1.38, -.005), (q * .300, 1.155, 0), .070, mat, r2=.060)
            T((q * .277, 1.29, -.003), (q * .282, 1.262, -.003), .072, 'dark')
            self.ball(P(q * .303, 1.135, .003), .060, 'dark', n=14)
            R((q * .302, 1.185, -.052), (q * .308, 1.085, -.052), .085, .035, trim, (0, 0, -1))
            T((q * .304, 1.12, .008), (q * .312, .905, .062), .055, mat, r2=.062)
            R((q * .350, 1.07, .024), (q * .362, .935, .056), .100, .032, 'slate', (q, 0, 0))
            T((q * .3115, .915, .0595), (q * .313, .885, .067), .067, trim)
            B(q * .314, .835, .078, (.055, .10, .095), 'dark', .018)
            B(q * .306, .765, .092, (.045, .075, .088), 'dark', .016)
            B(q * .288, .835, .125, (.03, .075, .03), 'dark', .01)
        B(-.378, 1.005, .040, (.008, .05, .07), 'cyan', 0)
        # The neck ring, the helmet: a hull, a deep visor in its frame, ear cups, two lamps, a crest.
        T((0, 1.462, -.010), (0, 1.500, -.008), .150, 'steel', 24, caps=True)
        T((0, 1.500, -.008), (0, 1.535, -.005), .128, 'dark', 24)
        self.ball(P(0, 1.664, -.004), (.134, .158, .150), mat, n=24)
        self.ball(P(0, 1.658, .030), (.120, .108, .134), 'dark', n=24)
        self.ball(P(0, 1.658, .038), (.110, .095, .135), visor, n=24)
        for q in (-1, 1):
            T((q * .122, 1.635, -.02), (q * .150, 1.635, -.02), .042, trim, 16, caps=True)
            B(q * .118, 1.752, .048, (.042, .032, .08), 'dark', .01)
            B(q * .118, 1.752, .0895, (.032, .020, .004), 'cold', 0)
        B(0, 1.812, -.02, (.044, .032, .19), trim, .012)
        B(0, 1.60, -.140, (.150, .10, .05), 'slate', .02)

    def marks(self, foot, top, wide, high, hs=(1.35, 1.75), band=.17, mat='soot', slope=.8, cut=.045):
        """Black chevrons painted round a pillar from foot to top (`wide` along x, `high` along z): each lies on its own face, none sticks out."""
        up = np.subtract(top, foot)
        for n, t, half, off in ((0, 2, high / 2, wide / 2), (2, 0, wide / 2, high / 2)):
            half -= cut
            for q in (-1, 1):
                into, along = np.zeros(3), np.zeros(3)
                into[n], along[t] = -q, 1
                o = np.asarray(foot, float) - into * off / max(.5, unit(up)[1] if n == 0 else 1)
                w = Plane(self, o, along, up, into)
                for h in hs:
                    for a, b in ((-1, 0), (0, 1)):
                        P = [(a * half, h - abs(a) * half * slope), (b * half, h - abs(b) * half * slope)]
                        w.quad([(w.right * u, v) for u, v in P + [(b * half, P[1][1] + band), (a * half, P[0][1] + band)]], mat, -.005)

    def grating(self, x0, z0, x1, z1, y=0.0, mat='steel', along='x', pitch=.105, deep=.045, wide=.018, rib=.6, dens=9):
        """An open floor of bars set on edge: what lies under it is seen between them."""
        a0, a1, c0, c1 = (x0, x1, z0, z1) if along == 'x' else (z0, z1, x0, x1)

        def put(u0, u1, v0, v1, lo, hi, m):
            self.box((u0, lo, v0) if along == 'x' else (v0, lo, u0), (u1, hi, v1) if along == 'x' else (v1, hi, u1), m, 0, dens=dens)
        n = max(1, round((c1 - c0) / pitch))
        for i in range(n):
            c = c0 + (c1 - c0) * (i + .5) / n
            put(a0, a1, c - wide / 2, c + wide / 2, y - deep, y - .002, mat)
        n = max(1, round((a1 - a0) / rib))
        for i in range(1, n):
            a = a0 + (a1 - a0) * i / n
            put(a - .012, a + .012, c0, c1, y - deep - .02, y - .008, mat)

    def banner(self, w, t, y1, wide=1.1, high=2.7, d=-.03, mark='С', mat='mustard'):
        """A cloth that hangs from y1: a pointed foot, two dark chevrons over it, a mark in a frame. Seen from both sides."""
        r, H, k = w.right, wide / 2, wide * .42
        y0 = y1 - high

        def q(pts, m, e, back=False):
            P = [(t + r * a, b) for a, b in pts]
            w.quad(P[1::-1] + P[:1:-1] if back else P, m, e)
        for back, e in ((False, d), (True, d + .006)):
            q([(-H, y0 + k), (0, y0), (0, y1), (-H, y1)], mat, e, back)
            q([(0, y0), (H, y0 + k), (H, y1), (0, y1)], mat, e, back)
            f = e + (.004 if back else -.004)
            for h in (.20, .46):
                q([(-H, y0 + k + h), (0, y0 + h), (0, y0 + h + .13), (-H, y0 + k + h + .13)], 'soot', f, back)
                q([(0, y0 + h), (H, y0 + k + h), (H, y0 + k + h + .13), (0, y0 + h + .13)], 'soot', f, back)
        if mark:
            self.number(w, t, y1 - wide * .98, wide * .82, mark, 'soot', d - .012, dens=30)
        w.tube((t - H - .06, y1, d), (t + H + .06, y1, d), .024, 'dark', n=8)
        for s in (-1, 1):
            w.tube((t + s * H * .8, y1, d), (t + s * H * .8, y1 + .22, d), .01, 'steel', n=6, caps=False)
