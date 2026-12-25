"""The inside of the player's ship, built and lit by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_cabin.py -- [grey|draft|final]

Four rooms in the ship's own frame (src/ship.mjs: metres, x starboard, y up,
-z forward): the cockpit under the glass, the living nook behind it, the
corridor below and the hold. The numbers the core and the page rely on (decks,
stair, bunk, cassette, screens round the eye) are the ones of src/ship.mjs.
The hull is make_ship.py; the glass, the screens and the stick are the page's.
"""
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side  # noqa: E402
from kit import BOX, NAMES, TUBE, quat  # noqa: E402

MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
PAINT = {'wall': (.33, .34, .345), 'pale': (.62, .61, .58), 'dark': (.045, .049, .055), 'plate': (.085, .088, .095), 'orange': (.70, .20, .03), 'teal': (.05, .13, .16),
         'cloth': (.10, .085, .075), 'blanket': (.42, .12, .03), 'grate': (.09, .095, .105), 'linen': (.60, .57, .51), 'steel': (.34, .345, .35), 'rubber': (.018, .019, .021)}

LOW, UP = -2.5, -.2                          # the two decks
FRONT, BAY, AFT, TAIL = -7.0, 1.55, 1.45, 8.85
WELL = (-1.4, -3.3, -.5, -.76)               # the opening of the inner stair: x0 z0 x1 z1
EYE = np.array((0, 1.05, -5.3))
D2R = math.pi / 180


def ae(az, el, d):
    """A point at the azimuth, the elevation (degrees) and the distance from the seated eye."""
    a, e = az * D2R, el * D2R
    return EYE + d * np.array((math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)))


def of_basis(r, u, n):
    """The turn whose axes are r, u, n, as a quaternion (x, y, z, w)."""
    m = np.array((r, u, n)).T
    w = math.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    if w > .05:
        return ((m[2, 1] - m[1, 2]) / (4 * w), (m[0, 2] - m[2, 0]) / (4 * w), (m[1, 0] - m[0, 1]) / (4 * w), w)
    i = int(np.argmax(np.diag(m)))
    j, k = (i + 1) % 3, (i + 2) % 3
    s = math.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2
    q = [0, 0, 0, (m[k, j] - m[j, k]) / s]
    q[i], q[j], q[k] = s / 4, (m[j, i] + m[i, j]) / s, (m[k, i] + m[i, k]) / s
    return tuple(q)


class Panel:
    """A small board that looks at a point: x right, y up, z toward the eye."""

    def __init__(self, k, at, look=None, normal=None):
        self.k, self.at = k, np.array(at, float)
        n = np.array(normal, float) if normal is not None else np.array(EYE if look is None else look) - self.at
        n /= np.linalg.norm(n)
        r = np.array((1, 0, 0)) - n * n[0]
        if np.linalg.norm(r) < .2:
            r = np.array((0, 0, -1)) * np.sign(n[0]) - n * (-n[2] * np.sign(n[0]))
        self.r = r / np.linalg.norm(r)
        self.u, self.n = np.cross(n, self.r), n
        self.q = of_basis(self.r, self.u, self.n)

    def p(self, x, y, z):
        return self.at + self.r * x + self.u * y + self.n * z

    def box(self, x, y, z, w, h, t, mat, cut=.003, dens=None):
        """Middle x, y; z: the back face, t: the thickness toward the eye."""
        s = np.array((w, h, t)) / 2
        self.k._add(BOX, mat, self.p(x, y, z + t / 2), s, self.q, min(cut, s.min() * .8), 63, dens)

    def knob(self, x, y, z, r, t, mat, n=14):
        self.k.tube(self.p(x, y, z), self.p(x, y, z + t), r, mat, n=n)

    def toggles(self, x, y, z, n, step=.024, up=None, mats=('steel',)):
        for i in range(n):
            q = x + (i - (n - 1) / 2) * step
            self.knob(q, y, z, .0062, .004, 'dark', 10)
            s = (.35 if self.k.r.random() < .6 else -.35) if up is None else up
            self.k.tube(self.p(q, y, z + .002), self.p(q, y + s * .018, z + .019), .0026, mats[i % len(mats)], n=8, r2=.0036)
            self.box(q, y + .017, z, .010, .0035, .0016, 'cyan' if s > 0 else 'dark', 0)

    def keys(self, x, y, z, cols, rows, w=.017, h=.013, gap=.005, lit=.3):
        for i in range(cols):
            for j in range(rows):
                a, b = x + (i - (cols - 1) / 2) * (w + gap), y + (j - (rows - 1) / 2) * (h + gap)
                self.box(a, b, z, w, h, .006, 'wall', .002)
                if self.k.r.random() < lit:
                    self.box(a, b - h * .27, z + .006, w * .55, .0018, .0008, self.k.r.choice(['cyan', 'cyan', 'amber']), 0)


def dash_top(az):
    a = abs(az)

    def ss(e0, e1):
        t = max(0, min(1, (a - e0) / (e1 - e0)))
        return t * t * (3 - 2 * t)
    return -21 + 9.6 * ss(12.5, 19.5) - 9.6 * ss(44, 52) - 4 * ss(52, 60) - max(0, a - 60) * .3


def dash_r(az):
    return .86 + .08 * (abs(az) / 115) ** 2


def lerp(a, b, t):
    return a + (b - a) * t


class Cabin(Dress):
    NET, WHOLE = .7, .009

    def clip(self, start, y):
        """What sticks up through the deck above is cut at its underside."""
        for p in self.prims[start:]:
            straight = abs(p[13]) > .9999 or (p[0] == TUBE and abs(p[10]) + abs(p[12]) < 1e-3)
            top = p[5] + p[8]
            if straight and top > y and p[5] - p[8] < y - .01:
                lo = p[5] - p[8]
                p[5], p[8] = (y + lo) / 2, (y - lo) / 2

    def fit(self, start, x, z0, z1, low):
        """Keep the parts made since start inside the hull: |x| below x, z from z0 to z1, y over low."""
        lo, hi, keep = np.array((-x, low, z0)), np.array((x, 99, z1)), []
        for p in self.prims[start:]:
            c, h, q = np.array(p[4:7], float), np.array(p[7:10], float), np.array(p[10:14], float)
            if p[0] == TUBE:
                v = q[:3]
                d = np.array((0, 1, 0)) + 2 * np.cross(v, np.cross(v, (0, 1, 0)) + q[3] * np.array((0, 1, 0)))
                i = int(np.argmax(abs(d)))
                e = np.zeros(3)
                e[i] = h[1]
            else:
                i, e = None, h
            a, b = np.maximum(c - e, lo), np.minimum(c + e, hi)
            if (b - a < -1e-9).any() or (i is None and (b - a < .002).any()):
                continue
            p[4:7] = ((a + b) / 2).tolist()
            if i is None:
                p[7:10] = ((b - a) / 2).tolist()
            else:
                p[8] = float((b - a)[i] / 2)
            keep.append(p)
        self.prims[start:] = keep

    def seg(self, a, b, w, t, mat, z0, z1, cut=.01):
        """A slab along z whose section runs from a to b (x, y), w wide past its ends, t thick outward."""
        a, b = np.array(a, float), np.array(b, float)
        d = b - a
        L = np.linalg.norm(d)
        ang = math.atan2(d[1], d[0])
        n = np.array((-d[1], d[0])) / L
        c = (a + b) / 2 + n * t / 2
        self.obox((c[0], c[1], (z0 + z1) / 2), (L + w, t, z1 - z0), mat, 0, 0, ang, cut)


