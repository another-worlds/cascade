"""What the convicts' level of «Тишина» is made of (make_intake.py and its
neighbours): olive plates between black posts, yellow jaws round every door
with red light between them, orange signs with dark letters, pale tubes, fat
red pipes, floodlights in the haze of a high shaft.

The rooms are built from their floor at 0 and lifted to -8 at the end (`lift`).
"""
import math

import numpy as np

import kit as kitlib
from hard import LOW, SLOT, Face, Hard

TUBE, SODIUM, SIGN, FLOOD, RED = 0xfff0c0, 0xffb060, 0xff4a1c, 0xe8f0dc, 0xff2a10
PAINT = {
    'dark': (.021, .022, .023), 'upper': (.060, .062, .053), 'wall': (.142, .142, .116), 'pale': (.44, .41, .31), 'plate': (.056, .057, .052), 'steel': (.185, .185, .175),
    'ora': (.40, .072, .016), 'yell': (.50, .255, .022), 'mat': (.020, .020, .019), 'red2': (.34, .026, .014), 'line': (.40, .38, .29),
    'cold': (1, .90, .62), 'warm': (1, .70, .34), 'signo': (1, .135, .022), 'neon': (1, .045, .016), 'dim': (.50, .72, 1), 'back': (.20, .38, .60), 'duty': (1, .36, .06),
}


def loft(k, A, B, mat, cut=.022, dens=None):
    """A solid from the outline A (its foot, open) to the outline B (its face), both convex, point for point. Its edges are cut."""
    A, B = np.array(A, float), np.array(B, float)
    n, mid = len(A), (np.mean(A, 0) + np.mean(B, 0)) / 2
    dens = dens or k.dens

    def unit(v):
        return v / max(1e-9, np.linalg.norm(v))

    def ring(P, c):
        out = []
        for i in range(n):
            for j in ((i - 1) % n, (i + 1) % n):
                e = P[j] - P[i]
                out.append(P[i] + unit(e) * min(c, .4 * np.linalg.norm(e)))
        return np.array(out)

    def inset(P, c):
        out = []
        for i in range(n):
            a, b = unit(P[(i - 1) % n] - P[i]), unit(P[(i + 1) % n] - P[i])
            m = unit(a + b)
            out.append(P[i] + m * c / max(.35, np.linalg.norm(np.cross(a, m))))
        return np.array(out)
    neck = B + np.array([unit(a - b) for a, b in zip(A, B)]) * cut
    rows = [ring(A, cut), ring(neck, cut), ring(neck, cut), ring(inset(B, cut), cut * .7)]

    def net(P):
        """Turned so that it looks away from the middle."""
        P = np.array(P)
        best = max(((r, i) for r in range(len(P) - 1) for i in range(P.shape[1] - 1)), key=lambda q: np.linalg.norm(np.cross(P[q[0], q[1] + 1] - P[q[0], q[1]], P[q[0] + 1, q[1]] - P[q[0], q[1]])))
        r, i = best
        N = np.cross(P[r, i + 1] - P[r, i], P[r + 1, i] - P[r, i])
        return P if N @ (P[r, i] + P[r + 1, i + 1] - 2 * mid) >= 0 else P[:, ::-1]
    m = 2 * n
    k.sheet(net([[q for j in range(m) for q in (R[j], R[(j + 1) % m])] for R in rows]), mat, dens * 3)
    F = rows[-1]
    k.sheet(net([[F[j] for j in range(n)], [F[m - 1 - j] for j in range(n)]]), mat, dens)


