"""How the inside of a machine is dressed (stage 7): walls with ribs and deep
bays, ceilings with beams and ducts, floors of plates and grates, and the
things people use. Every relief goes into the wall, behind the collider's
face, so the clear way stays as wide as the plan says. Human scale is shown
by doors, handrails and steps (visual-target.md, G-10); clean paint, no dirt.
"""
import math
import random

from kit import MATS, Kit

SIDES = ('-x', '+x', '-z', '+z')
FACING = {'-x': (-1, 0, 0), '+x': (1, 0, 0), '-z': (0, 0, -1), '+z': (0, 0, 1)}
OTHER = {'-x': '+x', '+x': '-x', '-z': '+z', '+z': '-z'}


def grid(b, step=1.6, ys=(1.65,), pad=.35):
    """Points over the floor of a box."""
    out = []
    nx, nz = max(1, round((b[3] - b[0] - 2 * pad) / step)), max(1, round((b[5] - b[2] - 2 * pad) / step))
    for i in range(nx + 1):
        for j in range(nz + 1):
            for y in ys:
                out.append((b[0] + pad + (b[3] - b[0] - 2 * pad) * i / nx, y, b[2] + pad + (b[5] - b[2] - 2 * pad) * j / nz))
    return out


class Side:
    """A wall seen from the room: t along it, y up, d into the wall (negative: into the room)."""

    def __init__(self, kit, box, side):
        self.k, self.b, self.s = kit, box, side
        self.t0, self.t1 = (box[2], box[5]) if 'x' in side else (box[0], box[3])

    def p(self, t, y, d):
        x0, _, z0, x1, _, z1 = self.b
        return {'-x': (x0 - d, y, t), '+x': (x1 + d, y, t), '-z': (t, y, z0 - d), '+z': (t, y, z1 + d)}[self.s]

    def box(self, t0, t1, y0, y1, d0, d1, mat, cut=.012, **o):
        self.k.box(self.p(t0, y0, d0), self.p(t1, y1, d1), mat, cut, **o)

    def tube(self, a, b, r, mat, **o):
        self.k.tube(self.p(*a), self.p(*b), r, mat, **o)

    def inward(self):
        return tuple(-v for v in FACING[self.s])


# What a lamp with a shade shines with (pools), and what a shop's sign throws on the floor.
POOL = {'warm': 0xffb46a, 'cold': 0xb4dcff, 'amber': 0xff8a2c, 'red': 0xff3a22, 'cyan': 0x5fe0ff, 'pink': 0xff4a86, 'green': 0x5cff9c, 'blue': 0x4a96ff}
SPILL = {'shop': 0xff9a44, 'food': 0xff5a24, 'place': 0xffc468, 'house': 0xffb468, 'door': 0x4ad0d8, 'warn': 0xffc030, 'cross': 0x4affa4}