def cockpit(k):
    """The dash round the eye, two consoles, the seat, the sills of the glass, the arch behind."""
    eyes = [tuple(EYE)] * 1 + [(x, y, z) for x in (-.12, .12) for y in (.95, 1.12) for z in (-5.35,)] + \
           [(x, y, z) for x in (-1.2, -.7, .7, 1.2) for y in (1.0, 1.5) for z in (-6.0, -5.2, -4.5)] + [(x, 1.5, z) for x in (-.6, .4, 1.2) for z in (-3.9, -2.6, -.4)] + \
           [(0, .6, -11), (0, 2.6, -10), (-3, 1.2, -9.5), (3, 1.2, -9.5), (-5, 1.6, -6.5), (5, 1.6, -6.5), (-4, 2.8, -5), (4, 2.8, -5), (0, 5, -6)]
    k.room('cockpit', 76, sun=1, eyes=eyes)
    r = k.r
    # The shell: a padded bowl from the edge of the glass down to the knees, its back toward the nose.
    azs = np.arange(-80, 80.01, 5)
    P = np.array([[ae(a, lerp(dash_top(a), -80, (j / 12) ** .9), dash_r(a)) for a in azs] for j in range(12, -1, -1)])
    k.sheet(P, 'dark', 46)
    B = np.array([[ae(a, lerp(dash_top(a) - .3, -74, (j / 6) ** .9), dash_r(a) + .035) for a in azs] for j in range(0, 7)])
    k.sheet(B, 'dark', 14)
    G = np.array([[ae(a, dash_top(a) - (.0 if j else .4), dash_r(a) - .012 + .42 * j / 4) for a in azs] for j in range(5)])
    k.sheet(G, 'rubber', 24)
    for a in azs[:-1]:
        # A rolled edge of the glare shield, a line of light under it.
        p, q = ae(a, dash_top(a), dash_r(a) - .016), ae(a + 5, dash_top(a + 5), dash_r(a + 5) - .016)
        k.tube(p, q, .0135, 'rubber', n=10, caps=False, dens=30)
        k.ball(p, .0135, 'rubber', n=10)
        if abs(a + 2.5) < 62:
            p, q = ae(a, dash_top(a) - 1.75, dash_r(a) - .008), ae(a + 5, dash_top(a + 5) - 1.75, dash_r(a + 5) - .008)
            k.tube(p, q, .0022, 'warm', n=6, caps=False, dens=20)

    W, H = .24, .18
    for s in (-1, 1):
        # Where the bowl ends: a side board with a soft top, down to the floor.
        k.box((s * .875, UP, -5.62), (s * .935, .60, -5.02), 'dark', .02)
        k.box((s * .860, .585, -5.60), (s * .950, .640, -5.00), 'rubber', .025)
        k.box((s * .930, -.08, -5.55), (s * .945, .48, -5.08), 'wall', .006)
    # The four screens: a housing, a frame with cut edges, keys down both sides, a foot of small switches.
    for az, el, d, side in ((-31, -20.5, .68, -1), (31, -20.5, .68, 1), (0, -28.6, .70, 0), (0, -46, .60, 0)):
        f = Panel(k, ae(az, el, d))
        f.box(0, 0, -.075, W + .10, H + .055, .045, 'dark', .012)
        f.box(0, 0, -.032, W + .076, H + .036, .026, 'wall', .006)
        f.box(0, 0, -.007, W + .002, H + .002, .003, 'black', 0)
        for s in (-1, 1):
            f.box(s * (W / 2 + .021), 0, -.008, .034, H + .03, .011, 'dark', .003)
            f.box(0, s * (H / 2 + .009), -.008, W + .076, .014, .012, 'dark', .003)
            for i in range(4):
                y = (i - 1.5) * .038
                f.box(s * (W / 2 + .021), y, .002, .018, .022, .007, 'pale', .0025)
                f.box(s * (W / 2 + .0075), y, .0025, .004, .010, .0016, 'cyan', 0)
            for q in (-1, 1):
                f.knob(s * (W / 2 + .021), q * (H / 2 + .003), .003, .0045, .0025, 'steel', 6)
    # Between the screens: the housings of the two columns of buttons.
    for az in (-15.6, 15.6):
        f = Panel(k, ae(az, -27.5, .70))
        f.box(0, 0, -.06, .098, .205, .05, 'dark', .010)
        f.box(0, 0, -.012, .084, .191, .010, 'wall', .004)
        f.box(0, 0, -.004, .064, .171, .003, 'black', 0)
    # The knee column under the middle screens, the parking lever on it.
    f = Panel(k, ae(0, -63, .62))
    f.box(0, 0, -.10, .34, .20, .09, 'dark', .014)
    f.box(0, 0, -.010, .30, .16, .010, 'wall', .004)
    f.keys(-.075, .03, 0, 5, 3)
    f.box(.085, .0, 0, .085, .12, .004, 'dark', .002)
    f.box(.085, -.02, .004, .014, .07, .002, 'black', 0)
    f.box(.085, .012, .004, .034, .016, .03, 'orange', .005)
    f.toggles(-.075, -.045, 0, 5)
    for s in (-1, 1):
        # Under the side screens: a row of rockers, three covered switches, a dial.
        f = Panel(k, ae(s * 31, -36.5, .72))
        f.box(0, 0, -.05, .33, .120, .045, 'dark', .010)
        f.box(0, 0, -.005, .306, .096, .007, 'wall', .003)
        f.toggles(-s * .078, .012, .002, 6)
        f.box(-s * .078, -.029, .002, .136, .016, .002, 'dark', .001)
        for i in range(6):
            f.box(-s * .078 + (i - 2.5) * .022, -.029, .004, .012, .005, .0012, 'cyan' if r.random() < .6 else 'amber', 0)
        for i in range(2):
            x = s * (.052 + i * .046)
            f.box(x, 0, .002, .036, .066, .005, 'dark', .003)
            if s > 0:
                f.box(x, .008, .007, .022, .040, .013, 'orange', .005)
                f.box(x, -.024, .007, .018, .006, .001, 'amber', 0)
            else:
                f.knob(x, .004, .007, .0145, .014, 'dark', 20)
                f.knob(x, .004, .021, .0115, .003, 'steel', 20)
                f.box(x, .012, .024, .0025, .010, .0008, 'cold', 0)
        f = Panel(k, ae(s * 15.6, -45.5, .70))
        f.box(0, 0, -.05, .105, .15, .045, 'dark', .010)
        f.box(0, 0, -.005, .088, .134, .007, 'wall', .003)
        f.keys(0, .028, .002, 3, 3, lit=.5)
        f.toggles(0, -.040, .002, 3)
        # The outer wing: two round gauges and the breakers.
        f = Panel(k, ae(s * 50, -29, .76))
        f.box(0, 0, -.05, .15, .21, .045, 'dark', .012)
        f.box(0, 0, -.005, .134, .194, .007, 'wall', .003)
        for i in range(2):
            y = .052 - i * .074
            f.knob(0, y, .002, .034, .010, 'dark', 26)
            f.knob(0, y, .0105, .029, .002, 'black', 26)
            for j in range(9):
                a = (-130 + j * 32) * D2R
                f.box(math.sin(a) * .023, y + math.cos(a) * .023, .0125, .0022, .0022, .0006, 'cold' if j < 7 else 'red', 0)
            f.box(.006, y + .006, .0125, .0024, .021, .0008, 'amber', 0)
        f.toggles(0, -.078, .002, 4)
        f = Panel(k, ae(s * 65, -36, .80))
        f.box(0, 0, -.05, .17, .24, .045, 'dark', .012)
        f.box(0, 0, -.005, .15, .22, .007, 'wall', .003)
        for j in range(4):
            for i in range(5):
                f.knob((i - 2) * .025, .078 - j * .034, .002, .007, .009, 'black', 10)
                f.knob((i - 2) * .025, .078 - j * .034, .011, .0042, .002, 'pale' if r.random() < .85 else 'orange', 8)
        f.box(0, -.072, .002, .12, .04, .004, 'dark', .002)
        f.box(-.03, -.072, .006, .04, .012, .0008, 'amber', 0)
        f.box(.03, -.072, .006, .03, .012, .0008, 'cyan', 0)

    # The two consoles under the hands. The stick and the throttle are the page's.
    for s in (-1, 1):
        x0, x1 = s * .47, s * .85
        k.box((x0, UP, -5.86), (x1, .335, -5.04), 'dark', .02)
        k.box((x0 + s * .015, .335, -5.85), (x1, .395, -5.05), 'wall', .015)
        k.box((x0 - s * .004, .395, -5.84), (x1, .417, -5.28), 'dark', .008)
        k.box((x0 + s * .02, .412, -5.80), (x1 - s * .02, .420, -5.33), 'wall', .003)
        # The pad under the forearm.
        k.box((x0 - s * .01, .39, -5.27), (x0 + s * .20, .455, -5.03), 'cloth', .026)
        k.box((x0 + s * .215, .395, -5.26), (x1 - s * .01, .43, -5.06), 'dark', .006)
        f = Panel(k, (s * .775, .421, -5.60), normal=(-s * .12, 1, .10))
        f.box(0, 0, -.014, .10, .36, .012, 'dark', .003)
        f.keys(0, .11, 0, 3, 4, lit=.45)
        f.toggles(0, -.01, 0, 3)
        for i in range(2):
            f.knob(-.022 + i * .044, -.075, 0, .013, .016, 'dark', 18)
            f.box(-.022 + i * .044, -.068, .016, .002, .010, .0008, 'cold', 0)
        f.box(0, -.135, 0, .07, .035, .003, 'black', 0)
        f.box(-.01, -.135, .003, .04, .004, .0008, 'cyan', 0)
        for i in range(3):
            k.box((x1 - s * .002, .0 + i * .09, -5.7), (x1 + s * .008, .055 + i * .09, -5.2), 'wall' if i else 'steel', .004)
        k.box((x0 - s * .006, -.02, -5.75), (x0 + s * .01, .28, -5.15), 'wall', .006)
        k.box((x0 - s * .009, .20, -5.70), (x0, .206, -5.20), 'amber', 0)

    # The seat: a shell on a rail, cushions in parts, the harness over the shoulders.
    for s in (-1, 1):
        k.box((s * .13, UP, -5.45), (s * .19, UP + .045, -4.55), 'steel', .006)
        k.box((s * .11, UP + .04, -5.32), (s * .21, UP + .10, -4.82), 'dark', .01)
    k.box((-.17, UP + .09, -5.34), (.17, UP + .30, -4.84), 'dark', .04)
    k.box((-.30, UP + .27, -5.45), (.30, UP + .355, -4.80), 'pale', .035)
    k.obox((0, UP + .395, -5.30), (.27, .10, .27), 'cloth', .07, 0, 0, .035)
    k.obox((0, UP + .39, -5.03), (.27, .10, .25), 'cloth', -.03, 0, 0, .035)
    tilt = .13
    u, n = np.array((0, math.cos(tilt), math.sin(tilt))), np.array((0, math.sin(tilt), -math.cos(tilt)))

    def back(x, h, d, w, t, z, mat, cut, rz=0.0):
        """On the back rest: x, height over the pan, depth toward the pilot."""
        c = np.array((x, UP + .40, -4.80)) + u * h + n * d
        k.obox(c, (w, t, z), mat, tilt, 0, rz, cut)
    for h, w, t, d in ((.16, .44, .36, -.040), (.50, .56, .34, -.045), (.81, .46, .30, -.040)):
        back(0, h, d, w, t, .07, 'pale', .032)
    back(0, .47, -.075, .20, .92, .05, 'dark', .02)
    back(0, .62, -.105, .13, .30, .03, 'wall', .012)
    back(0, .90, -.105, .16, .03, .03, 'orange', .010)
    for i in range(4):
        back(0, .12 + i * .235, .025, .28, .215, .09, 'cloth', .036)
    for s in (-1, 1):
        k.obox((s * .235, UP + .415, -5.17), (.12, .14, .50), 'dark', .02, 0, -s * .22, .045)
        back(s * .225, .33, .05, .13, .58, .14, 'dark', .05)
        back(s * .235, .76, .035, .13, .22, .11, 'dark', .045, s * .18)
        # The belts: over the shoulders down to the buckle, and from the sides.
        back(s * .085, .60, .082, .042, .62, .008, 'orange', .002)
        back(s * .085, .92, .040, .055, .05, .10, 'steel', .008)
        k.obox((s * .15, UP + .455, -5.02), (.20, .008, .042), 'orange', 0, s * .35, -s * .1, .002)
        k.box((s * .315, UP + .30, -5.10), (s * .345, UP + .40, -4.98), 'steel', .008)
        # The arm rests, folded beside the back.
        k.obox((s * .325, UP + .66, -4.93), (.065, .07, .30), 'dark', .10, 0, 0, .025)
        for i in range(4):
            back(s * .175, .40 + i * .055, -.082, .09, .018, .008, 'black', .003)
    back(0, 1.075, .02, .25, .20, .11, 'cloth', .045)
    back(0, 1.075, -.045, .30, .23, .05, 'pale', .022)
    for s in (-1, 1):
        back(s * .145, 1.075, .045, .055, .17, .13, 'dark', .022)
        k.tube(np.array((s * .06, UP + .4, -4.80)) + u * .90 - n * .03, np.array((s * .06, UP + .4, -4.80)) + u * 1.02 - n * .03, .011, 'steel', n=10)
    k.box((-.035, UP + .445, -5.09), (.035, UP + .475, -5.02), 'steel', .008)
    k.box((-.02, UP + .474, -5.075), (.02, UP + .479, -5.035), 'orange', .002)

    # The floor: plates, a grate at the feet, the deck of the nose under the glass.
    start = len(k.prims)
    k.floor((-2.12, UP, -6.9, 2.12, 0, -4.4), 'z', 0, plate=.86)
    k.fit(start, 2.12, -6.9, -4.4, UP - .14)
    k.box((-2.1, UP - .10, -6.9), (2.1, UP - .06, -4.4), 'dark', 0)
    k.box((-.36, UP, -6.45), (.36, UP + .012, -5.56), 'rubber', .004)
    for i in range(7):
        k.box((-.33, UP + .011, -6.40 + i * .125), (.33, UP + .02, -6.355 + i * .125), 'dark', .003)
    for i in range(5):
        t0, t1 = i / 5, (i + 1) / 5
        z0, z1 = lerp(-6.05, -8.55, t0), lerp(-6.05, -8.55, t1)
        w = min(1.95, lerp(2.25, 1.05, t1))
        k.box((-w, .02 - .02 * i, z1 + .008), (-.02, .10 - .02 * i, z0 - .008), 'wall' if i % 2 else 'dark', .012)
        k.box((.02, .02 - .02 * i, z1 + .008), (w, .10 - .02 * i, z0 - .008), 'dark' if i % 2 else 'wall', .012)
    k.box((-.30, .06, -8.2), (.30, .16, -7.35), 'dark', .03)
    for i in range(8):
        k.box((-.24, .158, -8.12 + i * .095), (.24, .172, -8.07 + i * .095), 'steel', .004)

    # The sides under the glass: a padded sill, racks forward, drawers aft.
    for s in (-1, 1):
        def x_low(z):
            return s * (lerp(2.20, 2.35, (z + 7) / 2.6) - .10)

        def x_top(z):
            return s * (lerp(1.70, 2.00, (z + 7) / 2.6) - .035)
        zs = np.linspace(-6.98, -4.4, 7)
        rows = [(x_low, UP), (x_low, .33), (x_top, lerp(.75, .63, .5))]
        S = np.array([[(fx(z), y, z) for z in (zs if s < 0 else zs[::-1])] for fx, y in rows[1:]])
        k.sheet(S if s < 0 else S, 'dark', 24)
        L = np.array([[(fx(z), y, z) for z in (zs if s < 0 else zs[::-1])] for fx, y in rows[:2]])
        k.sheet(L, 'wall', 24)
        for a, b in zip(zs, zs[1:]):
            # The sill: a soft roll along the lower edge of the glass, a rail over it.
            k.tube((x_top(a) - s * .01, .695, a), (x_top(b) - s * .01, .695, b), .032, 'cloth', n=12, caps=False)
            p, q = np.array((x_low(a), .36, a)), np.array((x_low(b), .36, b))
            m = (p + q) / 2
            c = np.array((lerp(x_low(m[2]), x_top(m[2]), .47) - s * .022, .515, m[2]))
            ang = math.atan2(.33, abs(x_low(m[2]) - x_top(m[2])))
            k.obox(c, (.30, .03, b - a - .03), 'wall' if (a * 10) % 3 > 1 else 'pale', 0, 0, -s * ang, .01)
        k.box((x_low(-5.7) - s * .02, .318, -6.0), (x_low(-5.7) - s * .034, .328, -4.55), 'warm', 0)
        k.tube((x_top(-6.7) - s * .075, .74, -6.7), (x_top(-4.7) - s * .075, .74, -4.7), .013, 'brass', n=10)
        for z in (-6.7, -5.7, -4.7):
            k.tube((x_top(z) - s * .075, .74, z), (x_top(z) - s * .0, .70, z), .009, 'steel', n=8)
        # A rack of avionics beside the feet: units with handles, a fan, a bundle of cables.
        a, b = s * 1.56, s * 2.08
        k.box((a, UP, -6.93), (b, .54, -6.05), 'dark', .02)
        for i in range(4):
            y = UP + .06 + i * .165
            k.box((a - s * .022, y, -6.87), (a, y + .15, -6.11), r.choice(['wall', 'pale', 'wall']), .006)
            for z in (-6.80, -6.18):
                k.tube((a - s * .022, y + .035, z), (a - s * .05, y + .035, z), .005, 'steel', n=6)
                k.tube((a - s * .022, y + .115, z), (a - s * .05, y + .115, z), .005, 'steel', n=6)
                k.tube((a - s * .05, y + .03, z), (a - s * .05, y + .12, z), .006, 'steel', n=8)
            for j in range(r.randint(3, 6)):
                k.box((a - s * .026, y + .10, -6.70 + j * .05), (a - s * .021, y + .115, -6.675 + j * .05), r.choice(['cyan', 'cyan', 'amber', 'cold']), 0)
            if i == 1:
                k.box((a - s * .027, y + .03, -6.45), (a - s * .021, y + .13, -6.24), 'black', .002)
                for j in range(4):
                    k.box((a - s * .030, y + .045 + j * .02, -6.43), (a - s * .027, y + .052 + j * .02, -6.43 + r.uniform(.05, .17)), 'cyan', 0)
        for i in range(4):
            k.tube((a + s * (.07 + i * .05), .545, -6.05), (a + s * (.07 + i * .05), .545, -6.9), .015, r.choice(['rubber', 'orange', 'rubber', 'teal']), n=8)
        # Aft of it: a bottle in its clamps, a breathing mask's box.
        x = s * 2.0
        for z, m in ((-5.86, 'orange'), (-5.68, 'pale')):
            k.tube((x, UP + .03, z), (x, UP + .44, z), .068, m, n=18)
            k.ball((x, UP + .44, z), (.068, .05, .068), m, 16)
            k.tube((x, UP + .47, z), (x, UP + .54, z), .017, 'steel', n=10)
            for y in (UP + .13, UP + .34):
                k.tube((x, y - .014, z), (x, y + .014, z), .073, 'dark', n=18)
        k.box((s * 1.93, UP + .02, -5.52), (s * 2.12, .30, -4.98), 'wall', .02)
        k.box((s * 1.925, UP + .06, -5.48), (s * 1.935, .26, -5.02), 'pale', .008)
        k.box((s * 1.915, .13, -5.31), (s * 1.93, .16, -5.19), 'orange', .004)
        k.box((s * 1.95, UP + .02, -4.93), (s * 2.12, .30, -4.50), 'dark', .02)
    # The arch behind the pilot: two thick ribs with a soft lining between them, lamps, the overhead panel.
    ring = [(2.23, .35), (1.88, .63), (1.88, 1.58), (1.28, 2.18), (-1.28, 2.18), (-1.88, 1.58), (-1.88, .63), (-2.23, .35)]
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        k.seg((bx, by), (ax, ay), .02, .11, 'dark', -4.47, -4.30, .015)
        k.seg((bx * .995, by - .006), (ax * .995, ay - .006), -.10, .02, 'pale', -4.44, -4.33, .006)
    for s in (-1, 1):
        k.box((s * 1.868, .80, -4.485), (s * 1.882, 1.42, -4.455), 'warm', 0)
        k.box((s * 2.24, UP, -4.47), (s * 2.10, .40, -4.30), 'dark', .02)
        k.tube((s * 1.80, .95, -4.52), (s * 1.80, 1.35, -4.52), .014, 'orange', n=10)
        for y in (.95, 1.35):
            k.tube((s * 1.80, y, -4.52), (s * 1.87, y, -4.46), .011, 'steel', n=8)
    f = Panel(k, (0, 2.03, -4.58), look=(0, 1.05, -5.0))
    f.box(0, 0, -.05, .66, .20, .045, 'dark', .015)
    f.box(0, 0, -.005, .62, .165, .007, 'wall', .004)
    for i in range(3):
        f.toggles(-.20 + i * .20, .035, .002, 6)
        f.keys(-.20 + i * .20, -.035, .002, 6, 2, lit=.35)
    for s in (-1, 1):
        k.box((s * .46, 2.10, -4.52), (s * .98, 2.125, -4.485), 'warm', 0)
    # A helmet on its hook, starboard, where the pilot gets up.
    c = np.array((1.72, 1.12, -4.62))
    k.ball(c, (.135, .150, .150), 'pale', 40)
    k.ball(c + (-.030, .004, -.022), (.120, .092, .140), 'black', 40)
    k.tube(c + (0, -.16, .01), c + (0, -.11, .01), .10, 'dark', n=22, r2=.115)
    k.box(c + (.10, -.03, -.03), c + (.15, .05, .06), 'orange', .012)