class Jail(Hard):
    """A room of the convicts' level."""

    def __init__(self, name, seed, room, paint=None, glow=None):
        super().__init__(name, seed, room, {**PAINT, **(paint or {})}, {'signo': 3.2, 'cold': 42, 'neon': 7, **(glow or {})})

    # ---- blocks

    def block(self, w, pts, d0, d1, mat, inset=.05, cut=.022, dens=None):
        """A plate of any convex outline on the wall w: pts are (t, y); it grows narrower by `inset` toward its face at d1."""
        P = np.array(pts, float)
        n, Q = len(P), []
        for i in range(n):
            a, b = P[(i - 1) % n] - P[i], P[(i + 1) % n] - P[i]
            a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
            m = (a + b) / np.linalg.norm(a + b)
            Q.append(P[i] + m * inset / max(.35, abs(a[0] * m[1] - a[1] * m[0])))
        loft(self, [w.p(t, y, d0) for t, y in P], [w.p(t, y, d1) for t, y in Q], mat, cut, dens)

    def jaws(self, w, t, s, reach=1.1, d=-.18, gap=.12, y=1.22, top=1.12, foot=1.06, mat='yell'):
        """Two yellow blocks beside a door, one over the other; red light at their edge and between them. t: where the door's post ends, s: which way."""
        a, b = sorted((t, t + s * reach))
        w.box(a, b, .05, y + top + .06, .02, .2, 'dark', 0)
        w.box(a, b, y - gap, y + gap, .0, .06, 'dark', 0)
        for v, H in ((1, top), (-1, foot)):
            pts = [(0, gap), (0, H - .16), (.30, H), (reach - .14, H - .22), (reach, H - .44), (reach, gap + .13), (reach - .15, gap)]
            self.block(w, [(t + s * p, y + v * q) for p, q in pts], .02, d, mat, .055, .024)
            # A strip of red along the inner edge, a dark plate with bolts on the face.
            p, q = sorted((y + v * (gap + .14), y + v * (H - .30)))
            u0, u1 = sorted((t + s * .010, t + s * .046))
            w.box(u0, u1, p, q, d + .012, d + .06, 'neon', 0)
            u0, u1 = sorted((t + s * .30, t + s * (reach - .34)))
            m = y + v * (gap + (H - gap) * .48)
            w.box(u0, u1, m - .13, m + .13, d - .012, d + .02, 'dark', .012)
            for u in (u0 + .06, u1 - .06):
                w.tube((u, m, d - .022), (u, m, d), .022, 'steel', n=8)
        u0, u1 = sorted((t + s * .10, t + s * (reach * .55)))
        w.box(u0, u1, y - .030, y + .030, -.02, .01, 'neon', 0)

    def gate(self, w, a, b, text=None, deep=.6, jaw=(1.1, 1.1), gaps=(.12, .12), out=.30, h=.40, ink=None):
        """A door of this level: black posts, the jaws beside them, a black brow with an orange plate over it."""
        if deep:
            self.sill(w, a, b, deep)
        for s, t, reach, gap in ((-1, a, jaw[0], gaps[0]), (1, b, jaw[1], gaps[1])):
            p, q = sorted((t + s * .02, t + s * .17))
            w.box(p, q, 0, 2.42, -.14, .24, 'dark', .03)
            w.box(p - .003, q + .003, .02, .30, -.146, .0, 'hazard', 0)
            u = t + s * .055
            w.box(u - .014, u + .014, .5, 2.1, -.150, -.13, 'neon', 0)
            if reach:
                self.jaws(w, t + s * .175, s, reach, gap=gap)
        w0, w1 = a - .17 - .24 * bool(jaw[0]), b + .17 + .24 * bool(jaw[1])
        self.block(w, [(w0, 2.33), (w0 - .06, 2.62), (w0 + .16, 2.96), (w1 - .16, 2.96), (w1 + .06, 2.62), (w1, 2.33)], .2, -out, 'dark', .07, .03)
        w.box(a + .1, b - .1, 2.305, 2.335, -.12, -.06, 'cold', 0)
        if text:
            W = min(w1 - w0 - .34, 2.3)
            w.box((a + b - W) / 2, (a + b + W) / 2, 2.645 - h / 2, 2.645 + h / 2, -out - .010, -out + .02, 'signo', .004)
            self.word(text, w.p((a + b) / 2, 2.645, -out - .015), w.inward(), h * .58, W * .90, '#1a0d08')

    def plates(self, w, t0, t1, y0, y1, rows=2, step=1.9, d=.0, mats=('wall', 'upper', 'wall')):
        """A high wall: plates in rows, a slit between them, bolts at the corners."""
        r = self.r
        w.box(t0, t1, y0, y1, d + .10, d + .14, 'dark', 0, dens=.6)
        H = (y1 - y0) / rows
        for i in range(rows):
            n = max(1, round((t1 - t0) / step) + (i % 2 and t1 - t0 > 2 * step))
            for j in range(n):
                a, b = t0 + (t1 - t0) * j / n + .012, t0 + (t1 - t0) * (j + 1) / n - .012
                p, q = y0 + H * i + .012, y0 + H * (i + 1) - .012
                e = r.choice([0, 0, -.025])
                w.box(a, b, p, q, d + e, d + .1, mats[(i * 2 + j + r.randint(0, 1)) % len(mats)], .03)
                if b - a > .9:
                    for u in (a + .09, b - .09):
                        for v in (p + .09, q - .09):
                            w.tube((u, v, d + e - .008), (u, v, d + e + .01), .020, 'dark', n=6)

    def post(self, w, t, y0, y1, half=.15, d=-.12, foot=True):
        """A black post up a high wall, a slit of steel in it."""
        w.box(t - half, t + half, y0, y1, d, .2, 'dark', .03)
        w.box(t - half * .4, t + half * .4, y0 + .2, y1 - .2, d - .014, d + .01, 'upper', .008)
        if foot:
            w.box(t - half - .04, t + half + .04, y0, y0 + .36, d - .04, .2, 'dark', .02)
            w.box(t - half - .042, t + half + .042, y0 + .06, y0 + .28, d - .044, .0, 'hazard', 0)

    # ---- lamps

    def tube_lamp(self, p, q, power=0, facing=(0, -1, 0), mat='cold', colour=TUBE, drop=.0, spread=150):
        """A long bare tube in its holder. drop: how long the rods over it are."""
        p, q = np.array(p, float), np.array(q, float)
        e = (q - p) / np.linalg.norm(q - p)
        self.tube(tuple(p), tuple(q), .024, mat, n=10)
        for c, s in ((p, 1), (q, -1)):
            self.tube(tuple(c - e * s * .02), tuple(c + e * s * .07), .034, 'dark', n=10)
        o = np.array((0, .055, 0))
        self.bar(tuple(p + o), tuple(q + o), .05, .05, 'dark', .008)
        if drop:
            for f in (.15, .85):
                c = p + (q - p) * f
                self.tube(tuple(c + o), tuple(c + (0, drop, 0)), .010, 'dark', n=6, caps=False)
        if power:
            L = float(np.linalg.norm(q - p))
            along_x = abs(e[0]) > .7
            f = np.array(facing, float)
            c = (p + q) / 2 + f / np.linalg.norm(f) * .05
            flat = abs(f[1]) > .9 * np.linalg.norm(f)
            self.area(tuple(c), facing, L if along_x or not flat else .06, .06 if along_x or not flat else L, colour, power, spread)

    def flood(self, c, to, power, cells=(4, 2), size=.62, colour=FLOOD, angle=74, reach=14, air=.35, mat='cold', arm=None):
        """A floodlight: a box of cells that looks at `to`."""
        d = np.subtract(to, c).astype(float)
        d /= np.linalg.norm(d)
        F = Face(self, c, math.atan2(d[0], d[2]), math.asin(d[1]))
        W, H = size, size * .56 * cells[1] / 2
        F.box(-W / 2 - .04, W / 2 + .04, -H / 2 - .04, H / 2 + .04, -.20, -.005, 'dark', .025)
        F.box(-W / 2 - .06, W / 2 + .06, H / 2 + .02, H / 2 + .05, -.12, .14, 'dark', .006)
        n, m = cells
        for i in range(n):
            for j in range(m):
                a, b = -W / 2 + W * i / n + .012, -H / 2 + H * j / m + .012
                F.box(a, a + W / n - .024, b, b + H / m - .024, -.006, .006, mat, 0)
        if arm:
            self.bar(F.p(0, 0, -.18), arm, .05, .05, 'dark', .008)
        self.spot(F.p(0, 0, .05), to, colour, power, angle=angle, soft=.75, reach=reach, air=air, radius=.2)

    # ---- signs

    def shield(self, c, W, H, lines, yaw=0.0, tilt=0.0, both=False, glow=26):
        """A big lit plate with cut corners in a black frame: lines are (text, height of the letters, y from the middle, width)."""
        for back in ((0, 1) if both else (0,)):
            F = Face(self, c, yaw + math.pi * back, tilt)
            e = .16
            out = [(-W / 2 - e, -H / 2 + .16), (-W / 2 - e, H / 2 - .16), (-W / 2 + .10, H / 2 + e), (W / 2 - .10, H / 2 + e), (W / 2 + e, H / 2 - .16), (W / 2 + e, -H / 2 + .16), (W / 2 - .10, -H / 2 - e), (-W / 2 + .10, -H / 2 - e)]
            loft(self, [F.p(u, v, .0) for u, v in out], [F.p(u * .985, v * .97, .16) for u, v in out], 'dark', .03)
            F.box(-W / 2, W / 2, -H / 2, H / 2, .150, .172, 'signo', 0)
            for text, h, v, w in lines:
                self.word(text, F.p(0, v, .178), F.looks(), h, w, '#1c0c07')
            for u in (-W / 2 + .22, W / 2 - .22):
                F.box(u - .055, u + .055, lines[-1][2] - .055, lines[-1][2] + .055, .172, .176, 'dark', 0)
            for u in (-W * .3, W * .3):
                F.box(u - .20, u + .20, -H / 2 - e - .03, -H / 2 - .06, .05, .20, 'dark', .02)
            if glow:
                self.area(F.p(0, 0, .20), F.looks(), W, H, (1, .13, .022), glow, 178)

    # ---- pipes

    def fat(self, p, q, r, mat='ora', step=1.7, n=36):
        """A pipe as thick as a man: broad clamps with bolts."""
        p, q = np.array(p, float), np.array(q, float)
        L = float(np.linalg.norm(q - p))
        e = (q - p) / L
        self.tube(tuple(p), tuple(q), r, mat, n=n, caps=False)
        m = max(1, round(L / step))
        t, _ = kitlib.along(p, q)
        for i in range(m):
            c = p + (q - p) * (i + .5) / m
            self.tube(tuple(c - e * .10), tuple(c + e * .10), r * 1.035 + .01, 'dark', n=n)
            for s in (-1, 1):
                self.tube(tuple(c + e * s * .11 - e * .02), tuple(c + e * s * .11 + e * .02), r * 1.07 + .02, mat, n=n)
            for j in range(10):
                a = math.tau * j / 10
                v = kitlib.turn(t, (math.cos(a) * (r * 1.045 + .012), 0, math.sin(a) * (r * 1.045 + .012)))
                self.tube(tuple(c + v - e * .04), tuple(c + v + e * .04), .026, 'steel', n=6)

    # ---- walls between two posts, more kinds

    def b_mesh(self, w, t0, t1, y0, y1, n):
        """A cage before a dark recess with pipes."""
        r = self.r
        w.box(t0, t1, y0, y1, .24, .26, 'dark', 0)
        for i in range(3):
            y = y0 + .2 + i * (y1 - y0 - .3) / 2.4
            w.tube((t0, y, .17), (t1, y, .17), r.choice([.035, .05]), r.choice(['ora', 'steel', 'steel']), n=10, caps=False)
        w.box(t0 + .02, t1 - .02, y0 + .02, y1 - .02, .035, .043, 'grate', 0)
        for q in (t0 + .02, (t0 + t1) / 2 - .02, t1 - .06):
            w.box(q, q + .04, y0, y1, .0, .06, 'dark', .008)

    def b_armour(self, w, t0, t1, y0, y1, n):
        """Two plates that lean over each other, a slit of red between them."""
        m = y0 + (y1 - y0) * .46
        for i in range(n):
            a, b = t0 + (t1 - t0) * i / n + .008, t0 + (t1 - t0) * (i + 1) / n - .008
            self.slant(w, a, b, (y0, .03), (m, -.05), .08, 'wall' if i % 2 else 'upper', .02)
            self.slant(w, a, b, (m + .07, -.05), (y1, .03), .08, 'upper' if i % 2 else 'wall', .02)
        w.box(t0, t1, m - .02, m + .09, .05, .1, 'dark', 0)
        w.box(t0 + .1, t1 - .1, m + .018, m + .05, .01, .05, 'neon', 0)