class Dress(Kit):
    def __init__(self, name, seed=1, plan=(), paint=None, glow=None, pools=False):
        """paint: other colours, glow: other strengths of the lit parts, pools: ceiling lamps have shades and light patches of the floor."""
        super().__init__(name, seed)
        for m, colour in (paint or {}).items():
            MATS[m] = (colour, *MATS[m][1:])
        for m, power in (glow or {}).items():
            MATS[m] = (*MATS[m][:3], power)
        self.pools = pools
        self.signs, self.plan = [], {q['id']: q for q in plan}

    def eyes(self, *ids, step=1.6):
        """Where a person can stand in these rooms of the plan."""
        return [p for i in ids for p in grid(self.plan[i]['box'], step, (1.65, .9))]

    def lined(self, name, axis, bays, lamps='warm', dens=16, near=(), power=1.0, step=4.0, side=.8, skip=(), light=3, every=1, floor=True):
        """A room dressed the plain way: floor, ceiling, four walls with their openings."""
        q = self.plan[name]
        self.room(name, dens, eyes=self.eyes(name) + self.eyes(*near, step=3))
        b = q['box']
        holes = self.holes(self.plan.values(), q)
        if floor:
            self.floor(b, axis, side)
        self.ceiling(b, axis, step, lamps=lamps, power=power, every=every)
        walls = {}
        for s in SIDES:
            if s not in skip:
                walls[s] = self.wall(b, s, holes[s], bays.get(s) if isinstance(bays, dict) else bays, step, light=light)
        return b, holes, walls

    def sign(self, w, t, y, d, width, height, text, style='shop', sub=None, tint=None):
        """Words on a plate: the page writes them. tint: a tube of this colour round it, and its light on the floor."""
        if tint:
            for a, b, c, e in ((-width / 2 - .07, width / 2 + .07, height / 2 + .05, height / 2 + .075), (-width / 2 - .07, width / 2 + .07, -height / 2 - .075, -height / 2 - .05), (-width / 2 - .07, -width / 2 - .045, -height / 2 - .05, height / 2 + .05), (width / 2 + .045, width / 2 + .07, -height / 2 - .05, height / 2 + .05)):
                w.box(t + a, t + b, y + c, y + e, d - .035, d - .01, tint, 0)
        if self.pools and style in SPILL:
            a, f = w.p(t, y, d - .12), w.inward()
            self.area(a, (f[0], -.45, f[2]), width, height, POOL[tint] if tint else SPILL[style], (7 if tint else 3.2) * width * height + (7 if tint else 1.5))
        self.signs.append({'pos': [round(v, 3) for v in w.p(t, y, d)], 'facing': list(w.inward()), 'w': width, 'h': height, 'text': text, 'style': style, **({'sub': sub} if sub else {})})

    # ---- walls

    def wall(self, box, side, holes=(), bays=None, step=4.0, ribs='dark', top=None, light=3, lo=0.0):
        """One wall of a room. holes: [(t0, t1, y top)]; bays: the kinds to draw from, a tuple is taken in order."""
        w = Side(self, box, side)
        y0, y1 = box[1] + lo, box[4] if top is None else top
        cuts = [(w.t0, w.t0, 0)] + sorted(h for h in holes if h[1] > w.t0 and h[0] < w.t1) + [(w.t1, w.t1, 0)]
        k = turn = 0
        for (_, a, _), (b, _, _) in zip(cuts, cuts[1:]):
            if b - a < .06:
                continue
            w.box(a, b, y0, y1 + .5, .56, .66, 'dark', 0)
            n = max(1, round((b - a) / step))
            for i in range(n + 1):
                t = a + (b - a) * i / n
                self.rib(w, max(a + .16, min(b - .16, t)), y0, y1, ribs, light and k % light == 1 and 0 < i < n)
                k += 1
            for i in range(n):
                t0, t1 = a + (b - a) * i / n + .2, a + (b - a) * (i + 1) / n - .2
                if t1 - t0 < .25:
                    continue
                if isinstance(bays, tuple):
                    kind = bays[turn % len(bays)]
                    turn += 1
                else:
                    kind = self.r.choice(bays or ['panel', 'pipes', 'cabinet', 'vent', 'panel'])
                if t1 - t0 < 1.5 and kind in ('door', 'shutter', 'vent', 'cabinet', 'glass'):
                    kind = 'panel'
                self.bay(w, kind, t0, t1, y0, y1)
        for t0, t1, yt in holes:
            if yt < y1 - .05:
                w.box(t0, t1, yt + .02, y1 + .3, .04, .5, 'wall', .03)
                w.box(t0 + .1, t1 - .1, yt + .42, yt + .5, .0, .06, 'orange', .01)
        return w

    def rib(self, w, t, y0, y1, mat, lit=False):
        w.box(t - .16, t + .16, y0, y1, .02, .56, mat, .025)
        w.box(t - .09, t + .09, y0 + .3, y1 - .3, .0, .03, 'steel', .008)
        w.box(t - .2, t + .2, y0, y0 + .3, .0, .56, 'dark', .02)
        w.box(t - .22, t + .22, y1 - .34, y1 + .4, .0, .56, mat, .03)
        if lit:
            w.box(t - .025, t + .025, y0 + .5, min(y1 - .5, y0 + 2.5), -.008, .01, 'warm', 0)
        for y in (y0 + .16, y1 - .16):
            for s in (-.13, .13):
                w.tube((t + s, y, -.012), (t + s, y, .02), .022, 'steel', n=6)

    def bay(self, w, kind, t0, t1, y0, y1):
        r = self.r
        W, H, m = t1 - t0, y1 - y0, (t0 + t1) / 2
        w.box(t0, t1, y0, y0 + .2, .1, .56, 'dark', .015)
        if H > 3.0 and kind not in ('vpipes', 'plain'):
            # The upper belt: a service run over the bay.
            u = y0 + min(H - .55, 2.95)
            w.box(t0, t1, u, y1 - .03, .22, .5, r.choice(['wall', 'dark']), .025)
            for i in range(r.randint(2, 3)):
                q = u + .13 + i * .17
                if q < y1 - .1:
                    w.tube((t0 - .22, q, .1), (t1 + .22, q, .1), r.uniform(.03, .065), r.choice(['steel', 'brass', 'rubber', 'teal']), n=8, caps=False)
            H = u - y0
        T = y0 + H
        if kind == 'panel':
            mat = r.choice(['wall', 'wall', 'pale'])
            n = max(1, round(W / 1.7))
            for i in range(n):
                a, b = t0 + W * i / n + .015, t0 + W * (i + 1) / n - .015
                w.box(a, b, y0 + .24, y0 + 1.02, .1, .3, 'dark', .03)
                w.box(a, b, y0 + 1.05, T - .03, .14, .34, mat, .035)
                if r.random() < .5:
                    w.box(a + .15, a + .55, T - .55, T - .2, .1, .15, 'steel', .01)
                if r.random() < .4:
                    q = y0 + r.uniform(1.25, 1.6)
                    w.box(b - .5, b - .15, q, q + .45, .06, .15, r.choice(['dark', 'teal', 'orange']), .015)
                    w.box(b - .45, b - .39, q + .36, q + .39, .055, .07, r.choice(['cyan', 'amber', 'red']), 0)
            w.tube((t0, y0 + 1.0, .035), (t1, y0 + 1.0, .035), .022, 'brass', n=8, caps=False)
        elif kind == 'pipes':
            w.box(t0, t1, y0 + .2, T, .46, .54, 'dark', 0)
            y = y0 + .42
            while y < T - .15:
                rr = r.choice([.05, .07, .1, .14, .17])
                mat = r.choice(['steel', 'steel', 'brass', 'pale', 'teal', 'orange'])
                w.tube((t0 - .2, y + rr, .3), (t1 + .2, y + rr, .3), rr, mat, n=12, caps=False)
                for q in (t0 + W * .28, t0 + W * .75):
                    w.tube((q - .05, y + rr, .3), (q + .05, y + rr, .3), rr * 1.22, 'dark', n=12)
                if r.random() < .35 and rr > .06:
                    q = t0 + W * r.uniform(.4, .65)
                    w.tube((q, y + rr, .3 - rr), (q, y + rr, .06), .02, 'steel', n=6)
                    w.tube((q, y + rr, .07), (q, y + rr, .05), .12, 'orange', n=14)
                    w.tube((q, y + rr, .1), (q, y + rr, .04), .035, 'dark', n=8)
                y += 2 * rr + r.uniform(.1, .28)
            for q in (t0 + W * .1, t1 - W * .1):
                w.box(q - .03, q + .03, y0 + .2, T, .4, .47, 'steel', 0)
        elif kind == 'vpipes':
            w.box(t0, t1, y0 + .2, y1, .5, .56, 'wall', 0)
            t = t0 + .1
            while t < t1 - .2:
                rr = r.choice([.06, .1, .14, .2])
                if t + 2 * rr > t1:
                    break
                w.tube((t + rr, y0 + .05, .3), (t + rr, y1 + .5, .3), rr, r.choice(['steel', 'brass', 'pale', 'teal']), n=14, caps=False)
                for y in (y0 + .5, y0 + 2.2, y1 - .5):
                    w.tube((t + rr, y - .05, .3), (t + rr, y + .05, .3), rr * 1.2, 'dark', n=14)
                t += 2 * rr + r.uniform(.06, .22)
        elif kind == 'vent':
            w.box(t0, t1, y0 + .24, T - .03, .12, .3, 'wall', .03)
            a, b, c, d = t0 + .22, t1 - .22, y0 + .5, T - .35
            w.box(a - .06, b + .06, c - .06, d + .06, .06, .14, 'dark', .02)
            w.box(a, b, c, d, .055, .07, 'amber' if r.random() < .35 else 'black', 0)
            n = int((d - c) / .13)
            for i in range(n):
                y = c + (i + .5) * (d - c) / n
                sz = (.012, .1, b - a) if 'x' in w.s else (b - a, .1, .012)
                s = {'-x': (0, 0, -.7), '+x': (0, 0, .7), '-z': (.7, 0, 0), '+z': (-.7, 0, 0)}[w.s]
                self.obox(w.p((a + b) / 2, y, .02), sz, 'steel', *s, cut=0)
        elif kind == 'cabinet':
            w.box(t0, t1, y0 + .2, T, .48, .56, 'wall', 0)
            n = max(2, round(W / .85))
            for i in range(n):
                a, b, h = t0 + W * i / n + .02, t0 + W * (i + 1) / n - .02, r.choice([1.9, 2.05, 1.6])
                mat = r.choice(['pale', 'wall', 'teal', 'dark'])
                w.box(a, b, y0 + .2, y0 + h, .06, .48, mat, .02)
                w.box(a + .06, b - .06, y0 + .3, y0 + h - .1, .045, .07, mat, .01)
                w.box(b - .13, b - .1, y0 + 1.0, y0 + 1.25, .0, .05, 'steel', .008)
                for q in range(r.randint(1, 4)):
                    w.box(a + .1 + q * .07, a + .13 + q * .07, y0 + h - .22, y0 + h - .19, .035, .05, r.choice(['cyan', 'amber', 'red', 'cold']), 0)
                w.tube(((a + b) / 2, y0 + h, .27), ((a + b) / 2, y1 + .4, .27), r.choice([.03, .05]), r.choice(['rubber', 'steel']), n=8, caps=False)
        elif kind == 'door':
            q = m
            w.box(t0, q - .78, y0 + .2, T, .16, .34, 'wall', .03)
            w.box(q + .78, t1, y0 + .2, T, .16, .34, 'wall', .03)
            w.box(q - .78, q + .78, y0 + 2.36, T, .16, .34, 'wall', .03)
            for s in (-1, 1):
                w.box(q + s * .78, q + s * .6, y0, y0 + 2.36, .04, .5, 'dark', .03)
            w.box(q - .78, q + .78, y0 + 2.16, y0 + 2.36, .04, .5, 'dark', .03)
            w.box(q - .6, q + .6, y0, y0 + 2.16, .3, .4, r.choice(['steel', 'teal', 'orange']), .02)
            w.box(q - .5, q + .5, y0 + .12, y0 + .98, .27, .32, 'dark', .02)
            w.box(q - .5, q + .5, y0 + 1.08, y0 + 2.04, .27, .32, 'wall', .02)
            w.box(q - .1, q + .1, y0 + 1.35, y0 + 1.85, .262, .28, 'window', 0)
            w.box(q - .42, q + .42, y0 + 2.2, y0 + 2.25, .02, .05, 'cold', 0)
            w.box(q + .86, q + 1.04, y0 + 1.1, y0 + 1.4, .09, .18, 'dark', .015)
            w.box(q + .89, q + 1.01, y0 + 1.24, y0 + 1.36, .082, .1, 'cyan', 0)
        elif kind == 'shutter':
            y = y0 + .24
            w.box(t0, t1, y0 + .2, T, .3, .4, 'dark', 0)
            mat = r.choice(['steel', 'wall', 'teal'])
            while y < min(T - .5, y0 + 2.5):
                w.box(t0 + .06, t1 - .06, y, y + .1, .16, .32, mat, .025)
                y += .115
            w.box(t0, t1, y + .02, T, .06, .36, 'dark', .03)
            w.box(t0 + .04, t0 + .1, y0 + .2, y, .1, .3, 'dark', 0)
            w.box(t1 - .1, t1 - .04, y0 + .2, y, .1, .3, 'dark', 0)
            w.box(m - .2, m + .2, y0 + .34, y0 + .42, .1, .18, 'orange', .01)
        elif kind == 'light':
            w.box(t0, t1, y0 + .24, T - .03, .2, .3, 'dark', .02)
            n = max(2, round(W / .8))
            for i in range(n):
                a, b = t0 + W * i / n + .05, t0 + W * (i + 1) / n - .05
                w.box(a, b, y0 + .5, T - .25, .19, .21, 'window', 0)
            for y in (y0 + 1.1, y0 + 1.75):
                w.box(t0, t1, y, y + .04, .14, .2, 'dark', 0)
        elif kind == 'glass':
            # A lit office behind a window: people work here.
            w.box(t0, t1, y0 + .2, y0 + .9, .1, .4, 'wall', .03)
            w.box(t0, t1, T - .3, T, .1, .4, 'dark', .03)
            w.box(t0, t1, y0 + .9, y0 + 1.0, .06, .55, 'dark', .01)
            w.box(t0, t1, y0 + 1.0, T - .3, .5, .54, 'window', 0)
            n = max(2, round(W / 1.1))
            for i in range(1, n):
                a = t0 + W * i / n
                w.box(a - .03, a + .03, y0 + 1.0, T - .3, .14, .22, 'dark', .008)
            for _ in range(4):
                a = r.uniform(t0 + .1, t1 - .6)
                w.box(a, a + r.uniform(.25, .5), y0 + 1.0, y0 + r.uniform(1.2, 1.75), .38, .46, 'black', .01)
            w.box(t0, t1, y0 + 1.95, y0 + 1.98, .4, .48, 'dark', 0)
        else:  # plain
            w.box(t0, t1, y0 + .24, y1, .16, .34, 'wall', .03)

    def portal(self, axis, at, c0, c1, y1, depth=.5, mat='dark', strip='warm', y0=0.0, kerb=True):
        """The frame between two rooms: a deep collar with cut corners and a line of light."""
        def b(c, d, y, e, m, a=-depth / 2, z=depth / 2, cut=.02):
            if axis == 'x':
                self.box((at + a, y, c), (at + z, e, d), m, cut)
            else:
                self.box((c, y, at + a), (d, e, at + z), m, cut)
        b(c0 - .34, c0 + .02, y0, y1 + .3, mat)
        b(c1 - .02, c1 + .34, y0, y1 + .3, mat)
        b(c0 - .34, c1 + .34, y1 - .02, y1 + .4, mat)
        for s, c in ((1, c0), (-1, c1)):
            if axis == 'x':
                self.obox((at, y1 - .16, c + s * .16), (depth * .96, .62, .16), mat, rx=s * math.pi / 4, cut=.02)
            else:
                self.obox((c + s * .16, y1 - .16, at), (.16, .62, depth * .96), mat, rz=-s * math.pi / 4, cut=.02)
        for e in (-depth / 2 - .012, depth / 2 - .008):
            b(c0 + .5, c1 - .5, y1 - .1, y1 - .05, strip, e, e + .02, 0)
        for c in (c0 - .02, c1 - .06) if kerb else ():
            b(c, c + .08, y0, y0 + 1.0, 'hazard', -depth / 2 - .005, depth / 2 + .005, .005)

    def gallery(self, w, t0, t1, y, deep=1.6):
        """A narrow deck along a wall over people's heads, with its rail and brackets."""
        w.box(t0, t1, y, y + .06, -deep, 0, 'grate', 0)
        w.box(t0, t1, y - .16, y + .08, -deep - .05, -deep + .03, 'dark', .01)
        w.box(t0, t1, y + .06, y + .16, -deep - .02, -deep, 'hazard', 0)
        n = max(1, round((t1 - t0) / 2))
        for i in range(n + 1):
            t = t0 + .06 + (t1 - t0 - .12) * i / n
            w.box(t - .05, t + .05, y - .16, y, -deep, .02, 'dark', .008)
            w.box(t - .025, t + .025, y, y + 1.08, -deep - .02, -deep + .03, 'dark', .006)
            if i % 2 == 0:
                w.tube((t, y - .9, .0), (t, y - .1, -deep + .3), .035, 'steel', n=8)
        w.tube((t0, y + 1.1, -deep), (t1, y + 1.1, -deep), .028, 'brass', n=8)
        for h in (.4, .75):
            w.tube((t0, y + h, -deep), (t1, y + h, -deep), .011, 'steel', n=6, caps=False)

    def shaft(self, sb):
        """The walls of a drop, storey under storey, and the glow at its bottom."""
        hx0, bottom, hz0, hx1, top, hz1 = sb
        r = self.r
        for s in ('-x', '+x', '-z', '+z'):
            v = Side(self, sb, s)
            v.box(v.t0 - .6, v.t1 + .6, bottom, top, .6, .7, 'dark', 0)
            y = top
            while y > bottom + 2:
                h = min(7.2, y - bottom)
                n = max(2, round((v.t1 - v.t0) / 2.4))
                for i in range(n):
                    a, c = v.t0 + (v.t1 - v.t0) * i / n, v.t0 + (v.t1 - v.t0) * (i + 1) / n
                    kind = r.random()
                    if kind < .55:
                        v.box(a + .04, c - .04, y - h + .9, y - .3, .25, .5, r.choice(['wall', 'wall', 'pale', 'dark']), .05)
                    elif kind < .8:
                        for j in range(3):
                            v.tube((a + .4 + j * .6, y - h, .4), (a + .4 + j * .6, y, .4), r.choice([.1, .16, .22]), r.choice(['steel', 'brass', 'teal', 'pale']), n=12, caps=False)
                    else:
                        v.box(a + .1, c - .1, y - h + 1.2, y - .8, .45, .5, 'window', 0)
                        for j in range(4):
                            v.box(a + .1, c - .1, y - h + 1.6 + j * 1.2, y - h + 1.7 + j * 1.2, .35, .46, 'dark', 0)
                # A ledge with its lamp line every storey.
                v.box(v.t0, v.t1, y - h, y - h + .5, .0, .6, 'dark', .04)
                v.box(v.t0 + .5, v.t1 - .5, y - h - .05, y - h, .1, .2, 'warm' if r.random() < .6 else 'cold', 0)
                y -= h
        for x in (hx0 + .35, hx1 - .35):
            for z in (hz0 + .35, hz1 - .35):
                self.box((x - .16, bottom, z - .16), (x + .16, -.2, z + .16), 'steel', .02)
        self.box((hx0 - .6, bottom - .2, hz0 - .6), (hx1 + .6, bottom, hz1 + .6), 'furnace', 0)
        for i in range(math.ceil((hz1 - hz0) / 2.1)):
            self.box((hx0, bottom + .6, hz0 + i * 2.1), (hx1, bottom + 1.3, hz0 + i * 2.1 + 1.0), 'dark', 0)

    def storeys(self, w, n, y0, top):
        """Works over people's heads: n fields of panels, pipes, windows and grilles, up to the top."""
        r = self.r
        for i in range(n):
            a, c = w.t0 + (w.t1 - w.t0) * i / n + .55, w.t0 + (w.t1 - w.t0) * (i + 1) / n - .55
            y = y0
            while y < top - .6:
                h = min(r.uniform(2.6, 5.4), top - y)
                q = r.random()
                if q < .5:
                    m = r.choice(['wall', 'wall', 'pale', 'wall', 'teal'])
                    p = max(1, round((c - a) / 3.2))
                    for j in range(p):
                        w.box(a + (c - a) * j / p + .03, a + (c - a) * (j + 1) / p - .03, y + .05, y + h - .05, .05, .4, m, .06)
                    if r.random() < .5:
                        w.box(a + .5, a + 1.7, y + .6, y + 1.9, -.12, .1, r.choice(['dark', 'orange', 'steel']), .04)
                elif q < .78:
                    yy = y + .35
                    while yy < y + h - .3:
                        rr = r.choice([.12, .2, .3, .38])
                        w.tube((a - .6, yy + rr, .2), (c + .6, yy + rr, .2), rr, r.choice(['steel', 'brass', 'pale', 'teal', 'orange']), n=14, caps=False)
                        yy += 2 * rr + r.uniform(.12, .4)
                elif q < .9:
                    w.box(a + .3, c - .3, y + .5, y + h - .5, .3, .36, 'window', 0)
                    for j in range(1, 7):
                        t = a + .3 + (c - a - .6) * j / 7
                        w.box(t - .05, t + .05, y + .4, y + h - .4, .15, .32, 'dark', 0)
                    w.box(a + .2, c - .2, y + .3, y + .5, .0, .4, 'dark', .03)
                    w.box(a + .2, c - .2, y + h - .5, y + h - .3, .0, .4, 'dark', .03)
                else:
                    w.box(a, c, y + .1, y + h - .1, .1, .4, 'wall', .05)
                    for j in range(int((h - 1) / .32)):
                        w.box(a + .6, c - .6, y + .5 + j * .32, y + .62 + j * .32, .0, .12, 'dark', .02)
                y += h

    # ---- floors and ceilings

    def floor(self, box, axis='x', side=.8, plate=2.0, deep=.55, glow=True, skip=None):
        """Plates down the middle, grates along both walls over a channel with pipes and light. skip: [x0, z0, x1, z1] left open."""
        x0, y0, z0, x1, _, z1 = box
        r = self.r
        flip = axis != 'x'
        a0, a1, c0, c1 = (z0, z1, x0, x1) if flip else (x0, x1, z0, z1)

        def b(a, c, e, d, y, h, m, cut=.008):
            p, q = ((c, y, a), (d, h, e)) if flip else ((a, y, c), (e, h, d))
            if skip and max(p[0], skip[0]) < min(q[0], skip[2]) - .01 and max(p[2], skip[1]) < min(q[2], skip[3]) - .01:
                # What meets the opening is cut along its edges.
                for e0, e1, f0, f1 in ((p[0], skip[0], p[2], q[2]), (skip[2], q[0], p[2], q[2]), (max(p[0], skip[0]), min(q[0], skip[2]), p[2], skip[1]), (max(p[0], skip[0]), min(q[0], skip[2]), skip[3], q[2])):
                    if e1 - e0 > .03 and f1 - f0 > .03:
                        self.box((e0, p[1], f0), (e1, q[1], f1), m, min(cut, .004))
                return
            self.box(p, q, m, cut)

        def t(a, c, e, y, rr, m):
            p, q = ((c, y, a), (c, y, e)) if flip else ((a, y, c), (e, y, c))
            self.tube(p, q, rr, m, n=8, caps=False)
        if not skip:
            b(a0 - .3, c0 - .5, a1 + .3, c1 + .5, y0 - deep - .1, y0 - deep, 'dark', 0)
        n = max(1, round((a1 - a0) / plate))
        m = max(1, round((c1 - c0 - 2 * side) / plate))
        for i in range(n):
            for j in range(m):
                u, v = a0 + (a1 - a0) * i / n, c0 + side + (c1 - c0 - 2 * side) * j / m
                b(u + .006, v + .006, u + (a1 - a0) / n - .006, v + (c1 - c0 - 2 * side) / m - .006, y0 - .05, y0, 'plate', .01)
        if side > 0:
            for s, (c, d) in enumerate(((c0 - .5, c0 + side), (c1 - side, c1 + .5))):
                k = max(1, round((a1 - a0) / 1.5))
                for i in range(k):
                    u = a0 + (a1 - a0) * i / k
                    b(u + .01, c, u + (a1 - a0) / k - .01, d, y0 - .035, y0 - .003, 'grate', 0)
                e = d if s == 0 else c
                b(a0, e - .03, a1, e + .03, y0 - .3, y0 - .005, 'steel', 0)
                for i in range(3):
                    q = c + .55 + i * .22 if s == 0 else d - .55 - i * .22
                    t(a0 - .2, q, a1 + .2, y0 - deep + .12, r.choice([.04, .06, .09]), r.choice(['steel', 'brass', 'teal', 'orange']))
                if glow:
                    k = max(1, round((a1 - a0) / 5))
                    for i in range(k):
                        u = a0 + (a1 - a0) * (i + .5) / k
                        b(u - .5, (c + d) / 2 - .03, u + .5, (c + d) / 2 + .03, y0 - deep + .28, y0 - deep + .3, 'amber', 0)

    def ceiling(self, box, axis='x', step=4.0, ducts=True, lamps='warm', gap=.7, power=1.0, every=1):
        """Beams on the ribs' step, ducts and trays between them, lamps under them."""
        x0, _, z0, x1, y1, z1 = box
        r = self.r
        flip = axis != 'x'
        a0, a1, c0, c1 = (z0, z1, x0, x1) if flip else (x0, x1, z0, z1)
        W = c1 - c0

        def P(a, y, c):
            return (c, y, a) if flip else (a, y, c)

        def b(a, c, e, d, y, h, m, cut=.012):
            self.box(P(a, y, c), P(e, h, d), m, cut)
        b(a0 - .3, c0 - .5, a1 + .3, c1 + .5, y1 + gap, y1 + gap + .1, 'dark', 0)
        n = max(1, round((a1 - a0) / step))
        for i in range(n + 1):
            u = max(a0 + .15, min(a1 - .15, a0 + (a1 - a0) * i / n))
            b(u - .15, c0 - .3, u + .15, c1 + .3, y1, y1 + .2, 'dark', .02)
            b(u - .06, c0 - .3, u + .06, c1 + .3, y1 + .2, y1 + gap, 'steel', 0)
        # Ducts and pipes along the way, trays with cables.
        c = c0 + .1
        while c < c1 - .3:
            kind = r.random()
            if kind < .28 and ducts and c + .7 < c1:
                w = r.uniform(.45, .75)
                b(a0 - .3, c, a1 + .3, c + w, y1 + .26, y1 + .26 + r.uniform(.24, .36), 'steel', .03)
                k = int((a1 - a0) / 1.6)
                for i in range(k):
                    u = a0 + (i + .5) * (a1 - a0) / k
                    b(u - .03, c - .025, u + .03, c + w + .025, y1 + .235, y1 + .6, 'dark', 0)
                c += w + .12
            elif kind < .62:
                rr = r.choice([.05, .07, .1, .13])
                self.tube(P(a0 - .3, y1 + .24 + rr, c + rr), P(a1 + .3, y1 + .24 + rr, c + rr), rr, r.choice(['steel', 'brass', 'pale', 'teal', 'orange']), n=10, caps=False)
                c += 2 * rr + .08
            elif kind < .85:
                b(a0 - .3, c, a1 + .3, c + .3, y1 + .24, y1 + .27, 'steel', 0)
                for i in range(4):
                    self.tube(P(a0 - .3, y1 + .295, c + .05 + i * .065), P(a1 + .3, y1 + .295, c + .05 + i * .065), .025, 'rubber', n=6, caps=False)
                c += .4
            else:
                c += r.uniform(.2, .6)
        # Lamps: a body between two beams, warm and cold patches with dark between them.
        for i in range(n):
            if i % every:
                continue
            u = a0 + (a1 - a0) * (i + .5) / n
            q = (c0 + c1) / 2 + r.choice([-1, 0, 1]) * W * .16
            L = min(1.5, step * .4)
            mat = lamps if isinstance(lamps, str) else lamps[i % len(lamps)]
            b(u - L / 2 - .06, q - .17, u + L / 2 + .06, q + .17, y1 + .02, y1 + .16, 'dark', .02)
            b(u - L / 2, q - .11, u + L / 2, q + .11, y1, y1 + .03, mat, 0)
            if self.pools:
                if power:
                    self.spot(P(u, y1 - .06, q), P(u, box[1], q + r.uniform(-.3, .3)), POOL[mat], 1.35 * math.pi * (y1 - box[1]) ** 2 * power, angle=88, soft=.8)
                continue
            self.lamp(P(u, y1 - .25, q), 0xffc98a if mat == 'warm' else 0xdcebff, round(9 * power, 1), 9)

    def holes(self, rooms, me):
        """The openings of a room's four walls, from the rooms that touch it."""
        b = me['box']
        out = {s: [] for s in SIDES}
        for q in rooms:
            c = q['box']
            if q is me or c[1] > 1:
                continue
            for s, a, v, t in (('-x', 0, b[0], 2), ('+x', 0, b[3], 2), ('-z', 2, b[2], 0), ('+z', 2, b[5], 0)):
                if c[a] < v + .03 and c[a + 3] > v - .03 and not (c[a] < b[a] - .1 and c[a + 3] > b[a + 3] + .1):
                    lo, hi = max(c[t], b[t]), min(c[t + 3], b[t + 3])
                    if hi - lo > .3:
                        out[s].append((lo, hi, c[4]))
        return out

    # ---- things

    def thing(self, t):
        getattr(self, 't_' + t['type'])(t['box'], t.get('face', '-z'))

    def front(self, b, face):
        """The front of a thing as a side: d runs into the thing."""
        x0, y0, z0, x1, y1, z1 = b
        s = OTHER[face]
        v = {'+x': (x0, y0, z0, x0, y1, z1), '-x': (x1, y0, z0, x1, y1, z1), '+z': (x0, y0, z0, x1, y1, z0), '-z': (x0, y0, z1, x1, y1, z1)}[s]
        w = Side(self, v, s)
        w.D = x1 - x0 if 'x' in s else z1 - z0
        return w

    def case(self, x0, y0, z0, x1, y1, z1, mat=None):
        """A shipping case: a coloured shell, dark corners, a lid, two latches."""
        mat = mat or self.r.choice(['orange', 'teal', 'pale', 'wall', 'dark', 'pale'])
        self.box((x0, y0, z0), (x1, y1, z1), mat, .03)
        h = y1 - y0
        for x in (x0 - .012, x1 - .07):
            for z in (z0 - .012, z1 - .07):
                self.box((x, y0, z), (x + .082, y1 + .008, z + .082), 'dark', .012)
        self.box((x0 - .01, y0 + h * .72, z0 - .01), (x1 + .01, y0 + h * .76, z1 + .01), 'dark', 0)
        for x in (x0 + (x1 - x0) * .3, x0 + (x1 - x0) * .7):
            self.box((x - .05, y0 + h * .62, z0 - .03), (x + .05, y0 + h * .84, z1 + .03), 'steel', .01)

    def t_crates(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        r = self.r
        alongx = x1 - x0 >= z1 - z0
        L, H = max(x1 - x0, z1 - z0), y1 - y0
        a = 0.0
        while a < L - .3:
            w = min(L - a, r.uniform(.7, 1.3))
            if L - a - w < .4:
                w = L - a
            y = y0
            for lvl in range(3):
                h = r.uniform(.42, .62) if H < 1.6 else r.uniform(.8, 1.2)
                if y + h > y1 + .01 or (lvl and r.random() < .35):
                    break
                g = .03 + lvl * .04
                p, q = (x0 + a + g, z0 + g), (x0 + a + w - g, z1 - g)
                if not alongx:
                    p, q = (x0 + g, z0 + a + g), (x1 - g, z0 + a + w - g)
                self.case(p[0], y, p[1], q[0], y + h, q[1])
                y += h + .012
            a += w

    def t_bench(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        alongx = x1 - x0 > z1 - z0
        n = max(2, round(max(x1 - x0, z1 - z0) / .62))
        for i in range(n):
            if alongx:
                a, c = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
                self.box((a + .015, y1 - .09, z0 + .02), (c - .015, y1, z1 - .02), 'cloth', .03)
            else:
                a, c = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
                self.box((x0 + .02, y1 - .09, a + .015), (x1 - .02, y1, c - .015), 'cloth', .03)
        self.box((x0, y1 - .15, z0), (x1, y1 - .09, z1), 'steel', .01)
        for k in (.08, .5, .92):
            if alongx:
                x = x0 + (x1 - x0) * k
                self.box((x - .05, y0, z0 + .08), (x + .05, y1 - .15, z1 - .08), 'dark', .01)
            else:
                z = z0 + (z1 - z0) * k
                self.box((x0 + .08, y0, z - .05), (x1 - .08, y1 - .15, z + .05), 'dark', .01)

    def t_vending(self, b, face):
        w = self.front(b, face)
        y0, y1, a, c = b[1], b[4], w.t0, w.t1
        w.box(a, c, y0 + .08, y1, .07, w.D, self.r.choice(['teal', 'orange', 'dark']), .03)
        w.box(a + .05, c - .05, y0, y0 + .1, .12, w.D, 'dark', 0)
        q = a + (c - a) * .68
        w.box(a + .07, q, y0 + .5, y1 - .12, .05, .1, 'black', .01)
        for i in range(5):
            y = y0 + .56 + i * (y1 - y0 - .78) / 5
            w.box(a + .1, q - .03, y, y + .015, .035, .07, 'steel', 0)
            for j in range(5):
                t = a + .15 + j * (q - a - .26) / 4
                w.tube((t, y + .015, .055), (t, y + .16, .055), .034, self.r.choice(['orange', 'teal', 'white', 'brass', 'pale']), n=8)
        w.box(a + .1, q - .03, y1 - .17, y1 - .155, .03, .05, 'cold', 0)
        w.box(q + .05, c - .07, y0 + 1.15, y0 + 1.55, .05, .08, 'dark', .01)
        w.box(q + .08, c - .1, y0 + 1.3, y0 + 1.5, .045, .06, 'cyan', 0)
        w.box(a + .1, q - .06, y0 + .18, y0 + .42, .05, .08, 'black', .01)
        w.box(a, c, y1 - .1, y1 - .06, .055, .08, 'amber', 0)

    def t_mail(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0, y0, z0), (x1 - .04, y1, z1), 'dark', .02)
        nz, ny = round((z1 - z0) / .42), 5
        dz, dy = (z1 - z0 - .1) / nz, (y1 - y0 - .4) / ny
        for i in range(nz):
            for j in range(ny):
                z, y = z0 + .05 + i * dz, y0 + .3 + j * dy
                self.box((x1 - .06, y + .012, z + .012), (x1, y + dy - .012, z + dz - .012), 'brass' if (i * 7 + j * 3) % 11 == 0 else 'steel', .012)
                self.box((x1 - .005, y + dy * .62, z + dz * .2), (x1 + .006, y + dy * .7, z + dz * .8), 'black', 0)
        self.box((x0, y1, z0), (x1 + .1, y1 + .06, z1), 'dark', .01)
        self.box((x1, y1 - .01, z0 + .05), (x1 + .05, y1 + .005, z1 - .05), 'warm', 0)

    def t_planter(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        r = self.r
        self.box((x0, y0, z0), (x1, y1, z1), 'concrete', .04)
        self.box((x0 + .07, y1 - .02, z0 + .07), (x1 - .07, y1 + .01, z1 - .07), 'rubber', 0)
        # Tufts of long blades: each bends outward in three pieces, narrower to its tip.
        for _ in range(int(max(x1 - x0, z1 - z0) * 3.2) + 1):
            X, Z, size = r.uniform(x0 + .22, x1 - .22), r.uniform(z0 + .2, z1 - .2), r.uniform(.6, 1.1)
            for q in range(9):
                a = q * 2.4 + r.uniform(-.3, .3)
                e, h, wd = r.uniform(.12, .5), size * r.uniform(.6, 1.05), r.uniform(.022, .042)
                p = [X + math.cos(a) * .04, y1, Z + math.sin(a) * .04]
                for bend, part, narrow in ((.5, .42, 1), (1.15, .34, .85), (2.1, .26, .5)):
                    t = min(1.9, e * bend * 1.3)
                    d = (math.sin(t) * math.cos(a), math.cos(t), math.sin(t) * math.sin(a))
                    L = h * part
                    self.obox(tuple(p[i] + d[i] * L / 2 for i in range(3)), (wd * narrow, L * 1.06, .006) if abs(math.sin(a)) > .7 else (.006, L * 1.06, wd * narrow), 'leaf', rz=-math.cos(a) * t, rx=math.sin(a) * t, cut=0)
                    p = [p[i] + d[i] * L for i in range(3)]
        self.box((x0 - .01, y1 - .12, z0 - .01), (x1 + .01, y1 - .1, z1 + .01), 'amber', 0)

    def screen(self, w, t0, t1, y0, y1, d, s=-1):
        """What a screen shows: a header, lines of text, a small graph. d = its glass, s = the side it looks to."""
        r = random.Random(round(t0 * 100) * 7919 + round(y0 * 100))
        W, H = t1 - t0, y1 - y0
        q = sorted((d, d + s * .004))

        def bar(a, c, e, g, m):
            w.box(t0 + W * a, t0 + W * c, y0 + H * e, y0 + H * g, *q, m, 0)

        w.box(t0, t1, y0, y1, *sorted((d, d - s * .004)), 'black', 0)
        bar(.04, .96, .88, .95, r.choice(['cyan', 'cyan', 'amber']))
        left = r.random() < .5
        a, c = (.05, .52) if left else (.48, .95)
        for i in range(6):
            y = .76 - i * .125
            bar(a, a + (c - a) * r.uniform(.45, 1), y, y + .045, 'white' if i == 2 else 'cyan')
        a, c = (.58, .95) if left else (.05, .42)
        if r.random() < .5:
            for i in range(5):
                x = a + (c - a) * i / 5
                bar(x, x + (c - a) / 5 * .7, .1, .1 + r.uniform(.12, .6), 'amber' if i == 3 else 'cyan')
        else:
            for y in (.1, .76):
                bar(a, c, y, y + .02, 'cyan')
            for x in (a, c - .015):
                bar(x, x + .015, .1, .78, 'cyan')
            x, y = r.uniform(a + .06, c - .16), r.uniform(.25, .55)
            bar(x, x + .1, y, y + .12, 'amber')

    def t_desk(self, b, face):
        w = self.front(b, face)
        y0, y1, a, c = b[1], b[4], w.t0, w.t1
        w.box(a, c, y0 + .1, y1 - .06, .12, w.D, 'wall', .03)
        w.box(a - .03, c + .03, y1 - .06, y1, 0, w.D, 'dark', .015)
        w.box(a, c, y0, y0 + .1, .2, w.D, 'dark', 0)
        n = max(2, round((c - a) / 1.1))
        for i in range(n):
            t = a + (c - a) * i / n
            w.box(t + .04, t + (c - a) / n - .04, y0 + .22, y1 - .16, .09, .14, 'pale' if i % 2 else 'wall', .02)
        w.box(a + .05, c - .05, y1 - .1, y1 - .08, .1, .13, 'warm', 0)
        k = max(1, n // 2)
        for i in range(k):
            t = a + (c - a) * (i + .5) / k
            w.box(t - .3, t + .3, y1 + .12, y1 + .5, .3, .34, 'black', .01)
            self.screen(w, t - .27, t + .27, y1 + .15, y1 + .47, .342, 1)
            w.box(t - .04, t + .04, y1, y1 + .14, .31, .35, 'steel', 0)

    def t_counter(self, b, face):
        w = self.front(b, face)
        y0, y1, a, c = b[1], b[4], w.t0, w.t1
        r = self.r
        w.box(a, c, y0 + .12, y1 - .05, .1, w.D, 'dark', .02)
        w.box(a - .04, c + .04, y1 - .05, y1, 0, w.D + .05, 'steel', .015)
        w.box(a, c, y0, y0 + .12, .2, w.D, 'rubber', 0)
        n = max(3, round((c - a) / .9))
        for i in range(n):
            t = a + (c - a) * i / n
            w.box(t + .03, t + (c - a) / n - .03, y0 + .22, y1 - .14, .07, .12, 'orange' if i % 3 == 1 else 'wall', .02)
        w.box(a + .05, c - .05, y1 - .09, y1 - .07, .06, .1, 'warm', 0)
        t = a + .5
        while t < c - .4:
            if abs(t - (a + c) / 2) > .7 and not getattr(self, 'tidy', False):  # the middle is the terminal's
                if r.random() < .5:
                    w.box(t, t + .35, y1, y1 + r.uniform(.12, .3), .3, .6, r.choice(['teal', 'pale', 'orange', 'dark']), .015)
                else:
                    w.tube((t + .1, y1, .4), (t + .1, y1 + .24, .4), .06, r.choice(['brass', 'white', 'steel']), n=10)
            t += r.uniform(.4, .8)

    def t_column(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        cx, cz, R = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2
        r = self.r
        self.tube((cx, y0, cz), (cx, y1 + .8, cz), R * .62, 'wall', n=24, caps=False)
        for y in (y0 + .02, y0 + 2.9, y0 + 5.1, y0 + 8):
            self.tube((cx, y, cz), (cx, y + .34, cz), R * .74, 'dark', n=24)
        for i in range(10):
            a = math.tau * i / 10 + .2
            x, z = cx + math.cos(a) * R * .8, cz + math.sin(a) * R * .8
            self.tube((x, y0, z), (x, y1 + .8, z), r.choice([.05, .08, .11, .15]), r.choice(['steel', 'brass', 'teal', 'orange', 'pale']), n=10, caps=False)
        self.tube((cx, y0 + 3.25, cz), (cx, y0 + 3.31, cz), R * .76, 'warm', n=24, caps=False)
        self.lamp((cx, y0 + 3.2, cz + R + .5), 0xffc98a, 8, 8)
        self.lamp((cx, y0 + 3.2, cz - R - .5), 0xffc98a, 8, 8)

    def t_ring(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        for p, q in (((x0, z0), (x1, z0 + .62)), ((x0, z1 - .62), (x1, z1)), ((x0, z0 + .62), (x0 + .62, z1 - .62)), ((x1 - .62, z0 + .62), (x1, z1 - .62))):
            self.box((p[0] + .02, y1 - .1, p[1] + .02), (q[0] - .02, y1, q[1] - .02), 'cloth', .03)
            self.box((p[0] + .08, y0 + .1, p[1] + .08), (q[0] - .08, y1 - .1, q[1] - .08), 'concrete', .02)
        self.box((x0 + .05, y0 + .02, z0 + .05), (x1 - .05, y0 + .1, z1 - .05), 'dark', 0)
        self.box((x0 + .07, y0 + .1, z0 + .07), (x1 - .07, y0 + .12, z1 - .07), 'amber', 0)

    def t_stall(self, b, face):
        """A food stall: a counter, hobs and pots, shelves, a hood, a low warm light."""
        x0, y0, z0, x1, y1, z1 = b
        w = self.front(b, face)
        a, c, D = w.t0, w.t1, w.D
        r = self.r
        f = {'-z': (x0, y0, z0, x1, y0 + 1.08, z0 + .8), '+z': (x0, y0, z1 - .8, x1, y0 + 1.08, z1), '-x': (x0, y0, z0, x0 + .8, y0 + 1.08, z1), '+x': (x1 - .8, y0, z0, x1, y0 + 1.08, z1)}[face]
        self.t_counter(f, face)
        for t in (a + .06, c - .06):
            w.box(t - .06, t + .06, y0, y1 + .2, .02, .16, 'dark', .015)
        w.box(a, c, y1 - .1, y1 + .12, -.5, D, 'orange', .03)
        w.box(a + .1, c - .1, y1 - .13, y1 - .1, -.3, -.2, 'warm', 0)
        w.box(a + .2, c - .2, y1 - .16, y1 - .1, .9, 1.2, 'warm', 0)
        w.box(a, c, y0, y1, D - .1, D, 'pale', .02)
        for y in (1.54, 1.99):
            w.box(a, c, y0 + y - .04, y0 + y, D - .5, D - .1, 'steel', 0)
            t = a + .15
            while t < c - .2:
                rr = r.uniform(.05, .12)
                w.tube((t, y0 + y, D - .3), (t, y0 + y + r.uniform(.15, .32), D - .3), rr, r.choice(['brass', 'white', 'steel', 'teal', 'orange']), n=10)
                t += 2 * rr + r.uniform(.04, .14)
        w.box(a, c, y0, y0 + .95, D - .95, D - .1, 'steel', .02)
        for i in range(3):
            t = a + (c - a) * (i + .5) / 3
            w.tube((t, y0 + .95, D - .55), (t, y0 + 1.28, D - .55), .2, 'steel', n=16)
            w.tube((t, y0 + 1.28, D - .55), (t, y0 + 1.31, D - .55), .21, 'dark', n=16)
        self.lamp(w.p((a + c) / 2, y1 - .4, .4), 0xffb566, 10, 7)
        self.lamp(w.p((a + c) / 2, y1 - .3, -.5), 0xffb566, 7, 6)

    def t_rail(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        alongx = x1 - x0 > z1 - z0
        c = (z0 + z1) / 2 if alongx else (x0 + x1) / 2
        a, e = (x0, x1) if alongx else (z0, z1)

        def bar(t0, t1, q0, q1, d, m, cut):
            if alongx:
                self.box((t0, q0, c - d), (t1, q1, c + d), m, cut)
            else:
                self.box((c - d, q0, t0), (c + d, q1, t1), m, cut)
        P = (lambda t, y: (t, y, c)) if alongx else (lambda t, y: (c, y, t))
        n = max(1, round((e - a) / 1.4))
        for i in range(n + 1):
            t = a + .05 + (e - a - .1) * i / n
            bar(t - .03, t + .03, y0, y1 - .02, .03, 'dark', .008)
        self.tube(P(a, y1), P(e, y1), .032, 'brass', n=10)
        for y in (y0 + .32, y0 + .6, y0 + .85):
            self.tube(P(a, y), P(e, y), .012, 'steel', n=6, caps=False)
        bar(a, e, y0, y0 + .12, .012, 'hazard', 0)

    def t_console(self, b, face):
        w = self.front(b, face)
        y0, y1, a, c = b[1], b[4], w.t0, w.t1
        w.box(a, c, y0, y1 - .25, .15, w.D, 'wall', .03)
        w.box(a, c, y1 - .25, y1, .3, w.D, 'dark', .03)
        n = max(1, round((c - a) / .7))
        for i in range(n):
            t = a + (c - a) * (i + .5) / n
            w.box(t - .26, t + .26, y1 + .02, y1 + .42, .5, .54, 'black', .01)
            self.screen(w, t - .24, t + .24, y1 + .05, y1 + .4, .496)
        for i in range(12):
            t = a + .1 + (c - a - .2) * i / 11
            w.box(t - .015, t + .015, y1, y1 + .02, .38, .42, self.r.choice(['amber', 'red', 'cyan', 'white']), 0)

    def t_pillar(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0 + .1, y0, z0 + .1), (x1 - .1, y1 + .5, z1 - .1), 'wall', .12)
        for x in (x0, x1 - .28):
            for z in (z0, z1 - .28):
                self.box((x, y0, z), (x + .28, y1 + .5, z + .28), 'dark', .04)
        for y in (y0, y0 + 2.7, y1 - .5):
            self.box((x0 - .02, y, z0 - .02), (x1 + .02, y + .3, z1 + .02), 'dark', .03)
        self.box((x0 - .025, y0 + 2.55, z0 - .025), (x1 + .025, y0 + 2.6, z1 + .025), 'amber', 0)

    def t_seats(self, b, face):
        w = self.front(b, face)
        y0, a, c = b[1], w.t0, w.t1
        n = round((c - a) / .66)
        w.box(a, c, y0 + .3, y0 + .36, .3, .42, 'dark', .01)
        for i in range(n):
            t = a + (c - a) * (i + .5) / n
            w.box(t - .27, t + .27, y0 + .4, y0 + .48, .05, .55, 'cloth', .03)
            s = {'-z': (-.18, 0, 0), '+z': (.18, 0, 0), '+x': (0, 0, .18), '-x': (0, 0, -.18)}[w.s]
            self.obox(w.p(t, y0 + .72, .62), (.54, .5, .06) if 'z' in w.s else (.06, .5, .54), 'cloth', *s, cut=.025)
            for q in (t - .32, t + .32):
                w.box(q - .02, q + .02, y0 + .36, y0 + .64, .1, .5, 'steel', .008)
        for t in (a + .3, (a + c) / 2, c - .3):
            w.box(t - .05, t + .05, y0, y0 + .32, .26, .46, 'dark', .01)

    def t_scanner(self, b, face):
        """A gate's post: a slab with two lines of light and a screen; `face` looks at the way."""
        w = self.front(b, face)
        y0, y1, a, c, D = b[1], b[4], w.t0, w.t1, w.D
        w.box(a, c, y0, y0 + 1.0, .02, D, 'wall', .04)
        w.box(a + .2, c - .2, y0 + 1.0, y1, .1, D - .1, 'dark', .05)
        for t in (a + .32, c - .36):
            w.box(t, t + .04, y0 + .1, y1 - .1, .0, .12, 'cold', 0)
        self.screen(w, a + .6, c - .6, y0 + 1.25, y0 + 1.75, .1)
        w.box(a - .02, c + .02, y0 + .98, y0 + 1.04, .0, D, 'steel', .01)

    def t_tank(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        cz, R = (z0 + z1) / 2, min(z1 - z0, y1 - y0) / 2 - .15
        cy = y1 - R - .3
        self.tube((x0 + .7, cy, cz), (x1 - .7, cy, cz), R, 'pale', n=28, dens=8)
        for x in (x0 + .7, x1 - .7):
            self.ball((x, cy, cz), (.62, R, R), 'pale', 28)
        n = max(2, round((x1 - x0) / 3))
        for i in range(n + 1):
            x = x0 + .9 + (x1 - x0 - 1.8) * i / n
            self.tube((x - .09, cy, cz), (x + .09, cy, cz), R * 1.035, 'orange' if i == 1 else 'dark', n=28, dens=8)
        for x in (x0 + 1.6, x1 - 1.6):
            self.box((x - .25, y0, cz - R * .8), (x + .25, cy - R * .4, cz + R * .8), 'dark', .04)
        self.tube((x0 + 2.4, cy + R * .9, cz), (x0 + 2.4, y1 + .5, cz), .16, 'steel', n=12)
        self.tube((x0 + 2.4, y1 + .4, cz), (x1 - 2, y1 + .4, cz), .08, 'steel', n=10)

    # ---- what several places share

    def shelves(self, s, sides):
        """Shelves of a shop on the walls of its box, full of goods."""
        r = self.r
        for side in sides:
            v = Side(self, s, side)
            v.box(v.t0, v.t1, 0, 3.2, .3, .36, 'wall', 0)
            n = max(2, round((v.t1 - v.t0) / 1.25))
            for i in range(n + 1):
                t = v.t0 + (v.t1 - v.t0) * i / n
                v.box(t - .025, t + .025, 0, 2.9, -.1, .3, 'dark', 0)
            for y in (.12, .62, 1.12, 1.62, 2.12, 2.55):
                v.box(v.t0, v.t1, y - .03, y, -.1, .3, 'steel', 0)
                t = v.t0 + .1
                while t < v.t1 - .25:
                    d, h, c = r.uniform(.12, .42), r.uniform(.12, .4), r.random()
                    if c < .6:
                        v.box(t, t + d, y, y + h, r.uniform(-.06, .02), .24, r.choice(['orange', 'teal', 'pale', 'white', 'dark', 'steel', 'wall']), .012)
                    elif c < .85:
                        v.tube((t + .08, y, .08), (t + .08, y + h, .08), .07, r.choice(['brass', 'steel', 'teal', 'orange', 'white']), n=10)
                    t += d + r.uniform(.03, .15)

    def bay_paint(self, x0, z0, x1, z1, w=.12):
        """A yellow and black line on the floor round a working spot."""
        for a, b, c, d in ((x0, z0, x1, z0 + w), (x0, z1 - w, x1, z1), (x0, z0 + w, x0 + w, z1 - w), (x1 - w, z0 + w, x1, z1 - w)):
            self.box((a, 0, b), (c, .003, d), 'hazard', 0)

    def work_lamp(self, x, z, s):
        """A work light on a stand, turned to +x (s 1) or -x (s -1)."""
        self.tube((x, 0, z), (x, 2.2, z), .03, 'steel', n=10)
        self.tube((x, 0, z), (x, .04, z), .3, 'dark', n=18)
        self.obox((x + s * .1, 2.25, z), (.5, .3, .12), 'orange', ry=-.7 * s, cut=.03)
        self.obox((x + s * .16, 2.24, z + (-.06 if s > 0 else .06)), (.42, .22, .06), 'cold', ry=-.7 * s, cut=0)
        self.lamp((x + s * .8, 2.1, z), 0xdcebff, 12, 8)

    def furnish(self, things, pit=None, dens=20):
        """The things of the plan go to the room they stand in; then the specks that catch the light where people walk."""
        where = {q['name']: i for i, q in enumerate(self.rooms)}
        for t in things:
            c = [(t['box'][i] + t['box'][i + 3]) / 2 for i in range(3)]
            self.group = next(where[n] for n, q in self.plan.items() if n in where and all(q['box'][a] - .5 <= c[a] <= q['box'][a + 3] + .5 for a in (0, 2)))
            self.dens = dens
            self.thing(t)
        for n, q in self.plan.items():
            if n not in where:
                continue
            self.group = where[n]
            for x, y, z in grid(q['box'], 2.2, (1.15,), .5):
                if pit and pit[0] < x < pit[2] and pit[1] < z < pit[3]:
                    continue
                if any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in things):
                    continue
                self.probe((x, y, z))

    def t_vessel(self, b, face):
        """A pressure vessel on its skirt: rings, a gauge, a hatch, a ladder of rungs, lines out of its head."""
        x0, y0, z0, x1, y1, z1 = b
        cx, cz, R = (x0 + x1) / 2, (z0 + z1) / 2, min(x1 - x0, z1 - z0) / 2 - .12
        self.box((x0, y0, z0), (x1, y0 + .14, z1), 'dark', .03)
        self.tube((cx, y0 + .14, cz), (cx, y0 + .7, cz), R * .86, 'dark', n=28)
        self.tube((cx, y0 + .6, cz), (cx, y1 - .5, cz), R, 'pale', n=32)
        self.ball((cx, y1 - .5, cz), (R, .42, R), 'pale', 28)
        for y, m in ((y0 + .78, 'dark'), (y0 + 1.7, 'orange'), ((y0 + y1) / 2 + .5, 'dark'), (y1 - .62, 'dark')):
            self.tube((cx, y - .05, cz), (cx, y + .05, cz), R * 1.04, m, n=32)
        for s in (-1, 1):
            self.box((cx - .16, y0 + 1.15, cz + s * R * .9), (cx + .16, y0 + 1.5, cz + s * (R + .08)), 'dark', .03)
            self.box((cx - .11, y0 + 1.2, cz + s * (R + .08)), (cx + .11, y0 + 1.45, cz + s * (R + .09)), 'cyan', 0)
            self.tube((cx + .5, y0 + 1.32, cz + s * R * .75), (cx + .5, y0 + 1.32, cz + s * (R + .06)), .09, 'white', n=18)
            self.tube((cx - .55, y0 + .7, cz + s * R * .82), (cx - .55, y1 - .5, cz + s * R * .82), .035, 'brass', n=10, caps=False)
        for i in range(int((y1 - y0 - 1.4) / .3)):
            self.box((x0 + .02, y0 + .9 + i * .3, cz - .2), (x0 + .05, y0 + .93 + i * .3, cz + .2), 'steel', 0)
        for z in (cz - .2, cz + .2):
            self.box((x0 + .01, y0 + .3, z - .02), (x0 + .06, y1 - .5, z + .02), 'orange', 0)
        self.tube((cx, y1 - .2, cz), (cx, y1 + .3, cz), .14, 'steel', n=14)
        self.tube((cx + .4, y1 - .3, cz), (cx + .4, y1 + .3, cz), .07, 'orange', n=12)

    def t_cart(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0, y0 + .28, z0), (x1, y0 + .46, z1), 'orange', .04)
        self.box((x0 + .06, y0 + .46, z0 + .06), (x1 - .06, y0 + .49, z1 - .06), 'rubber', 0)
        for x in (x0 + .5, x1 - .5):
            for z in (z0 + .12, z1 - .12):
                self.tube((x, y0 + .2, z - .1), (x, y0 + .2, z + .1), .2, 'rubber', n=14)
        self.case(x0 + .3, y0 + .49, z0 + .3, x0 + 1.6, y0 + 1.3, z1 - 1.6)
        self.case(x0 + 1.8, y0 + .49, z0 + .4, x1 - .3, y0 + 1.15, z1 - 1.2)
        self.box((x0 + .3, y0 + .46, z1 - .35), (x1 - .3, y0 + 1.45, z1 - .25), 'dark', .03)

    def t_booth(self, b, face):
        """The dock master's booth: a glazed cabin with a lit desk, its front to -x."""
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0, y0, z0), (x1, y0 + 1.0, z1), 'wall', .05)
        self.box((x0 - .15, y1 - .35, z0 - .15), (x1, y1, z1 + .15), 'dark', .05)
        self.box((x1 - .3, y0 + 1, z0), (x1, y1 - .35, z1), 'wall', 0)
        self.box((x0 + .5, y1 - .4, z0 + .5), (x1 - .5, y1 - .36, z1 - .5), 'cold', 0)
        for i in range(5):
            z = z0 + .06 + (z1 - z0 - .12) * i / 4
            self.box((x0, y0 + 1, z - .06), (x0 + .12, y1 - .35, z + .06), 'dark', .01)
        for z in (z0, z1 - .12):
            self.box((x0 + 1.9, y0 + 1, z), (x0 + 2.0, y1 - .35, z + .12), 'dark', .01)
        self.box((x0 + .3, y0 + 1, z0 + .4), (x0 + 1.0, y0 + 1.06, z1 - .4), 'steel', .01)
        for i in range(4):
            z = z0 + 1 + i * 1.1
            self.box((x0 + .75, y0 + 1.12, z), (x0 + .8, y0 + 1.55, z + .8), 'cyan', 0)
        self.box((x0 - .02, y0 + .5, z0 + .2), (x0 + .02, y0 + .6, z1 - .2), 'amber', 0)
        self.lamp(((x0 + x1) / 2 - 1, y1 - .7, (z0 + z1) / 2), 0xdcebff, 8, 9)

    # ---- the station's things

    def t_table(self, b, face):
        """A round table on one leg, three stools, what people left on it."""
        x0, y0, z0, x1, y1, z1 = b
        cx, cz, r = (x0 + x1) / 2, (z0 + z1) / 2, self.r
        self.tube((cx, y1 - .045, cz), (cx, y1, cz), .46, 'pale', n=26)
        self.tube((cx, y1 - .075, cz), (cx, y1 - .045, cz), .43, 'dark', n=26)
        self.tube((cx, y0, cz), (cx, y1 - .07, cz), .045, 'steel', n=12, caps=False)
        self.tube((cx, y0, cz), (cx, y0 + .035, cz), .27, 'dark', n=22, r2=.22)
        a0 = r.uniform(0, 6.28)
        for i in range(3):
            a = a0 + math.tau * i / 3
            x, z = cx + math.cos(a) * .64, cz + math.sin(a) * .64
            self.tube((x, y0, z), (x, y0 + .03, z), .17, 'dark', n=16)
            self.tube((x, y0, z), (x, y0 + .66, z), .03, 'steel', n=10, caps=False)
            self.tube((x, y0 + .66, z), (x, y0 + .74, z), .185, 'cloth', n=18)
            self.tube((x, y0 + .64, z), (x, y0 + .67, z), .175, 'dark', n=18)
        for _ in range(r.randint(2, 4)):
            a, d = r.uniform(0, 6.28), r.uniform(.08, .32)
            x, z = cx + math.cos(a) * d, cz + math.sin(a) * d
            if r.random() < .6:
                self.tube((x, y1, z), (x, y1 + .1, z), .035, r.choice(['orange', 'white', 'teal']), n=12, r2=.042)
            else:
                self.box((x - .1, y1, z - .07), (x + .1, y1 + .018, z + .07), r.choice(['dark', 'steel', 'orange']), .006)

    def t_bunks(self, b, face):
        """Two tiers of sleeping capsules: a rounded mouth, a mattress, a reading light; some have the blind down."""
        w = self.front(b, face)
        y0, y1, D, r = b[1], b[4], w.D, self.r
        n = max(1, round((w.t1 - w.t0) / 2.2))
        H = (y1 - y0 - .12) / 2
        w.box(w.t0, w.t1, y0, y0 + .12, .08, D, 'dark', .01)
        w.box(w.t0, w.t1, y0, y1 + .5, D - .06, D, 'dark', 0)
        for tier in range(2):
            u, v = y0 + .12 + tier * H, y0 + .12 + (tier + 1) * H
            for i in range(n):
                a, c = w.t0 + (w.t1 - w.t0) * i / n + .02, w.t0 + (w.t1 - w.t0) * (i + 1) / n - .02
                # The mouth's frame: a pale shell with thick rounded edges.
                w.box(a, c, u, u + .16, 0, D, 'pale', .05)
                w.box(a, c, v - .1, v, 0, D, 'pale', .04)
                w.box(a, a + .12, u, v, 0, D, 'pale', .05)
                w.box(c - .26, c, u, v, 0, D, 'pale', .05)
                for s, t in ((1, a + .12), (-1, c - .26)):
                    for q, e in ((1, u + .16), (-1, v - .1)):
                        z = {'z': dict(rz=s * q * math.pi / 4), 'x': dict(rx=-s * q * math.pi / 4)}[w.s[1]]
                        self.obox(w.p(t, e, D / 2), (.17, .17, D - .04) if 'z' in w.s else (D - .04, .17, .17), 'pale', cut=.0, **z)
                # The button plate, the number's lamp.
                w.box(c - .2, c - .06, u + .42, u + .66, -.012, .02, 'dark', .01)
                w.box(c - .17, c - .09, u + .55, u + .62, -.018, 0, 'cyan', 0)
                if r.random() < .34:
                    k = 9
                    for j in range(k):
                        e = u + .17 + (v - u - .29) * j / k
                        w.box(a + .13, c - .27, e, e + (v - u - .29) / k - .008, .06, .1, 'teal', .012)
                    w.box(c - .17, c - .09, u + .46, u + .5, -.018, 0, 'amber', 0)
                    continue
                w.box(a + .1, c - .24, u + .14, v - .08, D - .1, D - .06, 'wall', 0)
                w.box(a + .14, c - .3, u + .16, u + .3, .1, D - .1, 'linen', .05)
                w.box(a + .5, c - .32, u + .27, u + .345, .08, D - .14, r.choice(['blanket', 'cloth', 'blanket']), .035)
                w.box(a + .17, a + .47, u + .29, u + .42, .22, D - .22, 'linen', .06)
                w.box(a + .2, a + .8, v - .15, v - .13, D - .16, D - .12, 'warm', 0)
                w.box(a + .9, a + 1.4, u + .62, u + .86, D - .125, D - .1, 'black', .01)
                w.box(a + .92, a + 1.38, u + .64, u + .84, D - .13, D - .124, 'cyan' if r.random() < .4 else 'dark', 0)
        # Ladders between the capsules, the cornice with its line of light.
        for i in range(n):
            t = w.t0 + (w.t1 - w.t0) * (i + 1) / n - .15
            for s in (-.17, .17):
                w.tube((t + s, y0 + .1, -.05), (t + s, y0 + .12 + H + .7, -.05), .014, 'steel', n=8)
            for j in range(5):
                w.tube((t - .17, y0 + .35 + j * .3, -.05), (t + .17, y0 + .35 + j * .3, -.05), .012, 'steel', n=6, caps=False)
        w.box(w.t0, w.t1, y1, y1 + .12, -.06, D, 'dark', .02)
        w.box(w.t0 + .1, w.t1 - .1, y1 - .012, y1, -.045, -.02, 'warm', 0)

    def t_cabinets(self, b, face):
        """Tall lockers side by side."""
        w = self.front(b, face)
        y0, y1, D, r = b[1], b[4], w.D, self.r
        n = max(2, round((w.t1 - w.t0) / .62))
        w.box(w.t0, w.t1, y0, y0 + .1, .06, D, 'dark', 0)
        for i in range(n):
            a, c = w.t0 + (w.t1 - w.t0) * i / n, w.t0 + (w.t1 - w.t0) * (i + 1) / n
            w.box(a + .006, c - .006, y0 + .1, y1, .03, D, 'dark', .01)
            w.box(a + .02, c - .02, y0 + .12, y1 - .02, 0, .05, r.choice(['pale', 'pale', 'wall', 'teal', 'orange']), .015)
            for j in range(4):
                w.box(a + .14, c - .14, y1 - .26 - j * .05, y1 - .245 - j * .05, -.006, .01, 'black', 0)
            w.box(c - .11, c - .08, y0 + 1.0, y0 + 1.2, -.025, .01, 'steel', .006)
            w.box(a + .07, a + .12, y1 - .13, y1 - .1, -.006, .01, r.choice(['cyan', 'amber', 'cyan', 'red']), 0)

    def t_workbench(self, b, face):
        """A long bench: a steel top on drawers, a board of tools over it, a lamp along it."""
        w = self.front(b, face)
        y0, y1, a, c, D, r = b[1], b[4], w.t0, w.t1, w.D, self.r
        w.box(a, c, y0 + .86, y0 + .94, 0, D, 'steel', .015)
        n = max(3, round((c - a) / 1.1))
        for i in range(n):
            s, e = a + (c - a) * i / n, a + (c - a) * (i + 1) / n
            if i % 3 == 2:
                w.box(s + .04, s + .1, y0, y0 + .86, .06, .14, 'dark', .01)
                w.box(e - .1, e - .04, y0, y0 + .86, .06, .14, 'dark', .01)
                p, q = w.p(s + .2, y0, .2), w.p(e - .2, y0 + .5, D - .1)
                self.case(*map(min, p, q), *map(max, p, q))
                continue
            w.box(s + .02, e - .02, y0 + .06, y0 + .86, .08, D, 'wall', .02)
            k = r.randint(3, 5)
            for j in range(k):
                u = y0 + .12 + .7 * j / k
                w.box(s + .05, e - .05, u, u + .7 / k - .02, .05, .1, r.choice(['orange', 'pale', 'orange', 'dark']), .012)
                w.box((s + e) / 2 - .16, (s + e) / 2 + .16, u + .7 / k - .07, u + .7 / k - .045, .03, .06, 'steel', .005)
        # The board and its tools.
        w.box(a, c, y0 + 1.1, y1, D - .1, D - .04, 'dark', .01)
        t = a + .15
        while t < c - .4:
            k, u = r.random(), y0 + r.uniform(1.75, 2.0)
            if k < .35:
                L = r.uniform(.25, .5)
                w.tube((t + .05, u, D - .13), (t + .05, u - L, D - .13), .016, 'steel', n=8)
                w.tube((t + .05, u - L, D - .13), (t + .05, u - L - .1, D - .13), .03, r.choice(['orange', 'teal', 'rubber']), n=10)
                t += .15
            elif k < .6:
                w.tube((t + .14, u - .1, D - .16), (t + .14, u - .1, D - .1), .13, 'steel', n=18)
                w.tube((t + .14, u - .1, D - .165), (t + .14, u - .1, D - .1), .08, 'dark', n=16)
                t += .34
            else:
                e = r.uniform(.2, .42)
                w.box(t, t + e, u - r.uniform(.2, .5), u, D - .22, D - .1, r.choice(['orange', 'teal', 'pale', 'steel']), .02)
                t += e + .08
        w.box(a + .1, c - .1, y1 - .06, y1, D - .45, D - .36, 'dark', .01)
        w.box(a + .15, c - .15, y1 - .075, y1 - .06, D - .44, D - .37, 'cold', 0)
        # On the top: a vice, boxes, a screen.
        t = a + .4
        while t < c - .6:
            k = r.random()
            if k < .3:
                w.box(t, t + .22, y0 + .94, y0 + 1.1, .12, .4, 'orange', .03)
                w.box(t + .02, t + .2, y0 + 1.04, y0 + 1.16, .1, .16, 'steel', .01)
                w.tube((t - .1, y0 + 1.0, .1), (t + .32, y0 + 1.0, .1), .012, 'steel', n=8)
            elif k < .6:
                w.box(t, t + .4, y0 + .94, y0 + r.uniform(1.04, 1.2), .25, .55, r.choice(['pale', 'dark', 'teal']), .02)
            else:
                w.tube((t + .1, y0 + .94, .4), (t + .1, y0 + 1.16, .4), .07, r.choice(['brass', 'white', 'steel']), n=12)
            t += r.uniform(.6, 1.1)

    def t_stand(self, b, face):
        """A ship's engine on a cradle, its covers off."""
        x0, y0, z0, x1, y1, z1 = b
        cy, cz, L, r = y0 + 1.5, (z0 + z1) / 2, x1 - x0, self.r
        R = min((z1 - z0) / 2 - .35, y1 - cy - .05, .95)
        for a, e, k, m in ((.1, .34, .72, 'dark'), (.34, .5, .96, 'pale'), (.66, .9, .9, 'pale')):
            self.tube((x0 + L * a, cy, cz), (x0 + L * e, cy, cz), R * k, m, n=32)
        self.tube((x0 + L * .5, cy, cz), (x0 + L * .66, cy, cz), R * .66, 'steel', n=28, caps=False)
        # Its mouth towards the door: the blades round the hub, the lip, a thin glow deep behind them.
        X = x0 + L * .9
        self.tube((X, cy, cz), (X + .02, cy, cz), R * .9, 'dark', n=32)
        self.tube((X + .02, cy, cz), (X + .03, cy, cz), R * .5, 'furnace', n=24)
        self.tube((X, cy, cz), (X + .3, cy, cz), R * .98, 'pale', n=32, caps=False)
        for i in range(22):
            t = math.tau * i / 22
            self.obox((X + .13, cy + math.sin(t) * R * .6, cz + math.cos(t) * R * .6), (.03, R * .66, .17), 'steel', rx=math.pi / 2 - t, cut=0)
        self.tube((X + .02, cy, cz), (X + .22, cy, cz), R * .3, 'dark', n=24)
        self.ball((X + .22, cy, cz), (.2, R * .27, R * .27), 'orange', 20)
        for a in (.34, .42, .5, .66, .78, .9):
            self.tube((x0 + L * a - .03, cy, cz), (x0 + L * a + .03, cy, cz), R * 1.02, 'orange' if a in (.42,) else 'dark', n=32)
        for i in range(10):
            t = math.tau * i / 10
            p = (cy + math.sin(t) * R * .8, cz + math.cos(t) * R * .8)
            self.tube((x0 + L * .48, *p), (x0 + L * .68, *p), r.choice([.025, .04, .055]), r.choice(['brass', 'steel', 'teal', 'orange']), n=8, caps=False)
        for a in (.24, .8):
            x = x0 + L * a
            self.box((x - .12, y0, cz - R - .25), (x + .12, y0 + .16, cz + R + .25), 'orange', .03)
            for s in (-1, 1):
                self.obox((x, y0 + .62, cz + s * R * .86), (.16, 1.15, .14), 'orange', rx=s * .32, cut=.02)
            self.box((x - .1, cy - R * 1.02, cz - R * .55), (x + .1, cy - R * .8, cz + R * .55), 'rubber', .02)
        self.box((x0 + L * .2, y0 + .02, cz - .1), (x0 + L * .84, y0 + .14, cz + .1), 'orange', .02)
        # The taken cover on the floor, a tray with parts.
        self.box((x0 + .3, y0, z1 - .34), (x0 + 1.6, y0 + .07, z1 - .02), 'pale', .03)
        self.box((x1 - 1.5, y0 + .5, z0), (x1 - .5, y0 + .56, z0 + .4), 'steel', .01)
        for x in (x1 - 1.45, x1 - .55):
            self.box((x - .025, y0, z0 + .16), (x + .025, y0 + .5, z0 + .24), 'dark', .005)
        for i in range(4):
            self.tube((x1 - 1.35 + i * .23, y0 + .56, z0 + .2), (x1 - 1.35 + i * .23, y0 + r.uniform(.62, .74), z0 + .2), .06, r.choice(['brass', 'steel', 'orange']), n=12)

    def t_sorter(self, b, face):
        """The head of a belt: a housing the cases run into, its lamps and a screen."""
        x0, y0, z0, x1, y1, z1 = b
        w = self.front(b, face)
        w.box(w.t0, w.t1, y0, y1, .04, w.D, 'wall', .06)
        w.box(w.t0 - .03, w.t1 + .03, y1 - .3, y1 + .06, 0, w.D, 'dark', .05)
        w.box(w.t0 + .1, w.t1 - .1, y1 - .36, y1 - .3, .0, .06, 'amber', 0)
        w.box(w.t0 + .3, w.t1 - .3, y0 + 1.3, y0 + 1.75, .0, .06, 'black', .01)
        self.screen(w, w.t0 + .34, w.t1 - .34, y0 + 1.34, y0 + 1.71, -.004)
        w.box(w.t0 + .2, w.t1 - .2, y0 + .2, y0 + 1.0, .0, .08, 'orange', .03)
        self.strips((x0 + .1, y0 + .72, z1 - .02), (x1 - .1, y0 + 1.7, z1 + .02))
        self.box((x0, y0 + 1.7, z1 - .1), (x1, y0 + 1.85, z1 + .1), 'hazard', .01)

    def strips(self, a, b, w=.14):
        """A curtain of rubber strips over a hatch, thin along x or z."""
        alongx = b[0] - a[0] > b[2] - a[2]
        i = 0 if alongx else 2
        n = max(2, round((b[i] - a[i]) / w))
        for j in range(n):
            p, q = list(a), list(b)
            p[i], q[i] = a[i] + (b[i] - a[i]) * j / n + .004, a[i] + (b[i] - a[i]) * (j + 1) / n - .004
            k = 2 - i
            e = .012 * (j % 2)
            p[k], q[k] = p[k] + e, q[k] + e
            self.box(p, q, 'rubber', 0)

    def t_belt(self, b, face):
        """A belt at the hip's height, along z: side beams, legs, rollers' lamps."""
        x0, y0, z0, x1, y1, z1 = b
        t = y0 + .72
        self.box((x0 + .16, t - .06, z0), (x1 - .16, t, z1 + .6), 'rubber', 0)
        self.box((x0 + .16, t - .3, z0), (x1 - .16, t - .26, z1 + .6), 'rubber', 0)
        for x in (x0 + .06, x1 - .16):
            self.box((x, t - .34, z0), (x + .1, t + .05, z1 + .6), 'orange', .02)
        n = max(2, round((z1 - z0) / 1.4))
        for i in range(n + 1):
            z = z0 + .15 + (z1 - z0 - .3) * i / n
            for x in (x0 + .1, x1 - .2):
                self.box((x, y0, z - .05), (x + .1, t - .3, z + .05), 'dark', .01)
            self.box((x0 + .1, y0 + .2, z - .03), (x1 - .1, y0 + .26, z + .03), 'dark', .005)
        self.box((x1 - .062, t - .2, z0 + .1), (x1 - .054, t - .16, z1 - .1), 'amber', 0)

    def t_silos(self, b, face):
        """A battery of standing tanks with a ladder, a walk on top and lamps."""
        w = self.front(b, face)
        y0, y1, D, r = b[1], b[4], w.D, self.r
        W = w.t1 - w.t0
        n = max(1, round(W / (D + .1)))
        R = min(W / n, D) / 2 - .16
        w.box(w.t0, w.t1, y0, y0 + .5, .04, D, 'dark', .04)
        w.box(w.t0 + .3, w.t1 - .3, y0 + .3, y0 + .36, .02, .06, 'amber', 0)
        for i in range(n):
            t = w.t0 + W * (i + .5) / n
            P = lambda y: w.p(t, y, D / 2)
            self.tube(P(y0 + .5), P(y1 - 1.0), R, 'pale', n=30, caps=False, dens=8)
            self.tube(P(y1 - 1.0), P(y1 - .45), R, 'pale', n=30, r2=R * .45, dens=8)
            for y, m in ((y0 + .9, 'dark'), (y0 + (y1 - y0) * .42, 'orange' if i % 2 == 0 else 'dark'), (y1 - 1.25, 'dark')):
                self.tube(P(y), P(y + .22), R * 1.03, m, n=30, dens=8)
            self.tube(P(y1 - .5), P(y1), .14, 'steel', n=12)
            u = t + R + .05
            for d in (D * .3, D * .7):
                w.tube((u, y0 + .4, d), (u, y1 - .4, d), .07, r.choice(['steel', 'brass', 'teal']), n=10)
            for s in (-.2, .2):
                w.box(t + s - .02, t + s + .02, y0 + .5, y1 - .2, .02, .06, 'steel', 0)
            for j in range(int((y1 - y0 - 1) / .32)):
                w.box(t - .2, t + .2, y0 + .7 + j * .32, y0 + .73 + j * .32, .025, .055, 'steel', 0)
        w.box(w.t0, w.t1, y1 - .34, y1 - .28, .05, .9, 'grate', 0)
        w.tube((w.t0, y1 + .7, .06), (w.t1, y1 + .7, .06), .025, 'brass', n=8)
        for i in range(2 * n + 1):
            t = w.t0 + .04 + (W - .08) * i / (2 * n)
            w.box(t - .02, t + .02, y1 - .3, y1 + .7, .04, .08, 'dark', 0)
        w.tube((w.t0 + .2, y1 - .02, D * .5), (w.t1 - .2, y1 - .02, D * .5), .1, 'steel', n=12)
        w.box(w.t0 + W * .5 - .7, w.t0 + W * .5 + .7, y1 - .42, y1 - .36, -.25, -.1, 'cold', 0)
        self.lamp(w.p(w.t0 + W / 2, y1 - .8, -.8), 0xdcebff, 18, 12)

    def t_rack(self, b, face):
        """A steel frame two storeys high, filled with cases, bottles and cabinets, lamps under its decks."""
        w = self.front(b, face)
        y0, y1, D, r = b[1], b[4], w.D, self.r
        W = w.t1 - w.t0
        n = max(1, round(W / 3.1))
        H = (y1 - y0) / 2
        for i in range(n + 1):
            t = w.t0 + .12 + (W - .24) * i / n
            for d in (.12, D - .12):
                w.box(t - .1, t + .1, y0, y1, d - .1, d + .1, 'dark', .02)
            w.box(t - .16, t + .16, y0, y0 + .06, 0, D, 'dark', .01)
        for lvl in (1, 2):
            y = y0 + lvl * H
            w.box(w.t0, w.t1, y - .2, y, 0, .14, 'orange' if lvl == 2 else 'dark', .02)
            w.box(w.t0, w.t1, y - .2, y, D - .14, D, 'dark', .02)
            w.box(w.t0, w.t1, y - .04, y, .1, D - .1, 'grate', 0)
            for i in range(n):
                t = w.t0 + W * (i + .5) / n
                w.box(t - .55, t + .55, y - .27, y - .2, .25, .4, 'warm' if (i + lvl) % 2 else 'cold', 0)
        w.box(w.t0, w.t1, y0 + .03, y0 + .05, .1, D - .1, 'grate', 0)
        w.tube((w.t0, y1 + 1.0, .08), (w.t1, y1 + 1.0, .08), .025, 'brass', n=8)
        for i in range(2 * n + 1):
            t = w.t0 + .05 + (W - .1) * i / (2 * n)
            w.box(t - .02, t + .02, y1, y1 + 1.0, .06, .1, 'dark', 0)
        for lvl in range(2):
            for i in range(n):
                a, c, y = w.t0 + W * i / n + .3, w.t0 + W * (i + 1) / n - .3, y0 + lvl * H + .05
                k = r.random()
                if k < .4:
                    t = a
                    while t < c - .5:
                        e = min(c - t, r.uniform(.8, 1.4))
                        q = y
                        while q < y + H - 1.2 and (q == y or r.random() < .7):
                            h = r.uniform(.6, .95)
                            p0, p1 = w.p(t + .03, q, .35), w.p(t + e - .03, q + h, D - .3)
                            self.case(*map(min, p0, p1), *map(max, p0, p1))
                            q += h + .02
                        t += e
                elif k < .7:
                    m = max(2, int((c - a) / .52))
                    for j in range(m):
                        t = a + .26 + (c - a - .52) * j / max(1, m - 1)
                        for d in (.55, 1.1):
                            col = r.choice(['pale', 'orange', 'teal', 'steel'])
                            w.tube((t, y, d), (t, y + 1.7, d), .2, col, n=14)
                            w.tube((t, y + 1.7, d), (t, y + 1.86, d), .2, col, n=14, r2=.08)
                            w.tube((t, y + 1.86, d), (t, y + 1.98, d), .05, 'brass', n=8)
                    w.box(a, c, y + 1.2, y + 1.26, .3, .36, 'steel', 0)
                else:
                    w.box(a, c, y, y + H - .6, .5, D - .2, 'wall', .04)
                    for j in range(3):
                        s, e = a + (c - a) * j / 3 + .04, a + (c - a) * (j + 1) / 3 - .04
                        w.box(s, e, y + .15, y + H - .75, .44, .52, r.choice(['pale', 'teal', 'wall']), .02)
                        w.box(s + .1, e - .1, y + H - 1.2, y + H - .95, .42, .45, 'black', 0)
                        w.box(s + .12, s + .2, y + H - 1.12, y + H - 1.04, .412, .42, r.choice(['cyan', 'amber', 'red']), 0)
        self.lamp(w.p(w.t0 + W / 2, y0 + H - .6, -.6), 0xffc98a, 16, 11)