def upper(k):
    """The living nook: a bunk, a locker, a fold-out table with a kettle, drawers under the shoulders."""
    eyes = [(x, y, z) for x in (-1.6, -.2, .7, 1.4) for y in (.9, 1.5) for z in (-4.2, -3.6, -2.4, -1.2, -.2, .3)] + [(0, 1.05, -5.0), (.8, 1.5, -4.7), (-.95, .2, -1.2), (-.95, -.3, -2.2), (0, 1.6, -8.8)]
    k.room('upper', 40, eyes=eyes)
    r = k.r
    k.floor((-2.2, UP, -4.4, 2.2, 0, AFT), 'z', 0, plate=.98, skip=WELL)
    k.box((-2.25, UP - .15, -4.4), (WELL[0], UP - .06, AFT), 'dark', 0)
    k.box((WELL[2], UP - .15, -4.4), (2.25, UP - .06, AFT), 'dark', 0)
    x0, z0, x1, z1 = WELL
    for a, b in (((x0, z0 - .03), (x1 + .03, z0)), ((x1, z0), (x1 + .03, z1)), ((x0, z1), (x1 + .03, z1 + .03))):
        k.box((a[0], UP - .15, a[1]), (b[0], UP + .004, b[1]), 'dark', .004)
    k.box((x0, UP - .002, z1 + .035), (x1, UP + .004, z1 + .095), 'orange', .002)
    n = 6
    kinds = {1: ('net', 'galley', 'galley', 'screen', None, 'panel'), -1: ('panel', 'screen', 'pipes', 'panel', 'panel', 'panel')}
    for s in (-1, 1):
        for i in range(n):
            a, b = lerp(-4.30, AFT, i / n), lerp(-4.30, AFT, (i + 1) / n)
            wu = lerp(1.88, 2.06, ((a + b) / 2 + 4.4) / 5.9)
            # The rib of the hull: foot, shoulder, wall, slope, ceiling.
            pts = [(2.2, UP), (2.2, .33), (wu, .60), (wu, 1.55), (wu - .60, 2.15), (0, 2.15)]
            for p, q in zip(pts, pts[1:]):
                p, q = ((q, p) if s > 0 else ((-p[0], p[1]), (-q[0], q[1])))
                k.seg(p, q, .03, .09, 'dark', a - .035, a + .035, .012)
            c, d = a + .045, b - .045
            # Under the shoulder: two drawers with a slot to pull.
            for j in range(2):
                e, g = lerp(c, d, j / 2) + .006, lerp(c, d, (j + 1) / 2) - .006
                k.box((s * 1.90, UP + .02, e), (s * 2.16, .27, g), r.choice(['wall', 'wall', 'pale']), .012)
                k.box((s * 1.893, .19, (e + g) / 2 - .07), (s * 1.902, .215, (e + g) / 2 + .07), 'black', .003)
            k.seg(*(((wu - .01, .60), (1.89, .30)) if s > 0 else ((-1.89, .30), (-wu + .01, .60))), .0, .04, 'dark', c, d, .012)
            k.box((s * 1.86, .275, c), (s * 1.93, .315, d), 'cloth', .015)
            # The slope overhead: a locker's lid with its latch.
            lid = ((wu - .025, 1.60), (wu - .575, 2.13))
            k.seg(*(lid[::-1] if s < 0 and False else (lid if s > 0 else ((-lid[1][0], lid[1][1]), (-lid[0][0], lid[0][1])))), -.05, .05, 'pale' if i % 3 else 'wall', c + .006, d - .006, .016)
            m = np.array((s * (wu - .33), 1.835, (c + d) / 2))
            k.obox(m + (-s * .012, -.012, 0), (.030, .012, .16), 'dark', 0, 0, -s * math.pi / 4, .004)
            kind = kinds[s][i]
            X = lambda q: s * (wu - q)  # noqa: E731
            if kind == 'panel':
                k.box((X(-.02), .66, c + .005), (X(-.10), 1.52, d - .005), 'wall', .016)
                k.box((X(-.012), .74, c + .10), (X(-.03), 1.02, d - .10), 'pale', .010)
                k.box((X(-.004), .84, c + .40), (X(-.014), .90, c + .46), 'steel', .004)
            elif kind == 'pipes':
                k.box((X(-.095), .64, c), (X(-.105), 1.54, d), 'dark', 0)
                for q, (rr, m2) in enumerate(((.035, 'steel'), (.026, 'orange'), (.045, 'pale'), (.030, 'brass'), (.026, 'teal'))):
                    y = .74 + q * .165
                    k.tube((X(-.045), y, c - .04), (X(-.045), y, d + .04), rr, m2, n=12, caps=False)
                    for z in (c + .14, d - .14):
                        k.tube((X(-.045), y, z - .014), (X(-.045), y, z + .014), rr + .008, 'dark', n=12)
            elif kind == 'screen':
                k.box((X(-.02), .66, c + .005), (X(-.10), 1.52, d - .005), 'dark', .016)
                w = Side(k, (-wu, 0, c, wu, 2, d), '+x' if s > 0 else '-x')
                k.screen(w, c + .10, d - .10, .98, 1.42, -.012)
                f = Panel(k, (X(-.018), .82, (c + d) / 2), normal=(-s, 0, 0))
                f.keys(-.12, 0, 0, 8, 3, lit=.3)
                f.toggles(.18, 0, 0, 5)
            elif kind == 'net':
                k.box((X(-.095), .64, c), (X(-.105), 1.54, d), 'wall', 0)
                k.case(*(sorted((X(.0), X(-.09)))[0], .66, c + .08, sorted((X(.0), X(-.09)))[1], .98, d - .30), mat='orange')
                k.tube((X(-.04), .66, d - .14), (X(-.04), 1.10, d - .14), .050, 'pale', n=16)
                for q in range(6):
                    k.box((X(.004), .66, c + .02 + q * .165), (X(-.002), 1.5, c + .032 + q * .165), 'orange' if q in (0, 5) else 'rubber', 0)
                for q in range(5):
                    k.box((X(.004), .70 + q * .19, c), (X(-.002), .712 + q * .19, d), 'rubber', 0)
            elif kind == 'galley':
                k.box((X(-.095), .64, c - .04), (X(-.105), 1.54, d + .04), 'pale', 0)
                k.box((X(.03), .62, c - .04), (X(-.10), .66, d + .04), 'steel', .008)
                k.box((X(.0), 1.18, c - .04), (X(-.10), 1.20, d + .04), 'steel', .004)
                k.box((X(-.02), 1.165, c + .05), (X(-.05), 1.178, d - .05), 'warm', 0)
                if i == 1:
                    k.box((X(.0), .66, c + .10), (X(-.09), 1.02, c + .42), 'dark', .02)
                    k.box((X(.008), .90, c + .15), (X(-.0), .97, c + .37), 'black', .002)
                    k.box((X(.010), .925, c + .18), (X(.007), .945, c + .27), 'amber', 0)
                    k.tube((X(-.045), .67, c + .26), (X(-.045), .755, c + .26), .032, 'pale', n=16, r2=.037)
                    k.box((X(.01), .66, c + .52), (X(-.09), .90, c + .80), 'steel', .03)
                else:
                    for q in range(4):
                        k.tube((X(-.06), .66, c + .12 + q * .105), (X(-.06), .75, c + .12 + q * .105), .032, r.choice(['pale', 'orange', 'teal']), n=16, r2=.038)
                    k.tube((X(-.06), .66, d - .30), (X(-.06), .90, d - .30), .045, 'orange', n=18)
                    k.tube((X(-.06), .90, d - .30), (X(-.06), .945, d - .30), .034, 'dark', n=16)
                    k.box((X(-.01), .66, d - .20), (X(-.09), .84, d - .08), 'orange', .02)
                for q in range(6):
                    z = c + .04 + q * .145
                    k.box((X(-.01), 1.20, z), (X(-.09), 1.20 + r.uniform(.16, .28), z + r.uniform(.08, .125)), r.choice(['pale', 'teal', 'wall', 'orange', 'linen']), .012)
                k.box((X(-.012), 1.28, c - .02), (X(-.02), 1.295, d + .02), 'steel', .003)
        # The lines of light where the slope meets the ceiling.
        k.box((s * 1.205, 2.118, -4.15), (s * 1.232, 2.132, 1.30), 'warm', 0)
        k.box((s * 1.16, 2.125, -4.2), (s * 1.275, 2.15, 1.35), 'dark', .004)
    # The ceiling: panels, a duct with its mouths, a hand rail along the middle.
    k.box((-1.25, 2.142, -4.3), (1.25, 2.16, AFT), 'dark', 0)
    for i in range(6):
        a, b = lerp(-4.26, AFT, i / 6), lerp(-4.26, AFT, (i + 1) / 6)
        for u, v in ((-1.12, -.36), (.36, 1.12)):
            k.box((u, 2.09, a + .012), (v, 2.14, b - .012), 'wall' if i % 2 else 'pale', .014)
        k.box((-.32, 2.045, a + .008), (.32, 2.13, b - .008), 'dark', .02)
        if i % 2:
            for q in range(5):
                k.box((-.22, 2.036, a + .20 + q * .09), (.22, 2.05, a + .235 + q * .09), 'steel', .003)
    k.tube((.52, 2.02, -4.1), (.52, 2.02, 1.2), .014, 'orange', n=10)
    for z in np.linspace(-4.0, 1.1, 6):
        k.tube((.52, 2.02, z), (.52, 2.09, z), .010, 'steel', n=8)
    # The wall aft: a hatch to the machines, a screen with the ship's state, cable trays.
    w = Side(k, (-2.2, UP, -4.4, 2.2, 2.15, AFT), '+z')
    w.box(-2.2, 2.2, UP, 2.2, .05, .09, 'dark', 0)
    w.box(-2.1, -.08, UP, 2.12, .02, .06, 'wall', .01)
    w.box(-.02, 1.02, UP + .02, 1.98, -.012, .06, 'dark', .02)
    w.box(.04, .96, UP + .10, 1.90, -.035, .02, 'pale', .03)
    w.box(.14, .86, .98, 1.72, -.045, -.02, 'wall', .02)
    k.screen(w, .24, .76, 1.14, 1.56, -.052)
    w.box(.14, .86, .02, .80, -.045, -.02, 'wall', .02)
    w.tube((.24, .86, -.075), (.76, .86, -.075), .014, 'orange', n=10)
    for t in (.26, .74):
        w.tube((t, .86, -.075), (t, .86, -.02), .010, 'steel', n=8)
    for y in (.15, 1.70):
        w.box(-.01, .05, y, y + .16, -.05, .02, 'steel', .01)
    w.box(1.06, 1.44, UP + .02, 2.0, .0, .06, 'wall', .02)
    for i in range(5):
        w.tube((1.12 + i * .06, UP, -.022), (1.12 + i * .06, 2.12, -.022), (.018, .012, .022, .012, .016)[i], ('rubber', 'orange', 'steel', 'teal', 'rubber')[i], n=8, caps=False)
    for y in (.3, 1.0, 1.7):
        w.box(1.09, 1.41, y, y + .04, -.05, .0, 'dark', .006)
    # The bunk: a drawer base, a mattress, a blanket that is not made, a pillow, a shelf with the reading lamp.
    bx0, bx1, bz0, bz1 = -1.95, -.05, .62, 1.38
    k.box((bx0, UP, bz0 + .05), (bx1, UP + .10, bz1 + .06), 'dark', .01)
    k.box((bx0, UP + .09, bz0), (bx1, UP + .42, bz1 + .06), 'pale', .025)
    for i in range(3):
        a, b = lerp(bx0 + .04, bx1 - .04, i / 3) + .008, lerp(bx0 + .04, bx1 - .04, (i + 1) / 3) - .008
        k.box((a, UP + .13, bz0 - .014), (b, UP + .37, bz0 + .01), 'wall', .012)
        k.box(((a + b) / 2 - .08, UP + .30, bz0 - .020), ((a + b) / 2 + .08, UP + .325, bz0 - .012), 'black', .003)
    k.box((bx0 + .02, UP + .40, bz0 + .01), (bx1 - .03, UP + .53, bz1 + .05), 'linen', .045)
    X, Z = np.meshgrid(np.linspace(-1.28, -.06, 16), np.linspace(bz0 - .012, bz1 + .02, 11))
    Y = UP + .562 + .012 * np.sin(X * 9 + Z * 5) * np.cos(Z * 11 - X * 3) + .006 * np.sin(X * 23)
    Y[0] = UP + .40
    k.sheet(np.stack((X[::-1], Y[::-1], Z[::-1]), -1), 'blanket', 40)
    k.obox((-1.66, UP + .585, 1.02), (.42, .13, .56), 'linen', .05, .06, 0, .055)
    k.box((bx1 - .05, UP + .09, bz0), (bx1, UP + .72, bz1 + .06), 'pale', .02)
    k.box((bx0, UP + 1.32, bz0 + .22), (bx1, UP + 1.36, bz1 + .06), 'pale', .012)
    k.box((bx0 + .1, UP + 1.308, bz0 + .30), (bx1 - .5, UP + 1.32, bz0 + .335), 'warm', 0)
    for i in range(5):
        x = -1.85 + i * .30
        k.box((x, UP + 1.36, 1.10), (x + r.uniform(.12, .24), UP + 1.36 + r.uniform(.14, .30), 1.38), r.choice(['teal', 'pale', 'orange', 'linen', 'wall']), .015)
    k.box((bx0, UP + 1.43, bz0 + .23), (bx1, UP + 1.445, bz0 + .24), 'steel', 0)
    # The locker: two doors with a slit of light, handles, a suit's number.
    lx0, lx1, lz0, lz1 = 1.45, 1.98, -.30, .90
    k.box((lx0 + .02, UP, lz0), (lx1, UP + 2.0, lz1), 'dark', .02)
    for i in range(2):
        a, b = lerp(lz0, lz1, i / 2) + .012, lerp(lz0, lz1, (i + 1) / 2) - .012
        k.box((lx0, UP + .10, a), (lx0 + .04, UP + 1.94, b), 'pale', .018)
        k.box((lx0 - .006, UP + .20, a + .07), (lx0 + .004, UP + .86, b - .07), 'wall', .010)
        k.box((lx0 - .006, UP + 1.10, a + .07), (lx0 + .004, UP + 1.80, b - .07), 'wall', .010)
        z = b - .05 if i == 0 else a + .05
        k.tube((lx0 - .035, UP + .90, z), (lx0 - .035, UP + 1.10, z), .010, 'orange', n=10)
        k.box((lx0 - .010, UP + 1.60, a + .12), (lx0 - .004, UP + 1.70, a + .30), 'black', .002)
        k.box((lx0 - .012, UP + 1.64, a + .14), (lx0 - .009, UP + 1.655, a + .24), 'cyan', 0)
    # The rail round the opening of the stair.
    y = UP + .95
    k.tube((x1 + .03, y, z0 - .03), (x1 + .03, y, z1 - .15), .020, 'orange', n=12)
    k.tube((x0, y, z0 - .03), (x1 + .03, y, z0 - .03), .020, 'orange', n=12)
    k.tube((x1 + .03, UP + .5, z0 - .03), (x1 + .03, UP + .5, z1 - .15), .012, 'steel', n=8)
    k.tube((x0, UP + .5, z0 - .03), (x1 + .03, UP + .5, z0 - .03), .012, 'steel', n=8)
    for px, pz in ((x1 + .03, z0 - .03), (x1 + .03, -2.45), (x1 + .03, -1.68), (x1 + .03, z1 - .15), (x0 + .04, z0 - .03)):
        k.tube((px, UP, pz), (px, y, pz), .018, 'steel', n=10)
        k.tube((px, UP, pz), (px, UP + .02, pz), .036, 'dark', n=12)