def crate(k, a, b, mat, lid='dark', tag=True):
    """A box for one man's things: a lid, a handle, a tag, its front to -z."""
    (x0, y0, z0), (x1, y1, z1) = a, b
    k.box((x0, y0, z0), (x1, y1 - .035, z1), mat, .014)
    k.box((x0 - .006, y1 - .045, z0 - .006), (x1 + .006, y1, z1 + .006), lid, .010)
    m = (x0 + x1) / 2
    k.box((m - .06, y0 + (y1 - y0) * .55, z0 - .014), (m + .06, y0 + (y1 - y0) * .55 + .022, z0), 'dark', .004)
    if tag:
        k.box((m - .07, y0 + .035, z0 - .006), (m + .07, y0 + .095, z0 + .002), 'line' if (x1 - x0) > .3 else 'ora', 0)


def sack(k, x, y, z, s, mat):
    """A tied sack that slumps on its shelf."""
    k.ball((x, y + .13 * s, z), (.17 * s, .14 * s, .15 * s), mat, 16)
    k.ball((x + .02 * s, y + .23 * s, z), (.09 * s, .09 * s, .08 * s), mat, 12)
    k.tube((x + .02 * s, y + .28 * s, z), (x + .03 * s, y + .37 * s, z), .022 * s, mat, n=8, r2=.05 * s)
    k.tube((x + .02 * s, y + .285 * s, z), (x + .02 * s, y + .305 * s, z), .031 * s, 'ora', n=8)


__all__ = ['Jail', 'loft', 'crate', 'sack', 'TUBE', 'SODIUM', 'SIGN', 'FLOOD', 'RED', 'LOW', 'SLOT']
