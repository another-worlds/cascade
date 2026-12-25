"""What the people's rooms of «Перевал» are made of (make_lobby.py and its
neighbours): thin walls with a lit slot and a leaning shoulder, a low ceiling
round the edge with a dark open middle, deep door frames, lit signs.

Two rooms share a wall there: no relief goes deeper than DEEP behind its face.
A thing that hangs on a wall (a switch, a note) is drawn by the place at the
face itself, so the panels stand flush with it.
"""
import math

import numpy as np

import kit as kitlib
from dress import Dress, Side

DEEP = .26            # the deepest relief of a shared wall, m
SLOT, LIP = 2.34, 2.46  # the lit slot over the panels, the foot of the shoulder
LOW, RING = 2.80, 1.5   # the low ceiling round the edge: its height and width

# Materials of these rooms alone: (linear colour, light in the bake).
OWN = {
    'slab': ((.112, .116, .122), 0), 'bay': ((.175, .178, .18), 0), 'line': ((.44, .44, .42), 0), 'upper': ((.105, .117, .132), 0), 'ora': ((.47, .150, .030), 0),
    'frost': ((.13, .58, .84), 9), 'signw': ((.70, .95, .80), 4), 'signo': ((1, .46, .13), 4), 'signg': ((.26, 1, .50), 4), 'signb': ((.30, .70, 1), 4),
    'duty': ((1, .40, .10), 6), 'dim': ((.40, .68, 1), 15), 'back': ((.26, .48, .78), 10), 'board': ((.33, .235, .155), 0), 'field': ((.30, .125, .026), 0),
    'grow': ((1, .44, .80), 15), 'seat': ((.27, .090, .030), 0), 'salad': ((.15, .33, .06), 0), 'stew': ((.46, .10, .028), 0), 'grain': ((.60, .40, .10), 0), 'white2': ((.62, .635, .63), 0),
    'mat': ((.020, .046, .078), 0), 'yell': ((.62, .33, .030), 0), 'red2': ((.42, .035, .022), 0),
    'scr': ((.030, .095, .135), 1), 'scr2': ((.075, .26, .34), 1), 'dull': ((.012, .014, .017), 0),
    'enam': ((.045, .135, .105), 0), 'film': ((.80, .17, .028), 0), 'heat': ((.33, .19, .12), 0), 'neon': ((1, .17, .045), 5), 'foam': ((.060, .064, .072), 0), 'pad': ((.052, .054, .058), 0),
}
PAINT = {'cold': (.62, .80, 1), 'plate': (.070, .074, .080), 'dark': (.040, .044, .052), 'wall': (.205, .220, .240), 'pale': (.46, .48, .49), 'steel': (.24, .25, .265), 'concrete': (.15, .152, .15)}
for name, (colour, glow) in OWN.items():
    if name not in kitlib.NAMES:
        kitlib.MATS[name] = (colour, .7 if name in ('slab', 'bay', 'line', 'board', 'field', 'dull', 'heat', 'pad') else .9 if name == 'foam' else .5, 0, glow)
        kitlib.NAMES.append(name)