def stair(k):
    x0, x1, zs, t, n = -1.4, -.5, -3.0, .32, 8
    rise = (UP - LOW) / n
    for i in range(1, n):
        y, z = LOW + i * rise, zs + (i - 1) * t
        k.box((x0 + .01, y - .045, z - .01), (x1 - .01, y, z + t), 'plate', .010)
        k.box((x0 + .05, y - .002, z - .004), (x1 - .05, y + .004, z + .035), 'orange', .002)
        k.box((x0 + .05, y - .075, z + .03), (x1 - .05, y - .066, z + .045), 'warm', 0)
        k.box((x0, y - rise + .0, z + t - .03), (x1, y - .04, z + t - .012), 'dark', 0)
    a, b = np.array((0, LOW, zs - .02)), np.array((0, UP, zs + (n - 1) * t + .05))
    L, ang = np.linalg.norm(b - a), math.atan2(UP - LOW, b[2] - a[2])
    for x in (x1 + .012, x0 + .012):
        k.obox((x, (LOW + UP) / 2 - .13, (a[2] + b[2]) / 2 + .02), (.03, .24, L), 'dark', -ang, 0, 0, .006)
    k.tube((x1 + .03, LOW + .95, zs - .10), (x1 + .03, UP + .90, zs + (n - 1) * t - .10), .020, 'orange', n=12)
    k.tube((x1 + .03, LOW + .50, zs - .10), (x1 + .03, UP + .45, zs + (n - 1) * t - .10), .012, 'steel', n=8)
    for f in (0, .36, .72):
        z, y = lerp(zs - .10, zs + (n - 1) * t - .10, f), lerp(LOW, UP, f)
        k.tube((x1 + .03, y, z), (x1 + .03, y + .95, z), .016, 'steel', n=10)