class Hard(Dress):
    """A room of the kind. `room`: [x0, y0, z0, x1, top, z1]."""

    def __init__(self, name, seed, room, paint=None, glow=None):
        super().__init__(name, seed, [], {**PAINT, **(paint or {})}, glow=glow)
        self.B = room

    def side(self, s):
        return Side(self, self.B, s)

    def slant(self, w, t0, t1, a, b, thick, mat, cut=.012, dens=None, front=False):
        """A plate whose face runs from a to b, each (y, d); its body lies behind the face.
        front: only that face, for a slit painted on a plate: its thin sides would catch the light as white lines."""
        faces = 1 << {'-x': 0, '+x': 1, '-z': 4, '+z': 5}[w.s] if front else 63
        (y0, d0), (y1, d1) = a, b
        L = math.hypot(y1 - y0, d1 - d0)
        n = (-(d1 - d0) / L, (y1 - y0) / L)
        if n[1] < -1e-6 or abs(n[1]) < 1e-6 and n[0] < 0:
            n = (-n[0], -n[1])
        c = w.p((t0 + t1) / 2, (y0 + y1) / 2 + n[0] * thick / 2, (d0 + d1) / 2 + n[1] * thick / 2)
        q = math.atan2(d1 - d0, y1 - y0)
        if 'z' in w.s:
            self.obox(c, (t1 - t0, L, thick), mat, rx=q if w.s == '+z' else -q, cut=cut, dens=dens, faces=faces)
        else:
            self.obox(c, (thick, L, t1 - t0), mat, rz=-q if w.s == '+x' else q, cut=cut, dens=dens, faces=faces)

    def word(self, text, pos, facing, h, w, color='#e8e8e4', glow=0, yaw=0):
        """Letters the page writes on a finished face."""
        self.signs.append({'pos': [round(float(v), 3) for v in pos], 'facing': [float(v) for v in facing] if not isinstance(facing, str) else facing, 'h': h, 'w': w, 'text': text, 'color': color, **({'glow': glow} if glow else {}), **({'yaw': yaw} if yaw else {})})

    def lit(self, w, t, y, d, W, H, text, mat='signw', ink='#0c1116', h=None):
        """A lit plate with dark letters, its case behind it. d: the plate's face."""
        w.box(t - W / 2 - .05, t + W / 2 + .05, y - H / 2 - .05, y + H / 2 + .05, d + .012, d + .09, 'dark', .015)
        w.box(t - W / 2, t + W / 2, y - H / 2, y + H / 2, d, d + .02, mat, 0)
        if text:
            self.word(text, w.p(t, y, d - .005), w.inward(), h or H * .74, W * .94, ink)

    def bar(self, p, q, w, d, mat, cut=.01, dens=None):
        """A square bar from p to q, w and d thick."""
        t, L = kitlib.along(p, q)
        self._add(kitlib.BOX, mat, np.add(p, q) / 2, (w / 2, L / 2, d / 2), t, min(cut, min(w, d, L) * .4), 63, dens)

    def octa(self, cx, cz, hx, hz, c, y0, y1, mat, cut=0, dens=None):
        """A slab with its corners cut off by c."""
        self.box((cx - hx, y0, cz - hz + c), (cx + hx, y1, cz + hz - c), mat, cut, dens=dens)
        for s in (-1, 1):
            a, b = sorted((cz + s * (hz - c), cz + s * hz))
            self.box((cx - hx + c, y0, a), (cx + hx - c, y1, b), mat, cut, dens=dens)
            for u in (-1, 1):
                # The slanted edge: a hand lower than the slab, so that no two faces share a plane.
                # Stripes are drawn along x or z: on a slanted face they fall to pieces, it is plain yellow.
                k = c / math.sqrt(8)
                self.obox((cx + u * (hx - c / 2 - k / math.sqrt(2)), (y0 + y1) / 2 - .001, cz + s * (hz - c / 2 - k / math.sqrt(2))), (c * math.sqrt(2), y1 - y0 - .002, 2 * k), 'yell' if mat == 'hazard' else mat, ry=u * s * math.pi / 4, cut=0, dens=dens)

    def blade(self, p, d, L, w, mat='leaf', dens=None):
        """A leaf: two faces, from p along d."""
        t, _ = kitlib.along(p, np.add(p, d))
        self._add(kitlib.BOX, mat, np.add(p, np.multiply(d, L / 2)), (w / 2, L / 2, .002), t, 0, 48, dens)

    def cone(self, p, to, color, power, angle=120, soft=.85, reach=5.0):
        """The page's half of a lamp the bake has as a flat light: it falls on people and things, not on the walls."""
        d = np.subtract(to, p).astype(float)
        d /= np.linalg.norm(d)
        c = math.cos(math.radians(angle) / 2)
        self.lights.append([*[round(float(v), 2) for v in p], color, power, reach, *[round(float(v), 3) for v in d], round(c, 3), round(c + (1 - c) * soft, 3)])

    def loop(self, cx, cz, hx, hz, c, y0, y1, w, mat, cut=.0, dens=None):
        """A frame of eight bars lying flat: a rectangle hx by hz with its corners cut by c, the bars w wide."""
        for s in (-1, 1):
            a, b = sorted((cz + s * hz, cz + s * (hz - w)))
            self.box((cx - hx + c, y0, a), (cx + hx - c, y1, b), mat, cut, dens=dens)
            a, b = sorted((cx + s * hx, cx + s * (hx - w)))
            self.box((a, y0, cz - hz + c), (b, y1, cz + hz - c), mat, cut, dens=dens)
            for u in (-1, 1):
                k = w / 2 / math.sqrt(2)
                self.obox((cx + u * (hx - c / 2 - k), (y0 + y1) / 2 - .0005, cz + s * (hz - c / 2 - k)), (c * math.sqrt(2) + w * .82, y1 - y0 - .001, w), mat, ry=u * s * math.pi / 4, cut=cut, dens=dens)

    def channel(self, box, lamp, power=0, color=0xff8a2c, sides=None):
        """A grate in the floor over a lit channel. box: [x0, z0, x1, z1]."""
        x0, z0, x1, z1 = box
        self.box((x0, -.03, z0), (x1, .004, z1), 'grate', 0)
        for p, q in (((x0 - .03, -.05, z0 - .03), (x0, .008, z1 + .03)), ((x1, -.05, z0 - .03), (x1 + .03, .008, z1 + .03)), ((x0, -.05, z0 - .03), (x1, .008, z0)), ((x0, -.05, z1), (x1, .008, z1 + .03))):
            self.box(p, q, 'steel', .003)
        if x1 - x0 > z1 - z0:
            self.box((x0 + .05, -.20, (z0 + z1) / 2 - .02), (x1 - .05, -.18, (z0 + z1) / 2 + .02), lamp, 0)
        else:
            self.box(((x0 + x1) / 2 - .02, -.20, z0 + .05), ((x0 + x1) / 2 + .02, -.18, z1 - .05), lamp, 0)
        if power:
            self.area(((x0 + x1) / 2, .012, (z0 + z1) / 2), (0, 1, 0), (x1 - x0) * .8, (z1 - z0) * .95, color, power, 170)

    def lift(self, dy):
        """The room was built from its floor at 0: raise it to where it is. The last call before cull()."""
        for p in self.prims:
            p[5] = float(p[5]) + dy
        for P in self.sheets:
            P[..., 1] += dy
        for q in (*self.lights, *self.beams, *self.jets):
            q[1] = round(q[1] + dy, 2)
        for q in self.beams:
            q[4] = round(q[4] + dy, 2)
        self.spots = [((c[0], c[1] + dy, c[2]), *o) for c, *o in self.spots]
        self.areas = [((c[0], c[1] + dy, c[2]), *o) for c, *o in self.areas]
        for q in self.signs:
            q['pos'][1] = round(q['pos'][1] + dy, 3)
        for q in self.rooms:
            q['eyes'] = [[e[0], e[1] + dy, e[2]] for e in q['eyes']]

    # ---- walls

    def rib(self, w, t, half=.13, hazard=True, top=LIP):
        """A post of the frame: from the floor to the shoulder and along it to the low ceiling."""
        w.box(t - half, t + half, 0, top, -.075, .24, 'dark', .03)
        w.box(t - half * .42, t + half * .42, .5, top - .1, -.092, -.07, 'upper', .01)
        w.box(t - half - .03, t + half + .03, 0, .34, -.10, .24, 'dark', .02)
        if hazard:
            w.box(t - half - .032, t + half + .032, .06, .26, -.104, .0, 'hazard', 0)
        if top == LIP:
            self.slant(w, t - half, t + half, (LIP - .04, -.075), (LOW + .02, -.58), .14, 'dark', .02)

    def bay(self, w, t0, t1, kind='panel', lit=None, top=LIP, shoulder=True, low='upper', step=1.25):
        """One field between two posts. lit: the lamp in its slot (None: dark)."""
        r, W = self.r, t1 - t0
        w.box(t0, t1, 0, top + .04, DEEP, DEEP + .03, 'dark', 0)
        w.box(t0, t1, 0, .14, .06, .2, 'dark', .01)
        n = max(1, round(W / step))
        if kind != 'tall':
            for i in range(n):
                a, b = t0 + W * i / n + .008, t0 + W * (i + 1) / n - .008
                w.box(a, b, .15, .955, .0, .2, low, .035)
                if W / n > .7:
                    w.box(a + .1, b - .1, .25, .3, -.008, .01, 'dark', .004)
            w.box(t0, t1, .965, 1.045, -.03, .22, 'ora', .014)
            w.box(t0, t1, 1.045, 1.07, .03, .22, 'dark', 0)
        y0, y1 = 1.07, SLOT - .08
        getattr(self, 'b_' + kind)(w, t0, t1, y0 if kind != 'tall' else .15, y1, n)
        # The slot over it: a recess, a lip with the lamp under it.
        w.box(t0, t1, SLOT - .08, SLOT + .04, .07, .22, 'dark', 0)
        w.box(t0, t1, SLOT + .02, top, -.13, .22, 'dark', .02)
        if lit:
            w.box(t0 + .12, t1 - .12, SLOT - .016, SLOT + .024, -.105, -.065, lit, 0)
        if shoulder:
            for i in range(n):
                a, b = t0 + W * i / n + .008, t0 + W * (i + 1) / n - .008
                self.slant(w, a, b, (top, -.11), (LOW, -.52), .05, 'upper', .02)
                if i % 2 == 0 and b - a > .8:
                    # A short row of slots in it.
                    for j in range(4):
                        q = a + .18 + j * .075
                        self.slant(w, q, q + .035, (top + .09, -.21), (LOW - .1, -.394), .012, 'black', 0)

    def b_panel(self, w, t0, t1, y0, y1, n):
        r, W = self.r, t1 - t0
        for i in range(n):
            a, b = t0 + W * i / n + .008, t0 + W * (i + 1) / n - .008
            w.box(a, b, y0, y1, .004, .2, 'wall' if r.random() < .72 else 'upper', .03)
            if b - a > .75:
                q = r.random()
                if q < .4:
                    w.box(a + .09, a + .33, y1 - .2, y1 - .08, -.006, .02, 'dark', .006)
                    w.box(a + .12, a + .16, y1 - .155, y1 - .125, -.012, .0, r.choice(['cyan', 'amber']), 0)
                elif q < .7:
                    for j in range(5):
                        w.box(b - .42, b - .1, y0 + .1 + j * .04, y0 + .12 + j * .04, -.002, .012, 'black', 0)

    def b_plain(self, w, t0, t1, y0, y1, n):
        w.box(t0 + .008, t1 - .008, y0, y1, .004, .2, 'wall', .03)

    def b_pipes(self, w, t0, t1, y0, y1, n):
        r = self.r
        w.box(t0, t1, y0, y1, DEEP - .04, DEEP, 'upper', 0)
        y = y0 + .05
        while y < y1 - .1:
            rr = r.choice([.028, .04, .055, .07])
            if y + 2 * rr > y1:
                break
            w.tube((t0 - .1, y + rr, .13), (t1 + .1, y + rr, .13), rr, r.choice(['steel', 'pale', 'ora', 'steel', 'brass']), n=10, caps=False)
            for q in (.2, .8):
                t = t0 + (t1 - t0) * q
                w.tube((t - .03, y + rr, .13), (t + .03, y + rr, .13), rr * 1.25, 'dark', n=10)
            y += 2 * rr + r.uniform(.035, .10)
        for q in (t0 + .03, t1 - .07):
            w.box(q, q + .04, y0, y1, .02, DEEP, 'dark', .008)
        t = (t0 + t1) / 2 + r.uniform(-.2, .2)
        w.tube((t, y0 + .45, .13), (t, y0 + .45, -.02), .014, 'steel', n=6)
        w.tube((t, y0 + .45, -.045), (t, y0 + .45, -.02), .105, 'ora', n=16)
        w.tube((t, y0 + .45, -.05), (t, y0 + .45, -.015), .03, 'dark', n=8)

    def b_vent(self, w, t0, t1, y0, y1, n, back='black'):
        w.box(t0 + .008, t1 - .008, y0, y0 + .12, .004, .2, 'wall', .02)
        w.box(t0 + .008, t1 - .008, y1 - .12, y1, .004, .2, 'wall', .02)
        for a in (t0 + .008, t1 - .128):
            w.box(a, a + .12, y0 + .12, y1 - .12, .004, .2, 'wall', .02)
        a, b, c, d = t0 + .13, t1 - .13, y0 + .12, y1 - .12
        w.box(a, b, c, d, .19, .2, back, 0)
        m = max(3, int((d - c) / .085))
        for i in range(m):
            y = c + (i + .5) * (d - c) / m
            self.slant(w, a, b, (y - .035, .03), (y + .035, .10), .008, 'steel', 0)

    def b_cabinet(self, w, t0, t1, y0, y1, n):
        """Switch cabinets: two doors one over the other, louvres, hinges, a lever, a row of small lamps."""
        r, W = self.r, t1 - t0
        n = max(1, round(W / .7))
        for i in range(n):
            a, b = t0 + W * i / n + .012, t0 + W * (i + 1) / n - .012
            m, body = y0 + (y1 - y0) * .42, r.choice(['upper', 'wall', 'upper'])
            for q0, q1 in ((y0 + .01, m - .008), (m + .008, y1 - .03)):
                w.box(a, b, q0, q1, -.012, .2, body, .022)
                for y in (q0 + .05, q1 - .13):
                    w.box(a - .004, a + .02, y, y + .08, -.026, .0, 'steel', .005)
            for q in range(5):
                y = y0 + .11 + q * .05
                self.slant(w, a + .09, b - .15, (y, -.014), (y + .03, -.032), .006, 'dark', 0)
            w.box(b - .105, b - .045, m + .06, m + .34, -.020, .0, 'black', .005)
            w.box(b - .087, b - .063, m + .12, m + .31, -.065, -.012, 'ora', .008)
            w.box(a + .08, b - .17, y1 - .26, y1 - .12, -.020, .0, 'black', .006)
            for q in range(r.randint(2, 4)):
                w.box(a + .11 + q * .06, a + .137 + q * .06, y1 - .205, y1 - .175, -.026, -.01, r.choice(['cyan', 'amber', 'cyan', 'green']), 0)
            w.box(a + .08, a + .2, m + .07, m + .15, -.017, .0, r.choice(['hazard', 'line', 'hazard']), 0)

    def b_tall(self, w, t0, t1, y0, y1, n):
        """Pipes from the floor to the slot."""
        r = self.r
        w.box(t0, t1, y0 - .15, y1, DEEP - .04, DEEP, 'upper', 0)
        t = t0 + .06
        while t < t1 - .08:
            rr = r.choice([.04, .055, .075, .09])
            if t + 2 * rr > t1:
                break
            w.tube((t + rr, 0, .13), (t + rr, y1 + .1, .13), rr, r.choice(['steel', 'pale', 'steel', 'ora', 'brass']), n=12, caps=False)
            for y in (.3, 1.25, 2.05):
                w.tube((t + rr, y - .03, .13), (t + rr, y + .03, .13), rr * 1.22, 'dark', n=12)
            t += 2 * rr + r.uniform(.03, .09)

    def flat(self, w, a, b, rail=True, top=LOW + .02):
        """A plain piece of wall up to the low ceiling: a switch or a radio of the place hangs on it."""
        w.box(a, b, 0, .14, .03, .24, 'dark', 0)
        w.box(a, b, .15, .955, .004, .24, 'upper', .02)
        if rail:
            w.box(a, b, .965, 1.045, -.02, .2, 'ora', .012)
        w.box(a, b, 1.055, 2.32, .004, .24, 'wall', .02)
        w.box(a, b, 2.335, top, .004, .24, 'upper', .02)

    def back(self, w, a, b, y0=-.05, y1=LOW + .1, d=.31):
        """Behind the linings of a wall: in a slit between two panels one sees the dark, not the next room."""
        w.box(a, b, y0, y1, d, d + .02, 'dark', 0, dens=.5)

    def niche(self, w, a, b, colour):
        """Where a terminal of the place stands: a dark recess, a line of light on each side, a beam over it."""
        w.box(a, b, 0, 2.62, .16, .24, 'dark', 0)
        for t in (a + .035, b - .075):
            w.box(t, t + .04, .3, 2.45, .06, .10, colour, 0)
        for t0, t1 in ((a, a + .03), (b - .03, b)):
            w.box(t0, t1, 0, 2.6, -.05, .2, 'upper', .008)
        self.head(w, a, b, 2.58, .46, 'cold' if colour == 'cyan' else 'warm')

    def head(self, w, t0, t1, y=SLOT, out=.30, lamp='warm', dark='dark'):
        """What closes the wall over a door or a niche: a deep beam from y to the low ceiling, a lamp under it."""
        w.box(t0, t1, y, LOW + .02, -out, .24, dark, .03)
        if lamp:
            w.box(t0 + .3, t1 - .3, y - .034, y + .01, -out + .06, -out + .11, lamp, 0)

    def doorway(self, w, a, b, text=None, plate='signw', lamp='cold', frame='ora', out=.30, deep=.6, trim=(1, 1)):
        """The frame of an opening a…b, 2.3 m high: jambs, a beam with a lamp under it, the sign, a duty lamp, a sill through the wall.
        `trim`: whether a dark strip goes along the jamb at a and at b (a switch of the place may hang close to it)."""
        if deep:
            self.sill(w, a, b, deep)
        for s, t in ((-1, a), (1, b)):
            p, q = sorted((t + s * .025, t + s * .23))
            w.box(p, q, 0, 2.36, -.10, .24, frame, .03)
            w.box(p - .004, q + .004, .0, .42, -.106, .0, 'hazard', 0)
            if trim[s > 0]:
                p, q = sorted((t + s * .23, t + s * .30))
                w.box(p, q, 0, 2.36, -.05, .24, 'dark', .012)
        self.head(w, a - .30, b + .30, 2.33, out, lamp)
        w.box(a - .30, b + .30, 2.33, 2.37, -out - .012, -out + .03, frame, .008)
        w.box(b + .10, b + .2, 2.42, 2.47, -out - .014, -out + .01, 'duty', 0)
        if text:
            self.lit(w, (a + b) / 2, 2.585, -out - .035, 1.5, .27, text, plate)

    def sill(self, w, a, b, deep, out=.02):
        """What one steps on between two rooms: a steel plate with grooves from face to face of the wall."""
        w.box(a - .06, b + .06, -.05, .006, -out, deep, 'steel', .004)
        for q in (.22, .5, .78):
            d = -out + (deep + out) * q
            w.box(a + .1, b - .1, .0, .0085, d - .02, d + .02, 'dark', 0, faces=4)

    def ring(self, w, t0, t1, d0=.2, d1=-RING, step=1.7, fascia=True, cove=True):
        """The low ceiling along a wall and the face that ends it."""
        n = max(1, round((t1 - t0) / step))
        L = (t1 - t0) / n
        m = (d1 - .5) / 2 - .02
        for i in range(n):
            a, b = t0 + L * i + .008, t0 + L * (i + 1) - .008
            w.box(a, b, LOW, LOW + .12, m + .008, d0, 'upper', .02)
            w.box(a, b, LOW, LOW + .12, d1 + .06, m - .008, 'upper', .02)
            if fascia:
                self.slant(w, a, b, (LOW + .06, d1), (LOW + .60, d1 + .17), .05, 'wall' if i % 3 else 'upper', .025)
        if fascia:
            w.box(t0, t1, LOW - .05, LOW + .055, d1 - .05, d1 + .10, 'dark', .02)
            w.box(t0, t1, LOW + .58, LOW + .72, d1 + .12, d1 + .2, 'dark', .015)
            if cove:
                # The strip lies deep behind the lip: one sees its light on the walls, never the strip.
                w.box(t0 + .2, t1 - .2, LOW + .54, LOW + .56, d1 + .34, d1 + .44, 'dim', 0)
        # Behind the slits of the plates one sees the dark, not the strip.
        w.box(t0, t1, LOW + .12, LOW + .16, d1 + .06, d0, 'dark', 0, dens=.5)
        if fascia:
            self.slant(w, t0, t1, (LOW + .06, d1 + .07), (LOW + .60, d1 + .24), .02, 'dark', 0, dens=.5)

    def down(self, w, t, d, colour, power, mat='warm', to=0, angle=96, reach=6.5, air=.4, size=.27):
        """A lamp in the low ceiling, its patch on the floor."""
        w.box(t - size - .05, t + size + .05, LOW - .035, LOW + .01, d - .11, d + .11, 'dark', .012)
        w.box(t - size, t + size, LOW - .045, LOW - .03, d - .06, d + .06, mat, 0)
        p, q = w.p(t, LOW - .08, d), w.p(t, 0, d + to)
        self.spot(p, q, colour, power, angle=angle, soft=.85, reach=reach, air=air)

    # ---- over the heads

    def run(self, p, q, r, mat, rings=2.4, ring='dark', n=14, dens=9):
        """A pipe with clamps every `rings` metres."""
        self.tube(p, q, r, mat, n=n, caps=False, dens=dens)
        L = math.dist(p, q)
        m = max(1, round(L / rings))
        for i in range(m):
            f = (i + .5) / m
            c = [p[j] + (q[j] - p[j]) * f for j in range(3)]
            e = [(q[j] - p[j]) / L * (.045 + r * .12) for j in range(3)]
            self.tube([c[j] - e[j] for j in range(3)], [c[j] + e[j] for j in range(3)], r * 1.13 + .008, ring, n=n, dens=dens)

    def tray(self, axis, c, a0, a1, y, half=.2, wires=5):
        """A cable tray along x or z."""
        P = (lambda t, h, s: (t, h, c + s)) if axis == 'x' else (lambda t, h, s: (c + s, h, t))
        self.box(P(a0, y, -half), P(a1, y + .02, half), 'dark', 0, dens=7)
        for s in (-half, half - .015):
            self.box(P(a0, y, s), P(a1, y + .08, s + .015), 'dark', 0, dens=7)
        for i in range(wires):
            s = -half + .05 + (2 * half - .1) * i / max(1, wires - 1)
            self.tube(P(a0, y + .045, s), P(a1, y + .045, s), .022, 'rubber' if i % 3 else 'ora', n=6, caps=False, dens=6)
        n = max(1, round((a1 - a0) / 1.6))
        for i in range(n):
            t = a0 + (a1 - a0) * (i + .5) / n
            self.box(P(t - .02, y - .02, -half - .02), P(t + .02, y, half + .02), 'steel', 0, dens=8)

    def elbow(self, p, r, mat, n=14):
        self.ball(p, r * 1.06, mat, n)

    def specks(self, box, bodies=(), step=1.8, y=1.15, pad=.55):
        """Points that catch the light where people and things stand."""
        from dress import grid
        for x, h, z in grid(box, step, (y,), pad):
            if not any(q[0] - .03 < x < q[2] + .03 and q[1] - .03 < z < q[3] + .03 for q in bodies):
                self.probe((x, h, z))


class Face:
    """A turned plate: u to the right, v up, q toward who looks at it. With yaw 0 it looks to +z, -pi/2 to -x; tilt leans its top back."""

    def __init__(self, k, c, yaw=0.0, tilt=0.0):
        self.k, self.c, self.yaw, self.tilt = k, np.array(c, float), yaw, tilt
        self.q = kitlib.quat(-tilt, yaw, 0)

    def p(self, u, v, q=0.0):
        return tuple(kitlib.turn(self.q, (u, v, q)) + self.c)

    def box(self, u0, u1, v0, v1, q0, q1, mat, cut=0.0, dens=None):
        self.k.obox(self.p((u0 + u1) / 2, (v0 + v1) / 2, (q0 + q1) / 2), (abs(u1 - u0), abs(v1 - v0), abs(q1 - q0)), mat, rx=-self.tilt, ry=self.yaw, cut=cut, dens=dens)

    def looks(self):
        """Where it looks."""
        return tuple(kitlib.turn(self.q, (0, 0, 1)))