def corridor(k):
    """From the crew door to the hold: suits, tools and pipes in the walls, a low ceiling with light."""
    eyes = [(x, y, z) for x in (-.9, 0, .9) for y in (LOW + .9, LOW + 1.65) for z in (-6.5, -5.4, -4.3, -3.4, -2.2, -1.0, .2, 1.1)] + \
           [(0, -1.9, -8.6), (-.6, -2.0, -9.6), (.8, -1.8, -9.6), (-.95, .4, -1.6), (-.95, 1.3, -2.9), (-.95, 1.0, -.6), (0, LOW + 1.6, 3)]
    k.room('corridor', 40, eyes=eyes)
    r = k.r
    start = len(k.prims)
    b = (-1.4, LOW, FRONT + .12, 1.4, UP - .2, BAY - .06)
    k.floor(b, 'z', .32, plate=.9, deep=.24)
    k.fit(start, 1.88, FRONT + .10, BAY, LOW - .30)
    y1 = b[4]
    for side, kinds in (('+x', ('suit', 'cabinet', 'pipes', 'tools', 'panel', 'cabinet')), ('-x', ('panel', 'suit', 'cabinet', None, 'pipes', 'panel'))):
        w = Side(k, b, side)
        w.box(b[2], b[5], LOW, y1, .60, .66, 'dark', 0)
        n = 6
        for i in range(n + 1):
            t = lerp(b[2], b[5], i / n)
            t = max(b[2] + .06, min(b[5] - .06, t))
            w.box(t - .06, t + .06, LOW, y1, .0, .56, 'dark', .016)
            w.box(t - .025, t + .025, LOW + .25, y1 - .25, -.006, .02, 'steel', .005)
            if i in (1, 3, 5):
                w.box(t - .012, t + .012, LOW + .45, y1 - .35, -.012, -.004, 'warm', 0)
        for i, kind in enumerate(kinds):
            a, c = lerp(b[2], b[5], i / n) + .07, lerp(b[2], b[5], (i + 1) / n) - .07
            m = (a + c) / 2
            if kind == 'suit':
                # An open locker with a suit on its rack: helmet, shoulders, the pack behind.
                w.box(a, c, LOW, y1, .50, .56, 'wall', 0)
                w.box(a, c, LOW, LOW + .12, .02, .56, 'dark', .012)
                w.box(a, a + .05, LOW, y1, .02, .5, 'pale', .012)
                w.box(c - .05, c, LOW, y1, .02, .5, 'pale', .012)
                w.box(a + .08, c - .08, y1 - .07, y1 - .05, .10, .16, 'cold', 0)
                f = lambda t, y, d: w.p(m + t, LOW + y, d)  # noqa: E731
                k.ball(f(0, 1.66, .28), (.13, .145, .13), 'pale', 40)
                k.ball(f(0, 1.665, .232), (.105, .092, .105), 'black', 40)
                w.box(m - .20, m + .20, LOW + 1.12, LOW + 1.50, .19, .41, 'orange', .075)
                w.box(m - .15, m + .15, LOW + 1.00, LOW + 1.16, .21, .39, 'dark', .05)
                w.box(m - .18, m + .18, LOW + .84, LOW + 1.05, .20, .40, 'orange', .06)
                w.box(m - .17, m + .17, LOW + .98, LOW + 1.52, .38, .50, 'pale', .04)
                for s in (-1, 1):
                    w.box(m + s * .12 - .022, m + s * .12 + .022, LOW + 1.16, LOW + 1.49, .180, .20, 'rubber', .006)
                k.tube(f(0, 1.47, .29), f(0, 1.54, .29), .10, 'steel', n=20, r2=.085)
                w.box(m - .12, m + .12, LOW + 1.18, LOW + 1.34, .145, .20, 'dark', .015)
                w.box(m - .05, m + .03, LOW + 1.24, LOW + 1.28, .138, .147, 'cyan', 0)
                for s in (-1, 1):
                    k.ball(f(s * .215, 1.43, .30), .078, 'pale', 18)
                    k.tube(f(s * .225, 1.42, .30), f(s * .265, 1.16, .30), .056, 'orange', n=16, r2=.050)
                    k.ball(f(s * .267, 1.15, .30), .056, 'dark', 14)
                    k.tube(f(s * .267, 1.15, .30), f(s * .262, .90, .28), .050, 'orange', n=16, r2=.042)
                    k.tube(f(s * .262, .91, .28), f(s * .262, .87, .28), .050, 'steel', n=16)
                    w.box(m + s * .262 - .04, m + s * .262 + .04, LOW + .75, LOW + .87, .24, .32, 'dark', .025)
                    k.tube(f(s * .095, .88, .30), f(s * .10, .55, .30), .080, 'orange', n=16, r2=.066)
                    w.box(m + s * .10 - .065, m + s * .10 + .065, LOW + .47, LOW + .60, .22, .38, 'pale', .03)
                    k.tube(f(s * .10, .50, .30), f(s * .10, .24, .31), .066, 'orange', n=16, r2=.056)
                    w.box(m + s * .10 - .06, m + s * .10 + .06, LOW + .12, LOW + .25, .17, .40, 'dark', .035)
            elif kind == 'tools':
                w.box(a, c, LOW + .2, y1, .16, .24, 'dark', .015)
                w.box(a, c, LOW + .86, LOW + .92, .0, .22, 'steel', .01)
                w.box(a, c, LOW + .1, LOW + .84, .03, .22, 'pale', .015)
                for j in range(3):
                    w.box(a + .04, c - .04, LOW + .15 + j * .235, LOW + .36 + j * .235, .015, .06, 'wall', .010)
                    w.box(m - .12, m + .12, LOW + .29 + j * .235, LOW + .31 + j * .235, .005, .02, 'steel', .004)
                for j in range(6):
                    t = a + .12 + j * (c - a - .24) / 5
                    w.box(t - .014, t + .014, LOW + 1.25, LOW + 1.62, .13, .16, 'steel', .006)
                    w.box(t - .022, t + .022, LOW + 1.52, LOW + 1.70, .115, .165, r.choice(['orange', 'teal', 'orange', 'dark']), .010)
                w.box(a + .05, a + .38, LOW + .92, LOW + 1.12, .03, .15, 'orange', .02)
                w.box(a + .15, a + .28, LOW + 1.12, LOW + 1.15, .08, .10, 'dark', .008)
                w.box(a + .05, c - .05, y1 - .12, y1 - .10, .05, .09, 'warm', 0)
            elif kind:
                k.bay(w, kind, a, c, LOW, y1)
    # Over the stair the wall goes up through the deck.
    k.clip(start, UP - .16)
    k.box((-1.46, UP - .3, WELL[1]), (-1.40, UP + .02, WELL[3]), 'dark', 0)
    stair(k)
    # The ceiling: panels between beams, a duct to starboard, two lines of light.
    for i in range(7):
        a, c = lerp(b[2], b[5], i / 7), lerp(b[2], b[5], (i + 1) / 7)
        parts = [(-1.4, 1.4)] if c < WELL[1] or a > WELL[3] else [(WELL[2] + .05, 1.4)]
        for u, v in parts:
            for u1, v1 in ((u, -.40), (.40, .92)):
                if v1 - u1 > .1:
                    k.box((u1, UP - .16, a + .01), (v1, UP - .20, c - .01), 'wall', .012)
            k.box((max(u, -.42), UP - .20, a + .05), (.42, UP - .235, c - .05), 'pale' if i % 2 else 'dark', .012)
        k.box((WELL[2] + .05 if len(parts) and parts[0][0] > -1 else -1.4, UP - .26, a - .04), (1.4, UP - .15, a + .04), 'dark', .012)
    k.box((.92, UP - .42, b[2]), (1.36, UP - .20, b[5]), 'dark', .03)
    for i in range(7):
        z = b[2] + .5 + i * 1.2
        k.box((.98, UP - .428, z), (1.30, UP - .415, z + .5), 'steel', .004)
        for j in range(6):
            k.box((1.0, UP - .434, z + .04 + j * .075), (1.28, UP - .424, z + .075 + j * .075), 'black', 0)
    for u, v, a, c in ((.62, .655, b[2] + .1, b[5] - .1), (-.655, -.62, b[2] + .1, WELL[1] - .2), (-.655, -.62, WELL[3] + .2, b[5] - .1)):
        k.box((u, UP - .245, a), (v, UP - .235, c), 'warm', 0)
        k.box((u - .03, UP - .238, a - .03), (v + .03, UP - .20, c + .03), 'dark', .006)
    # The crew door from inside: a frame with seals, handles, the button.
    w = Side(k, (-1.4, LOW, FRONT, 1.4, -.35, BAY), '-z')
    for s in (-1, 1):
        w.box(s * .52, s * 1.4, LOW, UP - .15, -.14, -.06, 'wall', .02)
        w.box(s * .50, s * .60, LOW, -.30, -.18, -.05, 'dark', .02)
        w.tube((s * .74, LOW + .55, -.16), (s * .74, LOW + 1.55, -.16), .016, 'orange', n=10)
        for y in (LOW + .55, LOW + 1.55):
            w.tube((s * .74, y, -.16), (s * .74, y, -.09), .012, 'steel', n=8)
    w.box(-.60, .60, -.40, -.28, -.18, -.05, 'dark', .02)
    w.box(-.40, .40, -.385, -.365, -.190, -.178, 'amber', 0)
    w.box(.92, 1.14, LOW + 1.05, LOW + 1.42, -.13, -.09, 'dark', .012)
    w.box(.96, 1.10, LOW + 1.26, LOW + 1.38, -.136, -.128, 'cyan', 0)
    w.box(.98, 1.08, LOW + 1.10, LOW + 1.20, -.145, -.125, 'orange', .01)
    # The wall to the hold, its doorway.
    w = Side(k, (-1.4, LOW, FRONT, 1.4, -.35, BAY - .05), '+z')
    for s in (-1, 1):
        w.box(s * .56, s * 1.4, LOW, UP - .15, -.02, .0, 'wall', .01)
        w.box(s * .45, s * .57, LOW, -.36, -.05, .0, 'dark', .02)
        w.box(s * .462, s * .474, LOW + .2, -.6, -.056, -.048, 'amber', 0)
    w.box(-.57, .57, -.40, -.30, -.05, .0, 'dark', .02)
    w.box(-1.28, -.70, LOW + .95, LOW + 1.5, -.05, .0, 'dark', .015)
    k.screen(w, -1.24, -.74, LOW + 1.0, LOW + 1.45, -.055)


def hold(k):
    """The cassette between two walkways: ribs, rails with clamps, a hoist, tie-downs, light from above."""
    eyes = [(x, y, z) for x in (-1.75, 0, 1.75) for y in (LOW + .9, LOW + 1.65) for z in (1.9, 2.9, 4.2, 5.5, 6.8, 8.2)] + [(x, y, 10.5) for x in (-1.6, 0, 1.6) for y in (-3, -1.8)] + [(0, -2.2, 13), (0, LOW + 1.6, 0)]
    k.room('hold', 34, eyes=eyes)
    r = k.r
    z0, z1, top = BAY + .05, TAIL - .02, .58
    start = len(k.prims)
    k.floor((-2.04, LOW, z0, 2.04, 0, z1), 'z', .50, plate=1.2, deep=.24)
    k.fit(start, 1.94, BAY, TAIL - .10, LOW - .30)
    # Marks of the six cells, the rails they stand between.
    for x in (-.7, .7):
        for z in (3.0, 4.25, 5.5):
            h = .585
            for sx in (-1, 1):
                for sz in (-1, 1):
                    k.box((x + sx * h, LOW, z + sz * h), (x + sx * (h - .22), LOW + .004, z + sz * (h - .035)), 'orange', 0)
                    k.box((x + sx * h, LOW, z + sz * (h - .035)), (x + sx * (h - .035), LOW + .004, z + sz * (h - .22)), 'orange', 0)
    c0, c1 = 3.0 - .625, 5.5 + .625
    k.box((-.03, LOW, c0), (.03, LOW + .028, c1), 'steel', .006)
    for s in (-1, 1):
        k.box((s * 1.33, LOW, c0 - .05), (s * 1.41, LOW + .07, c1 + .05), 'steel', .01)
        k.box((s * 1.34, -.94, c0 - .05), (s * 1.40, -.86, c1 + .05), 'steel', .012)
        k.box((s * 1.405, -.925, c0), (s * 1.412, -.875, c1), 'orange', 0)
        for i in range(4):
            z = c0 + i * 1.25
            k.box((s * 1.33, LOW, z - .035), (s * 1.41, -.88, z + .035), 'dark', .012)
            k.box((s * 1.30, LOW, z - .07), (s * 1.44, LOW + .10, z + .07), 'dark', .02)
            for y in (LOW + .55, LOW + 1.15):
                k.box((s * 1.41, y, z - .05), (s * 1.47, y + .14, z + .05), 'orange', .014)
                k.tube((s * 1.44, y + .07, z - .075), (s * 1.44, y + .07, z + .075), .013, 'steel', n=8)
        for z in (3.0, 4.25, 5.5):
            k.box((s * 1.36, LOW + .06, z - .08), (s * 1.42, LOW + .152, z + .08), 'dark', .010)
    # The walls between the ribs of the hull.
    kinds = {'-x': ('tanks', 'straps', 'panel', 'pipes', 'shelf', 'panel'), '+x': ('pipes', 'shelf', 'panel', 'straps', 'tanks', 'panel')}
    for side in ('-x', '+x'):
        w = Side(k, (-2.2, LOW, z0, 2.2, top, z1), side)
        n = 6
        w.box(z0, lerp(z0, z1, 5 / 6), LOW + .2, top + .1, .16, .18, 'dark', 0)
        w.box(z0, z1, LOW - .02, LOW + .24, -.16, .02, 'dark', .015)
        w.box(z0 + .1, z1 - .1, LOW + .238, LOW + .246, -.13, -.03, 'steel', .003)
        for i in range(n + 1):
            t = max(z0 + .07, min(z1 - .07, lerp(z0, z1, i / n)))
            deep = .17 if i < n - 1 else .08
            w.box(t - .07, t + .07, LOW + .2, top + .05, .0, deep, 'dark', .02)
            w.box(t - .03, t + .03, LOW + .3, top - .3, -.008, .02, 'steel', .006)
            for y in (LOW + .16, LOW + 1.4, top - .2):
                w.tube((t, y, -.02), (t, y, .02), .022, 'steel', n=6)
            if i in (1, 3, 5):
                w.box(t - .014, t + .014, LOW + .5, -.7, -.014, -.006, 'cold', 0)
        for i, kind in enumerate(kinds[side]):
            a, c = lerp(z0, z1, i / n) + .08, lerp(z0, z1, (i + 1) / n) - .08
            m = (a + c) / 2
            # Over the walkway: a quilted lining, a handrail.
            w.box(a, c, -.62, top - .04, .07, .15 if i < 5 else .09, 'wall', .02)
            w.box(a + .06, m - .02, -.50, top - .16, .05, .10, 'pale', .022)
            w.box(m + .02, c - .06, -.50, top - .16, .05, .10, 'pale', .022)
            if kind == 'panel':
                w.box(a, c, LOW + .26, -.66, .06, .15 if i < 5 else .09, 'wall', .02)
                w.box(a + .10, c - .10, LOW + .45, LOW + 1.05, .045, .08, 'pale', .014)
                w.box(c - .40, c - .14, LOW + 1.22, LOW + 1.62, .03, .08, 'dark', .012)
                w.box(c - .36, c - .24, LOW + 1.50, LOW + 1.55, .024, .032, r.choice(['cyan', 'amber']), 0)
                f = Panel(k, w.p(c - .27, LOW + 1.36, .028), normal=w.inward())
                f.keys(0, 0, 0, 4, 4, lit=.3)
            elif kind == 'pipes':
                y = LOW + .42
                for rr, m2 in ((.05, 'steel'), (.035, 'orange'), (.06, 'pale'), (.03, 'teal'), (.045, 'brass'), (.03, 'steel'), (.05, 'steel')):
                    w.tube((a - .05, y + rr, .10), (c + .05, y + rr, .10), rr, m2, n=12, caps=False)
                    for t in (a + .22, c - .22):
                        w.tube((t - .02, y + rr, .10), (t + .02, y + rr, .10), rr + .010, 'dark', n=12)
                    y += 2 * rr + .075
            elif kind == 'tanks':
                for j in range(4):
                    t = a + .16 + j * (c - a - .32) / 3
                    q = r.choice(['orange', 'pale', 'pale', 'teal'])
                    w.tube((t, LOW + .33, .075), (t, LOW + 1.30, .075), .085, q, n=20)
                    k.ball(w.p(t, LOW + 1.30, .075), (.085, .06, .085), q, 18)
                    w.tube((t, LOW + 1.34, .075), (t, LOW + 1.44, .075), .02, 'steel', n=10)
                for y in (LOW + .55, LOW + 1.10):
                    w.box(a, c, y, y + .05, -.02, .0, 'dark', .008)
            elif kind == 'straps':
                w.box(a, c, LOW + .33, -.66, .11, .17, 'wall', .015)
                for j in range(5):
                    t = a + .12 + j * (c - a - .24) / 4
                    w.tube((t, LOW + 1.56, .02), (t, LOW + 1.56, .12), .012, 'steel', n=8)
                    L = r.uniform(.5, .95)
                    w.box(t - .022, t + .022, LOW + 1.56 - L, LOW + 1.57, .055, .075, 'orange' if j % 2 else 'rubber', .004)
                    w.box(t - .035, t + .035, LOW + 1.50 - L, LOW + 1.58 - L, .045, .085, 'steel', .008)
            else:
                w.box(a, c, LOW + .33, -.66, .15, .17, 'dark', 0)
                for y in (LOW + .62, LOW + 1.18):
                    w.box(a, c, y - .02, y, .0, .16, 'steel', .005)
                for y in (LOW + .33, LOW + .62, LOW + 1.18):
                    t = a + .04
                    while t < c - .22:
                        q = r.uniform(.16, .34)
                        q = min(q, c - .03 - t)
                        w.box(t, t + q, y, y + r.uniform(.16, .25), .02, .14, r.choice(['pale', 'orange', 'teal', 'wall', 'dark']), .018)
                        t += q + .03
        w.tube((z0 + .1, -.64, -.05), (z1 - .3, -.64, -.05), .016, 'orange', n=10)
        for t in np.linspace(z0 + .25, z1 - .45, 7):
            w.tube((t, -.64, -.05), (t, -.64, .06), .011, 'steel', n=8)
    # The ceiling: beams, trays, a hoist on its rail, four lines of light.
    k.box((-2.38, top + .06, z0), (2.38, top + .1, z1), 'dark', 0)  # out to the backs of the walls, no gap between
    n = 6
    for i in range(n + 1):
        z = max(z0 + .05, min(z1 - .05, lerp(z0, z1, i / n)))
        k.box((-2.2, top - .10, z - .06), (2.2, top + .08, z + .06), 'dark', .018)
    for i in range(n):
        a, c = lerp(z0, z1, i / n) + .07, lerp(z0, z1, (i + 1) / n) - .07
        for u, v, m in ((-2.15, -1.25, 'wall'), (-.72, -.20, 'pale'), (.20, .72, 'pale'), (1.25, 2.15, 'wall')):
            k.box((u, top, a), (v, top + .05, c), m, .016)
        for s in (-1, 1):
            k.box((s * .80, top - .012, a + .02), (s * 1.17, top + .04, c - .02), 'dark', .01)
            k.box((s * .95, top - .022, a + .05), (s * 1.02, top - .010, c - .05), 'warm', 0)
    k.box((-.05, top - .24, z0 + .1), (.05, top - .06, z1 - .15), 'orange', .012)
    k.box((-.10, top - .26, z0 + .1), (.10, top - .235, z1 - .15), 'steel', .006)
    k.box((-.17, top - .42, 7.05), (.17, top - .20, 7.55), 'dark', .03)
    k.tube((-.12, top - .36, 7.3), (.12, top - .36, 7.3), .085, 'steel', n=20)
    k.tube((0, top - .72, 7.3), (0, top - .40, 7.3), .008, 'steel', n=8)
    k.box((-.05, top - .84, 7.25), (.05, top - .70, 7.35), 'orange', .015)
    for s in (-1, 1):
        k.tube((s * .55, top - .06, z0), (s * .55, top - .06, z1), .035, 'steel', n=12, caps=False)
        k.tube((s * .65, top - .05, z0), (s * .65, top - .05, z1), .022, 'orange' if s > 0 else 'teal', n=10, caps=False)
    # The front wall with the door to the corridor, the tail with the frame of the cargo door.
    w = Side(k, (-2.2, LOW, z0, 2.2, top, z1), '-z')
    for s in (-1, 1):
        w.box(s * .58, s * 2.2, LOW, top, .0, .04, 'wall', .01)
        w.box(s * .46, s * .60, LOW, -.34, -.07, .04, 'dark', .02)
        w.box(s * .70, s * 1.28, LOW + .12, -.62, -.03, .02, 'pale', .022)
        w.box(s * 1.36, s * 2.10, LOW + .12, -.62, -.03, .02, 'wall', .022)
        w.box(s * .475, s * .487, LOW + .2, -.6, -.078, -.068, 'amber', 0)
    w.box(-.60, .60, -.40, -.28, -.07, .04, 'dark', .02)
    w.box(-.58, .58, -.28, top, .0, .04, 'wall', .01)
    w.box(-.50, .50, -.14, top - .18, -.03, .02, 'dark', .02)
    k.screen(w, -.44, .44, -.08, top - .24, -.035)
    w.box(.78, 1.12, LOW + 1.15, LOW + 1.55, -.05, -.02, 'dark', .012)
    f = Panel(k, w.p(.95, LOW + 1.35, -.052), normal=w.inward())
    f.keys(0, .05, 0, 4, 4, w=.03, h=.024, lit=.4)
    f.box(0, -.12, 0, .10, .07, .02, 'orange', .01)
    w = Side(k, (-2.2, LOW, z0, 2.2, top, z1), '+z')
    for s in (-1, 1):
        w.box(s * 1.47, s * 2.2, LOW, top, -.05, .0, 'wall', .02)
        w.box(s * 1.45, s * 1.57, LOW, -.24, -.12, .02, 'hazard', .0)
        w.tube((s * 1.80, LOW + .1, -.10), (s * 1.80, -.9, -.10), .035, 'steel', n=14)
        w.tube((s * 1.80, LOW + .1, -.10), (s * 1.80, LOW + .8, -.10), .055, 'dark', n=16)
    w.box(-1.57, 1.57, -.30, -.18, -.12, .02, 'dark', .02)
    w.box(-1.47, 1.47, -.18, top, -.05, .0, 'wall', .02)
    w.box(-1.2, 1.2, -.245, -.225, -.13, -.118, 'red', 0)


def main():
    k = Cabin('cabin', 71, (), PAINT)
    cockpit(k)
    upper(k)
    corridor(k)
    hold(k)
    k.cull()
    k.pack(2048, 2048)
    # A little of the sky through the glass, so the cockpit is never a cave.
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.17, .19, .21), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
